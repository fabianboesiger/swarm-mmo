import { test, expect } from "./helpers/base-test";
import { enterGame } from "./helpers/test-utils";
import { expectInsideViewport, overlaps } from "./helpers/layout";

/**
 * A phone on its side (the `landscape` project: Pixel 7 landscape, about 863x340). It is
 * wider than the phone breakpoint, so before the phone layout also covered short
 * touchscreens it got the desktop chrome: a 400px side panel, the quest checklist open,
 * and six map buttons stacked taller than the screen.
 */
test.describe("landscape phone layout", () => {
  test("a side panel opens full width", async ({ page }) => {
    await enterGame(page);
    await page.getByTestId("btn-ranks").tap();
    const panel = page.locator(".side-panel");
    await expect(panel).toBeVisible();
    const box = (await panel.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(page.viewportSize()!.width - 1);
  });

  test("the quest checklist starts collapsed", async ({ page }) => {
    await enterGame(page, { freshPlayer: true });
    const quests = page.getByTestId("quest-panel");
    await expect(quests).toBeVisible();
    expect((await quests.boundingBox())!.height, "the checklist opened expanded").toBeLessThan(80);
  });

  test("the zoomed-out map controls stay on screen and clear of the top bar", async ({ page }) => {
    await enterGame(page);
    // Zoom out until the map-mode button joins the column: map mode, lines, box select,
    // zoom in, zoom out. A touch device has no cursor button.
    const zoomOut = page.getByTestId("btn-zoom-out");
    for (let i = 0; i < 25; i++) await zoomOut.tap();
    const controls = zoomOut.locator("xpath=..");
    await expect(controls.getByTestId("btn-map-mode")).toBeVisible({ timeout: 5000 });
    await expect(controls.locator("button")).toHaveCount(5);

    const bar = (await page.locator(".nav-scroll").boundingBox())!;
    const buttons = controls.locator("button");
    for (let i = 0; i < (await buttons.count()); i++) {
      await expectInsideViewport(page, buttons.nth(i), `map control ${i}`);
      expect(overlaps((await buttons.nth(i).boundingBox())!, bar), `map control ${i} is under the top bar`).toBe(false);
    }
  });

  test("a confirmation keeps its buttons on the short screen", async ({ page }) => {
    await enterGame(page);
    await page.getByTestId("btn-account").scrollIntoViewIfNeeded();
    await page.getByTestId("btn-account").tap();
    await page.locator(".side-panel").getByRole("button", { name: "Restart" }).tap();
    const confirm = page.getByRole("button", { name: "Confirm restart" });
    await expect(confirm).toBeVisible();
    await expectInsideViewport(page, confirm, "the confirm button");
  });
});
