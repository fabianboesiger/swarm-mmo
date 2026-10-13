import { useEffect } from "react";
import type { DbConnection } from "./generated";
import type { GameLog } from "./generated/types";
import { hexOf } from "./identityHex";
import { serverNow } from "./serverClock";
import { LOG_TYPE_CONQUERED } from "./constants";
import { trackOnce } from "./track";

/** Same cutoff LogAnnouncer uses: older entries are the backlog a fresh subscription replays. */
const FRESH_MS = 5_000;

/**
 * Reports the player's first planet capture to analytics (see track.ts). Watches the log
 * table rather than the planet table because a capture is exactly one CONQUERED entry for
 * this player, whereas the planet table also changes hands on gifts and spawns.
 * Renders nothing.
 */
export default function FunnelTracker({ conn, myIdentity }: { conn: DbConnection; myIdentity: string }) {
  useEffect(() => {
    const onInsert = (_ctx: unknown, row: GameLog) => {
      if (row.logType !== LOG_TYPE_CONQUERED) return;
      if (hexOf(row.playerId) !== myIdentity) return;
      if (serverNow() - Number(row.timestamp.toMillis()) > FRESH_MS) return;
      trackOnce("first_capture");
    };
    conn.db.game_log2.onInsert(onInsert);
    return () => conn.db.game_log2.removeOnInsert(onInsert);
  }, [conn, myIdentity]);
  return null;
}
