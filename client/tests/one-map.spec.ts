/**
 * One map instead of the Default, Strategic and Logistics modes.
 *
 * What the modes did now happens on the one map: relation colours are an Account option,
 * attacks on you or your clan carry a countdown ring at every zoom and are counted on the
 * Incoming button, and your planets with nothing to do are counted on the Idle button.
 * Canvas state is read through the render loop's test hooks (`__mapBaseDraws`,
 * `__threatRings`, `__camera`), since rings and colours a couple of pixels wide are not
 * worth sampling off the canvas.
 */
import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGame, execSql, focusPlayer, querySql } from "./helpers/test-utils";
import { col, identityOf } from "./helpers/db";
import { canvasCentre, zoomOut } from "./helpers/canvas";
import { freeCellNear, planetsOf } from "./helpers/tech";
import { PALETTES } from "../src/palette";
import { MAP_COLOURS_KEY } from "../src/constants";

type BaseDraw = { id: string; color: string; blink: boolean };

async function baseDraw(page: Page, baseId: number): Promise<BaseDraw | undefined> {
  return page.evaluate(
    (id) => (window as unknown as { __mapBaseDraws?: BaseDraw[] }).__mapBaseDraws?.find((b) => b.id === id),
    String(baseId),
  );
}

async function threatRings(page: Page): Promise<string[]> {
  return page.evaluate(() => (window as unknown as { __threatRings?: string[] }).__threatRings ?? []);
}

async function homeOf(page: Page): Promise<{ id: number; x: number; y: number }> {
  const id = (await planetsOf(await identityOf(page)))[0];
  const rows = await querySql(`SELECT position_x, position_y FROM planet WHERE planet_id = ${id}`);
  return { id, x: Number(col(rows[0], "position_x", 0)), y: Number(col(rows[0], "position_y", 1)) };
}

test.describe("One map", () => {
  test("there is no map-mode button at any zoom", async ({ page }) => {
    await enterGame(page);
    await expect(page.getByTestId("btn-lines")).toBeVisible();
    await expect(page.getByTestId("btn-map-mode")).toHaveCount(0);
    await zoomOut(page, await canvasCentre(page), 0.1);
    await expect(page.getByTestId("btn-lines")).toBeVisible();
    await expect(page.getByTestId("btn-map-mode")).toHaveCount(0);
  });

  test("relation colours are an Account option, and a saved Strategic map carries over", async ({ page }) => {
    test.setTimeout(60_000);
    await enterGame(page, { freshIdentity: true });
    const home = await homeOf(page);
    const cellX = await freeCellNear(home.x, home.y);
    expect(await callAsPlayer(page, "raise_base", [cellX, home.y])).toBe("");
    let baseId = 0;
    await expect.poll(async () => {
      const rows = await querySql(`SELECT base_id FROM base WHERE position_x = ${cellX} AND position_y = ${home.y}`);
      baseId = rows.length ? Number(col(rows[0], "base_id", 0)) : 0;
      return baseId;
    }, { timeout: 10000 }).toBeGreaterThan(0);

    // A player who had settled on the old Strategic map keeps relation colours.
    await page.evaluate(() => localStorage.setItem("mapMode", "strategic"));
    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });
    await focusPlayer(page);
    await zoomOut(page, await canvasCentre(page), 0.1);
    const pal = PALETTES.default;
    await expect.poll(async () => (await baseDraw(page, baseId))?.color, { timeout: 10000 }).toBe(pal.self);

    // The Account option turns them off again, at once, and remembers it.
    await page.getByTestId("btn-account").click();
    const toggle = page.getByTestId("toggle-relation-colours");
    await expect(toggle).toBeChecked();
    await toggle.uncheck();
    await expect.poll(async () => (await baseDraw(page, baseId))?.color, { timeout: 5000 }).not.toBe(pal.self);
    expect(await page.evaluate((k) => localStorage.getItem(k), MAP_COLOURS_KEY)).toBe("players");
    expect(await page.evaluate(() => localStorage.getItem("mapMode"))).toBeNull();
  });

  test("an attack on you shows a countdown ring and the Incoming button, which moves the camera to it", async ({ page, browser }) => {
    test.setTimeout(90_000);
    await enterGame(page, { freshIdentity: true });
    const home = await homeOf(page);

    const enemy = await (await browser.newContext()).newPage();
    await enterGame(enemy, { freshIdentity: true });
    const theirs = await homeOf(enemy);
    // A slow, distant attack, so it is still in flight while the test looks at it.
    await execSql(`UPDATE planet SET probe_count = 50000 WHERE planet_id = ${theirs.id}`);
    expect(await callAsPlayer(enemy, "launch_swarm", [theirs.id, home.id, 1000])).toBe("");
    await enemy.context().close();

    const incoming = page.getByTestId("btn-incoming");
    await expect(incoming).toBeVisible({ timeout: 10000 });
    await expect(incoming).toContainText("1");

    // Zoomed out the ring is drawn round the planet's marker, whatever the Lines setting.
    await focusPlayer(page);
    await zoomOut(page, await canvasCentre(page), 0.1);
    await expect.poll(() => threatRings(page), { timeout: 10000 }).toContain(`${home.x},${home.y}`);

    // Pan away, then the button brings the camera back to the planet under attack.
    await page.mouse.move(200, 300);
    await page.mouse.down();
    await page.mouse.move(700, 600, { steps: 5 });
    await page.mouse.up();
    await incoming.click();
    await expect.poll(async () => page.evaluate(() => {
      const c = (window as unknown as { __camera?: { x: number; y: number } }).__camera;
      return c ? `${Math.round(c.x)},${Math.round(c.y)}` : "";
    }), { timeout: 5000 }).toBe(`${home.x * 120},${home.y * 120}`);
    await expect.poll(() => threatRings(page), { timeout: 10000 }).toContain(`${home.x},${home.y}`);

    // The attack's route is drawn until Lines is set to Hidden, which hides it like every
    // other line; the countdown ring stays.
    const routes = () => page.evaluate(() => (window as unknown as { __linkDraws?: { routes: number } }).__linkDraws?.routes ?? 0);
    await expect.poll(routes, { timeout: 10000 }).toBeGreaterThanOrEqual(1);
    const lines = page.getByTestId("btn-lines");
    await lines.click(); // swarms
    await expect(lines).toHaveAttribute("data-mode", "swarms");
    await expect.poll(routes, { timeout: 5000 }).toBeGreaterThanOrEqual(1);
    await lines.click(); // none
    await expect(lines).toHaveAttribute("data-mode", "none");
    await expect.poll(routes, { timeout: 5000 }).toBe(0);
    expect(await threatRings(page)).toContain(`${home.x},${home.y}`);

    // Zoomed out the same: no swarm line, the ring stays.
    const mapSwarmLines = () => page.evaluate(() => (window as unknown as { __mapSwarmLines?: number }).__mapSwarmLines ?? -1);
    await zoomOut(page, await canvasCentre(page), 0.14); // from the 0.72 the button left, to about 0.1
    await expect.poll(() => threatRings(page), { timeout: 10000 }).toContain(`${home.x},${home.y}`);
    expect(await mapSwarmLines()).toBe(0);
    await lines.click(); // all
    await expect(lines).toHaveAttribute("data-mode", "all");
    await expect.poll(mapSwarmLines, { timeout: 5000 }).toBeGreaterThanOrEqual(1);
  });

  test("Idle counts your planets with nothing to do and hides at zero", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const home = await homeOf(page);
    const idle = page.getByTestId("btn-idle");
    await expect(idle).toBeVisible({ timeout: 10000 });
    await expect(idle).toContainText("1");

    // Auto-upgrade gives the planet something to do.
    expect(await callAsPlayer(page, "set_upgrade_automation", [home.id])).toBe("");
    await expect(idle).toHaveCount(0, { timeout: 10000 });
    expect(await callAsPlayer(page, "clear_upgrade_automation", [home.id])).toBe("");
    await expect(idle).toBeVisible({ timeout: 10000 });
  });
});
