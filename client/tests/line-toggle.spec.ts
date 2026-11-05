import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGame, focusPlayer, getIdentityFromPage, querySql } from "./helpers/test-utils";
import { col, UNOWNED_KEY } from "./helpers/db";
import { MAP_MODE_BUTTON, canvasCentre, selectMapMode, zoomOut } from "./helpers/canvas";

// The line toggle in the bottom-right cluster cycles all lines -> swarms only -> none, and
// the map-mode button cycles default -> strategic -> logistics. Both are read off their
// `data-mode`, and what the canvas drew off the `__linkDraws` / `__mapAutomationLines`
// test hooks, since a canvas draw is otherwise unobservable.
const LINES = '[data-testid="btn-lines"]';

type Draws = { dashes: number; swarms: number };
const linkDraws = (page: Page) =>
  page.evaluate(() => (window as unknown as { __linkDraws?: Draws }).__linkDraws ?? { dashes: 0, swarms: 0 });
const mapAutomationLines = (page: Page) =>
  page.evaluate(() => (window as unknown as { __mapAutomationLines?: number }).__mapAutomationLines ?? 0);

/** The player's home planet and the nearest neutral planet a few cells from it. */
async function homeAndNeighbour(page: Page) {
  const hex = await getIdentityFromPage(page);
  const home = (await querySql(
    `SELECT planet_id, position_x, position_y, galaxy_id FROM planet WHERE owner_key = x'${hex}'`,
  ))[0];
  expect(home, "the player owns no planet").toBeTruthy();
  const hx = Number(col(home, "position_x", 1));
  const hy = Number(col(home, "position_y", 2));
  const rows = await querySql(
    `SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${UNOWNED_KEY}'` +
      ` AND galaxy_id = ${col(home, "galaxy_id", 3)}` +
      ` AND position_x > ${hx - 6} AND position_x < ${hx + 6} AND position_y > ${hy - 6} AND position_y < ${hy + 6}`,
  );
  const target = rows
    .map((r) => ({ id: Number(col(r, "planet_id", 0)), d: Math.hypot(Number(col(r, "position_x", 1)) - hx, Number(col(r, "position_y", 2)) - hy) }))
    .filter((r) => r.d >= 2)
    .sort((a, b) => a.d - b.d)[0];
  return { homeId: Number(col(home, "planet_id", 0)), targetId: target?.id };
}

test.describe("Line and map-mode toggles", () => {
  test("the map-mode button cycles the three maps", async ({ page }) => {
    await enterGame(page);
    await focusPlayer(page);
    await expect(page.locator(MAP_MODE_BUTTON)).toHaveCount(0);
    await zoomOut(page, await canvasCentre(page), 0.1);
    const button = page.locator(MAP_MODE_BUTTON);
    await expect(button).toHaveAttribute("data-mode", "default");
    await expect(button).toHaveAttribute("title", "Default map");
    await button.click();
    await expect(button).toHaveAttribute("data-mode", "strategic");
    await expect(button).toHaveAttribute("title", "Strategic map");
    await button.click();
    await expect(button).toHaveAttribute("data-mode", "logistics");
    await button.click();
    await expect(button).toHaveAttribute("data-mode", "default");
  });

  test("the line toggle hides automation lines, then swarm trails, and is remembered", async ({ page }) => {
    test.setTimeout(90000);
    await enterGame(page);
    await page.waitForTimeout(2000);
    const { homeId, targetId } = await homeAndNeighbour(page);
    test.skip(targetId === undefined, "no neutral planet near home");
    // A threshold at the ceiling never fires, so the automation stays a line.
    expect(await callAsPlayer(page, "set_attack_automation", [homeId, targetId!, 10000])).toBe("");

    await focusPlayer(page);
    await zoomOut(page, await canvasCentre(page), 0.3);
    const lines = page.locator(LINES);
    await expect(lines).toHaveAttribute("data-mode", "all");
    await expect.poll(async () => (await linkDraws(page)).dashes, { timeout: 10000 }).toBeGreaterThanOrEqual(1);

    await lines.click();
    await expect(lines).toHaveAttribute("data-mode", "swarms");
    await expect.poll(async () => (await linkDraws(page)).dashes).toBe(0);

    // Zoomed out on the logistics map the automation stays hidden, and comes back with "all".
    // From ~0.28 another twelve notches lands near 0.08: zoomed out, but above the galaxy
    // view, where planets (and so planet automations) stop streaming.
    await zoomOut(page, await canvasCentre(page), 0.3);
    await selectMapMode(page, "logistics");
    await page.waitForTimeout(300);
    expect(await mapAutomationLines(page)).toBe(0);
    await lines.click(); // none
    await expect(lines).toHaveAttribute("data-mode", "none");
    await lines.click(); // all
    await expect(lines).toHaveAttribute("data-mode", "all");
    await expect.poll(() => mapAutomationLines(page), { timeout: 10000 }).toBeGreaterThanOrEqual(1);

    // Remembered across a reload.
    await lines.click();
    await expect(lines).toHaveAttribute("data-mode", "swarms");
    await page.reload();
    await expect(page.locator(LINES)).toHaveAttribute("data-mode", "swarms", { timeout: 15000 });

    expect(await callAsPlayer(page, "clear_attack_automation", [homeId])).toBe("");
  });
});
