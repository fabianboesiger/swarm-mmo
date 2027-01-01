// Picking a language for a reader who has not chosen one.
//
// Pure, so it can be tested without a request: parsing Accept-Language is fiddly enough
// that it deserves its own tests rather than being buried in a middleware.
import { DEFAULT_LOCALE, isLocale, type Locale } from "./locales.js";

/**
 * Name of the cookie that records an explicit choice.
 *
 * An explicit choice always beats the browser's header. Without that the language
 * switcher could not work: a reader with a German browser who picks English would be
 * redirected straight back to German by the next request.
 *
 * The game reads the same cookie (see src/i18n/locale.ts), so choosing a language on the
 * site carries into the game without putting anything in the URL.
 */
export const LOCALE_COOKIE = "swarm_lang";

/** One entry of an Accept-Language header. */
interface Preference {
  tag: string;
  quality: number;
}

/**
 * Parse Accept-Language into preferences, best first.
 *
 * `de-CH,de;q=0.9,en;q=0.8` becomes de-CH, de, en. Malformed entries are dropped rather
 * than throwing: this runs on every request and the header is attacker-controlled.
 */
export function parseAcceptLanguage(header: string): Preference[] {
  return header
    .split(",")
    .map((part): Preference | null => {
      const [tag, ...params] = part.trim().split(";");
      if (!tag) return null;
      const q = params
        .map((p) => /^\s*q\s*=\s*([0-9.]+)\s*$/i.exec(p))
        .find((m): m is RegExpExecArray => m !== null);
      const quality = q ? Number(q[1]) : 1;
      if (!Number.isFinite(quality) || quality <= 0) return null;
      return { tag: tag.trim().toLowerCase(), quality };
    })
    .filter((p): p is Preference => p !== null)
    // Stable within a quality band, which is what the spec says to do with ties.
    .sort((a, b) => b.quality - a.quality);
}

/**
 * The published locale a reader most likely wants, or null if none of their languages is
 * published and the default should stand.
 *
 * Matching is on the primary subtag, so de-AT and de-CH both select "de". A wildcard is
 * ignored: "*" means "anything will do", and for a reader who said that, the default is
 * as good an answer as any.
 */
export function negotiateLocale(header: string | undefined): Locale | null {
  if (!header) return null;
  for (const { tag } of parseAcceptLanguage(header)) {
    if (tag === "*") return null;
    const primary = tag.split("-")[0];
    if (isLocale(primary)) return primary;
  }
  return null;
}

/** The locale recorded by an explicit choice, if the cookie holds a published one. */
export function localeFromCookie(cookieHeader: string | undefined): Locale | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name !== LOCALE_COOKIE) continue;
    // Compared undecoded: a locale code has nothing to escape, and decoding a malformed
    // value throws.
    const value = rest.join("=").trim();
    // Anything that is not a published locale is ignored rather than trusted: a cookie is
    // as attacker-controlled as a query parameter.
    if (isLocale(value)) return value;
  }
  return null;
}

/**
 * Where a request for a default-locale page should actually go.
 *
 * Returns null to serve the page as asked, which is the answer for a reader who has
 * chosen, for a crawler that sent no header, and for anyone whose languages are not
 * published.
 */
export function redirectLocaleFor(
  cookieHeader: string | undefined,
  acceptLanguage: string | undefined,
): Locale | null {
  // An explicit choice ends it, in both directions: it also stops a reader who chose the
  // default locale from being redirected away from it.
  if (localeFromCookie(cookieHeader) !== null) return null;
  const wanted = negotiateLocale(acceptLanguage);
  if (wanted === null || wanted === DEFAULT_LOCALE) return null;
  return wanted;
}
