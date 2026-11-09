/* eslint-disable react-refresh/only-export-components --
   The on/off preference sits next to the component it switches. */
import { useEffect } from "react";
import type { DbConnection } from "./generated";
import type { GameLog } from "./generated/types";
import { announce } from "./announcer";
import { hexOf } from "./identityHex";
import { logTitle, renderLogRow } from "./logDetail";
import { hiddenFlagEnabled, setHiddenFlagEnabled } from "./storage";
import { serverNow } from "./serverClock";
import { useT } from "./i18n";

const OFF_KEY = "swarm_announce_events_off";

/** Whether game events are read out. On unless the player turned it off. */
export function eventAnnouncementsEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return hiddenFlagEnabled(OFF_KEY);
}

export function setEventAnnouncementsEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  setHiddenFlagEnabled(OFF_KEY, enabled);
}

/** Entries older than this when they arrive are the backlog a fresh subscription replays,
 *  not something that just happened. */
const FRESH_MS = 5_000;

/**
 * Reads new log entries to a screen reader as they arrive: a planet attacked, taken or
 * lost, a swarm incoming, a clan invite. It is what a sighted player notices from the map
 * and the Logs dot, and a blind player would otherwise only find by opening the Logs.
 *
 * Only this player's entries, and only ones written after they arrived: the log table
 * replays the stored backlog when it first loads, which is history, not news. The server
 * already leaves out the log types the player unsubscribed from, so those stay silent too.
 * Renders nothing; the announcer's live region does the speaking.
 */
export default function LogAnnouncer({ conn, myIdentity }: { conn: DbConnection; myIdentity: string }) {
  const t = useT();
  useEffect(() => {
    const onInsert = (_ctx: unknown, row: GameLog) => {
      if (!eventAnnouncementsEnabled()) return;
      if (hexOf(row.playerId) !== myIdentity) return;
      if (serverNow() - Number(row.timestamp.toMillis()) > FRESH_MS) return;
      announce(`${logTitle(row.logType, t)}: ${renderLogRow(row, t)}`);
    };
    // A repeat merged into an existing row arrives as an update, not an insert, and is
    // news all the same.
    const onUpdate = (ctx: unknown, _old: GameLog, row: GameLog) => onInsert(ctx, row);
    conn.db.game_log2.onInsert(onInsert);
    conn.db.game_log2.onUpdate(onUpdate);
    return () => {
      conn.db.game_log2.removeOnInsert(onInsert);
      conn.db.game_log2.removeOnUpdate(onUpdate);
    };
  }, [conn, myIdentity, t]);
  return null;
}
