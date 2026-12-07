// The live empire summary, read off the connection's cache. The arithmetic is in
// empireSummary.ts; this is the part that walks the tables.
import { useSyncExternalStore } from "react";
import type { DbConnection } from "./generated";
import { createLiveStore, type LiveStore } from "./liveStore";
import { hexOf } from "./identityHex";
import { probesOf } from "./units";
import { serverNow } from "./serverClock";
import { buildBodyData, buildPlayerData, effectiveStats } from "./derivedData";
import { empireSummary, type EmpireSummary } from "./empireSummary";

/** How often the totals are recomputed. Production ticks once a minute at the fastest, so
 *  a few seconds is current enough, and it keeps a large empire's sum off every frame. */
export const REFRESH_MS = 3_000;

export function summariseEmpire(conn: DbConnection, myIdentity: string): EmpireSummary {
  const players = buildPlayerData(conn, myIdentity);
  const derived = { ...players, ...buildBodyData(conn, players) };
  const owned = [];
  for (const p of conn.db.planet.iter()) {
    if (p.ownerId == null || hexOf(p.ownerId) !== myIdentity) continue;
    const [intervalMs, rate] = effectiveStats(derived, p);
    owned.push({ probes: probesOf(p), level: p.level, lastUpdateMs: Number(p.lastUpdateTick.toMillis()), intervalMs, rate });
  }
  return empireSummary(owned, serverNow());
}

/** One store per connection and player, shared by every reader. A new connection after a
 *  reconnect gets its own, and the old one goes with its connection. */
const stores = new WeakMap<DbConnection, Map<string, LiveStore<EmpireSummary>>>();

function empireStore(conn: DbConnection, myIdentity: string): LiveStore<EmpireSummary> {
  let byPlayer = stores.get(conn);
  if (!byPlayer) stores.set(conn, (byPlayer = new Map()));
  let store = byPlayer.get(myIdentity);
  if (!store) {
    const planets = conn.db.planet;
    store = createLiveStore({
      compute: () => summariseEmpire(conn, myIdentity),
      watch: (onChange) => {
        planets.onInsert(onChange);
        planets.onUpdate(onChange);
        planets.onDelete(onChange);
        return () => {
          planets.removeOnInsert(onChange);
          planets.removeOnUpdate(onChange);
          planets.removeOnDelete(onChange);
        };
      },
      refreshMs: REFRESH_MS,
      isEmpty: (s) => s.planets === 0,
      quickMs: 200,
    });
    byPlayer.set(myIdentity, store);
  }
  return store;
}

/** The live summary, shared by every component that shows it and recomputed every
 *  `REFRESH_MS`. A capture shows within that; the first rows of a session show at once. */
export function useEmpireSummary(conn: DbConnection, myIdentity: string): EmpireSummary {
  const store = empireStore(conn, myIdentity);
  return useSyncExternalStore(store.subscribe, store.get);
}
