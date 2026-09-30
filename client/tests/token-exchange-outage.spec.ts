import { test, expect } from "./helpers/base-test";
import {
  enterGame,
  getToken,
  mockSendCode,
  readIdentities,
  resetModuleState,
  verifyEmailViaUi,
} from "./helpers/test-utils";

/**
 * A 5xx ANSWER on the token exchange must not revoke a valid credential.
 *
 * When SpacetimeDB is briefly unreachable (a restart, a deploy), the Express proxy stays
 * up and answers `/v1/identity/websocket-token` with 502 Bad Gateway. The SDK reports
 * every non-OK exchange response as `Failed to verify token: <statusText>` — the same
 * error text a real 401 produces — and db.ts matches that text as an authoritative
 * rejection: three quick retries (1s+2s+4s backoff, all inside one short outage) and the
 * stored token is abandoned. The device then arrives as a stranger, its fingerprint is
 * spoken for by the player's own live account, and the guest gate sends them to the
 * email form. That is the "verify your email on every refresh" report.
 *
 * token-loss.spec.ts covers the sibling case where the exchange request fails at the
 * network level (fetch rejects); that path never produces the SDK's "Failed to verify
 * token" error and was fixed separately. This spec pins the RESPONSE path: the proxy is
 * reachable and answering, but with a gateway error that says nothing about the token.
 */

test.describe("Regression: proxy 502 on the token exchange", () => {
  test.beforeAll(async () => {
    await resetModuleState();
  });

  /** Link the email currently shown in the User panel. */
  async function linkEmail(page: import("@playwright/test").Page, email: string) {
    await mockSendCode(page);
    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Link email" }).click();
    await verifyEmailViaUi(page, email);
  }

  test("a burst of 502s must not revoke the token or bring back the email form", async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000);
    const email = `exchange-502-${Date.now()}@swarm-mmo.com`;

    // Device A owns the account; device B logs into it, creating the identity_link state
    // of the player report. The linked device is the one that has the most to lose: with
    // no token it cannot be resumed, only sent to the email form.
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

      // An ordinary refresh of the linked account works before the outage.
      await pageB.goto("/play");
      await expect(pageB.locator("canvas")).toBeVisible({ timeout: 25_000 });
      const tokenBefore = await getToken(pageB);
      expect(tokenBefore).not.toBe("");

      // SpacetimeDB goes away for a moment; the proxy answers for it with 502, exactly as
      // client/server.ts's proxy error handler does. The response REACHES the client — this
      // is not a network failure — so the SDK turns each one into "Failed to verify token:
      // Bad Gateway".
      let exchangeAttempts = 0;
      await pageB.route("**/v1/identity/websocket-token", (route) => {
        exchangeAttempts++;
        return route.fulfill({
          status: 502,
          contentType: "text/plain",
          body: "Bad Gateway",
        });
      });
      await pageB.evaluate(() => {
        const conn = (window as unknown as {
          __spacetimeDbConn?: { disconnect(): void };
        }).__spacetimeDbConn;
        if (!conn) throw new Error("no live connection to drop");
        conn.disconnect();
      });

      // Three rejected exchanges is where the credential used to be dropped. Note the count
      // can stop there: a client that has abandoned its token reconnects tokenless and never
      // requests another exchange.
      await expect
        .poll(() => exchangeAttempts, { timeout: 30_000 })
        .toBeGreaterThanOrEqual(3);

      // The credential must survive the outage. waitForFunction rather than a one-shot
      // read, so the abandon (which happens moments after the third rejection) cannot slip
      // between the poll above and the assertion.
      const changed = await pageB
        .waitForFunction(
          (before) => localStorage.getItem("spacetimedb_token") !== before,
          tokenBefore,
          { timeout: 10_000, polling: 250 },
        )
        .then(() => true)
        .catch(() => false);
      expect(changed, "a 502 on the token exchange revoked a valid credential").toBe(false);

      // The backend comes back. A refresh must return the player to their linked account,
      // not to the email form.
      await pageB.unroute("**/v1/identity/websocket-token");
      await pageB.goto("/play");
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

  // The other direction of the same rule. A credential the exchange actually refuses still
  // has to go, or a device holding a token from a wiped database loops on it forever. The
  // resilience suite covers this against the real server; here it is asserted against the
  // status itself, next to the 502 that must NOT have the same effect.
  test("a 401 from the token exchange still drops the credential", async ({ page }) => {
    test.setTimeout(60_000);

    const stale = "not-a-real-token.aaa.bbb";
    await page.addInitScript((value) => {
      localStorage.setItem("spacetimedb_token", value);
    }, stale);

    // 401 is what SpacetimeDB answers a token it cannot verify. Routed rather than seeded
    // through a real rejection so the assertion is about the status and nothing else.
    await page.route("**/v1/identity/websocket-token", (route) =>
      route.fulfill({ status: 401, contentType: "text/plain", body: "TokenError" }),
    );

    await page.goto("/play");

    await expect
      .poll(() => page.evaluate(() => localStorage.getItem("spacetimedb_token")), {
        timeout: 40_000,
      })
      .not.toBe(stale);
  });
});
