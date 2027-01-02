// Mounts the crawlable pages, once per published locale.
//
// The default locale mounts at the root, so English URLs are exactly what they were before
// locales existed. Every other locale mounts under its own prefix. An unpublished prefix
// needs no code: it matches no router, falls past express.static and reaches the catch-all
// 404, which is what stops /de/wiki quietly serving English while German is unfinished.
import express from "express";

import { createGenreRouter } from "./genre.js";
import { createLandingRouter } from "./landing.js";
import { createLeaderboardRouter, type SqlQuery } from "./leaderboard.js";
import { createPatchNotesRouter } from "./patchNotes.js";
import { createWikiRouter } from "./wiki.js";
import { DEFAULT_LOCALE, LOCALES, mountPrefix } from "./i18n/locales.js";
import { redirectLocaleFor } from "./i18n/negotiate.js";
import { pathFor, sitemapPages, type PageId } from "./routes.js";

/**
 * Every default-locale path that has a translated equivalent, and which page it is.
 *
 * The page id is the point. Translating a URL segment means a locale's path is not the
 * default path with a prefix bolted on: /space-strategy-games/like-ogame is
 * /de/weltraum-strategiespiele/wie-ogame, not /de/space-strategy-games/like-ogame. Carrying
 * the id and re-resolving it through pathFor() makes it impossible to redirect a reader to
 * a URL that does not exist, which a prefix rewrite cannot promise.
 *
 * Exact paths, so nothing is matched by accident either.
 */
const TRANSLATED: Map<string, PageId> = new Map(
  sitemapPages()
    .filter(({ locale }) => locale === DEFAULT_LOCALE)
    .map(({ locale, id }) => [pathFor(locale, id), id]),
);

/**
 * Every page path in every locale, exactly as pathFor() spells it.
 *
 * Express does not run in strict-routing mode, so /wiki/ answers as well as /wiki and the
 * two are two URLs for one page as far as a crawler is concerned. Anything in this set,
 * requested with one extra trailing slash, is sent to the spelling that is in it. Locale
 * roots are the one path that ends in a slash on purpose (/de/), and they are in the set
 * as themselves, so they are never touched.
 */
const CANONICAL_PATHS: Set<string> = new Set(
  sitemapPages().map(({ locale, id }) => pathFor(locale, id)),
);

function dropTrailingSlash(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  if (!req.path.endsWith("/") || CANONICAL_PATHS.has(req.path)) return next();
  const bare = req.path.slice(0, -1);
  if (!CANONICAL_PATHS.has(bare)) return next();
  const query = req.originalUrl.slice(req.path.length);
  res.redirect(301, `${bare}${query}`);
}

/**
 * Send a reader who has not chosen a language to the one their browser asks for.
 *
 * Only default-locale pages are considered: a prefixed URL is already an explicit
 * statement, and so is a stored choice, which is why the switcher writes a cookie.
 *
 * Deliberately conservative about search:
 *   - 302, not 301. Which language a reader gets is a property of the reader, not of the
 *     URL, and a cached permanent redirect would be wrong for the next person.
 *   - `Vary` names both inputs, so no shared cache serves one reader's language to another.
 *   - A request with no Accept-Language is left alone. Googlebot sends none, so the English
 *     pages stay directly crawlable and the German ones are found through hreflang.
 */
function preferBrowserLanguage(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  const id = TRANSLATED.get(req.path);
  if (!id) return next();

  // Named whether or not this request redirects: the response for a given URL depends on
  // these headers either way, and a cache that does not know that will serve the wrong one.
  //
  // res.vary() appends. setHeader would replace whatever else had already claimed Vary,
  // Accept-Encoding being the usual one.
  res.vary("Accept-Language");
  res.vary("Cookie");

  const wanted = redirectLocaleFor(req.headers.cookie, req.headers["accept-language"]);
  if (!wanted) return next();

  const query = req.originalUrl.slice(req.path.length);
  res.redirect(302, `${pathFor(wanted, id)}${query}`);
}

/**
 * Registration order matters and is the caller's responsibility for one route only: the
 * SPA at PLAY_PATH must already be registered, so a locale prefix can never shadow it.
 * Everything here must come before express.static, because the landing router owns "/".
 */
export function mountSsrRoutes(app: express.Application, sql: SqlQuery): void {
  // The default locale has no prefix, so /en/... would otherwise be a second URL for the
  // same content. Redirect rather than 404: a hand-typed /en/wiki is a reasonable guess,
  // and a 301 keeps any link that picks it up pointing somewhere real.
  app.get(`/${DEFAULT_LOCALE}{/*splat}`, (req, res) => {
    // One leading slash, whatever was asked for: a Location of "//host" or "/\\host" is
    // another site to a browser, so /en//host would send the reader there.
    const rest = req.path.slice(`/${DEFAULT_LOCALE}`.length).replace(/^[/\\]+/, "");
    const query = req.originalUrl.slice(req.path.length);
    res.redirect(301, `/${rest}${query}`);
  });

  app.use(dropTrailingSlash);
  app.use(preferBrowserLanguage);

  for (const locale of LOCALES) {
    const prefix = mountPrefix(locale);
    if (prefix) {
      // `app.use(prefix, ...)` answers both /de and /de/, which would be two URLs for one
      // page. The canonical is /de/, so send /de there.
      //
      // The path is compared exactly. Express does not run in strict-routing mode, so a
      // route registered for "/de" also matches "/de/" - redirecting on both would send
      // the canonical URL to itself.
      app.get(prefix, (req, res, next) => {
        if (req.path !== prefix) return next();
        res.redirect(301, `${prefix}/`);
      });
    }
    app.use(prefix, createLandingRouter(locale));
    app.use(prefix, createWikiRouter(locale));
    app.use(prefix, createGenreRouter(locale));
    app.use(prefix, createLeaderboardRouter(locale, sql));
    app.use(prefix, createPatchNotesRouter(locale));
  }
}
