import { test, expect } from "./helpers/base-test";
import { enterGame } from "./helpers/test-utils";

// The map-mode button sits in the bottom-right cluster and only appears on the zoomed-out
// map. It cycles the three maps; the current one is in `data-mode` and the title.
const MAP_MODE = '[data-testid="btn-map-mode"]';

test.describe("Strategic Maps", () => {
  test("the map mode button appears when zoomed out", async ({ page }) => {
    await enterGame(page);

    const canvas = page.locator("canvas");
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    // Not visible at normal zoom
    await expect(page.locator(MAP_MODE)).toHaveCount(0);

    // Zoom out far enough to trigger minimap mode (zoom < 0.12)
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;
    await page.mouse.move(cx, cy);
    for (let i = 0; i < 30; i++) {
      await page.mouse.wheel(0, 300);
    }
    await page.waitForTimeout(500);

    await expect(page.locator(MAP_MODE)).toBeVisible();
    await expect(page.locator(MAP_MODE)).toHaveAttribute("title", "Default map");
  });

  test("every map mode is selectable", async ({ page }) => {
    await enterGame(page);

    const canvas = page.locator("canvas");
    const box = await canvas.boundingBox();

    // Zoom out
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;
    await page.mouse.move(cx, cy);
    for (let i = 0; i < 30; i++) {
      await page.mouse.wheel(0, 300);
    }
    await page.waitForTimeout(500);

    // Default is on initially, and each click moves to the next map. Not gated.
    const button = page.locator(MAP_MODE);
    await expect(button).toHaveAttribute("data-mode", "default");
    for (const next of ["strategic", "logistics", "default"]) {
      await button.click();
      await expect(button).toHaveAttribute("data-mode", next);
    }
  });

  test("map mode persists in localStorage", async ({ page }) => {
    await enterGame(page);

    // Set mapMode in localStorage directly
    await page.evaluate(() => localStorage.setItem("mapMode", "strategic"));
    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });

    // Verify localStorage value persists
    const stored = await page.evaluate(() => localStorage.getItem("mapMode"));
    expect(stored).toBe("strategic");
  });
});
