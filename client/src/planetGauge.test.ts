import { describe, expect, it } from "vitest";
import { MAX_LEVEL, PLANET_RADIUS } from "./constants";
import { PLANET_GAUGE, segmentSamplePoint } from "./planetGauge";
import { outerRadius } from "./render/style";

describe("planet level gauge", () => {
  it("has one segment per level", () => {
    expect(PLANET_GAUGE.segments).toHaveLength(MAX_LEVEL);
  });

  it("sits outside the rim and inside the body's drawn reach", () => {
    const inner = PLANET_GAUGE.radius - PLANET_GAUGE.lineWidth / 2;
    const outer = PLANET_GAUGE.radius + PLANET_GAUGE.lineWidth / 2;
    expect(inner).toBeGreaterThan(PLANET_RADIUS + 1);
    expect(outer).toBeLessThanOrEqual(outerRadius("planet"));
  });

  it("starts at the top and fills clockwise", () => {
    const first = segmentSamplePoint(PLANET_GAUGE, 0);
    const second = segmentSamplePoint(PLANET_GAUGE, 1);
    expect(first.y).toBeLessThan(0);
    expect(second.x).toBeGreaterThan(first.x);
  });

  it("dims unlit segments rather than hiding them", () => {
    expect(PLANET_GAUGE.unlitAlpha).toBeGreaterThan(0.1);
    expect(PLANET_GAUGE.unlitAlpha).toBeLessThan(0.35);
  });
});
