// The director's view of the world, read from rows the client already holds: the swarms in
// its cache (the viewport's tiles, its own automations and anything aimed at it) and the
// black holes, meteorites and bases every client holds whole. Nothing here subscribes to
// anything, so filming adds no server work beyond the camera moving, as a player panning.
import type { DbConnection } from "../generated";
import { GRID_UNIT, UNREACHABLE_LOSS_PCT } from "../constants";
import { blackHoleClock } from "../gameLogic";
import { hexOf, hexOfOrNull } from "../identityHex";
import { sunSwarmTargetOwner, swarmTargetOwner, type MovementOwners } from "../movements";
import { probesOf } from "../units";
import { fightRelation, ownerRelation, type Moment } from "./director";
import type { SwarmPath } from "./shots";

interface PathRow {
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  launchTime: { toMillis(): bigint };
  arrivalTime: { toMillis(): bigint };
}

/** A swarm row's path in world pixels. Rows carry grid cells. */
export function pathOf(row: PathRow): SwarmPath {
  return {
    sx: row.sourceX * GRID_UNIT,
    sy: row.sourceY * GRID_UNIT,
    tx: row.targetX * GRID_UNIT,
    ty: row.targetY * GRID_UNIT,
    launchMs: Number(row.launchTime.toMillis()),
    arrivalMs: Number(row.arrivalTime.toMillis()),
  };
}

export interface MomentContext {
  conn: DbConnection;
  owners: MovementOwners;
  myIdentity: string;
  myGroup: ReadonlySet<string>;
  /** Server-corrected clock. */
  now: number;
}

/** Every moment the cache holds right now. */
export function collectMoments(c: MomentContext): Moment[] {
  const out: Moment[] = [];
  const { conn, owners, myIdentity, myGroup, now } = c;

  for (const s of conn.db.swarm.iter()) {
    const arrivalMs = Number(s.arrivalTime.toMillis());
    if (arrivalMs <= now) continue;
    const senderHex = hexOf(s.ownerId);
    const relation = fightRelation(senderHex, swarmTargetOwner(s, owners) ?? null, myIdentity, myGroup);
    if (!relation) continue;
    const path = pathOf(s);
    out.push({ key: `s${s.swarmId}`, kind: "fight", relation, x: path.tx, y: path.ty, probes: probesOf(s), path });
  }
  for (const s of conn.db.sun_swarm2.iter()) {
    const arrivalMs = Number(s.arrivalTime.toMillis());
    if (arrivalMs <= now) continue;
    const senderHex = hexOf(s.ownerId);
    const relation = fightRelation(senderHex, sunSwarmTargetOwner(s, owners) ?? null, myIdentity, myGroup);
    if (!relation) continue;
    const path = pathOf(s);
    out.push({ key: `u${s.swarmId}`, kind: "fight", relation, x: path.tx, y: path.ty, probes: probesOf(s), path });
  }

  // A black hole is worth a look while it can be taken or is eating its garrison.
  for (const bh of conn.db.black_hole.iter()) {
    const galaxy = conn.db.galaxy.galaxyId.find(bh.galaxyId);
    const age = galaxy ? now - Number(galaxy.createdAt.toMillis()) : 0;
    const { phase } = blackHoleClock(age, galaxy?.crossLossPct ?? UNREACHABLE_LOSS_PCT);
    if (phase !== "capturable" && phase !== "unstable") continue;
    out.push({
      key: `b${bh.galaxyId}`, kind: "blackHole",
      relation: ownerRelation(hexOfOrNull(bh.ownerId), myIdentity, myGroup),
      x: bh.positionX * GRID_UNIT, y: bh.positionY * GRID_UNIT, probes: 0,
    });
  }
  for (const m of conn.db.meteorite2.iter()) {
    out.push({
      key: `m${m.meteoriteId}`, kind: "meteorite",
      relation: ownerRelation(hexOfOrNull(m.ownerId), myIdentity, myGroup),
      x: m.positionX * GRID_UNIT, y: m.positionY * GRID_UNIT, probes: 0,
    });
  }
  // Only a neutral base: an owned one is a fortress that sits still.
  for (const b of conn.db.base.iter()) {
    if (b.ownerId) continue;
    out.push({
      key: `a${b.baseId}`, kind: "base", relation: "others",
      x: b.positionX * GRID_UNIT, y: b.positionY * GRID_UNIT, probes: 0,
    });
  }
  return out;
}

/** The newest swarm of this player's launched at or after `sinceMs`, for "film my next
 *  attack". Null until one appears. */
export function newestOwnSwarm(conn: DbConnection, myIdentity: string, sinceMs: number): SwarmPath | null {
  let best: SwarmPath | null = null;
  const consider = (row: PathRow & { ownerId: Parameters<typeof hexOf>[0] }) => {
    if (hexOf(row.ownerId) !== myIdentity) return;
    const p = pathOf(row);
    if (p.launchMs < sinceMs) return;
    if (!best || p.launchMs > best.launchMs) best = p;
  };
  for (const s of conn.db.swarm.iter()) consider(s);
  for (const s of conn.db.sun_swarm2.iter()) consider(s);
  return best;
}
