import { describe, it, expect } from "vitest";
import { filterActive, filterBodies, NO_FILTER, starredOfKind, type FocusFacts } from "./focusFilters";
import type { FocusCandidate } from "./gameLogic";

const body = (id: number, level: number, probes: number, x = 0): FocusCandidate => ({
  kind: "planet", id: BigInt(id), level, probes, ownerHex: "me", positionX: x, positionY: 0,
});
const bodies = [body(1234, 3, 500), body(88, 1, 20, 100), body(1299, 5, 900, 100)];
const facts: FocusFacts = {
  nameOf: (b) => (b.id === 88n ? "Home" : undefined),
  galaxyOf: (b) => (b.positionX >= 100 ? 2n : 1n),
  upgradeAuto: new Set([1234n]),
  attackAuto: new Set([1299n]),
  starred: new Set([88n]),
};
const ids = (f: typeof NO_FILTER) => filterBodies(bodies, f, facts).map((b) => Number(b.id));

describe("filterBodies", () => {
  it("lets everything through with no filter", () => {
    expect(ids(NO_FILTER)).toEqual([1234, 88, 1299]);
    expect(filterActive(NO_FILTER)).toBe(false);
  });

  it("searches ids by prefix, with or without #, and names by part", () => {
    expect(ids({ ...NO_FILTER, search: "12" })).toEqual([1234, 1299]);
    expect(ids({ ...NO_FILTER, search: "#1234" })).toEqual([1234]);
    expect(ids({ ...NO_FILTER, search: "hom" })).toEqual([88]);
  });

  it("bounds level and probes", () => {
    expect(ids({ ...NO_FILTER, minLevel: 3 })).toEqual([1234, 1299]);
    expect(ids({ ...NO_FILTER, maxLevel: 3 })).toEqual([1234, 88]);
    expect(ids({ ...NO_FILTER, minProbes: 600 })).toEqual([1299]);
  });

  it("keeps one galaxy", () => {
    expect(ids({ ...NO_FILTER, galaxy: 2n })).toEqual([88, 1299]);
  });

  it("filters by automation", () => {
    expect(ids({ ...NO_FILTER, auto: "upgradeOn" })).toEqual([1234]);
    expect(ids({ ...NO_FILTER, auto: "upgradeOff" })).toEqual([88, 1299]);
    expect(ids({ ...NO_FILTER, auto: "attackOn" })).toEqual([1299]);
  });

  it("keeps only starred bodies", () => {
    expect(ids({ ...NO_FILTER, starred: true })).toEqual([88]);
    expect(filterActive({ ...NO_FILTER, starred: true })).toBe(true);
  });

  it("combines filters, and reports itself active", () => {
    const f = { ...NO_FILTER, minLevel: 2, galaxy: 1n };
    expect(ids(f)).toEqual([1234]);
    expect(filterActive(f)).toBe(true);
  });
});

describe("starredOfKind", () => {
  it("keeps the ids of one kind, even when another kind shares an id", () => {
    const targets = [
      { tag: "Planet" as const, value: 7n },
      { tag: "Sun" as const, value: 7n },
      { tag: "BlackHole" as const, value: 2n },
    ];
    expect([...starredOfKind(targets, "planet")]).toEqual([7n]);
    expect([...starredOfKind(targets, "sun")]).toEqual([7n]);
    expect([...starredOfKind(targets, "blackhole")]).toEqual([2n]);
    expect([...starredOfKind(targets, "base")]).toEqual([]);
  });
});
