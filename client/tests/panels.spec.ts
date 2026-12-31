import { test, expect } from "./helpers/base-test";
import { enterGame, focusPlayer } from "./helpers/test-utils";

test.describe("Top Bar and Panels", () => {
  test.beforeEach(async ({ page }) => {
    await enterGame(page);
  });

  test("top bar is visible with action buttons", async ({ page }) => {
    // The top bar should have clickable icons/buttons
    await expect(page.getByTestId("btn-ranks")).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId("btn-chat")).toBeVisible();
    await expect(page.getByTestId("btn-logs")).toBeVisible();
  });

  test("leaderboard panel opens and closes", async ({ page }) => {
    await page.getByTestId("btn-ranks").click();
    // Panel should be visible with its heading and the Players/Clans tabs.
    // Scoped to .side-panel: the top-bar button carries its own "Ranks" label.
    const panel = page.locator(".side-panel", { hasText: "Leaderboard" });
    await expect(panel.getByRole("tab", { name: "Players" })).toBeVisible({ timeout: 5000 });
    await expect(panel.getByRole("tab", { name: "Clans" })).toBeVisible();

    // The panel starts below the top bar, so the button that opened it stays clickable.
    await page.getByTestId("btn-ranks").click();
    await expect(panel).toBeHidden();
  });

  test("a top-bar button switches panels while one is open", async ({ page }) => {
    await page.getByTestId("btn-ranks").click();
    await expect(page.locator(".side-panel", { hasText: "Leaderboard" })).toBeVisible();
    await page.getByTestId("btn-chat").click();
    await expect(page.getByPlaceholder(/message/i)).toBeVisible();
    await expect(page.locator(".side-panel", { hasText: "Leaderboard" })).toHaveCount(0);
  });

  test("Escape closes a side panel and keeps the map selection", async ({ page }) => {
    // Select the home planet through its radial menu.
    await focusPlayer(page);
    await page.waitForTimeout(500);
    const box = (await page.locator("canvas").boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.getByRole("menuitemcheckbox", { name: "Select", exact: true }).click();
    await expect(page.getByText("1 planet selected")).toBeVisible();

    await page.getByTestId("btn-logs").click();
    const panel = page.locator(".side-panel", { hasText: "No logs yet" });
    await expect(panel).toBeVisible();

    // One Escape takes the panel, and only the panel.
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
    await expect(page.getByText("1 planet selected")).toBeVisible();
  });

  test("chat panel opens and has message input", async ({ page }) => {
    await page.getByTestId("btn-chat").click();
    await expect(page.getByPlaceholder(/message/i)).toBeVisible({ timeout: 5000 });
  });

  test("logs panel opens", async ({ page }) => {
    await page.getByTestId("btn-logs").click();
    // Should show some logs panel content
    await expect(page.getByText('No logs yet')).toBeVisible({ timeout: 5000 });
  });

  test("Help links to the full wiki in a new tab", async ({ context, page }) => {
    // Help opens an in-game panel; its footer link opens the SEO wiki (/wiki) in a new
    // tab. Vite proxies /wiki to the Express server in dev.
    await page.getByTestId("btn-help").click();
    const popupPromise = context.waitForEvent("page");
    await page.getByTestId("help-wiki").click();
    const popup = await popupPromise;
    // The tab reports about:blank until its first navigation commits.
    await popup.waitForURL(/\/wiki/);
    await expect(popup.getByRole("heading", { name: "Swarm MMO Wiki" })).toBeVisible({ timeout: 5000 });
    await popup.close();
  });
});
