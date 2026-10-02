// What GET /api/credit-packs answers and what POST /api/create-checkout-session charges,
// as pure functions of the locale list, the Stripe prices and the time. Both endpoints in
// client/server.ts call these, so the panel shows exactly what Checkout then grants.
import { activeSale, bonusCredits, SALE_CONFIG, type ActiveSale } from "./packSale.js";
import { bestValuePack, currencyForLocales } from "./packPricing.js";

/** Unit amount in the currency's minor unit, keyed by lower-case currency code. */
export type PackPrices = ReadonlyMap<string, number>;

/** The Stripe prices of every pack, keyed by the pack's base credits. */
export type PriceTable = ReadonlyMap<number, PackPrices>;

export type CreditPackOffer = {
  /** Null when the prices could not be read from Stripe; the buttons then show credits only. */
  currency: string | null;
  bestValue: number | null;
  sale: { kind: ActiveSale["kind"]; id: string; endsAtMs: number } | null;
  packs: { credits: number; unitAmount: number | null; bonusCredits: number }[];
};

/** Currencies every pack has a price in, so the whole row is shown in one. */
function sharedCurrencies(prices: PriceTable): string[] {
  const tables = SALE_CONFIG.packs.map((p) => prices.get(p));
  if (tables.some((t) => t === undefined)) return [];
  const [first, ...rest] = tables as PackPrices[];
  return [...first.keys()].filter((c) => rest.every((t) => t.has(c)));
}

/** The currency to show and charge, or null when the price table is missing or empty. */
export function offerCurrency(locales: readonly string[], prices: PriceTable | null): string | null {
  if (!prices) return null;
  const available = sharedCurrencies(prices);
  if (available.length === 0) return null;
  const chosen = currencyForLocales(locales, available);
  // The fallback is only usable if Stripe has it; otherwise the first shared currency.
  return available.includes(chosen) ? chosen : available[0];
}

export function creditPackOffer(locales: readonly string[], prices: PriceTable | null, nowMs: number): CreditPackOffer {
  const sale = activeSale(nowMs);
  const currency = offerCurrency(locales, prices);
  const packs = SALE_CONFIG.packs.map((credits) => ({
    credits,
    unitAmount: currency && prices ? (prices.get(credits)?.get(currency) ?? null) : null,
    bonusCredits: bonusCredits(credits, sale),
  }));
  const priced = packs.flatMap((p) => (p.unitAmount === null ? [] : [{ credits: p.credits, unitAmount: p.unitAmount }]));
  return {
    currency,
    bestValue: priced.length === packs.length ? bestValuePack(priced) : null,
    sale: sale && { kind: sale.kind, id: sale.id, endsAtMs: sale.endsAtMs },
    packs,
  };
}

export type CheckoutPlan = {
  /** What the webhook grants: base credits plus any sale bonus, fixed now. */
  credits: number;
  bonusCredits: number;
  saleId: string | null;
  /** Passed to Stripe so the price charged is the one shown; null leaves Stripe's default. */
  currency: string | null;
};

/** What a checkout for `pack` grants and charges, or null for a pack that does not exist. */
export function checkoutPlan(pack: unknown, locales: readonly string[], prices: PriceTable | null, nowMs: number): CheckoutPlan | null {
  const credits = Number(pack);
  if (!SALE_CONFIG.packs.includes(credits)) return null;
  const sale = activeSale(nowMs);
  const bonus = bonusCredits(credits, sale);
  return { credits: credits + bonus, bonusCredits: bonus, saleId: sale?.id ?? null, currency: offerCurrency(locales, prices) };
}
