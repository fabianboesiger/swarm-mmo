import { test, expect, type Page } from "./helpers/base-test";
import {
  mockSendCode,
  querySql,
  readIdentities,
  resetModuleState,
  suppressSale,
  suppressTips,
  verifyEmailViaUi,
  waitForSpawnableWorld,
} from "./helpers/test-utils";
import { col } from "./helpers/db";

/**
 * What happens between an accepted code and the game.
 *
 * A player reported pressing Restart, being dropped on the entry screen, logging in with an
 * email code, watching the button say "Verifying" and then nothing. The verify itself had
 * succeeded; it was the spawn afterwards that stalled, most likely on the Turnstile solve,
 * and the login screen rendered none of the states that spawn can be in. These tests pin
 * the two halves of the fix: the wait is shown on the landing splash, and an existing
 * account never waits on the browser check at all.
 *
 * Cloudflare is never contacted. `/api/attest/config` is answered as "enabled" and the widget
 * is a fake that never calls back, which is the worst case a half-broken extension produces.
 */

const TTL_MS = 30 * 60 * 1000;

test.beforeAll(async () => { await resetModuleState(); });

/** `public/sw.js` re-issues requests, and those bypass `page.route`. See attestation-widget.spec.ts. */
test.use({ serviceWorkers: "block" });

/**
 * A device fingerprint, so this context's guest is not refused by the one-per-device cap, and
 * the pop-ups that open over the game for a verified player kept shut.
 */
async function withFingerprint(page: Page) {
  const fp = "test" + Array.from({ length: 28 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  await page.addInitScript((value) => {
    (window as unknown as { __testFingerprint?: string }).__testFingerprint = value;
  }, fp);
  await suppressTips(page);
  await suppressSale(page);
}

/** The check switched on, with a widget that accepts every execute and answers none. */
async function installSilentTurnstile(page: Page) {
  await page.route(/\/api\/attest\/config$/, (route) =>
    route.fulfill({ json: { enabled: true, siteKey: "fake-site-key", ttlMs: TTL_MS } }),
  );
  await page.route(/\/api\/attest$/, (route) =>
    route.fulfill({ json: { ok: true, expiresAt: Date.now() + TTL_MS } }),
  );
  await page.addInitScript(() => {
    (window as unknown as { turnstile: unknown }).turnstile = {
      render: () => "w1",
      execute: () => {},
      reset: () => {},
      remove: () => {},
    };
  });
}

async function isEliminated(identity: string): Promise<boolean> {
  const rows = await querySql(`SELECT identity, eliminated FROM player WHERE identity = x'${identity}'`);
  expect(rows.length, "the player row is missing").toBe(1);
  return col(rows[0], "eliminated", 1) === true;
}

test.describe("Entering after a code is accepted", () => {
  test("the wait is shown on the entry screen, and a browser check that never answers does not stop a new account", async ({ page }) => {
    await withFingerprint(page);
    await installSilentTurnstile(page);
    await waitForSpawnableWorld();
    await page.goto("/play?login=1");
    await mockSendCode(page);
    await page.getByPlaceholder("email@example.com").waitFor({ state: "visible", timeout: 20000 });

    await verifyEmailViaUi(page, `silent-check-${Date.now()}@swarm-mmo.com`);

    // The form is gone and the splash is up, naming a step, before the game appears.
    // This is the half of the fix that turns "nothing happened" into something to read.
    const status = page.getByTestId("connect-status");
    await expect(status).toBeVisible({ timeout: 10000 });
    await expect(page.getByPlaceholder("000000")).toHaveCount(0);

    // A brand-new account does wait on the check, but only for ATTEST_ENTRY_TIMEOUT_MS;
    // then it spawns and lets the server decide. The suite runs without a Turnstile secret,
    // so the server does not enforce, and the game follows.
    await page.locator("canvas").waitFor({ state: "visible", timeout: 30000 });
  });

  test("logging back into an existing account reaches the game without waiting on the browser check", async ({ page }) => {
    await withFingerprint(page);
    await installSilentTurnstile(page);
    await waitForSpawnableWorld();
    await page.goto("/play?login=1");
    await mockSendCode(page);
    await page.getByPlaceholder("email@example.com").waitFor({ state: "visible", timeout: 20000 });

    // The account: registered before the first spawn, so it is verified from the start.
    const email = `relogin-${Date.now()}@swarm-mmo.com`;
    await verifyEmailViaUi(page, email);
    await page.locator("canvas").waitFor({ state: "visible", timeout: 30000 });
    const { primary } = await readIdentities(page);

    // The reported sequence began with a Restart. It now respawns in place, so the player
    // is still in the game afterwards and is not eliminated.
    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Restart" }).click();
    await page.getByLabel("I understand this cannot be undone.").check();
    await page.getByRole("button", { name: "Confirm restart" }).click();
    await expect(page.getByRole("button", { name: "Confirm restart" })).toHaveCount(0, { timeout: 20000 });
    await expect(page.locator("canvas")).toBeVisible();
    expect(await isEliminated(primary)).toBe(false);

    // Then the login itself, as a device that has lost its session: the stored token goes,
    // and the address is entered on the login screen.
    await page.evaluate(() => localStorage.removeItem("spacetimedb_token"));
    await page.goto("/play?login=1");
    await page.getByPlaceholder("email@example.com").waitFor({ state: "visible", timeout: 20000 });
    const started = Date.now();
    await verifyEmailViaUi(page, email);

    // An existing account is entered without a solve, so this is a connect and a reducer
    // call, not the ATTEST_ENTRY_TIMEOUT_MS wait the new account above sat through.
    await page.locator("canvas").waitFor({ state: "visible", timeout: 30000 });
    expect(Date.now() - started, "an existing account waited on the browser check").toBeLessThan(9000);
    expect((await readIdentities(page)).primary, "the login did not land on the account").toBe(primary);
  });
});
