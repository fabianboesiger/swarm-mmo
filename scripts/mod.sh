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
server="${3:-production}"
keep="false"
[ "${4:-}" = "--keep-sanctions" ] && keep="true"

if [ -z "$action" ] || [ -z "$player" ]; then
  sed -n '2,10p' "$0"
  exit 1
fi

case "$action" in
  grant) spacetime call swarm-mmo grant_moderator "$player" --server "$server" ;;
  revoke) spacetime call swarm-mmo revoke_moderator "$player" "$keep" --server "$server" ;;
  *) echo "Unknown action: $action" >&2; exit 1 ;;
esac
