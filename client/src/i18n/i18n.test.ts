import { describe, expect, it } from "vitest";

import { de } from "./de.js";
import { es } from "./es.js";
import { fr } from "./fr.js";
import { tr } from "./tr.js";
import { zh } from "./zh.js";
import { ru } from "./ru.js";
import { en } from "./en.js";
import { COMPACT_FROM, makeFmt } from "./format.js";
import { DEFAULT_LOCALE, LOCALES, LOCALE_NAME, bcp47, isLocale } from "./locale.js";
import { LENGTH_LIMITS, RIM_MAX_CHARS, displayWidth } from "./limits.js";
import { hasKey, makeT } from "./t.js";
import type { Fmt } from "./format.js";
import { PSEUDO_LOCALE, pseudo } from "./pseudo.js";
import type { Catalog } from "./types.js";

/** Every locale's catalogue, reached the way the resolver reaches it. */
const CATALOGS: Record<string, Catalog> = { en, de, es, fr, tr, zh, ru };

const words = {
  justNow: en["time.justNow"],
  minutes: en["time.minutesAgo"],
  hours: en["time.hoursAgo"],
  days: en["time.daysAgo"],
};

describe("resolving keys", () => {
  it("returns plain entries and calls function entries", () => {
    const t = makeT(DEFAULT_LOCALE);
    expect(t("time.justNow")).toBe("just now");
    expect(t("noun.planet", 1)).toBe("planet");
    expect(t("noun.planet", 2)).toBe("planets");
  });

  it("echoes an unknown key instead of throwing", () => {
    // Reachable from data, not from code: an event-log row written by a newer server
    // module can name a key this bundle does not have. This runs inside a list render and
    // inside the canvas draw loop, where a throw costs the frame.
    const t = makeT(DEFAULT_LOCALE) as (key: string) => string;
    expect(() => t("log.notARealKey")).not.toThrow();
    expect(t("log.notARealKey")).toBe("log.notARealKey");
  });

  it("knows which keys it has", () => {
    expect(hasKey("noun.planet")).toBe(true);
    expect(hasKey("noun.notAThing")).toBe(false);
    // Inherited properties are not entries.
    expect(hasKey("toString")).toBe(false);
  });

  it("returns a stable reference so it is safe in a dependency array", () => {
    expect(makeT(DEFAULT_LOCALE)).toBe(makeT(DEFAULT_LOCALE));
  });
});

describe("formatting", () => {
  it.each(LOCALES)("%s groups numbers its own way", (locale) => {
    const f = makeFmt(locale, words);
    // Against Intl rather than a literal, so this keeps meaning something for a locale
    // that groups with an apostrophe or a dot.
    expect(f.n(12400)).toBe((12400).toLocaleString(bcp47(locale)));
    expect(f.n(12400)).not.toBe("12400");
  });

  it.each(LOCALES)("%s shortens large counts and leaves small ones exact", (locale) => {
    const f = makeFmt(locale, words);
    const compact = new Intl.NumberFormat(bcp47(locale), { notation: "compact", maximumFractionDigits: 1 });
    expect(f.compact(999)).toBe(f.n(999));
    expect(f.compact(COMPACT_FROM - 1)).toBe(f.n(COMPACT_FROM - 1));
    expect(f.compact(12_400)).toBe(compact.format(12_400));
    expect(f.compact(3_100_000)).toBe(compact.format(3_100_000));
    expect(f.compact(5_000_000_000)).toBe(compact.format(5_000_000_000));
    // Shorter than the grouped number, which is the whole point.
    expect(f.compact(5_000_000_000).length).toBeLessThan(f.n(5_000_000_000).length);
  });

  it("shortens to K, M and B in English", () => {
    const f = makeFmt("en", words);
    expect(f.compact(12_400)).toBe("12.4K");
    expect(f.compact(3_100_000)).toBe("3.1M");
    expect(f.compact(5_000_000_000)).toBe("5B");
  });

  it.each(LOCALES)("%s picks plural forms through Intl, not through English's rules", (locale) => {
    const f = makeFmt(locale, words);
    // Asserted against Intl rather than against "one"/"other" literals: Chinese has no
    // singular category at all, so select(1) is "other" there. Hard-coding English's two
    // categories is exactly the assumption this catalogue exists to remove.
    const cldr = new Intl.PluralRules(bcp47(locale));
    for (const n of [0, 1, 2, 11, 100]) {
      expect(f.pluralCat(n), `${locale} disagrees with Intl at ${n}`).toBe(cldr.select(n));
    }
    // f.plural picks the singular only where the language has one.
    const singular = cldr.select(1) === "one";
    expect(f.plural(1, "A", "B")).toBe(singular ? "A" : "B");
    expect(f.plural(2, "A", "B")).toBe("B");
  });

  it("shows the two largest units of a time remaining", () => {
    const f = makeFmt("en", words);
    const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;
    expect(f.span(2 * DAY + 5 * HOUR)).toBe("2d 5h");
    expect(f.span(14 * DAY)).toBe("14d 0h");
    expect(f.span(5 * HOUR + 32 * MIN)).toBe("5h 32m");
    expect(f.span(HOUR)).toBe("1h 0m");
    expect(f.span(32 * MIN)).toBe("32m");
    // Rounds up: "0m" beside a garrison that still stands would contradict the game.
    expect(f.span(MIN + 1)).toBe("2m");
    expect(f.span(1)).toBe("1m");
    expect(f.span(0)).toBe("1m");
  });

  it("names those units in the player's language", () => {
    const ms = 2 * 86_400_000 + 5 * 3_600_000;
    expect(makeFmt("fr", words).span(ms)).toBe("2j 5h");
    expect(makeFmt("zh", words).span(ms)).toBe("2天 5小时");
  });

  it("buckets relative time at the boundaries", () => {
    const now = 1_000_000_000;
    const f = makeFmt(DEFAULT_LOCALE, words, () => now);
    const ago = (seconds: number) => f.ago(now - seconds * 1000);

    expect(ago(0)).toBe("just now");
    expect(ago(59)).toBe("just now");
    expect(ago(60)).toBe("1m ago");
    expect(ago(59 * 60)).toBe("59m ago");
    expect(ago(60 * 60)).toBe("1h ago");
    expect(ago(23 * 3600)).toBe("23h ago");
    expect(ago(24 * 3600)).toBe("1d ago");
    // A timestamp in the future is not a negative age.
    expect(f.ago(now + 60_000)).toBe("just now");
  });

  it("formats durations as digits, which need no translation", () => {
    const f = makeFmt(DEFAULT_LOCALE, words);
    expect(f.duration(65_000)).toBe("1:05");
    expect(f.duration(3_725_000)).toBe("1:02:05");
  });
});

describe("catalogue completeness", () => {
  it.each(LOCALES)("%s is published with a name and a usable Intl tag", (locale) => {
    expect(isLocale(locale)).toBe(true);
    expect(LOCALE_NAME[locale]).toBeTruthy();
    expect(() => new Intl.NumberFormat(bcp47(locale))).not.toThrow();
    expect(CATALOGS[locale], `${locale} has no catalogue`).toBeDefined();
  });

  it.each(LOCALES)("%s has exactly the English key set", (locale) => {
    // The compiler already enforces this for a catalogue typed as Catalog. This catches
    // the case where one was added to the map without that annotation.
    const expected = Object.keys(en).sort();
    expect(Object.keys(CATALOGS[locale]).sort()).toEqual(expected);
  });

  it.each(LOCALES)("%s keeps length-constrained labels within budget", (locale) => {
    const catalog = CATALOGS[locale] as Record<string, unknown>;
    for (const [prefix, max] of Object.entries(LENGTH_LIMITS)) {
      for (const key of Object.keys(catalog).filter((k) => k.startsWith(prefix))) {
        const value = catalog[key];
        expect(typeof value, `${key} should be a plain string`).toBe("string");
        const label = value as string;
        // Width, not length: a CJK glyph is about two Latin characters wide, so nine of
        // them would run off an arc sized for nine letters.
        const width = displayWidth(label);
        expect(width, `${key} is ${width} wide, budget is ${max}`).toBeLessThanOrEqual(max);
        // The arc does not wrap, so a two-word label overflows even within the budget.
        expect(label, `${key} must be one word`).not.toMatch(/\s/);
      }
    }
  });
});

describe("the catalogue type constrains a translation", () => {
  it("rejects a catalogue that is missing a key, has an extra one, or mistypes an entry", () => {
    // Type-level assertions. vitest strips types, so what proves these is `tsc -b` during
    // `npm run build` - the @ts-expect-error comments fail the build if the error they
    // claim stops happening, which is what would mean the guarantee had been lost.

    // @ts-expect-error - missing every key but one
    const missing: Catalog = { "time.justNow": "jetzt" };

    const extra: Catalog = {
      ...en,
      // @ts-expect-error - a key the English catalogue does not define
      "noun.invented": "nope",
    };

    const tooManyArgs: Catalog = {
      ...en,
      // @ts-expect-error - noun.planet is called with (Fmt, number) and nothing more
      "noun.planet": (_f: Fmt, _n: number, _extra: string) => "planet",
    };

    const wrongReturn: Catalog = {
      ...en,
      // @ts-expect-error - entries render to a string
      "noun.planet": (_f: Fmt, n: number) => n,
    };

    const wrongType: Catalog = {
      ...en,
      // @ts-expect-error - time.justNow is a plain string, not a function
      "time.justNow": () => "just now",
    };

    // Not asserted, because TypeScript permits it and so does JavaScript: an entry may
    // declare fewer parameters than it is called with. A translation whose plural form
    // does not depend on the count is allowed to ignore it.
    const fewerArgs: Catalog = { ...en, "noun.planet": () => "planet" };

    expect([missing, extra, tooManyArgs, wrongReturn, wrongType, fewerArgs]).toHaveLength(6);
  });
});

describe("the pseudo-locale", () => {
  it("expands and accents every entry, arguments included", () => {
    // Wrapping the rendered sentence rather than the template is what makes an English
    // value interpolated into a translated string visible.
    const plain = pseudo["time.justNow"] as string;
    expect(plain).toMatch(/^⟦.*⟧$/);
    expect(plain).not.toContain("just now");

    const rendered = (pseudo["noun.planet"] as (f: unknown, n: number) => string)(
      makeFmt(DEFAULT_LOCALE, words),
      2,
    );
    expect(rendered).toMatch(/^⟦.*⟧$/);
  });

  it("covers exactly the English key set", () => {
    expect(Object.keys(pseudo).sort()).toEqual(Object.keys(en).sort());
  });

  it("is not a shipped language", () => {
    // It is a test instrument. A pseudo-locale in LOCALES would appear in the language
    // switcher and in the sitemap.
    expect(LOCALES as readonly string[]).not.toContain(PSEUDO_LOCALE);
  });

  it("pins the rim labels that have no room to grow", () => {
    // English fits the nine-character rim budget comfortably, which says nothing about
    // whether the budget is real. The pseudo-locale expands by roughly what German costs,
    // so a label that overflows here is one no translator can fix by choosing a better
    // word: it needs a bigger button, an abbreviation, or no label at all.
    //
    // Pinned rather than left to fail, because this is a design decision and not a defect
    // in the catalogue. The list is what a translation has to resolve first, and a change
    // to it should be a deliberate edit here.
    const noHeadroom = Object.keys(en)
      .filter((k) => k.startsWith("rim."))
      // The brackets are a marker, not part of the word.
      .filter((k) => displayWidth((pseudo[k as keyof Catalog] as string).slice(1, -1)) > RIM_MAX_CHARS)
      .sort();

    expect(noHeadroom).toEqual([
      "rim.account",
      "rim.incoming",
    ]);
  });
});
