import { useEffect, useState } from "react";
import { DbConnection } from "./generated";
import { hexOf } from "./identityHex";
import { serverNow, sampleFromEvent } from "./serverClock";

/** `locked_until_ms` of our own action-meter row, or 0 when there is none. */
function lockedUntil(conn: DbConnection, myIdentity: string): number {
  // The subscription is scoped to this account, so the table holds only our own row; the
  // same `iter().find()` idiom every other owner-scoped read here uses, because
  // `myIdentity` is a hex string rather than an `Identity`.
  const row = [...conn.db.player_action_meter.iter()].find((m) => hexOf(m.identity) === myIdentity);
  return row ? Number(row.lockedUntilMs) : 0;
}

/**
 * Seconds left on the burst-rate lockout, which refuses every world-changing action, or 0
 * when there is none.
 *
 * A throttled call cannot report an error: returning `Err` would roll the transaction back
 * and take the lockout it just recorded with it, so the reducer commits and does nothing
 * instead (see `allow_action`). That makes this hook the only way a player finds out.
 * Without it their clicks would simply stop working with no explanation.
 *
 * Ticks once a second while a lockout is running so the countdown moves, and settles at 0
 * when there is none.
 */
export function useActionLockout(conn: DbConnection, myIdentity: string): number {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    // Row updates and the countdown share one recompute: the meter row changes when a
    // lockout starts or escalates, and the clock is what expires it.
    const recompute = (ctx?: unknown) => {
      if (ctx !== undefined) sampleFromEvent(ctx);
      const until = lockedUntil(conn, myIdentity);
      setSecondsLeft(Math.max(0, Math.ceil((until - serverNow()) / 1000)));
    };

    recompute();
    const table = conn.db.player_action_meter;
    table.onInsert(recompute);
    table.onUpdate(recompute);
    const timer = window.setInterval(recompute, 1000);

    return () => {
      table.removeOnInsert(recompute);
      table.removeOnUpdate(recompute);
      window.clearInterval(timer);
    };
  }, [conn, myIdentity]);

  return secondsLeft;
}
