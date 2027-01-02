import { describe, expect, it } from "vitest";
import { dialRelease, initialDialState, isDialKeyPress, keyStepT, snapT, stepT, valueToT, type RadialSnap } from "./RadialSlider";

// The attack dial's own tolerance: 6° of a 250° sweep.
const TOL = 6 / 250;

const at = (t: number, rest: Partial<RadialSnap> = {}): RadialSnap => ({ t, ...rest });

describe("isDialKeyPress", () => {
  const press = (key: string, tagName: string, rest: Partial<KeyboardEvent> = {}) =>
    isDialKeyPress({ key, target: { tagName }, ...rest } as unknown as KeyboardEvent);

  it("leaves Enter to a focused button, so Enter on Cancel does not send", () => {
    expect(press("Enter", "BUTTON")).toBe(false);
    expect(press("Enter", "DIV")).toBe(true);
    expect(press("5", "BUTTON")).toBe(true);
  });

  it("ignores shortcuts, repeats and text fields", () => {
    expect(press("c", "DIV", { metaKey: true })).toBe(false);
    expect(press("5", "DIV", { repeat: true })).toBe(false);
    expect(press("5", "INPUT")).toBe(false);
  });
});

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

describe("initialDialState", () => {
  // The playtest case: 2 probes take a garrison-1 planet, from a source holding 11. The
  // exact detent sits at 2/11 of the arc; 18% of 11 floors to 1, which only ties.
  const exactT = 2 / 11;
  const snaps: RadialSnap[] = [{ t: 0.25 }, { t: exactT, id: "exact-take", emphasis: true }];

  it("opens on the exact-send detent with it selected, so Send sends the exact count", () => {
    expect(initialDialState(18, "exact-take", snaps, "percent", 10, 1000)).toEqual({ t: exactT, snapId: "exact-take" });
  });

  it("falls back to the value when the named detent is not there", () => {
    expect(initialDialState(50, "exact-take", [{ t: 0.25 }], "percent", 10, 1000)).toEqual({ t: valueToT(50, "percent", 10, 1000) });
  });

  it("starts with nothing selected when no detent is named", () => {
    expect(initialDialState(50, undefined, snaps, "percent", 10, 1000).snapId).toBeUndefined();
  });
});

describe("keyStepT", () => {
  const snaps: RadialSnap[] = [{ t: 0.5, id: "exact-take", emphasis: true }, { t: 0.75 }];
  const tol = 0.05;

  it("steps off the detent it starts on and keeps going, rather than snapping back", () => {
    const first = keyStepT(0.5, 0.51, snaps, tol);
    expect(first).toEqual({ t: 0.51 });
    expect(keyStepT(first.t, 0.52, snaps, tol)).toEqual({ t: 0.52 });
  });

  it("still lands on a detent ahead of the step", () => {
    expect(keyStepT(0.72, 0.73, snaps, tol)).toEqual({ t: 0.75, id: undefined });
    expect(keyStepT(0.53, 0.52, snaps, tol)).toEqual({ t: 0.5, id: "exact-take" });
  });
});
