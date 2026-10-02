/**
 * Bonus-credit sales as a player sees them: the session-start popup and the pack row in the
 * Customize panel.
 *
 * Whether a sale runs is the server's answer from /api/credit-packs, computed from the real
 * date, so every spec here stubs that endpoint with the answer it needs (enterGame already
 * stubs "no sale" for every other spec, see suppressSale). The schedule itself is covered by
 * packSale.test.ts; the endpoint's unstubbed answer by stripe-purchase.spec.ts. Checkout is
 * stubbed as in cosmetics.spec.ts, because creating a real session is a network call.
 */
import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, enterGameVerified, resetModuleState } from "./helpers/test-utils";
import { CREDIT_PACK_CREDITS } from "../src/balance.generated";

test.beforeAll(async () => { await resetModuleState(); });

const BONUS: Record<number, number> = { 100: 20, 200: 60, 500: 250 };
const PRICES: Record<number, number> = { 100: 199, 200: 379, 500: 799 };

/**
 * Answer /api/credit-packs with a Christmas sale ending in `msLeft`, priced in USD. A context
 * route, like suppressSale's, because the service worker fetches GETs under /api/ itself.
 */
async function stubSale(page: Page, msLeft = 2 * 86_400_000 - 60_000) {
  await page.context().unroute("**/api/credit-packs**");
  await page.context().route("**/api/credit-packs**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        currency: "usd",
        bestValue: 500,
        sale: { kind: "fixed", id: "christmas", endsAtMs: Date.now() + msLeft },
        packs: CREDIT_PACK_CREDITS.map((credits) => ({ credits, unitAmount: PRICES[credits], bonusCredits: BONUS[credits] })),
      }),
    }),
  );
}

/** Record checkout requests and answer them with a fake Checkout URL. */
async function stubCheckout(page: Page): Promise<unknown[]> {
  const bodies: unknown[] = [];
  await page.route("**/api/create-checkout-session", async (route) => {
    bodies.push(JSON.parse(route.request().postData() || "{}"));
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ url: "about:blank" }) });
  });
  return bodies;
}

/** Start a new session on the same account, the way a player reopening the game does. */
async function newSession(page: Page, path = "/play") {
  await page.goto(path);
  await page.locator("canvas").waitFor({ state: "visible", timeout: 20000 });
}

const popup = (page: Page) => page.getByTestId("sale-popup");

test.describe("Sale popup", () => {
  test("a verified player is offered the packs at session start, and can buy one", async ({ page }) => {
    await enterGameVerified(page);
    await stubSale(page);
    const bodies = await stubCheckout(page);
    await newSession(page);

    await expect(popup(page)).toBeVisible({ timeout: 15000 });
    await expect(popup(page).getByRole("heading", { name: "Christmas bonus" })).toBeVisible();
    await expect(popup(page).getByTestId("credit-pack-500")).toContainText("+250 bonus");
    await expect(popup(page).getByTestId("credit-pack-500")).toContainText("$7.99");
    await expect(popup(page).getByTestId("credit-pack-500").getByTestId("credit-pack-best")).toBeVisible();
    await expect(popup(page).getByTestId("credit-pack-sale")).toHaveText(/Christmas bonus ends in 1d 23h/);

    await popup(page).getByTestId("credit-pack-500").click();
    await expect.poll(() => bodies.length, { timeout: 10000 }).toBe(1);
    const sent = bodies[0] as { pack?: number; locales?: string };
    expect(sent.pack).toBe(500);
    expect(sent.locales, "the checkout did not say which currency to charge in").toBeTruthy();
  });

  test("Close dismisses it, and the next session shows it again", async ({ page }) => {
    await enterGameVerified(page);
    await stubSale(page);
    await newSession(page);
    await expect(popup(page)).toBeVisible({ timeout: 15000 });
    await popup(page).getByRole("button", { name: "Close" }).click();
    await expect(popup(page)).toBeHidden();

    await newSession(page);
    await expect(popup(page)).toBeVisible({ timeout: 15000 });
  });

  test("it stays shut outside a sale, for a guest, and on the return from Checkout", async ({ page }) => {
    // Outside a sale: enterGame's own stub answers "no sale".
    await enterGameVerified(page);
    await newSession(page);
    await page.waitForTimeout(2000);
    await expect(popup(page)).toBeHidden();

    // Back from Checkout during a sale.
    await stubSale(page);
    await newSession(page, "/play?purchase=success");
    await page.waitForTimeout(2000);
    await expect(popup(page)).toBeHidden();
  });

  test("a guest is not offered packs they cannot buy", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    await stubSale(page);
    await newSession(page);
    await page.waitForTimeout(2000);
    await expect(popup(page)).toBeHidden();
  });
});

test.describe("Pack row in the Customize panel", () => {
  test("shows the bonus, the price and a countdown that runs down", async ({ page }) => {
    await enterGameVerified(page);
    await stubSale(page, 3 * 60_000 + 30_000);
    await page.getByTestId("btn-skins").click();

    const row = page.locator(".side-panel").getByTestId("credit-packs");
    await expect(row.getByTestId("credit-pack-200")).toContainText("+60 bonus");
    await expect(row.getByTestId("credit-pack-200")).toContainText("$3.79");
    await expect(row.getByTestId("credit-pack-sale")).toHaveText("Christmas bonus ends in 4m");
    // Counts down on its own, without any table change to re-render the panel.
    await expect(row.getByTestId("credit-pack-sale")).toHaveText("Christmas bonus ends in 3m", { timeout: 45000 });
  });

  test("falls back to plain packs when the endpoint fails", async ({ page }) => {
    await enterGameVerified(page);
    await page.context().unroute("**/api/credit-packs**");
    await page.context().route("**/api/credit-packs**", (route) => route.fulfill({ status: 500, body: "" }));
    const bodies = await stubCheckout(page);
    await page.getByTestId("btn-skins").click();

    const row = page.locator(".side-panel").getByTestId("credit-packs");
    for (const credits of CREDIT_PACK_CREDITS) await expect(row.getByTestId(`credit-pack-${credits}`)).toBeVisible();
    await expect(row.getByTestId("credit-pack-price")).toHaveCount(0);
    // Buying still works.
    await row.getByTestId("credit-pack-100").click();
    await expect.poll(() => bodies.length, { timeout: 10000 }).toBe(1);
  });
});
