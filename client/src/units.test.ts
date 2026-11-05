import { describe, expect, it } from "vitest";

import { probesOf, superprobesOf, unitsOf } from "./units";

describe("garrison words", () => {
  it("joins the low and high word", () => {
    expect(unitsOf(0, 0)).toBe(0);
    expect(unitsOf(4_294_967_295, 0)).toBe(4_294_967_295);
    expect(unitsOf(0, 1)).toBe(4_294_967_296);
    // 5'000'000'000 as the server splits it: hi 1, lo 705'032'704.
    expect(unitsOf(705_032_704, 1)).toBe(5_000_000_000);
  });

  it("reads both table shapes", () => {
    expect(probesOf({ probeCount: 705_032_704, probeCountHi: 1 })).toBe(5_000_000_000);
    expect(superprobesOf({ superprobes: 7, superprobesHi: 0 })).toBe(7);
  });

  it("refuses a count a number cannot hold exactly", () => {
    expect(() => unitsOf(0, 2 ** 21)).toThrow(RangeError);
    expect(unitsOf(2 ** 32 - 1, 2 ** 21 - 1)).toBe(Number.MAX_SAFE_INTEGER);
  });
});
