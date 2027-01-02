// The automatic camera: given what the client already holds (swarms in its cache, and the
// black holes, meteorites and bases every client subscribes to whole), pick the next thing
// worth filming. It asks the server for nothing: a scene it cannot see from the cache does
// not exist for it. Pure, tested in cinematic.test.ts.
import { GRID_UNIT } from "../constants";
import { LANDING_ZOOM, type Shot, type SwarmPath } from "./shots";

/** Who a moment involves, from the viewing player's side. */
export type Relation = "mine" | "clan" | "others";

/** The kinds of moment the director can film, which are also the player's filters. */
export type MomentKind = "fight" | "blackHole" | "meteorite" | "base";
export const MOMENT_KINDS: readonly MomentKind[] = ["fight", "blackHole", "meteorite", "base"];

export type Scope = "mine" | "all";

export interface Moment {
  /** Stable across frames: the same swarm or body yields the same key. */
  key: string;
  kind: MomentKind;
  relation: Relation;
  /** World pixels. For a fight, the target. */
  x: number;
  y: number;
  /** Probes in a fight; 0 otherwise. */
  probes: number;
  /** A fight's path, which also gives its arrival time. */
  path?: SwarmPath;
}

export interface DirectorFilter {
  scope: Scope;
  kinds: ReadonlySet<MomentKind>;
}

/** One shot the director already made, for the novelty penalty. */
export interface Shown {
  key: string;
  x: number;
  y: number;
  at: number;
}

/** A fight landing sooner than this is too close to catch its approach. */
export const MIN_LEAD_MS = 2_500;
/** Fights landing within this are ideal; later ones score down. */
const IDEAL_LEAD_MS = 15_000;
/** How long a filmed place stays less interesting. */
export const NOVELTY_MS = 120_000;
const NOVELTY_RADIUS = 4 * GRID_UNIT;

const KIND_WEIGHT: Record<Exclude<MomentKind, "fight">, number> = {
  blackHole: 3,
  meteorite: 1.6,
  base: 1.2,
};

/** Hold length of a body shot, and how far in it starts. */
export const BODY_SHOT_MS = 7_000;
const BODY_ZOOM: Record<Exclude<MomentKind, "fight">, number> = {
  blackHole: 0.35,
  meteorite: 0.8,
  base: 0.7,
};
/** How long a swarm shot lingers on the landing. */
export const LANDING_HOLD_MS = 3_500;

export function passesFilter(m: Moment, f: DirectorFilter): boolean {
  if (!f.kinds.has(m.kind)) return false;
  return f.scope === "all" || m.relation !== "others";
}

/** How worth filming `m` is at `now`, 0 for not at all. */
export function scoreMoment(m: Moment, now: number, shown: readonly Shown[]): number {
  let score: number;
  if (m.kind === "fight") {
    if (!m.path) return 0;
    const lead = m.path.arrivalMs - now;
    if (lead < MIN_LEAD_MS) return 0;
    score = Math.log10(m.probes + 10) * (lead <= IDEAL_LEAD_MS ? 1 : IDEAL_LEAD_MS / lead);
  } else {
    score = KIND_WEIGHT[m.kind];
  }
  // The player's own side is the story a player wants to tell.
  if (m.relation === "mine") score *= 1.5;
  else if (m.relation === "clan") score *= 1.25;
  for (const s of shown) {
    if (now - s.at > NOVELTY_MS) continue;
    if (s.key === m.key) return 0;
    if (Math.hypot(s.x - m.x, s.y - m.y) < NOVELTY_RADIUS) score *= 0.25;
  }
  return score;
}

/** The best moment to film next, or null when nothing in scope is worth it. */
export function pickMoment(
  moments: Iterable<Moment>,
  filter: DirectorFilter,
  now: number,
  shown: readonly Shown[],
): Moment | null {
  let best: Moment | null = null;
  let bestScore = 0;
  for (const m of moments) {
    if (!passesFilter(m, filter)) continue;
    const s = scoreMoment(m, now, shown);
    if (s > bestScore) {
      best = m;
      bestScore = s;
    }
  }
  return best;
}

/** The shot that films `m`. */
export function shotFor(m: Moment): Shot {
  if (m.kind === "fight" && m.path) return { kind: "swarm", path: m.path, holdMs: LANDING_HOLD_MS };
  const kind = m.kind === "fight" ? "base" : m.kind;
  return { kind: "body", x: m.x, y: m.y, zoom: BODY_ZOOM[kind] ?? LANDING_ZOOM, durationMs: BODY_SHOT_MS };
}

/** Fights still worth catching, soonest first: the upcoming list. */
export function upcomingFights(moments: Iterable<Moment>, filter: DirectorFilter, now: number, limit: number): Moment[] {
  const out: Moment[] = [];
  for (const m of moments) {
    if (m.kind !== "fight" || !m.path || !passesFilter(m, filter)) continue;
    if (m.path.arrivalMs - now < MIN_LEAD_MS) continue;
    out.push(m);
  }
  out.sort((a, b) => a.path!.arrivalMs - b.path!.arrivalMs);
  return out.slice(0, limit);
}

/** Drop entries older than the novelty window, so the list stays short. */
export function pruneShown(shown: readonly Shown[], now: number): Shown[] {
  return shown.filter((s) => now - s.at <= NOVELTY_MS);
}

/**
 * How one swarm relates to the viewer, or null when it is not a fight: a launch at the
 * sender's own or an ally's body reinforces it, which is nothing to watch. A neutral target
 * counts, since taking it is still a capture.
 */
export function fightRelation(
  senderHex: string,
  targetOwnerHex: string | null,
  myIdentity: string,
  myGroup: ReadonlySet<string>,
): Relation | null {
  const senderFriendly = senderHex === myIdentity || myGroup.has(senderHex);
  if (targetOwnerHex !== null) {
    if (targetOwnerHex === senderHex) return null;
    const targetFriendly = targetOwnerHex === myIdentity || myGroup.has(targetOwnerHex);
    if (senderFriendly && targetFriendly) return null;
    if (senderHex === myIdentity || targetOwnerHex === myIdentity) return "mine";
    if (senderFriendly || targetFriendly) return "clan";
    return "others";
  }
  if (senderHex === myIdentity) return "mine";
  return senderFriendly ? "clan" : "others";
}

/** Relation of a body to the viewer by its owner. */
export function ownerRelation(ownerHex: string | null, myIdentity: string, myGroup: ReadonlySet<string>): Relation {
  if (ownerHex === myIdentity) return "mine";
  if (ownerHex !== null && myGroup.has(ownerHex)) return "clan";
  return "others";
}
