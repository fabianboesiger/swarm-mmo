// The base fixtures here exercise the level-based radius a base raised before modules keeps.
import { LEGACY_MODULES } from "./baseModules";
import { describe, it, expect } from "vitest";
import { Identity } from "spacetimedb";
import type { DbConnection } from "./generated";
import { InfluenceIndex, PointGrid, type BasePoint, type SunPoint } from "./commandCenterFacts";
import { SUN_RADIUS, baseRadius, baseProjects } from "./constants";
import { buildBodyData, buildPlayerData, nearFriendlySun } from "./derivedData";
import { getAllianceHexes } from "./dbHelpers";
import { hexOfOrNull } from "./identityHex";

const sun = (id: bigint, x: number, y: number): SunPoint => ({ id, x, y, galaxyId: 1n });
const basePoint = (x: number, y: number, level: number): BasePoint =>
  ({ x, y, r2: baseRadius(level) * baseRadius(level) });

describe("InfluenceIndex", () => {
  it("finds a base in a different grid bucket than the query point", () => {
    // The regression that would follow from bucketing bases at the SUN cell size. The sun cell is
    // 2*SUN_RADIUS = 16, so a base at (15, 0) and a planet at (17, 0) land in adjacent cells
    // — still fine at that size, but a level-10 base reaching 10 units is exactly the case
    // that breaks the "3x3 always covers the radius" argument the sun grid rests on. Bases
    // are scanned linearly precisely so this can never be wrong.
    const idx = new InfluenceIndex([], [basePoint(15, 0, 10)]);
    expect(idx.covers(24, 0)).toBe(true); // distance 9 <= 10
    expect(idx.covers(26, 0)).toBe(false); // distance 11
  });

  it("reaches exactly `level` grid units", () => {
    const idx = new InfluenceIndex([], [basePoint(0, 0, 3)]);
    expect(idx.covers(3, 0)).toBe(true);
    expect(idx.covers(4, 0)).toBe(false);
  });

  it("still answers for suns exactly as it did", () => {
    const idx = new InfluenceIndex([sun(1n, 0, 0)], []);
    expect(idx.covers(SUN_RADIUS, 0)).toBe(true);
    expect(idx.covers(SUN_RADIUS + 1, 0)).toBe(false);
  });

  it("is an OR and not a sum: overlap never doubles anything", () => {
    const idx = new InfluenceIndex([sun(1n, 0, 0)], [basePoint(1, 0, 5), basePoint(0, 1, 10)]);
    expect(idx.covers(0, 0)).toBe(true);
    expect(idx.covers(1, 0)).toBe(true);
  });
});

const HEX_A = "a".repeat(64);
const HEX_B = "b".repeat(64);
const HEX_C = "c".repeat(64);
const A = new Identity(HEX_A);
const B = new Identity(HEX_B);
const C = new Identity(HEX_C);

interface FakeWorld {
  suns?: Array<{ sunId: bigint; positionX: number; positionY: number; galaxyId: bigint; ownerId: Identity | null }>;
  bases?: Array<{ baseId: bigint; positionX: number; positionY: number; level: number; ownerId: Identity | null; superprobes: number; superprobesHi: number; modules: number }>;
  clanMembers?: Array<{ playerId: Identity; clanId: bigint }>;
}

function connWith(w: FakeWorld): DbConnection {
  return {
    db: {
      planet: { iter: () => [] },
      sun2: { iter: () => w.suns ?? [] },
      meteorite2: { iter: () => [] },
      base: { iter: () => w.bases ?? [] },
      black_hole: { iter: () => [] },
      player_tech: { iter: () => [] },
      clan_member2: { iter: () => w.clanMembers ?? [] },
    },
  } as unknown as DbConnection;
}

describe("the two client copies of the gate agree", () => {
  it("InfluenceIndex.covers and nearFriendlySun answer the same on every cell of a grid", () => {
    // derivedData.ts's own header records that this predicate was written out several times
    // and the copies drifted on the Construction coefficient before. Two survive by design,
    // for two different access patterns (an alliance-wide bucketed grid here, an
    // owner-keyed map there). This is what keeps them honest against each other.
    const world: FakeWorld = {
      suns: [
        { sunId: 1n, positionX: 0, positionY: 0, galaxyId: 1n, ownerId: A },
        { sunId: 2n, positionX: 30, positionY: 0, galaxyId: 1n, ownerId: C }, // enemy sun
        { sunId: 3n, positionX: -30, positionY: 0, galaxyId: 1n, ownerId: null }, // neutral
      ],
      bases: [
        { baseId: 1n, positionX: 5, positionY: 5, level: 3, ownerId: B, superprobes: 50, superprobesHi: 0, modules: LEGACY_MODULES }, // clan-mate base
        { baseId: 2n, positionX: 20, positionY: 20, level: 10, ownerId: C, superprobes: 50, superprobesHi: 0, modules: LEGACY_MODULES }, // enemy base
        { baseId: 3n, positionX: -10, positionY: -10, level: 7, ownerId: null, superprobes: 50, superprobesHi: 0, modules: LEGACY_MODULES }, // neutral
        { baseId: 4n, positionX: 10, positionY: -20, level: 10, ownerId: A, superprobes: 0, superprobesHi: 0, modules: LEGACY_MODULES }, // my dormant base
      ],
      clanMembers: [{ playerId: A, clanId: 1n }, { playerId: B, clanId: 1n }],
    };
    const conn = connWith(world);
    const players = buildPlayerData(conn, HEX_A);
    const derived = { ...players, ...buildBodyData(conn, players) };

    const allyHexes = getAllianceHexes(conn, HEX_A);
    const friendlySuns: SunPoint[] = (world.suns ?? [])
      .filter((s) => { const h = hexOfOrNull(s.ownerId); return h !== null && allyHexes.has(h); })
      .map((s) => ({ id: s.sunId, x: s.positionX, y: s.positionY, galaxyId: s.galaxyId }));
    const friendlyBases: BasePoint[] = (world.bases ?? [])
      .filter((b) => { const h = hexOfOrNull(b.ownerId); return h !== null && allyHexes.has(h) && baseProjects(b); })
      .map((b) => { const r = baseRadius(b.level); return { x: b.positionX, y: b.positionY, r2: r * r }; });
    const idx = new InfluenceIndex(friendlySuns, friendlyBases);

    for (let x = -40; x <= 40; x += 2) {
      for (let y = -40; y <= 40; y += 2) {
        expect(idx.covers(x, y), `mismatch at (${x}, ${y})`)
          .toBe(nearFriendlySun(derived, HEX_A, x, y));
      }
    }
  });
});

describe("PointGrid", () => {
  it("counts the same points as a linear scan, including negative coordinates and the rim", () => {
    const points: { x: number; y: number }[] = [];
    for (let x = -30; x <= 30; x += 3) for (let y = -30; y <= 30; y += 4) points.push({ x, y });
    // Exactly on the radius counts, as in the scan it replaces.
    points.push({ x: SUN_RADIUS, y: 0 });
    const grid = new PointGrid(points, SUN_RADIUS);
    for (const [qx, qy] of [[0, 0], [-17, 9], [25, -25], [7.5, 3.2], [-40, 40]]) {
      const expected = points.filter((p) => (p.x - qx) ** 2 + (p.y - qy) ** 2 <= SUN_RADIUS * SUN_RADIUS).length;
      expect(grid.countWithin(qx, qy)).toBe(expected);
    }
  });
});
