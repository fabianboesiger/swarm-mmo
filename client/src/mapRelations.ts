// Who owns what, as the zoomed-out strategic and logistics maps see it.
//
// Every pass on those maps asks which side an owner is on and where a swarm or automation
// is headed. Swarm target owners resolve through `swarmTargetOwner`/`sunSwarmTargetOwner` in
// movements.ts, the same lookup the Focus panel's movement list uses; the maps used to look
// targets up by position against planets and suns only, so a swarm bound for a base, a
// comet or a black hole read as unowned whoever held it.
import type { Identity } from "spacetimedb";
import type { StrategicRelation } from "./constants";
import { relationOf } from "./mapCursor";
import type { MovementOwners } from "./movements";

/**
 * The strategic map's relation: the map cursor's rule, with no owner folded into "enemy",
 * since the map has no neutral colour for owners. `allies` includes `me`
 * (`DerivedData.myGroup`).
 */
export function strategicRelation(
  ownerHex: string | null | undefined,
  me: string,
  allies: ReadonlySet<string>,
): StrategicRelation {
  const rel = relationOf(ownerHex ?? null, me, allies);
  return rel === "neutral" ? "enemy" : rel;
}

export function isFriendly(rel: StrategicRelation): boolean {
  return rel === "self" || rel === "ally";
}

/**
 * How much a swarm line on the zoomed-out map concerns you: anyone else's, supply between
 * friends, your attacks, attacks on you. `SWARM_TIERS` lists them quietest first, the order
 * they are drawn in so the ones that matter end up on top.
 */
export type SwarmTier = "others" | "supply" | "outgoing" | "incoming";
export const SWARM_TIERS: readonly SwarmTier[] = ["others", "supply", "outgoing", "incoming"];

/** A neutral target is not friendly, so an attack on it is `outgoing` and someone else's is `others`. */
export function swarmTier(senderFriendly: boolean, targetFriendly: boolean): SwarmTier {
  if (senderFriendly) return targetFriendly ? "supply" : "outgoing";
  return targetFriendly ? "incoming" : "others";
}

type Placed = { x: number; y: number };

/** Owner lookups plus the positions an automation target resolves through. `DerivedData` fits. */
export interface TargetIndex extends MovementOwners {
  planetById: ReadonlyMap<bigint, Placed & { ownerHex: string | null }>;
  sunById: ReadonlyMap<bigint, Placed & { ownerHex: string | null }>;
  baseById: ReadonlyMap<bigint, { ownerId?: Identity | null; positionX: number; positionY: number }>;
}

/**
 * Where a planet attack automation fires at, or `undefined` if the target is not cached.
 * Exactly one of the three target ids is set; the others are 0, and the id kinds are
 * independent sequences, so the specific kinds are checked before the planet id.
 */
export function automationTargetPos(
  a: { targetPlanetId: bigint; targetSunId: bigint; targetBaseId: bigint },
  idx: TargetIndex,
): Placed | undefined {
  if (a.targetBaseId !== 0n) {
    const b = idx.baseById.get(a.targetBaseId);
    return b ? { x: b.positionX, y: b.positionY } : undefined;
  }
  if (a.targetSunId !== 0n) return idx.sunById.get(a.targetSunId);
  return idx.planetById.get(a.targetPlanetId);
}
