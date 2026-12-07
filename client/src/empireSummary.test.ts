import { describe, expect, it } from "vitest";
import { empireSummary, minutesToAfford } from "./empireSummary";

describe("empireSummary", () => {
  it("is all zeros with no planets", () => {
    expect(empireSummary([], 0)).toEqual({ planets: 0, probes: 0, perMinute: 0, maxProbes: 0 });
  });

  it("projects each garrison forward and sums the rates per minute", () => {
    const planets = [
      { probes: 10, level: 1, lastUpdateMs: 0, intervalMs: 60_000, rate: 1 },
      // A sun-boosted planet: interval halved, so twice the probes a minute.
      { probes: 5, level: 2, lastUpdateMs: 0, intervalMs: 30_000, rate: 2 },
    ];
    // Two minutes on: the first gained 2, the second 8, so the largest is the second at 13,
    // although the first stored more.
    expect(empireSummary(planets, 120_000)).toEqual({ planets: 2, probes: 25, perMinute: 5, maxProbes: 13 });
  });

  it("does not count a partial interval", () => {
    const planets = [{ probes: 3, level: 1, lastUpdateMs: 1_000, intervalMs: 60_000, rate: 1 }];
    expect(empireSummary(planets, 60_000).probes).toBe(3);
  });
});

describe("minutesToAfford", () => {
  it("rounds up, is 0 when affordable and null without production", () => {
    expect(minutesToAfford(19, 100, 6)).toBe(14);
    expect(minutesToAfford(100, 100, 6)).toBe(0);
    expect(minutesToAfford(10, 100, 0)).toBeNull();
  });
});
