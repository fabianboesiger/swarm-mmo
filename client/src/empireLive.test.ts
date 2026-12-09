import { describe, expect, it, vi } from "vitest";
import { Identity } from "spacetimedb";
import type { DbConnection } from "./generated";
import { summariseEmpire } from "./empireLive";
import { RowMemo } from "./rowMemo";
import type { OwnedPlanet } from "./empireSummary";

const NOW = 1_800_000_000_000;
vi.mock("./serverClock", () => ({ serverNow: () => NOW }));

const ME = "a".repeat(64);
const OTHER = "b".repeat(64);

function world() {
  const planets: Record<string, unknown>[] = [];
  for (let i = 0; i < 60; i++) {
    planets.push({
      planetId: BigInt(i), positionX: (i % 10) * 4, positionY: Math.floor(i / 10) * 4, level: 1 + (i % 5), galaxyId: 1n,
      ownerId: new Identity(i % 6 === 0 ? OTHER : ME), probeCount: 10 * i, probeCountHi: 0,
      lastUpdateTick: { toMillis: () => BigInt(NOW - i * 7_000) },
    });
  }
  const suns = [{ sunId: 1n, positionX: 0, positionY: 0, galaxyId: 1n, ownerId: new Identity(ME) }];
  const techs = [{ playerId: new Identity(ME), velocity: 0, construction: 2, conversion: 0, defense: 0, assault: 0, navigation: 0, terraforming: 0 }];
  const empty = { iter: () => [] };
  const conn = { db: {
    planet: { iter: () => planets }, sun2: { iter: () => suns }, meteorite2: empty, base: empty,
    black_hole: empty, player_tech: { iter: () => techs }, clan_member2: empty,
  } } as unknown as DbConnection;
  return { conn, planets, suns, techs };
}

describe("summariseEmpire with a kept memo", () => {
  it("always matches a fresh calculation as rows, Construction and suns change", () => {
    const { conn, planets, suns, techs } = world();
    const memo = new RowMemo<OwnedPlanet>();
    const check = () => expect(summariseEmpire(conn, ME, memo)).toEqual(summariseEmpire(conn, ME));

    check();
    expect(summariseEmpire(conn, ME, memo).planets).toBe(50);

    // A production write replaces the row.
    planets[7] = { ...planets[7], probeCount: 9_999 };
    check();
    // A capture: the row comes back with another owner.
    planets[8] = { ...planets[8], ownerId: new Identity(OTHER) };
    check();
    techs[0] = { ...techs[0], construction: 7 };
    check();
    suns.push({ sunId: 2n, positionX: 36, positionY: 20, galaxyId: 1n, ownerId: new Identity(ME) });
    check();
    suns.length = 0;
    check();
  });
});
