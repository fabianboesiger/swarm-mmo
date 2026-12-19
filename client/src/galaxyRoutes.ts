/**
 * Geometry for the route lines drawn in the galaxy-disk view: one line per `galaxy_route`
 * row, from where a fleet left to where it is heading. Pure so the rules below are covered by
 * `galaxyRoutes.test.ts` rather than only by eye.
 */

export interface RouteRow {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
}

export interface RouteLine {
  /** Start of the line, in world units. */
  sx: number;
  sy: number;
  /** Tip of the line, where the chevron points, in world units. */
  tx: number;
  ty: number;
  /** Unit direction of travel. */
  ux: number;
  uy: number;
  /** Length of the chevron's arms, in world units. Never longer than the line itself. */
  head: number;
}

export interface RouteGeometry {
  /** World units per grid unit. */
  gridUnit: number;
  /** A galaxy disk's radius, in world units. An end at a galaxy centre is pulled back by this. */
  rimRadius: number;
  /** Sideways shift, in world units, for each of a pair of routes running opposite ways. */
  pairGap: number;
  /** Chevron arm length, in world units, before it is capped to the line. */
  head: number;
}

const key = (x1: number, y1: number, x2: number, y2: number) => `${x1},${y1},${x2},${y2}`;

/**
 * The lines to draw for `routes`.
 *
 * - An end that is a galaxy centre is pulled back to that disk's rim. Any other end is a base
 *   standing in the void, and the line runs to the base itself.
 * - A route is dropped when its target is neither a current galaxy centre nor a base. That is
 *   the moment after a galaxy collapses or a base is lost, before the server's next refresh
 *   removes the row; drawn, it would point at empty grid.
 * - A pair of places with traffic both ways draws two lines, each shifted to the right of its
 *   own direction of travel, so they sit side by side instead of on top of each other.
 * - The chevron is capped to the line's length, so a fleet heading to a base just past a rim
 *   still gets an arrow that ends where the line does.
 */
export function routeLines(
  routes: Iterable<RouteRow>,
  galaxyCentres: ReadonlySet<string>,
  /** Keyed `"x,y"` in grid units, like `derivedData`'s `baseByPos`. */
  basePositions: { has(key: string): boolean },
  g: RouteGeometry,
): Array<{ route: RouteRow; line: RouteLine }> {
  const list = [...routes];
  const present = new Set(list.map((r) => key(r.fromX, r.fromY, r.toX, r.toY)));
  const out: Array<{ route: RouteRow; line: RouteLine }> = [];
  for (const r of list) {
    const toCentre = galaxyCentres.has(`${r.toX},${r.toY}`);
    if (!toCentre && !basePositions.has(`${r.toX},${r.toY}`)) continue;
    const x1 = r.fromX * g.gridUnit;
    const y1 = r.fromY * g.gridUnit;
    const x2 = r.toX * g.gridUnit;
    const y2 = r.toY * g.gridUnit;
    const len = Math.hypot(x2 - x1, y2 - y1);
    const fromTrim = galaxyCentres.has(`${r.fromX},${r.fromY}`) ? g.rimRadius : 0;
    const toTrim = toCentre ? g.rimRadius : 0;
    const visible = len - fromTrim - toTrim;
    if (visible <= 0) continue;
    const ux = (x2 - x1) / len;
    const uy = (y2 - y1) / len;
    const shift = present.has(key(r.toX, r.toY, r.fromX, r.fromY)) ? g.pairGap : 0;
    const ox = -uy * shift;
    const oy = ux * shift;
    out.push({
      route: r,
      line: {
        sx: x1 + ux * fromTrim + ox,
        sy: y1 + uy * fromTrim + oy,
        tx: x2 - ux * toTrim + ox,
        ty: y2 - uy * toTrim + oy,
        ux,
        uy,
        head: Math.min(g.head, visible),
      },
    });
  }
  return out;
}
