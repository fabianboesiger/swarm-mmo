#!/usr/bin/env sh
# Appoint or remove a moderator. Must run as the identity that published the database
# (the owner), which is what `require_service` checks.
#
#   scripts/mod.sh grant  <username|identity-hex> [server]
#   scripts/mod.sh revoke <username|identity-hex> [server] [--keep-sanctions]
#
# `revoke` lifts the bans and mutes that moderator issued alone, unless --keep-sanctions.
# The server defaults to "production"; pass "staging" or "local" to target another one.
set -eu

action="${1:-}"
player="${2:-}"
server="production"
keep="false"
for arg in "${3:-}" "${4:-}"; do
  case "$arg" in
    "") ;;
    --keep-sanctions) keep="true" ;;
    *) server="$arg" ;;
  esac
done

if [ -z "$action" ] || [ -z "$player" ]; then
  sed -n '2,9p' "$0"
  exit 1
fi

# Staging is a separate database on the maincloud server, as in publish-staging.sh, not a
# server of its own.
database="swarm-mmo"
if [ "$server" = "staging" ]; then
  database="swarm-mmo-staging-mmb95"
  server="maincloud"
fi

case "$action" in
  grant) spacetime call "$database" grant_moderator "$player" --server "$server" ;;
  revoke) spacetime call "$database" revoke_moderator "$player" "$keep" --server "$server" ;;
  *) echo "Unknown action: $action" >&2; exit 1 ;;
esac
