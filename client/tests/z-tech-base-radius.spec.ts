/**
 * Probe techs act everywhere, and a base's radius is where its field effects reach: a
 * Habitat speeds the owner's planets inside it and nothing outside.
 *
 * The maths (`field_totals_at`, stacking, the combined cap) is pinned by pure-function tests
 * in server/spacetimedb/src/tests.rs and client/src/baseModules.test.ts. What only shows up
 * end to end is the wiring: that building a field effect reschedules the planets it starts
 * covering, on a live world, which happens inside `put_base` and needs a real
 * `ReducerContext`.
 *
 * Two measurements, borrowed from the other tech specs: Construction via
 * `planet_automation_schedule` (`set_upgrade_automation` makes the server write down exactly
 * when it expects the planet to afford its next level, so the delay *is* the production
 * interval at full precision), and Terraforming via the refusal message `upgrade_planet`
 * gives back.
 *
 * The planet is moved to a fixed deep-space anchor so the base has an empty cell beside it.
 * `z-` prefixed and resetting: it grants a base and moves a planet.
 */
import { test, expect } from "./helpers/base-test";
import { callAsOwner, callAsPlayer, enterGame, querySql, resetModuleState } from "./helpers/test-utils";
import { col, execSql, identityOf, querySqlAsOwner, scheduleAtMs } from "./helpers/db";
import { TECH, openSteps, planetState, planetsOf, setTechLevel } from "./helpers/tech";
import { FIELD_EFFECT_PER_LEVEL, RADIUS_STEP_RADIUS } from "../src/balance.generated";
import {
  MAX_UPGRADE_LEVEL,
  constructionInterval,
  productionPerTick,
  upgradeCost,
  upgradeCostAtTerraforming,
} from "../src/constants";

/** Deep space: far from any generated galaxy, so nothing generated can collide with it. */
const ANCHOR = { x: 700000, y: 700000 };
/** Grid units the base sits from the anchor planet. Well under MAX_LEVEL (10), so the base
 *  can reach it once upgraded, and small enough that the climb (100 * level^2 per step) is
 *  cheap. */
const OFFSET = 3;
const LEVEL = 1;

test.describe.serial("Tech everywhere, field effects in a base's radius", () => {
  let page: import("@playwright/test").Page;
  let me: string;
  let planetId: number;
  let baseId: number;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    await resetModuleState();
    page = await (await browser.newContext()).newPage();
    await enterGame(page, { freshIdentity: true });
    me = await identityOf(page);
    planetId = (await planetsOf(me))[0];

    // Level 1 and no probes, so `set_upgrade_automation` schedules against the full
    // `upgrade_cost(1)`, and a refused `upgrade_planet` always names that same price.
    await execSql(
      `UPDATE planet SET position_x = ${ANCHOR.x}, position_y = ${ANCHOR.y}, ` +
        `probe_count = 0, level = ${LEVEL} WHERE planet_id = ${planetId}`,
    );
    await setTechLevel(page, me, TECH.construction, MAX_UPGRADE_LEVEL);
    await setTechLevel(page, me, TECH.terraforming, MAX_UPGRADE_LEVEL);
  });

  /** The production interval this planet is actually scheduled on, read at full precision
   *  off `planet_automation_schedule` rather than waited out. Re-arms the automation first:
   *  a base capture or upgrade already reschedules it on its own (`put_base`), but arming it
   *  here too means the measurement does not depend on that being the only path that could,
   *  and a planet moved by SQL has no other path at all. Cleared before it is set, because
   *  re-saving an identical auto-upgrade is a no-op that reschedules nothing. The first set
   *  only guarantees there is something to clear. */
  async function scheduledDelay(): Promise<number> {
    for (const reducer of ["set_upgrade_automation", "clear_upgrade_automation", "set_upgrade_automation"]) {
      expect(await callAsPlayer(page, reducer, [planetId]), reducer).toBe("");
    }
    const rows = await querySqlAsOwner(
      `SELECT scheduled_id, scheduled_at FROM planet_automation_schedule WHERE planet_id = ${planetId}`,
    );
    expect(rows.length, "automation scheduled nothing").toBe(1);
    const { tickMs } = await planetState(planetId);
    return scheduleAtMs(col(rows[0], "scheduled_at", 1)) - tickMs;
  }

  /** The probes `upgrade_planet` names as needed, from its own refusal. Immune to a
   *  production tick landing mid-test, unlike seeding one probe short. */
  async function quotedUpgradeCost(): Promise<number> {
    await execSql(`UPDATE planet SET probe_count = 0, level = ${LEVEL} WHERE planet_id = ${planetId}`);
    const refused = await callAsPlayer(page, "upgrade_planet", [planetId]);
    const need = refused.match(/Need (\d+) but have/);
    expect(need, `unexpected upgrade error: ${refused}`).not.toBeNull();
    return Number(need![1]);
  }

  // The scheduler's delay is `ticks_needed * interval`, and `ticks_needed` is the threshold
  // (probes needed, after Terraforming) divided by the production rate.
  const boostedCost = upgradeCostAtTerraforming(upgradeCost(LEVEL), MAX_UPGRADE_LEVEL);
  const delayAt = (field: number) =>
    (boostedCost / productionPerTick(LEVEL)) * constructionInterval(MAX_UPGRADE_LEVEL, field);

  test("no sun and no base: probe techs still apply", async () => {
    expect(await scheduledDelay(), "Construction needs no friendly radius").toBe(delayAt(1));
    expect(await quotedUpgradeCost(), "Terraforming needs no friendly radius").toBe(boostedCost);
  });

  test("a Habitat speeds the owner's planet inside the base's radius", async () => {
    // A supplied base OFFSET cells away, with a Beacon (reach RADIUS_STEP_RADIUS[0]) and a
    // Habitat at level 100.
    expect(RADIUS_STEP_RADIUS[0]).toBeGreaterThan(OFFSET);
    await openSteps(page, me, { radius: 1 });
    await setTechLevel(page, me, TECH.habitat, MAX_UPGRADE_LEVEL);
    expect(await callAsPlayer(page, "raise_base", [ANCHOR.x + OFFSET, ANCHOR.y]), "raise_base").toBe("");
    const raised = await querySql(
      `SELECT base_id FROM base WHERE position_x = ${ANCHOR.x + OFFSET} AND position_y = ${ANCHOR.y}`,
    );
    expect(raised.length, "raise_base reported success but added no row").toBe(1);
    baseId = Number(col(raised[0], "base_id", 0));
    expect(await callAsOwner("grant_base", [baseId, me, 100_000]), "grant_base").toBe("");
    await execSql(`UPDATE base SET level = 3 WHERE base_id = ${baseId}`);
    expect(await callAsPlayer(page, "build_base_module", [baseId, 1]), "Beacon").toBe("");
    expect(await callAsPlayer(page, "build_base_field_effect", [baseId, TECH.habitat]), "Habitat").toBe("");

    const habitat = 1 + FIELD_EFFECT_PER_LEVEL * MAX_UPGRADE_LEVEL;
    expect(await scheduledDelay(), "the Habitat did not speed a planet in its radius").toBe(delayAt(habitat));
  });

  test("and does nothing for a planet outside it", async () => {
    const farX = ANCHOR.x + OFFSET + RADIUS_STEP_RADIUS[0] + 1;
    await execSql(
      `UPDATE planet SET position_x = ${farX}, position_y = ${ANCHOR.y}, ` +
        `probe_count = 0, level = ${LEVEL} WHERE planet_id = ${planetId}`,
    );
    expect(await scheduledDelay(), "the Habitat reached a planet outside its radius").toBe(delayAt(1));
  });
});
