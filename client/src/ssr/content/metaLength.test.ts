import { describe, expect, it } from "vitest";
import { CONTENT } from "./index";
import { LOCALES } from "../i18n/locales";

/**
 * Search results cut a title at roughly 60 characters and a description at roughly
 * 155-160. Past that the end of the text, usually the part that says what the page is
 * for, is replaced by an ellipsis. Counted in code points; Chinese is excluded because a
 * CJK character takes about twice the width and the limits below would not mean anything.
 *
 * Titles and descriptions are checked on every indexable page with its own copy.
 */
const TITLE_MAX = 60;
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
      const offenders = titles.filter((t) => len(t) > TITLE_MAX).map((t) => `${len(t)}: ${t}`);
      expect(offenders).toEqual([]);
    });

    it(`${locale}: every description fits in a search result`, () => {
      const descriptions = [
        c.landing.description,
        c.wikiHub.description,
        c.genreHub.description,
        c.patchNotes.description,
        c.leaderboard.description,
        ...c.wiki.map((p) => p.description),
        ...c.genre.map((p) => p.description),
      ];
      // Collected rather than asserted one by one, so a failure lists every offender.
      const offenders = descriptions
        .filter((d) => len(d) < DESCRIPTION_MIN || len(d) > DESCRIPTION_MAX)
        .map((d) => `${len(d)}: ${d}`);
      expect(offenders).toEqual([]);
    });
  }
});
