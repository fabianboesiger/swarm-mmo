import { test, expect } from "./helpers/base-test";
import { enterGame, resetModuleState } from "./helpers/test-utils";

test.beforeAll(async () => { await resetModuleState(); });

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
// Narrower than useViewport's PHONE_MAX_WIDTH (600), which is what gates the popup.
const PHONE_VIEWPORT = { width: 390, height: 844 };

async function dispatchBeforeInstallPrompt(page: import("@playwright/test").Page) {
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: string }>;
    };
    e.prompt = async () => {
      (window as unknown as { __promptCalled?: boolean }).__promptCalled = true;
    };
    e.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(e);
  });
}

test.describe("Install prompt popup on a phone", () => {
  test.use({ viewport: PHONE_VIEWPORT });

  test("hidden without an install route, even on a phone", async ({ page }) => {
    await enterGame(page, { showInstallPrompt: true });
    // Headless Chromium never fires beforeinstallprompt on its own.
    await expect(page.getByTestId("install-prompt-panel")).toHaveCount(0);
  });

  test("shows once beforeinstallprompt fires, and Install triggers the native prompt", async ({ page }) => {
    await enterGame(page, { showInstallPrompt: true });
    await dispatchBeforeInstallPrompt(page);

    const panel = page.getByTestId("install-prompt-panel");
    await expect(panel).toBeVisible({ timeout: 5000 });

    await page.getByTestId("install-prompt-install").click();

    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __promptCalled?: boolean }).__promptCalled))
      .toBe(true);

    // Install() resolves once userChoice settles, and the panel closes itself either way.
    await expect(panel).toBeHidden();
  });

  test("Close dismisses it for this load, and it returns on the next", async ({ page }) => {
    await enterGame(page, { showInstallPrompt: true });
    await dispatchBeforeInstallPrompt(page);

    await expect(page.getByTestId("install-prompt-panel")).toBeVisible({ timeout: 5000 });
    await page.getByTestId("install-prompt-close").click();
    await expect(page.getByTestId("install-prompt-panel")).toBeHidden();

    await page.reload();
    await dispatchBeforeInstallPrompt(page);
    await expect(page.getByTestId("install-prompt-panel")).toBeVisible({ timeout: 15000 });
  });

  test("Don't show again survives a reload", async ({ page }) => {
    await enterGame(page, { showInstallPrompt: true });
    await dispatchBeforeInstallPrompt(page);

    await expect(page.getByTestId("install-prompt-panel")).toBeVisible({ timeout: 5000 });
    await page.getByTestId("install-prompt-hide").click();
    await expect(page.getByTestId("install-prompt-panel")).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem("swarm_install_prompt_hidden"))).toBe("1");

    await page.reload();
    await dispatchBeforeInstallPrompt(page);
    await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });
    await expect(page.getByTestId("install-prompt-panel")).toBeHidden();
  });

  test("enterGame suppresses it by default", async ({ page }) => {
    await enterGame(page);
    await dispatchBeforeInstallPrompt(page);
    await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });
    await expect(page.getByTestId("install-prompt-panel")).toBeHidden();
  });
});

test.describe("Install prompt popup on iOS", () => {
  test.use({ viewport: PHONE_VIEWPORT, userAgent: IPHONE_UA });

  test("shows the manual instructions instead of an install button", async ({ page }) => {
    await enterGame(page, { showInstallPrompt: true });

    const panel = page.getByTestId("install-prompt-panel");
    await expect(panel).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("install-prompt-install")).toHaveCount(0);
    await expect(page.getByText(/Add to Home Screen/i)).toBeVisible();
  });
});

test.describe("Install prompt popup on desktop", () => {
  test("hidden regardless of install route, since the viewport is not a phone", async ({ page }) => {
    await enterGame(page, { showInstallPrompt: true });
    await dispatchBeforeInstallPrompt(page);
    await expect(page.getByTestId("install-prompt-panel")).toHaveCount(0);
  });
});
