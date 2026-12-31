#!/bin/sh
#
# Tests for prune-spacetimedb-history.sh.
#
# The prune script deletes files from a live database directory, so the part that decides
# *which* files is worth testing on its own. These cases build synthetic data directories with
# the real naming scheme (20-digit zero-padded offsets, .stdb.log / .stdb.ofs / .snapshot_dir)
# and assert exactly what survives. Nothing here needs a running SpacetimeDB; restoring from a
# pruned directory is covered separately by a rehearsal against a real local server.
#
# Usage: sh scripts/test-prune-spacetimedb-history.sh

set -eu
LC_ALL=C
export LC_ALL

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
PRUNE="$SCRIPT_DIR/prune-spacetimedb-history.sh"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT INT TERM

passed=0
failed=0
current=""

# --- helpers ----------------------------------------------------------------------------

# offset_name 233 -> 00000000000000000233
offset_name() {
    printf '%020d' "$1"
}

# make_replica <root> <replica-id> <segment offsets...> -- <snapshot offsets...>
make_replica() {
    root=$1; id=$2; shift 2
    mkdir -p "$root/replicas/$id/clog" "$root/replicas/$id/snapshots"
    in_snapshots=0
    for off in "$@"; do
        if [ "$off" = "--" ]; then in_snapshots=1; continue; fi
        name=$(offset_name "$off")
        if [ "$in_snapshots" -eq 1 ]; then
            mkdir -p "$root/replicas/$id/snapshots/$name.snapshot_dir/objects"
            echo "snapshot $off" > "$root/replicas/$id/snapshots/$name.snapshot_dir/$name.snapshot_bsatn"
        else
            echo "segment $off" > "$root/replicas/$id/clog/$name.stdb.log"
            echo "index $off" > "$root/replicas/$id/clog/$name.stdb.ofs"
        fi
    done
}

start() { current=$1; }

fail() {
    failed=$((failed + 1))
    echo "FAIL: $current"
    echo "      $1"
}

ok() { passed=$((passed + 1)); }

# assert_exists <path> ; assert_gone <path>
assert_exists() {
    if [ -e "$1" ]; then ok; else fail "expected to still exist: ${1#$WORK/}"; fi
}

assert_gone() {
    if [ -e "$1" ]; then fail "expected to be deleted: ${1#$WORK/}"; else ok; fi
}

# assert_counts <replica-dir> <expected segments> <expected snapshots>
assert_counts() {
    segs=$(find "$1/clog" -name '*.stdb.log' 2>/dev/null | wc -l | tr -d ' ')
    ofs=$(find "$1/clog" -name '*.stdb.ofs' 2>/dev/null | wc -l | tr -d ' ')
    snaps=$(find "$1/snapshots" -maxdepth 1 -name '*.snapshot_dir' 2>/dev/null | wc -l | tr -d ' ')
    if [ "$segs" -eq "$2" ]; then ok; else fail "expected $2 segments, found $segs"; fi
    if [ "$ofs" -eq "$2" ]; then ok; else fail "expected $2 offset indexes, found $ofs"; fi
    if [ "$snaps" -eq "$3" ]; then ok; else fail "expected $3 snapshots, found $snaps"; fi
}

# --- the ordinary case ------------------------------------------------------------------
#
# Segments start at 0, 100, 200, 300, 400. Snapshots at 150, 250, 350, 450. RETAIN=3 keeps
# snapshots 250, 350, 450, so the oldest retained is 250. The segment containing 250 is the
# one starting at 200, so segments 0 and 100 go and 200, 300, 400 stay.

start "ordinary case: prunes to the segment containing the oldest retained snapshot"
R="$WORK/ordinary"
make_replica "$R" 1 0 100 200 300 400 -- 150 250 350 450
RETAIN=3 sh "$PRUNE" "$R" > "$WORK/ordinary.log" 2>&1
assert_gone   "$R/replicas/1/clog/$(offset_name 0).stdb.log"
assert_gone   "$R/replicas/1/clog/$(offset_name 0).stdb.ofs"
assert_gone   "$R/replicas/1/clog/$(offset_name 100).stdb.log"
assert_exists "$R/replicas/1/clog/$(offset_name 200).stdb.log"
assert_exists "$R/replicas/1/clog/$(offset_name 200).stdb.ofs"
assert_exists "$R/replicas/1/clog/$(offset_name 400).stdb.log"
assert_gone   "$R/replicas/1/snapshots/$(offset_name 150).snapshot_dir"
assert_exists "$R/replicas/1/snapshots/$(offset_name 250).snapshot_dir"
assert_exists "$R/replicas/1/snapshots/$(offset_name 450).snapshot_dir"
assert_counts "$R/replicas/1" 3 3

# A segment whose offset is exactly the retained snapshot offset must survive: the restore
# path needs the commitlog to reach back to the snapshot itself.
start "a segment starting exactly at the retained snapshot offset is kept"
R="$WORK/exact"
make_replica "$R" 1 0 100 250 300 -- 150 250 350 450
RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1
assert_gone   "$R/replicas/1/clog/$(offset_name 0).stdb.log"
assert_gone   "$R/replicas/1/clog/$(offset_name 100).stdb.log"
assert_exists "$R/replicas/1/clog/$(offset_name 250).stdb.log"
assert_exists "$R/replicas/1/clog/$(offset_name 300).stdb.log"

# --- guards -----------------------------------------------------------------------------

start "fewer snapshots than RETAIN: nothing is deleted"
R="$WORK/few"
make_replica "$R" 1 0 100 200 -- 150 250
RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1
assert_counts "$R/replicas/1" 3 2

start "exactly RETAIN snapshots: nothing is deleted"
R="$WORK/exactly"
make_replica "$R" 1 0 100 200 -- 150 250 350
RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1
assert_counts "$R/replicas/1" 3 3

start "no snapshots at all: commitlog is left completely alone"
R="$WORK/nosnap"
make_replica "$R" 1 0 100 200 --
RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1
assert_counts "$R/replicas/1" 3 0

start "no segment at or before the retained snapshot: commitlog is left alone"
R="$WORK/nosegment"
make_replica "$R" 1 900 1000 -- 150 250 350 450
RETAIN=3 sh "$PRUNE" "$R" > "$WORK/nosegment.log" 2>&1
assert_counts "$R/replicas/1" 2 3
if grep -q "no segment at or before" "$WORK/nosegment.log"; then ok
else fail "expected the script to report that it left the commitlog alone"; fi

start "empty replicas directory: exits cleanly"
R="$WORK/empty"
mkdir -p "$R/replicas"
if RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1; then ok; else fail "expected exit 0"; fi

start "data dir with no replicas directory: exits cleanly"
R="$WORK/bare"
mkdir -p "$R"
if RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1; then ok; else fail "expected exit 0"; fi

start "RETAIN below 2 is rejected"
R="$WORK/retain1"
make_replica "$R" 1 0 100 200 -- 150 250 350 450
if RETAIN=1 sh "$PRUNE" "$R" > /dev/null 2>&1; then
    fail "expected a non-zero exit for RETAIN=1"
else
    ok
fi
assert_counts "$R/replicas/1" 3 4

start "a RETAIN that is not a number is rejected"
if RETAIN=three sh "$PRUNE" "$R" > /dev/null 2>&1; then
    fail "expected a non-zero exit for RETAIN=three"
else
    ok
fi
assert_counts "$R/replicas/1" 3 4

# The segment list used to be word-split, so each segment counted once per word of its path
# and the cut ran past the segment the retained snapshot needs.
start "a data directory with spaces in its path is pruned like any other"
R="$WORK/my data dir"
make_replica "$R" 1 0 100 200 300 400 -- 150 250 350 450
RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1
assert_exists "$R/replicas/1/clog/$(offset_name 200).stdb.log"
assert_counts "$R/replicas/1" 3 3

start "a replica with an unexpected file name is left completely alone"
R="$WORK/oddname"
make_replica "$R" 1 0 100 200 300 400 -- 150 250 350 450
echo "copy" > "$R/replicas/1/clog/backup.stdb.log"
make_replica "$R" 2 0 100 200 300 400 -- 150 250 350 450
mkdir -p "$R/replicas/2/snapshots/old.snapshot_dir"
RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1
assert_exists "$R/replicas/1/snapshots/$(offset_name 150).snapshot_dir"
assert_exists "$R/replicas/1/clog/$(offset_name 0).stdb.log"
assert_exists "$R/replicas/2/snapshots/$(offset_name 150).snapshot_dir"
assert_counts "$R/replicas/2" 5 5

# --- leftovers and invalid snapshots ------------------------------------------------------

start "a leftover .archived_snapshot from an interrupted run is swept"
R="$WORK/leftover"
make_replica "$R" 1 0 100 200 -- 150 250 350 450
mkdir -p "$R/replicas/1/snapshots/$(offset_name 50).archived_snapshot/objects"
RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1
assert_gone "$R/replicas/1/snapshots/$(offset_name 50).archived_snapshot"
# and no new archived directory is left behind by this run
leftovers=$(find "$R/replicas/1/snapshots" -maxdepth 1 -name '*.archived_snapshot' | wc -l | tr -d ' ')
if [ "$leftovers" -eq 0 ]; then ok; else fail "run left $leftovers archived directories behind"; fi

start "an .invalid_snapshot is reported but never counted or deleted"
R="$WORK/invalid"
make_replica "$R" 1 0 100 200 -- 150 250 350 450
mkdir -p "$R/replicas/1/snapshots/$(offset_name 400).invalid_snapshot"
RETAIN=3 sh "$PRUNE" "$R" > "$WORK/invalid.log" 2>&1
assert_exists "$R/replicas/1/snapshots/$(offset_name 400).invalid_snapshot"
if grep -q "invalid snapshot" "$WORK/invalid.log"; then ok
else fail "expected the invalid snapshot to be reported"; fi
# it must not have been counted towards RETAIN: 150 is still the one that goes
assert_gone   "$R/replicas/1/snapshots/$(offset_name 150).snapshot_dir"
assert_exists "$R/replicas/1/snapshots/$(offset_name 250).snapshot_dir"

# --- multiple replicas --------------------------------------------------------------------

start "replicas are pruned independently and a skipped one does not block the others"
R="$WORK/multi"
make_replica "$R" 1 0 100 200 300 400 -- 150 250 350 450
make_replica "$R" 2 0 100 -- 150          # only one snapshot: must be left alone
make_replica "$R" 3 0 100 200 300 -- 150 250 350 450
RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1
assert_counts "$R/replicas/1" 3 3
assert_counts "$R/replicas/2" 2 1
assert_counts "$R/replicas/3" 2 3

# --- dry run --------------------------------------------------------------------------------

start "--dry-run reports the plan and deletes nothing"
R="$WORK/dry"
make_replica "$R" 1 0 100 200 300 400 -- 150 250 350 450
mkdir -p "$R/replicas/1/snapshots/$(offset_name 50).archived_snapshot"
RETAIN=3 sh "$PRUNE" --dry-run "$R" > "$WORK/dry.log" 2>&1
assert_counts "$R/replicas/1" 5 4
assert_exists "$R/replicas/1/snapshots/$(offset_name 50).archived_snapshot"
for expected in "would delete snapshot $(offset_name 150)" \
                "would delete segment $(offset_name 0)" \
                "would delete segment $(offset_name 100)" \
                "would sweep leftover $(offset_name 50)"; do
    if grep -q "$expected" "$WORK/dry.log"; then ok
    else fail "dry run did not report: $expected"; fi
done
if grep -q "would delete segment $(offset_name 200)" "$WORK/dry.log"; then
    fail "dry run planned to delete the segment containing the retained snapshot"
else
    ok
fi

# --- idempotence -----------------------------------------------------------------------------

start "running twice changes nothing the second time"
R="$WORK/twice"
make_replica "$R" 1 0 100 200 300 400 -- 150 250 350 450
RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1
first=$(find "$R/replicas/1" | sort)
RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1
second=$(find "$R/replicas/1" | sort)
if [ "$first" = "$second" ]; then ok; else fail "second run changed the directory"; fi

# --- realistic offsets --------------------------------------------------------------------

start "production-scale offsets sort numerically, not lexically"
R="$WORK/big"
# Crosses the 9->10 digit boundary, which is where a naive string sort would go wrong.
make_replica "$R" 1 998000000 999000000 1000000000 1001000000 \
                -- 998500000 999500000 1000500000 1001500000
RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1
assert_gone   "$R/replicas/1/clog/$(offset_name 998000000).stdb.log"
assert_exists "$R/replicas/1/clog/$(offset_name 999000000).stdb.log"
assert_exists "$R/replicas/1/clog/$(offset_name 1001000000).stdb.log"
assert_gone   "$R/replicas/1/snapshots/$(offset_name 998500000).snapshot_dir"
assert_exists "$R/replicas/1/snapshots/$(offset_name 999500000).snapshot_dir"

# --- hardlink preservation ------------------------------------------------------------------
#
# The whole approach rests on snapshots hardlinking unchanged objects from their predecessor:
# deleting the old snapshot must drop a link, not the content.

start "objects hardlinked into a retained snapshot survive deletion of the older one"
R="$WORK/hardlink"
make_replica "$R" 1 0 100 200 -- 150 250 350 450
old="$R/replicas/1/snapshots/$(offset_name 150).snapshot_dir/objects"
new="$R/replicas/1/snapshots/$(offset_name 250).snapshot_dir/objects"
echo "shared page content" > "$old/deadbeef"
ln "$old/deadbeef" "$new/deadbeef"
RETAIN=3 sh "$PRUNE" "$R" > /dev/null 2>&1
assert_gone "$R/replicas/1/snapshots/$(offset_name 150).snapshot_dir"
assert_exists "$new/deadbeef"
if [ "$(cat "$new/deadbeef")" = "shared page content" ]; then ok
else fail "hardlinked object lost its content"; fi

# --- crash safety ----------------------------------------------------------------------------
#
# The rename-then-remove step exists so that a deletion interrupted halfway leaves something
# the server ignores. all_snapshots() matches only the "snapshot_dir" extension, so the
# remnant must never carry that name. Simulated by making the removal fail partway: the
# snapshot directory is made unwritable, so its contents cannot be unlinked.

start "an interrupted deletion leaves an ignored .archived_snapshot, never a .snapshot_dir"
if [ "$(id -u)" = "0" ]; then
    echo "SKIP: $current (running as root, permissions are not enforced)"
else
    R="$WORK/interrupted"
    make_replica "$R" 1 0 100 200 300 400 -- 150 250 350 450
    make_replica "$R" 2 0 100 200 300 400 -- 150 250 350 450
    victim="$R/replicas/1/snapshots/$(offset_name 150).snapshot_dir"
    chmod a-w "$victim"
    if RETAIN=3 sh "$PRUNE" "$R" > "$WORK/interrupted.log" 2>&1; then ok
    else fail "a failed removal must not make the whole run exit non-zero"; fi
    assert_gone   "$victim"
    assert_exists "$R/replicas/1/snapshots/$(offset_name 150).archived_snapshot"
    # The second replica must still have been pruned despite the first one failing.
    assert_counts "$R/replicas/2" 3 3
    chmod -R u+w "$R/replicas/1/snapshots" 2>/dev/null || true
fi

# --- summary ---------------------------------------------------------------------------------

echo
echo "$passed assertion(s) passed, $failed failed"
[ "$failed" -eq 0 ]
