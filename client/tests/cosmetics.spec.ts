/**
 * The Cosmetics panel: the skins list, the credit-pack row and the verification gate.
 *
 * The colour slider and its confirm dialog are covered in panel-hardening.spec.ts, and the
 * invite link in z-referral.spec.ts. What was missing is everything to do with skins: buying
 * one, equipping it, and the gate that stops an unverified account spending. Those reducers
 * were reached only by `callAsPlayer("buy_skin", ...)` in reducer-guards.spec.ts, which
 * bypasses the panel entirely, so no test clicked any of these buttons.
 *
 * Credits are granted through the Stripe webhook rather than by writing the column, so the
 * balance the panel reads arrives the way a real one does. `SET credits = ...` over the SQL
 * endpoint would work too, but the webhook path is already proven in stripe-purchase.spec.ts
 * and it keeps this file honest about how a player actually gets a balance.
 */
import { test, expect, type Page } from "./helpers/base-test";
import crypto from "crypto";
import {
  enterGame,
  resetModuleState,
  querySql,
  mockSendCode,
  verifyEmailViaUi,
  readIdentities,
  execSql,
  E2E_STRIPE_WEBHOOK_SECRET,
} from "./helpers/test-utils";
import { col, querySqlAsOwner } from "./helpers/db";
import { SKIN_PRICE_CREDITS, PARTICLE_EFFECT_PRICE_CREDITS } from "../src/balance.generated";
import { ANIMATIONS, skinPrice } from "../src/animations";
import { makeT } from "../src/i18n/t";

/** The Buy button's label as the panel renders it, digit grouping included ("Buy · 1,000"). */
const buyLabel = (price: number): string => makeT("en")("skins.buyFor", price);
import { PARTICLE_EFFECTS, particleEffectPrice } from "../src/particleEffects";
import { EMOTES, ITEM_KIND_EMOTE, emotePrice } from "../src/emotes";

const EXPRESS = "http://127.0.0.1:8081";
// Firefly. Cheap enough that a 500-credit grant covers it twice over, which is what the
// "buy then equip" test needs.
const FIREFLY = { id: 1, label: "Firefly", price: SKIN_PRICE_CREDITS[1] };
// Glow. Same reasoning as FIREFLY above, on the particle-effects registry instead of skins.
const GLOW = { id: 1, label: "Glow", price: PARTICLE_EFFECT_PRICE_CREDITS[1] };

test.beforeAll(async () => { await resetModuleState(); });

const openCosmetics = (page: Page) => page.getByTestId("btn-skins").click();

async function creditsOf(identity: string): Promise<number> {
  const rows = await querySqlAsOwner(`SELECT credits FROM player_private WHERE identity = x'${identity}'`);
  expect(rows.length, "no player_private row").toBe(1);
  return Number(col(rows[0], "credits", 0));
}

async function unlockedSkins(identity: string): Promise<number[]> {
  const rows = await querySqlAsOwner(
    `SELECT item_id FROM player_unlock WHERE player_id = x'${identity}' AND item_kind = 0`,
  );
  return rows.map((r) => Number(col(r, "item_id", 0))).sort();
}

async function equippedSkin(identity: string): Promise<number> {
  const rows = await querySql(`SELECT animation FROM player WHERE identity = x'${identity}'`);
  expect(rows.length, "no player row").toBe(1);
  return Number(col(rows[0], "animation", 0));
}

async function unlockedEffects(identity: string): Promise<number[]> {
  const rows = await querySqlAsOwner(
    `SELECT item_id FROM player_unlock WHERE player_id = x'${identity}' AND item_kind = 1`,
  );
  return rows.map((r) => Number(col(r, "item_id", 0))).sort();
}

async function equippedEffect(identity: string): Promise<number> {
  const rows = await querySql(`SELECT particle_effect FROM player WHERE identity = x'${identity}'`);
  expect(rows.length, "no player row").toBe(1);
  return Number(col(rows[0], "particle_effect", 0));
}

/** Pay `amount` credits in through the webhook, the way a real purchase arrives. */
async function grantCredits(identity: string, amount: number, sessionId: string) {
  const payload = JSON.stringify({
    id: `evt_${sessionId}`,
    object: "event",
    type: "checkout.session.completed",
    data: {
      object: {
        id: sessionId,
        object: "checkout_session",
        payment_status: "paid",
        metadata: { identity_hex: identity, credits: String(amount) },
      },
    },
  });
  const timestamp = Math.floor(Date.now() / 1000);
  const sig = crypto
    .createHmac("sha256", E2E_STRIPE_WEBHOOK_SECRET)
    .update(`${timestamp}.${payload}`)
    .digest("hex");
  const res = await fetch(`${EXPRESS}/api/stripe-webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Stripe-Signature": `t=${timestamp},v1=${sig}` },
    body: payload,
  });
  expect(res.status, await res.text()).toBe(200);
  await expect.poll(() => creditsOf(identity), { timeout: 15000 }).toBeGreaterThanOrEqual(amount);
}

/** A verified account, which is what spending requires. */
async function enterVerified(page: Page, email: string): Promise<string> {
  await enterGame(page, { freshIdentity: true });
  await mockSendCode(page);
  await page.locator("[title='Account']").click();
  await page.getByRole("button", { name: "Link email" }).click();
  await verifyEmailViaUi(page, email);
  await expect(page.getByRole("button", { name: "Change email" })).toBeVisible({ timeout: 15000 });
  await page.locator(".side-panel button[aria-label='Close']").click();
  const { primary } = await readIdentities(page);
  expect(primary).toBeTruthy();
  return primary;
}

test.describe("Skins", () => {
  test("every skin in the registry is listed at its price", async ({ page }) => {
    // The panel builds this list from ANIMATIONS, so a style added there reaches players
    // without any further wiring. What that also means is that a style added without a
    // price entry would be offered for nothing, which is what this walks the whole list
    // for rather than checking one row.
    const identity = await enterVerified(page, "skinlist@test.swarm.game");
    await grantCredits(identity, 100, "cs_skins_list");

    await openCosmetics(page);
    for (const a of ANIMATIONS) {
      // Scoped to the label's own row: a skin's price can coincide with a particle effect's
      // (both registries render Buy buttons in the same panel), so a page-wide lookup by
      // price text alone would be ambiguous.
      const row = page.getByText(a.label, { exact: true }).first().locator("..");
      await expect(row).toBeVisible({ timeout: 10000 });
      if (a.id === 0) continue;
      const price = skinPrice(a.id);
      expect(price, `skin ${a.id} (${a.label}) is free client-side`).toBeGreaterThan(0);
      await expect(
        row.getByRole("button", { name: buyLabel(price) }),
        `no priced Buy button for ${a.label}`,
      ).toBeVisible({ timeout: 10000 });
    }
  });

  test("buying a skin spends the credits and unlocks it, then Equip wears it", async ({ page }) => {
    const identity = await enterVerified(page, "skins@test.swarm.game");
    await grantCredits(identity, 500, "cs_skins_buy");
    expect(await unlockedSkins(identity), "the account already owns a skin").toEqual([]);

    await openCosmetics(page);
    // The label div's parent PanelBox, not `.side-panel` itself: that class covers the whole
    // panel (skins AND particle effects), so filtering it by text scopes to nothing narrower
    // than the full list and its "Equip"/"Equipped" buttons would be ambiguous between the
    // two sections' own "None" row (equipped by default).
    const row = page.getByText(FIREFLY.label, { exact: true }).locator("..");
    await expect(row).toBeVisible({ timeout: 10000 });

    const before = await creditsOf(identity);
    await row.getByRole("button", { name: buyLabel(FIREFLY.price) }).click();
    // Spending always goes through the confirm dialog.
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect.poll(() => unlockedSkins(identity), { timeout: 15000 }).toEqual([FIREFLY.id]);
    expect(await creditsOf(identity), "the skin was not paid for").toBe(before - FIREFLY.price);

    // Owned, so the row now offers Equip instead of Buy. Scoped to this row: the particle
    // effects list below has its own "None" entry, equipped by default, so an unscoped
    // lookup would also match its "Equipped" button.
    const equip = row.getByRole("button", { name: "Equip", exact: true });
    await expect(equip, "an owned skin still shows Buy").toBeVisible({ timeout: 10000 });
    await equip.click();

    await expect.poll(() => equippedSkin(identity), { timeout: 15000 }).toBe(FIREFLY.id);
    // And the button settles on the state that says so, with no second Equip to press.
    await expect(row.getByRole("button", { name: "Equipped" })).toBeVisible({ timeout: 10000 });
    await expect(row.getByRole("button", { name: "Equipped" })).toBeDisabled();
  });

  test("cancelling the confirm dialog buys nothing", async ({ page }) => {
    const identity = await enterVerified(page, "skincancel@test.swarm.game");
    await grantCredits(identity, 500, "cs_skins_cancel");
    const before = await creditsOf(identity);

    await openCosmetics(page);
    const row = page.getByText(FIREFLY.label, { exact: true }).locator("..");
    await row.getByRole("button", { name: buyLabel(FIREFLY.price) }).click();
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.waitForTimeout(1500);
    expect(await unlockedSkins(identity), "cancelling still unlocked the skin").toEqual([]);
    expect(await creditsOf(identity), "cancelling still spent credits").toBe(before);
  });

  test("a skin costing more than the balance cannot be bought", async ({ page }) => {
    const identity = await enterVerified(page, "skinpoor@test.swarm.game");
    // Deliberately just short of the cheapest skin.
    await grantCredits(identity, FIREFLY.price - 1, "cs_skins_poor");

    await openCosmetics(page);
    // Scoped to Firefly's own row: its price can coincide with a particle effect's (both
    // registries render Buy buttons in the same panel), so a page-wide lookup by price text
    // alone would be ambiguous.
    const row = page.getByText(FIREFLY.label, { exact: true }).locator("..");
    const buy = row.getByRole("button", { name: buyLabel(FIREFLY.price) });
    await expect(buy, "an unaffordable skin was still offered").toBeDisabled();

    // And the server refuses it too, so the disabled attribute is not the only thing
    // standing between the player and a free skin.
    await buy.click({ force: true }).catch(() => {});
    await page.waitForTimeout(1500);
    expect(await unlockedSkins(identity)).toEqual([]);
  });
});

test.describe("Particle effects", () => {
  test("every particle effect in the registry is listed at its price", async ({ page }) => {
    // Mirrors the skins listing test: the panel builds this list from PARTICLE_EFFECTS, so
    // an effect added there reaches players without any further wiring, and one added
    // without a price entry would be offered for nothing.
    const identity = await enterVerified(page, "efflist@test.swarm.game");
    await grantCredits(identity, 100, "cs_effects_list");

    await openCosmetics(page);
    for (const eff of PARTICLE_EFFECTS) {
      // Scoped to the label's own row: see the equivalent skins test for why a page-wide
      // lookup by price text alone is not reliable once both registries can share a price.
      // "None" is also ambiguous with the skins list's own "None" row; the particle-effects
      // section renders second in the DOM, so its "None" is the last match.
      const label = page.getByText(eff.label, { exact: true });
      const row = (eff.id === 0 ? label.last() : label).locator("..");
      await expect(row).toBeVisible({ timeout: 10000 });
      if (eff.id === 0) continue;
      const price = particleEffectPrice(eff.id);
      expect(price, `effect ${eff.id} (${eff.label}) is free client-side`).toBeGreaterThan(0);
      await expect(
        row.getByRole("button", { name: buyLabel(price) }),
        `no priced Buy button for ${eff.label}`,
      ).toBeVisible({ timeout: 10000 });
    }
  });

  test("buying a particle effect spends the credits and unlocks it, then Equip wears it", async ({ page }) => {
    const identity = await enterVerified(page, "effects@test.swarm.game");
    await grantCredits(identity, 500, "cs_effects_buy");
    expect(await unlockedEffects(identity), "the account already owns an effect").toEqual([]);

    await openCosmetics(page);
    // See the equivalent skins test for why this is the label's parent PanelBox rather
    // than `.side-panel` itself.
    const row = page.getByText(GLOW.label, { exact: true }).locator("..");
    await expect(row).toBeVisible({ timeout: 10000 });

    const before = await creditsOf(identity);
    await row.getByRole("button", { name: buyLabel(GLOW.price) }).click();
    // Spending always goes through the confirm dialog.
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect.poll(() => unlockedEffects(identity), { timeout: 15000 }).toEqual([GLOW.id]);
    expect(await creditsOf(identity), "the effect was not paid for").toBe(before - GLOW.price);

    // Owned, so the row now offers Equip instead of Buy. Scoped to this row: the skins list
    // above has its own "None" entry, equipped by default, so an unscoped lookup would also
    // match its "Equipped" button.
    const equip = row.getByRole("button", { name: "Equip", exact: true });
    await expect(equip, "an owned effect still shows Buy").toBeVisible({ timeout: 10000 });
    await equip.click();

    await expect.poll(() => equippedEffect(identity), { timeout: 15000 }).toBe(GLOW.id);
    // And the button settles on the state that says so, with no second Equip to press.
    await expect(row.getByRole("button", { name: "Equipped" })).toBeVisible({ timeout: 10000 });
    await expect(row.getByRole("button", { name: "Equipped" })).toBeDisabled();
  });

  test("cancelling the confirm dialog buys nothing", async ({ page }) => {
    const identity = await enterVerified(page, "effcancel@test.swarm.game");
    await grantCredits(identity, 500, "cs_effects_cancel");
    const before = await creditsOf(identity);

    await openCosmetics(page);
    const row = page.getByText(GLOW.label, { exact: true }).locator("..");
    await row.getByRole("button", { name: buyLabel(GLOW.price) }).click();
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.waitForTimeout(1500);
    expect(await unlockedEffects(identity), "cancelling still unlocked the effect").toEqual([]);
    expect(await creditsOf(identity), "cancelling still spent credits").toBe(before);
  });

  test("a particle effect costing more than the balance cannot be bought", async ({ page }) => {
    const identity = await enterVerified(page, "effpoor@test.swarm.game");
    // Deliberately just short of the cheapest effect.
    await grantCredits(identity, GLOW.price - 1, "cs_effects_poor");

    await openCosmetics(page);
    // Scoped to Glow's own row: its price can coincide with a skin's (both registries
    // render Buy buttons in the same panel), so a page-wide lookup by price text alone
    // would be ambiguous.
    const row = page.getByText(GLOW.label, { exact: true }).locator("..");
    const buy = row.getByRole("button", { name: buyLabel(GLOW.price) });
    await expect(buy, "an unaffordable effect was still offered").toBeDisabled();

    // And the server refuses it too, so the disabled attribute is not the only thing
    // standing between the player and a free effect.
    await buy.click({ force: true }).catch(() => {});
    await page.waitForTimeout(1500);
    expect(await unlockedEffects(identity)).toEqual([]);
  });
});

test.describe("The verification gate", () => {
  test("a guest is told to verify, and the credit packs are inert", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const { primary: identity } = await readIdentities(page);

    await openCosmetics(page);
    // The gate copy is the panel's own explanation of why nothing here can be pressed.
    await expect(page.getByText(/verify/i).first()).toBeVisible({ timeout: 10000 });

    // The pack buttons are disabled, so a real click cannot reach them. A forced one proves
    // the same thing from the other side: no checkout is even attempted.
    let checkoutCalls = 0;
    await page.route("**/api/create-checkout-session", (route) => {
      checkoutCalls++;
      return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    });
    await page.getByRole("button", { name: "+100" }).click({ force: true, timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(1000);
    expect(checkoutCalls, "an unverified account started a checkout").toBe(0);

    // Nothing was bought either.
    expect(await unlockedSkins(identity)).toEqual([]);
  });

  test("a guest holding credits still cannot press Buy or Apply", async ({ page }) => {
    // Meteorites pay credits to guests too, so a balance alone must not unlock a spend the
    // server refuses without a verified account.
    await enterGame(page, { freshIdentity: true });
    const { primary: identity } = await readIdentities(page);
    await execSql(`UPDATE player_private SET credits = 1000 WHERE identity = x'${identity}'`);
    await expect.poll(() => creditsOf(identity), { timeout: 10000 }).toBe(1000);

    await openCosmetics(page);
    await expect(page.getByText("Credits: 1,000")).toBeVisible({ timeout: 10000 });
    const panel = page.locator(".side-panel");
    const buys = panel.getByRole("button", { name: /^Buy · / });
    expect(await buys.count()).toBeGreaterThan(0);
    for (let i = 0; i < (await buys.count()); i++) await expect(buys.nth(i)).toBeDisabled();
    await expect(panel.getByRole("button", { name: /^Apply colou?r/ })).toBeDisabled();
  });

  test("a verified account can start a checkout from a credit pack", async ({ page }) => {
    await enterVerified(page, "packs@test.swarm.game");

    // The real endpoint would have to call Stripe, which e2e cannot do, so the response is
    // stubbed. What is under test is the panel: that the pack button is live once verified
    // and that it asks for the pack it displays.
    const bodies: unknown[] = [];
    await page.route("**/api/create-checkout-session", async (route) => {
      bodies.push(JSON.parse(route.request().postData() || "{}"));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ url: "https://checkout.stripe.test/session" }),
      });
    });

    await openCosmetics(page);
    await page.getByRole("button", { name: "+200" }).click();

    await expect.poll(() => bodies.length, { timeout: 10000 }).toBe(1);
    const sent = bodies[0] as { pack?: number; token?: string };
    expect(sent.pack, "the button asked for a different pack than it shows").toBe(200);
    expect(sent.token, "the checkout went out unauthenticated").toBeTruthy();
  });
});

test.describe("Emotes", () => {
  const SKULL = EMOTES.find((e) => e.slug === "skull")!;

  async function unlockedEmotes(identity: string): Promise<number[]> {
    const rows = await querySqlAsOwner(
      `SELECT item_id FROM player_unlock WHERE player_id = x'${identity}' AND item_kind = ${ITEM_KIND_EMOTE}`,
    );
    return rows.map((r) => Number(col(r, "item_id", 0))).sort();
  }

  test("buying an emote spends the credits and puts it in the emote ring", async ({ page }) => {
    const price = emotePrice(SKULL.id);
    expect(price, "the skull emote is free").toBeGreaterThan(0);
    const identity = await enterVerified(page, "emotes@test.swarm.game");
    await grantCredits(identity, 100, "cs_emote_buy");

    await openCosmetics(page);
    const row = page.getByTestId(`skins-emote-${SKULL.slug}`);
    const before = await creditsOf(identity);
    await row.getByRole("button", { name: buyLabel(price) }).click({ timeout: 10000 });
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect.poll(() => unlockedEmotes(identity), { timeout: 15000 }).toEqual([SKULL.id]);
    expect(await creditsOf(identity), "the emote was not paid for").toBe(before - price);
    await expect(row).toContainText("Owned", { timeout: 10000 });
    await page.locator(".side-panel button[aria-label='Close']").click();

    // The bought emote is now in the ring of the player's own home planet, which
    // `enterGame` left at the centre of the screen.
    const box = (await page.locator("canvas").first().boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.getByTestId("radial-emote").click({ timeout: 10000 });
    await page.getByTestId(`emote-${SKULL.slug}`).click({ timeout: 10000 });

    const planets = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${identity}'`);
    const home = Number(col(planets[0], "planet_id", 0));
    await expect
      .poll(async () => (await querySql(`SELECT emote FROM emote WHERE target_kind = 0 AND target_id = ${home}`))
        .map((r) => Number(col(r, "emote", 0))), { timeout: 10000 })
      .toEqual([SKULL.id]);
  });
});
