import { test, expect } from "./helpers/base-test";
import { enterGame } from "./helpers/test-utils";

/**
 * The Colour vision setting in the Account panel: a browser preference, so the whole
 * contract is the select and its localStorage key. Which colours each mode produces is
 * pinned by colourVision.test.ts.
 */
test.describe("Colour vision setting", () => {
  test("persists a mode across a reload, and Default clears it", async ({ page }) => {
    await enterGame(page);

    await page.getByTestId("btn-account").click();
    const select = page.getByTestId("colour-vision");
    await expect(select).toHaveValue("default");

    await select.selectOption("tritan");
    expect(await page.evaluate(() => localStorage.getItem("swarm_colour_vision"))).toBe("tritan");

    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });
    await page.getByTestId("btn-account").click();
    await expect(page.getByTestId("colour-vision")).toHaveValue("tritan");

    await page.getByTestId("colour-vision").selectOption("default");
    expect(await page.evaluate(() => localStorage.getItem("swarm_colour_vision"))).toBeNull();
  });

  test("treats an unknown stored value as Default", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("swarm_colour_vision", "sepia"));
    await enterGame(page);

    await page.getByTestId("btn-account").click();
    await expect(page.getByTestId("colour-vision")).toHaveValue("default");
  });
});
