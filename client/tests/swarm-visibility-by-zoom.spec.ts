import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, focusPlayer, callAsPlayer, querySql } from "./helpers/test-utils";
import { col, identityOf, UNOWNED_KEY } from "./helpers/db";
import { canvasCentre, zoomOut } from "./helpers/canvas";

/**
 * Planet swarms stream at every zoom where planets do.
 *
 * There is one map: zoomed out it draws every swarm as a line, layered by how much it
 * concerns you, and an attack on you always keeps its line and countdown ring. So
 * `updateChunkSubscriptions` keeps the `swarm` half of a tile's queries below
 * `ZOOMED_OUT_GRID_THRESHOLD` too, where the old default map used to drop it.
 *
 * This is the one thing that cannot be pinned in `gameLogic.test.ts`: the tile arithmetic
 * is pure, but which tables a tile queries is decided in `GameCanvas`.
 *
 * Not `z-` prefixed: it launches one attack, the same as `impacts.spec.ts` does, and
 * leaves nothing behind that the next spec would have to account for.
 */

// Comfortably between GALAXY_VIEW_ZOOM (planets start streaming as tiles, 0.06) and
// ZOOMED_OUT_GRID_THRESHOLD (the zoomed-out map, 0.12) with margin on both sides for
// `zoomOut`'s discrete wheel notches, so this does not have to track either constant exactly.
const BETWEEN_TILES_AND_GRID_ZOOM = 0.08;

const cachedSwarmIds = (page: Page): Promise<number[]> =>
  page.evaluate(() => {
    const conn = (window as unknown as {
      __spacetimeDbConn?: { db: { swarm: { iter(): Iterable<{ swarmId: bigint }> } } };
    }).__spacetimeDbConn;
    return conn ? [...conn.db.swarm.iter()].map((s) => Number(s.swarmId)) : [];
  });

/** The player's home planet and the nearest neutral planet in the same galaxy, mirroring
 *  `impacts.spec.ts`'s `nearestNeutral` (kept local: this file's zoom/map-mode setup is
 *  otherwise unrelated to that one). */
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

test.describe("Swarm streaming by zoom", () => {
  test("a planet swarm stays cached on the zoomed-out map", async ({ page }) => {
    await enterGame(page);
    const { home, target, probes } = await nearestNeutral(page);
    expect(await callAsPlayer(page, "launch_swarm", [home, target, Math.max(1, Math.floor(probes / 2))])).toBe("");

    // `swarm` has no source_planet_id column — only source_x/source_y — so the launch is
    // found by its target instead, which is a real column (`target_planet_id`).
    const swarmRows = await querySql(`SELECT swarm_id FROM swarm WHERE target_planet_id = ${target}`);
    expect(swarmRows.length, "the launch left no swarm row to look for").toBeGreaterThan(0);
    const swarmId = Number(col(swarmRows[0], "swarm_id", 0));

    // Zoomed in it is cached, of course; zoomed out past the threshold it stays, since the
    // zoomed-out map draws it as a line.
    await focusPlayer(page);
    await expect.poll(() => cachedSwarmIds(page), { timeout: 15000 }).toContain(swarmId);
    await zoomOut(page, await canvasCentre(page), BETWEEN_TILES_AND_GRID_ZOOM);
    await page.waitForTimeout(2000);
    expect(await cachedSwarmIds(page), "the zoomed-out map dropped a swarm it draws").toContain(swarmId);
  });
});
