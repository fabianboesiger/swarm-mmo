import { test, expect } from "./helpers/base-test";
import { enterGame } from "./helpers/test-utils";

// The keyboard and mouse list. Before it, most bindings were written down only in one random
// tip per load, and the tips can be switched off for good.
test.describe("Shortcut list", () => {
  test.beforeEach(async ({ page }) => {
    await enterGame(page);
  });

  test("? opens the list and Escape closes it without touching the map", async ({ page }) => {
    await page.keyboard.press("?");
    const list = page.getByTestId("shortcuts");
    await expect(list).toBeVisible();
    await expect(list).toContainText("WASD, or the arrow keys outside map cursor mode");
    await expect(list).toContainText("Escape");

    await page.keyboard.press("Escape");
    await expect(list).toHaveCount(0);
  });

  test("the map button opens it, and typing ? in chat does not", async ({ page }) => {
    await page.getByTestId("btn-shortcuts").click();
    await expect(page.getByTestId("shortcuts")).toBeVisible();
    await page.getByTestId("shortcuts").getByRole("button", { name: "Close" }).click();
    await expect(page.getByTestId("shortcuts")).toHaveCount(0);

    await page.locator("[title='Chat']").click();
    const input = page.getByPlaceholder(/message/i);
    await input.fill("what?");
    await input.press("?");
    await expect(page.getByTestId("shortcuts")).toHaveCount(0);
  });
});
