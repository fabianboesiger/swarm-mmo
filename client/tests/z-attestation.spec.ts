import { test, expect } from "@playwright/test";
import { enterGame, getServiceToken, callAsPlayer } from "./helpers/test-utils";
import { querySqlAsOwner } from "./helpers/db";

/**
 * The browser check, tested at the layer an abuser actually uses: raw reducer calls over
 * HTTP, not the UI.
 *
 * `z-` prefixed like `z-reducer-auth.spec.ts` because it flips a global switch on the
 * module. Every other spec runs with enforcement off (Express pushes `enforce: false`
 * whenever TURNSTILE_SECRET_KEY is unset, which is how the whole suite is configured), so
 * this file turns it on, asserts the gate, and turns it off again.
 *
 * ORDER MATTERS IN EVERY TEST: spawning is itself gated, so `enterGame` has to happen while
 * enforcement is off and the switch goes on afterwards. `beforeEach` guarantees that
 * regardless of what the previous test left behind, which also keeps these independent.
 *
 * Cloudflare is never contacted. Enforcement and attestation are both service-only
 * reducers, so the spec drives them directly with the owner token — the same approach
 * `seedPendingCode` and `spawnMeteorite` already use.
 */

const TEST_SPACETIMEDB_PORT = 3001;
const TEST_DB_NAME = "swarm-mmo-test";

async function callService(reducer: string, args: unknown[]): Promise<string> {
  const res = await fetch(
    `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/call/${reducer}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${getServiceToken()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
    },
  );
  return res.ok ? "" : await res.text();
}

const setEnforcement = (enforce: boolean) => callService("set_attestation_enforcement", [enforce]);
const attestIdentity = (identityHex: string, ttlMs: number) =>
  callService("record_attestation", [identityHex, ttlMs]);

const attestFrom = (identityHex: string, ttlMs: number, ipKey: string) =>
  callService("record_attestation_from", [identityHex, ttlMs, ipKey]);

/** A brand-new identity with no player, minted the way any script can mint one. */
async function mintIdentity(): Promise<{ identity: string; token: string }> {
  const res = await fetch(`http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/identity`, { method: "POST" });
  expect(res.ok).toBe(true);
  return (await res.json()) as { identity: string; token: string };
}

const randomHex = (n: number) =>
  Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join("");

/** `play_as_guest_referred` as `token`, with a fingerprint no other test has used. */
async function playAsGuest(token: string): Promise<string> {
  const res = await fetch(
    `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/call/play_as_guest_referred`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([`test${randomHex(28)}`, ""]),
    },
  );
  return res.ok ? "" : await res.text();
}

const ATTEST_TTL_MS = 10 * 60 * 1000;
const NETWORK_LIMIT = "too many guest accounts";

const identityOfPage = (page: import("@playwright/test").Page) =>
  page.evaluate(() => (window as unknown as { __testIdentity?: string }).__testIdentity ?? "");

/** A reducer that is gated, cheap, and needs no board state. */
const GATED = "upgrade_player_tech";

test.describe("Browser check", () => {
  test.describe.configure({ mode: "serial" });

  // Spawning is gated, so entry has to be possible before each test decides what to prove.
  test.beforeEach(async () => {
    expect(await setEnforcement(false)).toBe("");
  });

  test.afterAll(async () => {
    // Restore the suite-wide default whatever happened above, or every later spec spawns
    // into a world that refuses it.
    expect(await setEnforcement(false)).toBe("");
  });

  test("is inert until it is switched on", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    // The call may still be refused on its merits (energy); only the reason matters here.
    expect(await callAsPlayer(page, GATED, [0])).not.toContain("human_check_required");
  });

  test("refuses a value-creating action once enforced", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    expect(await setEnforcement(true)).toBe("");

    expect(await callAsPlayer(page, GATED, [0])).toContain("human_check_required");
  });

  test("leaves de-escalation and read markers open", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    expect(await setEnforcement(true)).toBe("");

    // Switching automation OFF must never need a check: a lapsed pass would otherwise leave
    // a player unable to stop their own empire. Same for marking logs read and leaving a
    // clan — none of them creates value, and all of them are ways out.
    expect(await callAsPlayer(page, "clear_attack_automation", [1])).not.toContain(
      "human_check_required",
    );
    expect(await callAsPlayer(page, "mark_logs_seen", [])).not.toContain("human_check_required");
    expect(await callAsPlayer(page, "leave_clan", [])).not.toContain("human_check_required");
  });

  test("admits the same action once the account is attested", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const identity = await identityOfPage(page);
    expect(identity).not.toBe("");

    expect(await setEnforcement(true)).toBe("");
    expect(await callAsPlayer(page, GATED, [0])).toContain("human_check_required");

    expect(await attestIdentity(identity, 10 * 60 * 1000)).toBe("");
    const rows = await querySqlAsOwner(`SELECT * FROM human_attestation2 WHERE identity = x'${identity}'`);
    expect(rows.length).toBe(1);

    expect(await callAsPlayer(page, GATED, [0])).not.toContain("human_check_required");
  });

  test("refuses to mint a brand-new account, and says so in words", async ({ page }) => {
    // The highest-value case in the feature: creating accounts in bulk is what a bot does,
    // and the one thing Turnstile genuinely prices. Also the case that cannot use
    // `enterGame`, because entering is exactly what must not work.
    expect(await setEnforcement(true)).toBe("");

    const fp =
      "test" + Array.from({ length: 28 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
    await page.addInitScript((value) => {
      (window as unknown as { __testFingerprint?: string }).__testFingerprint = value;
    }, fp);
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.goto("/");
    await page.getByTestId("play").click();

    // The refusal has to arrive as prose. `guestError` is rendered verbatim, so a missing
    // translation would put the literal "human_check_required" on the landing screen. This
    // asserts against that directly rather than trusting the mapping by inspection.
    const status = page.getByTestId("connect-status");
    await expect(status).toBeVisible({ timeout: 20000 });
    await expect(status).toContainText(/browser check/i, { timeout: 20000 });
    await expect(status).not.toContainText("human_check_required");
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("caps new guest accounts per address, whatever solves are bought", async () => {
    // The October 2026 farm: every account had a valid solve, all of them from a handful of
    // addresses. Each attestation here is genuine; only the address key is shared.
    expect(await setEnforcement(true)).toBe("");
    const ipKey = `test${randomHex(28)}`;

    for (let i = 0; i < 3; i++) {
      const { identity, token } = await mintIdentity();
      expect(await attestFrom(identity, ATTEST_TTL_MS, ipKey)).toBe("");
      expect(await playAsGuest(token), `creation ${i + 1} of 3`).toBe("");
    }

    const { identity, token } = await mintIdentity();
    expect(await attestFrom(identity, ATTEST_TTL_MS, ipKey)).toBe("");
    expect(await playAsGuest(token)).toContain(NETWORK_LIMIT);
    expect(await querySqlAsOwner(`SELECT identity FROM player WHERE identity = x'${identity}'`)).toHaveLength(0);

    // A different address is unaffected.
    const other = await mintIdentity();
    expect(await attestFrom(other.identity, ATTEST_TTL_MS, `test${randomHex(28)}`)).toBe("");
    expect(await playAsGuest(other.token)).toBe("");
  });

  test("a verified address is not charged against the cap", async () => {
    expect(await setEnforcement(true)).toBe("");
    const ipKey = `test${randomHex(28)}`;
    for (let i = 0; i < 3; i++) {
      const { identity, token } = await mintIdentity();
      expect(await attestFrom(identity, ATTEST_TTL_MS, ipKey)).toBe("");
      expect(await playAsGuest(token)).toBe("");
    }

    // Login before play: the address is verified before the account exists.
    const { identity, token } = await mintIdentity();
    expect(await callService("verify_email", [identity, `cap-${randomHex(12)}@example.com`])).toBe("");
    expect(await attestFrom(identity, ATTEST_TTL_MS, ipKey)).toBe("");
    expect(await playAsGuest(token)).toBe("");
    expect(await querySqlAsOwner(`SELECT identity FROM player WHERE identity = x'${identity}'`)).toHaveLength(1);
  });

  test("an attestation without an address cannot create a guest", async () => {
    // What the legacy reducer writes, and what every pass from before the cap carries. It
    // still admits actions (see above); creating an account asks for a fresh check instead.
    expect(await setEnforcement(true)).toBe("");
    const { identity, token } = await mintIdentity();
    expect(await attestIdentity(identity, ATTEST_TTL_MS)).toBe("");
    expect(await playAsGuest(token)).toContain("human_check_required");
  });

  test("the record_attestation_from reducer refuses an empty address key", async () => {
    const { identity } = await mintIdentity();
    expect(await attestFrom(identity, ATTEST_TTL_MS, "")).not.toBe("");
  });

  test("a capped network is sent to the email form with its own reason", async ({ page }) => {
    expect(await setEnforcement(true)).toBe("");
    const ipKey = `test${randomHex(28)}`;
    for (let i = 0; i < 3; i++) {
      const { identity, token } = await mintIdentity();
      expect(await attestFrom(identity, ATTEST_TTL_MS, ipKey)).toBe("");
      expect(await playAsGuest(token)).toBe("");
    }

    // The browser enters as an identity attested from the same, now exhausted, address.
    const { identity, token } = await mintIdentity();
    expect(await attestFrom(identity, ATTEST_TTL_MS, ipKey)).toBe("");
    await page.addInitScript(
      ([tok, fp]) => {
        localStorage.setItem("spacetimedb_token", tok);
        (window as unknown as { __testFingerprint?: string }).__testFingerprint = fp;
      },
      [token, `test${randomHex(28)}`],
    );
    await page.goto("/");
    await page.getByTestId("play").click();

    const blocked = page.getByTestId("guest-blocked");
    await expect(blocked).toBeVisible({ timeout: 30000 });
    await expect(blocked).toContainText("This network has created too many guest accounts today");
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("the attest endpoint refuses to attest anyone while unconfigured", async ({ request }) => {
    // The suite runs without TURNSTILE_SECRET_KEY. Config reports that as a plain 200 with
    // `enabled: false`, deliberately not an error status: this is fetched on every connect,
    // and a 503 would log a console error on every page load — which is exactly what broke
    // panel-hardening.spec.ts, whose whole job is to notice console errors.
    const cfg = await request.get("/api/attest/config");
    expect(cfg.status()).toBe(200);
    expect(await cfg.json()).toEqual({ enabled: false });

    // Attesting, though, IS an error while unconfigured. A 200 here would mean the gate can
    // be opened by an unauthenticated POST with no token verification behind it.
    const post = await request.post("/api/attest", {
      data: { identity: "ab".repeat(32), token: "anything" },
    });
    expect(post.status()).toBe(503);
  });
});
