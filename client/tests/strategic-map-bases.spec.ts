/**
 * Bases on the zoomed-out strategic and logistics maps.
 *
 * The strategic map colours every body by relation (self / ally / enemy). Bases used to
 * keep their owner's player colour there, and a swarm bound for a base was classified as
 * if the base had no owner, so attacking one never blinked it. Colours are read through
 * `window.__mapBaseDraws`, the per-frame list of on-screen bases the zoomed-out pass drew,
 * rather than sampled off the canvas: a base outline is a couple of pixels wide at this zoom.
 */
import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGame, execSql, focusPlayer, querySql } from "./helpers/test-utils";
import { col, identityOf } from "./helpers/db";
import { canvasCentre, zoomOut } from "./helpers/canvas";
import { freeCellNear, planetsOf } from "./helpers/tech";
import { PALETTES } from "../src/palette";

const mode = (name: string) => `[title="${name} map"]`;

type BaseDraw = { id: string; color: string; blink: boolean };

async function baseDraw(page: Page, baseId: number): Promise<BaseDraw | undefined> {
  return page.evaluate(
    (id) => (window as unknown as { __mapBaseDraws?: BaseDraw[] }).__mapBaseDraws?.find((b) => b.id === id),
    String(baseId),
  );
}

/** Raise a base for `page`'s player at the first free cell right of `(x, y)`, return its id. */
async function raiseNear(page: Page, x: number, y: number): Promise<{ id: number; x: number }> {
  const cellX = await freeCellNear(x, y);
  expect(await callAsPlayer(page, "raise_base", [cellX, y])).toBe("");
  let id = 0;
  await expect
    .poll(async () => {
      const rows = await querySql(`SELECT base_id FROM base WHERE position_x = ${cellX} AND position_y = ${y}`);
      id = rows.length ? Number(col(rows[0], "base_id", 0)) : 0;
      return id;
    }, { timeout: 10000 })
    .toBeGreaterThan(0);
  return { id, x: cellX };
}

test.describe("Bases on the strategic and logistics maps", () => {
  test("bases take relation colours on the strategic map and blink when attacked", async ({ page, browser }) => {
    test.setTimeout(90_000);
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const planetId = (await planetsOf(me))[0];
    const home = await querySql(`SELECT position_x, position_y FROM planet WHERE planet_id = ${planetId}`);
    const hx = Number(col(home[0], "position_x", 0));
    const hy = Number(col(home[0], "position_y", 1));

    // An enemy: another player, in no clan with me.
    const enemyPage = await (await browser.newContext()).newPage();
    await enterGame(enemyPage, { freshIdentity: true });

    const mine = await raiseNear(page, hx, hy);
    const theirs = await raiseNear(enemyPage, mine.x, hy);
    await enemyPage.context().close();

    await focusPlayer(page);
    await zoomOut(page, await canvasCentre(page), 0.1);
    await expect(page.locator(mode("Strategic"))).toBeVisible();

    await page.locator(mode("Strategic")).click();
    const pal = PALETTES.default;
    await expect.poll(async () => (await baseDraw(page, mine.id))?.color, { timeout: 10000 }).toBe(pal.self);
    await expect.poll(async () => (await baseDraw(page, theirs.id))?.color, { timeout: 10000 }).toBe(pal.enemy);

    // Attacking the enemy base blinks it: the swarm's target resolves to the base's owner,
    // not to "no planet at that cell".
    await execSql(`UPDATE planet SET probe_count = 100000 WHERE planet_id = ${planetId}`);
    expect(await callAsPlayer(page, "launch_swarm_at_base", [planetId, theirs.id, 50000])).toBe("");
    await expect.poll(async () => (await baseDraw(page, theirs.id))?.blink, { timeout: 5000 }).toBe(true);

    // Default and logistics share the player-colour scheme, so the enemy base reads the same
    // on both, and neither uses the strategic relation colour for it.
    await page.locator(mode("Default")).click();
    await expect.poll(async () => (await baseDraw(page, theirs.id))?.blink, { timeout: 5000 }).toBe(false);
    const defaultColour = (await baseDraw(page, theirs.id))!.color;
    await page.locator(mode("Logistics")).click();
    await expect.poll(async () => (await baseDraw(page, theirs.id))?.color, { timeout: 5000 }).toBe(defaultColour);
  });
});
