// The locales the site is published in.
//
// Adding an entry to LOCALES is the switch that turns on a locale's routes, its hreflang
// alternates and its sitemap entries. It is also the only edit that is not mechanical:
// every Record<Locale, ...> below stops compiling until the new locale has an entry, and
// that compiler output is the list of what a translation has to supply.
//
// JSX-free, and free of DOM and Node globals: vite.config.ts imports this to build its dev
// proxy table, and the Playwright specs import it too.

export const LOCALES = ["en", "de", "es", "fr", "tr", "zh", "ru"] as const;
export type Locale = (typeof LOCALES)[number];

/** English is served at the root and always has been, so its URLs carry no prefix. */
export const DEFAULT_LOCALE: Locale = "en";

/** <html lang> and the hreflang attribute. */
const HTML_LANG: Record<Locale, string> = {
  en: "en",
  de: "de",
  es: "es",
  fr: "fr",
  tr: "tr",
  // Written script, not a country: the site ships Simplified only.
  zh: "zh-Hans",
  ru: "ru",
};

/** og:locale wants a territory, unlike hreflang. */
const OG_LOCALE: Record<Locale, string> = {
  en: "en_US",
  de: "de_DE",
  es: "es_ES",
  fr: "fr_FR",
  tr: "tr_TR",
  zh: "zh_CN",
  ru: "ru_RU",
};

/**
 * The tag Intl formatting uses.
 *
 * German maps to de-DE, so thousands group with a dot: 1.000, 33.835.000. Swiss German
 * would group with an apostrophe instead (1'000); the audience decides this, not the
 * project's own location.
 *
 * Changing it is this one line on both sides - the game has the same map in
 * src/i18n/locale.ts and a test holds the two in step - plus any figure a translation
 * spelled out by hand, which numbers.test.ts lists.
 */
const BCP47: Record<Locale, string> = {
  en: "en-US",
  de: "de-DE",
  // Neutral Spanish: no regional grouping quirks, and 1.000 like most of the
  // Spanish-speaking world writes it.
  es: "es",
  fr: "fr-FR",
  tr: "tr-TR",
  zh: "zh-Hans",
  ru: "ru-RU",
};

/** Shown in the language switcher, in its own language. */
export const LOCALE_NAME: Record<Locale, string> = {
  en: "English",
  de: "Deutsch",
  es: "Español",
  fr: "Français",
  tr: "Türkçe",
  zh: "简体中文",
  ru: "Русский",
};

export const htmlLang = (l: Locale): string => HTML_LANG[l];
export const ogLocale = (l: Locale): string => OG_LOCALE[l];
export const bcp47 = (l: Locale): string => BCP47[l];

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** The Express mount prefix for a locale's routers ("" for the default locale). */
export const mountPrefix = (l: Locale): string => (l === DEFAULT_LOCALE ? "" : `/${l}`);

/**
 * `path` as served in `locale`. The default locale owns the bare path, so English URLs are
 * exactly what they were before locales existed and nothing needs redirecting.
 */
export function localePath(locale: Locale, path: string): string {
  if (locale === DEFAULT_LOCALE) return path;
  return path === "/" ? `/${locale}/` : `/${locale}${path}`;
}
