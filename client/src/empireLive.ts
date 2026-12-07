// The live empire summary, read off the connection's cache. The arithmetic is in
// empireSummary.ts; this is the part that walks the tables.
import { useEffect, useState } from "react";
import type { DbConnection } from "./generated";
import { useDbChange } from "./useDbChange";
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


/** The live summary, recomputed on a timer for production and soon after the planet rows
 *  change, so a capture or the first rows of a fresh session show without waiting. */
export function useEmpireSummary(conn: DbConnection, myIdentity: string): EmpireSummary {
  const [summary, setSummary] = useState<EmpireSummary>(() => summariseEmpire(conn, myIdentity));
  const planetsVersion = useDbChange([conn.db.planet], 1000);
  useEffect(() => {
    const tick = () => setSummary(summariseEmpire(conn, myIdentity));
    tick();
    const id = window.setInterval(tick, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [conn, myIdentity, planetsVersion]);
  return summary;
}
