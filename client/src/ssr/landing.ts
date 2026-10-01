// Express router for the landing page at "/". The copy lives in content/<locale>/landing.ts.
//
// The game moved to PLAY_PATH so this URL can be crawlable HTML: the SPA rendered nothing
// a crawler could read, which left the site's most-linked page with no content on it.
import express from "express";
import { CONTENT } from "./content/index.js";
import { renderLanding } from "./pages/Landing.js";
import { genreCards } from "./genre.js";
import { wikiCards } from "./wiki.js";
import { DEFAULT_LOCALE, type Locale } from "./i18n/locales.js";
import { isValidReferralCode } from "../constants.js";
import { sendHtml, PERSONALIZED_HTML_CACHE_CONTROL } from "./http.js";
import { createRenderCache } from "./renderCache.js";

/**
 * Referral links are `swarm-mmo.com/?ref=CODE` and the code is read by the SPA, which now
 * lives one hop away. Carry a valid code over on the Play links so an invite that lands
 * here still pays out; anything that is not a code is dropped rather than reflected back
 * into the page.
 */
function referralCode(ref: unknown): string | undefined {
  if (typeof ref !== "string" || !isValidReferralCode(ref)) return undefined;
  return ref.trim().toUpperCase();
}

/** Express router serving the landing page at "/" for one locale. */
export function createLandingRouter(locale: Locale): express.Router {
  const router = express.Router();
  const cached = createRenderCache();

  router.get("/", (req, res) => {
    // The referral code is the only dynamic thing on the page, and it is on a minority of
    // visits, so the plain page is memoized and an invite link renders fresh. Caching by
    // code instead would let a link generator grow the map without bound.
    const ref = referralCode(req.query.ref);
    if (ref === undefined) {
      sendHtml(res, cached("landing", () => renderLanding(locale, wikiCards(locale), genreCards(locale))));
      return;
    }
    // Personalized to this one visitor (their invite code is baked into the Play
    // links), so it must never be memoized here or cached by anything downstream —
    // see `PERSONALIZED_HTML_CACHE_CONTROL`.
    sendHtml(res, renderLanding(locale, wikiCards(locale), genreCards(locale), ref), PERSONALIZED_HTML_CACHE_CONTROL);
  });

  return router;
}

/** Exposed for tests: the page HTML with no referral code attached. */
export function renderLandingPage(locale: Locale = DEFAULT_LOCALE): string {
  return renderLanding(locale, wikiCards(locale), genreCards(locale));
}

/** Exposed for tests: the questions the page and its rich result share. */
export const LANDING_FAQ = CONTENT[DEFAULT_LOCALE].landing.faq;
