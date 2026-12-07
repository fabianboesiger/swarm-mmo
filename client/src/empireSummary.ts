// The three numbers the HUD's resource bar shows for the player's planets: how many there
// are, how many probes they hold between them right now, and how many they make a minute.
// Pure, so the arithmetic is tested without a connection.
import { computeProbes } from "./gameLogic";

export interface OwnedPlanet {
  /** Stored garrison at `lastUpdateMs`. */
  probes: number;
  level: number;
  lastUpdateMs: number;
  /** Production interval and probes per interval, as `effectiveStats` reports them (a sun's
   *  Construction bonus shortens the interval). */
  intervalMs: number;
  rate: number;
}

export interface EmpireSummary {
  planets: number;
  probes: number;
  perMinute: number;
  /** The largest garrison on any one planet right now: what an upgrade can spend. */
  maxProbes: number;
}

export function empireSummary(planets: readonly OwnedPlanet[], nowMs: number): EmpireSummary {
  let probes = 0;
  let perMinute = 0;
  let maxProbes = 0;
  for (const p of planets) {
    const now = computeProbes(p.probes, p.level, true, Math.max(0, nowMs - p.lastUpdateMs), p.intervalMs, p.rate);
    probes += now;
    maxProbes = Math.max(maxProbes, now);
    if (p.intervalMs > 0) perMinute += (p.rate * 60_000) / p.intervalMs;
  }
  return { planets: planets.length, probes, perMinute: Math.round(perMinute * 10) / 10, maxProbes };
}

/**
 * Whole minutes until `have` grows to `need` at `perMinute`, or null when it never will (no
 * production). 0 once it is there. Rounded up: "about 3 min" should not arrive after 3.
 */
export function minutesToAfford(have: number, need: number, perMinute: number): number | null {
  if (have >= need) return 0;
  if (perMinute <= 0) return null;
  return Math.ceil((need - have) / perMinute);
}
