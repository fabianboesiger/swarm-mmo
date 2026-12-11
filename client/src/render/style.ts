// The map's drawing constants: how far each ring sits from a body, how thick it is, how
// fast things move. Shared by the game (GameCanvas), the landing scenes and the image
// generators, so all of them draw the same map.
//
// Rings stack outward from a body in one fixed order: the body's own ring (level gauge,
// meteorite timer, sun rays), then the threat countdown, then selection. Every distance
// below is measured from the body centre in world units.
import { PLANET_RADIUS, SUN_BODY_RADIUS_PX } from "../constants";
import type { BodyKind } from "../targeting";

/** The ten level segments sit just outside a planet's rim. */
export const LEVEL_RING_R = PLANET_RADIUS + 6.5;
export const LEVEL_RING_WIDTH = 3.5;
/** Gap between two segments, in radians. */
export const SEGMENT_GAP = 0.16;
/** An unlit segment: the same colour, faint enough to read as empty. */
export const SEGMENT_UNLIT_ALPHA = 0.2;

/** A meteorite's hour as twelve five-minute segments, a little further out. */
export const METEORITE_RING_R = PLANET_RADIUS + 7;
export const METEORITE_RING_WIDTH = 3;
export const METEORITE_SEGMENTS = 12;
export const METEORITE_SEGMENT_GAP = 0.12;
export const METEORITE_UNLIT_ALPHA = 0.14;

/** The production clock: a thin arc just inside the rim. */
export const PRODUCTION_ARC_R = PLANET_RADIUS - 4.5;
export const PRODUCTION_ARC_WIDTH = 1.5;
export const PRODUCTION_ARC_ALPHA = 0.55;

/** A body's outline. The stroke never drops under OUTLINE_MIN_PX screen pixels. */
export const OUTLINE_WIDTH = 2.25;
export const OUTLINE_MIN_PX = 1.1;
export const BASE_OUTLINE_WIDTH = 2.5;

/** Sun rays: sixteen, alternating long and short, turning once every SUN_RAY_PERIOD_MS. */
export const SUN_RAY_COUNT = 16;
export const SUN_RAY_GAP = 5;
export const SUN_RAY_LONG = 11;
export const SUN_RAY_SHORT = 7;
export const SUN_RAY_WIDTH = 3.2;
export const SUN_RAY_PERIOD_MS = 90_000;

/** Black hole: dashed rings falling from BH_RING_OUTER to BH_RING_INNER (multiples of the
 *  horizon radius), BH_RING_COUNT at a time, one fall every BH_RING_PERIOD_MS at speed 1. */
export const BH_RING_COUNT = 5;
export const BH_RING_INNER = 1.12;
export const BH_RING_OUTER = 2.62;
export const BH_RING_PERIOD_MS = 7000;
/** The photon ring on the horizon. */
export const BH_HORIZON_WIDTH = 3;
/** A shielded galaxy's barrier, as a multiple of the horizon radius. */
export const BH_SHIELD_R = 2.9;
/** How much faster the rings fall in each phase. */
export const BH_SPEED_SHIELDED = 0.7;
export const BH_SPEED_UNSTABLE_MAX = 2.6;

/** Influence radius: a faint fill and a dashed edge in screen pixels. */
export const INFLUENCE_FILL_ALPHA = 0.055;
export const INFLUENCE_EDGE_ALPHA = 0.38;
export const INFLUENCE_EDGE_DASH = [3, 7] as const;

/** How far the drawn body reaches, including its own ring. Threat and selection rings
 *  stack outside this. */
export function outerRadius(kind: BodyKind): number {
  switch (kind) {
    case "sun": return SUN_BODY_RADIUS_PX + SUN_RAY_GAP + SUN_RAY_LONG + 3;
    case "blackhole": return SUN_BODY_RADIUS_PX * 1.25;
    case "base": return PLANET_RADIUS + 16;
    default: return PLANET_RADIUS + 9;
  }
}
/** Where a line to or from a body stops, just clear of its rings. */
export function edgeRadius(kind: BodyKind): number {
  return outerRadius(kind) + 4;
}
/** The hostile-swarm countdown ring. */
export const THREAT_GAP = 6;
export const THREAT_RING_PX = 2.5;
/** The selection ring, outside everything else. */
export const SELECT_GAP = 13;
export const SELECT_RING_PX = 2;

/** Swarms in flight, in screen pixels unless noted. */
export const ROUTE_AHEAD_PX = 1.6;
export const ROUTE_AHEAD_SUPER_PX = 2.4;
export const ROUTE_AHEAD_ALPHA = 0.75;
export const ROUTE_BEHIND_PX = 1;
export const ROUTE_BEHIND_ALPHA = 0.22;
export const CHEVRON_PX = 7;
/** Formation dot radius and super-probe diamond size, world units at zoom 1. */
export const SWARM_DOT_R = 2.4;
export const SWARM_DIAMOND = 4.2;
/** How far a formation dot wobbles across its path. */
export const SWARM_WOBBLE = 2.2;
/** How far the count pill sits from the swarm's path. */
export const PILL_OFFSET_PX = 18;

/** Automation: dots every AUTOMATION_DOT_SPACING_PX crawling toward the target. */
export const AUTOMATION_DOT_PX = 3.2;
export const AUTOMATION_DOT_SPACING_PX = 9;
export const AUTOMATION_ALPHA = 0.7;
export const AUTOMATION_CRAWL_PX_PER_MS = 0.018;

/** Arrivals. */
export const HIT_MS = 750;
export const FLOAT_MS = 1300;
export const CAPTURE_SWEEP_MS = 650;

/** Zoom bands. */
export const GAUGE_LOD_ZOOM = 0.33;
export const COUNT_LOD_ZOOM = 0.36;
export const PILL_LOD_ZOOM = 0.33;
