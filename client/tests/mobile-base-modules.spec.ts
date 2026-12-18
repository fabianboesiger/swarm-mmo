import { test, expect } from "./helpers/base-test";
import { callAsPlayer, enterGame, focusPlayer, querySql } from "./helpers/test-utils";
import { col, identityOf } from "./helpers/db";
import { openSteps } from "./helpers/tech";
import { GRID_UNIT } from "../src/constants";

/**
 * The Build panel on a phone: full width, rows stacked, nothing off screen. Runs only under
 * the `mobile` project (412px viewport, touch).
 */
test("the Build panel fills a phone's width and stacks its rows", async ({ page }) => {
  await enterGame(page, { freshIdentity: true });
  const me = await identityOf(page);
  const rows = await querySql(`SELECT position_x, position_y FROM planet WHERE owner_key = 0x${me}`);
  const hx = Number(col(rows[0], "position_x", 0));
  const hy = Number(col(rows[0], "position_y", 1));
  let cellX = hx + 1;
  for (; cellX <= hx + 1; cellX++) {
    const taken =
      (await querySql(`SELECT planet_id FROM planet WHERE position_x = ${cellX} AND position_y = ${hy}`)).length +
      (await querySql(`SELECT sun_id FROM sun2 WHERE position_x = ${cellX} AND position_y = ${hy}`)).length +
      (await querySql(`SELECT base_id FROM base WHERE position_x = ${cellX} AND position_y = ${hy}`)).length;
    if (taken === 0) break;
  }
  test.skip(cellX > hx + 1, "the cell beside home is taken in this world");
  expect(await callAsPlayer(page, "raise_base", [cellX, hy])).toBe("");
  // The Build ring item is live only with a step open in the tech tree.
  await openSteps(page, me, { energy: 1 });

  await focusPlayer(page);
  await page.waitForTimeout(500);
  const box = (await page.locator("canvas").boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2 + (cellX - hx) * GRID_UNIT, box.y + box.height / 2);
  await page.getByTestId("radial-build").tap({ timeout: 10000 });

  const panel = page.locator("[data-modal-card]").filter({ has: page.getByTestId("build-row-energy") });
  await expect(panel).toBeVisible();
  const viewport = page.viewportSize()!;
  const card = (await panel.boundingBox())!;
  expect(card.width, "the panel should use the phone's width").toBeGreaterThanOrEqual(viewport.width - 24);
  expect(card.x).toBeGreaterThanOrEqual(0);
  expect(card.x + card.width).toBeLessThanOrEqual(viewport.width);

  let lastY = -1;
  for (const line of ["energy", "radius", "launch", "defence"]) {
    const row = (await page.getByTestId(`build-row-${line}`).boundingBox())!;
    expect(row.y, `${line} should sit below the row before it`).toBeGreaterThan(lastY);
    expect(row.x + row.width).toBeLessThanOrEqual(viewport.width);
    lastY = row.y;
  }
});
