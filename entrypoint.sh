#!/bin/sh
set -eu

# Module name to publish under — same source/default as server.ts (VITE_MODULE_NAME).
MODULE_NAME="${VITE_MODULE_NAME:-swarm-mmo}"

# Both are required to publish the module to the internal SpacetimeDB.
: "${SPACETIMEDB_INTERNAL_URL:?SPACETIMEDB_INTERNAL_URL must be set}"
: "${SPACETIMEDB_TOKEN:?SPACETIMEDB_TOKEN must be set}"

# `spacetime publish --server` wants an http(s):// URL and panics on a ws(s):// scheme
# ("Invalid protocol: ws"). SPACETIMEDB_INTERNAL_URL is often set to the ws(s):// address,
# so map the scheme the same way server.ts does (ws -> http, wss -> https).
PUBLISH_URL=$(printf '%s' "$SPACETIMEDB_INTERNAL_URL" | sed -e 's|^wss://|https://|' -e 's|^ws://|http://|')

# The service token. With SPACETIMEDB_JWT_PRIV_KEY_B64 set (the SpacetimeDB service's own
# signing key, JWT_PRIV_KEY_B64), mint it afresh from that key for the identity the stored
# SPACETIMEDB_TOKEN names, and use it for both the publish below and the web server.
#
# The stored token was issued by auth.spacetimedb.com, so the database checks it against that
# issuer's published key. When the issuer rotated that key (December 2026) every boot failed
# the publish with "401 Invalid token: InvalidSignature" and the container crashed. A token
# signed by the database's own key depends on nothing outside this deployment, and keeps the
# same owner identity because that is derived from the token's iss and sub alone.
#
# Without the key variable the stored token is used unchanged, as before.
if [ -n "${SPACETIMEDB_JWT_PRIV_KEY_B64:-}" ]; then
  SPACETIMEDB_TOKEN=$(node mint-service-token.mjs)
  export SPACETIMEDB_TOKEN
  echo "Service token minted from the database's signing key."
  # Only the mint needs the key. Dropped here so the web server exec'd below, which runs
  # with this environment, never holds a key that can sign a token for any identity.
  unset SPACETIMEDB_JWT_PRIV_KEY_B64
else
  echo "SPACETIMEDB_JWT_PRIV_KEY_B64 unset: using SPACETIMEDB_TOKEN as stored."
fi

# Authenticate the CLI non-interactively with the service-account token, then publish the
# prebuilt WASM module (built in the Docker image, not here) to the internal SpacetimeDB.
#
# NEVER add `-c` / `--clear-database` / `--delete-data` here. This runs on every container
# boot, so a data-clearing flag would wipe the live world on an ordinary restart. `-y` is
# safe: it only skips the "clients will be disconnected" confirmation that an additive
# schema change triggers. A change that genuinely could not be applied without dropping
# rows aborts the publish instead ("would require manual migration or deletion of data and
# --delete-data was not specified"), which is the behaviour we want — fail the deploy
# rather than destroy the database.
echo "Publishing module '${MODULE_NAME}' to ${PUBLISH_URL} ..."
spacetime login --token "$SPACETIMEDB_TOKEN"
spacetime publish "$MODULE_NAME" \
  --server "$PUBLISH_URL" \
  --bin-path module.wasm \
  -y

# Apply pending one-time data migrations (server/spacetimedb/src/migrations.rs). Safe to
# run on every boot: each migration is guarded by a row in the `applied_migration` table,
# so this is a no-op except on the first boot after a new migration ships.
#
# Deliberately NOT fatal, unlike the publish above. Migrations are designed to degrade
# safely when they do not run — the tech re-pricing keeps the previous pricing curve live
# until its marker row exists, so a skipped migration leaves the game consistent rather
# than half-applied. Refusing to start the web server over it would take the whole site
# down to fix an economy tweak, which is the worse trade. Failures are logged loudly and
# the next boot retries.
echo "Applying data migrations for '${MODULE_NAME}' ..."
if spacetime call "$MODULE_NAME" migration_update --server "$PUBLISH_URL"; then
  echo "Data migrations up to date."
else
  echo "WARNING: migration_update failed. The module is published and the app will start," >&2
  echo "         but any pending one-time migration has NOT been applied. Retry with:" >&2
  echo "         spacetime call ${MODULE_NAME} migration_update --server ${PUBLISH_URL}" >&2
fi

# Runtime memory bounds for the Node web process. Left unset, RSS grows slowly and steadily
# over days with no cap and nothing to explain it: this box reports 48 visible CPUs, and
# glibc's default arena count is 8x that, so this process (V8's platform workers, libuv's
# pool, its ArrayBuffer sweeper) can spread its allocations across dozens of 64 MiB arenas
# that each only return memory when their own top chunk is free. glibc also raises its mmap
# threshold every time a large block is freed (up to 32 MiB), and after that anything below
# the new threshold comes from the brk heap and cannot be returned unless it happens to sit
# at the top — this process routinely frees blocks that size (the `/sql` JSON bodies for
# push_subscription and human_attestation2, leaderboard scans, coalesced proxy socket reads).
#
# MALLOC_ARENA_MAX caps the arena sprawl; MALLOC_MMAP_THRESHOLD_ fixes the mmap threshold so
# it stops adapting, so anything >= 128 KiB is mmapped and genuinely returned to the OS on
# free; MALLOC_TRIM_THRESHOLD_ makes the one remaining (main) arena give its top back once
# more than 1 MiB sits free there. All three are overridable from a Railway variable without
# a rebuild, in case one needs retuning.
#
# --max-old-space-size bounds V8's heap instead of leaving it to grow toward the ~4 GB
# default this box's memory would imply, which gives V8 no pressure to run the major GCs
# that release the malloc-backed buffers behind Buffers and sockets in the first place.
# 512 MB is comfortably above the heap this process actually uses (watch the `Memory:` line
# server.ts logs) while still forcing regular collection.
#
# See client/src/memoryReport.ts and the `Memory:` log line in server.ts for how to tell
# whether these are working: `heap_size_limit` at boot should read this value, and `native`
# (rss minus what V8 itself accounts for) should plateau rather than climb.
export MALLOC_ARENA_MAX="${MALLOC_ARENA_MAX:-2}"
export MALLOC_MMAP_THRESHOLD_="${MALLOC_MMAP_THRESHOLD_:-131072}"
export MALLOC_TRIM_THRESHOLD_="${MALLOC_TRIM_THRESHOLD_:-1048576}"

# The bundle built by client/vite.config.server.ts. Plain node: nothing transpiles at
# runtime, so no TypeScript toolchain sits resident in the web process for the life of the
# container. `--enable-source-maps` picks up server.js.map so stack traces name the original
# .ts files.
exec node --enable-source-maps --max-old-space-size="${NODE_MAX_OLD_SPACE_MB:-512}" server.js
