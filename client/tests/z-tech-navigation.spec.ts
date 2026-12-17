/**
 * Navigation: less of a swarm destroyed at a galaxy border.
 *
 * The curve and its guard are pinned by `navigation_*` in server/spacetimedb/src/tests.rs and
 * mirrored in gameLogic.test.ts. What is only provable end to end is the plumbing: the toll
 * is taken at LAUNCH, so the discount has to reach the same number the floor, the trim and
 * the destruction all read, or a send is accepted and then vanishes.
 *
 * Nothing here waits for an arrival. A cross-galaxy flight is hours long, and the number
 * under test is written into the swarm row the moment it launches.
 *
 * `z-` prefixed and resetting: it grants suns, moves bodies and rewrites a galaxy's toll.
 */
import { test, expect } from "./helpers/base-test";
import {
  callAsPlayer,
  enterGame,
  querySql,
  resetModuleState,
  waitForSpawnableWorld,
} from "./helpers/test-utils";
import { col, execSql, identityOf } from "./helpers/db";
import {
  TECH,
  grantSunIn,
  parkPlanetAtSun,
  pastMergeWindow,
  planetState,
  planetsOf,
  setTechLevel,
  swarmsOf,
} from "./helpers/tech";
import { MAX_UPGRADE_LEVEL, TECH_NAVIGATION_PER_LEVEL, UNREACHABLE_LOSS_PCT } from "../src/constants";

/** A toll with room either side of it: high enough to bite, low enough to halve visibly. */
const TOLL = 60;
const PAYLOAD = 1000;

/** Poll until `ok`, or give up; the world provisions its open galaxy on a maintenance tick. */
async function waitFor<T>(fn: () => Promise<T>, ok: (v: T) => boolean, budget = 85_000): Promise<T> {
  const deadline = Date.now() + budget;
  let last = await fn();
  while (!ok(last) && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1000));
    last = await fn();
  }
  return last;
}

test.describe.serial("Navigation", () => {
  let page: import("@playwright/test").Page;
  let me: string;
  let sourceId: number;
  let targetId: number;
  let farGalaxy: string;
  let homeGalaxy: number;
  let homeToll: number;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(200_000);
    await resetModuleState();
    await waitForSpawnableWorld();

    page = await (await browser.newContext()).newPage();
    await enterGame(page, { freshIdentity: true });
    me = await identityOf(page);

    sourceId = (await planetsOf(me))[0];
    const home = await planetState(sourceId);
    // A fresh home galaxy is still in its grace period, which closes it outward too. Open it,
    // so the only border these tests price is the far galaxy's.
    homeGalaxy = Number(home.galaxyId);
    const [h] = await querySql(`SELECT cross_loss_pct FROM galaxy WHERE galaxy_id = ${homeGalaxy}`);
    homeToll = Number(col(h, "cross_loss_pct", 0));
    await execSql(`UPDATE galaxy SET cross_loss_pct = 0 WHERE galaxy_id = ${homeGalaxy}`);
    const sun = await grantSunIn(me, home.galaxyId);
    await parkPlanetAtSun(sourceId, sun);
    await execSql(`UPDATE planet SET probe_count = 100000 WHERE planet_id = ${sourceId}`);

    // Any galaxy but the player's own. The world keeps one an outsider can reach, which is
    // what makes a cross-border launch possible at all; it arrives on a maintenance tick.
    const others = await waitFor(
      () =>
        querySql(
          `SELECT galaxy_id FROM galaxy WHERE ready = true AND galaxy_id != ${home.galaxyId}`
        ),
      (r) => r.length > 0
    );
    expect(others.length, "the world never provisioned a second galaxy").toBeGreaterThan(0);
    farGalaxy = String(col(others[0], "galaxy_id", 0));

    const targets = await querySql(
      `SELECT planet_id FROM planet WHERE galaxy_id = ${farGalaxy}`
    );
    expect(targets.length, "the far galaxy has no planet to aim at").toBeGreaterThan(0);
    targetId = Number(col(targets[0], "planet_id", 0));
  });

  /** Launch `PAYLOAD` at the far galaxy and return what actually took off. */
  async function launchAcross(): Promise<number> {
    const before = new Set((await swarmsOf(me)).map((s) => s.swarmId));
    await execSql(`UPDATE planet SET probe_count = 100000 WHERE planet_id = ${sourceId}`);
    expect(await callAsPlayer(page, "launch_swarm", [sourceId, targetId, PAYLOAD])).toBe("");
    const fresh = (await swarmsOf(me)).filter((s) => !before.has(s.swarmId));
    expect(fresh.length, "the launch produced no swarm").toBe(1);
    return fresh[0].probes;
  }

  test("cuts what a border destroys, at the moment of launch", async () => {
    test.setTimeout(120_000);
    await execSql(`UPDATE galaxy SET cross_loss_pct = ${TOLL} WHERE galaxy_id = ${farGalaxy}`);

    const undiscounted = await launchAcross();
    expect(undiscounted, "the border took nothing").toBe((PAYLOAD * (100 - TOLL)) / 100);

    await setTechLevel(page, me, TECH.navigation, MAX_UPGRADE_LEVEL);

    await pastMergeWindow(page);
    const discounted = await launchAcross();
    const cutToll = Math.round(TOLL * (1 - TECH_NAVIGATION_PER_LEVEL * MAX_UPGRADE_LEVEL));
    expect(discounted, `Navigation should have cut the toll to ${cutToll}%`).toBe(
      (PAYLOAD * (100 - cutToll)) / 100
    );
    expect(discounted, "the discount delivered nothing extra").toBeGreaterThan(undiscounted);
  });

  test("does not open a galaxy that is still closed", async () => {
    test.setTimeout(120_000);
    // The whole reason the tech has a guard. A toll of 100 is what a galaxy inside its spawn
    // grace period carries, and it means closed rather than expensive: halving it would let a
    // fully upgraded player invade the galaxies that shelter new accounts.
    await execSql(
      `UPDATE galaxy SET cross_loss_pct = ${UNREACHABLE_LOSS_PCT} WHERE galaxy_id = ${farGalaxy}`
    );
    await execSql(`UPDATE planet SET probe_count = 100000 WHERE planet_id = ${sourceId}`);

    const levels = await querySql(
      `SELECT navigation FROM player_tech WHERE player_id = x'${me}'`
    );
    expect(Number(col(levels[0], "navigation", 0)), "the level under test is not set").toBe(
      MAX_UPGRADE_LEVEL
    );

    const refused = await callAsPlayer(page, "launch_swarm", [sourceId, targetId, PAYLOAD]);
    expect(refused, "a maxed Navigation reached into a closed galaxy").not.toBe("");
  });

  test.afterAll(async () => {
    await execSql(`UPDATE galaxy SET cross_loss_pct = ${homeToll} WHERE galaxy_id = ${homeGalaxy}`);
  });
});
