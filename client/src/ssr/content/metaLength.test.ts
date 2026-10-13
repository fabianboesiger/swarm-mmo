import { describe, expect, it } from "vitest";
import { CONTENT } from "./index";
import { LOCALES } from "../i18n/locales";

/**
 * Search results cut a title at roughly 60-65 characters and a description at roughly
 * 155-160. Past that the end of the text, usually the part that says what the page is
 * for, is replaced by an ellipsis. Counted in code points; Chinese is excluded because a
 * CJK character takes about twice the width and the limits below would not mean anything.
 *
 * Titles are checked on every page. Descriptions only on the landing pages and the genre
 * hub, the pages Search Console shows ranking for non-brand queries; most wiki and genre
 * article descriptions are still longer and are left to a separate rewrite.
 */
const TITLE_MAX = 65;
const DESCRIPTION_MIN = 70;
const DESCRIPTION_MAX = 160;

const len = (s: string) => [...s].length;

describe("search snippet lengths", () => {
  for (const locale of LOCALES.filter((l) => l !== "zh")) {
    const c = CONTENT[locale];

    it(`${locale}: every title fits in a search result`, () => {
      const titles = [
        c.landing.title,
        c.wikiHub.title,
        c.patchNotes.title,
        c.leaderboard.title,
        c.genreHub.title,
        ...c.wiki.map((p) => p.title),
        ...c.genre.map((p) => p.title),
      ];
      for (const title of titles) {
        expect(len(title), `"${title}" is too long`).toBeLessThanOrEqual(TITLE_MAX);
      }
    });

    it(`${locale}: landing and hub descriptions fit in a search result`, () => {
      for (const description of [c.landing.description, c.genreHub.description]) {
        expect(len(description), `"${description}"`).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
        expect(len(description), `"${description}"`).toBeLessThanOrEqual(DESCRIPTION_MAX);
      }
    });
  }
});
