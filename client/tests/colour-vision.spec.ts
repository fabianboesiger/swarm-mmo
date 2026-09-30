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

  test("recolours the panels' status colours live and after a reload", async ({ page }) => {
    await enterGame(page);
    const rootVar = (name: string) =>
      page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);

    await page.getByTestId("btn-account").click();
    // The Log out button turns the danger colour on hover: a real panel element reading
    // TONE_DANGER, so this covers the CSS-variable path end to end.
    const logOut = page.getByRole("button", { name: "Log out" }).first();
    await logOut.hover();
    await expect(logOut).toHaveCSS("color", "rgb(255, 68, 68)");

    await page.getByTestId("colour-vision").selectOption("protanDeutan");
    expect(await rootVar("--c-danger")).toBe("#e83030");
    expect(await rootVar("--c-success")).toBe("#b2fff9");
    await logOut.hover();
    await expect(logOut).toHaveCSS("color", "rgb(232, 48, 48)");

    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });
    expect(await rootVar("--c-danger")).toBe("#e83030");
  });
});
