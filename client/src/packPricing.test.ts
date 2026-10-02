import { describe, it, expect } from "vitest";
import { bestValuePack, currencyForLocales, parseLocales } from "./packPricing";

const AVAILABLE = ["usd", "chf", "eur", "gbp"];

describe("currencyForLocales", () => {
  it.each([
    [["de-CH"], "chf"],
    [["fr-FR"], "eur"],
    [["en-GB"], "gbp"],
    [["en-US"], "usd"],
    [["zh-Hans-CN", "de-DE"], "eur"],
  ])("%j gives %s", (tags, currency) => {
    expect(currencyForLocales(tags, AVAILABLE)).toBe(currency);
  });

  it("falls back to USD", () => {
    expect(currencyForLocales(["de"], AVAILABLE)).toBe("usd");
    expect(currencyForLocales(["es-419"], AVAILABLE)).toBe("usd");
    expect(currencyForLocales(["xx-ZZ"], AVAILABLE)).toBe("usd");
    expect(currencyForLocales(["ja-JP"], AVAILABLE)).toBe("usd");
    expect(currencyForLocales([], AVAILABLE)).toBe("usd");
  });
});

describe("parseLocales", () => {
  it("keeps well-formed tags only", () => {
    expect(parseLocales("de-CH, en ,<script>,")).toEqual(["de-CH", "en"]);
    expect(parseLocales(undefined)).toEqual([]);
    expect(parseLocales(Array(20).fill("en").join(","))).toHaveLength(10);
  });
});

describe("bestValuePack", () => {
  it("shows no badge on linear prices", () => {
    expect(bestValuePack([{ credits: 100, unitAmount: 100 }, { credits: 200, unitAmount: 200 }, { credits: 500, unitAmount: 500 }])).toBeNull();
  });

  it("picks the pack with the most credits per unit of money", () => {
    expect(bestValuePack([{ credits: 100, unitAmount: 100 }, { credits: 200, unitAmount: 190 }, { credits: 500, unitAmount: 400 }])).toBe(500);
  });
});
