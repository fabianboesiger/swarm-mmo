// Every locale's page content, keyed by locale.
//
// Adding a locale means adding a directory next to en/ and an entry here. The Record makes
// that a compile error rather than a silent fallback, and `LocaleContent` lists exactly
// what the directory has to export.
//
// Still English, whatever this Record says, and deliberately so for now:
//
//   - public/manifest.json carries "lang": "en". A PWA manifest names one language, and
//     the SPA is a single URL (/play) for every language, so a per-locale manifest would
//     have to be swapped by script at runtime. Not worth it for an install prompt.
//   - public/llms.txt and llms-full.txt are English site copy at a fixed path.
//
// index.html is not on this list: it hardcodes lang="en", but initLocale() overwrites
// document.documentElement.lang before the first render, so the shell reports the
// language the player actually gets.
import { genreHub as genreHubDe, genrePages as genrePagesDe } from "./de/genre.js";
import { LANDING_CONTENT as LANDING_DE } from "./de/landing.js";
import { genreHub as genreHubEs, genrePages as genrePagesEs } from "./es/genre.js";
import { LANDING_CONTENT as LANDING_ES } from "./es/landing.js";
import {
  LEADERBOARD as LEADERBOARD_ES,
  PATCH_NOTES as PATCH_NOTES_ES,
  NOT_FOUND as NOT_FOUND_ES,
  WIKI_HUB as WIKI_HUB_ES,
} from "./es/pages.js";
import { wikiPages as wikiPagesEs } from "./es/wiki.js";
import { genreHub as genreHubFr, genrePages as genrePagesFr } from "./fr/genre.js";
import { LANDING_CONTENT as LANDING_FR } from "./fr/landing.js";
import {
  LEADERBOARD as LEADERBOARD_FR,
  PATCH_NOTES as PATCH_NOTES_FR,
  NOT_FOUND as NOT_FOUND_FR,
  WIKI_HUB as WIKI_HUB_FR,
} from "./fr/pages.js";
import { wikiPages as wikiPagesFr } from "./fr/wiki.js";
import {
  LEADERBOARD as LEADERBOARD_DE,
  PATCH_NOTES as PATCH_NOTES_DE,
  NOT_FOUND as NOT_FOUND_DE,
  WIKI_HUB as WIKI_HUB_DE,
} from "./de/pages.js";
import { wikiPages as wikiPagesDe } from "./de/wiki.js";
import { genreHub as genreHubTr, genrePages as genrePagesTr } from "./tr/genre.js";
import { LANDING_CONTENT as LANDING_TR } from "./tr/landing.js";
import {
  LEADERBOARD as LEADERBOARD_TR,
  PATCH_NOTES as PATCH_NOTES_TR,
  NOT_FOUND as NOT_FOUND_TR,
  WIKI_HUB as WIKI_HUB_TR,
} from "./tr/pages.js";
import { wikiPages as wikiPagesTr } from "./tr/wiki.js";
import { genreHub as genreHubZh, genrePages as genrePagesZh } from "./zh/genre.js";
import { LANDING_CONTENT as LANDING_ZH } from "./zh/landing.js";
import {
  LEADERBOARD as LEADERBOARD_ZH,
  PATCH_NOTES as PATCH_NOTES_ZH,
  NOT_FOUND as NOT_FOUND_ZH,
  WIKI_HUB as WIKI_HUB_ZH,
} from "./zh/pages.js";
import { wikiPages as wikiPagesZh } from "./zh/wiki.js";
import { genreHub as genreHubRu, genrePages as genrePagesRu } from "./ru/genre.js";
import { LANDING_CONTENT as LANDING_RU } from "./ru/landing.js";
import {
  LEADERBOARD as LEADERBOARD_RU,
  PATCH_NOTES as PATCH_NOTES_RU,
  NOT_FOUND as NOT_FOUND_RU,
  WIKI_HUB as WIKI_HUB_RU,
} from "./ru/pages.js";
import { wikiPages as wikiPagesRu } from "./ru/wiki.js";
import { genreHub, genrePages } from "./en/genre.js";
import { LANDING_CONTENT } from "./en/landing.js";
import { LEADERBOARD, NOT_FOUND, PATCH_NOTES, WIKI_HUB } from "./en/pages.js";
import { wikiPages } from "./en/wiki.js";
import { balance } from "./numbers.js";
import { LOCALES, type Locale } from "../i18n/locales.js";
import type {
  GenreHubContent,
  GenrePage,
  LandingContent,
  LeaderboardContent,
  NotFoundContent,
  PatchNotesContent,
  WikiHubContent,
  WikiPage,
} from "../types.js";

export interface LocaleContent {
  landing: LandingContent;
  wikiHub: WikiHubContent;
  patchNotes: PatchNotesContent;
  wiki: WikiPage[];
  genreHub: GenreHubContent;
  genre: GenrePage[];
  leaderboard: LeaderboardContent;
  notFound: NotFoundContent;
}

/**
 * Built once per locale at module load. The content modules are functions of the balance
 * so their prose can quote the constants the client compiles; the numbers are formatted
 * for the locale, so this cannot be shared between locales.
 */
function build(locale: Locale): LocaleContent {
  const b = balance(locale);
  if (locale === "de") {
    return {
      landing: LANDING_DE,
      wikiHub: WIKI_HUB_DE,
      patchNotes: PATCH_NOTES_DE,
      wiki: wikiPagesDe(b),
      genreHub: genreHubDe(b),
      genre: genrePagesDe(b),
      leaderboard: LEADERBOARD_DE,
      notFound: NOT_FOUND_DE,
    };
  }
  if (locale === "es") {
    return {
      landing: LANDING_ES,
      wikiHub: WIKI_HUB_ES,
      patchNotes: PATCH_NOTES_ES,
      wiki: wikiPagesEs(b),
      genreHub: genreHubEs(b),
      genre: genrePagesEs(b),
      leaderboard: LEADERBOARD_ES,
      notFound: NOT_FOUND_ES,
    };
  }
  if (locale === "fr") {
    return {
      landing: LANDING_FR,
      wikiHub: WIKI_HUB_FR,
      patchNotes: PATCH_NOTES_FR,
      wiki: wikiPagesFr(b),
      genreHub: genreHubFr(b),
      genre: genrePagesFr(b),
      leaderboard: LEADERBOARD_FR,
      notFound: NOT_FOUND_FR,
    };
  }
  if (locale === "tr") {
    return {
      landing: LANDING_TR,
      wikiHub: WIKI_HUB_TR,
      patchNotes: PATCH_NOTES_TR,
      wiki: wikiPagesTr(b),
      genreHub: genreHubTr(b),
      genre: genrePagesTr(b),
      leaderboard: LEADERBOARD_TR,
      notFound: NOT_FOUND_TR,
    };
  }
  if (locale === "zh") {
    return {
      landing: LANDING_ZH,
      wikiHub: WIKI_HUB_ZH,
      patchNotes: PATCH_NOTES_ZH,
      wiki: wikiPagesZh(b),
      genreHub: genreHubZh(b),
      genre: genrePagesZh(b),
      leaderboard: LEADERBOARD_ZH,
      notFound: NOT_FOUND_ZH,
    };
  }
  if (locale === "ru") {
    return {
      landing: LANDING_RU,
      wikiHub: WIKI_HUB_RU,
      patchNotes: PATCH_NOTES_RU,
      wiki: wikiPagesRu(b),
      genreHub: genreHubRu(b),
      genre: genrePagesRu(b),
      leaderboard: LEADERBOARD_RU,
      notFound: NOT_FOUND_RU,
    };
  }
  return {
    landing: LANDING_CONTENT,
    wikiHub: WIKI_HUB,
    patchNotes: PATCH_NOTES,
    wiki: wikiPages(b),
    genreHub: genreHub(b),
    genre: genrePages(b),
    leaderboard: LEADERBOARD,
    notFound: NOT_FOUND,
  };
}

export const CONTENT: Record<Locale, LocaleContent> = Object.fromEntries(
  LOCALES.map((l) => [l, build(l)]),
) as Record<Locale, LocaleContent>;
