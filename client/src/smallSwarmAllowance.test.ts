import { describe, expect, it } from "vitest";
import { SMALL_SWARM_ALLOWANCE, SMALL_SWARM_REGEN_MS } from "./balance.generated";
import { smallSwarmsLeft } from "./smallSwarmAllowance";

describe("smallSwarmsLeft", () => {
  it("is full for a player who has never spent from it", () => {
    expect(smallSwarmsLeft(undefined, 1_000)).toBe(SMALL_SWARM_ALLOWANCE);
  });
  it("refills one point per interval and never past the allowance", () => {
    const row = { tokens: 0, tickMs: 10_000n };
    expect(smallSwarmsLeft(row, 10_000)).toBe(0);
    expect(smallSwarmsLeft(row, 10_000 + SMALL_SWARM_REGEN_MS - 1)).toBe(0);
    expect(smallSwarmsLeft(row, 10_000 + SMALL_SWARM_REGEN_MS)).toBe(1);
    expect(smallSwarmsLeft(row, 10_000 + 10_000 * SMALL_SWARM_REGEN_MS)).toBe(SMALL_SWARM_ALLOWANCE);
  });
  it("gains nothing from a clock that runs behind the stamp", () => {
    expect(smallSwarmsLeft({ tokens: 5, tickMs: 50_000n }, 40_000)).toBe(5);
  });
});
