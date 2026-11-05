import { DbConnection } from "./generated";
import { probesOf } from "./units";
import type { Identity } from "spacetimedb";
import { hexOf, hexOfOrNull } from "./identityHex";
import { computeSwarmProgress, computeSwarmHeadPosition } from "./gameLogic";
import type { DerivedData } from "./derivedData";

/**
 * How one in-flight swarm relates to the viewing player, mirroring the split the server
 * makes on arrival (`are_allied`, see `process_swarm_arrival`): a swarm reinforces an
 * allied or self-owned target and attacks anything else.
 *
 * `attack`/`move`/`support` are the player's own launches; `incomingSupport`/
 * `incomingAttack` are someone else's, arriving at the player. A swarm that involves
 * neither side (an ally's launch at another ally, or two enemies fighting each other) is
 * none of these — `classifyMovement` returns null and the Focus panel does not list it.
 */
export type MovementKind = "attack" | "move" | "support" | "incomingSupport" | "incomingAttack";

/**
 * Classify one swarm from the viewing player's perspective.
 *
 * `targetOwnerHex` is null for an unowned target, which counts as hostile — the same
 * rule the strategic map uses (`strategicRelationOf`: no owner is never "self" or "ally").
 * `allyHexes` is expected to already include `myIdentity` (as `getAllianceHexes` returns),
 * but this function does not rely on that: self is always checked first.
 */
export function classifyMovement(
  senderHex: string,
  targetOwnerHex: string | null,
  myIdentity: string,
  allyHexes: ReadonlySet<string>,
): MovementKind | null {
  if (senderHex === myIdentity) {
    if (targetOwnerHex === myIdentity) return "move";
    if (targetOwnerHex !== null && allyHexes.has(targetOwnerHex)) return "support";
    return "attack";
  }
  if (targetOwnerHex === myIdentity) {
    return allyHexes.has(senderHex) ? "incomingSupport" : "incomingAttack";
  }
  return null;
}

/**
 * Which of a `swarm` row's four target columns is the real one. `target_sun_id`,
 * `target_base_id` and `target_meteorite_id` are sentinel columns that default to 0, and
 * exactly one of the four is ever set — checked in the same order
 * `process_swarm_arrival` dispatches on server-side. Pure and exported so the priority
 * order itself is unit-testable without a live `DbConnection`: `collectMovements` needs
 * one to resolve the target's OWNER, but which table it looks in is decided here first.
 */
export function swarmTargetKind(s: {
  targetSunId: bigint;
  targetBaseId: bigint;
  targetMeteoriteId: bigint;
}): "sun" | "base" | "comet" | "planet" {
  if (s.targetSunId !== 0n) return "sun";
  if (s.targetBaseId !== 0n) return "base";
  if (s.targetMeteoriteId !== 0n) return "comet";
  return "planet";
}

/** The swarm's current position along its line, in grid units. */
export function movementPosition(
  m: { sourceX: number; sourceY: number; targetX: number; targetY: number; launchMs: number; arrivalMs: number },
  now: number,
): { x: number; y: number } {
  const progress = computeSwarmProgress(m.launchMs, m.arrivalMs, now);
  return computeSwarmHeadPosition(m.sourceX, m.sourceY, m.targetX, m.targetY, progress);
}

/** One row of the Focus panel's movement list. `table` plus `swarmId` is the unique key:
 *  `swarm` and `sun_swarm2` are separate auto-increment sequences, so ids collide across
 *  them. */
export interface Movement {
  table: "swarm" | "sunSwarm";
  swarmId: bigint;
  kind: MovementKind;
  senderHex: string;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  launchMs: number;
  arrivalMs: number;
  probes: number;
}

/** A `swarm` row, narrowed to the fields `buildMovements` reads. Structural rather than
 *  the generated `Swarm` type, so a test can build one by hand without the SDK. */
export interface SwarmRow {
  swarmId: bigint;
  ownerId: Identity;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  targetPlanetId: bigint;
  targetSunId: bigint;
  targetBaseId: bigint;
  targetMeteoriteId: bigint;
  probeCount: number;
  probeCountHi: number;
  launchTime: { toMillis(): bigint };
  arrivalTime: { toMillis(): bigint };
}

/** A `sun_swarm2` row, narrowed the same way. */
export interface SunSwarmRow {
  swarmId: bigint;
  ownerId: Identity;
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  targetSunId: bigint;
  targetBlackHole: boolean;
  probeCount: number;
  probeCountHi: number;
  launchTime: { toMillis(): bigint };
  arrivalTime: { toMillis(): bigint };
}

/**
 * The id -> owner lookups a swarm's target is resolved through, instead of the SDK's
 * `table.col.find()` — a full table scan (see the SDK's `#makeReadonlyIndex`, whose own
 * comment reads "this just scans the whole table"), run once per swarm. `DerivedData`
 * satisfies this structurally, so `collectMovements` passes it straight through.
 *
 * `ReadonlyMap`, not `Map`: `Map` is invariant in its value type, so `DerivedData`'s
 * `Map<bigint, Base>` would not be assignable to a `Map<bigint, { ownerId?: ... }>`
 * parameter without a cast. `ReadonlyMap` is covariant and accepts it directly.
 */
export interface MovementOwners {
  planetById: ReadonlyMap<bigint, { ownerHex: string | null }>;
  sunById: ReadonlyMap<bigint, { ownerHex: string | null }>;
  baseById: ReadonlyMap<bigint, { ownerId?: Identity | null }>;
  meteoriteById: ReadonlyMap<bigint, { ownerId?: Identity | null }>;
  blackHoleById: ReadonlyMap<bigint, { ownerId?: Identity | null }>;
}

/**
 * Owner of the body a planet swarm is headed for: a hex for an owned body, `null` for a
 * neutral one, `undefined` when the body is not in the cache. Shared with the strategic and
 * logistics maps, which classify the same swarms.
 *
 * Without `swarmTargetKind`, a base- or comet-bound swarm used to fall into the planet
 * lookup, resolve `planet_id = 0`, and be classified as if it had no target at all: an own
 * resupply read as an attack, and an enemy's attack on the target was dropped rather than
 * reported as incoming.
 */
export function swarmTargetOwner(
  s: { targetPlanetId: bigint; targetSunId: bigint; targetBaseId: bigint; targetMeteoriteId: bigint },
  owners: MovementOwners,
): string | null | undefined {
  switch (swarmTargetKind(s)) {
    case "sun": return owners.sunById.get(s.targetSunId)?.ownerHex;
    case "base": return ownerOfRow(owners.baseById.get(s.targetBaseId));
    case "comet": return ownerOfRow(owners.meteoriteById.get(s.targetMeteoriteId));
    case "planet": return owners.planetById.get(s.targetPlanetId)?.ownerHex;
  }
}

/**
 * As `swarmTargetOwner`, for a sun swarm. A galaxy's black hole is keyed by its galaxy id,
 * carried in `targetSunId` when `targetBlackHole` is set — see the
 * `SunSwarm.target_black_hole` field comment. This is why the black hole lookup must never
 * fall back to `sunById`: a sun and a galaxy draw from independent auto-inc sequences, so a
 * shared id would resolve to an unrelated real sun instead.
 */
export function sunSwarmTargetOwner(
  s: { targetSunId: bigint; targetBlackHole: boolean },
  owners: MovementOwners,
): string | null | undefined {
  return s.targetBlackHole
    ? ownerOfRow(owners.blackHoleById.get(s.targetSunId))
    : owners.sunById.get(s.targetSunId)?.ownerHex;
}

function ownerOfRow(row: { ownerId?: Identity | null } | undefined): string | null | undefined {
  return row ? hexOfOrNull(row.ownerId) : undefined;
}

/**
 * Every in-flight swarm relevant to `myIdentity`: their own launches (attack/move/support)
 * and anything landing on their own bodies (incomingSupport/incomingAttack). Requires the
 * cache to already hold both the swarm's own row and its target body's row — see
 * `setFocusSubscription` for the queries that guarantee this while the panel is open.
 *
 * Pure: takes the swarm rows and the owner lookups rather than a live connection, so it is
 * unit-testable without a `DbConnection` and so a caller controls exactly where the O(1)
 * owner maps come from (see `collectMovements` below, the one production caller).
 */
export function buildMovements(
  swarms: Iterable<SwarmRow>,
  sunSwarms: Iterable<SunSwarmRow>,
  owners: MovementOwners,
  myIdentity: string,
  allyHexes: ReadonlySet<string>,
): Movement[] {
  const out: Movement[] = [];

  for (const s of swarms) {
    const senderHex = hexOf(s.ownerId);
    const targetOwnerHex = swarmTargetOwner(s, owners) ?? null;
    const kind = classifyMovement(senderHex, targetOwnerHex, myIdentity, allyHexes);
    if (!kind) continue;
    out.push({
      table: "swarm",
      swarmId: s.swarmId,
      kind,
      senderHex,
      sourceX: s.sourceX,
      sourceY: s.sourceY,
      targetX: s.targetX,
      targetY: s.targetY,
      launchMs: Number(s.launchTime.toMillis()),
      arrivalMs: Number(s.arrivalTime.toMillis()),
      probes: probesOf(s),
    });
  }

  for (const s of sunSwarms) {
    const senderHex = hexOf(s.ownerId);
    const targetOwnerHex = sunSwarmTargetOwner(s, owners) ?? null;
    const kind = classifyMovement(senderHex, targetOwnerHex, myIdentity, allyHexes);
    if (!kind) continue;
    out.push({
      table: "sunSwarm",
      swarmId: s.swarmId,
      kind,
      senderHex,
      sourceX: s.sourceX,
      sourceY: s.sourceY,
      targetX: s.targetX,
      targetY: s.targetY,
      launchMs: Number(s.launchTime.toMillis()),
      arrivalMs: Number(s.arrivalTime.toMillis()),
      probes: probesOf(s),
    });
  }

  return out;
}

/**
 * `buildMovements`, wired to a live connection and the canvas's cached `DerivedData`
 * (`GameCanvas.tsx`'s `getDerived()`, reached through `listMovements()` on the handle).
 *
 * `derived` must have been built for `myIdentity` — true of `getDerived()`, false of
 * `PlanetMenus.tsx`'s `derivedFor`, which passes `""` and so has no use for `myGroup`.
 * `derived.myGroup` (me + clanmates) is exactly what `getAllianceHexes` computes, already
 * cached and invalidated only on `clan_member2` change, so this reads it instead of
 * re-scanning the world's clan roster.
 */
export function collectMovements(conn: DbConnection, myIdentity: string, derived: DerivedData): Movement[] {
  return buildMovements(conn.db.swarm.iter(), conn.db.sun_swarm2.iter(), derived, myIdentity, derived.myGroup);
}
