import { useEffect, useState } from "react";
import { DbConnection } from "./generated";
import { hexOf } from "./identityHex";
import { serverNow, sampleFromEvent } from "./serverClock";

/**
 * Which server meter a lockout countdown reads: the burst-rate gate (`player_action_meter`)
 * or one per-kind bucket in `player_rate_meter` (a `RATE_BUCKET_*` value).
 */
export type RateSource = { kind: "action" } | { kind: "bucket"; bucket: number };

/** `locked_until_ms` of our own row for `source`, or 0 when there is none. */
function lockedUntil(conn: DbConnection, myIdentity: string, source: RateSource): number {
  // The subscriptions are scoped to this account, so these tables hold only our own rows;
  // the same `iter().find()` idiom every other owner-scoped read here uses, because
  // `myIdentity` is a hex string rather than an `Identity`.
  const row = source.kind === "action"
    ? [...conn.db.player_action_meter.iter()].find((m) => hexOf(m.identity) === myIdentity)
    : [...conn.db.player_rate_meter.iter()].find(
        (m) => hexOf(m.identity) === myIdentity && m.bucket === source.bucket,
      );
  return row ? Number(row.lockedUntilMs) : 0;
}

interface WatchableTable<Ctx, Row> {
  onInsert(cb: (ctx: Ctx, row: Row) => void): void;
  onUpdate(cb: (ctx: Ctx, oldRow: Row, newRow: Row) => void): void;
  removeOnInsert(cb: (ctx: Ctx, row: Row) => void): void;
  removeOnUpdate(cb: (ctx: Ctx, oldRow: Row, newRow: Row) => void): void;
}

/** Call `cb` on every insert and update of `table`; returns the unsubscribe. */
function watch<Ctx, Row>(table: WatchableTable<Ctx, Row>, cb: (ctx: Ctx) => void): () => void {
  table.onInsert(cb);
  table.onUpdate(cb);
  return () => {
    table.removeOnInsert(cb);
    table.removeOnUpdate(cb);
  };
}

/**
 * Seconds left on one of the server's rate lockouts, or 0 when there is none.
 *
 * A throttled call cannot report an error: returning `Err` would roll the transaction back
 * and take the lockout it just recorded with it, so the reducer commits and does nothing
 * instead (see `allow_action` and `rate_bucket::allow_bucket`). That makes this hook the
 * only way a player finds out. Without it their clicks would simply stop working with no
 * explanation.
 *
 * Ticks once a second while a lockout is running so the countdown moves, and settles at 0
 * when there is none.
 */
export function useRateLockout(conn: DbConnection, myIdentity: string, source: RateSource): number {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const sourceKey = source.kind === "action" ? "action" : `bucket:${source.bucket}`;

  useEffect(() => {
    // Row updates and the countdown share one recompute: the meter row changes when a
    // lockout starts or escalates, and the clock is what expires it.
    const recompute = (ctx?: unknown) => {
      if (ctx !== undefined) sampleFromEvent(ctx);
      const until = lockedUntil(conn, myIdentity, source);
      setSecondsLeft(Math.max(0, Math.ceil((until - serverNow()) / 1000)));
    };

    recompute();
    const unsubscribe = source.kind === "action"
      ? watch(conn.db.player_action_meter, recompute)
      : watch(conn.db.player_rate_meter, recompute);
    const timer = window.setInterval(recompute, 1000);

    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
    // `source` is a fresh object each render; `sourceKey` is its identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn, myIdentity, sourceKey]);

  return secondsLeft;
}

const ACTION_SOURCE: RateSource = { kind: "action" };

/** Seconds left on the burst-rate lockout, which refuses every world-changing action. */
export function useActionLockout(conn: DbConnection, myIdentity: string): number {
  return useRateLockout(conn, myIdentity, ACTION_SOURCE);
}
