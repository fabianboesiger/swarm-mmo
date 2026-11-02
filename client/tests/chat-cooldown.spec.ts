import { test, expect, type Page } from "./helpers/base-test";
import { enterGame } from "./helpers/test-utils";
import { CHAT_BURST_MAX } from "../src/balance.generated";

async function openGlobalChat(page: Page) {
  await page.locator("[title='Chat']").click();
  const input = page.getByPlaceholder("Type a message…");
  await expect(input).toBeVisible({ timeout: 10000 });
  return input;
}

test.describe("Chat cooldown", () => {
  // Each case gets its own context, so its own guest and a full chat bucket.
  test("a burst past the limit is refused and the text is put back", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await enterGame(page);
    const input = await openGlobalChat(page);

    const tag = `burst${Date.now() % 100000}`;
    // Fired without waiting in between, so the whole burst lands well inside one regen
    // interval and exactly one message is over the limit.
    for (let i = 0; i <= CHAT_BURST_MAX; i++) {
      await input.fill(`${tag} line ${i}`);
      await input.press("Enter");
    }

    for (let i = 0; i < CHAT_BURST_MAX; i++) {
      await expect(page.getByText(`${tag} line ${i}`, { exact: true })).toBeVisible({ timeout: 10000 });
    }
    await expect(page.getByTestId("toast")).toContainText("Sending too fast", { timeout: 10000 });
    await expect(input).toHaveValue(`${tag} line ${CHAT_BURST_MAX}`);
    await expect(page.getByText(`${tag} line ${CHAT_BURST_MAX}`, { exact: true })).toHaveCount(0);

    await ctx.close();
  });

  test("repeating the previous message is refused", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await enterGame(page);
    const input = await openGlobalChat(page);

    const text = `again${Date.now() % 100000}`;
    await input.fill(text);
    await input.press("Enter");
    await expect(page.getByText(text, { exact: true })).toHaveCount(1, { timeout: 10000 });

    await input.fill(text.toUpperCase());
    await input.press("Enter");
    await expect(page.getByTestId("toast")).toContainText("You just sent that message", { timeout: 10000 });
    await expect(input).toHaveValue(text.toUpperCase());

    await ctx.close();
  });
});
