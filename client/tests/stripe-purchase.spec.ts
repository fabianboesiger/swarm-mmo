/**
 * The purchase path: /api/create-checkout-session and /api/stripe-webhook.
 *
 * This is the only route by which premium currency enters the game from outside the world,
 * and nothing covered it. The one adjacent test was panel-hardening's check that a
 * `?purchase=success` query is stripped from the URL, which says nothing about whether a
 * paid session ever becomes credits.
 *
 * No request leaves the machine. Stripe's webhook signature is an HMAC-SHA256 over
 * `timestamp.payload` keyed with the endpoint secret, and `constructEvent` verifies it
 * locally, so the tests sign their own events with the secret global-setup gave Express and
 * drive the handler exactly as a real delivery would. Creating a checkout session IS a
 * network call, so the happy path of that endpoint is not reachable here; what is covered is
 * everything it decides before calling out, which is where the trust boundary sits.
 */
import { test, expect, type Page } from "./helpers/base-test";
import crypto from "crypto";
import {
  enterGame,
  resetModuleState,
  getToken,
  mockSendCode,
  verifyEmailViaUi,
  readIdentities,
  E2E_STRIPE_WEBHOOK_SECRET,
} from "./helpers/test-utils";
import { col, querySqlAsOwner } from "./helpers/db";
import { CREDIT_PACK_CREDITS } from "../src/balance.generated";
import { activeSale, bonusCredits } from "../src/packSale";
import type { CreditPackOffer } from "../src/packOffer";

const EXPRESS = "http://127.0.0.1:8081";
// The same constant the test server is started with, imported rather than retyped: the two
// have to agree or every valid delivery reads as forged. Signing with anything else is what
// the "forged signature" test does on purpose.
const WEBHOOK_SECRET = E2E_STRIPE_WEBHOOK_SECRET;

test.beforeAll(async () => { await resetModuleState(); });

/** The `Stripe-Signature` header for `payload`, in the scheme `constructEvent` expects. */
function signWebhook(payload: string, secret = WEBHOOK_SECRET, timestamp = Math.floor(Date.now() / 1000)) {
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

/** POST a raw body to the webhook with the given signature header. */
async function postWebhook(payload: string, sigHeader?: string) {
  return fetch(`${EXPRESS}/api/stripe-webhook`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(sigHeader ? { "Stripe-Signature": sigHeader } : {}),
    },
    body: payload,
  });
}

/**
 * A `checkout.session.completed` event body. Every field the handler reads is a parameter,
 * because the branches that must NOT grant are the interesting ones.
 */
function completedSession({
  sessionId,
  identityHex,
  credits,
  paymentStatus = "paid",
}: {
  sessionId: string;
  identityHex?: string;
  credits?: string;
  paymentStatus?: string;
}) {
  return JSON.stringify({
    id: `evt_${sessionId}`,
    object: "event",
    type: "checkout.session.completed",
    data: {
      object: {
        id: sessionId,
        object: "checkout_session",
        payment_status: paymentStatus,
        metadata: {
          ...(identityHex === undefined ? {} : { identity_hex: identityHex }),
          ...(credits === undefined ? {} : { credits }),
        },
      },
    },
  });
}

async function creditsOf(identity: string): Promise<number> {
  const rows = await querySqlAsOwner(
    `SELECT credits FROM player_private WHERE identity = x'${identity}'`,
  );
  expect(rows.length, "no player_private row for this identity").toBe(1);
  return Number(col(rows[0], "credits", 0));
}

/**
 * A verified account, which is what a purchase requires: `grant_credits` refuses a guest,
 * because a guest cannot prove the identity is theirs on the next device and the money
 * would be stranded.
 */
async function enterVerified(page: Page, email: string): Promise<string> {
  await enterGame(page, { freshIdentity: true });
  await mockSendCode(page);
  await page.locator("[title='Account']").click();
  await page.getByRole("button", { name: "Link email" }).click();
  await verifyEmailViaUi(page, email);
  await expect(page.getByRole("button", { name: "Change email" })).toBeVisible({ timeout: 15000 });
  const { primary } = await readIdentities(page);
  expect(primary, "no primary identity after verifying").toBeTruthy();
  return primary;
}

test.describe("Checkout session creation", () => {
  test("a request with no token is refused", async () => {
    const res = await fetch(`${EXPRESS}/api/create-checkout-session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pack: 100 }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/token/i);
  });

  test("a pack that is not on the price list is refused", async ({ page }) => {
    await enterGame(page);
    const token = await getToken(page);

    // 250 is not one of the three configured packs. The pack is resolved server-side from
    // its credit amount precisely so a client cannot name its own price.
    const res = await fetch(`${EXPRESS}/api/create-checkout-session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, pack: 250 }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/unknown pack/i);
  });

  test("a client-sent price or credit figure cannot widen the purchase", async ({ page }) => {
    await enterGame(page);
    const token = await getToken(page);

    // Extra fields a caller might hope are trusted. The endpoint reads only `pack`, so an
    // unknown pack is still an unknown pack however it is dressed up.
    const res = await fetch(`${EXPRESS}/api/create-checkout-session`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        pack: 999999,
        credits: 999999,
        priceId: "price_test_100",
        amount: 1,
      }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/unknown pack/i);
  });
});

test.describe("Credit pack offer", () => {
  test("lists every configured pack with the bonus of the sale running now", async () => {
    // Unstubbed: this is the server's own answer. The test server's Stripe key is a
    // placeholder, so reading prices fails and the offer comes back without them, which is
    // the degraded answer the panel must still be able to render.
    const res = await fetch(`${EXPRESS}/api/credit-packs?locales=de-CH,en`);
    expect(res.ok).toBe(true);
    const offer = (await res.json()) as CreditPackOffer;
    const sale = activeSale(Date.now());
    expect(offer.currency).toBeNull();
    expect(offer.sale?.id ?? null).toBe(sale?.id ?? null);
    expect(offer.packs.map((p) => p.credits)).toEqual([...CREDIT_PACK_CREDITS]);
    expect(offer.packs.map((p) => p.bonusCredits)).toEqual(CREDIT_PACK_CREDITS.map((c) => bonusCredits(c, sale)));
  });

  test("ignores a malformed locale list", async () => {
    const res = await fetch(`${EXPRESS}/api/credit-packs?locales=${encodeURIComponent("<script>,".repeat(50))}`);
    expect(res.ok).toBe(true);
  });
});

test.describe("Webhook signature handling", () => {
  test("a delivery with no signature header is refused", async () => {
    const res = await postWebhook(completedSession({ sessionId: "cs_nosig" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/signature/i);
  });

  test("a forged signature is refused", async ({ page }) => {
    const identity = await enterVerified(page, "forged@test.swarm.game");
    const before = await creditsOf(identity);

    const payload = completedSession({ sessionId: "cs_forged", identityHex: identity, credits: "500" });
    // Correctly formed, signed with the wrong secret. This is the case that decides whether
    // anyone who can reach the endpoint can mint currency.
    const res = await postWebhook(payload, signWebhook(payload, "whsec_not_the_secret"));

    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/invalid signature/i);
    await page.waitForTimeout(1000);
    expect(await creditsOf(identity), "a forged webhook granted credits").toBe(before);
  });

  test("a replayed body with a stale timestamp is refused", async ({ page }) => {
    const identity = await enterVerified(page, "stale@test.swarm.game");
    const before = await creditsOf(identity);

    const payload = completedSession({ sessionId: "cs_stale", identityHex: identity, credits: "500" });
    // Signed with the real secret, but timestamped outside Stripe's default tolerance, so
    // constructEvent rejects it. A captured delivery must not be replayable indefinitely.
    const longAgo = Math.floor(Date.now() / 1000) - 60 * 60 * 24;
    const res = await postWebhook(payload, signWebhook(payload, WEBHOOK_SECRET, longAgo));

    expect(res.status).toBe(400);
    await page.waitForTimeout(1000);
    expect(await creditsOf(identity), "a stale replay granted credits").toBe(before);
  });
});

test.describe("Granting credits from a paid session", () => {
  test("a paid session credits the account named in its metadata", async ({ page }) => {
    const identity = await enterVerified(page, "paid@test.swarm.game");
    const before = await creditsOf(identity);

    const payload = completedSession({
      sessionId: "cs_paid_once",
      identityHex: identity,
      credits: "500",
    });
    const res = await postWebhook(payload, signWebhook(payload));
    expect(res.status, await res.text()).toBe(200);

    await expect.poll(() => creditsOf(identity), { timeout: 15000 }).toBe(before + 500);
  });

  test("a redelivery of the same session does not credit twice", async ({ page }) => {
    const identity = await enterVerified(page, "redeliver@test.swarm.game");
    const before = await creditsOf(identity);

    // Same session id both times, which is what Stripe sends when it retries.
    const payload = completedSession({
      sessionId: "cs_redelivered",
      identityHex: identity,
      credits: "200",
    });
    expect((await postWebhook(payload, signWebhook(payload))).status).toBe(200);
    await expect.poll(() => creditsOf(identity), { timeout: 15000 }).toBe(before + 200);

    expect((await postWebhook(payload, signWebhook(payload))).status).toBe(200);
    await page.waitForTimeout(2000);
    expect(await creditsOf(identity), "the redelivery double-credited").toBe(before + 200);
  });

  test("an unpaid session grants nothing", async ({ page }) => {
    const identity = await enterVerified(page, "unpaid@test.swarm.game");
    const before = await creditsOf(identity);

    const payload = completedSession({
      sessionId: "cs_unpaid",
      identityHex: identity,
      credits: "500",
      paymentStatus: "unpaid",
    });
    // Accepted and acknowledged, because there is nothing for Stripe to retry — just no grant.
    expect((await postWebhook(payload, signWebhook(payload))).status).toBe(200);

    await page.waitForTimeout(2000);
    expect(await creditsOf(identity), "an unpaid session was credited").toBe(before);
  });

  test("a session with no credit figure grants nothing", async ({ page }) => {
    const identity = await enterVerified(page, "nocredits@test.swarm.game");
    const before = await creditsOf(identity);

    const payload = completedSession({ sessionId: "cs_nometa", identityHex: identity });
    expect((await postWebhook(payload, signWebhook(payload))).status).toBe(200);

    await page.waitForTimeout(2000);
    expect(await creditsOf(identity), "a session with no credit figure was credited").toBe(before);
  });

  test("a non-numeric or negative credit figure grants nothing", async ({ page }) => {
    const identity = await enterVerified(page, "badcredits@test.swarm.game");
    const before = await creditsOf(identity);

    for (const credits of ["abc", "0", "-500"]) {
      const sessionId = `cs_bad_${credits}`;
      const payload = completedSession({ sessionId, identityHex: identity, credits });
      const res = await postWebhook(payload, signWebhook(payload));
      // A negative figure cannot even be encoded as the reducer's u64, so the handler either
      // filters it (200) or fails the grant and asks Stripe to retry (500). Both are correct;
      // what must never happen is a balance change.
      expect([200, 500], `unexpected status for credits=${credits}`).toContain(res.status);
    }

    await page.waitForTimeout(2000);
    expect(await creditsOf(identity), "a malformed credit figure moved the balance").toBe(before);
  });

  test("a guest is not credited, because a purchase needs a verified account", async ({ page }) => {
    // The other side of `require_verified_player` in grant_credits: a guest's identity in the
    // metadata must not resolve into a balance, or the money lands somewhere unrecoverable.
    await enterGame(page, { freshIdentity: true });
    const { primary: identity } = await readIdentities(page);
    expect(identity).toBeTruthy();
    const before = await creditsOf(identity);

    const payload = completedSession({
      sessionId: "cs_guest",
      identityHex: identity,
      credits: "500",
    });
    const res = await postWebhook(payload, signWebhook(payload));
    // The reducer refuses, the await throws, and the handler 500s so Stripe redelivers —
    // which is the right outcome: the purchase is not silently dropped, and not granted.
    expect([200, 500]).toContain(res.status);

    await page.waitForTimeout(2000);
    expect(await creditsOf(identity), "a guest account was credited").toBe(before);
  });

  test("an event type the handler does not act on is acknowledged and ignored", async ({ page }) => {
    const identity = await enterVerified(page, "othertype@test.swarm.game");
    const before = await creditsOf(identity);

    // Stripe sends whatever the endpoint is subscribed to; anything but a completed checkout
    // must be a no-op rather than an error that makes Stripe retry forever.
    const payload = JSON.stringify({
      id: "evt_other",
      object: "event",
      type: "payment_intent.succeeded",
      data: { object: { id: "pi_1", metadata: { identity_hex: identity, credits: "500" } } },
    });
    const res = await postWebhook(payload, signWebhook(payload));
    expect(res.status).toBe(200);
    expect((await res.json()).received).toBe(true);

    await page.waitForTimeout(2000);
    expect(await creditsOf(identity), "an unrelated event granted credits").toBe(before);
  });
});
