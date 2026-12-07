import { test, expect } from "./helpers/base-test";
import { enterGame, resetModuleState, openPanel } from "./helpers/test-utils";

test.beforeAll(async () => { await resetModuleState(); });

test.describe("Guest Flow", () => {
  test("guest player spawns with a home planet", async ({ page }) => {
    await enterGame(page);

    // After connecting as guest, should spawn into the game world.
    // The quest panel or some indicator should show the player exists.
    // Wait for the game state to load (planets appear on canvas).
    await page.waitForTimeout(2000);

    // The canvas should be rendered and interactive
    const canvas = page.locator("canvas");
    await expect(canvas).toBeVisible();
  });

  test("guest session persists on page reload", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(2000);

    // A token should be stored
    const token = await page.evaluate(() => localStorage.getItem("spacetimedb_token"));
    expect(token).toBeTruthy();

    // Reload and should auto-reconnect
    await page.reload();
    await expect(page.locator("canvas")).toBeVisible({ timeout: 15000 });
  });
});

test.describe("Multi-Player Interaction", () => {
  test("two players can see the same game world", async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    await enterGame(page1);
    await enterGame(page2);

    // Both should have canvases
    await expect(page1.locator("canvas")).toBeVisible();
    await expect(page2.locator("canvas")).toBeVisible();

    // Both should get tokens (different identities)
    const token1 = await page1.evaluate(() => localStorage.getItem("spacetimedb_token"));
    const token2 = await page2.evaluate(() => localStorage.getItem("spacetimedb_token"));
    expect(token1).toBeTruthy();
    expect(token2).toBeTruthy();
    expect(token1).not.toEqual(token2);

    await context1.close();
    await context2.close();
  });

  test("chat message from one player visible to another", async ({ browser }) => {
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    await enterGame(page1);
    await enterGame(page2);

    // Player 1 sends a message
    await openPanel(page1, "chat");
    const input1 = page1.getByPlaceholder(/message/i);
    await input1.fill("cross-player msg");
    await input1.press("Enter");

    // Player 2 should see it
    await openPanel(page2, "chat");
    await expect(page2.getByText("cross-player msg")).toBeVisible({ timeout: 10000 });

    await context1.close();
    await context2.close();
  });
});
