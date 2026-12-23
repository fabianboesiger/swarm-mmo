import { describe, it, expect } from "vitest";
import { MAX_UPGRADE_LEVEL, RESEARCH_QUEUE_MAX, TECH_NEED_LEVELS } from "./balance.generated";
import { TECH_TYPE } from "./techTree";
import { levelsAfter, moveEntry, queueEntries, queueProblem, removeEntry } from "./researchQueue";

const { construction: C, conversion: V, velocity: VEL } = TECH_TYPE;
const START = TECH_NEED_LEVELS[0];

/** Construction one level short of opening its chains, everything else at 0. */
const shortOfStart = (type: number) => (type === C ? START - 1 : 0);

describe("research queue", () => {
  it("numbers each entry by the level it buys to", () => {
    expect(queueEntries([C, VEL, C], shortOfStart)).toEqual([
      { type: C, toLevel: START },
      { type: VEL, toLevel: 1 },
      { type: C, toLevel: START + 1 },
    ]);
    expect(levelsAfter([C, C], shortOfStart)(C)).toBe(START + 1);
  });

  it("lets a queue open a tech an earlier entry unlocks, in that order only", () => {
    expect(queueProblem([V], shortOfStart)).toBe("locked");
    expect(queueProblem([C, V], shortOfStart)).toBeNull();
    expect(queueProblem([V, C], shortOfStart)).toBe("locked");
  });

  it("refuses a queue past its length or a level past max", () => {
    expect(queueProblem(new Array(RESEARCH_QUEUE_MAX).fill(C), () => 0)).toBeNull();
    expect(queueProblem(new Array(RESEARCH_QUEUE_MAX + 1).fill(C), () => 0)).toBe("full");
    const almost = (t: number) => (t === C ? MAX_UPGRADE_LEVEL - 1 : 0);
    expect(queueProblem([C], almost)).toBeNull();
    expect(queueProblem([C, C], almost)).toBe("max");
  });

  it("moves an entry and leaves the edges alone", () => {
    expect(moveEntry([C, VEL], 1, -1)).toEqual([VEL, C]);
    expect(moveEntry([C, VEL], 0, -1)).toEqual([C, VEL]);
  });

  it("drops the entries a removal strands", () => {
    // Without the Construction level, Conversion is locked again. Velocity already holds a
    // level, so it stays open whatever Construction is.
    const owned = (t: number) => (t === VEL ? 1 : shortOfStart(t));
    expect(removeEntry([C, V, VEL], 0, owned)).toEqual([VEL]);
    expect(removeEntry([C, V, VEL], 2, owned)).toEqual([C, V]);
  });
});
