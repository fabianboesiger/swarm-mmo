// The live empire summary, read off the connection's cache. The arithmetic is in
// empireSummary.ts; this is the part that walks the tables.
import { useSyncExternalStore } from "react";
import type { DbConnection } from "./generated";
import { createLiveStore, type LiveStore } from "./liveStore";
import { hexKey, identityIs } from "./identityHex";
import type { PlanetEntry } from "./planetIndex";
import { probesOf } from "./units";
import { serverNow } from "./serverClock";
import { buildBodyData, buildPlayerData, effectiveStats, productionInputsKey } from "./derivedData";
import { RowMemo } from "./rowMemo";
import { empireSummary, type EmpireSummary, type OwnedPlanet } from "./empireSummary";

/** How often the totals are recomputed. Production ticks once a minute at the fastest, so
 *  a few seconds is current enough, and it keeps a large empire's sum off every frame. */
export const REFRESH_MS = 3_000;

/** Handed to `buildBodyData` instead of re-indexing every cached planet: `effectiveStats`
 *  never reads the index, and with the Focus panel open the cache is the whole empire. */
const NO_PLANETS: ReadonlyMap<bigint, PlanetEntry> = new Map();

/**
 * Each planet's summary input is kept in `memo` between runs and worked out again only for a
 * changed row, or for every row when the owner's friendly circles or Construction level
 * change. Checking every planet against every circle on every run was most of the cost for a
 * large empire. A one-shot caller can leave `memo` out.
 */
export function summariseEmpire(
  conn: DbConnection,
  myIdentity: string,
  memo: RowMemo<OwnedPlanet> = new RowMemo(),
): EmpireSummary {
  const me = hexKey(myIdentity);
  const players = buildPlayerData(conn, myIdentity);
  const derived = { ...players, ...buildBodyData(conn, players, NO_PLANETS) };
  memo.begin(productionInputsKey(derived, myIdentity));
  const owned = [];
  for (const p of conn.db.planet.iter()) {
    if (!identityIs(p.ownerId, me)) continue;
    owned.push(memo.get(p, (row) => {
      const [intervalMs, rate] = effectiveStats(derived, row);
      return { probes: probesOf(row), level: row.level, lastUpdateMs: Number(row.lastUpdateTick.toMillis()), intervalMs, rate };
    }));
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
    const memo = new RowMemo<OwnedPlanet>();
    store = createLiveStore({
      compute: () => summariseEmpire(conn, myIdentity, memo),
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
