import { describe, expect, it } from "vitest";
import { dialRelease, snapT, stepT, valueToT, type RadialSnap } from "./RadialSlider";

// The attack dial's own tolerance: 6° of a 250° sweep.
const TOL = 6 / 250;

const at = (t: number, rest: Partial<RadialSnap> = {}): RadialSnap => ({ t, ...rest });

describe("snapT", () => {
  it("leaves a pointer nowhere near a detent alone", () => {
    expect(snapT(0.5, [at(0.25)], TOL)).toEqual({ t: 0.5 });
  });

  it("is the identity with no detents", () => {
    expect(snapT(0.37, [], TOL)).toEqual({ t: 0.37 });
  });

  it("takes a pointer inside the tolerance", () => {
    expect(snapT(0.25 + TOL / 2, [at(0.25, { id: "quarter" })], TOL)).toEqual({
      t: 0.25,
      id: "quarter",
    });
  });

  it("lets go just outside the tolerance", () => {
    const raw = 0.25 + TOL * 1.01;
    expect(snapT(raw, [at(0.25)], TOL)).toEqual({ t: raw });
  });

  it("picks the nearer of two detents in range", () => {
    const snaps = [at(0.5, { id: "half" }), at(0.5 + TOL, { id: "capture" })];
    expect(snapT(0.5 + TOL * 0.4, snaps, TOL).id).toBe("half");
    expect(snapT(0.5 + TOL * 0.6, snaps, TOL).id).toBe("capture");
  });

  it("gives an exact tie to the emphasised detent", () => {
    // Both sit the same distance away. The capture mark is the one the player was aiming
    // for, so it must not lose to a round percentage that happens to be equidistant.
    const snaps = [at(0.4, { id: "round" }), at(0.6, { id: "capture", emphasis: true })];
    expect(snapT(0.5, snaps, 0.1).id).toBe("capture");
  });

  it("reports no id for a detent that carries none", () => {
    expect(snapT(0.25, [at(0.25)], TOL).id).toBeUndefined();
  });
});

describe("valueToT", () => {
  it("maps a percentage linearly", () => {
    expect(valueToT(50, "percent", 10, 1000)).toBe(0.5);
    expect(valueToT(100, "percent", 10, 1000)).toBe(1);
  });

  it("clamps a percentage into range", () => {
    expect(valueToT(140, "percent", 10, 1000)).toBe(1);
    expect(valueToT(-5, "percent", 10, 1000)).toBe(0);
  });

  it("maps a threshold logarithmically between its bounds", () => {
    expect(valueToT(10, "threshold", 10, 1000)).toBe(0);
    expect(valueToT(100, "threshold", 10, 1000)).toBeCloseTo(0.5, 10);
    expect(valueToT(1000, "threshold", 10, 1000)).toBe(1);
  });
});

describe("dialRelease", () => {
  const R = 92;
  const BAND = 36;

  it("keeps the aim when the finger lifts on the ring", () => {
    expect(dialRelease(R, R, BAND)).toBe("aim");
    expect(dialRelease(R + BAND, R, BAND)).toBe("aim");
    expect(dialRelease(R - BAND, R, BAND)).toBe("aim");
  });

  it("reverts when the finger slid off the ring, outwards or into the middle", () => {
    expect(dialRelease(R + BAND + 1, R, BAND)).toBe("revert");
    expect(dialRelease(10, R, BAND)).toBe("revert");
  });
});

describe("stepT", () => {
  it("steps the percent dial by 1% on an arrow and 10% on a page key", () => {
    expect(stepT(0.5, "ArrowRight", "percent")).toBeCloseTo(0.51);
    expect(stepT(0.5, "ArrowDown", "percent")).toBeCloseTo(0.49);
    expect(stepT(0.5, "PageUp", "percent")).toBeCloseTo(0.6);
    expect(stepT(0.5, "PageDown", "percent")).toBeCloseTo(0.4);
  });

  it("jumps to the ends on Home and End, and clamps a step past them", () => {
    expect(stepT(0.5, "Home", "percent")).toBe(0);
    expect(stepT(0.5, "End", "threshold")).toBe(1);
    expect(stepT(0.995, "ArrowUp", "percent")).toBe(1);
    expect(stepT(0.005, "PageDown", "percent")).toBe(0);
  });

  it("takes larger arrow steps on the logarithmic threshold scale", () => {
    expect(stepT(0.5, "ArrowRight", "threshold")).toBeCloseTo(0.52);
  });

  it("ignores keys that are not steps", () => {
    expect(stepT(0.5, "Enter", "percent")).toBeNull();
    expect(stepT(0.5, "a", "percent")).toBeNull();
  });
});
