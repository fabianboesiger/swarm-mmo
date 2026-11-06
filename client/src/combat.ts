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
import { TECH_ASSAULT_PER_LEVEL, TECH_DEFENCE_PER_LEVEL } from "./balance.generated";
// Type-only, so combat.ts keeps its light dependency graph: targeting.ts pulls in the
// generated SpacetimeDB bindings, and none of that is needed to do arithmetic.
import type { BodyKind } from "./targeting";

// Toughness and Salvage are absent here for the same reason: a single landing either wins or
// holds, and both only change what is left over afterwards.
/**
 * How much the Defense tech multiplies a garrison by for the win/loss decision. Applies
 * only to an owned planet inside the radius of a sun its own owner or their ally holds;
 * everywhere else — a neutral planet, a planet out in the open, and every sun — the level
 * is 0 and this is 1.
 */
export function defenceMultiplier(defenseLevel: number): number {
  return 1 + TECH_DEFENCE_PER_LEVEL * defenseLevel;
}

/**
 * The attacker's mirror of `defenceMultiplier`. Granted by the sun the swarm LAUNCHED from,
 * not the one it is flying at, so the level belongs to the source body.
 */
export function assaultMultiplier(assaultLevel: number): number {
  return 1 + TECH_ASSAULT_PER_LEVEL * assaultLevel;
}

/** The garrison the attacker actually has to out-number. Rust rounds half away from zero;
 *  so does `Math.round` for the non-negative values a garrison can take. */
export function effectiveDefence(garrison: number, defenseLevel: number): number {
  return Math.round(garrison * defenceMultiplier(defenseLevel));
}

/**
 * Arriving units needed to take the body. The server captures on a strict `>` between the
 * two scaled sides, so this inverts the attacker's own scaling: the smallest real send whose
 * effective count clears the effective garrison.
 *
 * Walked up from the closed-form candidate rather than trusted, because both sides round.
 * The division can land a probe either side of the boundary, and the dial's whole promise is
 * that the number it draws is the number that takes the planet.
 */
export function arrivingToCapture(
  garrison: number,
  defenseLevel: number,
  assaultLevel = 0
): number {
  const target = effectiveDefence(garrison, defenseLevel);
  const mult = assaultMultiplier(assaultLevel);
  let arriving = Math.max(1, Math.floor(target / mult));
  while (Math.round(arriving * mult) <= target) arriving += 1;
  while (arriving > 1 && Math.round((arriving - 1) * mult) > target) arriving -= 1;
  return arriving;
}

/**
 * Mirror of `arrival_resolver` in server/spacetimedb/src/launch_spec.rs: which combat
 * resolver an arriving swarm reaches, keyed by the TARGET alone. A planet and a comet fight
 * through `resolve_planet_combat`, which is what `arrivingToCapture` above models; a sun, a
 * base and a black hole fight through the plain `resolve_combat`, which reads no tech on
 * either side. `Record<BodyKind, boolean>` rather than a function with a default arm, so a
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
 * Arriving units needed to take `target`, applying both sides' tech only where the server's
 * own resolver would read it. THE entry point for the dial's capture mark — call sites that
 * reach for `arrivingToCapture` directly are re-deriving `arrival_resolver` themselves and
 * can drift the way the sun and base previews once did.
 */
export function arrivingToCaptureAt(
  target: BodyKind,
  garrison: number,
  defenseLevel: number,
  assaultLevel: number
): number {
  return COMBAT_TECH_APPLIES[target]
    ? arrivingToCapture(garrison, defenseLevel, assaultLevel)
    : arrivingToCapture(garrison, 0, 0);
}

/**
 * Arriving super-probes needed to take a base whose defence line counts its garrison for
 * `defPct` percent (100 none, 150 Bastion, 300 Citadel). Mirror of `resolve_base_combat`:
 * the base falls on a strict `>` against the scaled garrison, and the attacker is never
 * scaled. Pinned by the `fortified` rows of combat.json.
 */
export function arrivingToCaptureBase(garrison: number, defPct: number): number {
  return Math.floor((garrison * Math.max(1, defPct)) / 100) + 1;
}

// The payload the capture detent pays is `payloadToDeliver` in launchSpec.ts: it is the
// inverse of `arrivingUnits` and has a server twin to stay pinned against, which is where
// the mirrored launch rules live.
