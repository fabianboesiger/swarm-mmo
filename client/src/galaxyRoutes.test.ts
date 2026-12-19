import { describe, expect, it } from "vitest";
import { routeLines, type RouteGeometry, type RouteRow } from "./galaxyRoutes";

// One grid unit per world unit, so expected coordinates read directly off the rows.
const G: RouteGeometry = { gridUnit: 1, rimRadius: 100, pairGap: 4, head: 5 };
const centres = new Set(["0,0", "1000,0"]);
const noBases = new Set<string>();

const route = (fromX: number, fromY: number, toX: number, toY: number): RouteRow => ({ fromX, fromY, toX, toY });

describe("routeLines", () => {
  it("runs rim to rim between two galaxies, pointing at the target", () => {
    const [only] = routeLines([route(0, 0, 1000, 0)], centres, noBases, G);
    expect(only.line).toMatchObject({ sx: 100, sy: 0, tx: 900, ty: 0, ux: 1, uy: 0, head: 5 });
  });

  it("draws two-way traffic as two lines, each shifted to the right of its own travel", () => {
    const out = routeLines([route(0, 0, 1000, 0), route(1000, 0, 0, 0)], centres, noBases, G);
    expect(out).toHaveLength(2);
    const east = out.find((o) => o.route.fromX === 0)!.line;
    const west = out.find((o) => o.route.fromX === 1000)!.line;
    // Canvas y grows downwards, so the right of eastward travel is +y.
    expect(east.sy).toBe(4);
    expect(east.ty).toBe(4);
    expect(west.sy).toBe(-4);
    expect(west.ty).toBe(-4);
  });

  it("leaves a one-way route on the centre line", () => {
    const [only] = routeLines([route(0, 0, 1000, 0)], centres, noBases, G);
    expect(only.line.sy).toBe(0);
  });

  it("runs all the way to a base in the void", () => {
    const bases = new Set(["300,0"]);
    const [only] = routeLines([route(0, 0, 300, 0)], centres, bases, G);
    expect(only.line).toMatchObject({ sx: 100, tx: 300 });
  });

  it("caps the chevron to a line shorter than it, so it never reaches back into the source disk", () => {
    const bases = new Set(["102,0"]);
    const [only] = routeLines([route(0, 0, 102, 0)], centres, bases, G);
    expect(only.line.head).toBe(2);
    expect(only.line.tx - only.line.head).toBeGreaterThanOrEqual(only.line.sx);
  });

  it("drops a route whose target galaxy has collapsed or whose base is gone", () => {
    expect(routeLines([route(0, 0, 5000, 0)], centres, noBases, G)).toHaveLength(0);
    expect(routeLines([route(0, 0, 300, 0)], centres, noBases, G)).toHaveLength(0);
  });

  it("keeps a route whose source galaxy is gone, since the fleet is still on its way", () => {
    const [only] = routeLines([route(-5000, 0, 0, 0)], centres, noBases, G);
    expect(only.line).toMatchObject({ sx: -5000, tx: -100 });
  });
});
