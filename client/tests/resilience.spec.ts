import { test, expect, type Page } from "./helpers/base-test";
import { enterGame } from "./helpers/test-utils";

// The live connection db.ts exposes for tests. `stamped` marks the connection
// object that was live before the drop, so a reconnect (which builds a fresh
// DbConnection) is distinguishable from the old one simply still being there.
type ProbedConnection = { isActive?: boolean; __probe?: boolean; disconnect(): void };
function readConnection(page: Page) {
  return page.evaluate(() => {
    const c = (window as unknown as { __spacetimeDbConn?: ProbedConnection }).__spacetimeDbConn;
    const identity = (window as unknown as { __testIdentity?: string }).__testIdentity || "";
    return { active: !!c?.isActive, stamped: !!c?.__probe, identity };
  });
}

test.describe("Connection Resilience", () => {
  test("reconnects after the connection drops", async ({ page }) => {
    await enterGame(page);
    await expect.poll(async () => (await readConnection(page)).active, { timeout: 20000 }).toBe(true);
    const before = await readConnection(page);

    // Close the socket and mark the connection that owned it. Note that
    // context.setOffline() cannot be used here: Chromium leaves an already
    // established WebSocket open, so the client never sees a disconnect.
    await page.evaluate(() => {
      const c = (window as unknown as { __spacetimeDbConn?: ProbedConnection }).__spacetimeDbConn;
      if (!c) throw new Error("no live connection to drop");
      c.__probe = true;
      c.disconnect();
    });

    // db.ts waits 1s before the first retry and doubles the delay after every
    // failed attempt, so allow well over that for a replacement connection.
    await expect.poll(async () => {
      const c = await readConnection(page);
      return c.active && !c.stamped;
    }, { timeout: 30000 }).toBe(true);

    // The reconnect reuses the stored token, so the player keeps their account
    // instead of being spawned as a new guest, and stays in the game.
    expect((await readConnection(page)).identity).toBe(before.identity);
    await expect(page.locator("canvas")).toBeVisible();
  });

  test("recovers instead of hanging when the initial subscription never applies", async ({ page }) => {
    // A unique fingerprint per context, as elsewhere. The guest spawn never runs
    // here, so this is only for consistency with the one-guest-per-fingerprint cap.
    const fp = "test" + Array.from({ length: 28 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
    await page.addInitScript((value) => {
      (window as unknown as { __testFingerprint?: string }).__testFingerprint = value;
    }, fp);

    // Reproduce the exact "stuck at connecting" hang. Let the WebSocket handshake
    // through so the SDK's onConnect fires (that is what used to clear the connect
    // watchdog), but forward only the first server frame — the InitialConnection
    // message that carries the identity/token — and drop everything after it, so no
    // SubscribeApplied ever reaches the client. The socket is open, onConnect fired,
    // but the initial subscriptions never apply, so subscriptionReady is never set.
    //
    // Before the fix the watchdog was cleared at handshake and the two initial
    // subscriptions had no onError handler, so this state was unrecoverable: the UI
    // sat on CONNECTING... forever and this test times out. After the fix the
    // watchdog stays armed through the subscription phase, fires, and surfaces a
    // retryable connection failure.
    await page.routeWebSocket(/127\.0\.0\.1:3001/, (ws) => {
      const server = ws.connectToServer();
      let fromServer = 0;
      ws.onMessage((message) => server.send(message));
      server.onMessage((message) => {
        fromServer += 1;
        // Frame 1 is InitialConnection (fires onConnect). Blackhole the rest — the
        // client subscribes only after onConnect, so nothing dropped here is needed
        // to reach "connected", only to reach "ready".
        if (fromServer === 1) ws.send(message);
      });
    });

    await page.goto("/");
    await page.getByTestId("play").click();

    // CONNECT_TIMEOUT is 15s; allow the watchdog to fire and the retry UI to paint.
    // On the pre-fix code the failure is swallowed and this never appears.
    await expect(page.getByText("Connection failed. Server may be down.")).toBeVisible({ timeout: 30000 });
    // The player must never have been dropped into the game on a stalled subscription.
    await expect(page.locator("canvas")).toHaveCount(0);

    // The splash swaps the spinner for a retry: a screen that is still spinning says the
    // client is working on it, which is the opposite of what happened.
    await expect(page.getByTestId("retry")).toBeVisible();
    await expect(page.locator(".connect-spinner")).toHaveCount(0);

    // Retrying puts it back to waiting. The socket is still gagged, so this is the
    // spinner returning, not the game starting.
    await page.getByTestId("retry").click();
    await expect(page.locator(".connect-spinner")).toBeVisible({ timeout: 10000 });
  });

  test("gets in on a link too slow for the first connect deadline", async ({ page }) => {
    // A player on a slow international link: everything arrives, just late. The 15s
    // watchdog used to cover the whole initial load at a fixed length, so a link that needed
    // 18s was cut off on every attempt and each retry restarted the download from scratch.
    // The deadline now doubles after a timeout, so the second attempt (30s) gets through.
    //
    // Loading takes two round trips in sequence (the identity-link subscription, then the
    // main one, which is only sent once the first has applied), and the lag below delays
    // each reply. So an attempt needs about 2 x LAG_MS: 20s, past the first 15s deadline and
    // inside the second 30s one. An 18s lag needed 36s and timed out on the retry too.
    test.setTimeout(120_000);
    const fp = "test" + Array.from({ length: 28 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
    await page.addInitScript((value) => {
      (window as unknown as { __testFingerprint?: string }).__testFingerprint = value;
    }, fp);

    const LAG_MS = 10_000;
    await page.routeWebSocket(/127\.0\.0\.1:3001/, (ws) => {
      const server = ws.connectToServer();
      let fromServer = 0;
      ws.onMessage((message) => server.send(message));
      server.onMessage((message) => {
        fromServer += 1;
        // The handshake passes at once; the subscription data is held back, in order.
        if (fromServer === 1) ws.send(message);
        else setTimeout(() => { try { ws.send(message); } catch { /* socket retired */ } }, LAG_MS);
      });
    });

    await page.goto("/");
    await page.getByTestId("play").click();

    // First attempt runs out at 15s and records the timeout.
    await expect.poll(
      () => page.evaluate(() => localStorage.getItem("spacetimedb_slow_connects")),
      { timeout: 30_000 },
    ).toBe("1");

    // The retry has 30s, which the ~20s load fits inside: the connection goes live and the
    // record is cleared, so the next session starts at 15s again.
    await expect.poll(async () => (await readConnection(page)).active, { timeout: 60_000 }).toBe(true);
    await expect.poll(
      () => page.evaluate(() => localStorage.getItem("spacetimedb_slow_connects")),
      { timeout: 30_000 },
    ).toBeNull();
  });

  test("abandons a token that SpacetimeDB explicitly rejects instead of looping on it forever", async ({ page }) => {
    const fp = "test" + Array.from({ length: 28 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
    // Seed a stored token before the app boots, so the page auto-connects (resume path).
    await page.addInitScript((value) => {
      localStorage.setItem("spacetimedb_token", "not-a-real-token.aaa.bbb");
      (window as unknown as { __testFingerprint?: string }).__testFingerprint = value;
    }, fp);

    await page.goto("/");

    // A real invalid token produces SpacetimeDB's explicit verification rejection. The
    // client retries it briefly for a server restart, then starts a fresh session; unlike a
    // network failure, this is authoritative evidence that the stored credential is gone.
    await expect
      .poll(
        async () =>
          page.evaluate(
            () =>
              (window as unknown as { __spacetimeDbConn?: { isActive?: boolean } }).__spacetimeDbConn
                ?.isActive === true,
          ),
        { timeout: 40000 },
      )
      .toBe(true);

    // The unusable token must have been dropped (replaced by the fresh identity's token).
    const token = await page.evaluate(() => localStorage.getItem("spacetimedb_token"));
    expect(token).not.toBe("not-a-real-token.aaa.bbb");
  });

  test("no console errors on initial load", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await enterGame(page);
    await page.waitForTimeout(3000);

    // Filter out known non-critical errors if any
    const criticalErrors = errors.filter(
      (e) => !e.includes("ResizeObserver") && !e.includes("Non-Error")
    );
    expect(criticalErrors).toHaveLength(0);
  });
});

test.describe("Responsive Layout", () => {
  test("works on mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "PLAY" })).toBeVisible();

    await page.getByRole("button", { name: "PLAY" }).click();
    await expect(page.locator("canvas")).toBeVisible({ timeout: 15000 });
  });

  test("works on tablet viewport", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/");
    await page.getByRole("button", { name: "PLAY" }).click();
    await expect(page.locator("canvas")).toBeVisible({ timeout: 15000 });
  });
});
