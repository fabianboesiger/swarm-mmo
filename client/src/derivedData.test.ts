// The base fixtures here exercise the level-based radius a base raised before modules keeps.
import { LEGACY_MODULES } from "./baseModules";
import { describe, it, expect } from "vitest";
import { Identity } from "spacetimedb";
import type { DbConnection } from "./generated";
import {
  buildBodyData,
  buildPlayerData,
  effectiveStats,
  nearFriendlySun,
  productionInputsKey,
  upgradeCostLadder,
} from "./derivedData";
import {
  MAX_UPGRADE_LEVEL,
  PRODUCTION_INTERVAL_MS,
  constructionInterval,
  upgradeCost,
  upgradeCostAtTerraforming,
} from "./constants";

const HEX_A = "a".repeat(64);
const HEX_B = "b".repeat(64);
const HEX_C = "c".repeat(64);

/** The rows a fake connection can be seeded with. Every unlisted table iterates empty. */
interface FakeWorld {
  planets?: Array<{ planetId: bigint; positionX: number; positionY: number; level: number; galaxyId: bigint; ownerId: Identity | null }>;
  suns?: Array<{ sunId: bigint; positionX: number; positionY: number; galaxyId: bigint; ownerId: Identity | null }>;
  bases?: Array<{ baseId: bigint; positionX: number; positionY: number; level: number; ownerId: Identity | null }>;
  clanMembers?: Array<{ playerId: Identity; clanId: bigint }>;
  techs?: Array<{
    playerId: Identity; velocity: number; construction: number; conversion: number;
    defense: number; assault: number; navigation: number; terraforming: number;
  }>;
}

/** A connection whose only readable tables are the ones `buildBodyData`/`buildPlayerData`
 *  walk. Every other table iterates empty, matching a fresh call for an unlisted identity. */
function connWith(w: FakeWorld): DbConnection {
  return {
    db: {
      planet: { iter: () => w.planets ?? [] },
      sun2: { iter: () => w.suns ?? [] },
      meteorite2: { iter: () => [] },
      base: { iter: () => w.bases ?? [] },
      black_hole: { iter: () => [] },
      player_tech: { iter: () => w.techs ?? [] },
      clan_member2: { iter: () => w.clanMembers ?? [] },
    },
  } as unknown as DbConnection;
}

const connWithPlanets = (planets: FakeWorld["planets"]) => connWith({ planets });

describe("buildBodyData: planetById", () => {
  it("carries the owner hex and grid position of each planet", () => {
    const conn = connWithPlanets([
      { planetId: 1n, positionX: 10, positionY: 20, level: 3, galaxyId: 1n, ownerId: new Identity(HEX_A) },
    ]);
    const players = buildPlayerData(conn, "");
    const body = buildBodyData(conn, players);

    const byId = body.planetById.get(1n);
    expect(byId).toBeDefined();
    expect(byId!.ownerHex).toBe(new Identity(HEX_A).toHexString());
    expect([byId!.x, byId!.y, byId!.level]).toEqual([10, 20, 3]);
  });

  it("carries null for an unowned planet", () => {
    const conn = connWithPlanets([
      { planetId: 2n, positionX: 0, positionY: 0, level: 1, galaxyId: 1n, ownerId: null },
    ]);
    const body = buildBodyData(conn, buildPlayerData(conn, ""));
    expect(body.planetById.get(2n)?.ownerHex).toBeNull();
  });

  it("does not let two planets' owners collide", () => {
    // The regression a hoisting mistake in the build loop would cause: computing the
    // owner once outside the per-planet iteration, or reusing a shared variable, would
    // make every planet after the first read back the same owner.
    const conn = connWithPlanets([
      { planetId: 1n, positionX: 0, positionY: 0, level: 1, galaxyId: 1n, ownerId: new Identity(HEX_A) },
      { planetId: 2n, positionX: 5, positionY: 5, level: 1, galaxyId: 1n, ownerId: new Identity(HEX_B) },
      { planetId: 3n, positionX: 9, positionY: 9, level: 1, galaxyId: 1n, ownerId: null },
    ]);
    const body = buildBodyData(conn, buildPlayerData(conn, ""));

    expect(body.planetById.get(1n)?.ownerHex).toBe(new Identity(HEX_A).toHexString());
    expect(body.planetById.get(2n)?.ownerHex).toBe(new Identity(HEX_B).toHexString());
    expect(body.planetById.get(3n)?.ownerHex).toBeNull();
  });

  it("still carries position, level and galaxy, unchanged", () => {
    const conn = connWithPlanets([
      { planetId: 7n, positionX: 42, positionY: -3, level: 5, galaxyId: 9n, ownerId: null },
    ]);
    const body = buildBodyData(conn, buildPlayerData(conn, ""));
    expect(body.planetById.get(7n)).toEqual({
      id: 7n, x: 42, y: -3, level: 5, galaxyId: 9n, ownerHex: null,
    });
  });
});

const A = new Identity(HEX_A); // me
const B = new Identity(HEX_B); // a clan-mate
const C = new Identity(HEX_C); // an enemy

// Supplied by default: an empty base is dormant and projects nothing, which has its own test.
const base = (id: bigint, x: number, y: number, level: number, ownerId: Identity | null, superprobes = 100) =>
  ({ baseId: id, positionX: x, positionY: y, level, ownerId, superprobes, superprobesHi: 0, modules: LEGACY_MODULES });
const sun = (id: bigint, x: number, y: number, ownerId: Identity | null) =>
  ({ sunId: id, positionX: x, positionY: y, galaxyId: 1n, ownerId });

const derivedOf = (w: FakeWorld) => {
  const conn = connWith(w);
  const players = buildPlayerData(conn, HEX_A);
  return { ...players, ...buildBodyData(conn, players) };
};

describe("nearFriendlySun: a base projects the gate a sun does", () => {
  it("is granted by a base you own", () => {
    const d = derivedOf({ bases: [base(1n, 0, 0, 3, A)] });
    expect(nearFriendlySun(d, HEX_A, 3, 0)).toBe(true);
  });

  it("a NEUTRAL base grants nothing", () => {
    // The mechanic, not a rendering choice: an unowned base has no owner to be friendly to,
    // exactly like an unowned sun, however much it still holds.
    const d = derivedOf({ bases: [base(1n, 0, 0, 10, null)] });
    expect(nearFriendlySun(d, HEX_A, 0, 0)).toBe(false);
  });

  it("a DORMANT base grants nothing, even to its owner", () => {
    // Mirror of server `base_projection`: an empty base keeps its level but not its gate,
    // or a drained level-10 base would be a free, permanent radius of 10.
    const d = derivedOf({ bases: [base(1n, 0, 0, 10, A, 0)] });
    expect(nearFriendlySun(d, HEX_A, 0, 0)).toBe(false);
    const supplied = derivedOf({ bases: [base(1n, 0, 0, 10, A, 1)] });
    expect(nearFriendlySun(supplied, HEX_A, 0, 0)).toBe(true);
  });

  it("an ENEMY base grants nothing, however far it reaches", () => {
    const d = derivedOf({ bases: [base(1n, 0, 0, 10, C)] });
    expect(nearFriendlySun(d, HEX_A, 0, 0)).toBe(false);
    // But it does work for its own owner.
    expect(nearFriendlySun(d, C.toHexString(), 0, 0)).toBe(true);
  });

  it("a CLAN-MATE's base grants it, the way a clan-mate's sun does", () => {
    const d = derivedOf({
      bases: [base(1n, 0, 0, 4, B)],
      clanMembers: [{ playerId: A, clanId: 7n }, { playerId: B, clanId: 7n }],
    });
    expect(nearFriendlySun(d, HEX_A, 4, 0)).toBe(true);
  });

  it("a clan-mate's base grants nothing once the clan breaks up", () => {
    const d = derivedOf({ bases: [base(1n, 0, 0, 4, B)] }); // no clan_member rows
    expect(nearFriendlySun(d, HEX_A, 4, 0)).toBe(false);
  });

  it("reaches exactly `level` grid units and not one further", () => {
    // The boundary is the whole test: the server compares `distance <= radius` as f64
    // (`suns_in_radius`/`bases_in_radius`), so the cell at exactly the radius is INSIDE. A
    // `<` here would shrink every base by one ring and no other assertion would notice.
    const at = (level: number, x: number, y: number) =>
      nearFriendlySun(derivedOf({ bases: [base(1n, 0, 0, level, A)] }), HEX_A, x, y);

    expect(at(3, 3, 0), "the cell at exactly the radius is inside").toBe(true);
    expect(at(2, 3, 0), "one level lower does not reach it").toBe(false);
    expect(at(3, 2, 2), "diagonals are measured, not chebyshev").toBe(true); // dist^2=8<=9
    expect(at(2, 2, 2), "and 8 is outside a radius of 2").toBe(false); // dist^2=8>4
    expect(at(1, 1, 0)).toBe(true);
    expect(at(1, 2, 0)).toBe(false);
    expect(at(10, 10, 0), "a level-10 base out-reaches a sun's radius of 8").toBe(true);
  });
});

describe("the tech gate does not stack", () => {
  it("a sun plus two bases gives exactly what one circle gives", () => {
    // The rule, pinned on a NUMBER and not just on the boolean: a future implementation
    // that counted circles, or summed radii into a multiplier, would pass a
    // `toBe(true)` assertion and fail here.
    const techs = [{
      playerId: A, velocity: 0, construction: MAX_UPGRADE_LEVEL, conversion: 0,
      defense: 0, assault: 0, navigation: 0, terraforming: MAX_UPGRADE_LEVEL,
    }];
    const planet = { planetId: 1n, positionX: 0, positionY: 0, level: 1, galaxyId: 1n, ownerId: A };

    const one = derivedOf({ planets: [planet], techs, bases: [base(1n, 0, 0, 2, A)] });
    const three = derivedOf({
      planets: [planet], techs,
      suns: [sun(1n, 0, 0, A)],
      bases: [base(1n, 1, 0, 5, A), base(2n, 0, 1, 10, A)],
    });

    expect(effectiveStats(three, planet)).toEqual(effectiveStats(one, planet));
    expect(effectiveStats(one, planet)[0]).toBe(constructionInterval(MAX_UPGRADE_LEVEL));
    expect(upgradeCostLadder(three, planet)(1)).toBe(upgradeCostLadder(one, planet)(1));
    expect(upgradeCostLadder(one, planet)(1))
      .toBe(upgradeCostAtTerraforming(upgradeCost(1), MAX_UPGRADE_LEVEL));
  });

  it("and a body outside every circle gets the unboosted numbers", () => {
    const techs = [{
      playerId: A, velocity: 0, construction: MAX_UPGRADE_LEVEL, conversion: 0,
      defense: 0, assault: 0, navigation: 0, terraforming: MAX_UPGRADE_LEVEL,
    }];
    const planet = { planetId: 1n, positionX: 0, positionY: 0, level: 1, galaxyId: 1n, ownerId: A };
    const d = derivedOf({ planets: [planet], techs, bases: [base(1n, 20, 20, 10, A)] });
    expect(effectiveStats(d, planet)[0]).toBe(PRODUCTION_INTERVAL_MS);
    expect(upgradeCostLadder(d, planet)(1)).toBe(upgradeCost(1));
  });
});

describe("productionInputsKey", () => {
  const tech = (construction: number) => ({
    playerId: new Identity(HEX_A), velocity: 0, construction, conversion: 0,
    defense: 0, assault: 0, navigation: 0, terraforming: 0,
  });
  const sun = (id: bigint, x: number, owner: string) =>
    ({ sunId: id, positionX: x, positionY: 0, galaxyId: 1n, ownerId: new Identity(owner) });
  const keyOf = (w: FakeWorld) => {
    const conn = connWith(w);
    const players = buildPlayerData(conn, HEX_A);
    return productionInputsKey({ ...players, ...buildBodyData(conn, players) }, HEX_A);
  };
  const base = { techs: [tech(2)], suns: [sun(1n, 0, HEX_A)] };

  it("moves with the owner's Construction level and friendly circles", () => {
    expect(keyOf(base)).toBe(keyOf({ techs: [tech(2)], suns: [sun(1n, 0, HEX_A)] }));
    expect(keyOf({ ...base, techs: [tech(3)] })).not.toBe(keyOf(base));
    expect(keyOf({ ...base, suns: [sun(1n, 0, HEX_A), sun(2n, 40, HEX_A)] })).not.toBe(keyOf(base));
  });

  it("ignores a stranger's sun, which changes no stats of the owner's planets", () => {
    expect(keyOf({ ...base, suns: [sun(1n, 0, HEX_A), sun(2n, 40, HEX_B)] })).toBe(keyOf(base));
  });
});
