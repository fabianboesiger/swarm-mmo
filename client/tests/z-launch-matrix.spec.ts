import { test, expect, type Page } from "./helpers/base-test";
import {
  callAsOwner,
  callAsPlayer,
  enterGame,
  querySql,
  spawnMeteorite,
} from "./helpers/test-utils";
import { col, execSql, hex, identityOf, querySqlAsOwner, UNOWNED_KEY } from "./helpers/db";
import { planetsOf, planetState } from "./helpers/tech";
import { garrisonOf, ownedSource, parkCell, type BodyKind } from "./helpers/launch";
import { SUPERPROBE_COST, MEGAPROBE_COST } from "../src/balance.generated";
import { relayThresholdRange, type LaunchKind } from "../src/launchSpec";

/**
 * The claim this feature makes is that a launch works the same way whatever body it
 * leaves from: the payload trims to what converts, a swarm row appears with the right
 * target column set, a relay fires the same way a manual send does, and a hostile arrival
 * warns the defender. That claim is a table, so this file is a table, built against the
 * SIX pairings the game supports today — before the rest of this feature widens the
 * matrix to fifteen. A refactor that breaks the analogy shows up as one red cell here
 * instead of a bug report months later.
 *
 * Deliberately built against today's shape rather than tomorrow's: this is the regression
 * net the launch-source unification lands against, not a description of the finished
 * feature. `helpers/launch.ts`'s `TIER`/`LEGAL_PAIRS` describe the full fifteen-pairing
 * design; this file's `PAIRINGS` below is the six of those fifteen a reducer exists for
 * right now.
 *
 * `z-` prefixed because it launches from and captures suns: `suns.spec.ts` asserts
 * `sun_swarm2` is empty and every player's `sun_count` is zero, so anything that touches a
 * sun's ownership has to sort after it. The suite shares one database and is never reset
 * between files, so this cleans up the neutral bodies it raises and spawns in `afterEach`,
 * the way `meteorites.spec.ts` does — that file's own comment on the point is the
 * cautionary tale: it once pinned a six-comet galaxy cap for the whole run and starved a
 * later spec that never mentioned comets.
 */

/** A fixed, well-formed identity nothing in the real game ever produces, for the tests
 *  that need a KNOWN enemy owner rather than a neutral target. No `Player` row is needed:
 *  `grant_sun`/`grant_base`/`grant_meteorite`/`grant_black_hole` and `insert_log` all take
 *  a bare identity. */
const ENEMY_HEX = "ee".repeat(32);

const spawnedMeteorites = new Set<string>();
const raisedBases = new Set<string>();

test.afterEach(async ({ page }) => {
  for (const id of spawnedMeteorites) {
    await execSql(`DELETE FROM meteorite_expiry_schedule2 WHERE meteorite_id = ${id}`);
    await execSql(`DELETE FROM meteorite2 WHERE meteorite_id = ${id}`);
  }
  spawnedMeteorites.clear();
  for (const id of raisedBases) {
    await execSql(`DELETE FROM base WHERE base_id = ${id}`);
  }
  raisedBases.clear();

  // Swarm and relay rows this test's identity (or the fixed enemy stub) produced. Neither
  // can be un-owned afterward — `owner_id` is an `Option<Identity>` that SQL cannot write
  // — but these columns are plain `Identity`, not `Option`, so they delete cleanly. Left
  // behind, they are pure clutter in a shared world that is never reset between files: no
  // other test reads them, but the row count they add is not nothing either. Best-effort:
  // a test that never reached `enterGame` (an early assertion failure) has no identity to
  // clean up, and that must not turn a real failure into a second, unrelated one.
  const hex = await page
    .evaluate(() => (window as unknown as { __testIdentity?: string }).__testIdentity || "")
    .catch(() => "");
  for (const owner of [hex, ENEMY_HEX].filter(Boolean)) {
    await execSql(`DELETE FROM swarm WHERE owner_id = x'${owner}'`);
    await execSql(`DELETE FROM sun_swarm2 WHERE owner_id = x'${owner}'`);
    await execSql(`DELETE FROM attack_automation WHERE owner_id = x'${owner}'`);
    await execSql(`DELETE FROM sun_attack_automation WHERE owner_id = x'${owner}'`);
  }
});

/** The player's home planet id and the galaxy it sits in. */
async function homeGalaxy(page: Page): Promise<{ planetId: number; galaxyId: number }> {
  const me = await identityOf(page);
  const [planetId] = await planetsOf(me);
  expect(planetId, "a spawned player should hold a home planet").toBeTruthy();
  const { galaxyId } = await planetState(planetId);
  return { planetId, galaxyId };
}

/**
 * An owned sun for a test that never waits on real travel: any unowned sun in the galaxy,
 * whatever its distance from the centre.
 *
 * `grantSunIn`'s own "furthest from centre" ranking exists so a genuine flight fits the
 * one-minute budget, but most of this file's tests never let a swarm fly at all — the
 * launch contract, the relay firing, the id-space guards and the incoming log are all
 * checked at launch time. Sending all of THEM through `grantSunIn` too draws down the
 * same finite pool of far, unowned suns that the three real `Layer B` flights need, and one
 * file calling it a dozen-plus times exhausts a single shielded galaxy's supply of them.
 */
async function anySun(ownerHex: string, galaxyId: number, garrison: number): Promise<string> {
  const rows = await querySql(
    `SELECT sun_id FROM sun2 WHERE galaxy_id = ${galaxyId} AND owner_key = x'${UNOWNED_KEY}' LIMIT 1`,
  );
  expect(rows.length, "the home galaxy has no unowned sun left to grant").toBeGreaterThan(0);
  const sunId = Number(col(rows[0], "sun_id", 0));
  expect(await callAsOwner("grant_sun", [sunId, ownerHex, garrison])).toBe("");
  return String(sunId);
}

/**
 * `anySun`, then moved to `at`. Used for `Layer B`'s attacker and enemy suns instead of
 * `grantSunIn`: that helper's "furthest from centre" ranking is what makes a genuine
 * flight fit inside a minute, but it draws on a pool of naturally-far, unowned suns that
 * every file granting a sun shares across the whole run. A sun does not need to have
 * BEEN far away; it only needs to BE far away at launch time, which moving it here
 * guarantees just as well and leaves that shared pool alone entirely.
 */
async function parkedSun(
  ownerHex: string,
  galaxyId: number,
  garrison: number,
  at: { x: number; y: number },
): Promise<{ sunId: number; x: number; y: number }> {
  const sunId = Number(await anySun(ownerHex, galaxyId, garrison));
  expect(await execSql(`UPDATE sun2 SET position_x = ${at.x}, position_y = ${at.y} WHERE sun_id = ${sunId}`));
  return { sunId, x: at.x, y: at.y };
}

/**
 * A cell far enough from `galaxyId`'s own centre for rim speed, but only a few hundred
 * units out, unlike `parkCell`'s ~2,000,000.
 *
 * `parkCell` exists for a BASE or a COMET, which occupy a real cell and so must sit far
 * from EVERY galaxy's disk to avoid a placement collision. A sun or a planet parked here
 * has no such constraint: it only has to clear `GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS`
 * (about 181 units) from ITS OWN galaxy's centre for `core_proximity` to floor at rim speed.
 * Sending it to `parkCell`'s distance instead does that too, but it ALSO leaves a sun
 * millions of units from every other body in its galaxy — and this galaxy's sun list is
 * exactly what other files' own geometry searches (`planDrag` and friends) scan wholesale,
 * so an outlier that extreme broke those searches for the whole shielded galaxy, not just
 * for this file. This file found that the hard way: `z-sun-relay.spec.ts`'s own tests,
 * unrelated to anything here, started failing once one of this file's suns landed at
 * `parkCell`'s distance, and clearing on this instead fixed them.
 */
async function rimCell(galaxyId: number, n: number): Promise<{ x: number; y: number }> {
  const rows = await querySql(`SELECT center_x, center_y FROM galaxy WHERE galaxy_id = ${galaxyId}`);
  const cx = Number(col(rows[0], "center_x", 0));
  const cy = Number(col(rows[0], "center_y", 1));
  // Positive, since the SQL endpoint refuses a negative literal in a SET: offsetting from
  // the ABSOLUTE centre keeps the true distance from (cx, cy) at least 300 either way,
  // whichever quadrant the centre itself sits in.
  return { x: Math.abs(cx) + 300 + n * 5, y: Math.abs(cy) + 300 };
}

/**
 * `pairing.source`'s garrison, for a test that does not wait on real travel. Planet
 * sources are unaffected (there is no pool to exhaust: it is always the same home
 * planet); a sun source goes through `anySun` rather than `ownedSource`, for the reason
 * that function's own doc comment gives.
 */
async function sourceFor(page: Page, kind: BodyKind, garrison: number): Promise<{ id: string }> {
  if (kind !== "sun") return ownedSource(page, kind, garrison, parkCell(0));
  const me = await identityOf(page);
  const { galaxyId } = await homeGalaxy(page);
  return { id: await anySun(me, galaxyId, garrison) };
}

/** A cell in `galaxyId`'s disk holding no planet, sun or base, right of `(hx, hy)`. */
async function freeCellNear(hx: number, hy: number): Promise<number> {
  for (let x = hx + 1; x < hx + 200; x += 2) {
    const taken =
      (await querySql(`SELECT planet_id FROM planet WHERE position_x = ${x} AND position_y = ${hy}`)).length +
      (await querySql(`SELECT sun_id FROM sun2 WHERE position_x = ${x} AND position_y = ${hy}`)).length +
      (await querySql(`SELECT base_id FROM base WHERE position_x = ${x} AND position_y = ${hy}`)).length;
    if (taken === 0) return x;
  }
  throw new Error("no free cell found near the home galaxy");
}

/**
 * One of the six (source, target) launch pairings the game supports today, and everything
 * a test needs to exercise it uniformly: which reducer launches, which swarm table and
 * target column the arrival lands in, and (where one exists) which reducer sets a relay.
 *
 * `key` is the wire pairing `launchSpec.ts`/`launch_spec.rs` already use. `planetBase` and
 * `planetComet` deliberately reuse an existing key rather than inventing one — that is the
 * game's own convention (see `attackControls.ts`), not a shortcut taken here.
 */
interface Pairing {
  name: string;
  /** The wire pairing this launch is priced and thresholded as. `planet->base` and
   *  `planet->comet` deliberately reuse an existing key rather than inventing one — that
   *  is the game's own convention (see `attackControls.ts`), not a shortcut taken here. */
  key: LaunchKind;
  source: BodyKind;
  target: BodyKind;
  /** Raw units of the SOURCE'S OWN currency one target unit costs: 1 within a tier, 100
   *  one tier up. */
  unitCost: number;
  swarmTable: "swarm" | "sun_swarm2";
  targetIdCol: string;
  /** Extra WHERE clause fragment identifying this pairing's rows in `swarmTable`, beyond
   *  the target id column (the black-hole pairing shares a column with sun->sun). */
  extraWhere: string;
  launch(page: Page, sourceId: string, targetId: string, probes: number): Promise<string>;
  relay?: {
    set(page: Page, sourceId: string, targetId: string, threshold: number): Promise<string>;
    clear(page: Page, sourceId: string): Promise<string>;
  };
}

const PAIRINGS: Pairing[] = [
  {
    name: "planet->planet",
    key: "planet->planet",
    source: "planet",
    target: "planet",
    unitCost: 1,
    swarmTable: "swarm",
    targetIdCol: "target_planet_id",
    extraWhere: "",
    launch: (page, s, t, n) => callAsPlayer(page, "launch_swarm", [Number(s), Number(t), n]),
    relay: {
      set: (page, s, t, th) => callAsPlayer(page, "set_attack_automation", [Number(s), Number(t), th]),
      clear: (page, s) => callAsPlayer(page, "clear_attack_automation", [Number(s)]),
    },
  },
  {
    name: "planet->sun",
    key: "planet->sun",
    source: "planet",
    target: "sun",
    unitCost: SUPERPROBE_COST,
    swarmTable: "swarm",
    targetIdCol: "target_sun_id",
    extraWhere: "",
    launch: (page, s, t, n) => callAsPlayer(page, "launch_swarm_at_sun", [Number(s), Number(t), n]),
    relay: {
      set: (page, s, t, th) =>
        callAsPlayer(page, "set_planet_sun_attack_automation", [Number(s), Number(t), th]),
      clear: (page, s) => callAsPlayer(page, "clear_attack_automation", [Number(s)]),
    },
  },
  {
    name: "planet->base",
    key: "planet->sun",
    source: "planet",
    target: "base",
    unitCost: SUPERPROBE_COST,
    swarmTable: "swarm",
    targetIdCol: "target_base_id",
    extraWhere: "",
    launch: (page, s, t, n) => callAsPlayer(page, "launch_swarm_at_base", [Number(s), Number(t), n]),
    relay: {
      set: (page, s, t, th) =>
        callAsPlayer(page, "set_planet_base_attack_automation", [Number(s), Number(t), th]),
      clear: (page, s) => callAsPlayer(page, "clear_attack_automation", [Number(s)]),
    },
  },
  {
    name: "planet->comet",
    key: "planet->planet",
    source: "planet",
    target: "comet",
    unitCost: 1,
    swarmTable: "swarm",
    targetIdCol: "target_meteorite_id",
    extraWhere: "",
    launch: (page, s, t, n) =>
      callAsPlayer(page, "launch_swarm_at_meteorite", [Number(s), Number(t), n]),
    // No relay setter exists for a comet target, by design: it expires within the hour.
  },
  {
    name: "sun->sun",
    key: "sun->sun",
    source: "sun",
    target: "sun",
    unitCost: 1,
    swarmTable: "sun_swarm2",
    targetIdCol: "target_sun_id",
    extraWhere: "AND target_black_hole = false",
    launch: (page, s, t, n) => callAsPlayer(page, "launch_sun_swarm", [Number(s), Number(t), n]),
    relay: {
      set: (page, s, t, th) =>
        callAsPlayer(page, "set_sun_attack_automation", [Number(s), Number(t), th]),
      clear: (page, s) => callAsPlayer(page, "clear_sun_attack_automation", [Number(s)]),
    },
  },
  {
    name: "sun->blackhole",
    key: "sun->blackhole",
    source: "sun",
    target: "blackhole",
    unitCost: MEGAPROBE_COST,
    swarmTable: "sun_swarm2",
    // `target_sun_id` carries the target GALAXY id for a black-hole launch; see the doc
    // comment on `SunSwarm.target_black_hole` server-side.
    targetIdCol: "target_sun_id",
    extraWhere: "AND target_black_hole = true",
    launch: (page, s, t, n) =>
      callAsPlayer(page, "launch_sun_swarm_at_black_hole", [Number(s), Number(t), n]),
    relay: {
      set: (page, s, t, th) =>
        callAsPlayer(page, "set_sun_black_hole_attack_automation", [Number(s), Number(t), th]),
      clear: (page, s) => callAsPlayer(page, "clear_sun_attack_automation", [Number(s)]),
    },
  },
];

/** New rows in `pairing.swarmTable` bound for `targetId`, scoped to `owner`: the suite
 *  shares one world, so an unscoped read would count another test's still-airborne
 *  swarms too (see `conversion-trim.spec.ts`). */
async function swarmsFor(pairing: Pairing, owner: string, targetId: string): Promise<unknown[]> {
  return querySql(
    `SELECT probe_count FROM ${pairing.swarmTable} ` +
      `WHERE ${pairing.targetIdCol} = ${targetId} AND owner_id = x'${owner}' ${pairing.extraWhere}`,
  );
}

/** An unowned body of `kind` in `galaxyId`, or a freshly-created one where the game does
 *  not generate one on demand (a base and a comet are both raised/spawned, not generated,
 *  so the world may hold none at the moment a test runs). A raised base is the caller's
 *  own and dormant rather than neutral, which a launch treats the same: these tests read
 *  the payload, not the combat. Cheap: nothing here waits for a swarm to travel. */
async function neutralTarget(
  page: Page,
  kind: BodyKind,
  galaxyId: number,
  planetId: number,
): Promise<string> {
  switch (kind) {
    case "planet": {
      const rows = await querySql(
        `SELECT planet_id FROM planet WHERE galaxy_id = ${galaxyId} AND owner_key = x'${UNOWNED_KEY}' LIMIT 1`,
      );
      expect(rows.length, "the home galaxy has no neutral planet").toBeGreaterThan(0);
      return String(col(rows[0], "planet_id", 0));
    }
    case "sun": {
      const rows = await querySql(
        `SELECT sun_id FROM sun2 WHERE galaxy_id = ${galaxyId} AND owner_key = x'${UNOWNED_KEY}' LIMIT 1`,
      );
      expect(rows.length, "the home galaxy has no neutral sun").toBeGreaterThan(0);
      return String(col(rows[0], "sun_id", 0));
    }
    case "base": {
      const { x, y } = await homePosition(planetId);
      const cellX = await freeCellNear(x, y);
      expect(await callAsPlayer(page, "raise_base", [cellX, y])).toBe("");
      const rows = await querySql(
        `SELECT base_id FROM base WHERE position_x = ${cellX} AND position_y = ${y}`,
      );
      expect(rows.length, "raise_base reported success but added no row").toBe(1);
      const id = String(col(rows[0], "base_id", 0));
      raisedBases.add(id);
      return id;
    }
    case "comet": {
      const before = new Set(
        (await querySql(`SELECT meteorite_id FROM meteorite2 WHERE galaxy_id = ${galaxyId}`)).map((r) =>
          String(col(r, "meteorite_id", 0)),
        ),
      );
      expect(await spawnMeteorite(galaxyId), "spawn_meteorite failed").toBe(true);
      const after = await querySql(`SELECT meteorite_id FROM meteorite2 WHERE galaxy_id = ${galaxyId}`);
      const id = after.map((r) => String(col(r, "meteorite_id", 0))).find((i) => !before.has(i));
      expect(id, "spawn_meteorite reported success but added no row").toBeTruthy();
      spawnedMeteorites.add(id!);
      return id!;
    }
    case "blackhole":
      return String(galaxyId);
  }
}

/** A planet's own position, for picking a free cell near it. */
async function homePosition(planetId: number): Promise<{ x: number; y: number }> {
  const rows = await querySql(`SELECT position_x, position_y FROM planet WHERE planet_id = ${planetId}`);
  return { x: Number(col(rows[0], "position_x", 0)), y: Number(col(rows[0], "position_y", 1)) };
}

test.describe("Layer A: the launch contract", () => {
  // Same-tier pairings convert nothing, so a plain payload under the garrison proves the
  // debit and the swarm row without needing a trim boundary.
  const FLAT_GARRISON = 777;
  const FLAT_SEND = 300;
  // Tier-up pairings: 543 is deliberately not a multiple of the 100:1 conversion. 500
  // whole units fly and 43 stay home — the same numbers `conversion-trim.spec.ts` pins
  // for planet->sun, reused here because the arithmetic does not care what the raw unit
  // represents.
  const TIERED_GARRISON = 543;
  const TIERED_TRIMMED = 500;

  for (const pairing of PAIRINGS) {
    test(`${pairing.name}: debits the trimmed payload and produces one swarm`, async ({ page }) => {
      await enterGame(page, { freshIdentity: true });
      const me = await identityOf(page);
      const { planetId, galaxyId } = await homeGalaxy(page);

      const garrison = pairing.unitCost === 1 ? FLAT_GARRISON : TIERED_GARRISON;
      const send = pairing.unitCost === 1 ? FLAT_SEND : TIERED_GARRISON;
      const expectFlown = pairing.unitCost === 1 ? FLAT_SEND : TIERED_TRIMMED;

      const source = await sourceFor(page, pairing.source, garrison);
      const targetId = await neutralTarget(page, pairing.target, galaxyId, planetId);

      expect(await pairing.launch(page, source.id, targetId, send)).toBe("");

      const swarms = await swarmsFor(pairing, me, targetId);
      expect(swarms.length, "the launch never produced a swarm").toBe(1);
      expect(
        Number(col(swarms[0], "probe_count", 0)),
        "the swarm carried a payload the conversion should have trimmed",
      ).toBe(expectFlown);

      const remaining = await garrisonOf(pairing.source, source.id);
      expect(
        remaining,
        "the source kept more than the untrimmed remainder, or spent more than it flew",
      ).toBe(garrison - expectFlown);
    });
  }
});

test.describe("Layer C: id-space hazards and guards", () => {
  // Every body kind that can be a launch target has its own auto-increment id sequence,
  // independent of every other kind's. `meteorites.spec.ts` already pins this for a comet
  // id passed where a planet id is expected; these mirror it for the two other kinds a
  // planet- or sun-target reducer could collide with by number. This is the layer most
  // likely to catch a silent regression once the launch paths this feature adds are
  // unified onto one implementation: the failure it guards against moves probes off a
  // body the player never touched, silently.

  test("a base id is not a planet id, so launch_swarm cannot reach one via it", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const { planetId } = await homeGalaxy(page);
    const { x, y } = await homePosition(planetId);
    const cellX = await freeCellNear(x, y);
    expect(await callAsPlayer(page, "raise_base", [cellX, y])).toBe("");
    const rows = await querySql(`SELECT base_id FROM base WHERE position_x = ${cellX} AND position_y = ${y}`);
    const baseId = String(col(rows[0], "base_id", 0));
    raisedBases.add(baseId);

    // Generous, not exactly the positive control's need: the negative call just above
    // this may debit a handful of probes if `baseId` happens to collide with a real
    // planet, and that must not starve the positive control below.
    expect(await execSql(`UPDATE planet SET probe_count = 10000 WHERE planet_id = ${planetId}`));

    // Whether `baseId` happens to name a real unrelated planet or nothing at all, what
    // must not happen is a swarm recorded against the base's OWN target column.
    await callAsPlayer(page, "launch_swarm", [Number(planetId), Number(baseId), 10]);
    expect(await querySql(`SELECT swarm_id FROM swarm WHERE target_base_id = ${baseId}`)).toHaveLength(0);
    // Same number, through the automation setter, which resolves the same `planet` table.
    await callAsPlayer(page, "set_attack_automation", [Number(planetId), Number(baseId), 1000]);
    expect(
      await querySqlAsOwner(`SELECT source_planet_id FROM attack_automation WHERE target_base_id = ${baseId}`),
    ).toHaveLength(0);
    await callAsPlayer(page, "clear_attack_automation", [Number(planetId)]);

    // The base's own reducer is the only real way in. Reseeded fresh: the automation
    // attempt just above can fire immediately if `baseId` happened to collide with a real,
    // affordable planet target, which would otherwise starve this positive control.
    expect(await execSql(`UPDATE planet SET probe_count = 10000 WHERE planet_id = ${planetId}`));
    expect(
      await callAsPlayer(page, "launch_swarm_at_base", [Number(planetId), Number(baseId), 100]),
    ).toBe("");
    expect(await querySql(`SELECT swarm_id FROM swarm WHERE target_base_id = ${baseId}`)).toHaveLength(1);
  });

  test("a galaxy id is not a sun id, so launch_sun_swarm cannot reach a black hole via it", async ({
    page,
  }) => {
    await enterGame(page, { freshIdentity: true });
    const { galaxyId } = await homeGalaxy(page);
    const attacker = await sourceFor(page, "sun", 500);

    // Whether `galaxyId` happens to name a real unrelated sun or nothing at all, what must
    // not happen is a black-hole-flagged swarm: only `launch_sun_swarm_at_black_hole` ever
    // sets `target_black_hole = true`.
    const me = await identityOf(page);
    await callAsPlayer(page, "launch_sun_swarm", [Number(attacker.id), galaxyId, 10]);
    expect(
      await querySql(
        `SELECT swarm_id FROM sun_swarm2 WHERE target_sun_id = ${galaxyId} ` +
          `AND target_black_hole = true AND owner_id = x'${me}'`,
      ),
    ).toHaveLength(0);

    // The black hole's own reducer is the only real way in. 200, not 10: a black-hole
    // send converts 100:1, and the negative call's payload was chosen only to be cheap.
    expect(
      await callAsPlayer(page, "launch_sun_swarm_at_black_hole", [Number(attacker.id), galaxyId, 200]),
    ).toBe("");
    expect(
      await querySql(
        `SELECT swarm_id FROM sun_swarm2 WHERE target_sun_id = ${galaxyId} ` +
          `AND target_black_hole = true AND owner_id = x'${me}'`,
      ),
    ).toHaveLength(1);
  });

  test("a sun cannot relay at itself, mirroring the planet self-target guard", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const attacker = await sourceFor(page, "sun", 500);
    expect(await callAsPlayer(page, "launch_sun_swarm", [Number(attacker.id), Number(attacker.id), 1])).toContain(
      "Cannot target the same sun",
    );
  });

  test("planet->base is refused below the conversion floor, and nothing is debited", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const { planetId, galaxyId } = await homeGalaxy(page);
    const targetId = await neutralTarget(page, "base", galaxyId, planetId);
    expect(await execSql(`UPDATE planet SET probe_count = 99 WHERE planet_id = ${planetId}`));

    const err = await callAsPlayer(page, "launch_swarm_at_base", [Number(planetId), Number(targetId), 99]);
    expect(err, "a payload under one whole super-probe was accepted").not.toBe("");
    expect(await garrisonOf("planet", String(planetId)), "a refused launch debited the source").toBe(99);
  });
});

test.describe("Layer D: relays", () => {
  // A relay fires unattended, so it is where an untrimmed garrison would leak the most:
  // the pairing that used to drain a source in full and lose the part above the last
  // whole conversion on every firing. Setting the automation while the garrison is
  // already over threshold fires it inside the SAME transaction (the setter calls its
  // rescheduler synchronously), so nothing here waits.
  //
  // `set_planet_base_attack_automation` and `set_sun_black_hole_attack_automation` have
  // never been called by any test before this file: both close real coverage gaps rather
  // than re-asserting what `conversion-trim.spec.ts` already covers for planet->sun and
  // sun->sun.
  const RELAY_GARRISON = 543;
  const RELAY_TRIMMED = 500;

  for (const pairing of PAIRINGS.filter((p) => p.relay)) {
    test(`${pairing.name}: a relay set above threshold fires trimmed, like a manual send`, async ({
      page,
    }) => {
      await enterGame(page, { freshIdentity: true });
      const me = await identityOf(page);
      const { planetId, galaxyId } = await homeGalaxy(page);

      // 543, not a multiple of a 100:1 conversion, exactly as `conversion-trim.spec.ts`
      // uses it: RAW units on the source regardless of what they convert into.
      const garrison = RELAY_GARRISON;
      // A relay launches the WHOLE garrison, unlike a manual send: same-tier pairings
      // convert nothing, so the entire garrison flies; a tier-up pairing still trims it
      // to the last whole conversion.
      const expectFlown = pairing.unitCost === 1 ? garrison : RELAY_TRIMMED;

      const source = await sourceFor(page, pairing.source, garrison);
      const targetId = await neutralTarget(page, pairing.target, galaxyId, planetId);

      // The relay's own legal floor, not the conversion cost: a planet->planet relay
      // converts nothing but still has a 100-unit minimum, and a sun->sun relay's floor
      // is 1, not its (also 1) unit cost. The garrison above comfortably clears either,
      // so setting it fires the relay inside this same call.
      const [floor] = relayThresholdRange(pairing.key, 0)!;
      expect(await pairing.relay!.set(page, source.id, targetId, floor)).toBe("");

      const swarms = await swarmsFor(pairing, me, targetId);
      expect(swarms.length, "the relay never fired").toBe(1);
      expect(
        Number(col(swarms[0], "probe_count", 0)),
        "the relay sent a payload the conversion should have trimmed",
      ).toBe(expectFlown);

      await pairing.relay!.clear(page, source.id);
    });

    test(`${pairing.name}: a relay below the legal threshold range is refused`, async ({ page }) => {
      await enterGame(page, { freshIdentity: true });
      const { planetId, galaxyId } = await homeGalaxy(page);
      const source = await sourceFor(page, pairing.source, 500);
      const targetId = await neutralTarget(page, pairing.target, galaxyId, planetId);

      const err = await pairing.relay!.set(page, source.id, targetId, 0);
      expect(err, "a threshold of 0 was accepted").not.toBe("");
    });
  }
});

test.describe("Layer E: the defender's incoming log", () => {
  // A hostile launch writes one `game_log2` row to the defender, and it writes it at
  // LAUNCH time, not on arrival — nothing here waits for a swarm to land. Untested
  // anywhere in the suite before this file, for any of the four planet-sourced pairings.
  //
  // Deliberately NOT extended to the two sun-sourced pairings: `reschedule_sun_automation`
  // fires a relay silently today, and a manual sun launch writes no log either. That is a
  // real inconsistency this feature's unification is expected to fix (every relay warns
  // the defender the way a planet relay already does), not a rule to pin as correct.
  // Assert it here once the unification lands, not before.

  test("planet->planet: attacking an enemy planet logs 'incoming' for its owner", async ({
    page,
    browser,
  }) => {
    const context2 = await browser.newContext();
    const victim = await context2.newPage();
    await enterGame(victim, { freshIdentity: true });
    const victimHex = await identityOf(victim);
    const [victimPlanetId] = await planetsOf(victimHex);

    await enterGame(page, { freshIdentity: true });
    const { planetId, galaxyId } = await homeGalaxy(page);
    // Guarantee one galaxy regardless of where each fresh identity actually spawned, so no
    // border toll enters this test.
    expect(await execSql(`UPDATE planet SET galaxy_id = ${galaxyId} WHERE planet_id = ${victimPlanetId}`));
    expect(await execSql(`UPDATE planet SET probe_count = 500 WHERE planet_id = ${planetId}`));

    expect(await callAsPlayer(page, "launch_swarm", [Number(planetId), Number(victimPlanetId), 100])).toBe(
      "",
    );
    const logs = await querySqlAsOwner(
      `SELECT log_type FROM game_log2 WHERE player_id = x'${victimHex}' AND log_type = 'incoming'`,
    );
    expect(logs.length, "the defender was never warned").toBeGreaterThan(0);
    await context2.close();
  });

  test("planet->sun: attacking an enemy sun logs 'sun_incoming' for its owner", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const { planetId, galaxyId } = await homeGalaxy(page);
    const enemySunId = await anySun(ENEMY_HEX, galaxyId, 1);
    expect(await execSql(`UPDATE planet SET probe_count = 5000 WHERE planet_id = ${planetId}`));

    expect(
      await callAsPlayer(page, "launch_swarm_at_sun", [Number(planetId), Number(enemySunId), 5000]),
    ).toBe("");
    const logs = await querySqlAsOwner(
      `SELECT log_type FROM game_log2 WHERE player_id = x'${ENEMY_HEX}' AND log_type = 'sun_incoming'`,
    );
    expect(logs.length, "the defender was never warned").toBeGreaterThan(0);
  });

  test("planet->base: attacking an enemy base logs 'incoming' for its owner", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const { planetId } = await homeGalaxy(page);
    const { x, y } = await homePosition(planetId);
    const cellX = await freeCellNear(x, y);
    expect(await callAsPlayer(page, "raise_base", [cellX, y])).toBe("");
    const rows = await querySql(`SELECT base_id FROM base WHERE position_x = ${cellX} AND position_y = ${y}`);
    const baseId = Number(col(rows[0], "base_id", 0));
    raisedBases.add(String(baseId));
    expect(await callAsOwner("grant_base", [baseId, ENEMY_HEX, 1])).toBe("");
    expect(await execSql(`UPDATE planet SET probe_count = 5000 WHERE planet_id = ${planetId}`));

    expect(await callAsPlayer(page, "launch_swarm_at_base", [Number(planetId), baseId, 5000])).toBe("");
    const logs = await querySqlAsOwner(
      `SELECT log_type FROM game_log2 WHERE player_id = x'${ENEMY_HEX}' AND log_type = 'incoming'`,
    );
    expect(logs.length, "the defender was never warned").toBeGreaterThan(0);
  });

  test("planet->comet: attacking an enemy comet logs 'incoming' for its owner", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const { planetId, galaxyId } = await homeGalaxy(page);
    const before = new Set(
      (await querySql(`SELECT meteorite_id FROM meteorite2 WHERE galaxy_id = ${galaxyId}`)).map((r) =>
        String(col(r, "meteorite_id", 0)),
      ),
    );
    expect(await spawnMeteorite(galaxyId), "spawn_meteorite failed").toBe(true);
    const after = await querySql(`SELECT meteorite_id FROM meteorite2 WHERE galaxy_id = ${galaxyId}`);
    const meteoriteId = after.map((r) => String(col(r, "meteorite_id", 0))).find((i) => !before.has(i))!;
    spawnedMeteorites.add(meteoriteId);
    expect(await callAsOwner("grant_meteorite", [Number(meteoriteId), ENEMY_HEX, 1])).toBe("");
    expect(await execSql(`UPDATE planet SET probe_count = 500 WHERE planet_id = ${planetId}`));

    expect(
      await callAsPlayer(page, "launch_swarm_at_meteorite", [Number(planetId), Number(meteoriteId), 100]),
    ).toBe("");
    const logs = await querySqlAsOwner(
      `SELECT log_type FROM game_log2 WHERE player_id = x'${ENEMY_HEX}' AND log_type = 'incoming'`,
    );
    expect(logs.length, "the defender was never warned").toBeGreaterThan(0);
  });
});

/** Poll until `check` passes or `timeoutMs` elapses, returning the last value read. */
async function waitFor<T>(fn: () => Promise<T>, check: (v: T) => boolean, timeoutMs = 20000): Promise<T> {
  const start = Date.now();
  let last = await fn();
  while (!check(last) && Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 300));
    last = await fn();
  }
  return last;
}

test.describe("Layer B: the arrival contract", () => {
  // Only the three pairings that have never had one anywhere in the suite:
  // `planet->planet`, `planet->base` and `planet->comet` already have real capture
  // coverage elsewhere (`z-tech-assault.spec.ts`, `base-building.spec.ts`,
  // `meteorites.spec.ts`), so re-testing them here would only re-prove the same arrival
  // code a fourth time. Parked one grid unit apart at the flat rim speed
  // (`core_proximity` clamps to 0 far from any galaxy centre), so a real flight still
  // fits comfortably inside a minute.

  test("planet->sun: a payload over the garrison takes an enemy sun, and the remainder carries", async ({
    page,
  }) => {
    await enterGame(page, { freshIdentity: true });
    const { planetId, galaxyId } = await homeGalaxy(page);
    const cell = await rimCell(galaxyId, 3);
    expect(await execSql(`UPDATE planet SET position_x = ${cell.x}, position_y = ${cell.y}, probe_count = 50000 WHERE planet_id = ${planetId}`));
    const enemySun = await parkedSun(ENEMY_HEX, galaxyId, 1, { x: cell.x + 1, y: cell.y });

    // 50,000 probes convert to 500 super-probes, comfortably over the enemy's 1.
    const me = await identityOf(page);
    expect(await callAsPlayer(page, "launch_swarm_at_sun", [Number(planetId), enemySun.sunId, 50000])).toBe(
      "",
    );
    const captured = await waitFor(
      () => querySql(`SELECT probe_count, owner_key FROM sun2 WHERE sun_id = ${enemySun.sunId}`),
      (rows) => rows.length > 0 && hex(col(rows[0], "owner_key", 1)) === me,
    );
    expect(hex(col(captured[0], "owner_key", 1)), "the enemy sun never changed hands").toBe(me);
    expect(Number(col(captured[0], "probe_count", 0))).toBe(500 - 1);
  });

  test("sun->sun: a payload over the garrison takes an enemy sun, and the remainder carries", async ({
    page,
  }) => {
    await enterGame(page, { freshIdentity: true });
    const { galaxyId } = await homeGalaxy(page);
    const me = await identityOf(page);
    const cell = await rimCell(galaxyId, 4);
    const attacker = await parkedSun(me, galaxyId, 500, cell);
    const target = await parkedSun(ENEMY_HEX, galaxyId, 1, { x: cell.x + 1, y: cell.y });

    expect(await callAsPlayer(page, "launch_sun_swarm", [attacker.sunId, target.sunId, 500])).toBe("");
    const captured = await waitFor(
      () => querySql(`SELECT probe_count, owner_key FROM sun2 WHERE sun_id = ${target.sunId}`),
      (rows) => rows.length > 0 && hex(col(rows[0], "owner_key", 1)) === me,
    );
    expect(hex(col(captured[0], "owner_key", 1)), "the enemy sun never changed hands").toBe(me);
    expect(Number(col(captured[0], "probe_count", 0))).toBe(500 - 1);
  });

  test("sun->blackhole: a payload over the garrison takes the black hole, and the remainder carries", async ({
    page,
  }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const { galaxyId } = await homeGalaxy(page);
    const cell = await rimCell(galaxyId, 5);
    const attacker = await parkedSun(me, galaxyId, 500, cell);

    // Forced to a KNOWN low garrison regardless of any prior test's history with this
    // galaxy's black hole (this suite calls `grant_black_hole` for the first time in this
    // very file), then parked beside the attacker at the flat rim speed.
    expect(await callAsOwner("grant_black_hole", [galaxyId, ENEMY_HEX, 1])).toBe("");
    expect(
      await execSql(
        `UPDATE black_hole SET position_x = ${cell.x + 1}, position_y = ${cell.y} WHERE galaxy_id = ${galaxyId}`,
      ),
    );

    // 200 super-probes convert to 2 megaprobes, over the enemy's 1.
    expect(
      await callAsPlayer(page, "launch_sun_swarm_at_black_hole", [attacker.sunId, galaxyId, 200]),
    ).toBe("");
    const captured = await waitFor(
      () => querySql(`SELECT probe_count, owner_id FROM black_hole WHERE galaxy_id = ${galaxyId}`),
      (rows) => {
        const variant = col(rows[0], "owner_id", 1) as [number, unknown[]];
        return variant[0] !== 1 && hex(variant[1][0]) === me;
      },
    );
    const variant = col(captured[0], "owner_id", 1) as [number, unknown[]];
    expect(hex(variant[1][0]), "the black hole never changed hands").toBe(me);
    expect(Number(col(captured[0], "probe_count", 0))).toBe(2 - 1);
  });
});
