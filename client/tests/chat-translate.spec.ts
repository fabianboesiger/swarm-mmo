import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, openPanel } from "./helpers/test-utils";

// The browser's own Translator and LanguageDetector, replaced with a fake: the real ones
// need a downloaded model, and whether the bundled Chromium has them at all is not ours to
// decide. The fake calls anything containing "Hallo" German and translates by tagging.
//
// It refuses the way Chrome does: a pair is "downloadable" until it has been created once,
// and creating a downloadable pair throws NotAllowedError unless the page has a live user
// activation (a real Playwright click provides one). Downloaded pairs are remembered in
// localStorage, like Chrome keeps its models across reloads.
async function stubTranslation(page: Page) {
  await page.addInitScript(() => {
    const define = (name: string, value: unknown) =>
      Object.defineProperty(window, name, { value, configurable: true, writable: true });
    const KEY = "__stubTranslationModels";
    const models = (): string[] => JSON.parse(localStorage.getItem(KEY) ?? "[]");
    define("LanguageDetector", {
      availability: async () => "available",
      create: async () => ({
        detect: async (text: string) => [
          { detectedLanguage: text.includes("Hallo") ? "de" : "en", confidence: 0.99 },
        ],
      }),
    });
    define("Translator", {
      availability: async (o: { sourceLanguage: string; targetLanguage: string }) =>
        models().includes(`${o.sourceLanguage}>${o.targetLanguage}`) ? "available" : "downloadable",
      create: (o: { sourceLanguage: string; targetLanguage: string; monitor?: (m: EventTarget) => void }) => {
        const pair = `${o.sourceLanguage}>${o.targetLanguage}`;
        if (!models().includes(pair)) {
          if (!navigator.userActivation.isActive) {
            return Promise.reject(new DOMException(
              'Requires a user gesture when availability is "downloading" or "downloadable".',
              "NotAllowedError",
            ));
          }
          const monitor = new EventTarget();
          o.monitor?.(monitor);
          localStorage.setItem(KEY, JSON.stringify([...models(), pair]));
          monitor.dispatchEvent(Object.assign(new Event("downloadprogress"), { loaded: 1 }));
        }
        return Promise.resolve({
          translate: async (text: string) => `[${o.sourceLanguage}>${o.targetLanguage}] ${text}`,
        });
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
  await openPanel(page, "chat");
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
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(reader.getByText(german, { exact: true })).toBeVisible({ timeout: 10000 });

    // Switching on cannot fetch the model by itself: the browser only downloads one in
    // answer to a click, and which one is needed is known only after detection. The message
    // stays as written and the panel offers the download.
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    const download = reader.getByTestId("chat-translate-download");
    await expect(download).toBeVisible({ timeout: 10000 });
    await expect(reader.getByText(/Translating from German needs a one-time download/)).toBeVisible();
    await expect(reader.getByText(german, { exact: true })).toBeVisible();
    await download.click();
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

    // The setting and the downloaded model both survive a reload: the message is translated
    // again with no click at all.
    await reader.reload();
    await expect(reader.locator("canvas").first()).toBeVisible({ timeout: 30000 });
    await openChat(reader);
    await expect(reader.getByTestId("chat-translate-toggle")).toHaveAttribute("aria-pressed", "true");
    await expect(reader.getByText(translated, { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(reader.getByTestId("chat-translate-download")).toHaveCount(0);

    await senderCtx.close();
    await readerCtx.close();
  });
});
