import { MAX_LEVEL } from "./constants";
import { ringSegments, type Segment } from "./render/geometry";
import { LEVEL_RING_R, LEVEL_RING_WIDTH, SEGMENT_GAP, SEGMENT_UNLIT_ALPHA } from "./render/style";

/**
 * The level gauge: ten arc segments just outside a planet's rim, the first at the top,
 * filling clockwise, `level` of them in the owner's colour and the rest in the same colour
 * at SEGMENT_UNLIT_ALPHA.
 *
 * Every planet is drawn at PLANET_RADIUS, so the geometry is the same for all of them and
 * is computed once here; the render loop only adds a centre. Pure arithmetic, testable
 * without a canvas.
 */
export interface Gauge {
  /** Radius of the ring's centre line. */
  radius: number;
  /** Stroke width of every segment. Drawn with butt caps. */
  lineWidth: number;
  /** One entry per level, in draw order. */
  segments: Segment[];
  /** Alpha an unlit segment is stroked at, in the same colour as a lit one. */
  unlitAlpha: number;
}

export function planetGauge(radius: number = LEVEL_RING_R): Gauge {
  return {
    radius,
    lineWidth: LEVEL_RING_WIDTH,
    segments: ringSegments(MAX_LEVEL, SEGMENT_GAP),
    unlitAlpha: SEGMENT_UNLIT_ALPHA,
  };
}

/** The gauge every planet in the game is drawn with. Built once, read every frame. */
export const PLANET_GAUGE = planetGauge();

/**
 * Where segment `i` can be sampled on the canvas, as an offset from the planet centre in
 * world units: the middle of the arc, on the ring's centre line. The Playwright gauge test
 * reads a planet's level back out of the picture by comparing these points' brightness.
 */
export function segmentSamplePoint(g: Gauge, i: number): { x: number; y: number } {
  const a = g.segments[i].mid;
  return { x: Math.cos(a) * g.radius, y: Math.sin(a) * g.radius };
}
