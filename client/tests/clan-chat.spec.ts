import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, enterGameVerified, resetModuleState, openPanel } from "./helpers/test-utils";

test.beforeAll(async () => { await resetModuleState(); });

/**
 * Create a clan and wait until this client knows it is in one.
 *
 * The wait is the point. `ClanPanel` renders the create form only while the player has no
 * clan, so the form going away is this client having received its own `clan_member` row —
 * the same row the chat panel's Clan tab is gated on. Waiting on a fixed delay instead
 * meant the tab could still be disabled when the test clicked it, and a click that lands
 * on a disabled tab is not retried: the clan input then never appeared and the test sat
 * there until its budget ran out.
 */
async function createClan(page: Page, name: string) {
  await openPanel(page, "clan");
  const panel = page.locator(".side-panel");
  await panel.getByPlaceholder("Clan name").fill(name);
  await panel.getByRole("button", { name: "Create clan" }).click();
  await expect(panel.getByPlaceholder("Clan name")).toHaveCount(0, { timeout: 15000 });
}

/** Close whatever panel is open, open the chat panel and switch it to the clan tab. */
async function openClanChat(page: Page) {
  await page.locator(".side-panel button[aria-label='Close']").click();
  await openPanel(page, "chat");
  const panel = page.locator(".side-panel");
  // The chat panel is up once its tabs are, which is what makes the click below land on
  // the tab rather than on whatever the previous panel had at those coordinates.
  await expect(panel.getByRole("tab", { name: "Global" })).toBeVisible({ timeout: 10000 });
  await panel.getByRole("tab", { name: "Clan" }).and(page.locator(":not([data-testid='btn-clan'])")).click();
  await expect(panel.getByPlaceholder("Message your clan…")).toBeVisible({ timeout: 10000 });
  return panel;
}

test.describe("Clan Chat", () => {
  test("chat panel has Global and Clan tabs", async ({ page }) => {
    await enterGame(page);

    await openPanel(page, "chat");
    const panel = page.locator(".side-panel");
    await expect(panel.getByRole("tab", { name: "Global" })).toBeVisible({ timeout: 5000 });
    await expect(panel.getByRole("tab", { name: "Clan" }).and(page.locator(":not([data-testid='btn-clan'])"))).toBeVisible({ timeout: 5000 });
  });

  test("the clan tab explains itself when not in a clan", async ({ page }) => {
    await enterGame(page);

    await openPanel(page, "chat");
    const panel = page.locator(".side-panel");
    await panel.getByRole("tab", { name: "Clan" }).and(page.locator(":not([data-testid='btn-clan'])")).click();

    // The tab opens, and says why it is empty; its input stays disabled.
    await expect(panel.getByText("Join a clan to use clan chat")).toBeVisible({ timeout: 5000 });
    await expect(panel.getByPlaceholder("Message your clan…")).toBeDisabled();
  });

  test("can send clan chat message after creating a clan", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    // Founding a clan requires a verified account; see CLAUDE.md's guest-account rules.
    await enterGameVerified(page);
    await createClan(page, "ChatClan");
    const panel = await openClanChat(page);

    const input = panel.getByPlaceholder("Message your clan…");
    await input.fill("hello clan");
    await input.press("Enter");

    await expect(page.getByText("hello clan")).toBeVisible({ timeout: 10000 });

    await ctx.close();
  });

  test("slurs in clan chat are masked", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    await enterGameVerified(page);
    await createClan(page, "PoliteClan");
    const panel = await openClanChat(page);

    const input = panel.getByPlaceholder("Message your clan…");
    await input.fill("shut up retard");
    await input.press("Enter");

    // How much of the word is masked depends on its severity, so only the mask is asserted.
    await expect(panel.getByText(/^shut up \S?\*{3,}$/)).toBeVisible({ timeout: 10000 });
    await expect(panel.getByText(/retard/)).toHaveCount(0);

    await ctx.close();
  });

  test("clan chat messages are not visible in global chat", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    // Founding a clan requires a verified account; see CLAUDE.md's guest-account rules.
    await enterGameVerified(page);
    await createClan(page, "SecretClan");
    const panel = await openClanChat(page);

    const clanInput = panel.getByPlaceholder("Message your clan…");
    await clanInput.fill("secret clan msg");
    await clanInput.press("Enter");
    await expect(page.getByText("secret clan msg")).toBeVisible({ timeout: 10000 });

    // Switch to global tab. The placeholder is what says which tab is showing, so waiting
    // on it is what stops the negative assertion below from passing before the switch has
    // rendered \u2014 which it would do against the clan tab it was meant to have left.
    await panel.getByRole("tab", { name: "Global" }).click();
    await expect(panel.getByPlaceholder("Type a message…")).toBeVisible({ timeout: 5000 });

    await expect(page.getByText("secret clan msg")).not.toBeVisible();

    await ctx.close();
  });
});
