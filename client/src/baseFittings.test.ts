import { describe, expect, it } from "vitest";
import {
  BASE_APOTHEM,
  FIELD_EFFECT_SHAPES,
  FITTING_SHAPES,
  SLOT_PIP_SIZE,
  slotPip,
  fitShapes,
  hexBoundary,
  shapeReach,
  slotStates,
  type FittingShape,
} from "./baseFittings";
import { BASE_LINES, LINE_STEPS, EMPTY_FIT, FULL_FIT, type BaseLine } from "./baseModules";
import { FIELD_EFFECTS, fieldEffectBit } from "./techTree";
import { GRID_UNIT, MAX_LEVEL, PLANET_RADIUS } from "./constants";

/** Axis-aligned bounds of a shape, stroke included. */
function bounds(s: FittingShape): [number, number, number, number] {
  switch (s.kind) {
    case "line": {
      const p = s.width / 2;
      return [Math.min(s.x0, s.x1) - p, Math.min(s.y0, s.y1) - p, Math.max(s.x0, s.x1) + p, Math.max(s.y0, s.y1) + p];
    }
    case "rect":
      return [s.x, s.y, s.x + s.w, s.y + s.h];
    case "ring": {
      const e = s.r + s.width / 2;
      return [s.cx - e, s.cy - e, s.cx + e, s.cy + e];
    }
  }
}

/** True when any part of a shape lies strictly outside the hull. */
function outsideHull(s: FittingShape): boolean {
  const [x0, y0, x1, y1] = bounds(s);
  return [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].some(([x, y]) => Math.hypot(x, y) > hexBoundary(Math.atan2(y, x)));
}

describe("field effect fittings", () => {
  it("draws every field effect outside the hull and inside half a grid cell", () => {
    for (const fx of FIELD_EFFECTS) {
      expect(FIELD_EFFECT_SHAPES[fx].length).toBeGreaterThan(0);
      expect(FIELD_EFFECT_SHAPES[fx].some(outsideHull), fx).toBe(true);
      for (const s of FIELD_EFFECT_SHAPES[fx]) expect(shapeReach(s), fx).toBeLessThanOrEqual(GRID_UNIT / 2);
    }
  });

  it("draws a helper as a filled square and a hinderer as a ring", () => {
    expect(FIELD_EFFECT_SHAPES.habitat[0].kind).toBe("rect");
    expect(FIELD_EFFECT_SHAPES.siphon[0].kind).toBe("ring");
  });

  it("puts each pair on its own corner, never on another pair's", () => {
    const angle = (fx: (typeof FIELD_EFFECTS)[number]) => {
      const s = FIELD_EFFECT_SHAPES[fx][0];
      const [x, y] = s.kind === "rect" ? [s.x + s.w / 2, s.y + s.h / 2] : s.kind === "ring" ? [s.cx, s.cy] : [0, 0];
      return Math.round((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
    };
    const corners = [["habitat", "siphon"], ["staging", "breach"], ["bunker", "shield"], ["accelerator", "interdictor"]] as const;
    const seen = corners.map(([h, d]) => {
      expect(angle(h)).toBe(angle(d));
      return angle(h);
    });
    expect([...seen].sort((a, b) => a - b)).toEqual([60, 120, 240, 300]);
  });

  it("adds the field effects a base carries to its fit's shapes", () => {
    const extra = fieldEffectBit("bunker") | fieldEffectBit("interdictor");
    expect(fitShapes(EMPTY_FIT, extra)).toEqual([...FIELD_EFFECT_SHAPES.bunker, ...FIELD_EFFECT_SHAPES.interdictor]);
    expect(fitShapes(FULL_FIT, 0).length).toBeLessThan(fitShapes(FULL_FIT, extra).length);
  });
});

describe("base fittings", () => {
  it("has shapes for every step of every line", () => {
    for (const l of BASE_LINES) {
      expect(FITTING_SHAPES[l]).toHaveLength(LINE_STEPS[l].length);
      for (const shapes of FITTING_SHAPES[l]) expect(shapes.length).toBeGreaterThan(0);
    }
  });

  it("an empty fit draws nothing", () => {
    expect(fitShapes(EMPTY_FIT)).toEqual([]);
  });

  it("never reaches past half a grid cell, so neighbouring bodies never overlap", () => {
    for (const l of BASE_LINES)
      for (const shapes of FITTING_SHAPES[l])
        for (const s of shapes) expect(shapeReach(s)).toBeLessThanOrEqual(GRID_UNIT / 2);
  });

  it("every step sticks out of the hull, so it changes the silhouette", () => {
    for (const l of BASE_LINES)
      for (const shapes of FITTING_SHAPES[l]) expect(shapes.some(outsideHull)).toBe(true);
  });

  it("each line stays in its own region of the hull", () => {
    // Pieces of each line at its last step, by where they sit. Lines may share the hull
    // edge they hang off, but no two lines' pieces may overlap outside it.
    const region: Record<BaseLine, (x: number, y: number) => boolean> = {
      energy: (x, y) => Math.abs(x) >= PLANET_RADIUS - 1 && Math.abs(y) < 12,
      radius: (x, y) => y <= -BASE_APOTHEM + 1 && Math.abs(x) < 14,
      launch: (x, y) => y >= BASE_APOTHEM - 1 && Math.abs(x) < 17,
      defence: (x, y) => {
        const a = (Math.atan2(y, x) * 180) / Math.PI;
        return [-30, 30, 150, -150].some((d) => Math.abs(((a - d + 540) % 360) - 180) < 22);
      },
    };
    for (const l of BASE_LINES) {
      const last = FITTING_SHAPES[l][FITTING_SHAPES[l].length - 1];
      for (const s of last) {
        const [x0, y0, x1, y1] = bounds(s);
        const cx = (x0 + x1) / 2;
        const cy = (y0 + y1) / 2;
        expect(region[l](cx, cy), `${l} ${s.kind} at (${cx.toFixed(1)}, ${cy.toFixed(1)})`).toBe(true);
        for (const other of BASE_LINES)
          if (other !== l) expect(region[other](cx, cy), `${l} piece lands in ${other}`).toBe(false);
      }
    }
  });
});

describe("base slot gauge", () => {
  it("marks used, free and locked slots", () => {
    expect(slotStates(6, 3)).toEqual(["used", "used", "used", "free", "free", "free", "locked", "locked", "locked", "locked"]);
    expect(slotStates(MAX_LEVEL, MAX_LEVEL).every((s) => s === "used")).toBe(true);
    expect(slotStates(1, 0)).toEqual(["free", ...Array(MAX_LEVEL - 1).fill("locked")]);
  });

  it("keeps every pip inside the hull, under the count", () => {
    for (let i = 0; i < MAX_LEVEL; i++) {
      const p = slotPip(i);
      for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const x = p.x + (dx * SLOT_PIP_SIZE) / 2;
        const y = p.y + (dy * SLOT_PIP_SIZE) / 2;
        expect(Math.hypot(x, y)).toBeLessThan(hexBoundary(Math.atan2(y, x)) - 2);
      }
      expect(p.y).toBeGreaterThan(8);
    }
  });

  it("hexBoundary is the apothem at edge centres and the radius at vertices", () => {
    expect(hexBoundary(-Math.PI / 2)).toBeCloseTo(BASE_APOTHEM, 10);
    expect(hexBoundary(Math.PI / 2)).toBeCloseTo(BASE_APOTHEM, 10);
    expect(hexBoundary(0)).toBeCloseTo(PLANET_RADIUS, 10);
    expect(hexBoundary(Math.PI)).toBeCloseTo(PLANET_RADIUS, 10);
  });
});

describe("minimap base marker", () => {
  it("is larger than a sun square and never under the screen floor", async () => {
    const { minimapBaseSize, MINIMAP_BASE_MIN_PX } = await import("./baseFittings");
    const { zoomedOutBodySize } = await import("./constants");
    for (const zoom of [0.1, 0.05, 0.01, 0.001]) {
      const sun = zoomedOutBodySize(zoom);
      const size = minimapBaseSize(sun, zoom);
      expect(size).toBeGreaterThan(sun);
      expect(size * zoom).toBeGreaterThanOrEqual(MINIMAP_BASE_MIN_PX - 1e-9);
    }
  });
});
