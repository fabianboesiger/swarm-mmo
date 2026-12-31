import { describe, expect, it } from "vitest";
import { heldExactSend, heldQuickPercent, percentForDigitKey } from "./attackShortcuts";

describe("percentForDigitKey", () => {
  it("maps 1-9 to tens of percent", () => {
    expect(percentForDigitKey("1")).toBe(10);
    expect(percentForDigitKey("5")).toBe(50);
    expect(percentForDigitKey("9")).toBe(90);
  });

  it("sends the whole garrison on 0", () => {
    expect(percentForDigitKey("0")).toBe(100);
  });

  it("ignores anything that is not a single digit", () => {
    for (const key of ["c", "Enter", " ", "", "10", "a", "-", "Digit5"]) {
      expect(percentForDigitKey(key)).toBeUndefined();
    }
  });
});

describe("heldQuickPercent", () => {
  it("is undefined when no digit is held", () => {
    expect(heldQuickPercent(new Set(["c", "Shift", " "]))).toBeUndefined();
    expect(heldQuickPercent(new Set())).toBeUndefined();
  });

  it("reads the held digit", () => {
    expect(heldQuickPercent(new Set(["Shift", "3"]))).toBe(30);
  });

  // Two digits down at once is a fumble, not an instruction, so it has to resolve the same
  // way every time rather than by press order. 0 wins, then 1, 2, and so on.
  it("takes the lowest digit when several are held, with 0 first", () => {
    expect(heldQuickPercent(new Set(["7", "0"]))).toBe(100);
    expect(heldQuickPercent(new Set(["7", "2"]))).toBe(20);
  });
});

describe("heldExactSend", () => {
  it("finds C among the held keys, in either case", () => {
    expect(heldExactSend(new Set(["Shift", "c"]))).toBe(true);
    expect(heldExactSend(new Set(["C"]))).toBe(true);
    expect(heldExactSend(new Set(["5", " "]))).toBe(false);
  });
});
