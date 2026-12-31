#!/bin/sh
#
# Hand the page cache of SpacetimeDB's history files back to the kernel, so the container is
# not billed for a second copy of its own disk.
#
# The engine appends every transaction to a commitlog segment of up to 1 GiB and never reads
# it again until a restart or a compression pass. The kernel keeps those written pages cached
# until something needs the memory, and in a container without a memory limit nothing ever
# does. They count towards the container's cgroup memory, which is what Railway graphs.
# Measured on 2.13.0 with this module: the process itself held about 95 MB while the cache
# grew by roughly 1 KB per transaction, for as long as the load ran.
#
# To see how much of a deployment's memory this is, before and after:
#
#     railway ssh --service SpacetimeDB --environment <env> -- sh -c \
#       'grep -E "^(anon|file|total_rss|total_cache) " /sys/fs/cgroup/memory.stat \
#          /sys/fs/cgroup/memory/memory.stat 2>/dev/null'
#
# "file" (or "total_cache") is what this script removes; "anon" (or "total_rss") is the
# database itself.
#
# Why it is safe to run against a live data directory:
#
#   - It never writes, renames or deletes anything. `dd iflag=nocache count=0` opens the file
#     read-only, copies nothing, and calls posix_fadvise(POSIX_FADV_DONTNEED).
#   - The kernel only drops clean pages. Data not yet on disk stays cached and is picked up
#     by a later pass, so durability is unchanged.
#   - The tables live in the process's own memory, not in these files, so no query or reducer
#     gets slower. Only a restart reads the files back.
#
# The first pass covers every file; later passes only those written since a few passes ago,
# because a snapshot is thousands of small files that never change once written.
#
# NOTE: nothing in this repository starts this script. Like prune-spacetimedb-history.sh it
# belongs in the start command of the Railway "SpacetimeDB" service, in the background,
# before the engine:
#
#     sh /path/to/drop-spacetimedb-page-cache.sh & exec <the existing engine command>
#
# Usage: drop-spacetimedb-page-cache.sh [--once] [data-dir]
#   INTERVAL_MINUTES  minutes between passes, default 5

set -eu
LC_ALL=C
export LC_ALL

INTERVAL_MINUTES="${INTERVAL_MINUTES:-5}"
ONCE=0
DATA_DIR=/stdb/data

for arg in "$@"; do
    case "$arg" in
        --once) ONCE=1 ;;
        -*) echo "drop-cache: unknown option: $arg" >&2; exit 2 ;;
        *) DATA_DIR="$arg" ;;
    esac
done

case "$INTERVAL_MINUTES" in
    ''|*[!0-9]*|0) echo "drop-cache: INTERVAL_MINUTES must be a positive integer" >&2; exit 2 ;;
esac

# drop_pass [find tests...]: one pass over the history files matching the tests. A file the
# engine removes mid-pass is not an error, and neither is a data directory that does not
# exist yet.
drop_pass() {
    for dir in "$DATA_DIR"/replicas/*/clog "$DATA_DIR"/replicas/*/snapshots; do
        [ -d "$dir" ] || continue
        find "$dir" -type f "$@" -exec sh -c '
            for f in "$@"; do dd if="$f" iflag=nocache count=0 status=none 2>/dev/null || :; done
        ' sh {} + 2>/dev/null || :
    done
}

drop_pass
[ "$ONCE" -eq 0 ] || exit 0

echo "drop-cache: dropping history page cache every $INTERVAL_MINUTES min"
while sleep "$((INTERVAL_MINUTES * 60))"; do
    # Three intervals back, so a page still dirty in one pass is seen again by the next two.
    drop_pass -mmin "-$((INTERVAL_MINUTES * 3))"
done
