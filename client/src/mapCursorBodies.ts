// The map cursor's view of the world: every loaded body as a `MapBody`, garrisons brought
// up to now the same way the renderer and the Focus list bring them (see `focusCandidates`
// in GameCanvas), plus the hostile swarms heading for you.
import type { DbConnection } from "./generated";
import { probesOf } from "./units";
import type { Identity } from "spacetimedb";
import { hexOfOrNull } from "./identityHex";
import { bodyNameOf } from "./bodyNames";
import { computeProbes } from "./gameLogic";
import { baseSuperprobesNow, effectiveStats, type DerivedData } from "./derivedData";
import { relationOf, type MapBody } from "./mapCursor";
import type { IncomingSwarm } from "./mapCursorKeys";
import type { Movement } from "./movements";
import type { BodyKind } from "./targeting";

export function collectMapBodies(
  conn: DbConnection,
  myIdentity: string,
  allies: ReadonlySet<string>,
  derived: DerivedData,
  now: number,
): MapBody[] {
  const names = new Map<string, string>();
  const ownerName = (hex: string | null, id: Identity | null | undefined): string | undefined => {
    if (!hex || !id) return undefined;
    let n = names.get(hex);
    if (n === undefined) {
      n = conn.db.player.identity.find(id)?.username ?? "";
      names.set(hex, n);
    }
    return n || undefined;
  };
  const out: MapBody[] = [];
  const push = (kind: BodyKind, id: bigint, x: number, y: number, owner: Identity | null | undefined, level: number, probes: number) => {
    const ownerHex = hexOfOrNull(owner);
    out.push({
      kind,
      id,
      x,
      y,
      ownerHex,
      relation: relationOf(ownerHex, myIdentity, allies),
      level,
      probes,
      name: bodyNameOf(conn, kind, id),
      ownerName: ownerName(ownerHex, owner),
    });
  };
  for (const p of conn.db.planet.iter()) {
    const [interval, rate] = effectiveStats(derived, p);
    const elapsed = Math.max(0, now - Number(p.lastUpdateTick.toMillis()));
    const probes = computeProbes(probesOf(p), p.level, p.ownerId != null, elapsed, interval, rate);
    push("planet", p.planetId, p.positionX, p.positionY, p.ownerId, p.level, probes);
  }
  for (const s of conn.db.sun2.iter()) push("sun", s.sunId, s.positionX, s.positionY, s.ownerId, 0, probesOf(s));
  for (const b of conn.db.base.iter()) push("base", b.baseId, b.positionX, b.positionY, b.ownerId, b.level, baseSuperprobesNow(b, now));
  for (const bh of conn.db.black_hole.iter()) push("blackhole", bh.galaxyId, bh.positionX, bh.positionY, bh.ownerId, 0, probesOf(bh));
  for (const m of conn.db.meteorite2.iter()) push("comet", m.meteoriteId, m.positionX, m.positionY, m.ownerId, 0, probesOf(m));
  return out;
}

/** The hostile swarms among the movements, in the shape the cursor reads. */
export function incomingAttacks(movements: readonly Movement[]): IncomingSwarm[] {
  return movements
    .filter((m) => m.kind === "incomingAttack")
    .map(({ sourceX, sourceY, targetX, targetY, probes, arrivalMs }) => ({ sourceX, sourceY, targetX, targetY, probes, arrivalMs }));
}
