#!/bin/sh
#
# Tests for drop-spacetimedb-page-cache.sh.
#
# `dd` and `sleep` are stubbed through PATH: the first records which files the script asked
# to drop, the second ends the loop after a set number of passes. That the real dd call empties
# the cache is a property of the kernel, checked by hand against a live server.
#
# Usage: sh scripts/test-drop-spacetimedb-page-cache.sh

set -eu
LC_ALL=C
export LC_ALL

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
DROP="$SCRIPT_DIR/drop-spacetimedb-page-cache.sh"
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT INT TERM
REAL_PATH=$PATH

passed=0
failed=0

check() { # check <name> <expected> <actual>
    if [ "$2" = "$3" ]; then
        passed=$((passed + 1))
    else
        failed=$((failed + 1))
        printf 'FAIL: %s\n  expected: %s\n  actual:   %s\n' "$1" "$2" "$3"
    fi
}

mkdir -p "$WORK/bin"
cat > "$WORK/bin/dd" <<'STUB'
#!/bin/sh
echo "$*" >> "$DD_LOG"
STUB
# Succeeds $SLEEPS times, then fails, which is what ends the script's loop.
cat > "$WORK/bin/sleep" <<'STUB'
#!/bin/sh
echo "$1" >> "$SLEEP_LOG"
[ "$(wc -l < "$SLEEP_LOG")" -le "$SLEEPS" ]
STUB
chmod +x "$WORK/bin/dd" "$WORK/bin/sleep"

DATA="$WORK/data dir"
R="$DATA/replicas/1"
mkdir -p "$R/clog" "$R/snapshots/2.snapshot_dir/objects/ab" "$DATA/control-db"
echo old > "$R/clog/1.stdb.log"
echo new > "$R/clog/2.stdb.log"
echo obj > "$R/snapshots/2.snapshot_dir/objects/ab/cd"
echo ctl > "$DATA/control-db/db"
touch -t 202001010000 "$R/clog/1.stdb.log" "$R/snapshots/2.snapshot_dir/objects/ab/cd"

DD_LOG="$WORK/dd.log"; SLEEP_LOG="$WORK/sleep.log"; SLEEPS=0
export DD_LOG SLEEP_LOG SLEEPS

run() { : > "$DD_LOG"; : > "$SLEEP_LOG"; PATH="$WORK/bin:$REAL_PATH" sh "$DROP" "$@"; }
visited() { sed -e 's/^if=//' -e 's/ iflag=.*//' -e 's|.*/||' "$DD_LOG" | sort | tr '\n' ' '; }

before=$(find "$DATA" -type f -exec ls -l --time-style=full-iso {} + | cksum)

run --once "$DATA"
check "one pass covers every history file and nothing else" "1.stdb.log 2.stdb.log cd " "$(visited)"
check "--once never sleeps" "0" "$(wc -l < "$SLEEP_LOG" | tr -d ' ')"
check "only ever reads zero blocks, never writes" "0" \
    "$(grep -vc 'iflag=nocache count=0' "$DD_LOG" || :)"
check "never names an output file" "0" "$(grep -c 'of=' "$DD_LOG" || :)"

SLEEPS=1; INTERVAL_MINUTES=2 run "$DATA" > /dev/null || :
check "a later pass revisits only recently written files" \
    "1.stdb.log 2.stdb.log 2.stdb.log cd " "$(visited)"
check "sleeps for the interval" "120" "$(head -n 1 "$SLEEP_LOG")"

SLEEPS=0
run --once "$WORK/missing" && rc=0 || rc=$?
check "a data directory that does not exist yet is not an error" "0" "$rc"

for bad in 0 abc -5; do
    INTERVAL_MINUTES=$bad run --once "$DATA" 2>/dev/null && rc=0 || rc=$?
    check "INTERVAL_MINUTES=$bad is refused" "2" "$rc"
done
run --bogus 2>/dev/null && rc=0 || rc=$?
check "unknown option is refused" "2" "$rc"

# The real dd, so the arguments are known to be accepted and to leave the files alone.
sh "$DROP" --once "$DATA"
dd if="$R/clog/1.stdb.log" iflag=nocache count=0 status=none && rc=0 || rc=$?
check "the real dd accepts the arguments" "0" "$rc"
check "files are untouched" "$before" \
    "$(find "$DATA" -type f -exec ls -l --time-style=full-iso {} + | cksum)"

echo "$passed passed, $failed failed"
[ "$failed" -eq 0 ]
