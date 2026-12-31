/**
 * Salvage: Toughness on the attacking side.
 *
 * The arithmetic is pinned by `planet_combat_salvage_*` in server/spacetimedb/src/tests.rs,
 * including the property that matters most — it never changes who wins. What only shows up
 * end to end is that a real capture, through the friendly-sun gate, refunds part of what it
 * cost.
 *
 * The first test does restate the combat formula, which this suite otherwise avoids. It has
 * to: the tech tree unlocks Salvage behind Assault, so there is no world in which Salvage
 * can be observed on its own, and an assertion loose enough to tolerate that would be
 * satisfied by Assault alone.
 *
 * `z-` prefixed and resetting: it grants suns and moves bodies.
 */
import { test, expect } from "./helpers/base-test";
import { enterGame, querySql, resetModuleState } from "./helpers/test-utils";
import { col, execSql, hex, identityOf, UNOWNED_KEY } from "./helpers/db";
import {
  TECH,
  grantSunIn,
  launchAndRead,
  moveSunTo,
  parkPlanetAtSun,
  planetState,
  planetsOf,
  setTechLevel,
  techLevels,
  waitForArrival,
  type ParkedSun,
} from "./helpers/tech";
import {
  MAX_UPGRADE_LEVEL,
  TECH_ASSAULT_PER_LEVEL,
  TECH_SALVAGE_PER_LEVEL,
} from "../src/constants";

interface Seat {
  page: import("@playwright/test").Page;
  id: string;
  planetId: number;
  galaxyId: number;
  sun: ParkedSun;
}

async function seat(browser: import("@playwright/test").Browser): Promise<Seat> {
  const page = await (await browser.newContext()).newPage();
  await enterGame(page, { freshIdentity: true });
  const id = await identityOf(page);
  const owned = await planetsOf(id);
  expect(owned.length, "a new player starts with a home planet").toBeGreaterThan(0);
  const planetId = owned[0];
  const { galaxyId } = await planetState(planetId);
  const sun = await grantSunIn(id, galaxyId);
  await parkPlanetAtSun(planetId, sun);
  return { page, id, planetId, galaxyId, sun };
}

/**
 * An unowned planet parked beside `sun`, to be shot at. Parked rather than found where it
 * already sits: a neutral planet's own distance from the sun would set the flight time this
 * test's timeout budgets around.
 */
async function neutralNear(sun: ParkedSun, galaxyId: number, probes: number): Promise<number> {
  const rows = await querySql(
    `SELECT planet_id FROM planet WHERE galaxy_id = ${galaxyId} AND owner_key = x'${UNOWNED_KEY}'`
  );
  expect(rows.length, "no neutral planet in the galaxy").toBeGreaterThan(0);
  const planetId = Number(col(rows[0], "planet_id", 0));
  await execSql(
    `UPDATE planet SET position_x = ${sun.x + 3}, position_y = ${sun.y}, ` +
      `probe_count = ${probes}, level = 1 WHERE planet_id = ${planetId}`
  );
  return planetId;
}

test.describe.serial("Salvage", () => {
  test.beforeAll(async () => {
    await resetModuleState();
  });

  test("returns part of what a capture cost, to the planet it took", async ({ browser }) => {
    test.setTimeout(120_000);
    const GARRISON = 1000;
    const SEND = 3000;

    const attacker = await seat(browser);
    const defender = await seat(browser);

    await setTechLevel(attacker.page, attacker.id, TECH.salvage, MAX_UPGRADE_LEVEL);

    // Attacker's own sun brought alongside the defender's, so the launch point is inside a
    // gate the ATTACKER holds and the flight is still short.
    const nearby = await moveSunTo(attacker.sun, defender.sun.x + 3, defender.sun.y);
    await parkPlanetAtSun(attacker.planetId, nearby, 1);
    await execSql(
      `UPDATE planet SET probe_count = ${SEND}, level = 1 WHERE planet_id = ${attacker.planetId}`
    );
    await execSql(
      `UPDATE planet SET probe_count = ${GARRISON}, level = 1 WHERE planet_id = ${defender.planetId}`
    );

    const swarm = await launchAndRead(
      attacker.page,
      attacker.id,
      attacker.planetId,
      defender.planetId,
      SEND
    );
    await waitForArrival(swarm);

    const after = await planetState(defender.planetId);
    expect(hex(after.ownerKey), "the capture did not go through").toBe(attacker.id);

    // The tree unlocks Salvage behind Assault, so a capture can no longer be observed with
    // Salvage alone: the attacker's probes are scaled and divided back out before the refund
    // is worked out. Modelled here at the levels actually held, which is the one place this
    // file restates the server's arithmetic — an inequality would be satisfied by Assault on
    // its own and would prove nothing about Salvage.
    const levels = await techLevels(attacker.id);
    const attMult = 1 + TECH_ASSAULT_PER_LEVEL * levels.assault;
    const realSurviving = Math.min(
      Math.round((Math.round(SEND * attMult) - GARRISON) / attMult),
      SEND
    );
    const recovered = Math.round(
      (SEND - realSurviving) * TECH_SALVAGE_PER_LEVEL * levels.salvage
    );
    const expected = realSurviving + recovered;
    expect(recovered, "Salvage refunded nothing, so the test proves nothing").toBeGreaterThan(0);
    // A window rather than an equality: the defender goes on producing while the swarm
    // flies, so the garrison actually broken is a probe or two above the seeded one.
    expect(after.probes, `expected about ${expected} probes`).toBeLessThanOrEqual(expected);
    expect(after.probes).toBeGreaterThan(expected - 10);
  });

  test("returns part of what a capture cost, taking a neutral planet", async ({ browser }) => {
    // The same regression the Assault suite covers: the wiki says Salvage "fires on every
    // capture rather than only when you are attacked", but `resolve_planet_combat` used to
    // skip every combat tech, on both sides, whenever the target had no owner at all.
    test.setTimeout(120_000);
    const GARRISON = 1000;
    const SEND = 3000;

    const attacker = await seat(browser);
    const target = await neutralNear(attacker.sun, attacker.galaxyId, GARRISON);

    await setTechLevel(attacker.page, attacker.id, TECH.salvage, MAX_UPGRADE_LEVEL);
    await execSql(
      `UPDATE planet SET probe_count = ${SEND}, level = 1 WHERE planet_id = ${attacker.planetId}`
    );

    const swarm = await launchAndRead(attacker.page, attacker.id, attacker.planetId, target, SEND);
    await waitForArrival(swarm);

    const after = await planetState(target);
    expect(hex(after.ownerKey), "the capture did not go through").toBe(attacker.id);

    // Same restatement as the owned-target test above, for the same reason: Salvage cannot
    // be observed alone once the tree gates it behind Assault.
    const levels = await techLevels(attacker.id);
    const attMult = 1 + TECH_ASSAULT_PER_LEVEL * levels.assault;
    const realSurviving = Math.min(
      Math.round((Math.round(SEND * attMult) - GARRISON) / attMult),
      SEND
    );
    const recovered = Math.round(
      (SEND - realSurviving) * TECH_SALVAGE_PER_LEVEL * levels.salvage
    );
    const expected = realSurviving + recovered;
    expect(recovered, "Salvage refunded nothing, so the test proves nothing").toBeGreaterThan(0);
    // Unlike an owned defender, a neutral produces nothing while the swarm is in the air. The
    // one probe of slack is the captor's: a planet keeps its part-elapsed production minute
    // through a capture, so its first probe can come in before the read above.
    expect(after.probes, `expected ${expected} probes`).toBeGreaterThanOrEqual(expected);
    expect(after.probes, `expected ${expected} probes`).toBeLessThanOrEqual(expected + 1);
  });

  test("pays a swarm launched away from any friendly sun too", async ({ browser }) => {
    test.setTimeout(120_000);
    const GARRISON = 1000;
    const SEND = 3000;

    const attacker = await seat(browser);
    const defender = await seat(browser);

    await setTechLevel(attacker.page, attacker.id, TECH.salvage, MAX_UPGRADE_LEVEL);

    // Parked beside the DEFENDER's sun: in a radius the attacker does not own. Probe techs
    // act everywhere, so the refund is paid all the same.
    await parkPlanetAtSun(attacker.planetId, defender.sun, 3);
    await execSql(
      `UPDATE planet SET probe_count = ${SEND}, level = 1 WHERE planet_id = ${attacker.planetId}`
    );
    await execSql(
      `UPDATE planet SET probe_count = ${GARRISON}, level = 1 WHERE planet_id = ${defender.planetId}`
    );

    const swarm = await launchAndRead(
      attacker.page,
      attacker.id,
      attacker.planetId,
      defender.planetId,
      SEND
    );
    await waitForArrival(swarm);

    const after = await planetState(defender.planetId);
    expect(hex(after.ownerKey), "the capture did not go through").toBe(attacker.id);
    const levels = await techLevels(attacker.id);
    const attMult = 1 + TECH_ASSAULT_PER_LEVEL * levels.assault;
    const realSurviving = Math.min(Math.round((Math.round(SEND * attMult) - GARRISON) / attMult), SEND);
    const expected = realSurviving + Math.round((SEND - realSurviving) * TECH_SALVAGE_PER_LEVEL * levels.salvage);
    expect(after.probes, "Salvage withheld its refund away from the attacker's own sun").toBeLessThanOrEqual(expected);
    expect(after.probes).toBeGreaterThan(expected - 10);
  });
});
