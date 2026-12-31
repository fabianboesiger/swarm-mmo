// The language the game is displayed in.
//
// An external store rather than a React context: the catalogue is also read from modules
// that are not components - logDetail.ts renders event-log rows, and client/server.ts
// reads the same catalogue in Node to build push notifications - and a context cannot
// reach those. It is also the pattern already used by installPrompt.ts.
//
// No React import here, and no window access at module scope: this module is loaded by
// the Express server as well as the browser.

/**
 * The languages the game is shipped in. Kept in step with the website's list in
 * src/ssr/i18n/locales.ts by a test rather than by an import, because that module reaches
 * into the content directory and the SPA has no business bundling the wiki.
 */
export const LOCALES = ["en", "de", "es", "fr", "tr", "zh", "ru"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** The tag Intl formatting uses. See the note in src/ssr/i18n/locales.ts on the choice of
 *  German territory; a test holds the two maps in step. */
const BCP47: Record<Locale, string> = {
  en: "en-US",
  de: "de-DE",
  es: "es",
  fr: "fr-FR",
  tr: "tr-TR",
  zh: "zh-Hans",
  ru: "ru-RU",
};
export const bcp47 = (locale: Locale): string => BCP47[locale];

/** Shown in a language picker, in its own language. */
export const LOCALE_NAME: Record<Locale, string> = {
  en: "English",
  de: "Deutsch",
  es: "Español",
  fr: "Français",
  tr: "Türkçe",
  zh: "简体中文",
  ru: "Русский",
};

/** Where the choice is kept for this browser. */
const STORAGE_KEY = "swarm_lang";

/**
 * The website writes the same name as a cookie when a reader picks a language from its
 * switcher. Reading it here is what carries that choice into the game: the site links to
 * /play without a ?lang= for the default locale, so without the cookie a reader who chose
 * English with a German browser would land back in German.
 */
function localeFromCookie(): Locale | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name !== STORAGE_KEY) continue;
    // Compared as it stands: a locale tag has nothing to escape, and decoding would throw on
    // a stray `%` and stop the game from loading.
    const value = rest.join("=").trim();
    if (renderable(value)) return value as Locale;
  }
  return null;
}

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * A path on the website, as served in `locale`: what the game must link to so the wiki, the
 * landing page and the leaderboard open in the language the player is playing in.
 *
 * Mirrors localePath() in src/ssr/i18n/locales.ts, which is what the Express side actually
 * routes on, and parity.test.ts holds the two in step. The duplication is the same trade
 * LOCALES makes above: that module reaches into the wiki content, and the SPA does not
 * bundle the wiki.
 *
 * Anything that is not a published locale falls back to the default one. The pseudo-locale
 * is the case that matters: it has no pages, so /xx/wiki would be a 404.
 */
export function sitePath(locale: Locale | string, path: string): string {
  if (!isLocale(locale) || locale === DEFAULT_LOCALE) return path;
  return path === "/" ? `/${locale}/` : `/${locale}${path}`;
}

let current: Locale = DEFAULT_LOCALE;
const listeners = new Set<() => void>();

/**
 * A tag the running build can render: a published locale, or the pseudo-locale when this
 * is not a production build. Injected by t.ts rather than imported, because the catalogue
 * registry lives there and importing it here would be a cycle.
 */
let renderable: (tag: string) => boolean = isLocale;

export function registerRenderableLocales(check: (tag: string) => boolean): void {
  renderable = check;
}

/**
 * Where the language comes from, in order: an explicit ?lang= on the URL, then the cookie
 * the site's language switcher writes, then whatever was stored last, then the browser's
 * own preference, then English.
 *
 * The URL wins and is written through to storage, so following a link from the German
 * site sets the language for later direct visits too. Anything that is not a published
 * locale is ignored rather than trusted: all three of these are attacker-controlled.
 */
function detect(): Locale {
  if (typeof window === "undefined") return DEFAULT_LOCALE;

  const fromUrl = new URLSearchParams(window.location.search).get("lang");
  if (fromUrl && renderable(fromUrl)) {
    try {
      localStorage.setItem(STORAGE_KEY, fromUrl);
    } catch {
      // Private browsing, or storage disabled. The URL still applies for this visit.
    }
    return fromUrl as Locale;
  }

  const chosen = localeFromCookie();
  if (chosen) return chosen;

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && renderable(stored)) return stored as Locale;
  } catch {
    // As above.
  }

  const preferences = navigator.languages ?? [navigator.language];
  for (const tag of preferences) {
    const base = tag.split("-")[0];
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}

/** Called once at start-up, before the first render. */
export function initLocale(): void {
  current = detect();
  document.documentElement.lang = current;
}

export const getLocale = (): Locale => current;

/** For useSyncExternalStore's server snapshot, and for any non-browser caller. */
export const getServerLocale = (): Locale => DEFAULT_LOCALE;

export function setLocale(next: Locale): void {
  if (next === current) return;
  current = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Not worth failing a language switch over.
  }
  if (typeof document !== "undefined") document.documentElement.lang = next;
  for (const listener of listeners) listener();
}

export function subscribeLocale(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}
