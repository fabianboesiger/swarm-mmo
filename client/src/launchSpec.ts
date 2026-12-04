// The four attack pairings, and every rule that differs between them.
//
// Hand-written mirror of server/spacetimedb/src/launch_spec.rs — same function names in
// camelCase, same semantics — and pinned against it by the generated fixture in
// shared/fixtures/launch-spec.json, so a rule that moves on the server fails this side's tests.
//
// A launch has a source tier and a target tier, and almost everything about it follows
// from that pair: what one arriving unit costs, the smallest payload worth sending, the
// threshold range an automation may be set to, whether a body could aim at itself. Those
// rules used to be written out once per consumer — the launch reducer, the Command
// Center's preview, this mirror of it, the radial menu and the drag-to-launch quick send.
// They drifted: the previews kept charging the undiscounted SUPERPROBE_COST after the
// launcher started honouring the Conversion tech, so the Command Center reported sends as
// "skipped" that the drag path performed.
//
// Everything here is pure. Callers resolve the two circumstantial inputs — whether the
// launch point sits inside a friendly sun's radius, and the owner's Conversion level —
// and pass them in.
import {
  ATTACK_THRESHOLD_MAX,
  ATTACK_THRESHOLD_MIN,
  MEGAPROBE_COST,
  SUN_ATTACK_AUTO_THRESHOLD,
  SUPERPROBE_COST,
  TIERED_THRESHOLD_MAX,
  UNREACHABLE_LOSS_PCT,
  minPayloadFor,
  superProbeCostAtConversion,
  tieredThresholdFloor,
} from "./constants";
import { applyCrossGalaxyLoss } from "./gameLogic";
import { afterJump, beforeJump } from "./baseModules";

/**
 * Which (source, target) pairing a launch or automation belongs to. These strings are
 * `AttackDescriptor.key` in attackControls.ts — the descriptors were already keyed this
 * way, so the spec introduces no new vocabulary — and `LaunchKind::name()` server-side.
 */
export type LaunchKind =
  | "planet->planet"
  | "planet->sun"
  | "sun->sun"
  | "sun->blackhole"
  | "base->sun"
  | "base->blackhole";

import { BULK_MAX_BODIES, SUN_SMALL_SEND_THRESHOLD } from "./balance.generated";

/** Every variant, for the parity fixture and its coverage assertions. */
export const LAUNCH_KINDS: LaunchKind[] = [
  "planet->planet",
  "planet->sun",
  "sun->sun",
  "sun->blackhole",
  "base->sun",
  "base->blackhole",
];

/**
 * Bodies one bulk reducer call may carry. A larger selection is split into several calls by
 * `chunkBodies`.
 */
export { BULK_MAX_BODIES };

/**
 * Split a selection into calls of at most `BULK_MAX_BODIES`. Every bulk call site goes
 * through this, so no caller has to remember the cap and the server never has to refuse
 * one of ours.
 */
export function chunkBodies<T>(bodies: T[]): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < bodies.length; i += BULK_MAX_BODIES) {
    chunks.push(bodies.slice(i, i + BULK_MAX_BODIES));
  }
  return chunks;
}

/** Units one ARRIVING unit costs before any discount. Same-tier pairings convert
 *  nothing, so one unit costs one; the two tier-up pairings convert 100:1. */
export function baseUnitCost(kind: LaunchKind): number {
  switch (kind) {
    case "planet->sun": return SUPERPROBE_COST;
    case "sun->blackhole":
    case "base->blackhole":
      return MEGAPROBE_COST;
    default: return 1;
  }
}

/**
 * What one arriving unit costs a source with this friendly-sun proximity and Conversion
 * level. Only `planet->sun` is discountable — the Conversion tech prices super-probes and
 * nothing else, and only inside a friendly sun's radius — so every other pairing ignores
 * both inputs.
 */
export function unitCost(
  kind: LaunchKind,
  nearFriendlySun: boolean,
  conversionLevel: number,
): number {
  if (kind === "planet->sun" && nearFriendlySun) {
    return superProbeCostAtConversion(conversionLevel);
  }
  return baseUnitCost(kind);
}

/** The smallest payload a launch of `kind` is accepted at: enough that one unit survives
 *  the border toll and then converts. The number every launch reducer gates on.
 *
 *  `lossPct` is the target galaxy's border toll, 0 for a launch that stays inside one
 *  galaxy. `null` at UNREACHABLE_LOSS_PCT: nothing arrives at any payload, so there is no
 *  floor and the launch is refused outright. */
export function payloadFloor(
  kind: LaunchKind,
  nearFriendlySun: boolean,
  conversionLevel: number,
  lossPct: number,
): number | null {
  return minPayloadFor(unitCost(kind, nearFriendlySun, conversionLevel), lossPct);
}

/**
 * The inclusive threshold range the automation setter for `kind` accepts.
 *
 * Deliberately UNDISCOUNTED, unlike `payloadFloor`: a relay fires for as long as it is
 * set, so a floor priced at today's Conversion discount would keep firing after the sun
 * that granted it changed hands, burning the source's whole output on a timer.
 */
export function relayThresholdRange(
  kind: LaunchKind,
  lossPct: number,
): [number, number] | null {
  switch (kind) {
    // A planet→planet relay converts nothing, so it keeps the non-tiered range whatever
    // the border costs — but it still has to cross, so an unreachable target rules it out
    // like any other pairing.
    case "planet->planet":
      return payloadFloor(kind, false, 0, lossPct) === null
        ? null
        : [ATTACK_THRESHOLD_MIN, ATTACK_THRESHOLD_MAX];
    // A relay converts nothing, so the lowest threshold worth allowing is a garrison worth
    // sending at all: one super-probe within a galaxy, and whatever survives the border
    // across one. Picking the floor gives the relay the behaviour it had when the pairing
    // took no threshold, and everything above it makes the sun bank first.
    // A Shipyard has no automation; "base->sun" answers what "sun->sun" does so the range
    // stays total, as on the server.
    case "sun->sun":
    case "base->sun": {
      const floor = payloadFloor(kind, false, 0, lossPct);
      return floor === null
        ? null
        : [Math.max(SUN_ATTACK_AUTO_THRESHOLD, floor), TIERED_THRESHOLD_MAX];
    }
    default: {
      const floor = tieredThresholdFloor(baseUnitCost(kind), lossPct);
      return floor === null ? null : [floor, TIERED_THRESHOLD_MAX];
    }
  }
}

/** The payload below which a manual send of `kind` counts as small: the floor an attack
 *  automation of that pairing is held to, at no border toll, and for sun-to-sun the higher
 *  `SUN_SMALL_SEND_THRESHOLD`. Small swarms are rationed (the small-send bucket for single
 *  sends, the small-swarm allowance for multi-body and Command Center sends), never refused
 *  for being small as such. Mirror of `small_send_threshold`. */
export function smallSendThreshold(kind: LaunchKind): number {
  const relay = relayThresholdRange(kind, 0)?.[0] ?? 1;
  return kind === "sun->sun" || kind === "base->sun" ? Math.max(relay, SUN_SMALL_SEND_THRESHOLD) : relay;
}

/** The additional floor a PLANET-sourced automation's threshold is held to, given its
 *  source planet's level. A level-L planet produces L probes per production tick, so a
 *  flat floor makes a maxed planet fire ten times as often as a level-1 one for the same
 *  standing order; scaling the floor by level keeps that firing interval level-invariant
 *  instead. `Math.max(level, 1)` so a level-0 (freshly neutral) planet keeps the 100-probe
 *  minimum rather than losing it. Mirror of `source_level_floor`. */
export function sourceLevelFloor(level: number): number {
  return ATTACK_THRESHOLD_MIN * Math.max(level, 1);
}

/**
 * `relayThresholdRange`, additionally raised to `sourceLevelFloor(level)`. For
 * PLANET-sourced automations only ("planet->planet", "planet->sun") — a sun has no level,
 * so this is a composition on top of `relayThresholdRange` rather than a change to it.
 * Mirror of `planet_relay_threshold_range`.
 */
export function planetRelayThresholdRange(
  kind: LaunchKind,
  lossPct: number,
  level: number,
): [number, number] | null {
  const range = relayThresholdRange(kind, lossPct);
  if (range === null) return null;
  const [floor, ceiling] = range;
  return [Math.min(ceiling, Math.max(floor, sourceLevelFloor(level))), ceiling];
}

/** Whether an automation of `kind` aims at the tier above its source. */
export function relayTargetsUpperTier(kind: LaunchKind): boolean {
  return kind === "planet->sun" || kind === "sun->blackhole" || kind === "base->blackhole";
}

/** Whether source and target are the same tier, so the two ids come from one table and a
 *  body could aim at itself. The tier-up pairings draw from disjoint id spaces. */
export function sameTier(kind: LaunchKind): boolean {
  return kind === "planet->planet" || kind === "sun->sun";
}

/** The units that actually arrive from a payload of `probes`: the border toll first, then
 *  the conversion, in the order the server applies them. */
export function arrivingUnits(
  kind: LaunchKind,
  nearFriendlySun: boolean,
  conversionLevel: number,
  lossPct: number,
  probes: number,
): number {
  const cost = Math.max(1, unitCost(kind, nearFriendlySun, conversionLevel));
  return Math.floor(applyCrossGalaxyLoss(probes, lossPct) / cost);
}

/**
 * The payload one source must pay for `required` units to arrive: the inverse of
 * `arrivingUnits`, which takes the border toll first and then converts.
 *
 * Both steps floor, so the closed form can land a unit short at the rounding boundary. The
 * candidate is therefore corrected by walking, which keeps this honest without duplicating
 * the toll arithmetic. `unitCost` is the source's own discounted cost, as
 * `collectAttackSources` already resolved it.
 *
 * Returns null when no payload up to `max` gets there, and at a 100% toll, where none does.
 */
export function payloadToDeliver(
  required: number,
  unitCost: number,
  lossPct: number,
  max: number,
): number | null {
  if (required <= 0) return null;
  if (lossPct >= UNREACHABLE_LOSS_PCT) return null;
  const cost = Math.max(1, unitCost);
  const arriving = (probes: number) => Math.floor(applyCrossGalaxyLoss(probes, lossPct) / cost);
  // Closed-form start, then correct: the toll is an integer division, so `required · cost`
  // scaled by the surviving fraction can sit one probe below the boundary.
  const survivingPct = 100 - Math.max(0, lossPct);
  let probes = Math.max(1, Math.ceil((required * cost * 100) / survivingPct));
  while (probes <= max && arriving(probes) < required) probes++;
  if (probes > max) return null;
  // The closed form can also overshoot, for the same reason. Walk back to the smallest
  // payload that still delivers, so nothing is paid that does not have to be.
  while (probes > 1 && arriving(probes - 1) >= required) probes--;
  return probes;
}

/**
 * `probes` trimmed to what actually converts: the smallest payload that still delivers
 * everything `probes` would have delivered. The difference is the part that would have been
 * destroyed on arrival, and it stays at the source instead.
 *
 * At a 0% toll this is `Math.floor(probes / unitCost) * unitCost`, the whole multiples of
 * the conversion. Across a border the toll is taken first and is a percentage, so the
 * loss-free payloads are not evenly spaced and the inverse above is what finds them.
 *
 * Returns null when nothing arrives at all, which every launch path already refuses at
 * `payloadFloor`.
 */
export function lossFreePayload(
  probes: number,
  unitCost: number,
  lossPct: number,
): number | null {
  const cost = Math.max(1, unitCost);
  const arriving = Math.floor(applyCrossGalaxyLoss(probes, lossPct) / cost);
  if (arriving <= 0) return null;
  return payloadToDeliver(arriving, cost, lossPct, probes);
}

/** A Warp Gate as the jump selector sees it: where it stands. */
export interface GatePoint {
  id: bigint;
  x: number;
  y: number;
}

/**
 * The exit gate the send dial's "Jump via" selector starts on: the friendly gate (never the
 * source itself) nearest the target, or `null` (fly direct) when the source gate is at least
 * as close to the target as every other gate.
 */
export function defaultJumpGate(
  source: GatePoint,
  target: { x: number; y: number },
  gates: readonly GatePoint[],
): bigint | null {
  const d2 = (g: { x: number; y: number }) => (g.x - target.x) ** 2 + (g.y - target.y) ** 2;
  let best: GatePoint | null = null;
  for (const g of gates) {
    if (g.id === source.id) continue;
    if (best === null || d2(g) < d2(best)) best = g;
  }
  return best !== null && d2(best) < d2(source) ? best.id : null;
}

/**
 * The units that land from a payload of `count` that jumps first and then flies on from the
 * exit gate: the jump loss, then the toll into the exit gate's galaxy (`jumpTollPct`), then
 * the toll from there to the target (`lossPct`), then the conversion. The same order the
 * server applies them in (`launch_from_shipyard`).
 */
export function arrivingAfterJump(count: number, jumpTollPct: number, lossPct: number, unitCost: number): number {
  return Math.floor(applyCrossGalaxyLoss(afterJump(count, jumpTollPct), lossPct) / Math.max(1, unitCost));
}

/** The smallest payload that still lands `floor`'s worth after a jump at `jumpTollPct`.
 *  Infinity if none, which includes every jump into a closed galaxy. */
export function jumpedFloor(floor: number, jumpTollPct: number): number {
  return Number.isFinite(floor) ? (beforeJump(floor, jumpTollPct) ?? Infinity) : Infinity;
}
