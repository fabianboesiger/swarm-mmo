import { PLANET_RADIUS } from "./constants";

/**
 * The regular-polygon outlines that separate a base and a comet from a planet at a
 * glance, without changing what a click has to land inside.
 *
 * A planet, a sun and a black hole are all circles; colour alone used to carry the
 * difference between a base, a comet and everything else. `findBaseAt` / `findMeteoriteAt`
 * still test a circular region at the same radius as before (a slightly-smaller inscribed
 * polygon never needs a wider hit region: it never draws outside the circle its old hit
 * test already covered),
 * so only the drawn outline changes here, and it is pure arithmetic, testable without a
 * canvas, for the same reason `planetGauge.ts` is.
 */

export interface Point {
  x: number;
  y: number;
}

/**
 * Vertices of a regular polygon centred on the origin, `sides` sides, circumradius
 * `radius`. Rotated so an EDGE sits at the top rather than a vertex (`rotation` defaults
 * to `-PI/2 + PI/sides`) — a hexagon then reads as a nut or plate rather than a pointed
 * star, and an octagon reads as the familiar flat-sided stop-sign shape.
 */
export function regularPolygonPoints(
  radius: number,
  sides: number,
  rotation: number = -Math.PI / 2 + Math.PI / sides,
): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < sides; i++) {
    const a = rotation + (i / sides) * Math.PI * 2;
    points.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
  }
  return points;
}

/** Traces a closed polygon path at `(cx, cy)` from precomputed origin-centred `points`
 *  (from `regularPolygonPoints`). Caller still owns `fill()` / `stroke()`. */
export function tracePolygon(ctx: CanvasRenderingContext2D, cx: number, cy: number, points: Point[]): void {
  ctx.beginPath();
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (i === 0) ctx.moveTo(cx + p.x, cy + p.y);
    else ctx.lineTo(cx + p.x, cy + p.y);
  }
  ctx.closePath();
}

/** A base's outline: a hexagon, at the constant radius every base is drawn at.
 *  Precomputed once, like `PLANET_GAUGE`, since the radius never varies. */
export const BASE_HEXAGON: Point[] = regularPolygonPoints(PLANET_RADIUS, 6);

/** A comet's outline: an octagon, at the same constant radius a planet draws at. */
export const COMET_OCTAGON: Point[] = regularPolygonPoints(PLANET_RADIUS, 8);
