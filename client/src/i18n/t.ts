// Resolving a catalogue key to a string.
//
// No React import and no window access: client/server.ts loads this in Node to render push
// notifications from the same catalogue the panel renders them from.
import { en } from "./en.js";
import { makeFmt, type AgoWords, type Fmt } from "./format.js";
import { DEFAULT_LOCALE, type Locale } from "./locale.js";
import { PSEUDO_LOCALE, pseudo } from "./pseudo.js";
import type { Catalog, Key } from "./types.js";

/**
 * Vite defines import.meta.env in the browser bundle; Node, which loads this module to
 * render push notifications, does not. Read defensively rather than declared, so this file
 * type-checks under both the app and the server tsconfig.
 */
const IS_DEV = (import.meta as { env?: { DEV?: boolean } }).env?.DEV === true;

/**
 * The catalogues this process has in hand.
 *
 * `en` is always here. It is the fallback for a missing key, the type the other
 * catalogues are checked against, and the one language that must be renderable before
 * anything can be fetched.
 *
 * The rest arrive through `registerCatalog`, because a player reads one language and
 * shipping five put four unread copies of every string in front of every first load.
 */
const CATALOGS: Partial<Record<Locale, Catalog>> = { en };

/**
 * How to fetch a published catalogue that is not `en`. The dynamic import is what makes
 * each one its own chunk.
 *
 * This map is also the answer to "is this tag a language we could render", which is why
 * it is keyed by every published locale rather than only the unloaded ones.
 */
const CATALOG_LOADERS: Record<string, () => Promise<Catalog>> = {
  de: () => import("./de.js").then((m) => m.de),
  es: () => import("./es.js").then((m) => m.es),
  fr: () => import("./fr.js").then((m) => m.fr),
  tr: () => import("./tr.js").then((m) => m.tr),
  zh: () => import("./zh.js").then((m) => m.zh),
  ru: () => import("./ru.js").then((m) => m.ru),
};

/**
 * Make a catalogue resolvable. Dropping the memo matters: anything that asked for this
 * locale before it arrived was answered in English and cached under that tag.
 */
export function registerCatalog(locale: Locale, catalog: Catalog): void {
  CATALOGS[locale] = catalog;
  cache.delete(locale);
}

/**
 * Fetch and register a locale's catalogue. A no-op for one already in hand, and for a tag
 * that names no published language.
 *
 * Callers must await this BEFORE the locale becomes the one being rendered — `main.tsx`
 * does it between `initLocale` and the first render. Rendering first would show English
 * and then swap, and `makeT` has no way to tell "this language has no such key" from
 * "this language has not arrived yet".
 */
export async function loadCatalog(locale: Locale | string): Promise<void> {
  if (CATALOGS[locale as Locale] || TEST_CATALOGS[locale]) return;
  const load = CATALOG_LOADERS[locale];
  if (!load) return;
  registerCatalog(locale as Locale, await load());
}

/**
 * Catalogues reachable at runtime but not published: today just the pseudo-locale, which
 * exists to prove no string is hardcoded and must never appear in the language switcher.
 *
 * Registered only outside a production build, so it cannot be reached by typing ?lang= at
 * the live game.
 */
const TEST_CATALOGS: Record<string, Catalog> = IS_DEV ? { [PSEUDO_LOCALE]: pseudo } : {};

/**
 * Whether a tag names a catalogue the running build can render, published or not.
 *
 * Asks what is fetchable, not what is loaded. A locale whose chunk has not been pulled yet
 * is still a language this build renders, and `detect()` runs before any of them arrive.
 */
export function isRenderableLocale(tag: string): boolean {
  return tag in CATALOG_LOADERS || tag in CATALOGS || tag in TEST_CATALOGS;
}

/**
 * The arguments a key takes, read off the English entry. A plain-string entry takes none,
 * and a function entry takes everything after the Fmt.
 *
 * This is what makes `t("log.incoming", name)` fail to compile when the entry wants a
 * count as well.
 */
export type Args<K extends Key> = (typeof en)[K] extends (f: Fmt, ...args: infer A) => string
  ? A
  : [];

export type TFunc = <K extends Key>(key: K, ...args: Args<K>) => string;

/** Whether a string names a catalogue entry. For keys arriving over the wire. */
export function hasKey(key: string): key is Key {
  return Object.prototype.hasOwnProperty.call(en, key);
}

const cache = new Map<string, TFunc>();

export function makeT(locale: Locale | string): TFunc {
  const cached = cache.get(locale);
  // Memoised so `t` is referentially stable and safe in a dependency array.
  if (cached) return cached;

  const catalog: Catalog = CATALOGS[locale as Locale] ?? TEST_CATALOGS[locale] ?? en;
  const words: AgoWords = {
    justNow: catalog["time.justNow"],
    minutes: catalog["time.minutesAgo"],
    hours: catalog["time.hoursAgo"],
    days: catalog["time.daysAgo"],
  };
  const fmt = makeFmt(locale as Locale, words);

  const t = (<K extends Key>(key: K, ...args: Args<K>): string => {
    const entry = catalog[key] ?? en[key];
    if (entry === undefined) {
      // Unreachable through the type system, but reachable from data: an event-log row
      // written by a newer server module can name a key this bundle does not have. Echo
      // the key rather than throwing - this runs inside a list render and inside the draw
      // loop, and a throw there takes the frame with it.
      if (IS_DEV) console.error(`[i18n] missing key: ${String(key)}`);
      return String(key);
    }
    if (typeof entry === "string") return entry;
    return (entry as (f: Fmt, ...a: unknown[]) => string)(fmt, ...args);
  }) as TFunc;

  cache.set(locale, t);
  return t;
}

/** The formatter for a locale, for callers that need it without a key. */
export function fmtFor(locale: Locale): Fmt {
  const catalog: Catalog = CATALOGS[locale] ?? en;
  return makeFmt(locale, {
    justNow: catalog["time.justNow"],
    minutes: catalog["time.minutesAgo"],
    hours: catalog["time.hoursAgo"],
    days: catalog["time.daysAgo"],
  });
}

/** The default-locale `t`, for modules with no access to the store. */
export const tDefault: TFunc = makeT(DEFAULT_LOCALE);

/** Test seam: makeT memoises per locale. */
export function clearTCache(): void {
  cache.clear();
}
