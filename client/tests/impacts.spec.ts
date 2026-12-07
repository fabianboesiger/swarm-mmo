import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, callAsPlayer, querySql } from "./helpers/test-utils";
import { col, identityOf, UNOWNED_KEY } from "./helpers/db";
import { IMPACT_MS } from "../src/impacts";

/**
 * Arrival shockwaves: the flash a swarm makes when it lands.
 *
 * The animation itself is a canvas draw, so what is asserted here is the thing that
 * decides whether it plays at all. A swarm landing is not an event the client receives;
 * it is the swarm row being deleted by the server tick that resolved the fight. The
 * same row is also deleted when the viewport subscription moves, so a naive
 * implementation flashes a landing on every planet you pan away from.
 *
 * `window.__impactCount` is a counter GameCanvas keeps for exactly this, in the style of
 * the `__test*` hooks in db.ts. The geometry, the cap and the arrival test itself are
 * unit-tested in src/impacts.test.ts.
 */

const impactCount = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { __impactCount?: number }).__impactCount ?? 0);

/** The player's home planet, and the nearest neutral planet in the same galaxy. */
async function nearestNeutral(page: Page): Promise<{ home: number; target: number; probes: number }> {
  const id = await identityOf(page);
  const mine = await querySql(
    `SELECT planet_id, position_x, position_y, probe_count, galaxy_id FROM planet WHERE owner_key = x'${id}'`,
  );
  expect(mine.length, "the player owns no planet").toBeGreaterThan(0);
  const home = {
    id: Number(col(mine[0], "planet_id", 0)),
    x: Number(col(mine[0], "position_x", 1)),
    y: Number(col(mine[0], "position_y", 2)),
    probes: Number(col(mine[0], "probe_count", 3)),
    galaxy: Number(col(mine[0], "galaxy_id", 4)),
  };

  // Nearest, because travel time is linear in distance (15 s per grid unit out on the spawn
  // ring) and this test waits out the flight. Search a box around home and widen it until a
  // neutral planet turns up, rather than scanning the galaxy: a plain `LIMIT 200` returns an
  // arbitrary 200 of the galaxy's neutrals in storage order, not distance order, so the
  // "nearest" of that set can sit tens of grid units away and the flight then outlasts the
  // test. GALAXY_RADIUS is 256, so a box of 128 covers any spawn.
  let best = { id: 0, d: Infinity };
  for (let reach = 4; reach <= 128 && best.id === 0; reach *= 2) {
    const free = await querySql(
      `SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${UNOWNED_KEY}'` +
        ` AND galaxy_id = ${home.galaxy}` +
        ` AND position_x > ${home.x - reach} AND position_x < ${home.x + reach}` +
        ` AND position_y > ${home.y - reach} AND position_y < ${home.y + reach}`,
    );
    for (const row of free) {
      const x = Number(col(row, "position_x", 1));
      const y = Number(col(row, "position_y", 2));
      const d = Math.hypot(x - home.x, y - home.y);
      if (d < best.d) best = { id: Number(col(row, "planet_id", 0)), d };
    }
  }
  expect(best.id, "the home galaxy has no neutral planet").toBeGreaterThan(0);
  return { home: home.id, target: best.id, probes: home.probes };
}

/** When the in-flight swarm aimed at `target` is due, in epoch ms. */
async function arrivalOf(target: number): Promise<number> {
  const rows = await querySql(
    `SELECT arrival_time FROM swarm WHERE target_planet_id = ${target}`,
  );
  expect(rows.length, "the swarm is not in flight").toBeGreaterThan(0);
  // SpacetimeDB timestamps come back in microseconds.
  return Number(col(rows[0], "arrival_time", 0)) / 1000;
}

test.describe("Arrival shockwaves", () => {
  test("a landing plays one shockwave", async ({ page }) => {
    await enterGame(page);
    const { home, target, probes } = await nearestNeutral(page);

    const before = await impactCount(page);
    expect(await callAsPlayer(page, "launch_swarm", [home, target, Math.max(1, Math.floor(probes / 2))])).toBe("");

    const due = await arrivalOf(target);
    const flight = Math.max(0, due - Date.now());
    // How far the nearest neutral planet sits from a spawn is up to the galaxy generator, so
    // the flight can be longer than the default 60 s test timeout. Budget from the arrival
    // the server actually scheduled instead of hoping it fits.
    test.setTimeout(flight + 60000);

    // Poll rather than sleep the flight out, so a landing that registers late still counts
    // and one that registers on time does not cost the full budget.
    await expect
      .poll(() => impactCount(page), {
        message: "the landing played no shockwave",
        timeout: flight + 20000,
      })
      .toBeGreaterThan(before);

    // One swarm, one flash: a per-frame diff that re-fires would show up as many. Give it a
    // moment past the first flash for a second one to appear.
    await page.waitForTimeout(1500);
    expect(await impactCount(page)).toBe(before + 1);
  });

  test("panning the camera during a flight plays none", async ({ page }) => {
    await enterGame(page);
    const { home, target, probes } = await nearestNeutral(page);
    expect(await callAsPlayer(page, "launch_swarm", [home, target, Math.max(1, Math.floor(probes / 4))])).toBe("");

    const due = await arrivalOf(target);
    const before = await impactCount(page);

    // Pan far enough to re-subscribe, which deletes the in-flight swarm's row from the
    // client. Stop well before the arrival so nothing has actually landed yet.
    const canvas = page.locator("canvas").first();
    await canvas.click({ position: { x: 40, y: 300 } });
    for (let i = 0; i < 40 && Date.now() < due - 2500; i++) {
      await page.keyboard.press("d");
    }

    expect(Date.now(), "the swarm arrived before the pan finished").toBeLessThan(due - 1000);
    expect(await impactCount(page), "panning fabricated a landing").toBe(before);
  });

  test("the animation is short enough to be an effect, not a state", async () => {
    // A guard on the constant itself: a shockwave that outlasts a fast exchange would
    // leave the map permanently washed in rings.
    expect(IMPACT_MS).toBeLessThanOrEqual(1500);
  });
});
