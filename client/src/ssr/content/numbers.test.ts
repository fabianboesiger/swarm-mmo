// Keeps hand-typed balance figures out of the prose.
//
// The primary guard is in ssr-metadata.spec.ts, which fetches every locale's pages and
// asserts they contain the formatted constants. This one catches the same mistake earlier
// and states it as a rule about the source rather than the output.
//
// A rule that flagged every digit run would flag 500 legitimate ones — "level 1", `<h2>`,
// `&sup2;`, "?login=1" — and a test that cries wolf gets deleted. Two narrower rules instead,
// each chosen because what it matches is almost never anything but a balance figure:
//
//   magnitude    three or more digits, and any digit group carrying a separator
//   unit-adjacent  a two-digit number sitting next to credits / days / hours / probes / energy
//
// Both run over prose with the interpolations, markup and entities stripped, so a number that
// already comes from balance() is invisible to them.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "fs";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";

import { LOCALES, bcp47, type Locale } from "../i18n/locales.js";
import { balance } from "./numbers.js";

const HERE = dirname(fileURLToPath(import.meta.url));

/** Every content module, for every locale. */
function contentSources(): Array<{ path: string; locale: Locale; source: string }> {
  return LOCALES.flatMap((locale) => {
    const dir = resolve(HERE, locale);
    return readdirSync(dir)
      .filter((f) => f.endsWith(".ts"))
      .map((f) => ({
        path: `${locale}/${f}`,
        locale,
        source: readFileSync(join(dir, f), "utf-8"),
      }));
  });
}

/**
 * What a player actually reads, with everything else removed: interpolations (numbers that
 * already come from balance()), code comments and imports, HTML tags and attributes, and HTML
 * entities.
 *
 * Tags collapse to a space rather than to nothing, or `<td>1</td><td>20</td>` would read as
 * the three-digit "120".
 */
function proseOnly(source: string): string {
  return source
    .split("\n")
    .filter((line) => !/^\s*(\/\/|\*|\/\*|import\b)/.test(line))
    .join("\n")
    .replace(/\$\{[^}]*\}/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-zA-Z]+\d*;/g, " ")
    // Percentages are their own class and mostly not balance figures at all: a send dial
    // snaps at 25/50/75/100%, a garrison share is a share. The percentages that ARE
    // constants — the border toll, the sun-control rule — already come from balance(), and
    // the ones a rule could not catch anyway are a single digit ("0.5%/lvl").
    .replace(/\d+(?:[.,]\d+)?\s*%/g, " ");
}

/**
 * The nouns a balance figure is ever attached to, per language. A two-digit number next to
 * one of these is a price, a duration or a garrison; a two-digit number anywhere else is a
 * level, a percentage or an example.
 */
const UNIT_WORDS: Record<Locale, string[]> = {
  en: ["credits?", "days?", "hours?", "minutes?", "probes?", "energy"],
  de: ["Credits?", "Tagen?", "Stunden?", "Minuten?", "Sonden?", "Energie"],
  es: ["créditos?", "días?", "horas?", "minutos?", "sondas?", "energía"],
  fr: ["crédits?", "jours?", "heures?", "minutes?", "sondes?", "énergie"],
  // "gün" only where it is not the start of "güneş", which is a sun and not a day.
  tr: ["kredi", "gün(?!eş)", "saat", "dakika", "sonda", "enerji"],
  zh: ["点数", "天", "小时", "分钟", "个?探针", "能量"],
  // Russian declines each noun, so match by stem rather than a fixed suffix. "день" (day,
  // nominative/accusative singular) is the one form that doesn't share the "дн-" stem the
  // rest of its declension does, so it needs its own alternative.
  ru: ["кредит[а-я]*", "день|дн[а-я]*", "час[а-я]*", "минут[а-я]*", "зонд[а-я]*", "энерги[а-я]*"],
};

/**
 * Numbers that are prose, not mirrors of a constant. Each entry states why, once for every
 * language rather than once per language: the reason is a property of the sentence, not of
 * the translation. "It was awkward to interpolate" is not a reason — that is the case the
 * rule exists for.
 *
 * Values rather than phrases, and subtracted from the matches rather than cut out of the
 * source, so exempting one number in a sentence cannot hide its neighbour.
 */
const PROSE_NUMBERS: Array<{ value: string; why: string }> = [
  { value: "100", why: "'the top 100' on the leaderboard is a rank, not a cost." },
  { value: "24", why: "the length of a day: the rolling window of the moderator action limits, not a tunable constant." },
  { value: "543", why: "the trimming worked example; the figures it derives are interpolated." },
];

describe("prose does not hard-code balance figures", () => {
  it.each(contentSources())("$path quotes no balance figure by hand", ({ locale, source }) => {
    const prose = proseOnly(source);
    const units = UNIT_WORDS[locale].join("|");
    const found = [
      // A digit group carrying a separator — "1,000", "10'000", "1.000" — was formatted for
      // one language, so by hand it is wrong in every locale that groups differently. And it
      // is invisible: the page still renders.
      ...(prose.match(/\b\d{1,3}(?:[,'’.]\d{3})+\b/g) ?? []),
      // Three digits or more is a balance figure nearly every time; levels, percentages and
      // counts in prose are one or two.
      ...(prose.match(/\d{3,}/g) ?? []),
      // Two digits next to a unit noun: a price, a duration, a garrison.
      ...(prose.match(new RegExp(`(?<!\\d)\\d{2}(?!\\d)(?=[^\\d]{0,14}?(?:${units}))`, "g")) ?? []),
    ].map((hit) => hit.replace(/[,'’.]/g, ""));
    const exempt = new Set(PROSE_NUMBERS.map((p) => p.value));
    expect(
      found.filter((hit) => !exempt.has(hit)),
      "write these through balance() in content/numbers.ts instead, so they follow the " +
        "constant and group correctly in every locale",
    ).toEqual([]);
  });

  it.each(LOCALES)("%s formats its numbers with its own separator", (locale) => {
    // The formatter is really the locale's. If bcp47() were ever wired to a constant, this
    // is what would notice; a page-level assertion would not, because English is correct
    // for English.
    const b = balance(locale);
    expect(b.collapseThreshold).toBe((1000).toLocaleString(bcp47(locale)));
    expect(b.thresholdMax).toBe((10000).toLocaleString(bcp47(locale)));
  });
});
