import { describe, expect, it } from "vitest";
import { CONTENT } from "./index";
import { LOCALES, type Locale } from "../i18n/locales";

/**
 * Which page competes for the "space MMO" search in each language.
 *
 * Three pages could plausibly answer it: the landing page, the genre hub and the space-mmo
 * article. When two of them carry the same title Google splits the signal between them and
 * neither ranks; Search Console showed exactly that after 2db5eb9 (18 Nov 2026) gave the
 * space-mmo article the landing page's title in es, fr, de, ru, tr and zh.
 *
 * The decision, first made in 82da813 (5 Oct 2026): the hub owns the head term, because it
 * is the page that ranks for it. The article takes the shared-galaxy angle. This test keeps
 * a later title tweak from undoing that without anyone noticing.
 */
const HEAD_TERM: Record<Locale, string> = {
  en: "space mmo",
  es: "mmo espacial",
  fr: "mmo spatial",
  de: "weltraum-mmo",
  ru: "ммо про космос",
  tr: "uzay mmo",
  zh: "太空 mmo",
};

// Words that carry no meaning for the overlap: the brand, connectives, and "free" in its
// local forms, which every page in this group can say without targeting anything.
const NOISE = new Set([
  "swarm", "the", "in", "and", "a", "of", "with", "one",
  "el", "en", "y", "para", "con", "una", "de", "la",
  "le", "dans", "et", "une", "seule",
  "im", "und", "mit", "einer",
  "в", "и", "с", "одной", "про",
  "ve", "tek",
  "free", "gratis", "gratuito", "gratuit", "kostenlos", "kostenloses", "бесплатная", "ücretsiz",
]);

const BRAND = /swarm mmo|—+|:/gi;

/** Comparable units of a title: words, or character pairs for Chinese. */
function units(title: string, locale: Locale): Set<string> {
  const t = title.toLowerCase().replace(BRAND, " ");
  if (locale === "zh") {
    const chars = [...t.replace(/[\s\p{P}]/gu, "")];
    return new Set(chars.slice(1).map((c, i) => chars[i] + c));
  }
  return new Set(
    t
      .split(/[\s,.'’-]+/u)
      .map((w) => w.replace(/^mmo.*$/, "mmo"))
      .filter((w) => w && !NOISE.has(w)),
  );
}

function overlap(a: Set<string>, b: Set<string>): number {
  const shared = [...a].filter((x) => b.has(x)).length;
  return shared / new Set([...a, ...b]).size;
}

const MAX_OVERLAP = 0.5;

describe("space MMO query ownership", () => {
  for (const locale of LOCALES) {
    const c = CONTENT[locale];
    const article = c.genre.find((p) => p.page === "space-mmo");

    it(`${locale}: the genre hub carries the head term`, () => {
      expect(c.genreHub.title.toLowerCase()).toContain(HEAD_TERM[locale]);
    });

    // Search Console (Dec 2026) showed the landing page splitting the head term with the hub
    // in es, fr, de, ru and tr, the landing ranking for it no better than the hub. The landing
    // page ranks on the brand; its title says what the game is without the hub's term.
    it(`${locale}: the landing title leaves the head term to the hub`, () => {
      const squash = (s: string) => s.toLowerCase().replace(/[\s-]+/g, "");
      expect(squash(c.landing.title)).not.toContain(squash(HEAD_TERM[locale]));
    });

    it(`${locale}: the space-mmo article does not repeat the landing or hub title`, () => {
      expect(article).toBeDefined();
      const mine = units(article!.title, locale);
      for (const other of [c.landing.title, c.genreHub.title]) {
        const o = overlap(mine, units(other, locale));
        expect(o, `"${article!.title}" vs "${other}"`).toBeLessThan(MAX_OVERLAP);
      }
    });

    it(`${locale}: the space-mmo description does not open like the landing description`, () => {
      const opening = (s: string) => [...s].slice(0, 30).join("").toLowerCase();
      expect(opening(article!.description)).not.toBe(opening(c.landing.description));
    });
  }
});
