import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, focusPlayer, callAsPlayer, querySql } from "./helpers/test-utils";
import { col, identityOf, UNOWNED_KEY } from "./helpers/db";
import { canvasCentre, selectMapMode, zoomOut } from "./helpers/canvas";

/**
 * Planet swarms are only worth streaming where the renderer actually draws them.
 *
 * The default map hides planet swarms below `ZOOMED_OUT_GRID_THRESHOLD` (the same
 * threshold the minimap/map-mode switch itself uses; see `isZoomedOut` in GameCanvas), so
 * `updateChunkSubscriptions` drops the `swarm` half of a tile's queries there — every
 * launch and arrival in view would otherwise stream to a client drawing none of it. The
 * strategic and logistics maps draw swarms as attack/supply lines at every zoom, so they
 * need the same tile to include them again.
 *
 * This is the one thing that cannot be pinned in `gameLogic.test.ts`: the tile arithmetic
 * is pure, but which tables a tile queries depends on the live map-mode toggle, which only
 * exists wired into `GameCanvas`.
 *
 * Not `z-` prefixed: it launches one attack, the same as `impacts.spec.ts` does, and
 * leaves nothing behind that the next spec would have to account for.
 */

// Comfortably between GALAXY_VIEW_ZOOM (planets start streaming as tiles, 0.06) and
// ZOOMED_OUT_GRID_THRESHOLD (swarms stop drawing on the default map, 0.12) with margin on
// both sides for `zoomOut`'s discrete wheel notches, so this does not have to track either
// constant exactly.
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

test.describe("Swarm streaming by zoom and map mode", () => {
  test("a planet swarm is cached on the default map only once zoomed in, but at every zoom in the strategic map", async ({ page }) => {
    await enterGame(page);
    const { home, target, probes } = await nearestNeutral(page);
    expect(await callAsPlayer(page, "launch_swarm", [home, target, Math.max(1, Math.floor(probes / 2))])).toBe("");

    // `swarm` has no source_planet_id column — only source_x/source_y — so the launch is
    // found by its target instead, which is a real column (`target_planet_id`).
    const swarmRows = await querySql(`SELECT swarm_id FROM swarm WHERE target_planet_id = ${target}`);
    expect(swarmRows.length, "the launch left no swarm row to look for").toBeGreaterThan(0);
    const swarmId = Number(col(swarmRows[0], "swarm_id", 0));

    // Home planet centred, zoomed to a tile-streaming band below the grid threshold: the
    // default map does not draw a planet swarm here, so it must not be subscribed either.
    await focusPlayer(page);
    const centre = await canvasCentre(page);
    await zoomOut(page, centre, BETWEEN_TILES_AND_GRID_ZOOM);

    // Give the throttled (~2/sec) subscription update a moment to settle, then confirm it
    // never brings the swarm in — there is no "not present" event to poll for, only the
    // absence of one, so this is a wait rather than a poll.
    await page.waitForTimeout(2000);
    expect(
      await cachedSwarmIds(page),
      "the default map cached a swarm it never draws at this zoom",
    ).not.toContain(swarmId);

    // Same zoom, same camera position: switch to the strategic map, which draws attack
    // lines at every zoom. The tile must re-subscribe to include it.
    await selectMapMode(page, "strategic");
    await expect.poll(() => cachedSwarmIds(page), { timeout: 15000 }).toContain(swarmId);

    // And switching back drops it again.
    await selectMapMode(page, "default");
    await expect.poll(() => cachedSwarmIds(page), { timeout: 15000 }).not.toContain(swarmId);
  });
});
