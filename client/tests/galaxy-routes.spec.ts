import { test, expect } from "./helpers/base-test";
import { enterGame, callAsPlayer, querySql, execSql } from "./helpers/test-utils";
import { col, identityOf } from "./helpers/db";
import { GALAXY_RADIUS, SUPERPROBE_COST } from "../src/balance.generated";

/**
 * Route lines on the galaxy-disk map: a fleet moving between galaxies, or out to a base in
 * the void, draws one line there per sender, in the sender's colour and at the strength of a
 * swarm line on the zoomed-out map. No size is attached.
 *
 * The case driven here is the base one, because it is the one the feature exists for: a
 * fleet staged at a base just outside a galaxy must be visible from the universe view. The
 * routes are rebuilt on the 30 s maintenance tick, so every wait below allows for two of
 * them.
 */
const TICK_BUDGET_MS = 75_000;

type Route = [number, number, number, number];

async function routes(owner?: string): Promise<Route[]> {
  const rows = await querySql(
    "SELECT from_x, from_y, to_x, to_y FROM galaxy_route" + (owner ? ` WHERE owner_id = 0x${owner}` : ""),
  );
  return rows.map((r) => [
    Number(col(r, "from_x", 0)), Number(col(r, "from_y", 1)),
    Number(col(r, "to_x", 2)), Number(col(r, "to_y", 3)),
  ]);
}

const has = (list: Route[], want: Route) => list.some((r) => r.every((v, i) => v === want[i]));

test.describe("Galaxy route lines", () => {
  test("a fleet sent to a base in the void draws a line from its galaxy, and the line goes with the fleet", async ({ page }) => {
    test.setTimeout(240_000);
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);

    const home = await querySql(
      `SELECT planet_id, galaxy_id FROM planet WHERE owner_key = 0x${me}`,
    );
    expect(home.length, "player owns no planet").toBeGreaterThan(0);
    const planetId = Number(col(home[0], "planet_id", 0));
    const galaxyId = Number(col(home[0], "galaxy_id", 1));
    const galaxy = await querySql(`SELECT center_x, center_y FROM galaxy WHERE galaxy_id = ${galaxyId}`);
    const cx = Number(col(galaxy[0], "center_x", 0));
    const cy = Number(col(galaxy[0], "center_y", 1));

    // Just past the rim, in the gap between galaxies. Offset per run because the suite
    // shares one world and never resets it.
    const cellX = cx + GALAXY_RADIUS + 20 + Math.floor(Math.random() * 100);
    const cellY = cy + Math.floor(Math.random() * 200) - 100;
    expect(await callAsPlayer(page, "raise_base", [cellX, cellY])).toBe("");
    await expect
      .poll(async () => (await querySql(
        `SELECT base_id FROM base WHERE position_x = ${cellX} AND position_y = ${cellY}`,
      )).length, { timeout: 15_000 })
      .toBe(1);
    const baseId = Number(col((await querySql(
      `SELECT base_id FROM base WHERE position_x = ${cellX} AND position_y = ${cellY}`,
    ))[0], "base_id", 0));

    const probes = SUPERPROBE_COST;
    expect(await execSql(`UPDATE planet SET probe_count = ${probes} WHERE planet_id = ${planetId}`)).toBe(true);
    // A fresh home galaxy is still in its grace period, which closes it outward too. Open
    // it for the launch only; the route is drawn from the fleet in flight, not the border.
    const [h] = await querySql(`SELECT cross_loss_pct FROM galaxy WHERE galaxy_id = ${galaxyId}`);
    const homeToll = Number(col(h, "cross_loss_pct", 0));
    await execSql(`UPDATE galaxy SET cross_loss_pct = 0 WHERE galaxy_id = ${galaxyId}`);
    try {
      expect(await callAsPlayer(page, "launch_swarm_at_base", [planetId, baseId, probes])).toBe("");
    } finally {
      await execSql(`UPDATE galaxy SET cross_loss_pct = ${homeToll} WHERE galaxy_id = ${galaxyId}`);
    }

    const want: Route = [cx, cy, cellX, cellY];
    // Filed under its sender, which is what lets the disk view colour it.
    await expect.poll(async () => has(await routes(me), want), { timeout: TICK_BUDGET_MS }).toBe(true);

    // Out to the galaxy-disk view, the way z-body-names.spec.ts gets there.
    const box = (await page.locator("canvas").first().boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const drawn = () =>
      page.evaluate(() => (window as unknown as { __routeLines?: Route[] }).__routeLines ?? []);
    let lines: Route[] = [];
    for (let i = 0; i < 70 && !has(lines, want); i++) {
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(30);
      lines = await drawn();
    }
    expect(has(lines, want), "the route was in the table but the disk view did not draw it").toBe(true);
    // Your own fleet to your own base is supply between friends, not someone else's grey line.
    const style = await page.evaluate((w) => {
      const g = window as unknown as { __routeLines?: Route[]; __routeStyles?: string[] };
      const i = (g.__routeLines ?? []).findIndex((r) => r.every((v, k) => v === w[k]));
      return g.__routeStyles?.[i] ?? "";
    }, want);
    expect(style.split(" ")[0]).toBe("supply");

    // The fleet is gone, so the line has to go too.
    expect(await execSql(`DELETE FROM swarm WHERE target_base_id = ${baseId}`)).toBe(true);
    await expect.poll(async () => has(await routes(), want), { timeout: TICK_BUDGET_MS }).toBe(false);
    await expect.poll(async () => has(await drawn(), want), { timeout: 10_000 }).toBe(false);
  });
});
