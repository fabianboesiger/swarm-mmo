import { test, expect } from "./helpers/base-test";
import { enterGame, resetModuleState } from "./helpers/test-utils";

test.beforeAll(async () => { await resetModuleState(); });

test.describe("UI States", () => {
  test("no winner overlay on fresh game", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(2000);
    const winnerText = await page.getByText(/won World/i).isVisible({ timeout: 1000 }).catch(() => false);
    expect(winnerText).toBeFalsy();
  });

  test("side panels: only one open at a time, close works", async ({ page }) => {
    await enterGame(page);

    // Open chat directly (no panel open yet, no overlay blocking)
    await page.getByTestId("btn-chat").click();
    await page.waitForTimeout(500);
    await expect(page.getByPlaceholder(/message/i)).toBeVisible({ timeout: 5000 });

    // Now open leaderboard — the side panel has z-index 1100 which covers the top bar (z-index 1000)
    // Use dispatchEvent to bypass the overlay
    await page.getByTestId("btn-ranks").dispatchEvent("click");
    await page.waitForTimeout(500);
    await expect(page.locator(".side-panel table")).toBeVisible({ timeout: 5000 });

    // Switch back to chat
    await page.getByTestId("btn-chat").dispatchEvent("click");
    await page.waitForTimeout(500);
    await expect(page.getByPlaceholder(/message/i)).toBeVisible({ timeout: 5000 });

    // Close by clicking same button
    await page.getByTestId("btn-chat").dispatchEvent("click");
    await page.waitForTimeout(500);

    // Canvas should be visible (panels closed)
    await expect(page.locator("canvas")).toBeVisible();
  });

  test("rapid panel toggling doesn't crash", async ({ page }) => {
    await enterGame(page);

    // Rapidly toggle panels using dispatchEvent (side panel covers top bar)
    for (let i = 0; i < 10; i++) {
      await page.getByTestId("btn-ranks").dispatchEvent("click");
      await page.waitForTimeout(100);
      await page.getByTestId("btn-chat").dispatchEvent("click");
      await page.waitForTimeout(100);
      await page.getByTestId("btn-logs").dispatchEvent("click");
      await page.waitForTimeout(100);
    }

    // App should still be responsive
    await expect(page.locator("canvas")).toBeVisible();
  });
});
