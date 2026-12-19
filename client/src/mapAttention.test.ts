import { describe, expect, it } from "vitest";
import { MAX_LEVEL } from "./constants";
import { IdlePlanetIndex, mapAttention, planetIsIdle, sameAttention, type AttentionPlanet, type AttentionSwarm } from "./mapAttention";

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

describe("mapAttention", () => {
  it("lists hostile swarms aimed at friendly bodies, soonest first, one entry per body", () => {
    const a = mapAttention([
      swarm({ id: 1n, arrivalMs: 5000 }),
      swarm({ id: 2n, arrivalMs: 2000 }),
      swarm({ id: 1n, arrivalMs: 3000 }),
    ], [], 0);
    expect(a.incoming.map((i) => [i.id, i.etaMs, i.swarms])).toEqual([[2n, 2000, 1], [1n, 3000, 2]]);
  });

  it("ignores your own sends, fights between others, and attacks on enemies", () => {
    const a = mapAttention([
      swarm({ senderFriendly: true }),
      swarm({ targetFriendly: false }),
      swarm({ senderFriendly: true, targetFriendly: false }),
    ], [], 0);
    expect(a.incoming).toEqual([]);
  });

  it("lists only your own idle planets", () => {
    const a = mapAttention([], [
      { id: 1n, x: 0, y: 0, mine: true, hasRelay: false, hasAutoUpgrade: false, level: 2 },
      { id: 2n, x: 0, y: 0, mine: true, hasRelay: true, hasAutoUpgrade: false, level: 2 },
      { id: 3n, x: 0, y: 0, mine: false, hasRelay: false, hasAutoUpgrade: false, level: 2 },
    ], 0);
    expect(a.idle.map((p) => p.id)).toEqual([1n]);
  });

  it("treats results that show the same counters as the same", () => {
    const one = mapAttention([swarm({ arrivalMs: 4200 })], [], 0);
    const same = mapAttention([swarm({ arrivalMs: 4500 })], [], 0);
    const later = mapAttention([swarm({ arrivalMs: 6200 })], [], 0);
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

  it("matches the full idle calculation while unrelated planets keep their entries", () => {
    const planets = [planet(), planet({ id: 2n, hasRelay: true }), planet({ id: 3n, mine: false })];
    const index = new IdlePlanetIndex();
    for (const p of planets) index.update(p);
    expect(index.snapshot()).toEqual(mapAttention([], planets, 0).idle);
    const unchanged = index.snapshot()[0];
    planets[1] = { ...planets[1], hasRelay: false };
    index.update(planets[1]);
    expect(index.snapshot()).toEqual(mapAttention([], planets, 0).idle);
    expect(index.snapshot()[0]).toBe(unchanged);
  });
});
