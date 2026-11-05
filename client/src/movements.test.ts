import { describe, it, expect } from "vitest";
import { Identity } from "spacetimedb";
import {
  buildMovements,
  classifyMovement,
  movementPosition,
  swarmTargetKind,
  type MovementOwners,
  type SunSwarmRow,
  type SwarmRow,
} from "./movements";

describe("swarmTargetKind", () => {
  const ZERO = 0n;

  it("names the planet when every sentinel column is zero", () => {
    expect(swarmTargetKind({ targetSunId: ZERO, targetBaseId: ZERO, targetMeteoriteId: ZERO })).toBe("planet");
  });

  it("names the sun first, before base or comet", () => {
    expect(swarmTargetKind({ targetSunId: 9n, targetBaseId: 9n, targetMeteoriteId: 9n })).toBe("sun");
  });

  it("names the base when only it is set", () => {
    // This is the exact case that used to be silently swallowed: a base-bound swarm
    // resolved through the planet lookup, found `planet_id = 0`, and read as ownerless.
    expect(swarmTargetKind({ targetSunId: ZERO, targetBaseId: 7n, targetMeteoriteId: ZERO })).toBe("base");
  });

  it("names the comet when only it is set", () => {
    expect(swarmTargetKind({ targetSunId: ZERO, targetBaseId: ZERO, targetMeteoriteId: 3n })).toBe("comet");
  });

  it("prefers base over comet when both are somehow set", () => {
    // Not a real state (exactly one target column is ever non-zero), but the priority
    // order matches `process_swarm_arrival`'s dispatch exactly, so it is pinned here too.
    expect(swarmTargetKind({ targetSunId: ZERO, targetBaseId: 7n, targetMeteoriteId: 3n })).toBe("base");
  });
});

describe("classifyMovement", () => {
  const me = "aa11";
  const ally = "bb22";
  const enemy = "cc33";
  const allyHexes = new Set([me, ally]);

  it("is a move when I send probes to my own body", () => {
    expect(classifyMovement(me, me, me, allyHexes)).toBe("move");
  });

  it("is support when I send probes to an ally's body", () => {
    expect(classifyMovement(me, ally, me, allyHexes)).toBe("support");
  });

  it("is an attack when I send probes at an enemy's body", () => {
    expect(classifyMovement(me, enemy, me, allyHexes)).toBe("attack");
  });

  it("is an attack when I send probes at an unowned body", () => {
    expect(classifyMovement(me, null, me, allyHexes)).toBe("attack");
  });

  it("is incoming support when an ally sends probes to my body", () => {
    expect(classifyMovement(ally, me, me, allyHexes)).toBe("incomingSupport");
  });

  it("is an incoming attack when an enemy sends probes at my body", () => {
    expect(classifyMovement(enemy, me, me, allyHexes)).toBe("incomingAttack");
  });

  it("is null when neither side involves me", () => {
    // An ally attacking (or reinforcing) someone else is not mine to track.
    expect(classifyMovement(ally, enemy, me, allyHexes)).toBeNull();
    expect(classifyMovement(enemy, ally, me, allyHexes)).toBeNull();
    expect(classifyMovement(enemy, null, me, allyHexes)).toBeNull();
  });
});

describe("movementPosition", () => {
  const base = { sourceX: 0, sourceY: 0, targetX: 100, targetY: 0, launchMs: 1000, arrivalMs: 2000 };

  it("sits at the source right after launch", () => {
    expect(movementPosition(base, 1000)).toEqual({ x: 0, y: 0 });
  });

  it("sits at the target on or after arrival", () => {
    expect(movementPosition(base, 2000)).toEqual({ x: 100, y: 0 });
    expect(movementPosition(base, 5000)).toEqual({ x: 100, y: 0 });
  });

  it("interpolates linearly mid-flight", () => {
    expect(movementPosition(base, 1500)).toEqual({ x: 50, y: 0 });
  });

  it("extrapolates past the source when now precedes launch", () => {
    // `now` here has to be `serverNow()` (see serverClock.ts), not `Date.now()` — the
    // Focus panel and FocusPanel.tsx's clock both already switched. This documents what
    // happens if a caller does not: the position runs backwards past the source, which is
    // the bug this file's `computeSwarmProgress` counterpart names explicitly.
    expect(movementPosition(base, 500)).toEqual({ x: -50, y: 0 });
  });
});

describe("buildMovements", () => {
  // `hexOf`/`hexOfOrNull` round-trip an `Identity`'s hex exactly (identityHex.test.ts), so
  // these lowercase hex strings are exactly what `classifyMovement` sees as `myIdentity`.
  const ME_HEX = "a".repeat(64);
  const OTHER_HEX = "b".repeat(64);
  const me = new Identity(ME_HEX);
  const other = new Identity(OTHER_HEX);
  const allyHexes = new Set([ME_HEX]);

  const swarm = (overrides: Partial<SwarmRow>): SwarmRow => ({
    swarmId: 1n,
    ownerId: me,
    sourceX: 0, sourceY: 0, targetX: 10, targetY: 10,
    targetPlanetId: 0n, targetSunId: 0n, targetBaseId: 0n, targetMeteoriteId: 0n,
    probeCount: 100, probeCountHi: 0,
    launchTime: { toMillis: () => 0n },
    arrivalTime: { toMillis: () => 1000n },
    ...overrides,
  });

  const sunSwarm = (overrides: Partial<SunSwarmRow>): SunSwarmRow => ({
    swarmId: 1n,
    ownerId: me,
    sourceX: 0, sourceY: 0, targetX: 10, targetY: 10,
    targetSunId: 0n,
    targetBlackHole: false,
    probeCount: 100, probeCountHi: 0,
    launchTime: { toMillis: () => 0n },
    arrivalTime: { toMillis: () => 1000n },
    ...overrides,
  });

  const emptyOwners = (): MovementOwners => ({
    planetById: new Map(),
    sunById: new Map(),
    baseById: new Map(),
    meteoriteById: new Map(),
    blackHoleById: new Map(),
  });

  it("resolves a base-targeted swarm's owner through baseById, not a scan", () => {
    const owners = { ...emptyOwners(), baseById: new Map([[7n, { ownerId: other }]]) };
    const result = buildMovements([swarm({ targetBaseId: 7n })], [], owners, ME_HEX, allyHexes);
    expect(result).toHaveLength(1);
    expect(result[0].kind).toBe("attack"); // sent at someone else's base
  });

  it("treats a target missing from the map the same as the SDK's find() miss: unowned, so an attack", () => {
    // Nothing in planetById for id 42 — the same answer `find()` gives for a row outside
    // the cache today (`undefined` -> `hexOfOrNull` -> `null`).
    const result = buildMovements([swarm({ targetPlanetId: 42n })], [], emptyOwners(), ME_HEX, allyHexes);
    expect(result).toHaveLength(1);
    expect(result[0].kind).toBe("attack");
  });

  it("resolves a black-hole-targeted sun swarm through blackHoleById, never through sunById, even when a sun shares the id", () => {
    // `targetSunId` carries a GALAXY id when `targetBlackHole` is set (see the field's own
    // comment), and sun ids and galaxy ids are independent auto-inc sequences — this is
    // the collision the fix must not reintroduce. Sun #5 is rigged to read as mine; the
    // real target, black hole #5, is someone else's. Falling back to `sunById` would
    // silently misclassify this as a "move" onto my own sun instead of an attack on a
    // hostile black hole.
    const owners = {
      ...emptyOwners(),
      sunById: new Map([[5n, { ownerHex: ME_HEX }]]),
      blackHoleById: new Map([[5n, { ownerId: other }]]),
    };
    const result = buildMovements([], [sunSwarm({ targetSunId: 5n, targetBlackHole: true })], owners, ME_HEX, allyHexes);
    expect(result).toHaveLength(1);
    expect(result[0].kind).toBe("attack");
  });

  it("visits each owner map at most once per swarm, independent of how many bodies it holds", () => {
    // The property the whole refactor is for: O(swarms + bodies), not O(swarms x bodies).
    // A `.find()`-based implementation would instead scan every row in `planetById` for
    // every swarm.
    class CountingMap<K, V> extends Map<K, V> {
      gets = 0;
      get(key: K): V | undefined {
        this.gets++;
        return super.get(key);
      }
    }
    const planetById = new CountingMap<bigint, { ownerHex: string | null }>();
    for (let i = 0n; i < 500n; i++) planetById.set(i, { ownerHex: null });

    const owners = { ...emptyOwners(), planetById };
    const swarms = Array.from({ length: 50 }, (_, i) => swarm({ swarmId: BigInt(i), targetPlanetId: BigInt(i) }));
    buildMovements(swarms, [], owners, ME_HEX, allyHexes);

    expect(planetById.gets).toBe(50);
  });
});
