import { describe, expect, it } from "vitest";
import { CellGrid } from "./cellGrid";

describe("CellGrid", () => {
  const points: { x: number; y: number }[] = [];
  for (let x = -40; x <= 40; x += 3.5) for (let y = -40; y <= 40; y += 4) points.push({ x, y });
  const grid = new CellGrid<{ x: number; y: number }>(8);
  for (const p of points) grid.add(p.x, p.y, p);

  it("visits every point within one cell of the query, including negative and fractional ones", () => {
    for (const [qx, qy] of [[0, 0], [-17, 9.5], [39, -39], [7.5, 3.2], [-60, 60]]) {
      const seen = new Set<{ x: number; y: number }>();
      grid.someNear(qx, qy, (p) => { seen.add(p); return false; });
      for (const p of points) {
        if ((p.x - qx) ** 2 + (p.y - qy) ** 2 <= 64) expect(seen.has(p)).toBe(true);
      }
    }
  });

  it("stops at the first item the visitor accepts and reports it", () => {
    let visits = 0;
    expect(grid.someNear(0, 0, () => { visits++; return true; })).toBe(true);
    expect(visits).toBe(1);
    expect(grid.someNear(1_000, 1_000, () => true)).toBe(false);
  });

  it("refuses a cell size that is not positive", () => {
    expect(() => new CellGrid(0)).toThrow();
  });
});
