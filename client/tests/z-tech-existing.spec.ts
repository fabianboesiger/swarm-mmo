/**
 * The five tech upgrades, each proved to actually do the thing it claims.
 *
 * What this file can and cannot reach. The maths behind every tech is pinned by pure-function
 * tests on both sides — `resolve_planet_combat` and the conversion floor in
 * server/spacetimedb/src/tests.rs, `techStepCost` and `effectiveDefence` in
 * client/src/*.test.ts — and none of that is re-proved here. What is only provable end to end
 * is the wiring: that a level bought through the reducer reaches the code path that reads it,
 * through the friendly-sun gate, on a live world. Every assertion below is therefore about a
 * level changing an outcome the server wrote down, not about the formula that produced it.
 *
 * The Toughness test is the exception, and has to be. The tech tree unlocks Toughness behind
 * Defense, so there is no world in which Toughness applies alone, and any assertion loose
 * enough to tolerate Defense being present would be satisfied by Defense alone.
 *
 * `z-` prefixed and resetting: it grants suns and moves bodies, which the specs that run
 * after it would otherwise inherit. Each test builds its own players, because tech levels are
 * permanent — there is no reducer that lowers one, so a second test sharing a player would be
 * asserting against whatever the first one bought.
 */
import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGame, querySql, resetModuleState } from "./helpers/test-utils";
import { col, execSql, identityOf, querySqlAsOwner, scheduleAtMs, UNOWNED_KEY, hex } from "./helpers/db";
import {
  TECH,
  flightMs,
  grantSunIn,
  launchAndRead,
  parkPlanetAtSun,
  pastMergeWindow,
  planetState,
  planetsOf,
  setTechLevel,
  techLevels,
  waitForArrival,
  type ParkedSun,
} from "./helpers/tech";
import {
  MAX_UPGRADE_LEVEL,
  PRODUCTION_INTERVAL_MS,
  SUPERPROBE_COST,
  TECH_DEFENCE_PER_LEVEL,
  TECH_TOUGHNESS_PER_LEVEL,
  TECH_VELOCITY_PER_LEVEL,
  constructionInterval,
  productionPerTick,
  superProbeCostAtConversion,
  upgradeCost,
} from "../src/constants";

/** A player, their identity, and the sun that opens their tech gate. */
interface Seat {
  page: Page;
  id: string;
  planetId: number;
  galaxyId: number;
  sun: ParkedSun;
}

/**
 * A fresh player holding one sun, with their home planet parked inside its radius.
 *
 * `freshIdentity` on its own context, because the server caps one guest per device
 * fingerprint and two seats in one test have to be two different players for combat between
 * them to resolve as combat at all.
 */
async function seat(
  browser: import("@playwright/test").Browser,
  opts: { probes?: number; level?: number } = {}
): Promise<Seat> {
  const page = await (await browser.newContext()).newPage();
  await enterGame(page, { freshIdentity: true });
  const id = await identityOf(page);

  const owned = await planetsOf(id);
  expect(owned.length, "a new player starts with a home planet").toBeGreaterThan(0);
  const planetId = owned[0];
  const { galaxyId } = await planetState(planetId);

  const sun = await grantSunIn(id, galaxyId);
  await parkPlanetAtSun(planetId, sun);
  await execSql(
    `UPDATE planet SET probe_count = ${opts.probes ?? 0}, level = ${opts.level ?? 1} ` +
      `WHERE planet_id = ${planetId}`
  );
  return { page, id, planetId, galaxyId, sun };
}

/**
 * An unowned planet parked a couple of grid units from `sun`, to be shot at.
 *
 * Parked rather than found: a neutral planet that happens to be nearby is at whatever
 * distance the generator left it, and the flight time of every send in the test follows from
 * that distance.
 */
async function neutralNear(sun: ParkedSun, galaxyId: number, probes: number): Promise<number> {
  const rows = await querySql(
    `SELECT planet_id FROM planet WHERE galaxy_id = ${galaxyId} AND owner_key = x'${UNOWNED_KEY}'`
  );
  expect(rows.length, "no neutral planet in the galaxy").toBeGreaterThan(0);
  const planetId = Number(col(rows[0], "planet_id", 0));
  await execSql(
    `UPDATE planet SET position_x = ${sun.x + 4}, position_y = ${sun.y}, ` +
      `probe_count = ${probes}, level = 1 WHERE planet_id = ${planetId}`
  );
  return planetId;
}

test.describe.serial("The five tech upgrades", () => {
  test.beforeAll(async () => {
    await resetModuleState();
  });

  test("Velocity shortens the flight of a swarm launched near a friendly sun", async ({
    browser,
  }) => {
    const me = await seat(browser, { probes: 500 });
    const target = await neutralNear(me.sun, me.galaxyId, 10_000);

    // Same source, same target, so the two flights differ in nothing but the tech.
    const before = await launchAndRead(me.page, me.id, me.planetId, target, 10);

    await setTechLevel(me.page, me.id, TECH.velocity, MAX_UPGRADE_LEVEL);
    await execSql(`UPDATE planet SET probe_count = 500 WHERE planet_id = ${me.planetId}`);
    await pastMergeWindow(me.page);
    const after = await launchAndRead(me.page, me.id, me.planetId, target, 10);

    const expected = 1 + TECH_VELOCITY_PER_LEVEL * MAX_UPGRADE_LEVEL;
    const ratio = flightMs(before) / flightMs(after);
    expect(flightMs(before), "the control flight took no time at all").toBeGreaterThan(0);
    // Loose by a percent: the server divides the base travel time and truncates to whole ms.
    expect(ratio, `Velocity ${MAX_UPGRADE_LEVEL} should fly ${expected}x faster`).toBeGreaterThan(
      expected - 0.01
    );
    expect(ratio).toBeLessThan(expected + 0.01);
  });

  test("Construction shortens the production interval a boosted planet is scheduled on", async ({
    browser,
  }) => {
    // Level 1 and no probes, so the automation has the full upgrade cost to produce and the
    // scheduled moment is a clean multiple of the interval.
    const me = await seat(browser, { probes: 0, level: 1 });

    // Upgrade automation makes the server write down exactly when it expects the planet to
    // reach `upgrade_cost(level)` probes. That timestamp is the production interval, read
    // back at full precision, without waiting a single tick for it.
    expect(await callAsPlayer(me.page, "set_upgrade_automation", [me.planetId])).toBe("");

    const scheduledDelay = async () => {
      const rows = await querySqlAsOwner(
        `SELECT scheduled_id, scheduled_at FROM planet_automation_schedule ` +
          `WHERE planet_id = ${me.planetId}`
      );
      expect(rows.length, "automation scheduled nothing").toBe(1);
      const { tickMs } = await planetState(me.planetId);
      return scheduleAtMs(col(rows[0], "scheduled_at", 1)) - tickMs;
    };

    const ticks = upgradeCost(1) / productionPerTick(1);
    expect(await scheduledDelay(), "unboosted planet is not on the base interval").toBe(
      ticks * PRODUCTION_INTERVAL_MS
    );


    await setTechLevel(me.page, me.id, TECH.construction, MAX_UPGRADE_LEVEL);
    expect(await scheduledDelay(), "Construction did not shorten the interval").toBe(
      ticks * constructionInterval(MAX_UPGRADE_LEVEL)
    );
  });

  test("Defense makes a boosted garrison count for double", async ({ browser }) => {
    // Two real flights plus two browser contexts. A flight is fifteen seconds a grid unit at
    // rim speed, so this cannot fit the default budget however close the planets are parked.
    test.setTimeout(150_000);
    const GARRISON = 1000;
    const defender = await seat(browser, { probes: GARRISON, level: 1 });
    const attacker = await seat(browser, { probes: 10_000, level: 1 });

    // The attacker is parked beside the DEFENDER's sun, which grants them nothing: the gate
    // asks for a sun its own owner or an ally holds. Only the flight time comes from this,
    // and one grid unit from the defender is the shortest honest flight available.
    await parkPlanetAtSun(attacker.planetId, defender.sun, 3);
    await execSql(`UPDATE planet SET probe_count = 10000 WHERE planet_id = ${attacker.planetId}`);

    await setTechLevel(defender.page, defender.id, TECH.defense, MAX_UPGRADE_LEVEL);
    const multiplier = 1 + TECH_DEFENCE_PER_LEVEL * MAX_UPGRADE_LEVEL;

    // Comfortably over the raw garrison and comfortably under the boosted one, so the few
    // probes the defender produces mid-flight cannot decide it either way.
    const held = await launchAndRead(
      attacker.page,
      attacker.id,
      attacker.planetId,
      defender.planetId,
      GARRISON + 200
    );
    await waitForArrival(held);
    expect(
      hex((await planetState(defender.planetId)).ownerKey),
      "a send that beats the raw garrison took a Defense-boosted planet"
    ).toBe(defender.id);

    // Now clear the boosted bar. Reset the garrison first: the hold above spent most of it.
    await execSql(
      `UPDATE planet SET probe_count = ${GARRISON} WHERE planet_id = ${defender.planetId}`
    );
    await execSql(`UPDATE planet SET probe_count = 10000 WHERE planet_id = ${attacker.planetId}`);
    const taken = await launchAndRead(
      attacker.page,
      attacker.id,
      attacker.planetId,
      defender.planetId,
      GARRISON * multiplier + 100
    );
    await waitForArrival(taken);
    expect(
      hex((await planetState(defender.planetId)).ownerKey),
      "a send that beats the boosted garrison did not take the planet"
    ).toBe(attacker.id);
  });

  test("Toughness gives a boosted planet back part of what a hold cost it", async ({ browser }) => {
    test.setTimeout(120_000);
    const GARRISON = 1000;
    const INCOMING = 400;
    const defender = await seat(browser, { probes: GARRISON, level: 1 });
    const attacker = await seat(browser, { probes: 10_000, level: 1 });

    await parkPlanetAtSun(attacker.planetId, defender.sun, 3);
    await execSql(`UPDATE planet SET probe_count = 10000 WHERE planet_id = ${attacker.planetId}`);

    // Toughness alone, so the surviving garrison is the plain subtraction plus the refund and
    // nothing else. With Defense in play the hold would go through the effective-garrison
    // round trip too, and a mismatch could come from either tech.
    await setTechLevel(defender.page, defender.id, TECH.toughness, MAX_UPGRADE_LEVEL);

    const swarm = await launchAndRead(
      attacker.page,
      attacker.id,
      attacker.planetId,
      defender.planetId,
      INCOMING
    );
    await waitForArrival(swarm);

    const after = await planetState(defender.planetId);
    expect(hex(after.ownerKey), "the defender did not hold").toBe(defender.id);

    // The tree unlocks Toughness behind Defense, so a hold can no longer be observed with
    // Toughness alone: the garrison goes through the effective-garrison round trip as well as
    // the refund. Worked through here at the levels actually held, which is the one place
    // this file models the server's arithmetic rather than just its wiring — the alternative
    // is an inequality that Defense alone would satisfy, proving nothing about Toughness.
    const levels = await techLevels(defender.id);
    const defMult = 1 + TECH_DEFENCE_PER_LEVEL * levels.defense;
    const realSurviving = Math.min(
      Math.round((Math.round(GARRISON * defMult) - INCOMING) / defMult),
      GARRISON
    );
    const recovered = Math.round(
      (GARRISON - realSurviving) * TECH_TOUGHNESS_PER_LEVEL * levels.toughness
    );
    const expected = realSurviving + recovered;
    expect(recovered, "Toughness refunded nothing, so the test proves nothing").toBeGreaterThan(0);
    // A window rather than an equality: the planet goes on producing while the swarm flies,
    // and a level-1 planet makes one probe a minute.
    expect(after.probes, `expected about ${expected} probes after the hold`).toBeGreaterThanOrEqual(
      expected
    );
    expect(after.probes).toBeLessThan(expected + 10);
  });

  test("Conversion makes a super-probe cheaper for a swarm launched near a friendly sun", async ({
    browser,
  }) => {
    const me = await seat(browser, { probes: 10_000, level: 1 });

    // Another sun in the same galaxy to shoot at, so no border toll enters the price.
    const targets = await querySql(
      `SELECT sun_id FROM sun2 WHERE galaxy_id = ${me.galaxyId} AND sun_id != ${me.sun.sunId}`
    );
    expect(targets.length, "the galaxy has only one sun").toBeGreaterThan(0);
    const targetSun = Number(col(targets[0], "sun_id", 0));

    const discounted = superProbeCostAtConversion(MAX_UPGRADE_LEVEL);
    expect(discounted, "the discount should be worth testing").toBeLessThan(SUPERPROBE_COST);

    // Below the undiscounted floor, so the send is refused outright and nothing launches.
    const refused = await callAsPlayer(me.page, "launch_swarm_at_sun", [
      me.planetId,
      targetSun,
      discounted,
    ]);
    expect(refused, "a sub-floor send was accepted at Conversion 0").not.toBe("");

    await setTechLevel(me.page, me.id, TECH.conversion, MAX_UPGRADE_LEVEL);

    // The same payload now buys exactly one super-probe, so the floor lets it through.
    expect(
      await callAsPlayer(me.page, "launch_swarm_at_sun", [me.planetId, targetSun, discounted]),
      "the discounted send was refused at Conversion 100"
    ).toBe("");
    const rows = await querySql(
      `SELECT probe_count FROM swarm WHERE owner_id = x'${me.id}' AND target_sun_id = ${targetSun}`
    );
    expect(rows.length, "the accepted send produced no swarm").toBe(1);
    expect(Number(col(rows[0], "probe_count", 0)), "the payload was trimmed away").toBe(discounted);
  });
});
