import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, enterGameVerified, resetModuleState, openPanel } from "./helpers/test-utils";

test.beforeAll(async () => { await resetModuleState(); });

/**
 * Create a clan and wait until this client knows it is in one: the create form goes away
 * once this client has its own `clan_member` row, which is also what puts the clan's chat
 * in the panel.
 */
async function createClan(page: Page, name: string) {
  await openPanel(page, "clan");
  const panel = page.locator(".side-panel");
  await panel.getByPlaceholder("Clan name").fill(name);
  await panel.getByRole("button", { name: "Create clan" }).click();
  await expect(panel.getByPlaceholder("Clan name")).toHaveCount(0, { timeout: 15000 });
}

/** The clan's chat, which sits in the Clan panel beside its members. */
async function openClanChat(page: Page) {
  await openPanel(page, "clan");
  const panel = page.locator(".side-panel");
  await expect(panel.getByPlaceholder("Message your clan…")).toBeVisible({ timeout: 10000 });
  return panel;
}

test.describe("Clan Chat", () => {
  test("the chat panel is global chat only, with no channel tabs", async ({ page }) => {
    await enterGame(page);

    await openPanel(page, "chat");
    const panel = page.locator(".side-panel");
    await expect(panel.getByPlaceholder("Type a message…")).toBeVisible({ timeout: 5000 });
    await expect(panel.locator(".side-panel-body [role=tablist]")).toHaveCount(0);
    await expect(panel.getByPlaceholder("Message your clan…")).toHaveCount(0);
  });

  test("a player without a clan sees no clan chat in the clan panel", async ({ page }) => {
    await enterGame(page);

    await openPanel(page, "clan");
    const panel = page.locator(".side-panel");
    await expect(panel.getByRole("heading", { name: "Clan" })).toBeVisible({ timeout: 5000 });
    await expect(panel.getByTestId("clan-chat")).toHaveCount(0);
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

    // Over to global chat. Its placeholder is what says the panel has switched, so waiting
    // on it stops the negative assertion below from passing against the clan panel.
    await openPanel(page, "chat");
    await expect(panel.getByPlaceholder("Type a message…")).toBeVisible({ timeout: 5000 });

    await expect(page.getByText("secret clan msg")).not.toBeVisible();

    await ctx.close();
  });
});
