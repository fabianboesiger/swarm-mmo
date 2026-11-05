import { describe, expect, it } from "vitest";
import {
  dashOffsetFor,
  dashPatternFor,
  linesShown,
  nextLineMode,
  nextMapMode,
  parseLineMode,
} from "./lineDash";

describe("line mode", () => {
  it("cycles all -> swarms -> none -> all", () => {
    expect(nextLineMode("all")).toBe("swarms");
    expect(nextLineMode("swarms")).toBe("none");
    expect(nextLineMode("none")).toBe("all");
  });

  it("reads back a stored value and defaults to all", () => {
    expect(parseLineMode("swarms")).toBe("swarms");
    expect(parseLineMode("none")).toBe("none");
    expect(parseLineMode(null)).toBe("all");
    expect(parseLineMode("garbage")).toBe("all");
  });

  it("hides automations before swarm trails", () => {
    expect(linesShown("all")).toEqual({ automations: true, swarmTrails: true });
    expect(linesShown("swarms")).toEqual({ automations: false, swarmTrails: true });
    expect(linesShown("none")).toEqual({ automations: false, swarmTrails: false });
  });
});

describe("map mode", () => {
  it("cycles default -> strategic -> logistics -> default", () => {
    expect(nextMapMode("default")).toBe("strategic");
    expect(nextMapMode("strategic")).toBe("logistics");
    expect(nextMapMode("logistics")).toBe("default");
  });
});

describe("dashPatternFor", () => {
  it("keeps the dash a constant size on screen", () => {
    expect(dashPatternFor([6, 4], 1)).toEqual([6, 4]);
    expect(dashPatternFor([6, 4], 0.5)).toEqual([12, 8]);
    expect(dashPatternFor([6, 4], 2)).toEqual([3, 2]);
  });

  it("goes solid when zoomed out", () => {
    expect(dashPatternFor([6, 4], 0.05)).toBeNull();
    expect(dashPatternFor([6, 4], 0.3, 0.5)).toBeNull();
    expect(dashPatternFor([6, 4], 0)).toBeNull();
    expect(dashPatternFor([6, 4], Number.NaN)).toBeNull();
  });

  // The point of the change: dashes per screen pixel of line stay bounded at any zoom
  // where dashes are drawn at all.
  it("never produces sub-pixel dashes", () => {
    for (const zoom of [0.12, 0.2, 0.5, 1, 3]) {
      const pattern = dashPatternFor([6, 4], zoom)!;
      expect(pattern[0] * zoom).toBeCloseTo(6);
    }
  });
});

describe("dashOffsetFor", () => {
  it("wraps within one period and scales to world units", () => {
    expect(dashOffsetFor(0, 0.002, 10, 1)).toBeCloseTo(0);
    expect(dashOffsetFor(2500, 0.002, 10, 1)).toBeCloseTo(-5);
    expect(dashOffsetFor(2500, 0.002, 10, 0.5)).toBeCloseTo(-10);
  });
});
