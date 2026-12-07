// The redesigned HUD on a phone on its side: navigation as a rail down the right edge, the
// goal beside the resources, panels as a column left of the rail, and the 44 px floor.
import { test, expect } from "./helpers/base-test";
import { enterGame } from "./helpers/test-utils";
import { undersizedControls, undersizedText } from "./helpers/onboarding";

test.describe("phone on its side", () => {
  test("the navigation is a rail on the right and the goal shares the top row", async ({ page }) => {
    await enterGame(page, { freshIdentity: true, freshPlayer: true });
    const view = page.viewportSize()!;
    const rail = (await page.getByRole("navigation", { name: /main/i }).boundingBox())!;
    expect(rail.x + rail.width).toBeGreaterThanOrEqual(view.width - 1);
    expect(rail.height).toBeGreaterThan(view.height * 0.9);
    const goal = (await page.getByTestId("quest-panel").boundingBox())!;
    const resources = (await page.getByTestId("resource-bar").boundingBox())!;
    expect(Math.abs(goal.y - resources.y), "the goal is not on the resources' row").toBeLessThan(12);
    expect(await undersizedControls(page)).toEqual([]);
    expect(await undersizedText(page)).toEqual([]);
  });

  test("a panel opens left of the rail and closes", async ({ page }) => {
    await enterGame(page);
    await page.getByTestId("btn-ranks").tap();
    const panel = page.locator(".side-panel");
    await expect(panel).toBeVisible();
    const rail = (await page.getByRole("navigation", { name: /main/i }).boundingBox())!;
    const box = (await panel.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(rail.x + 1);
    expect(await undersizedControls(page)).toEqual([]);
    await page.getByTestId("panel-close").tap();
    await expect(panel).toHaveCount(0);
  });
});
