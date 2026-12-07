import { describe, expect, it } from "vitest";
import { AWAY_RECAP_MIN_MS, awayRecap } from "./awaySummary";

const T0 = 1_000_000_000;

describe("awayRecap", () => {
  it("says nothing for a short absence or a first visit", () => {
    expect(awayRecap([], T0, T0 + AWAY_RECAP_MIN_MS - 1, 5)).toBeNull();
    expect(awayRecap([], 0, T0, 5)).toBeNull();
  });

  it("counts only what happened after the player left, merged rows included", () => {
    const logs = [
      { logType: "conquered", at: T0 - 1, count: 1 },
      { logType: "conquered", at: T0 + 10, count: 2 },
      { logType: "lost", at: T0 + 20, count: 1 },
      { logType: "attacked", at: T0 + 30, count: 3 },
      { logType: "clan_joined", at: T0 + 40, count: 1 },
    ];
    expect(awayRecap(logs, T0, T0 + 30 * 60_000, 4)).toEqual({
      awayMs: 30 * 60_000, taken: 2, lost: 1, attacked: 3, produced: 120,
    });
  });
});
