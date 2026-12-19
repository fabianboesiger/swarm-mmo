// What it takes to hold one of your planets against the swarms already flying at it.
//
// The defensive twin of the capture quote in combat.ts. That one answers "does ONE arriving
// swarm take the body"; this one has to answer for every swarm in the air at once, because a
// planet under attack usually has several inbound and the reinforcement has to survive all of
// them. Each landing is a separate battle, so the planet is walked through them in arrival
// order exactly as the server resolves them (`process_swarm_arrival` and
// `resolve_planet_combat` in server/spacetimedb/src/lib.rs): production up to the landing, then
// the fight, with Toughness refunding part of the loss on every hold.
//
// Pure, so it can be tested without a connection: the caller resolves positions, tech levels
// and pacts into the plain numbers below.
import { MAX_UPGRADE_LEVEL, TECH_TOUGHNESS_PER_LEVEL } from "./balance.generated";
import { NO_FIELDS, assaultMultiplier, defenceMultiplier, type CombatFields } from "./combat";

/** One swarm in flight at the defended planet. */
export interface InboundSwarm {
  arrivalMs: number;
  /** Probes that land. */
  arriving: number;
  /** False for your own swarms and your allies': those reinforce instead of fighting. */
  hostile: boolean;
  /** The sender's Assault level; 0 for a friendly swarm. */
  assaultLevel: number;
  /** The field effects of this fight (Staging over Shield, Bunker over Breach); none for a
   *  friendly swarm. */
  fields?: CombatFields;
}

/** The defended planet, in the server's own terms. */
export interface DefendedPlanet {
  /** The stored garrison, as of `lastTickMs`. */
  probes: number;
  lastTickMs: number;
  intervalMs: number;
  /** Probes per interval. The level is taken as fixed; see `defendQuote` for why. */
  rate: number;
  defenseLevel: number;
  toughnessLevel: number;
}

/**
 * The defender's side of `resolve_planet_combat_in_field`: the garrison left after holding,
 * or null when the swarm takes the planet. Same rounding as the server: both sides scaled and
 * rounded, a capture on a strict `>`, the survivors divided back out, and Toughness paid on
 * the real loss.
 */
export function holdAgainst(
  garrison: number,
  arriving: number,
  defenseLevel: number,
  toughnessLevel: number,
  assaultLevel: number,
  fields: CombatFields = NO_FIELDS,
): number | null {
  const defMult = defenceMultiplier(defenseLevel, fields.defence);
  const attMult = assaultMultiplier(assaultLevel, fields.attack);
  const effDef = Math.round(garrison * defMult);
  const effAtt = Math.round(arriving * attMult);
  if (effAtt > effDef) return null;
  const surviving = Math.min(garrison, Math.round((effDef - effAtt) / defMult));
  const lost = garrison - surviving;
  // The share first, as the server does: `lost * per_level * level` left to right rounds a
  // refund that lands on .5 a probe low.
  const toughnessShare = TECH_TOUGHNESS_PER_LEVEL * Math.min(toughnessLevel, MAX_UPGRADE_LEVEL);
  return surviving + Math.round(lost * toughnessShare);
}

/**
 * Whether the planet is still yours after every inbound swarm has landed, with `extra`
 * probes of yours landing at `landsAtMs`.
 *
 * Production is counted in whole intervals from the row's last tick, which combat never
 * resets, so the garrison at any landing is the stored one plus every interval up to it,
 * minus what the fights before it cost. A hostile swarm and a friendly one landing in the
 * same millisecond are taken hostile first: the server's order there is not something to
 * bet a planet on.
 */
export function holdsWith(
  planet: DefendedPlanet,
  swarms: readonly InboundSwarm[],
  extra: number,
  landsAtMs: number,
): boolean {
  const events: InboundSwarm[] = [
    ...swarms,
    { arrivalMs: landsAtMs, arriving: extra, hostile: false, assaultLevel: 0 },
  ].sort((a, b) => a.arrivalMs - b.arrivalMs || Number(b.hostile) - Number(a.hostile));
  let garrison = planet.probes;
  let ticksCounted = 0;
  for (const e of events) {
    const ticks = planet.intervalMs > 0
      ? Math.floor(Math.max(0, e.arrivalMs - planet.lastTickMs) / planet.intervalMs)
      : 0;
    if (ticks > ticksCounted) {
      garrison += (ticks - ticksCounted) * planet.rate;
      ticksCounted = ticks;
    }
    if (!e.hostile) {
      garrison += e.arriving;
      continue;
    }
    const left = holdAgainst(garrison, e.arriving, planet.defenseLevel, planet.toughnessLevel, e.assaultLevel, e.fields);
    if (left == null) return false;
    garrison = left;
  }
  return true;
}

export type DefendQuote =
  /** Nothing hostile is on its way. */
  | { kind: "none" }
  /** The planet holds against everything inbound without help. */
  | { kind: "holds" }
  /** No reinforcement landing at that time saves it: it falls before the help lands. */
  | { kind: "tooLate" }
  /** The fewest probes that have to land at `landsAtMs` for the planet to hold. `close` when
   *  a landing late in the window comes after a swarm that takes the planet: the send only
   *  holds if the launch is stamped in time, and the player should hear that. */
  | { kind: "need"; arriving: number; close: boolean };

/**
 * The smallest reinforcement that keeps the planet through every hostile swarm in `swarms`,
 * landing at `landsAtMs` or as late as `latestMs`.
 *
 * The window is the uncertainty in when the launch is stamped: the arrival time is set by the
 * server, a moment after the key. Every order the reinforcement could land in among the swarms
 * inside the window has to hold, because the fights round differently in each. Landing at a
 * swarm's own arrival time stands for "just after it", since a tie goes to the hostile swarm.
 * An order that cannot hold at any size is left out of the price and reported as `close`
 * rather than refused on: only when even the earliest landing is too late is there nothing to
 * send.
 *
 * The level is held fixed. That is exact as long as the planet is not on Auto upgrade, which
 * would spend the reinforcement on levels the moment it lands; the caller refuses that case
 * rather than quote it.
 *
 * Searched rather than solved: each landing rounds on both sides and Toughness refunds a
 * rounded share, so there is no closed form worth trusting. More probes never hold worse, so a
 * bisection finds the boundary, and the final walk down covers a rounding step that lets one
 * fewer probe hold as well.
 */
export function defendQuote(
  planet: DefendedPlanet,
  swarms: readonly InboundSwarm[],
  landsAtMs: number,
  latestMs: number = landsAtMs,
): DefendQuote {
  const hostile = swarms.filter((s) => s.hostile && s.arriving > 0);
  if (hostile.length === 0) return { kind: "none" };
  // Enough to absorb every hostile swarm's full effective strength with nothing else in the
  // garrison: a hold never costs more real probes than the attacker's effective count divided
  // by the defender's multiplier, which a Breach can push below 1.
  let hi = 1;
  for (const s of hostile) {
    const f = s.fields ?? NO_FIELDS;
    hi += Math.ceil(
      Math.ceil(s.arriving * assaultMultiplier(s.assaultLevel, f.attack)) / defenceMultiplier(planet.defenseLevel, f.defence),
    ) + 1;
  }

  const landings = [landsAtMs];
  for (const s of swarms) if (s.arrivalMs > landsAtMs && s.arrivalMs <= latestMs) landings.push(s.arrivalMs);
  if (latestMs > landsAtMs) landings.push(latestMs);
  if (!holdsWith(planet, swarms, hi, landsAtMs)) return { kind: "tooLate" };
  const possible = landings.filter((at) => holdsWith(planet, swarms, hi, at));
  const holds = (x: number) => possible.every((at) => holdsWith(planet, swarms, x, at));
  // A planet that holds unaided holds with help landing at any time, so `close` cannot be
  // set here.
  if (holds(0)) return { kind: "holds" };
  const close = possible.length < landings.length;

  let lo = 0;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (holds(mid)) hi = mid;
    else lo = mid;
  }
  while (hi > 1 && holds(hi - 1)) hi -= 1;
  return { kind: "need", arriving: hi, close };
}
