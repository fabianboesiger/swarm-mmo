import { describe, expect, it } from "vitest";
import {
  clockLabel, fallingRings, FORMATION_DOT_BUDGET, FORMATION_REACH, formation, formationDotCap, formationScale, formationSize, remainingFraction, ringSegments, rockOutline,
  seedOf, sunRays, traceSegments, unstableRingSpeed,
} from "./geometry";
import { SWARM_DIAMOND, SWARM_DOT_R, SWARM_WOBBLE } from "./style";
import { BH_RING_COUNT, BH_RING_INNER, BH_RING_OUTER, SUN_RAY_COUNT, SUN_RAY_PERIOD_MS } from "./style";

const TAU = Math.PI * 2;

describe("ringSegments", () => {
  it("starts at the top and runs clockwise with equal gaps", () => {
    const segs = ringSegments(10, 0.16);
    expect(segs).toHaveLength(10);
    expect(segs[0].a0).toBeCloseTo(-Math.PI / 2 + 0.08);
    for (let i = 1; i < segs.length; i++) {
      expect(segs[i].a0 - segs[i - 1].a1).toBeCloseTo(0.16);
      expect(segs[i].a1 - segs[i].a0).toBeCloseTo(TAU / 10 - 0.16);
    }
  });

  it("traces whole segments and a fractional last one", () => {
    const calls: Array<[number, number]> = [];
    const sink = { moveTo() {}, arc(_x: number, _y: number, _r: number, a0: number, a1: number) { calls.push([a0, a1]); } };
    const segs = ringSegments(4, 0);
    traceSegments(sink, 0, 0, 10, segs, 0, 2.5);
    expect(calls).toHaveLength(3);
    expect(calls[2][1] - calls[2][0]).toBeCloseTo(TAU / 8);
  });
});

describe("rockOutline", () => {
  it("stays inside the radius and outside 80 percent of it", () => {
    for (let seed = 0; seed < 50; seed++) {
      for (const p of rockOutline(seed, 38)) {
        const d = Math.hypot(p.x, p.y);
        expect(d).toBeLessThanOrEqual(38 + 1e-9);
        expect(d).toBeGreaterThanOrEqual(38 * 0.8 - 1e-9);
      }
    }
  });

  it("is the same rock for the same seed and a different one for another", () => {
    expect(rockOutline(5, 38)).toEqual(rockOutline(5, 38));
    expect(rockOutline(5, 38)).not.toEqual(rockOutline(6, 38));
  });
});

describe("sunRays", () => {
  it("alternates long and short and turns once per period", () => {
    const a = sunRays(0);
    expect(a).toHaveLength(SUN_RAY_COUNT);
    expect(a[0].length).toBeGreaterThan(a[1].length);
    const quarter = sunRays(SUN_RAY_PERIOD_MS / 4);
    expect(quarter[0].angle - a[0].angle).toBeCloseTo(Math.PI / 2);
  });

  it("stands still when motion is reduced", () => {
    expect(sunRays(12345, true)[0].angle).toBe(0);
  });
});

describe("fallingRings", () => {
  it("keeps every ring between the horizon band and the outer edge", () => {
    for (let t = 0; t < 20000; t += 333) {
      const rings = fallingRings(t, 1);
      expect(rings).toHaveLength(BH_RING_COUNT);
      for (const r of rings) {
        expect(r.radius).toBeGreaterThanOrEqual(BH_RING_INNER - 1e-9);
        expect(r.radius).toBeLessThanOrEqual(BH_RING_OUTER + 1e-9);
      }
    }
  });

  it("brightens a ring as it falls in", () => {
    const rings = fallingRings(1000, 1);
    const inner = rings[rings.length - 1];
    const outer = rings[0];
    expect(inner.alpha).toBeGreaterThan(outer.alpha);
    expect(inner.width).toBeGreaterThan(outer.width);
  });

  it("falls faster at a higher speed", () => {
    const slow = fallingRings(500, 1).map((r) => r.radius);
    const fast = fallingRings(500, 2).map((r) => r.radius);
    expect(fast).not.toEqual(slow);
    expect(fallingRings(1000, 2).map((r) => r.radius)).toEqual(fallingRings(2000, 1).map((r) => r.radius));
  });

  it("ramps an unstable black hole's speed up to its maximum", () => {
    expect(unstableRingSpeed(0, 100, 3)).toBe(1);
    expect(unstableRingSpeed(50, 100, 3)).toBeCloseTo(1.5);
    expect(unstableRingSpeed(500, 100, 3)).toBe(3);
  });
});

describe("formationDotCap", () => {
  it("draws full formations for a few swarms and one dot each in a crowd", () => {
    expect(formationDotCap(0)).toBe(16);
    expect(formationDotCap(50)).toBe(16);
    expect(formationDotCap(20000)).toBe(1);
  });
  it("keeps the dots drawn within the budget once formations are thinned", () => {
    for (const heads of [200, 700, 1600, 3000]) {
      expect(formationDotCap(heads) * heads).toBeLessThanOrEqual(FORMATION_DOT_BUDGET);
    }
  });
});

describe("formation", () => {
  it("grows with the swarm but stays between 5 and 16 dots", () => {
    expect(formationSize(1)).toBe(5);
    expect(formationSize(1e9)).toBe(16);
    expect(formationSize(1000)).toBeGreaterThan(formationSize(20));
  });

  it("puts the first dot on the head and the rest behind it", () => {
    const f = formation(400, seedOf("swarm", 1));
    expect(f[0]).toMatchObject({ back: 0, side: 0 });
    for (const d of f) expect(d.back).toBeGreaterThanOrEqual(0);
    expect(formation(400, 9)).toEqual(formation(400, 9));
  });

  // The renderer skips a formation whose head is further than this outside the screen, so
  // a dot reaching past it would vanish at the edge instead of sliding off.
  it("stays within FORMATION_REACH of its head, wobble and marker included", () => {
    const marker = Math.max(SWARM_DOT_R, SWARM_DIAMOND);
    for (let seed = 0; seed < 500; seed++) {
      for (const d of formation(1e9, seed)) {
        expect(Math.hypot(d.back, Math.abs(d.side) + SWARM_WOBBLE) + marker).toBeLessThanOrEqual(FORMATION_REACH);
      }
    }
    expect(formationScale(0.45)).toBe(2);
    expect(formationScale(2)).toBe(1);
  });
});

describe("countdowns", () => {
  it("runs the remaining share from 1 to 0", () => {
    expect(remainingFraction(0, 1000, 0)).toBe(1);
    expect(remainingFraction(0, 1000, 250)).toBeCloseTo(0.75);
    expect(remainingFraction(0, 1000, 5000)).toBe(0);
  });

  it("labels minutes and hours", () => {
    expect(clockLabel(4200)).toBe("0:05");
    expect(clockLabel(61_000)).toBe("1:01");
    expect(clockLabel(3_661_000)).toBe("1:01:01");
  });
});
