// What it takes to capture a body, and what that costs at the source.
//
// Hand-written mirror of the win condition in server/spacetimedb/src/lib.rs
// (`resolve_combat` and `resolve_planet_combat`). The attack dial draws a detent at the
// smallest send that takes the target, so these numbers are a promise made to the player
// before they commit a stockpile: they have to be the server's numbers, not an estimate.
//
// Scope, deliberately narrow: this answers "does one arriving swarm take the body", which
// is the only question a single-source launch asks. It does NOT model a sequence of
// landings. Several swarms resolve as separate battles and Toughness refunds part of the
// defender's losses on every hold, so a summed arriving count can clear the garrison on
// paper and still lose — garrison 1000 with Toughness 100 holds against two swarms of 600,
// recovering to 700 in between. The dial hides the detent for a multi-source selection
// rather than pretend otherwise.
//
import {
  TECH_ASSAULT_PER_LEVEL,
  TECH_BOMBARD_PER_LEVEL,
  TECH_DEFENCE_PER_LEVEL,
  TECH_RAMPARTS_PER_LEVEL,
} from "./balance.generated";
import { capTechMult, techBonus } from "./constants";
// Type-only, so combat.ts keeps its light dependency graph: targeting.ts pulls in the
// generated SpacetimeDB bindings, and none of that is needed to do arithmetic.
import type { BodyKind } from "./targeting";

// Toughness and Salvage are absent here for the same reason: a single landing either wins or
// holds, and both only change what is left over afterwards.
/**
 * How much the defender's side counts for in a planet fight: Defense times the field
 * multiplier `field` (Bunker over Breach at the defended body), through the combined cap.
 * Defense is a probe tech and applies wherever the owner's planet stands; a neutral planet
 * has no owner to hold it, so callers pass level 0 and field 1 for one.
 */
export function defenceMultiplier(defenseLevel: number, field = 1): number {
  return capTechMult(techBonus(TECH_DEFENCE_PER_LEVEL, defenseLevel) * field);
}

/**
 * The attacker's mirror of `defenceMultiplier`: Assault times `field` (Staging at the launch
 * point over Shield where it lands), through the combined cap.
 */
export function assaultMultiplier(assaultLevel: number, field = 1): number {
  return capTechMult(techBonus(TECH_ASSAULT_PER_LEVEL, assaultLevel) * field);
}

/** The field multipliers of one planet fight: `attack` (Staging over Shield) and `defence`
 *  (Bunker over Breach). Both 1 where no field effect is in play. */
export interface CombatFields {
  attack: number;
  defence: number;
}

export const NO_FIELDS: CombatFields = { attack: 1, defence: 1 };

/** The garrison the attacker actually has to out-number. Rust rounds half away from zero;
 *  so does `Math.round` for the non-negative values a garrison can take. */
export function effectiveDefence(garrison: number, defenseLevel: number, defField = 1): number {
  return Math.round(garrison * defenceMultiplier(defenseLevel, defField));
}

/** The smallest real send whose scaled count (`Math.round(n · mult)`) strictly beats
 *  `target`. Walked from the closed form, because the rounding can land a probe either side
 *  of the boundary. */
function arrivingToBeat(target: number, mult: number): number {
  let arriving = Math.max(1, Math.floor(target / mult));
  while (Math.round(arriving * mult) <= target) arriving += 1;
  while (arriving > 1 && Math.round((arriving - 1) * mult) > target) arriving -= 1;
  return arriving;
}

/**
 * Arriving units needed to take a planet. The server captures on a strict `>` between the
 * two scaled sides (`resolve_planet_combat_in_field`), so this inverts the attacker's own
 * scaling: the smallest real send whose effective count clears the effective garrison.
 */
export function arrivingToCapture(
  garrison: number,
  defenseLevel: number,
  assaultLevel = 0,
  fields: CombatFields = NO_FIELDS,
): number {
  const target = effectiveDefence(garrison, defenseLevel, fields.defence);
  return arrivingToBeat(target, assaultMultiplier(assaultLevel, fields.attack));
}

/**
 * Mirror of `arrival_resolver` in server/spacetimedb/src/launch_spec.rs: which combat
 * resolver an arriving swarm reaches, keyed by the TARGET alone. A planet and a comet fight
 * through `resolve_planet_combat`, which is what `arrivingToCapture` above models; a sun, a
 * base and a black hole read no probe tech on either side (only the base techs: Bombard,
 * `arrivingToCaptureBombard`, and Ramparts, `arrivingToCaptureBase`). `Record<BodyKind, boolean>` rather than a function with a default arm, so a
 * sixth body kind is a compile error here rather than a wildcard that quietly assumes tech
 * applies.
 */
export const COMBAT_TECH_APPLIES: Record<BodyKind, boolean> = {
  planet: true,
  comet: true,
  sun: false,
  base: false,
  blackhole: false,
};

/**
 * Arriving units needed to take `target`, applying both sides' tech (and, at a planet, the
 * field effects) only where the server's own resolver would read them. THE entry point for the dial's
 * capture mark — call sites that reach for `arrivingToCapture` directly are re-deriving
 * `arrival_resolver` themselves and can drift the way the sun and base previews once did.
 */
export function arrivingToCaptureAt(
  target: BodyKind,
  garrison: number,
  defenseLevel: number,
  assaultLevel: number,
  fields: CombatFields = NO_FIELDS,
): number {
  // A comet fights with both sides' tech but no field effect, as on the server.
  return COMBAT_TECH_APPLIES[target]
    ? arrivingToCapture(garrison, defenseLevel, assaultLevel, target === "planet" ? fields : NO_FIELDS)
    : arrivingToCapture(garrison, 0, 0);
}

/**
 * Arriving super-probes needed to take a base whose defence line counts its garrison for
 * `defPct` percent (100 none, then Bastion, Citadel, Fortress) and whose owner holds
 * `rampartsLevel` of Ramparts, through the combined cap. Mirror of `resolve_base_combat`,
 * worked in basis points the same way: the base falls on a strict `>` against the scaled
 * garrison, and the attacker is never scaled. A neutral base has no owner: pass 100 and 0.
 */
export function arrivingToCaptureBase(garrison: number, defPct: number, rampartsLevel = 0): number {
  const ramparts = capTechMult(techBonus(TECH_RAMPARTS_PER_LEVEL, rampartsLevel));
  const bp = Math.max(1, Math.round(Math.max(1, defPct) * 100 * ramparts));
  return Math.floor((garrison * bp) / 10_000) + 1;
}

/**
 * Arriving units needed to take a sun or a black hole with a swarm launched from one of the
 * attacker's bases, whose owner holds `bombardLevel` of Bombard. Mirror of
 * `resolve_bombard_combat`: the garrison is unscaled, the attacker counts
 * `cap(1 + TECH_BOMBARD_PER_LEVEL · level)`. Level 0 is the plain `garrison + 1`.
 */
export function arrivingToCaptureBombard(garrison: number, bombardLevel: number): number {
  if (bombardLevel === 0) return garrison + 1;
  return arrivingToBeat(garrison, capTechMult(techBonus(TECH_BOMBARD_PER_LEVEL, bombardLevel)));
}

// The payload the capture detent pays is `payloadToDeliver` in launchSpec.ts: it is the
// inverse of `arrivingUnits` and has a server twin to stay pinned against, which is where
// the mirrored launch rules live.
