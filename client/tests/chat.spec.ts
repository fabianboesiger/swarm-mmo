import { test, expect } from "./helpers/base-test";
import { enterGame, querySql, openPanel } from "./helpers/test-utils";

test.describe("Chat", () => {
  test("unread dot appears while the chat panel is closed", async ({ browser }) => {
    // The backlog is only subscribed while the panel is open, so the dot has to come from
    // the `chat_head` row instead. A reader with the panel closed holds no messages at all,
    // and this is the regression that would make their dot silently stop appearing.
    const readerCtx = await browser.newContext();
    const reader = await readerCtx.newPage();
    await enterGame(reader);
    // Earlier specs may have left global chat non-empty, which shows a fresh guest the dot
    // at once. Opening and closing the panel marks it seen, so the dot asserted below can
    // only come from the message this test sends.
    await openPanel(reader, "chat");
    await expect(reader.getByPlaceholder(/message/i)).toBeVisible({ timeout: 5000 });
    // Seen only once the backlog has loaded, so not closed before that.
    await expect(reader.getByTestId("chat-unread")).toHaveCount(0, { timeout: 15000 });
    await reader.keyboard.press("Escape");
    await expect(reader.getByPlaceholder(/message/i)).toHaveCount(0);
    await expect(reader.getByTestId("chat-unread")).toHaveCount(0);

    const senderCtx = await browser.newContext();
    const sender = await senderCtx.newPage();
    await enterGame(sender);
    await openPanel(sender, "chat");
    const input = sender.getByPlaceholder(/message/i);
    await expect(input).toBeVisible({ timeout: 5000 });
    await input.fill("ping from a stranger");
    await input.press("Enter");
    await expect(sender.getByText("ping from a stranger")).toBeVisible({ timeout: 10000 });

    await expect(reader.getByTestId("chat-unread")).toHaveCount(1, { timeout: 10000 });

    // The head row is the whole mechanism, so assert it directly too: a reader seeing the
    // dot while this table were empty would mean the dot came from somewhere else.
    const head = await querySql("SELECT latest_message_id FROM chat_head");
    expect(head.length).toBe(1);

    await senderCtx.close();
    await readerCtx.close();
  });

  test("can send a chat message", async ({ page }) => {
    await enterGame(page);

    // Open chat panel
    await openPanel(page, "chat");
    const input = page.getByPlaceholder(/message/i);
    await expect(input).toBeVisible({ timeout: 5000 });

    // Type and send a message
    await input.fill("hello from e2e test");
    await input.press("Enter");

    // The message should appear in the chat
    await expect(page.getByText("hello from e2e test")).toBeVisible({ timeout: 10000 });
  });

  test("slurs are masked before the message is stored", async ({ page }) => {
    await enterGame(page);

    await openPanel(page, "chat");
    const input = page.getByPlaceholder(/message/i);
    await expect(input).toBeVisible({ timeout: 5000 });
    await input.fill("you are a bitch");
    await input.press("Enter");

    await expect(page.getByText("you are a b****")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/bitch/)).toHaveCount(0);
    // Masked on the server, so no client ever receives the word.
    const rows = await querySql("SELECT content FROM chat_message");
    expect(JSON.stringify(rows)).not.toContain("bitch");
  });

  test("normal words and mild swearing are not masked", async ({ page }) => {
    await enterGame(page);

    await openPanel(page, "chat");
    const input = page.getByPlaceholder(/message/i);
    await expect(input).toBeVisible({ timeout: 5000 });
    // Matched "theass" across the space and quote before the filter went per word.
    const text = 'what the hell does the "Assault" upgrade do';
    await input.fill(text);
    await input.press("Enter");

    await expect(page.getByText(text)).toBeVisible({ timeout: 10000 });
  });

  test("a clean message keeps its accents", async ({ page }) => {
    await enterGame(page);

    await openPanel(page, "chat");
    const input = page.getByPlaceholder(/message/i);
    await expect(input).toBeVisible({ timeout: 5000 });
    await input.fill("Grüezi mitenand");
    await input.press("Enter");

    await expect(page.getByText("Grüezi mitenand")).toBeVisible({ timeout: 10000 });
  });

  test("chat messages persist across panel toggles", async ({ page }) => {
    await enterGame(page);

    await openPanel(page, "chat");
    const input = page.getByPlaceholder(/message/i);
    await input.fill("persistent msg");
    await input.press("Enter");
    await expect(page.getByText("persistent msg")).toBeVisible({ timeout: 10000 });

    // Close and reopen using dispatchEvent (side panel z-index covers top bar)
    await page.getByTestId("btn-chat").dispatchEvent("click");
    await page.waitForTimeout(300);
    await page.getByTestId("btn-chat").dispatchEvent("click");

    await expect(page.getByText("persistent msg")).toBeVisible({ timeout: 5000 });
  });
});
