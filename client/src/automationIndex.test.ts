import { describe, expect, it } from "vitest";
import type { AttackAutomation } from "./generated/types";
import { sameAttackAutomation, sameRows, sameSet } from "./automationIndex";

const row = (over: Partial<AttackAutomation> = {}) => ({
  sourcePlanetId: 1n,
  ownerId: {} as AttackAutomation["ownerId"],
  targetPlanetId: 2n,
  targetSunId: 0n,
  targetBaseId: 0n,
  threshold: 100,
  lastFiredAt: { micros: 1 } as unknown as AttackAutomation["lastFiredAt"],
  ...over,
}) as AttackAutomation;

describe("automation comparisons", () => {
  it("treats a row that only fired again as unchanged", () => {
    const a = new Map([[1n, row()]]);
    const b = new Map([[1n, row({ lastFiredAt: { micros: 99 } as unknown as AttackAutomation["lastFiredAt"] })]]);
    expect(sameRows(a, b, sameAttackAutomation)).toBe(true);
  });

  it("sees a new target, a new threshold, an added and a removed row", () => {
    const a = new Map([[1n, row()]]);
    expect(sameRows(a, new Map([[1n, row({ targetPlanetId: 3n })]]), sameAttackAutomation)).toBe(false);
    expect(sameRows(a, new Map([[1n, row({ threshold: 200 })]]), sameAttackAutomation)).toBe(false);
    expect(sameRows(a, new Map([[1n, row()], [2n, row()]]), sameAttackAutomation)).toBe(false);
    expect(sameRows(a, new Map([[2n, row()]]), sameAttackAutomation)).toBe(false);
  });

  it("compares sets by members", () => {
    expect(sameSet(new Set([1n, 2n]), new Set([2n, 1n]))).toBe(true);
    expect(sameSet(new Set([1n, 2n]), new Set([1n, 3n]))).toBe(false);
  });
});
