import type { SourceKind } from "./attackControls";
import { dropVerdict, type BodyKind } from "./targeting";

/** A body a source might send at, as the Focus panel reads it off the local tables. */
export interface TargetCandidate {
  kind: BodyKind;
  id: bigint;
  /** Grid position. */
  x: number;
  y: number;
  ownerHex: string | null;
  level: number;
  probes: number;
}

export type TargetRelation = "self" | "ally" | "enemy" | "neutral";

export interface NearbyTarget extends TargetCandidate {
  /** Straight-line distance from the source, in grid cells. */
  distance: number;
  relation: TargetRelation;
}

/** How many targets the list offers. Enough to choose from, short enough to read aloud. */
export const NEARBY_TARGET_LIMIT = 12;

/**
 * The targets a source can send at, nearest first: the Focus panel's stand-in for looking
 * at the map around a planet and dragging onto a neighbour. Legal pairings only, by the
 * same `dropVerdict` a drag is judged by, so nothing is offered that the drop would refuse.
 * Ties break on ascending id so the list does not reshuffle as rows stream in.
 *
 * Only what is loaded can be listed: bodies nobody on your side owns stream in for the part
 * of the map the camera is on, which is why the panel centres the camera on the source
 * before it asks.
 */
export function nearbyTargets(
  source: { kind: SourceKind; id: bigint; x: number; y: number },
  candidates: Iterable<TargetCandidate>,
  me: string,
  allies: ReadonlySet<string>,
  limit = NEARBY_TARGET_LIMIT,
): NearbyTarget[] {
  const out: NearbyTarget[] = [];
  for (const c of candidates) {
    if (c.kind === source.kind && c.id === source.id) continue;
    if (!dropVerdict(source.kind, { kind: c.kind, isSource: false }).ok) continue;
    const relation: TargetRelation =
      c.ownerHex === null ? "neutral" : c.ownerHex === me ? "self" : allies.has(c.ownerHex) ? "ally" : "enemy";
    out.push({ ...c, distance: Math.hypot(c.x - source.x, c.y - source.y), relation });
  }
  out.sort((a, b) => a.distance - b.distance || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return out.slice(0, limit);
}
