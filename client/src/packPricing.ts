// Which currency a player sees the credit packs in, and which pack is the best value.
//
// Pure, and imported by client/server.ts as well. This only decides what the panel shows:
// Checkout itself charges in the payer's local currency, which Stripe picks from location.

/** Shown, and charged, when no locale names a region whose currency Stripe has a price in. */
export const FALLBACK_CURRENCY = "usd";

const EURO_REGIONS = [
  "AT", "BE", "CY", "DE", "EE", "ES", "FI", "FR", "GR", "HR", "IE", "IT", "LT", "LU", "LV",
  "MT", "NL", "PT", "SI", "SK",
];

/** ISO 3166 region to ISO 4217 currency, lower case as Stripe writes it. */
const REGION_CURRENCY: Readonly<Record<string, string>> = {
  ...Object.fromEntries(EURO_REGIONS.map((r) => [r, "eur"])),
  CH: "chf",
  LI: "chf",
  US: "usd",
  GB: "gbp",
  CA: "cad",
  AU: "aud",
  NZ: "nzd",
  JP: "jpy",
  CN: "cny",
  KR: "krw",
  IN: "inr",
  BR: "brl",
  MX: "mxn",
  SE: "sek",
  NO: "nok",
  DK: "dkk",
  PL: "pln",
  CZ: "czk",
  HU: "huf",
  TR: "try",
  RU: "rub",
  SG: "sgd",
  HK: "hkd",
};

/** The region subtag of a BCP 47 tag (`de-CH` gives `CH`, `zh-Hans-CN` gives `CN`), if any. */
function regionOf(tag: string): string | null {
  for (const part of tag.split(/[-_]/).slice(1)) {
    if (/^[A-Za-z]{2}$/.test(part)) return part.toUpperCase();
    if (/^\d{3}$/.test(part)) return null;
  }
  return null;
}

/**
 * The currency for a player's locale list, restricted to the ones Stripe has a price in.
 * The first tag whose region maps to an available currency wins; otherwise USD.
 */
export function currencyForLocales(tags: readonly string[], available: readonly string[]): string {
  for (const tag of tags) {
    const region = regionOf(tag);
    const currency = region ? REGION_CURRENCY[region] : undefined;
    if (currency && available.includes(currency)) return currency;
  }
  return FALLBACK_CURRENCY;
}

/** Parses the `locales` the client sends: a comma list, capped, never trusted beyond that. */
export function parseLocales(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  return raw
    .split(",")
    .map((t) => t.trim())
    .filter((t) => /^[A-Za-z0-9_-]{2,35}$/.test(t))
    .slice(0, 10);
}

/** How much more credits per unit of money a pack must give before it is called the best value. */
const BEST_VALUE_MARGIN = 1.01;

/**
 * The pack with the most base credits per unit of money, or null when none beats every other
 * by the margin. Linear prices therefore show no badge at all.
 */
export function bestValuePack(packs: readonly { credits: number; unitAmount: number }[]): number | null {
  const rated = packs.filter((p) => p.unitAmount > 0).map((p) => ({ credits: p.credits, rate: p.credits / p.unitAmount }));
  if (rated.length < 2) return null;
  rated.sort((a, b) => b.rate - a.rate);
  return rated[0].rate > rated[1].rate * BEST_VALUE_MARGIN ? rated[0].credits : null;
}
