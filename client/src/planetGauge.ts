import { MAX_LEVEL, PLANET_RADIUS } from "./constants";

/**
 * The level gauge drawn just inside a planet's rim.
 *
 * Every planet is drawn at PLANET_RADIUS, so its level is read off ten tick slots around
 * the rim rather than off its size: slot 0 at the top, filling clockwise, `level` of them
 * lit in the owner's colour and the rest half as long and nearly transparent, so the
 * filled arc reads as a level before any single tick is resolved.
 *
 * Two things follow from the radius being constant, and both are why this lives here
 * rather than in the render loop. The geometry is identical for every planet, so it is
 * computed once into PLANET_GAUGE and the loop only adds a body centre — no trigonometry
 * per planet per frame. And it is pure arithmetic, so it is testable without a canvas.
 *
 * Lengths, width, alpha and the clockwise-from-top order were chosen in a design mock-up
 * comparing planets against suns.
 */

/** One tick as an offset from the body centre: (x0, y0) is the inner end, (x1, y1) the
 *  end at the rim. */
export interface GaugeTick {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Gauge {
  /** One entry per level slot, in draw order: slot 0 at the top, then clockwise. */
  lit: GaugeTick[];
  /** The same slots at half the length, for the levels not reached. */
  unlit: GaugeTick[];
  /** Stroke width for both. Drawn with round caps. */
  lineWidth: number;
  /** Alpha an unlit tick is stroked at, in the same colour as a lit one. */
  unlitAlpha: number;
}

/** Faint enough to read as an empty slot, present enough to stay countable. */
export const GAUGE_UNLIT_ALPHA = 0.16;

export function planetGauge(radius: number): Gauge {
  // Ticks hang inward off the rim: the outer end sits under the 1.5 px outline, so the
  // gauge reads as part of the edge instead of a second ring floating inside it. Both the
  // length and the width have floors so the gauge survives on a small body, neither of
  // which binds at a planet's 38 px.
  const outer = radius - 1.5;
  const litLen = Math.max(4, radius * 0.24);
  const litInner = outer - litLen;
  const unlitInner = outer - litLen / 2;
  const lit: GaugeTick[] = [];
  const unlit: GaugeTick[] = [];
  for (let i = 0; i < MAX_LEVEL; i++) {
    // Canvas y grows downward, so -PI/2 is the top and a rising angle runs clockwise.
    const a = -Math.PI / 2 + (i / MAX_LEVEL) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    lit.push({ x0: ca * litInner, y0: sa * litInner, x1: ca * outer, y1: sa * outer });
    unlit.push({ x0: ca * unlitInner, y0: sa * unlitInner, x1: ca * outer, y1: sa * outer });
  }
  return {
    lit,
    unlit,
    lineWidth: Math.max(1.8, radius * 0.085),
    unlitAlpha: GAUGE_UNLIT_ALPHA,
  };
}

/** The gauge every planet in the game is drawn with. Built once, read every frame. */
export const PLANET_GAUGE = planetGauge(PLANET_RADIUS);

/**
 * A radius only a lit tick paints at: inside a lit tick's own length, and clear of where
 * an unlit tick's round cap begins. Sampling the canvas here along each slot direction
 * counts the lit slots, which is how the Playwright gauge test reads a planet's level back
 * out of the picture. It lives beside the geometry so the test cannot drift from what it
 * is sampling.
 */
export function litOnlyRadius(g: Gauge): number {
  const litInner = Math.hypot(g.lit[0].x0, g.lit[0].y0);
  const unlitInk = Math.hypot(g.unlit[0].x0, g.unlit[0].y0) - g.lineWidth / 2;
  return (litInner + unlitInk) / 2;
}
