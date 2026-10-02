import { describe, it, expect } from "vitest";
import { checkoutPlan, creditPackOffer, offerCurrency, type PriceTable } from "./packOffer";
import { activeSale, irregularWindow, SALE_CONFIG } from "./packSale";

const PRICES: PriceTable = new Map([
  [100, new Map([["usd", 199], ["chf", 190], ["eur", 199]])],
  [200, new Map([["usd", 379], ["chf", 360], ["eur", 379]])],
  [500, new Map([["usd", 799], ["chf", 760]])],
]);

/** An instant with no sale, and one inside the first irregular sale that no fixed sale displaces. */
function instants(): { quiet: number; onSale: number } {
  for (let c = 0; c < 50; c++) {
    const w = irregularWindow(SALE_CONFIG.irregular, c);
    if (activeSale(w.startMs)?.kind === "irregular" && activeSale(w.startMs - 1) === null) {
      return { quiet: w.startMs - 1, onSale: w.startMs };
    }
  }
  throw new Error("no irregular sale in the first 50 cycles");
}

describe("offerCurrency", () => {
  it("only offers a currency every pack has", () => {
    expect(offerCurrency(["fr-FR"], PRICES)).toBe("usd");
    expect(offerCurrency(["de-CH"], PRICES)).toBe("chf");
    expect(offerCurrency(["de"], PRICES)).toBe("usd");
  });

  it("is null without prices", () => {
    expect(offerCurrency(["de-CH"], null)).toBeNull();
  });

  it("falls back to a shared currency when Stripe has no USD", () => {
    const noUsd: PriceTable = new Map([...PRICES].map(([k, v]) => [k, new Map([...v].filter(([c]) => c !== "usd"))]));
    expect(offerCurrency(["en-US"], noUsd)).toBe("chf");
  });
});

describe("creditPackOffer", () => {
  const { quiet, onSale } = instants();

  it("prices every pack and marks the best value", () => {
    const o = creditPackOffer(["de-CH"], PRICES, quiet);
    expect(o.currency).toBe("chf");
    expect(o.packs.map((p) => p.unitAmount)).toEqual([190, 360, 760]);
    expect(o.bestValue).toBe(500);
    expect(o.sale).toBeNull();
    expect(o.packs.every((p) => p.bonusCredits === 0)).toBe(true);
  });

  it("carries the sale and each pack's bonus, with or without prices", () => {
    for (const prices of [PRICES, null]) {
      const o = creditPackOffer(["en-US"], prices, onSale);
      expect(o.sale?.kind).toBe("irregular");
      expect(o.packs.map((p) => p.bonusCredits)).toEqual([10, 30, 125]);
    }
    expect(creditPackOffer(["en-US"], null, onSale)).toMatchObject({ currency: null, bestValue: null });
  });
});

describe("checkoutPlan", () => {
  const { quiet, onSale } = instants();

  it("grants base credits outside a sale and base plus bonus during one", () => {
    expect(checkoutPlan(500, ["de-CH"], PRICES, quiet)).toEqual({ credits: 500, bonusCredits: 0, saleId: null, currency: "chf" });
    const plan = checkoutPlan("500", ["de-CH"], PRICES, onSale);
    expect(plan).toMatchObject({ credits: 625, bonusCredits: 125, currency: "chf" });
    expect(plan?.saleId).toMatch(/^irregular-\d+$/);
  });

  it("refuses a pack that does not exist", () => {
    expect(checkoutPlan(300, [], PRICES, quiet)).toBeNull();
    expect(checkoutPlan("abc", [], PRICES, quiet)).toBeNull();
  });
});
