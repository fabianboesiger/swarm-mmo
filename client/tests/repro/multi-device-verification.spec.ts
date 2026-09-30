import { test, expect } from "../helpers/base-test";
import {
  resetModuleState,
  enterGame,
  readIdentities,
  mockSendCode,
  verifyEmailViaUi,
  isVerified,
} from "../helpers/test-utils";

const TEST_EMAIL = `repro-${Date.now()}@swarm-mmo.com`;

test.describe("Repro: multi-device email verification", () => {
  test.beforeAll(async () => {
    await resetModuleState();
  });

  test("verifying on another device should not force repeated verification on the first device", async ({ page, browser }) => {
    // Device A: fresh guest, verify email
    await enterGame(page, { freshIdentity: true });
    const { primary: aPrimary } = await readIdentities(page);

    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: /Link email/i }).click();
    await mockSendCode(page);
    await verifyEmailViaUi(page, TEST_EMAIL);
    await expect.poll(() => isVerified(aPrimary), { timeout: 10000 }).toBe(true);

    // Device B: fresh guest, recover/verify the same email
    const ctx = await browser.newContext();
    const pageB = await ctx.newPage();
    try {
      await enterGame(pageB, { freshIdentity: true });
      await pageB.locator("[title='Account']").click();
      await pageB.getByRole("button", { name: /Link email/i }).click();
      await mockSendCode(pageB);
      await verifyEmailViaUi(pageB, TEST_EMAIL);

      // After B links the account, A should remain verified on reload.
      await page.reload();
      await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });
      await page.locator("[title='Account']").click();
      const stillVerified = await page.getByText(/verified/i).isVisible({ timeout: 5000 }).catch(() => false);
      expect(stillVerified, "Device A should remain verified after device B links").toBe(true);
    } finally {
      await pageB.evaluate(() => {
        const cleanup = (window as unknown as { __cleanupSpacetimeDb?: () => void }).__cleanupSpacetimeDb;
        if (cleanup) cleanup();
      }).catch(() => {});
      await ctx.close();
    }
  });
});
