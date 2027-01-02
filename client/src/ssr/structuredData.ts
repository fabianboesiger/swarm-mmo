// JSON-LD for the server-rendered pages. One builder per schema.org type, so a
// page states which structured data it carries instead of pasting a blob of JSON
// into its <head>.
//
// Builders only: rendering is the <JsonLd> component's job. Kept JSX-free so the
// Playwright specs can import these without pulling in Preact.
import { CANONICAL_ORIGIN, DISCORD_URL, MAP_SHOT, OG_IMAGE } from "./site.js";
import { htmlLang, type Locale } from "./i18n/locales.js";
import { urlFor, type PageId } from "./routes.js";
import type { QuestionAnswer } from "./types.js";

/**
 * The trail from the site root down to a page.
 *
 * Crumbs are page ids, not URLs, so each one resolves through urlFor() in the locale being
 * rendered: the German breadcrumb names German URLs without the caller assembling them.
 */
export function breadcrumbJsonLd(
  locale: Locale,
  trail: Array<{ name: string; id: PageId }>,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.name,
      item: urlFor(locale, crumb.id),
    })),
  };
}

/**
 * The game itself. Carried by each locale's landing page, and `url` is that page, so the
 * URL, `description` and `inLanguage` all describe the same document.
 *
 * `description` should be the same locale's landing page description, not a fixed English
 * string: `inLanguage` already claims the page is in `locale`, and a rich result showing
 * English text on a German or Spanish search would contradict that.
 */
export function videoGameJsonLd(locale: Locale, description: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: "Swarm MMO",
    url: urlFor(locale, { kind: "landing" }),
    description,
    genre: ["Strategy", "MMO", "Real-Time Strategy"],
    gamePlatform: ["Web Browser", "Mobile Browser"],
    applicationCategory: "Game",
    operatingSystem: "Any",
    playMode: "MultiPlayer",
    numberOfPlayers: { "@type": "QuantitativeValue", minValue: 1 },
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
    },
    image: OG_IMAGE,
    screenshot: `${CANONICAL_ORIGIN}${MAP_SHOT.path}`,
    inLanguage: htmlLang(locale),
  };
}

/**
 * Who publishes the game. "Swarm" alone is shared by several unrelated products, and this
 * is what ties the name, the logo and the Discord server to this site for a search engine.
 * Locale-independent, so it carries no `inLanguage`.
 */
export function organizationJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Swarm MMO",
    url: `${CANONICAL_ORIGIN}/`,
    logo: `${CANONICAL_ORIGIN}/icon-512.png`,
    sameAs: [DISCORD_URL],
  };
}

export function webSiteJsonLd(locale: Locale): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Swarm MMO",
    url: `${CANONICAL_ORIGIN}/`,
    inLanguage: htmlLang(locale),
  };
}

/**
 * The FAQ rich result, built from the same array the page renders, so a question
 * shown to a reader and a question shown to a crawler cannot drift apart. Answers
 * may carry <a> tags for the page; those are stripped here.
 */
export function faqPageJsonLd(items: QuestionAnswer[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((qa) => ({
      "@type": "Question",
      name: qa.question,
      acceptedAnswer: { "@type": "Answer", text: stripTags(qa.answer) },
    })),
  };
}

/**
 * A single wiki guide page. Carries no FAQ of its own; wiki pages answer one topic in
 * prose rather than a question list, unlike the genre comparison pages.
 */
export function articleJsonLd(
  locale: Locale,
  id: PageId,
  page: { heading: string; description: string },
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: page.heading,
    description: page.description,
    url: urlFor(locale, id),
    inLanguage: htmlLang(locale),
    isPartOf: { "@type": "WebSite", name: "Swarm MMO", url: `${CANONICAL_ORIGIN}/` },
  };
}

/** Drop tags and collapse whitespace, for text going into JSON-LD. */
function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
