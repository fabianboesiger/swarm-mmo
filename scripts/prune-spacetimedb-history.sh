#!/bin/sh
#
# Delete snapshotted SpacetimeDB history so the data directory stops growing without bound.
#
# SpacetimeDB 2.8.3 keeps every commitlog segment and every snapshot forever. There is no
# config setting and no environment variable to change that: the complete config schema is
# [certificate-authority], [logs], [wasm], [v8], [v8-heap-policy] and [commitlog], and
# [commitlog] only sets segment granularity (max-segment-size, write-buffer-size, ...), never
# how much history is retained. The fix upstream is PR #5555, which adds a [retention] section
# with policy = "delete"; it is still unmerged, so this script does the same job from outside.
#
# The rule, from that PR: commitlog segments whose entire contents precede the oldest retained
# snapshot are not needed to restart the database, and neither are older snapshots. Per
# replica this script therefore:
#
#   1. keeps the $RETAIN newest snapshots and deletes every older one, and
#   2. deletes every commitlog segment that lies entirely before the oldest retained snapshot.
#
# Why it is safe to run against a live data directory:
#
#   - Snapshots hardlink unchanged object files from the preceding snapshot, so removing an
#     old snapshot directory only drops link counts; objects a retained snapshot still
#     references survive.
#   - A snapshot is deleted by renaming it to *.archived_snapshot first and removing it after.
#     SnapshotRepository::all_snapshots() matches only the "snapshot_dir" extension, so a
#     half-removed directory can never be mistaken for a valid snapshot. That rename is the
#     same ARCHIVED_SNAPSHOT_EXT convention the server itself already ships.
#   - A snapshot capture in progress hardlinks from the *newest* snapshot, which is never a
#     deletion candidate as long as RETAIN >= 2.
#
# If anything about a replica looks unexpected, this script leaves that replica completely
# alone and exits 0. It must never be the reason the database fails to boot.
#
# NOTE: this file is also deployed as the PRUNE_SCRIPT_B64 variable on the Railway
# "SpacetimeDB" service, which decodes it at container start. Editing it here does not update
# the deployment. Re-encode and set the variable:
#
#     base64 < scripts/prune-spacetimedb-history.sh
#
# Usage: prune-spacetimedb-history.sh [--dry-run] [data-dir]

set -eu
LC_ALL=C
export LC_ALL

RETAIN="${RETAIN:-3}"
DRY_RUN=0
DATA_DIR=/stdb/data

for arg in "$@"; do
    case "$arg" in
        --dry-run) DRY_RUN=1 ;;
        -*) echo "prune: unknown option: $arg" >&2; exit 2 ;;
        *) DATA_DIR="$arg" ;;
    esac
done

case "$RETAIN" in
    *[!0-9]*) echo "prune: RETAIN must be a number (got $RETAIN)" >&2; exit 2 ;;
esac
if [ "$RETAIN" -lt 2 ]; then
    echo "prune: RETAIN must be at least 2 (got $RETAIN)" >&2
    exit 2
fi

log() { echo "prune: $*"; }

# True when $1 <= $2. Both are 20-digit zero-padded decimal offsets, so under LC_ALL=C a byte
# comparison is a numeric comparison. Done via sort rather than shell arithmetic because a
# u64 offset can exceed the signed 64-bit range that POSIX $(( )) is guaranteed to handle.
le() {
    [ "$1" = "$2" ] && return 0
    [ "$(printf '%s\n%s\n' "$1" "$2" | sort | head -n 1)" = "$1" ]
}

# Offset of a segment file or snapshot directory: its basename up to the first dot.
offset_of() {
    base=${1##*/}
    echo "${base%%.*}"
}

# True when every path in the newline-separated list $1 is named for a 20-digit offset. The
# comparisons below only mean something for such names.
all_offsets() {
    echo "$1" | while IFS= read -r path; do
        offset=$(offset_of "$path")
        case "$offset" in *[!0-9]*) exit 1 ;; esac
        [ "${#offset}" -eq 20 ] || exit 1
    done
}

# Total size of a directory in KiB, 0 when it does not exist or du cannot read it.
size_kb() {
    [ -d "$1" ] || { echo 0; return; }
    kb=$(du -sk "$1" 2>/dev/null | cut -f1)
    echo "${kb:-0}"
}

remove_snapshot() {
    # Rename out of the *.snapshot_dir namespace before removing, so an interrupted run leaves
    # something the server ignores rather than a partial snapshot it might try to read.
    archived="${1%.snapshot_dir}.archived_snapshot"
    # `set -e` is off here (the caller tests this function's result), hence the return.
    mv "$1" "$archived" || return 1
    rm -rf "$archived"
}

prune_replica() {
    replica=$1
    snapshots_dir="$replica/snapshots"
    clog_dir="$replica/clog"
    name=${replica##*/}

    [ -d "$snapshots_dir" ] || { log "replica $name: no snapshots directory, skipped"; return 0; }

    before=$(size_kb "$replica")

    # Sweep leftovers from a previous interrupted run before doing anything else.
    for dir in "$snapshots_dir"/*.archived_snapshot; do
        [ -d "$dir" ] || continue
        if [ "$DRY_RUN" -eq 1 ]; then
            log "replica $name: would sweep leftover $(offset_of "$dir")"
        else
            rm -rf "$dir"
        fi
    done

    # A snapshot the server marked invalid is not a restore candidate and is not counted or
    # touched here; report it so it does not silently consume the volume forever.
    for dir in "$snapshots_dir"/*.invalid_snapshot; do
        [ -d "$dir" ] || continue
        log "replica $name: note: invalid snapshot $(offset_of "$dir") present, left in place"
    done

    snapshots=$(
        for dir in "$snapshots_dir"/*.snapshot_dir; do
            [ -d "$dir" ] || continue
            echo "$dir"
        done | sort
    )
    [ -n "$snapshots" ] || { log "replica $name: no snapshots, skipped"; return 0; }

    segments=$(
        for seg in "$clog_dir"/*.stdb.log; do
            [ -f "$seg" ] || continue
            echo "$seg"
        done | sort
    )

    if ! all_offsets "$snapshots" || { [ -n "$segments" ] && ! all_offsets "$segments"; }; then
        log "replica $name: unexpected file name, left alone"
        return 0
    fi

    total=$(echo "$snapshots" | wc -l | tr -d ' ')
    if [ "$total" -le "$RETAIN" ]; then
        log "replica $name: $total snapshot(s), retaining $RETAIN, nothing to prune"
        return 0
    fi

    # The oldest snapshot that survives. Everything strictly before it goes.
    keep=$(echo "$snapshots" | tail -n "$RETAIN" | head -n 1)
    keep_offset=$(offset_of "$keep")
    doomed=$((total - RETAIN))

    log "replica $name: $total snapshots, keeping $RETAIN from offset $keep_offset"

    echo "$snapshots" | head -n "$doomed" | while IFS= read -r dir; do
        if [ "$DRY_RUN" -eq 1 ]; then
            log "replica $name: would delete snapshot $(offset_of "$dir")"
        else
            remove_snapshot "$dir" || exit 1
        fi
    done || return 1

    [ -d "$clog_dir" ] || { log "replica $name: no clog directory, snapshots only"; return 0; }

    [ -n "$segments" ] || { log "replica $name: no commitlog segments"; return 0; }

    # A segment is named for the first transaction it contains, so the last segment starting
    # at or before the retained snapshot is the one that *contains* that snapshot's offset.
    # It has to stay: the restore path requires the commitlog to reach back to the snapshot.
    # The list is sorted, so the count of such segments is that segment's position.
    boundary=$(
        echo "$segments" | while IFS= read -r seg; do
            if le "$(offset_of "$seg")" "$keep_offset"; then echo "$seg"; fi
        done | wc -l | tr -d ' '
    )

    if [ "$boundary" -eq 0 ]; then
        log "replica $name: no segment at or before $keep_offset, commitlog left alone"
        return 0
    fi

    stale=$((boundary - 1))
    if [ "$stale" -eq 0 ]; then
        log "replica $name: commitlog already starts at the retained snapshot"
    else
        echo "$segments" | head -n "$stale" | while IFS= read -r seg; do
            if [ "$DRY_RUN" -eq 1 ]; then
                log "replica $name: would delete segment $(offset_of "$seg")"
            else
                rm -f "$seg" "${seg%.stdb.log}.stdb.ofs"
            fi
        done
        if [ "$DRY_RUN" -eq 1 ]; then
            log "replica $name: would remove $stale commitlog segment(s) before $keep_offset"
        else
            log "replica $name: removed $stale commitlog segment(s) before $keep_offset"
        fi
    fi

    if [ "$DRY_RUN" -eq 0 ]; then
        after=$(size_kb "$replica")
        log "replica $name: $((before / 1024)) MiB -> $((after / 1024)) MiB"
    fi
}

[ -d "$DATA_DIR/replicas" ] || { log "no replicas under $DATA_DIR, nothing to do"; exit 0; }

if [ "$DRY_RUN" -eq 1 ]; then
    log "dry run, nothing will be deleted"
fi

for replica in "$DATA_DIR"/replicas/*/; do
    [ -d "$replica" ] || continue
    # One bad replica must not stop the others, and must not stop the database from booting.
    prune_replica "${replica%/}" || log "replica ${replica##*/}: prune failed, left as is"
done
