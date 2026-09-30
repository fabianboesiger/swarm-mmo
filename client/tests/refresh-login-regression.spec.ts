import { test, expect } from "./helpers/base-test";
import {
  enterGame,
  getToken,
  mockSendCode,
  readIdentities,
  resetModuleState,
  verifyEmailViaUi,
} from "./helpers/test-utils";

/** Link the email currently shown in the User panel. */
async function linkEmail(page: import("@playwright/test").Page, email: string) {
  await mockSendCode(page);
  await page.locator("[title='Account']").click();
  await page.getByRole("button", { name: "Link email" }).click();
  await verifyEmailViaUi(page, email);
}

test.describe("Regression: refresh after multi-device login", () => {
  test.beforeAll(async () => {
    await resetModuleState();
  });

  test("a temporary token-exchange failure must not make a refresh ask for email again", async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000);
    const email = `refresh-login-${Date.now()}@swarm-mmo.com`;

    // Device A owns the account. Device B then signs into it with the same address, which
    // creates the identity_link state the player report depends on.
    await enterGame(page, { freshIdentity: true });
    const { primary: account } = await readIdentities(page);
    expect(account).not.toBe("");
    await linkEmail(page, email);

    const contextB = await browser.newContext();
    const pageB = await contextB.newPage();
    try {
      await enterGame(pageB, { freshIdentity: true });
      await linkEmail(pageB, email);
      await expect
        .poll(async () => (await readIdentities(pageB)).primary, { timeout: 25_000 })
        .toBe(account);

      // Confirm that this is an ordinary page refresh of the linked account before the
      // transient failure. Keeping /play in the URL means the next reload follows the
      // same automatic-entry path a player uses.
      await pageB.goto("/play");
      await expect(pageB.locator("canvas")).toBeVisible({ timeout: 25_000 });
      const tokenBefore = await getToken(pageB);
      expect(tokenBefore).not.toBe("");

      // The page itself (including /api/attest/config) remains reachable, but the database
      // token exchange is briefly unavailable — a proxy/upstream failure, not evidence that
      // this valid credential is bad. Four failed reconnects cover the old auto-revocation
      // threshold without relying on a wall-clock delay.
      let tokenExchangeAttempts = 0;
      await pageB.route("**/v1/identity/websocket-token", (route) => {
        tokenExchangeAttempts++;
        return route.abort("failed");
      });
      await pageB.evaluate(() => {
        const conn = (window as unknown as {
          __spacetimeDbConn?: { disconnect(): void };
        }).__spacetimeDbConn;
        if (!conn) throw new Error("no live connection to drop");
        conn.disconnect();
      });
      await expect
        .poll(
          () => tokenExchangeAttempts,
          { timeout: 30_000 },
        )
        .toBeGreaterThanOrEqual(4);
      expect(await getToken(pageB)).toBe(tokenBefore);

      // Restore the backend before refreshing. The only bad state carried across the reload
      // is the missing credential; the player should return directly to their linked account.
      await pageB.unroute("**/v1/identity/websocket-token");
      await pageB.reload();

      await expect(pageB.locator("canvas")).toBeVisible({ timeout: 25_000 });
      await expect(pageB.getByRole("heading", { name: "Log in or sign up" })).toHaveCount(0);
    } finally {
      await pageB.evaluate(() => {
        const cleanup = (window as unknown as { __cleanupSpacetimeDb?: () => void })
          .__cleanupSpacetimeDb;
        cleanup?.();
      }).catch(() => {});
      await contextB.close();
    }
  });

  test("a refresh after following the 'Log in instead' link must not ask for email again", async ({
    page,
    browser,
  }) => {
    test.setTimeout(60_000);
    const email = `login-link-${Date.now()}@swarm-mmo.com`;

    // Device A owns the account.
    await enterGame(page, { freshIdentity: true });
    const { primary: account } = await readIdentities(page);
    expect(account).not.toBe("");
    await linkEmail(page, email);

    // Device B arrives the way a player actually logs into an existing account: the
    // landing page's "Log in instead" link, which is `/play?login=1`. Nothing about this
    // test drives the entry code directly — it is the literal URL the site links to.
    const contextB = await browser.newContext();
    const pageB = await contextB.newPage();
    try {
      await pageB.addInitScript((value) => {
        (window as unknown as { __testFingerprint?: string }).__testFingerprint = value;
      }, "test" + Array.from({ length: 28 }, () => Math.floor(Math.random() * 16).toString(16)).join(""));
      await pageB.goto("/play?login=1");
      // The login screen shows the verification form directly, with no game session (and
      // so no User menu) behind it yet — unlike `linkEmail`, which links an address from
      // inside a session that already exists.
      await mockSendCode(pageB);
      await pageB.getByPlaceholder("email@example.com").waitFor({ state: "visible", timeout: 20_000 });
      await verifyEmailViaUi(pageB, email);
      await expect
        .poll(async () => (await readIdentities(pageB)).primary, { timeout: 25_000 })
        .toBe(account);
      await expect(pageB.locator("canvas")).toBeVisible({ timeout: 25_000 });

      // The one-shot instruction in the URL must be gone once it has been acted on, or a
      // reload replays it forever.
      expect(new URL(pageB.url()).searchParams.get("login")).toBeNull();

      // A plain refresh of this tab is the reported symptom: this device is verified and
      // linked, so it must land straight back in the game.
      await pageB.reload();
      await expect(pageB.locator("canvas")).toBeVisible({ timeout: 25_000 });
      await expect(pageB.getByRole("heading", { name: "Log in or sign up" })).toHaveCount(0);
      expect((await readIdentities(pageB)).primary).toBe(account);
    } finally {
      await pageB.evaluate(() => {
        const cleanup = (window as unknown as { __cleanupSpacetimeDb?: () => void })
          .__cleanupSpacetimeDb;
        cleanup?.();
      }).catch(() => {});
      await contextB.close();
    }
  });
});
