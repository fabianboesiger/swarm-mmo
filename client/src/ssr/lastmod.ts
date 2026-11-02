// The <lastmod> date of each sitemap URL.
//
// A crawler only trusts lastmod if it changes when the page does and not otherwise, so the
// date cannot be the build time. Instead each page's copy is hashed, and
// lastmod.generated.ts records the hash together with the day it last changed. Editing a
// page's text makes lastmod.test.ts fail until `npm run generate:lastmod` stamps the new
// hash with today's date; a layout change touches no copy and moves no date.
//
// The Docker build has no .git, so the date cannot come from the commit history at runtime.
import { createHash } from "node:crypto";
import { CONTENT } from "./content/index.js";
import { PATCH_NOTES } from "./content/patchNotes.js";
import { pathFor, sitemapPages, type PageId } from "./routes.js";
import type { Locale } from "./i18n/locales.js";
import { LASTMOD } from "./lastmod.generated.js";

/**
 * The copy a page renders from, or undefined for a page whose content is not text we write:
 * the leaderboard changes every hour and says so with changefreq, and the patch notes
 * page is dated by its newest entry instead.
 */
function pageCopy(locale: Locale, id: PageId): unknown {
  const c = CONTENT[locale];
  switch (id.kind) {
    case "landing":
      return c.landing;
    case "wiki-hub":
      return c.wikiHub;
    case "wiki-article":
      return c.wiki.find((p) => p.page === id.page);
    case "genre-hub":
      return c.genreHub;
    case "genre-article":
      return c.genre.find((p) => p.page === id.page);
    default:
      return undefined;
  }
}

/** Hash of every hashable sitemap page's copy, keyed by its path. */
export function currentHashes(): Map<string, string> {
  const out = new Map<string, string>();
  for (const { locale, id } of sitemapPages()) {
    const copy = pageCopy(locale, id);
    if (copy === undefined) continue;
    const hash = createHash("sha256").update(JSON.stringify(copy)).digest("hex").slice(0, 16);
    out.set(pathFor(locale, id), hash);
  }
  return out;
}

/** The lastmod for a sitemap page as YYYY-MM-DD, or undefined to leave it out. */
export function lastmodFor(locale: Locale, id: PageId): string | undefined {
  if (id.kind === "patch-notes") return PATCH_NOTES[0]?.at.slice(0, 10);
  return LASTMOD[pathFor(locale, id)]?.date;
}
