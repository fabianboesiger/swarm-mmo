import { test, expect, type Page } from "./helpers/base-test";
import { enterGame } from "./helpers/test-utils";

// The browser's own Translator and LanguageDetector, replaced with a fake: the real ones
// need a downloaded model, and whether the bundled Chromium has them at all is not ours to
// decide. The fake calls anything containing "Hallo" German and translates by tagging.
// Setting `__blockCreate` makes it refuse to create a translator, the way Chrome refuses a
// model download that did not follow a click.
async function stubTranslation(page: Page) {
  await page.addInitScript(() => {
    const define = (name: string, value: unknown) =>
      Object.defineProperty(window, name, { value, configurable: true, writable: true });
    define("LanguageDetector", {
      create: async () => ({
        detect: async (text: string) => [
          { detectedLanguage: text.includes("Hallo") ? "de" : "en", confidence: 0.99 },
        ],
      }),
    });
    define("Translator", {
      availability: async () => "available",
      create: async (o: { sourceLanguage: string; targetLanguage: string }) => {
        if ((window as unknown as { __blockCreate?: boolean }).__blockCreate) {
          throw new DOMException("Requires a user gesture", "NotAllowedError");
        }
        return {
          translate: async (text: string) => `[${o.sourceLanguage}>${o.targetLanguage}] ${text}`,
        };
      },
    });
  });
}

async function removeTranslation(page: Page) {
  await page.addInitScript(() => {
    for (const name of ["Translator", "LanguageDetector"]) {
      try {
        delete (window as unknown as Record<string, unknown>)[name];
      } catch {
        // A non-configurable global stays; the assertion below would then say so.
      }
    }
  });
}

async function openChat(page: Page) {
  await page.locator("[title='Chat']").click();
  await expect(page.getByPlaceholder(/message/i)).toBeVisible({ timeout: 5000 });
}

test.describe("Chat translation", () => {
  test("the switch is not offered without built-in translation", async ({ page }) => {
    await removeTranslation(page);
    await enterGame(page);
    await openChat(page);
    await expect(page.getByTestId("chat-translate-toggle")).toHaveCount(0);
  });

  test("translates other players' messages, with a way back to the original", async ({ browser }) => {
    const tag = Math.random().toString(36).slice(2, 8);
    const german = `Hallo zusammen ${tag}`;

    const readerCtx = await browser.newContext();
    const reader = await readerCtx.newPage();
    await stubTranslation(reader);
    await enterGame(reader);
    await openChat(reader);

    const senderCtx = await browser.newContext();
    const sender = await senderCtx.newPage();
    await enterGame(sender);
    await openChat(sender);
    const input = sender.getByPlaceholder(/message/i);
    await input.fill(german);
    await input.press("Enter");
    await expect(sender.getByText(german)).toBeVisible({ timeout: 10000 });

    // Off by default: the message is shown as written.
    const toggle = reader.getByTestId("chat-translate-toggle");
    await expect(toggle).not.toBeChecked();
    await expect(reader.getByText(german, { exact: true })).toBeVisible({ timeout: 10000 });

    await toggle.check();
    const translated = `[de>en] ${german}`;
    await expect(reader.getByText(translated, { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(reader.getByText("Translated from German")).toBeVisible();

    // The reader's own message is never translated, even if the detector would say German.
    const own = `Hallo von mir ${tag}`;
    const readerInput = reader.getByPlaceholder(/message/i);
    await readerInput.fill(own);
    await readerInput.press("Enter");
    await expect(reader.getByText(own, { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(reader.getByText(`[de>en] ${own}`)).toHaveCount(0);

    // Show original, then back.
    const row = reader.getByText(translated, { exact: true }).locator("..");
    await row.getByTestId("chat-show-original").click();
    await expect(reader.getByText(german, { exact: true })).toBeVisible();
    await expect(reader.getByText(translated, { exact: true })).toHaveCount(0);
    await reader.getByRole("button", { name: "Show translation" }).click();
    await expect(reader.getByText(translated, { exact: true })).toBeVisible();

    // The setting is a browser preference and survives a reload. If the translator cannot
    // be created then, the message stays as written, and the player's next click retries.
    await reader.reload();
    await expect(reader.locator("canvas").first()).toBeVisible({ timeout: 30000 });
    const setBlocked = (blocked: boolean) =>
      reader.evaluate((b) => { (window as unknown as { __blockCreate?: boolean }).__blockCreate = b; }, blocked);
    await setBlocked(true);
    await openChat(reader);
    await expect(reader.getByTestId("chat-translate-toggle")).toBeChecked();
    await expect(reader.getByText(german, { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(reader.getByText(translated, { exact: true })).toHaveCount(0);
    await setBlocked(false);
    await reader.getByRole("log").click({ position: { x: 5, y: 5 } });
    await expect(reader.getByText(translated, { exact: true })).toBeVisible({ timeout: 10000 });

    await senderCtx.close();
    await readerCtx.close();
  });
});
