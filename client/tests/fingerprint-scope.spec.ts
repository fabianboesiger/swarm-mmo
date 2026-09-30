import { test, expect, type Page } from "./helpers/base-test";
import {
  mockSendCode,
  readIdentities,
  resetModuleState,
  suppressTips,
  verifyEmailViaUi,
  waitForSpawnableWorld,
} from "./helpers/test-utils";
import { querySqlAsOwner } from "./helpers/db";

/**
 * Who gets fingerprinted: guests, and nobody else.
 *
 * The device fingerprint exists to cap guest creation per device. A verified address is the
 * proof of identity that makes the cap unnecessary, so a verified account must never hold a
 * fingerprint row: none is recorded for an account created with a verified address, and the
 * rows a guest held are dropped when it verifies or logs into an account. Before this the
 * server recorded the fingerprint on every spawn regardless, and re-pointed a discarded
 * guest's rows at the account it logged into, so verified accounts accumulated devices.
 *
 * `guest_fingerprint` is private, hence `querySqlAsOwner`.
 */

test.beforeAll(async () => { await resetModuleState(); });

/** A fingerprint of this device, stable across reloads within one context. */
async function withFingerprint(page: Page): Promise<string> {
  const fp = "test" + Array.from({ length: 28 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  await page.addInitScript((value) => {
    (window as unknown as { __testFingerprint?: string }).__testFingerprint = value;
  }, fp);
  await suppressTips(page);
  return fp;
}

async function play(page: Page) {
  const playBtn = page.getByTestId("play");
  if (await playBtn.isVisible({ timeout: 5000 }).catch(() => false)) await playBtn.click();
  await page.locator("canvas").waitFor({ state: "visible", timeout: 25000 });
}

async function freshGuest(page: Page): Promise<{ fp: string; primary: string }> {
  const fp = await withFingerprint(page);
  await waitForSpawnableWorld();
  await page.goto("/");
  await play(page);
  const { primary } = await readIdentities(page);
  expect(primary, "no identity after entering the game").toBeTruthy();
  return { fp, primary };
}

/** Fingerprint rows for `identity` and for `fp`, so a failure names which one is stale. */
async function fingerprintRows(identity: string, fp: string) {
  const byIdentity = await querySqlAsOwner(
    `SELECT fingerprint FROM guest_fingerprint WHERE identity = x'${identity}'`,
  );
  const byFingerprint = await querySqlAsOwner(
    `SELECT identity FROM guest_fingerprint WHERE fingerprint = '${fp}'`,
  );
  return { byIdentity, byFingerprint };
}

async function linkEmailFromPanel(page: Page, email: string) {
  await mockSendCode(page);
  await page.locator("[title='Account']").click();
  await page.getByRole("button", { name: "Link email" }).click();
  await verifyEmailViaUi(page, email);
}

test.describe("Fingerprinting is for guests", () => {
  test("a guest is fingerprinted, and stops being once it verifies an address", async ({ page }) => {
    const { fp, primary } = await freshGuest(page);

    // The guest holds its device. This is the cap doing its job, and the control for the
    // deletions below: without it a passing test could mean the row was never written.
    await expect.poll(async () => (await fingerprintRows(primary, fp)).byFingerprint.length, { timeout: 10000 })
      .toBe(1);

    await linkEmailFromPanel(page, `verifies-${Date.now()}@swarm-mmo.com`);
    await expect(page.getByText("Verified")).toBeVisible({ timeout: 10000 });

    await expect.poll(async () => {
      const rows = await fingerprintRows(primary, fp);
      return rows.byIdentity.length + rows.byFingerprint.length;
    }, { timeout: 10000, message: "a verified account still holds a fingerprint" }).toBe(0);
  });

  test("an account created with a verified address is never fingerprinted", async ({ page }) => {
    const fp = await withFingerprint(page);
    await waitForSpawnableWorld();
    await page.goto("/play?login=1");
    await mockSendCode(page);
    await page.getByPlaceholder("email@example.com").waitFor({ state: "visible", timeout: 20000 });
    await verifyEmailViaUi(page, `preplay-fp-${Date.now()}@swarm-mmo.com`);
    await page.locator("canvas").waitFor({ state: "visible", timeout: 30000 });
    const { primary } = await readIdentities(page);

    const rows = await fingerprintRows(primary, fp);
    expect(rows.byIdentity.length, "a verified account was fingerprinted at creation").toBe(0);
    expect(rows.byFingerprint.length, "the device was recorded against a verified account").toBe(0);

    // A reload resumes through the stored token and must not record one either.
    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 25000 });
    expect((await fingerprintRows(primary, fp)).byFingerprint.length).toBe(0);
  });

  test("a guest that logs into an account is forgotten rather than re-pointed at it", async ({ page, browser }) => {
    test.setTimeout(120_000);
    const email = `owner-${Date.now()}@swarm-mmo.com`;

    // Device A: the account.
    const { primary: account } = await freshGuest(page);
    await linkEmailFromPanel(page, email);
    await expect(page.getByText("Verified")).toBeVisible({ timeout: 10000 });

    // Device B: a guest, fingerprinted, that then logs into A's account.
    const ctx = await browser.newContext();
    const pageB = await ctx.newPage();
    try {
      const { fp: fpB, primary: guestB } = await freshGuest(pageB);
      await expect.poll(async () => (await fingerprintRows(guestB, fpB)).byFingerprint.length, { timeout: 10000 })
        .toBe(1);

      await linkEmailFromPanel(pageB, email);
      await expect.poll(async () => (await readIdentities(pageB)).primary, { timeout: 25_000 }).toBe(account);

      // Neither the discarded guest nor the account it joined holds B's device.
      await expect.poll(async () => {
        const forGuest = await fingerprintRows(guestB, fpB);
        const forAccount = await fingerprintRows(account, fpB);
        return forGuest.byIdentity.length + forGuest.byFingerprint.length + forAccount.byIdentity.length;
      }, { timeout: 10000, message: "the discarded guest's fingerprint survived the login" }).toBe(0);
    } finally {
      await pageB.evaluate(() => {
        const cleanup = (window as unknown as { __cleanupSpacetimeDb?: () => void }).__cleanupSpacetimeDb;
        if (cleanup) cleanup();
      }).catch(() => {});
      await ctx.close();
    }
  });
});
