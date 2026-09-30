import { test, expect, type Page } from "./helpers/base-test";
import {
  getToken,
  mockSendCode,
  querySql,
  readIdentities,
  resetModuleState,
  suppressTips,
  verifyEmailViaUi,
} from "./helpers/test-utils";

/**
 * Losing the stored token, and what the guest gate does about it.
 *
 * The token in localStorage is the only credential a device has. Everything else about an
 * account (the player row, the verified flag, the identity_link aliases) is keyed to the
 * identity that token mints, so a device that arrives without it is a stranger — and since
 * the one-guest-per-device cap landed, a stranger is sent to the email form. That is the
 * "verify your email on every reload" report: the account is intact, the credential is not.
 *
 * Two token-loss regressions are covered here.
 *
 *  - A token that WORKS must not be thrown away because the network was briefly down. Only
 *    SpacetimeDB's explicit token-verification rejection may revoke this credential; a
 *    timeout or failed token exchange says nothing about its validity.
 *  - A device that logged in by email is a free device once its token goes. Verified
 *    accounts are not fingerprinted (see `record_guest_fingerprint` in the module): the
 *    guest's row is dropped when it logs in, and nothing records one for the account. So
 *    the gate sees an unclaimed fingerprint and hands out a guest, and the way back is the
 *    same as on any new device, the email form in the User panel, which discards that
 *    guest and aliases the device onto the account again. What must hold is that this
 *    round trip works and leaves no second account behind.
 *
 */

test.beforeAll(async () => { await resetModuleState(); });

/** A fingerprint of this device, stable across reloads within one context. */
async function withFingerprint(page: Page): Promise<string> {
  const fp = "test" + Array.from({ length: 28 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  await page.addInitScript((value) => {
    (window as unknown as { __testFingerprint?: string }).__testFingerprint = value;
  }, fp);
  // This spec enters the game itself rather than through enterGame, so it has to keep the
  // load-time tip out of the way on its own.
  await suppressTips(page);
  return fp;
}

/** Press PLAY from the entry screen and wait for the world. */
async function play(page: Page) {
  const playBtn = page.getByTestId("play");
  if (await playBtn.isVisible({ timeout: 5000 }).catch(() => false)) await playBtn.click();
  await page.locator("canvas").waitFor({ state: "visible", timeout: 25000 });
}

/** A brand-new browser with a brand-new guest in the world. */
async function freshGuest(page: Page): Promise<{ fp: string; primary: string }> {
  const fp = await withFingerprint(page);
  await page.goto("/");
  await play(page);
  const { primary } = await readIdentities(page);
  expect(primary, "no identity after entering the game").toBeTruthy();
  return { fp, primary };
}

async function playerRows(identity: string) {
  return querySql(
    `SELECT identity, username, verified, eliminated FROM player WHERE identity = x'${identity}'`,
  );
}

/** Link an address to the account this page is already playing, through the User panel. */
async function linkEmailFromPanel(page: Page, email: string) {
  await mockSendCode(page);
  await page.locator("[title='Account']").click();
  await page.getByRole("button", { name: "Link email" }).click();
  await verifyEmailViaUi(page, email);
}

test.describe("A stored token that still works", () => {
  test("survives a burst of failed connects instead of being replaced", async ({ page }) => {
    // Off the default budget: the client backs off 1s, 2s, 4s, 8s between attempts, so the
    // fourth failure — the one that trips the counter — is ~15s after the socket drops, and
    // the assertion below waits past it.
    test.setTimeout(120_000);

    await freshGuest(page);
    const tokenBefore = await getToken(page);
    const { raw: rawBefore } = await readIdentities(page);
    expect(tokenBefore, "no token after entering the game").toBeTruthy();

    // A transient outage, the shape a phone actually produces: nothing gets through, but
    // the device still believes it is online, so db.ts's `navigator.onLine` guard does not
    // catch it. Wifi with no route out, a captive portal, a tunnel, a server restart. Every
    // request fails with a network error rather than a clean "Failed to verify token", so
    // each retry lands in the ambiguous branch. The token is perfectly good — it is the one
    // that just connected — and it is good again the moment the route is lifted.
    //
    // The whole origin, not just the token exchange: a device that can still reach us while
    // failing only that one request has a real token problem, and dropping it there is
    // correct. It is the total outage that must not cost the player their account.
    await page.route("**/*", (route) => route.abort("failed"));

    // Drop the live socket to start the retry loop. context.setOffline() cannot be used:
    // Chromium leaves an established WebSocket open, so the client never sees a disconnect.
    await page.evaluate(() => {
      const c = (window as unknown as { __spacetimeDbConn?: { disconnect(): void } }).__spacetimeDbConn;
      if (!c) throw new Error("no live connection to drop");
      c.disconnect();
    });

    // Give the old four-failure threshold time to elapse. Only a client that keeps the
    // credential throughout the outage can return to the same identity below.
    const changed = await page
      .waitForFunction(
        (before) => localStorage.getItem("spacetimedb_token") !== before,
        tokenBefore,
        { timeout: 25_000, polling: 500 },
      )
      .then(() => true)
      .catch(() => false);
    expect(changed, "a working token was discarded during a transient outage").toBe(false);

    // The network comes back. The client must return to the account it already had.
    await page.unroute("**/*");
    await expect
      .poll(
        () => page.evaluate(() =>
          (window as unknown as { __spacetimeDbConn?: { isActive?: boolean } })
            .__spacetimeDbConn?.isActive === true),
        { timeout: 60_000 },
      )
      .toBe(true);

    expect(await getToken(page), "the token was replaced by the outage").toBe(tokenBefore);
    expect((await readIdentities(page)).raw, "the device came back as a different identity")
      .toBe(rawBefore);
  });
});

test.describe("A device that logged in by email", () => {
  test("gets a guest when its token goes, and logging in again recovers the account", async ({ page, browser }) => {
    test.setTimeout(120_000);
    const email = `linked-${Date.now()}@swarm-mmo.com`;

    // Device A registers the address.
    const { primary: account } = await freshGuest(page);
    await linkEmailFromPanel(page, email);
    await expect.poll(async () => {
      const rows = await playerRows(account);
      return rows.length === 1;
    }, { timeout: 10_000 }).toBe(true);

    // Device B logs into the same account. Its own guest is discarded and its device
    // identity is aliased to A's primary.
    const ctx = await browser.newContext();
    const pageB = await ctx.newPage();
    try {
      await freshGuest(pageB);
      await linkEmailFromPanel(pageB, email);
      await expect.poll(async () => (await readIdentities(pageB)).primary, { timeout: 25_000 })
        .toBe(account);

      // A reload, the way a player returns to the game. It resumes through the link and
      // never calls play_as_guest.
      await pageB.reload();
      await pageB.locator("canvas").waitFor({ state: "visible", timeout: 25_000 });
      expect((await readIdentities(pageB)).primary).toBe(account);

      // And now the token is gone. How it went is the subject of the test above; here it is
      // simply gone, which is all the guest gate sees.
      await pageB.evaluate(() => localStorage.removeItem("spacetimedb_token"));
      await pageB.goto("/");
      await pageB.getByTestId("play").click();

      // A verified account holds no fingerprint, so this is a free device: it gets a guest
      // of its own rather than the account, which it has not proved it owns.
      await pageB.locator("canvas").waitFor({ state: "visible", timeout: 25_000 });
      const { raw: guestRaw, primary: guestPrimary } = await readIdentities(pageB);
      expect(guestPrimary, "the device was handed an account it did not prove it owns").not.toBe(account);
      expect((await playerRows(guestRaw)).length, "no guest was created for the free device").toBe(1);

      // The way back: the same address, from the panel. The guest is discarded and the
      // device is aliased onto the account again, leaving no second account behind.
      await linkEmailFromPanel(pageB, email);
      await expect.poll(async () => (await readIdentities(pageB)).primary, { timeout: 25_000 })
        .toBe(account);
      await expect.poll(async () => (await playerRows(guestRaw)).length, { timeout: 10_000 })
        .toBe(0);
      expect((await playerRows(account)).length, "the account itself was lost").toBe(1);
    } finally {
      await pageB.evaluate(() => {
        const cleanup = (window as unknown as { __cleanupSpacetimeDb?: () => void }).__cleanupSpacetimeDb;
        if (cleanup) cleanup();
      }).catch(() => {});
      await ctx.close();
    }
  });
});
