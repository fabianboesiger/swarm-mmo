/**
 * A base's tech radius: proves the gate a sun opens, a base opens too, and that it opens
 * and closes exactly at the boundary the server draws.
 *
 * The maths (`base_radius`, the band it scans, non-stacking) is pinned by pure-function
 * tests in server/spacetimedb/src/tests.rs and client/src/derivedData.test.ts. What only
 * shows up end to end is the wiring: that raising, capturing and upgrading a base actually
 * reschedules the planets it starts or stops covering, on a live world. That reschedule is
 * the one part of the feature a pure test cannot reach at all — it lives inside `put_base`,
 * `insert_base` and `remove_base`, which need a real `ReducerContext`.
 *
 * Two measurements, both borrowed from the existing tech specs rather than invented here:
 * Construction via `planet_automation_schedule` (`set_upgrade_automation` makes the server
 * write down exactly when it expects the planet to afford its next level, so the delay *is*
 * the production interval at full precision, with no tick to wait for — the trick
 * `z-tech-existing.spec.ts` uses); Terraforming via the refusal message `upgrade_planet`
 * gives back (`z-tech-terraforming.spec.ts`'s trick), immune to a production tick landing
 * mid-test.
 *
 * The planet is moved to a fixed deep-space anchor instead of hunting for a free cell near
 * its spawn position: `raise_base` needs an empty cell, and a busy home galaxy offers no
 * guarantee one exists within the ~10 grid units a base can ever reach (`MAX_LEVEL`). SQL
 * moves are fine here — every assertion below is SQL- or reducer-driven, never a canvas
 * gesture, which is the same reason `parkPlanetAtSun` is safe to use in the sun specs.
 *
 * `z-` prefixed and resetting: it grants a base and moves a planet, which the specs that run
 * after it would otherwise inherit.
 */
import { test, expect } from "./helpers/base-test";
import { callAsOwner, callAsPlayer, enterGame, querySql, resetModuleState } from "./helpers/test-utils";
import { col, execSql, identityOf, querySqlAsOwner, scheduleAtMs } from "./helpers/db";
import { TECH, expectPlanetInBaseRadius, planetState, planetsOf, setTechLevel } from "./helpers/tech";
import {
  MAX_UPGRADE_LEVEL,
  PRODUCTION_INTERVAL_MS,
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

test.describe.serial("A base's tech radius", () => {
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

  // The scheduler's delay is `ticks_needed * interval`, and `ticks_needed` is the THRESHOLD
  // (probes needed) divided by the production rate — not a fixed tick count. Both
  // Construction (the interval) and Terraforming (the threshold) are gated by the same
  // proximity check and both apply the moment it opens, so the boosted delay must use the
  // boosted (smaller) threshold, not the unboosted one. Missing this the first time around
  // produced a real test bug: comparing the server's correctly-entangled answer against an
  // expected value that only accounted for Construction.
  const unboostedCost = upgradeCost(LEVEL);
  const boostedCost = upgradeCostAtTerraforming(upgradeCost(LEVEL), MAX_UPGRADE_LEVEL);
  const unboostedInterval = (unboostedCost / productionPerTick(LEVEL)) * PRODUCTION_INTERVAL_MS;
  const boostedInterval = (boostedCost / productionPerTick(LEVEL)) * constructionInterval(MAX_UPGRADE_LEVEL);

  test("no sun and no base: the gate is shut", async () => {
    expect(await scheduledDelay(), "unboosted planet is not on the base interval").toBe(
      unboostedInterval,
    );
    expect(await quotedUpgradeCost(), "the reducer discounted an unboosted planet").toBe(
      unboostedCost,
    );
  });

  test("a DORMANT base opens nothing, even for its owner", async () => {
    // A raise produces a base the caller owns but that holds nothing. Owned is not enough:
    // an empty base grants no tech, or a drained level-10 base would be a free radius.
    expect(await callAsPlayer(page, "raise_base", [ANCHOR.x + OFFSET, ANCHOR.y]), "raise_base").toBe("");
    const raised = await querySql(
      `SELECT base_id FROM base WHERE position_x = ${ANCHOR.x + OFFSET} AND position_y = ${ANCHOR.y}`,
    );
    expect(raised.length, "raise_base reported success but added no row").toBe(1);
    baseId = Number(col(raised[0], "base_id", 0));
    // This spec covers the LEGACY rule (radius = level), which a base raised before modules
    // keeps until its first build. A new base starts with nothing built and projects no
    // radius at all; marking it legacy is exactly the state the migration leaves old rows
    // in. The module radius is covered by base-modules.spec.ts.
    await execSql(`UPDATE base SET modules = 65535 WHERE base_id = ${baseId}`);

    expect(await scheduledDelay(), "a dormant base opened the gate").toBe(unboostedInterval);
    expect(await quotedUpgradeCost(), "a dormant base discounted the price").toBe(unboostedCost);
  });

  test("a base you own opens the gate for a planet inside its radius", async () => {
    // Enough to buy the whole climb to OFFSET, with a float for upkeep while the test runs.
    let climb = 0;
    for (let l = 1; l < OFFSET; l++) climb += 100 * l * l;
    expect(await callAsOwner("grant_base", [baseId, me, climb + 100_000]), "grant_base").toBe("");
    for (let l = 1; l < OFFSET; l++) {
      expect(await callAsPlayer(page, "upgrade_base", [baseId]), `upgrade_base to ${l + 1}`).toBe("");
    }
    await expect
      .poll(async () => {
        const rows = await querySql(`SELECT level FROM base WHERE base_id = ${baseId}`);
        return rows.length ? Number(col(rows[0], "level", 0)) : 0;
      }, { timeout: 15000 })
      .toBe(OFFSET);

    expectPlanetInBaseRadius(
      { x: ANCHOR.x, y: ANCHOR.y },
      { baseId, x: ANCHOR.x + OFFSET, y: ANCHOR.y, level: OFFSET },
    );

    expect(await scheduledDelay(), "owning the base did not open the gate").toBe(boostedInterval);
    expect(await quotedUpgradeCost(), "owning the base did not discount the price").toBe(boostedCost);
  });

  test("and does nothing for a planet outside it", async () => {
    // The same planet, moved just past the base's radius (a fresh spawn owns only the one
    // planet, so there is no second body to use as a control). `OFFSET + 1` sits one grid
    // unit beyond the base at (ANCHOR.x + OFFSET, ANCHOR.y), level OFFSET — one cell outside
    // a radius of exactly OFFSET.
    const farX = ANCHOR.x + OFFSET * 2 + 1;
    await execSql(
      `UPDATE planet SET position_x = ${farX}, position_y = ${ANCHOR.y}, ` +
        `probe_count = 0, level = ${LEVEL} WHERE planet_id = ${planetId}`,
    );
    expect(
      Math.hypot(farX - (ANCHOR.x + OFFSET), 0),
      "the control position is not actually out of range",
    ).toBeGreaterThan(OFFSET);

    expect(await scheduledDelay(), "the base reached a planet outside its radius").toBe(
      unboostedInterval,
    );
    expect(await quotedUpgradeCost(), "the base discounted a planet outside its radius").toBe(
      unboostedCost,
    );
  });
});
