import { test, expect } from "./helpers/base-test";
import { enterGame } from "./helpers/test-utils";

/**
 * The Turnstile widget across more than one solve.
 *
 * Cloudflare is never contacted. The widget is stood up as a fake with the same contract
 * as the real one: callbacks are handed over once, at `render`, and every later
 * `reset` + `execute` calls those same functions again. That detail is the whole test.
 * `solve()` used to close each callback over its own invocation's `settled` flag, so the
 * second solve's token arrived at the first solve's already-settled closure, was dropped,
 * and the second `attest()` promise never resolved. `spawnAsGuest` awaited that promise
 * between `setChecking(true)` and `setChecking(false)`, which left a player who restarted
 * parked on "Checking your browser" with no error and no way out.
 *
 * Restarting no longer asks for a solve at all: an existing account is not attested
 * server-side, so the client stopped waiting on the widget for it (see `spawnAsGuest`).
 * The second solve in one page session now comes from the refresh timer, so that is what
 * drives it here: the fake `/api/attest` answers with an expiry just past the refresh lead,
 * and the timer re-solves within a couple of seconds. The restart is kept as well, to pin
 * that it enters the game without adding a solve.
 */

const TTL_MS = 30 * 60 * 1000;

interface FakeCounters {
  renders: number;
  executes: number;
  issued: number;
}

/** Cloudflare's explicit-render API, minus Cloudflare. See the note above on `render`. */
async function installFakeTurnstile(page: import("@playwright/test").Page) {
  await page.addInitScript(() => {
    type Opts = { callback: (token: string) => void };
    const widgets = new Map<string, Opts>();
    const counters = { renders: 0, executes: 0, issued: 0 };
    (window as unknown as { __fakeTurnstile: unknown }).__fakeTurnstile = counters;
    let seq = 0;
    (window as unknown as { turnstile: unknown }).turnstile = {
      render(_el: HTMLElement, opts: Opts) {
        counters.renders += 1;
        const id = `w${++seq}`;
        widgets.set(id, opts);
        return id;
      },
      // The real widget mints a token asynchronously and delivers it to the `callback` it
      // was rendered with, however many times it is executed.
      execute(id: string) {
        counters.executes += 1;
        const opts = widgets.get(id);
        if (!opts) return;
        setTimeout(() => {
          counters.issued += 1;
          opts.callback(`fake-token-${counters.issued}`);
        }, 0);
      },
      reset() {},
      remove(id: string) {
        widgets.delete(id);
      },
    };
  });
}

/**
 * `public/sw.js` has a `fetch` handler, and a request a service worker re-issues does not
 * pass through `page.route`. Without this the routes below never fire, the real
 * `/api/attest/config` answers `enabled: false` (the suite runs without
 * TURNSTILE_SECRET_KEY), and the test passes while proving nothing.
 */
test.use({ serviceWorkers: "block" });

test.describe("Browser check widget", () => {
  test("re-solves on the refresh timer, and a restart does not wait on the check", async ({ page }) => {
    let attestPosts = 0;
    let configFetches = 0;

    // Anchored regexes rather than globs, so the two endpoints cannot answer for each
    // other: config switching the check off would leave nothing to test.
    //
    // The first answer's expiry is REFRESH_LEAD_MS (five minutes, see attestation.ts) plus
    // a moment from now, so `nextRefreshDelay` comes out at that moment and the second
    // solve follows. Later answers carry the full TTL, or the timer would keep firing.
    await page.route(/\/api\/attest$/, async (route) => {
      attestPosts += 1;
      const expiresAt = Date.now() + (attestPosts === 1 ? 5 * 60 * 1000 + 1500 : TTL_MS);
      await route.fulfill({ json: { ok: true, expiresAt } });
    });
    await page.route(/\/api\/attest\/config$/, async (route) => {
      configFetches += 1;
      await route.fulfill({ json: { enabled: true, siteKey: "fake-site-key", ttlMs: TTL_MS } });
    });
    await installFakeTurnstile(page);

    await enterGame(page, { freshIdentity: true });
    expect(configFetches, "the client never asked whether the check is on").toBe(1);
    expect(attestPosts, "entry should have attested exactly once").toBe(1);

    // The refresh timer's solve. Read the counters before asserting, so a regression names
    // the symptom: the widget is executed a second time and mints a second token, and it
    // was that token that used to go nowhere.
    await expect
      .poll(() => attestPosts, { timeout: 15000, message: "the refresh never re-solved" })
      .toBe(2);
    const counters = await page.evaluate(
      () => (window as unknown as { __fakeTurnstile: FakeCounters }).__fakeTurnstile,
    );
    expect(counters.executes, "the widget was not executed a second time").toBe(2);
    expect(counters.issued, "the widget did not mint a second token").toBe(2);
    expect(counters.renders, "the widget was re-rendered instead of reset").toBe(1);

    // A restart is a respawn of an account the server already knows, so it is not gated
    // on a solve and must not add one. It happens in place: the game screen stays up.
    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Restart" }).click();
    await page.getByLabel("I understand this cannot be undone.").check();
    await page.getByRole("button", { name: "Confirm restart" }).click();
    await expect(page.getByRole("button", { name: "Confirm restart" })).toHaveCount(0, { timeout: 20000 });
    await expect(page.locator("canvas")).toBeVisible();
    await expect(page.getByTestId("play")).toHaveCount(0);
    expect(attestPosts, "a returning account was made to solve again").toBe(2);
  });

  // `/api/attest` refuses a solve unless `sessionToken` belongs to the attested identity.
  // The client used to read that token back from localStorage, so a browser that blocks
  // storage sent an empty one, and a tab whose stored token another tab had replaced sent
  // the wrong one. Either way every attest was refused and every gated action with it.
  // Storage here keeps everything except the token, which is the state both cases leave.
  test("proves ownership with its own connection's token, whatever storage holds", async ({ page }) => {
    const sessionTokens: string[] = [];
    await page.route(/\/api\/attest$/, async (route) => {
      sessionTokens.push(String(route.request().postDataJSON()?.sessionToken ?? ""));
      await route.fulfill({ json: { ok: true, expiresAt: Date.now() + TTL_MS } });
    });
    await page.route(/\/api\/attest\/config$/, async (route) => {
      await route.fulfill({ json: { enabled: true, siteKey: "fake-site-key", ttlMs: TTL_MS } });
    });
    await installFakeTurnstile(page);
    await page.addInitScript(() => {
      const KEY = "spacetimedb_token";
      const { getItem, setItem } = Storage.prototype;
      Storage.prototype.getItem = function (key: string) {
        return this === window.localStorage && key === KEY ? null : getItem.call(this, key);
      };
      Storage.prototype.setItem = function (key: string, value: string) {
        if (this === window.localStorage && key === KEY) return;
        setItem.call(this, key, value);
      };
    });

    await enterGame(page, { freshIdentity: true });
    await expect.poll(() => sessionTokens.length, { message: "the client never attested" }).toBeGreaterThan(0);

    // A SpacetimeDB token is a JWT whose `hex_identity` claim is the identity it acts as.
    const identity = await page.evaluate(
      () => (window as unknown as { __testIdentity?: string }).__testIdentity ?? "",
    );
    const claimOf = (jwt: string) =>
      JSON.parse(Buffer.from(jwt.split(".")[1] ?? "", "base64url").toString("utf8") || "{}").hex_identity;
    expect(sessionTokens[0], "the attest carried no session token").not.toBe("");
    expect(claimOf(sessionTokens[0])).toBe(identity);
  });
});
