// Locale-aware formatting handed to every catalogue entry.
//
// Catalogue entries are functions, and this is their first argument, so a translation can
// format a number or pick a plural form without importing anything.
import { formatTravelTime } from "../gameLogic.js";
import { bcp47, type Locale } from "./locale.js";

export interface Fmt {
  /** A number with the locale's grouping: 12,400 in English, 12'400 in Swiss German. */
  n(value: number | bigint): string;
  /**
   * A count shortened once it passes four digits: 12.4K and 3.1M in English, the locale's
   * own abbreviation elsewhere. Exact below `COMPACT_FROM`. For the map and lists, where a
   * garrison has to fit a body or a column; anything a player types against stays `n`.
   */
  compact(value: number | bigint): string;
  /** A past timestamp as a short relative string. */
  ago(ms: number): string;
  /** A duration as m:ss, or h:mm:ss past an hour. */
  duration(ms: number): string;
  /**
   * Time remaining in its two largest units: "2d 5h", "5h 32m", "32m". Rounds up, so it
   * never reads zero while time remains.
   */
  span(ms: number): string;
  /**
   * Pick a noun form for a count. Two arguments covers English and German; languages with
   * more categories reach for `pluralCat` and a switch.
   */
  plural(count: number, one: string, other: string): string;
  /** The raw CLDR plural category, for languages that need more than two forms. */
  pluralCat(count: number): Intl.LDMLPluralRule;
  /** Items joined the locale's way: "German, French and Chinese" in English. */
  list(items: readonly string[]): string;
}

/** Below this, `compact` prints the exact number: "9,999" is no wider than "10K". */
export const COMPACT_FROM = 10_000;

/**
 * The four relative-time entries `ago` needs. Named as a separate type so format.ts does
 * not have to import the catalogue, which imports format.ts.
 */
export interface AgoWords {
  justNow: string;
  minutes: (f: Fmt, n: number) => string;
  hours: (f: Fmt, n: number) => string;
  days: (f: Fmt, n: number) => string;
}

/**
 * `words` comes from the locale's own catalogue, so the wording is translated while the
 * bucket boundaries stay identical in every language. `now` is a seam for tests.
 */
export function makeFmt(locale: Locale, words: AgoWords, now: () => number = Date.now): Fmt {
  const tag = bcp47(locale);
  const numbers = new Intl.NumberFormat(tag);
  const compactNumbers = new Intl.NumberFormat(tag, { notation: "compact", maximumFractionDigits: 1 });
  const plurals = new Intl.PluralRules(tag);
  const unit = (name: "day" | "hour" | "minute") =>
    new Intl.NumberFormat(tag, { style: "unit", unit: name, unitDisplay: "narrow" });
  const units = { d: unit("day"), h: unit("hour"), m: unit("minute") };
  const lists = new Intl.ListFormat(tag, { style: "long", type: "conjunction" });

  const fmt: Fmt = {
    n: (value) => numbers.format(value),
    compact: (value) => (value < COMPACT_FROM ? numbers : compactNumbers).format(value),
    ago: (ms) => {
      const seconds = Math.floor(Math.max(0, now() - ms) / 1000);
      if (seconds < 60) return words.justNow;
      const minutes = Math.floor(seconds / 60);
      if (minutes < 60) return words.minutes(fmt, minutes);
      const hours = Math.floor(minutes / 60);
      if (hours < 24) return words.hours(fmt, hours);
      return words.days(fmt, Math.floor(hours / 24));
    },
    // Digits and colons only, so it reads the same in every language. Left in gameLogic,
    // where it already has unit tests, rather than moved here for tidiness.
    duration: (ms) => formatTravelTime(ms),
    span: (ms) => {
      const totalMin = Math.max(1, Math.ceil(ms / 60_000));
      const d = Math.floor(totalMin / 1440);
      const h = Math.floor((totalMin % 1440) / 60);
      const m = totalMin % 60;
      if (d > 0) return `${units.d.format(d)} ${units.h.format(h)}`;
      if (h > 0) return `${units.h.format(h)} ${units.m.format(m)}`;
      return units.m.format(m);
    },
    plural: (count, one, other) => (plurals.select(count) === "one" ? one : other),
    pluralCat: (count) => plurals.select(count),
    list: (items) => lists.format(items),
  };

  return fmt;
}
