import { describe, expect, it } from "vitest";
import { applyBulkSelection, type SelectableSets } from "./bulkSelection";

const sets = (): SelectableSets => ({
  planet: new Set([1n]),
  sun: new Set([2n]),
  blackhole: new Set([3n]),
  base: new Set([4n]),
});

describe("applyBulkSelection", () => {
  it("adds every id and clears the other kinds", () => {
    const s = sets();
    applyBulkSelection(s, "planet", [5n, 6n, 1n], true);
    expect([...s.planet].sort()).toEqual([1n, 5n, 6n]);
    expect(s.sun.size + s.blackhole.size + s.base.size).toBe(0);
  });

  it("removes only the given ids and leaves the other kinds alone", () => {
    const s = sets();
    s.sun.add(7n);
    applyBulkSelection(s, "sun", [2n], false);
    expect([...s.sun]).toEqual([7n]);
    expect(s.planet.has(1n) && s.blackhole.has(3n) && s.base.has(4n)).toBe(true);
  });
});
