/**
 * Assault: the attacker's mirror of Defense.
 *
 * The maths is pinned by `planet_combat_assault_*` in server/spacetimedb/src/tests.rs and by
 * combat.test.ts on the client. What only shows up end to end is that the level is resolved
 * from where the swarm LAUNCHED rather than where it lands — a distinction no pure test can
 * make, because the gate needs a real sun, a real launch point and a real arrival.
 *
 * `z-` prefixed and resetting: it grants suns and moves bodies.
 */
import { test, expect } from "./helpers/base-test";
import { enterGame, querySql, resetModuleState } from "./helpers/test-utils";
import { col, execSql, hex, identityOf, UNOWNED_KEY } from "./helpers/db";
import {
  TECH,
  grantSunIn,
  moveSunTo,
  launchAndRead,
  parkPlanetAtSun,
  planetState,
  planetsOf,
  setTechLevel,
  waitForArrival,
  type ParkedSun,
} from "./helpers/tech";
import { MAX_UPGRADE_LEVEL, TECH_ASSAULT_PER_LEVEL } from "../src/constants";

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

test.describe.serial("Assault", () => {
  test.beforeAll(async () => {
    await resetModuleState();
  });

  test("lets a send that would otherwise bounce take the planet", async ({ browser }) => {
    // Two real flights, so the default budget cannot hold it.
    test.setTimeout(150_000);
    const GARRISON = 1000;
    // Comfortably under the garrison and comfortably over what Assault 100 needs, so the
    // probes the defender makes mid-flight cannot decide it either way.
    const SEND = 900;

    const attacker = await seat(browser);
    const defender = await seat(browser);

    // The defender is parked at its OWN sun, so it holds no Defense level but does sit in a
    // gate — this test is about the attacker's half only.
    await execSql(
      `UPDATE planet SET probe_count = ${GARRISON}, level = 1 WHERE planet_id = ${defender.planetId}`
    );
    await execSql(
      `UPDATE planet SET probe_count = 10000, level = 1 WHERE planet_id = ${attacker.planetId}`
    );

    // Attacker still at their own sun, one grid unit from the defender's planet. Both being
    // in gates is the realistic case, and it is the attacker's own sun that grants Assault.
    await parkPlanetAtSun(attacker.planetId, defender.sun, 3);

    // Without Assault the send bounces.
    const bounced = await launchAndRead(
      attacker.page,
      attacker.id,
      attacker.planetId,
      defender.planetId,
      SEND
    );
    await waitForArrival(bounced);
    expect(
      hex((await planetState(defender.planetId)).ownerKey),
      "a send well under the garrison took the planet"
    ).toBe(defender.id);

    // The attacker's planet is out of its own sun's radius now, so put the level on and the
    // planet back beside a sun the ATTACKER holds before the second send. The sun comes to
    // the planet rather than the other way round: granted suns are galaxies apart, and a
    // flight between two of them would outlast any budget this test could be given.
    await setTechLevel(attacker.page, attacker.id, TECH.assault, MAX_UPGRADE_LEVEL);
    const nearby = await moveSunTo(attacker.sun, defender.sun.x + 3, defender.sun.y);
    await parkPlanetAtSun(attacker.planetId, nearby, 1);
    await execSql(
      `UPDATE planet SET probe_count = 10000 WHERE planet_id = ${attacker.planetId}`
    );
    await execSql(
      `UPDATE planet SET probe_count = ${GARRISON} WHERE planet_id = ${defender.planetId}`
    );

    const multiplier = 1 + TECH_ASSAULT_PER_LEVEL * MAX_UPGRADE_LEVEL;
    expect(SEND * multiplier, "the send has to clear the garrison once weighted").toBeGreaterThan(
      GARRISON
    );

    const taken = await launchAndRead(
      attacker.page,
      attacker.id,
      attacker.planetId,
      defender.planetId,
      SEND
    );
    await waitForArrival(taken);

    const after = await planetState(defender.planetId);
    expect(hex(after.ownerKey), "Assault did not carry the same send through").toBe(attacker.id);
    // The survivors divide back out by the attacker's own multiplier, so a captured planet
    // never holds more probes than were actually sent.
    expect(after.probes, "Assault landed more probes than were sent").toBeLessThanOrEqual(SEND);
  });

  test("applies to a swarm taking a neutral planet, not only one another player holds", async ({
    browser,
  }) => {
    // `resolve_planet_combat` used to fall through to the plain, unscaled comparison whenever
    // the target had no owner at all, so a neutral capture never saw the attacker's own
    // Assault — even though the wiki promises it unconditionally ("probes count for more when
    // the swarm launched from near a friendly sun"). This is the regression test for that.
    test.setTimeout(120_000);
    const GARRISON = 1000;
    const SEND = 900;

    const attacker = await seat(browser);
    const target = await neutralNear(attacker.sun, attacker.galaxyId, GARRISON);
    await execSql(
      `UPDATE planet SET probe_count = 10000, level = 1 WHERE planet_id = ${attacker.planetId}`
    );

    // Without Assault the send bounces off a neutral exactly as it would off an owned garrison.
    const bounced = await launchAndRead(attacker.page, attacker.id, attacker.planetId, target, SEND);
    await waitForArrival(bounced);
    expect(
      hex((await planetState(target)).ownerKey),
      "a send under the garrison took the neutral planet"
    ).not.toBe(attacker.id);

    await setTechLevel(attacker.page, attacker.id, TECH.assault, MAX_UPGRADE_LEVEL);
    await execSql(`UPDATE planet SET probe_count = 10000 WHERE planet_id = ${attacker.planetId}`);
    // The failed send left the neutral short of its seeded garrison; put it back before the
    // real attempt, same as the owned-target test does for the defender.
    await execSql(`UPDATE planet SET probe_count = ${GARRISON} WHERE planet_id = ${target}`);

    const multiplier = 1 + TECH_ASSAULT_PER_LEVEL * MAX_UPGRADE_LEVEL;
    expect(SEND * multiplier, "the send has to clear the garrison once weighted").toBeGreaterThan(
      GARRISON
    );

    const taken = await launchAndRead(attacker.page, attacker.id, attacker.planetId, target, SEND);
    await waitForArrival(taken);

    const after = await planetState(target);
    expect(
      hex(after.ownerKey),
      "Assault did not carry the same send through against a neutral planet"
    ).toBe(attacker.id);
    expect(after.probes, "Assault landed more probes than were sent").toBeLessThanOrEqual(SEND);
  });

  test("applies to a swarm launched away from any friendly sun too", async ({ browser }) => {
    test.setTimeout(120_000);
    const GARRISON = 1000;
    // Short of the garrison on its own, past it at Assault 100.
    const SEND = 900;

    const attacker = await seat(browser);
    const defender = await seat(browser);

    await setTechLevel(attacker.page, attacker.id, TECH.assault, MAX_UPGRADE_LEVEL);

    // The attacker is parked beside the DEFENDER's sun, in a radius it does not own. Probe
    // techs act everywhere, so the bonus applies all the same.
    await parkPlanetAtSun(attacker.planetId, defender.sun, 3);
    await execSql(
      `UPDATE planet SET probe_count = 10000, level = 1 WHERE planet_id = ${attacker.planetId}`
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

    expect(SEND, "the send would take the planet without Assault").toBeLessThan(GARRISON);
    expect(
      hex((await planetState(defender.planetId)).ownerKey),
      "Assault was withheld from a swarm launched outside the attacker's own sun"
    ).toBe(attacker.id);
  });
});
