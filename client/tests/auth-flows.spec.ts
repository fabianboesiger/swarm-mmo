import { test, expect, type Page } from "./helpers/base-test";
import {
  apiCall,
  getToken,
  mockSendCode,
  querySql,
  readIdentities,
  resetModuleState,
  seedPendingCode,
  suppressTips,
  verifyEmailViaUi,
} from "./helpers/test-utils";
import { col, querySqlAsOwner } from "./helpers/db";

/**
 * Getting in, and staying the same player once you are.
 *
 * Three things carry an account and only some of them had a test: the stored token, the
 * verified email (which aliases a second device onto the account), and the pending-code row
 * that stands between an address and an account. The device fingerprint is deliberately not
 * one of them — it caps guest creation and grants nothing, so a device whose token is gone
 * is asked for an email rather than being aliased onto the guest it matches.
 *
 * Nothing here depends on Resend. `/api/send-verification-email` is answered locally by
 * `mockSendCode`, and the code the server will accept is seeded through the service-only
 * `store_pending_code` reducer, so the real `/api/verify-code` and the real `verify_email`
 * reducer run. That also keeps these tests off the send endpoint's rate limit, which is
 * five per fifteen minutes per IP and shared with `email-verification.spec.ts`.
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

async function usernameOf(identity: string): Promise<string> {
  const rows = await playerRows(identity);
  expect(rows.length, "the player row is missing").toBe(1);
  return String(col(rows[0], "username", 1));
}

async function isVerified(identity: string): Promise<boolean> {
  const rows = await playerRows(identity);
  expect(rows.length, "the player row is missing").toBe(1);
  return col(rows[0], "verified", 2) === true;
}

test.describe("Guest play", () => {
  test("a first visit creates one guest account and stores its token", async ({ page }) => {
    const { primary } = await freshGuest(page);

    expect(await getToken(page), "no token was stored").toBeTruthy();
    const rows = await playerRows(primary);
    expect(rows.length, "expected exactly one player row for this identity").toBe(1);
    expect(col(rows[0], "eliminated", 3), "the fresh guest is eliminated").toBe(false);
  });

  test("a reload resumes the same account rather than making another", async ({ page }) => {
    const { primary } = await freshGuest(page);
    const username = await usernameOf(primary);

    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 25000 });

    await expect.poll(async () => (await readIdentities(page)).primary, { timeout: 15000 })
      .toBe(primary);
    expect((await playerRows(primary)).length).toBe(1);
    expect(await usernameOf(primary)).toBe(username);
  });

  test("a lost token is asked for an email, not handed the account the fingerprint owns", async ({ page }) => {
    // The common shape on mobile and in privacy modes: storage is cleared, so the device
    // gets a brand-new SpacetimeDB identity and looks like a first-time visitor. This used
    // to alias it back onto the guest its fingerprint owns. A visitorId is a fuzzy hash of
    // device characteristics, so that same match happens between two phones of one model,
    // and the second one was handed the first one's empire.
    const { primary } = await freshGuest(page);
    const username = await usernameOf(primary);
    const before = await readIdentities(page);

    await page.evaluate(() => localStorage.clear());
    await page.goto("/");
    await page.getByTestId("play").click();

    await expect(page.getByTestId("guest-blocked")).toBeVisible({ timeout: 25000 });
    await expect(page.getByPlaceholder("email@example.com")).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);

    const after = await readIdentities(page);
    expect(after.raw, "the device should have a new raw identity").not.toBe(before.raw);
    expect(after.raw, "and must still act as itself").toBe(after.primary);
    expect(
      await querySqlAsOwner(`SELECT identity FROM identity_link WHERE identity = x'${after.raw}'`),
      "the device was linked to the account it collided with",
    ).toHaveLength(0);
    // The account itself is untouched: same row, same name, no second guest.
    expect(await usernameOf(primary)).toBe(username);
    expect((await playerRows(after.raw)).length, "a second account was created").toBe(0);
  });

  test("reloading while it connects still leaves one account", async ({ page }) => {
    // A player who reloads on the splash rather than waiting: each load runs the entry flow
    // again, and every one of them calls play_as_guest. Only the first may create anything.
    await withFingerprint(page);
    await page.goto("/");
    await page.getByTestId("play").click();
    await page.goto("/play");
    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 25000 });

    const { primary, raw } = await readIdentities(page);
    expect((await playerRows(primary)).length, "more than one account was created").toBe(1);
    if (raw !== primary) expect((await playerRows(raw)).length).toBe(0);
  });

  test("two browsers are two accounts", async ({ page, browser }) => {
    // The other side of the fingerprint cap: it must never merge devices that are genuinely
    // separate, or two players would share one empire.
    const { primary: a } = await freshGuest(page);
    const ctx = await browser.newContext();
    const pageB = await ctx.newPage();
    try {
      const { primary: b } = await freshGuest(pageB);
      expect(b).not.toBe(a);
      const idsA = await readIdentities(page);
      const idsB = await readIdentities(pageB);
      expect(idsB.raw).not.toBe(idsA.raw);
      expect(idsB.primary).not.toBe(idsA.primary);
    } finally {
      await pageB.evaluate(() => {
        const cleanup = (window as unknown as { __cleanupSpacetimeDb?: () => void }).__cleanupSpacetimeDb;
        if (cleanup) cleanup();
      }).catch(() => {});
      await ctx.close();
    }
  });
});

test.describe("Registering an email", () => {
  test("a guest registers from the user panel", async ({ page }) => {
    const { primary } = await freshGuest(page);
    await mockSendCode(page);

    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Link email" }).click();
    await verifyEmailViaUi(page, `register-${Date.now()}@swarm-mmo.com`);

    await expect(page.getByText("Verified")).toBeVisible({ timeout: 10000 });
    await expect.poll(() => isVerified(primary), { timeout: 10000 }).toBe(true);
  });

  test("registering before spawning still enters the game verified", async ({ page }) => {
    // ?login=1 connects without creating a player, so verify_email lands before
    // play_as_guest. The reducer's already_verified branch is what carries the flag onto
    // the row it then creates.
    await withFingerprint(page);
    await page.goto("/play?login=1");
    await mockSendCode(page);
    await page.getByPlaceholder("email@example.com").waitFor({ state: "visible", timeout: 20000 });

    await verifyEmailViaUi(page, `preplay-${Date.now()}@swarm-mmo.com`);

    await page.locator("canvas").waitFor({ state: "visible", timeout: 25000 });
    const { primary } = await readIdentities(page);
    await expect.poll(() => isVerified(primary), { timeout: 10000 }).toBe(true);
  });

  test("a wrong code is refused, and the right one still works after it", async ({ page }) => {
    await freshGuest(page);
    await mockSendCode(page);
    const email = `wrongcode-${Date.now()}@swarm-mmo.com`;
    const { raw } = await readIdentities(page);
    expect(await seedPendingCode(raw, email, "123456")).toBe(true);

    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Link email" }).click();
    await page.getByPlaceholder("email@example.com").fill(email);
    await page.getByRole("button", { name: /Send Code/i }).click();

    const codeInput = page.getByPlaceholder("000000");
    await codeInput.waitFor({ state: "visible", timeout: 10000 });
    await codeInput.fill("999999");
    await page.getByRole("button", { name: /^Verify$/i }).click();
    await expect(page.getByText(/Invalid code/i)).toBeVisible({ timeout: 10000 });
    // Still on the code step: a mistyped digit must not throw away the code.
    await expect(codeInput).toBeVisible();

    await codeInput.fill("123456");
    await page.getByRole("button", { name: /^Verify$/i }).click();
    await expect(page.getByText("Verified")).toBeVisible({ timeout: 10000 });
  });

  test("an expired code says so instead of failing vaguely", async ({ page }) => {
    await freshGuest(page);
    await mockSendCode(page);
    const email = `expired-${Date.now()}@swarm-mmo.com`;

    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Link email" }).click();
    // Seeded already expired, which is the only way to reach that branch without waiting
    // out the ten-minute window.
    await verifyEmailViaUi(page, email, { expiresInMs: -1000 });

    await expect(page.getByText(/Code expired/i)).toBeVisible({ timeout: 10000 });
    await expect(page.getByPlaceholder("000000")).toBeVisible();
  });

  test("the code step names the address, and survives a reload", async ({ page }) => {
    const { primary } = await freshGuest(page);
    await mockSendCode(page);
    const email = `resume-${Date.now()}@swarm-mmo.com`;
    const { raw } = await readIdentities(page);
    expect(await seedPendingCode(raw, email, "123456")).toBe(true);

    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Link email" }).click();
    await page.getByPlaceholder("email@example.com").fill(email);
    await page.getByRole("button", { name: /Send Code/i }).click();
    await expect(page.getByText(email, { exact: false })).toBeVisible({ timeout: 10000 });

    // sessionStorage carries the step and the address, so re-opening the form mid-flow does
    // not send the player back to typing their email again.
    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 25000 });
    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Link email" }).click();
    await expect(page.getByPlaceholder("000000")).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(email, { exact: false })).toBeVisible();
    expect(await isVerified(primary), "nothing was verified by reloading").toBe(false);
  });

  test("'use a different email' goes back to the address step", async ({ page }) => {
    await freshGuest(page);
    await mockSendCode(page);
    const email = `switch-${Date.now()}@swarm-mmo.com`;

    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Link email" }).click();
    await page.getByPlaceholder("email@example.com").fill(email);
    await page.getByRole("button", { name: /Send Code/i }).click();
    await expect(page.getByPlaceholder("000000")).toBeVisible({ timeout: 10000 });

    await page.getByRole("button", { name: /different email/i }).click();
    await expect(page.getByPlaceholder("email@example.com")).toBeVisible();
    await expect(page.getByPlaceholder("000000")).toHaveCount(0);

    // And the stored step went back with it, rather than resuming a code that is gone.
    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 25000 });
    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Link email" }).click();
    await expect(page.getByPlaceholder("email@example.com")).toBeVisible({ timeout: 10000 });
    await expect(page.getByPlaceholder("000000")).toHaveCount(0);
  });
});

test.describe("Recovery", () => {
  test("a second device recovers the account, and keeps its own token", async ({ page, browser }) => {
    const email = `recover-${Date.now()}@swarm-mmo.com`;
    const { primary: a } = await freshGuest(page);
    await mockSendCode(page);
    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Link email" }).click();
    await verifyEmailViaUi(page, email);
    await expect.poll(() => isVerified(a), { timeout: 10000 }).toBe(true);
    const username = await usernameOf(a);

    const ctx = await browser.newContext();
    const pageB = await ctx.newPage();
    try {
      await freshGuest(pageB);
      const bBefore = await readIdentities(pageB);
      const bToken = await getToken(pageB);
      await mockSendCode(pageB);

      await pageB.locator("[title='Account']").click();
      await pageB.getByRole("button", { name: "Link email" }).click();
      await verifyEmailViaUi(pageB, email);

      // The link resolves on the reconnect the form triggers, so B ends up acting as A.
      await expect.poll(async () => (await readIdentities(pageB)).primary, { timeout: 25000 })
        .toBe(a);
      const bAfter = await readIdentities(pageB);
      expect(bAfter.raw, "the device keeps its own identity").toBe(bBefore.raw);
      // Recovery must alias, never hand over the other account's credentials.
      expect(await getToken(pageB), "B's stored token was replaced").toBe(bToken);
      // And it is the same account, not a copy: the name comes from A's row.
      await expect.poll(() => usernameOf(a), { timeout: 10000 }).toBe(username);
    } finally {
      await pageB.evaluate(() => {
        const cleanup = (window as unknown as { __cleanupSpacetimeDb?: () => void }).__cleanupSpacetimeDb;
        if (cleanup) cleanup();
      }).catch(() => {});
      await ctx.close();
    }
  });

  test("a pending code belongs to the identity that asked for it", async ({ page, browser }) => {
    // The worst bug this area could have: somebody else's code verifying your address onto
    // their account. The pending row is keyed by identity, and this is the assertion that
    // says so.
    const email = `bound-${Date.now()}@swarm-mmo.com`;
    const { primary: a } = await freshGuest(page);
    const { raw: rawA } = await readIdentities(page);
    expect(await seedPendingCode(rawA, email, "123456")).toBe(true);

    const ctx = await browser.newContext();
    const pageB = await ctx.newPage();
    try {
      const { primary: b } = await freshGuest(pageB);
      const res = await apiCall("/api/verify-code", { code: "123456", token: await getToken(pageB) });
      expect(res.ok, "another device's code was accepted").toBe(false);
      const body = await res.json();
      expect(body.code).toBe("api.verify.noPending");
      expect(await isVerified(b), "device B was verified by A's code").toBe(false);
      expect(await isVerified(a), "device A was verified without entering its code").toBe(false);
    } finally {
      await pageB.evaluate(() => {
        const cleanup = (window as unknown as { __cleanupSpacetimeDb?: () => void }).__cleanupSpacetimeDb;
        if (cleanup) cleanup();
      }).catch(() => {});
      await ctx.close();
    }
  });

  test("logging out of a guest says it is one-way, and is", async ({ page }) => {
    // The token is the only thing that reaches a guest account, so dropping it ends the
    // account: the fingerprint caps guest creation and grants no access, which is why this
    // asks first. Pressing play afterwards therefore lands on the email form, not back in
    // the empire, and the device cannot start a second guest either.
    const { primary } = await freshGuest(page);
    const username = await usernameOf(primary);

    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: /Log out/i }).click();
    await expect(page.getByText(/abandons this guest account/i)).toBeVisible();
    await page.getByRole("button", { name: /^Confirm$/i }).click();
    await expect(page.getByTestId("play")).toBeVisible({ timeout: 15000 });
    expect(await getToken(page), "the token survived a log out").toBeFalsy();

    await page.getByTestId("play").click();
    await expect(page.getByTestId("guest-blocked")).toBeVisible({ timeout: 25000 });
    // The account it walked away from is untouched, not merged into anything.
    expect(await usernameOf(primary)).toBe(username);
  });

  test("cancelling the log-out confirmation keeps the session", async ({ page }) => {
    await freshGuest(page);
    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: /Log out/i }).click();
    await page.getByRole("button", { name: /^Cancel$/i }).click();

    expect(await getToken(page), "the token was dropped by a cancelled log out").toBeTruthy();
    await expect(page.locator("canvas")).toBeVisible();
  });
});

test.describe("Stored tokens", () => {
  test("a token the server rejects is replaced instead of retried forever", async ({ page }) => {
    // Not the same branch as resilience.spec.ts, which forces a network error on the
    // token exchange. Here the exchange succeeds in reaching the server and the server
    // says no, which is what a token from a different SpacetimeDB instance looks like.
    //
    // Off the default budget on purpose. The client does not drop a rejected token on the
    // first refusal — it retries MAX_TOKEN_RETRIES times with an exponential backoff, in
    // case the server is merely restarting — so the recovery is several connects and their
    // backoff, and a connect that stalls rather than refusing costs CONNECT_TIMEOUT before
    // it counts at all. That is ~8s against a responsive server and much more against a
    // loaded one, and the poll below and the PLAY after it ask for 65s between them, which
    // never fitted the 60s default: the test could time out while its own poll still had
    // time on the clock.
    test.setTimeout(150_000);
    await withFingerprint(page);
    await page.addInitScript(() => {
      localStorage.setItem("spacetimedb_token", "not-a-real-token.aaa.bbb");
    });
    await page.goto("/");

    await expect
      .poll(
        () => page.evaluate(() =>
          (window as unknown as { __spacetimeDbConn?: { isActive?: boolean } })
            .__spacetimeDbConn?.isActive === true),
        { timeout: 90000 },
      )
      .toBe(true);
    expect(await getToken(page)).not.toBe("not-a-real-token.aaa.bbb");

    // And the client is usable afterwards, not merely connected.
    await play(page);
    const { primary } = await readIdentities(page);
    expect((await playerRows(primary)).length).toBe(1);
  });
});
