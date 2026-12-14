// Clearing the selection by tapping empty space takes a double tap on a phone, the same as
// a double click with a mouse, so one stray tap keeps a pending Send and its selection.
// Runs under the `mobile` and `ios` projects, which fire real touch events.
import type { Page } from "@playwright/test";
import { test, expect } from "./helpers/base-test";
import { enterGame, querySql } from "./helpers/test-utils";
import { firstQuestPair, onScreen } from "./helpers/onboarding";
import { col } from "./helpers/db";

/** A spot on screen near grid cell `from`, clear of the HUD and the selection tray, on a cell that holds no planet, sun or base. When cells are drawn
 *  small, its neighbours must be empty too, so a tap there cannot be taken for a tap on a
 *  body; zoomed in, a cell is wider than a body plus its touch slop. */
async function emptySpotNear(page: Page, from: { x: number; y: number }): Promise<{ x: number; y: number }> {
  const view = page.viewportSize()!;
  const R = 8;
  const inBox =
    `position_x >= ${from.x - R - 1} AND position_x <= ${from.x + R + 1} AND position_y >= ${from.y - R - 1} AND position_y <= ${from.y + R + 1}`;
  const taken = new Set<string>();
  for (const [table, idCol] of [["planet", "planet_id"], ["sun2", "sun_id"], ["base", "base_id"]] as const) {
    for (const row of await querySql(`SELECT ${idCol}, position_x, position_y FROM ${table} WHERE ${inBox}`)) {
      taken.add(`${Number(col(row, "position_x", 1))},${Number(col(row, "position_y", 2))}`);
    }
  }
  // Between the HUD and quest bar at the top and the selection tray at the bottom.
  const top = 140;
  const bottom = (await page.getByTestId("selection-tray").boundingBox())!.y - 20;
  const a = await onScreen(page, from);
  const b = await onScreen(page, { x: from.x + 1, y: from.y });
  const k = b.x - a.x >= 120 ? 0 : 1;
  for (let r = 1; r <= R; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = from.x + dx;
        const y = from.y + dy;
        let clear = true;
        for (let nx = -k; nx <= k && clear; nx++) {
          for (let ny = -k; ny <= k && clear; ny++) if (taken.has(`${x + nx},${y + ny}`)) clear = false;
        }
        if (!clear) continue;
        const spot = await onScreen(page, { x, y });
        if (spot.x > 60 && spot.x < view.width - 60 && spot.y > top && spot.y < bottom) return spot;
      }
    }
  }
  throw new Error("no empty spot on screen near the source planet");
}

test("a single tap on empty space keeps a pending Send; a double tap clears it", async ({ page }) => {
  await enterGame(page, { freshIdentity: true, freshPlayer: true });
  const { source } = await firstQuestPair(page);

  await page.touchscreen.tap(...(Object.values(await onScreen(page, source)) as [number, number]));
  await page.getByTestId("radial-send").tap();
  const tray = page.getByTestId("selection-tray");
  await expect(tray).toBeVisible();

  const spot = await emptySpotNear(page, source);

  await page.touchscreen.tap(spot.x, spot.y);
  await page.waitForTimeout(600);
  await expect(tray, "a single tap on empty space cleared the pending Send").toBeVisible();

  // 30 px apart: wider than a mouse double click allows, within what a finger gets.
  await page.touchscreen.tap(spot.x, spot.y);
  await page.touchscreen.tap(spot.x + 30, spot.y);
  await expect(tray, "a double tap on empty space did not clear the selection").toBeHidden();
});
