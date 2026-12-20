import { describe, expect, it } from "vitest";
import { MAX_LEVEL } from "./constants";
import { IdlePlanetIndex, incomingAttention, planetIsIdle, sameAttention, type Attention, type AttentionPlanet, type AttentionSwarm } from "./mapAttention";

const swarm = (o: Partial<AttentionSwarm> & { id?: bigint; arrivalMs?: number }): AttentionSwarm => ({
  senderFriendly: false,
  targetFriendly: true,
  target: { kind: "planet", id: o.id ?? 1n, x: 0, y: 0 },
  arrivalMs: o.arrivalMs ?? 1000,
  ...o,
});

describe("planetIsIdle", () => {
  it("is idle with no relay and no auto-upgrade", () => {
    expect(planetIsIdle(false, false, 3)).toBe(true);
  });
  it("is busy with a relay or with auto-upgrade below the top level", () => {
    expect(planetIsIdle(true, false, 3)).toBe(false);
    expect(planetIsIdle(false, true, 3)).toBe(false);
  });
  it("is idle again once auto-upgrade has nothing left to buy", () => {
    expect(planetIsIdle(false, true, MAX_LEVEL)).toBe(true);
  });
});

describe("incomingAttention", () => {
  it("lists hostile swarms aimed at friendly bodies, soonest first, one entry per body", () => {
    const a = incomingAttention([
      swarm({ id: 1n, arrivalMs: 5000 }),
      swarm({ id: 2n, arrivalMs: 2000 }),
      swarm({ id: 1n, arrivalMs: 3000 }),
    ], 0);
    expect(a.map((i) => [i.id, i.etaMs, i.swarms])).toEqual([[2n, 2000, 1], [1n, 3000, 2]]);
  });

  it("ignores your own sends, fights between others, and attacks on enemies", () => {
    const a = incomingAttention([
      swarm({ senderFriendly: true }),
      swarm({ targetFriendly: false }),
      swarm({ senderFriendly: true, targetFriendly: false }),
    ], 0);
    expect(a).toEqual([]);
  });


  it("treats results that show the same counters as the same", () => {
    const of = (arrivalMs: number): Attention => ({ incoming: incomingAttention([swarm({ arrivalMs })], 0), idle: [] });
    const one = of(4200);
    const same = of(4500);
    const later = of(6200);
    expect(sameAttention(one, same)).toBe(true);
    expect(sameAttention(one, later)).toBe(false);
  });
});

describe("IdlePlanetIndex", () => {
  const planet = (changes: Partial<AttentionPlanet> = {}): AttentionPlanet => ({
    id: 1n, x: 2, y: 3, mine: true, level: 2, hasRelay: false, hasAutoUpgrade: false, ...changes,
  });

  it("keeps the same list through production updates, and follows automation changes", () => {
    const index = new IdlePlanetIndex();
    index.update(planet());
    const first = index.snapshot();
    index.update(planet({ level: 3 }));
    expect(index.snapshot()).toBe(first);
    index.update(planet({ hasAutoUpgrade: true }));
    expect(index.snapshot()).toEqual([]);
    index.update(planet({ hasAutoUpgrade: true, level: MAX_LEVEL }));
    expect(index.snapshot()).toEqual(first);
    index.update(planet({ hasRelay: true, level: MAX_LEVEL }));
    expect(index.snapshot()).toEqual([]);
    index.update(planet({ level: MAX_LEVEL }));
    expect(index.snapshot()).toEqual(first);
  });

  it("follows capture, loss, position changes and subscription removal", () => {
    const index = new IdlePlanetIndex();
    index.update(planet({ mine: false }));
    expect(index.snapshot()).toEqual([]);
    index.update(planet());
    expect(index.snapshot()).toEqual([{ id: 1n, x: 2, y: 3 }]);
    index.update(planet({ x: -5 }));
    expect(index.snapshot()).toEqual([{ id: 1n, x: -5, y: 3 }]);
    index.update(planet({ mine: false }));
    expect(index.snapshot()).toEqual([]);
    index.update(planet());
    index.delete(1n);
    expect(index.snapshot()).toEqual([]);
  });

  it("lists only your own idle planets, and unrelated planets keep their entries", () => {
    const index = new IdlePlanetIndex();
    index.update(planet());
    index.update(planet({ id: 2n, hasRelay: true }));
    index.update(planet({ id: 3n, mine: false }));
    expect(index.snapshot().map((p) => p.id)).toEqual([1n]);
    const unchanged = index.snapshot()[0];
    index.update(planet({ id: 2n }));
    expect(index.snapshot().map((p) => p.id)).toEqual([1n, 2n]);
    expect(index.snapshot()[0]).toBe(unchanged);
  });
});
