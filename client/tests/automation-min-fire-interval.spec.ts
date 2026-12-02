/**
 * A relay (planet attack automation, or sun attack automation) cannot fire again sooner
 * than `AUTOMATION_MIN_FIRE_INTERVAL_MS` after its own last firing, regardless of
 * threshold. Bounds a burst of arrivals from chain-firing an automation faster than its
 * own production rate (planet) or reachability (sun) alone would allow.
 *
 * Unit-tested at the pure-math level (`production_reaches`, the cooldown composition) in
 * `server/spacetimedb/src/tests.rs`. What only an end-to-end run can show is that the real
 * reducers actually gate on it and actually stamp `last_fired_at` on a real fire — a planet
 * whose garrison is refilled and rescheduled within the cooldown must not fire twice, and
 * neither must a sun whose garrison is topped up the same way.
 */
import type { Page } from "@playwright/test";
import { test, expect } from "./helpers/base-test";
import { callAsPlayer, enterGame, execSql, querySql } from "./helpers/test-utils";
import { col, identityOf, querySqlAsOwner, scheduleAtMs, timestampMs, UNOWNED_KEY } from "./helpers/db";
import { grantSunIn, planetsOf } from "./helpers/tech";
import { AUTOMATION_MIN_FIRE_INTERVAL_MS, upgradeCost } from "../src/constants";

// Level 5, not 1: the reschedule trigger below (bouncing upgrade automation) buys any
// upgrade it can afford, and at level 1 the flat floor (100) and upgrade_cost(1) (100)
// coincide, so a probe count that clears the attack threshold ALSO buys the upgrade first
// and drains the planet before the attack branch ever sees it. At level 5 the level floor
// (500) sits comfortably under upgrade_cost(5) (2,500), so seeding between the two clears
// the attack threshold without affording a level.
const LEVEL = 5;
const THRESHOLD = 100 * LEVEL;

test("a planet relay refilled and rescheduled within the cooldown does not fire twice", async ({
  page,
}) => {
  await enterGame(page, { freshIdentity: true });
  const hex = await identityOf(page);

  const mine = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${hex}'`);
  expect(mine.length, "the player owns no planet").toBeGreaterThan(0);
  const homeId = Number(col(mine[0], "planet_id", 0));

  const free = await querySql(
    `SELECT planet_id FROM planet WHERE owner_key = x'${UNOWNED_KEY}' LIMIT 1`,
  );
  expect(free.length, "the galaxy has no neutral planet").toBeGreaterThan(0);
  const targetId = Number(col(free[0], "planet_id", 0));

  expect(await execSql(`UPDATE planet SET level = ${LEVEL} WHERE planet_id = ${homeId}`)).toBe(true);
  expect(await callAsPlayer(page, "set_attack_automation", [homeId, targetId, THRESHOLD])).toBe("");
  expect(THRESHOLD, "test setup: must clear the attack threshold without affording an upgrade")
    .toBeLessThan(upgradeCost(LEVEL));

  // First firing: a freshly-set automation's `last_fired_at` is the epoch, so this one is
  // never blocked — matches every existing relay-fires-immediately e2e elsewhere.
  expect(await execSql(`UPDATE planet SET probe_count = ${THRESHOLD} WHERE planet_id = ${homeId}`)).toBe(true);
  // Trigger a reschedule without touching the attack automation or leaving a residual
  // upgrade one: both upgrade-automation setters reschedule unconditionally, and clearing
  // immediately after leaves the row exactly as this test found it.
  expect(await callAsPlayer(page, "set_upgrade_automation", [homeId])).toBe("");
  expect(await callAsPlayer(page, "clear_upgrade_automation", [homeId])).toBe("");

  expect(
    await querySql(`SELECT swarm_id FROM swarm WHERE target_planet_id = ${targetId}`),
    "the first firing never happened",
  ).toHaveLength(1);
  const drainedProbes = await querySql(`SELECT probe_count FROM planet WHERE planet_id = ${homeId}`);
  expect(Number(col(drainedProbes[0], "probe_count", 0)), "the first firing did not drain the planet").toBe(0);
  const autoRow = await querySqlAsOwner(
    `SELECT last_fired_at FROM attack_automation WHERE source_planet_id = ${homeId}`,
  );
  expect(autoRow.length, "the automation row is gone").toBe(1);
  const firstFiredAtMs = timestampMs(col(autoRow[0], "last_fired_at", 0));
  expect(firstFiredAtMs, "last_fired_at was not stamped").toBeGreaterThan(0);

  // Refill well above the stored threshold, so a scheduler reading only the threshold
  // would fire again immediately — the cooldown is the only thing that can hold this back.
  const refilled = THRESHOLD + 400;
  expect(await execSql(`UPDATE planet SET probe_count = ${refilled} WHERE planet_id = ${homeId}`)).toBe(true);
  expect(await callAsPlayer(page, "set_upgrade_automation", [homeId])).toBe("");
  expect(await callAsPlayer(page, "clear_upgrade_automation", [homeId])).toBe("");

  expect(
    await querySql(`SELECT swarm_id FROM swarm WHERE target_planet_id = ${targetId}`),
    "a second firing happened inside the cooldown",
  ).toHaveLength(1);
  const stillProbes = await querySql(`SELECT probe_count FROM planet WHERE planet_id = ${homeId}`);
  expect(Number(col(stillProbes[0], "probe_count", 0)), "the blocked firing drained the planet anyway").toBe(refilled);

  // The scheduler still guarantees forward progress: it schedules the NEXT attempt for
  // exactly when the cooldown clears, not never and not at the (already-cleared) threshold.
  const rows = await querySqlAsOwner(
    `SELECT scheduled_at FROM planet_automation_schedule WHERE planet_id = ${homeId}`,
  );
  expect(rows.length, "the blocked firing scheduled nothing to retry it").toBe(1);
  expect(scheduleAtMs(col(rows[0], "scheduled_at", 0))).toBe(firstFiredAtMs + AUTOMATION_MIN_FIRE_INTERVAL_MS);

  await callAsPlayer(page, "clear_attack_automation", [homeId]);
});

/**
 * Make the server reschedule a sun relay, the way a refill would in play.
 *
 * Re-saving an identical relay is a no-op (it neither writes the row nor reschedules), so
 * the threshold is stepped one above and back. The step up cannot fire anything the step
 * back would not: it only raises the bar.
 */
async function rescheduleSunRelay(page: Page, sourceSunId: number, targetSunId: number, threshold: number) {
  for (const t of [threshold + 1, threshold]) {
    expect(await callAsPlayer(page, "set_sun_attack_automation", [sourceSunId, targetSunId, t])).toBe("");
  }
}

test("a sun relay refilled and rescheduled within the cooldown does not fire twice", async ({ page }) => {
  await enterGame(page, { freshIdentity: true });
  const me = await identityOf(page);
  const [homePlanetId] = await planetsOf(me);
  const galaxyId = Number(
    col((await querySql(`SELECT galaxy_id FROM planet WHERE planet_id = ${homePlanetId}`))[0], "galaxy_id", 0),
  );

  // Empty, not the default 5 `grantSunIn` garrisons a sun with: the setter's own reschedule
  // must not see the threshold already cleared, or the "first firing" below is not the one
  // this test means to trigger.
  const source = await grantSunIn(me, galaxyId, 0);
  const target = await grantSunIn(me, galaxyId);
  const threshold = 5;

  expect(await callAsPlayer(page, "set_sun_attack_automation", [source.sunId, target.sunId, threshold])).toBe("");

  // First firing: a freshly-set automation's `last_fired_at` is the epoch, so this one is
  // never blocked. The sun-side setter is an upsert on an existing row (unlike the planet
  // setters' delete-then-insert), so the reschedule keeps `last_fired_at` instead of
  // resetting it back to "never fired".
  expect(await execSql(`UPDATE sun2 SET probe_count = ${threshold} WHERE sun_id = ${source.sunId}`)).toBe(true);
  await rescheduleSunRelay(page, source.sunId, target.sunId, threshold);

  expect(
    await querySql(`SELECT swarm_id FROM sun_swarm2 WHERE target_sun_id = ${target.sunId}`),
    "the first firing never happened",
  ).toHaveLength(1);
  const afterFirst = await querySql(`SELECT probe_count FROM sun2 WHERE sun_id = ${source.sunId}`);
  expect(Number(col(afterFirst[0], "probe_count", 0)), "the first firing did not drain the sun").toBe(0);

  // Refill well above threshold and re-set the same automation again: a scheduler reading
  // only the threshold would fire immediately, so only the cooldown can hold this back.
  const refilled = threshold * 10;
  expect(await execSql(`UPDATE sun2 SET probe_count = ${refilled} WHERE sun_id = ${source.sunId}`)).toBe(true);
  await rescheduleSunRelay(page, source.sunId, target.sunId, threshold);

  expect(
    await querySql(`SELECT swarm_id FROM sun_swarm2 WHERE target_sun_id = ${target.sunId}`),
    "a second firing happened inside the cooldown",
  ).toHaveLength(1);
  const stillProbes = await querySql(`SELECT probe_count FROM sun2 WHERE sun_id = ${source.sunId}`);
  expect(Number(col(stillProbes[0], "probe_count", 0)), "the blocked firing drained the sun anyway").toBe(refilled);

  await callAsPlayer(page, "clear_sun_attack_automation", [source.sunId]);
});

test("a sun relay blocked by the cooldown schedules its own retry", async ({ page }) => {
  // The planet test above ends by asserting that a blocked firing still schedules the next
  // attempt. A sun had no equivalent, and could not have one: it produces nothing, so its
  // garrison moves only when a swarm lands and there is no production timer to ride on. A
  // relay left above its threshold inside its cooldown therefore sat on a full garrison
  // until the next arrival happened along, which for a sun nobody is shipping to is never.
  // This pins the wake-up that closes that: armed at the exact instant the cooldown lifts,
  // and armed only when the cooldown is the sole thing holding the firing back.
  await enterGame(page, { freshIdentity: true });
  const me = await identityOf(page);
  const [homePlanetId] = await planetsOf(me);
  const galaxyId = Number(
    col((await querySql(`SELECT galaxy_id FROM planet WHERE planet_id = ${homePlanetId}`))[0], "galaxy_id", 0),
  );

  const source = await grantSunIn(me, galaxyId, 0);
  const target = await grantSunIn(me, galaxyId);
  const threshold = 5;
  const wakeUps = () => querySqlAsOwner(
    `SELECT scheduled_at FROM sun_automation_schedule WHERE source_sun_id = ${source.sunId}`,
  );

  expect(await callAsPlayer(page, "set_sun_attack_automation", [source.sunId, target.sunId, threshold])).toBe("");
  expect(await wakeUps(), "an empty sun armed a retry with nothing to fire").toHaveLength(0);

  // First firing: `last_fired_at` is the epoch on a fresh row, so nothing blocks it.
  expect(await execSql(`UPDATE sun2 SET probe_count = ${threshold} WHERE sun_id = ${source.sunId}`)).toBe(true);
  await rescheduleSunRelay(page, source.sunId, target.sunId, threshold);
  expect(
    await querySql(`SELECT swarm_id FROM sun_swarm2 WHERE target_sun_id = ${target.sunId}`),
    "the first firing never happened",
  ).toHaveLength(1);
  // A relay that actually fired spent its garrison, so there is nothing left to retry.
  expect(await wakeUps(), "a firing that succeeded armed a retry anyway").toHaveLength(0);

  const autoRow = await querySqlAsOwner(
    `SELECT last_fired_at FROM sun_attack_automation WHERE source_sun_id = ${source.sunId}`,
  );
  expect(autoRow.length, "the relay row is gone").toBe(1);
  const firedAtMs = timestampMs(col(autoRow[0], "last_fired_at", 0));
  expect(firedAtMs, "last_fired_at was not stamped").toBeGreaterThan(0);

  // Refill above threshold inside the cooldown: the firing is blocked, and the wake-up is
  // now the only thing that will ever retry it.
  expect(await execSql(`UPDATE sun2 SET probe_count = ${threshold * 10} WHERE sun_id = ${source.sunId}`)).toBe(true);
  await rescheduleSunRelay(page, source.sunId, target.sunId, threshold);
  expect(
    await querySql(`SELECT swarm_id FROM sun_swarm2 WHERE target_sun_id = ${target.sunId}`),
    "a second firing happened inside the cooldown",
  ).toHaveLength(1);

  const armed = await wakeUps();
  expect(armed.length, "the blocked firing scheduled nothing to retry it").toBe(1);
  expect(
    scheduleAtMs(col(armed[0], "scheduled_at", 0)),
    "the retry does not land exactly when the cooldown lifts",
  ).toBe(firedAtMs + AUTOMATION_MIN_FIRE_INTERVAL_MS);

  // Clearing the relay takes its pending retry with it, rather than leaving a job behind
  // for an automation the player has switched off.
  await callAsPlayer(page, "clear_sun_attack_automation", [source.sunId]);
  expect(await wakeUps(), "clearing the relay left its retry armed").toHaveLength(0);
});
