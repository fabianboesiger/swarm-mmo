import { test, expect } from "./helpers/base-test";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { GENRE_PATHS } from "../src/ssr/genre";
import { WIKI_PATHS } from "../src/ssr/wiki";
import { CANONICAL_ORIGIN, PLAY_PATH } from "../src/ssr/site";
import { LANDING_FAQ } from "../src/ssr/landing";
import { pathFor, sitemapPages, urlFor } from "../src/ssr/routes";
import { LOCALES, bcp47 } from "../src/ssr/i18n/locales";
import { balance } from "../src/ssr/content/numbers";
import {
  BLACK_HOLE_COLLAPSE_THRESHOLD,
  BORDER_TOLL_DECAY_PCT_PER_DAY,
  BORDER_TOLL_OPEN_DAYS,
  COMMAND_CENTER_COST_CREDITS,
  METEORITE_SPAWN_INTERVAL_MS,
  REFERRAL_REWARD_CREDITS,
  REFERRAL_QUALIFY_TOTAL_ENERGY,
  MAX_LEVEL,
  MAX_LOGS_PER_PLAYER,
  MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER,
  upgradeCost,
} from "../src/constants";

/**
 * The crawlable surface: every wiki page, the sitemap, the robots meta, robots.txt and
 * the PWA manifest.
 *
 * `seo-pages.spec.ts` covers one wiki slug of fourteen and the shape of the sitemap. This
 * file covers the rest, and the invariants that hold BETWEEN those files rather than
 * inside any one of them — a slug renamed in wiki.ts leaving a 404 in the sitemap, a
 * robots meta flipped to noindex, an og:image cache-buster that no longer matches the one
 * the SPA ships. None of that breaks a page visibly; it costs search traffic quietly, and
 * weeks later.
 *
 * Two hosts are in play and the distinction is load-bearing. The SSR pages come from
 * Express, so they are fetched at its fixed port, matching `seo-pages.spec.ts`. The static
 * assets under public/ are served by Express only out of a built `dist/`, which is
 * gitignored and which the harness never builds, so those are fetched through the Vite dev
 * server at baseURL instead.
 */
const EXPRESS = "http://127.0.0.1:8081";

const __dirname_ = dirname(fileURLToPath(import.meta.url));
const INDEX_HTML = resolve(__dirname_, "../index.html");

test.describe("Wiki pages", () => {
  test("every article renders with its own canonical and one heading", async ({ request }) => {
    // Driven off the exported lists rather than hand-copied ones, so a page added to a
    // content module is covered the moment it exists, and a page that renders a blank body
    // or inherits the hub's canonical fails here instead of in a search console months later.
    expect(WIKI_PATHS.length, "the wiki lost its pages").toBeGreaterThan(10);
    expect(GENRE_PATHS.length, "the genre pages went missing").toBeGreaterThan(1);

    const titles = new Set<string>();
    for (const path of [...WIKI_PATHS, ...GENRE_PATHS]) {
      const res = await request.get(`${EXPRESS}${path}`);
      expect(res.status(), `${path} did not render`).toBe(200);
      const html = await res.text();

      expect(html, `${path} has the wrong canonical`).toContain(
        `rel="canonical" href="${CANONICAL_ORIGIN}${path}"`,
      );
      expect(html.match(/<h1>/g)?.length, `${path} should have exactly one h1`).toBe(1);

      const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
      expect(title, `${path} has no title`).not.toBe("");
      expect(titles.has(title), `${path} reuses the title "${title}"`).toBe(false);
      titles.add(title);
    }
  });

  test("no two pages in a locale share a meta description", async ({ request }) => {
    // Not style policing. The genre pages target neighbouring queries, and the failure mode
    // for a set like that is a batch of near-duplicates Google reads as doorway pages. A
    // shared description is the first and cheapest symptom of having written one page twice.
    for (const locale of LOCALES) {
      const seen = new Map<string, string>();
      for (const { id } of sitemapPages().filter((p) => p.locale === locale)) {
        const path = pathFor(locale, id);
        const html = await (await request.get(`${EXPRESS}${path}`)).text();
        const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";

        expect(description, `${path} has no meta description`).not.toBe("");
        expect(
          seen.get(description),
          `${path} and ${seen.get(description)} share a description`,
        ).toBeUndefined();
        seen.set(description, path);
      }
    }
  });

  test("the sitemap lists every page in every locale, and every path it lists resolves", async ({
    request,
  }) => {
    const xml = await (await request.get(`${EXPRESS}/sitemap.xml`)).text();
    const listed = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

    // Driven off the same helper the pages build their canonicals from, so publishing a
    // locale grows this assertion rather than leaving it asserting only English.
    const expected = sitemapPages().map(({ locale, id }) => urlFor(locale, id));
    expect(listed.sort()).toEqual(expected.sort());

    // Every page but the leaderboard carries a lastmod, as a plain date no later than today.
    const lastmods = [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]);
    const leaderboards = sitemapPages().filter(({ id }) => id.kind === "leaderboard").length;
    expect(lastmods.length).toBe(listed.length - leaderboards);
    const today = new Date().toISOString().slice(0, 10);
    for (const date of lastmods) {
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(date <= today, `lastmod ${date} is in the future`).toBe(true);
    }

    // A sitemap that advertises a URL which 404s is worse than one that omits it. Every
    // path here is server-rendered, "/" included, so none of them depends on a build.
    for (const loc of listed) {
      const path = loc.slice(CANONICAL_ORIGIN.length);
      const res = await request.get(`${EXPRESS}${path}`, { maxRedirects: 0 });
      expect(res.status(), `the sitemap lists ${path}, which does not resolve`).toBe(200);
    }
  });

  test("the SSR pages are indexable and only the 404 is not", async ({ request }) => {
    // Matched loosely on the self-closing slash: the renderer emits `/>` and the string
    // templates it replaced emitted ` />`. Which one is a serialisation detail; that the
    // directive is present and says the right thing is the assertion.
    const robots = (value: string) =>
      new RegExp(`<meta name="robots" content="${value}"\\s*/?>`);

    for (const path of ["/", "/wiki", "/wiki/planets", "/leaderboard"]) {
      const html = await (await request.get(`${EXPRESS}${path}`)).text();
      expect(html, `${path} is not indexable`).toMatch(robots("index, follow, max-image-preview:large"));
    }

    const missing = await request.get(`${EXPRESS}/no-such-page-xyz`, { maxRedirects: 0 });
    expect(missing.status()).toBe(404);
    // Both halves matter: a 404 that is indexable pollutes the index, and "follow" is what
    // keeps the links on the branded 404 page worth anything.
    expect(await missing.text()).toMatch(robots("noindex, follow"));
  });

  test("the share-card cache-buster matches the one the SPA ships", async ({ request }) => {
    // layout.ts documents this as needing to stay in sync with index.html, and nothing
    // else enforces it. Out of step, the two halves of the site advertise different
    // share cards and one of them keeps serving whatever the crawler cached.
    // The file extension is captured alongside the version because it is just as breaking
    // to get wrong: the two halves pointing at different formats is the same failure as
    // them pointing at different versions, and the card changed format once already.
    const CARD = /og-image\.([a-z0-9]+)\?v=(\d+)/;
    const spa = readFileSync(INDEX_HTML, "utf-8").match(CARD);
    expect(spa, "index.html no longer references a versioned og-image").not.toBeNull();

    const html = await (await request.get(`${EXPRESS}/wiki`)).text();
    const ssr = html.match(CARD);
    expect(ssr, "the SSR pages no longer reference a versioned og-image").not.toBeNull();

    expect(ssr![1], "the SSR pages and the SPA ship different card formats").toBe(spa![1]);
    expect(ssr![2]).toBe(spa![2]);
  });
});

test.describe("Crawler and install files", () => {
  test("robots.txt keeps the API out of the index and points at the sitemap", async ({ request }) => {
    const res = await request.get("/robots.txt");
    expect(res.status()).toBe(200);
    const text = await res.text();

    // /v1/ is the SpacetimeDB endpoint and /api/ the Express one; neither returns a page
    // and both are reachable from the same origin as the game.
    expect(text).toContain("Disallow: /v1/");
    expect(text).toContain("Disallow: /api/");
    expect(text).toContain(`Sitemap: ${CANONICAL_ORIGIN}/sitemap.xml`);
  });

  /**
   * Only the live site is indexable. Staging runs the same image from the same commit and
   * renders the same pages with the same canonical tags, so an indexed copy of it is a
   * second Swarm MMO competing with the real one for its own queries.
   *
   * Driven by the Host header, which is the only thing that distinguishes the two deploys
   * at request time, and asserted against Express because that is where the rule lives.
   */
  test("a non-production host is kept out of the index and the live hosts are not", async ({
    request,
  }) => {
    const STAGING = "swarm-mmo-staging.up.railway.app";

    // The header, not the markup: it is the one signal that also covers the SPA shell,
    // the sitemap and the hashed bundles under dist/. Where a page's own robots meta says
    // "index" and this says "noindex", a crawler takes the more restrictive of the two.
    for (const path of ["/", "/wiki", PLAY_PATH]) {
      const res = await request.get(`${EXPRESS}${path}`, { headers: { host: STAGING } });
      expect(res.headers()["x-robots-tag"], `${path} is indexable on staging`).toContain(
        "noindex",
      );
    }

    // A crawler that finds the staging URL is told to walk none of it.
    const staging = await request.get(`${EXPRESS}/robots.txt`, { headers: { host: STAGING } });
    expect(staging.status()).toBe(200);
    expect(await staging.text()).toBe("User-agent: *\nDisallow: /\n");

    // The other half, and the half that costs traffic if it breaks: www and the apex keep
    // serving the real robots.txt, and their pages carry no noindex header at all.
    for (const host of ["www.swarm-mmo.com", "swarm-mmo.com"]) {
      // The apex answers with a redirect to www, which must not be followed to the live site.
      const live = await request.get(`${EXPRESS}/`, { headers: { host }, maxRedirects: 0 });
      expect(live.headers()["x-robots-tag"], `${host} lost its pages from the index`).toBeUndefined();

      // Express answers this from dist/, which the harness does not build, so the status
      // is not the assertion. That it is never the blanket disallow is.
      const txt = await request.get(`${EXPRESS}/robots.txt`, { headers: { host }, maxRedirects: 0 });
      expect(await txt.text(), `${host} disallows its own pages`).not.toContain("Disallow: /\n");
    }
  });

  test("the PWA manifest parses and every icon it names resolves", async ({ request }) => {
    const res = await request.get("/manifest.json");
    expect(res.status()).toBe(200);

    // Parsed, not string-matched: a manifest with a trailing comma is served happily and
    // silently disables install, which is the one thing install-button.spec.ts assumes works.
    const manifest = JSON.parse(await res.text());
    expect(manifest.display).toBe("standalone");
    // The app shell, not the landing page: an installed PWA that opened "/" would put a
    // marketing page in a standalone window with no way back to the game.
    expect(manifest.start_url).toBe(PLAY_PATH);
    expect(Array.isArray(manifest.icons) && manifest.icons.length).toBeTruthy();

    for (const icon of [...manifest.icons, ...(manifest.screenshots ?? [])]) {
      const iconRes = await request.get(icon.src);
      expect(iconRes.status(), `the manifest names ${icon.src}, which is missing`).toBe(200);
    }
  });

  test("a localized landing page names itself as the game's URL", async ({ request }) => {
    const html = await (await request.get(`${EXPRESS}/de/`)).text();
    const game = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map((m) => JSON.parse(m[1]))
      .find((p) => p["@type"] === "VideoGame");
    expect(game.url).toBe("https://www.swarm-mmo.com/de/");
    expect(game.inLanguage).toBe("de");
  });

  test("the landing page ships structured data that parses", async ({ request }) => {
    // From Express: "/" is the server-rendered landing page, and the structured data is
    // in its markup rather than in the SPA shell, which is noindex.
    const html = await (await request.get(`${EXPRESS}/`)).text();
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
      (m) => m[1],
    );
    expect(blocks.length, "the landing page lost its structured data").toBeGreaterThan(0);

    // A trailing comma here costs the rich result and reports nothing anywhere.
    const parsed = blocks.map((b) => JSON.parse(b));
    const types = parsed.map((p) => p["@type"]);
    expect(types).toContain("VideoGame");
    expect(types).toContain("FAQPage");
    expect(types).toContain("Organization");

    const faq = parsed.find((p) => p["@type"] === "FAQPage");
    // Built from the same array the page renders, so a question that reaches a crawler
    // and one that reaches a reader cannot drift apart.
    expect(faq.mainEntity.length).toBe(LANDING_FAQ.length);
    for (const entry of faq.mainEntity) {
      expect(entry.name, "an FAQ entry has no question").toBeTruthy();
      expect(entry.acceptedAnswer?.text, `"${entry.name}" has no answer`).toBeTruthy();
      // Tags belong in the page, not in the answer text a rich result quotes.
      expect(entry.acceptedAnswer.text, `"${entry.name}" leaks markup`).not.toContain("<");
      expect(html, `"${entry.name}" is not on the page itself`).toContain(entry.name);
    }
  });
});

test.describe("Wiki and code agree on the numbers", () => {
  test("every locale's wiki quotes the balance constants the client compiles", async ({
    request,
  }) => {
    // CLAUDE.md makes it a rule that a changed balance constant is grepped for and
    // replaced across the wiki in the same change. This is the only thing that enforces
    // it: assertions are built from the constants, so moving one fails here until the
    // prose moves with it.
    //
    // Looped over LOCALES and formatted per locale, so publishing a language extends the
    // rule to it rather than leaving fourteen more pages of numbers unchecked. `balance`
    // is what the prose interpolates, so this compares the rendered page against the same
    // source the page was built from - one step removed from the constants themselves,
    // which is what the imports below pin down.
    for (const locale of LOCALES) {
      const b = balance(locale);
      const page = async (id: Parameters<typeof pathFor>[1]) =>
        (await request.get(`${EXPRESS}${pathFor(locale, id)}`)).text();
      const where = `[${locale}]`;

      // The formatter really is the locale's, not a hardcoded en-US.
      expect(b.collapseThreshold, `${where} numbers are not formatted for the locale`).toBe(
        BLACK_HOLE_COLLAPSE_THRESHOLD.toLocaleString(bcp47(locale)),
      );
      expect(b.borderTollDecayPctPerDay).toBe(String(BORDER_TOLL_DECAY_PCT_PER_DAY));
      expect(b.borderTollOpenDays).toBe(String(BORDER_TOLL_OPEN_DAYS));
      expect(b.commandCentreCredits).toBe(String(COMMAND_CENTER_COST_CREDITS));
      expect(b.referralReward).toBe(String(REFERRAL_REWARD_CREDITS));
      expect(b.meteoriteSpawnMinutes).toBe(String(METEORITE_SPAWN_INTERVAL_MS / 60_000));
      expect(b.maxPlanetLevel).toBe(String(MAX_LEVEL));
      expect(b.logsKept).toBe(String(MAX_LOGS_PER_PLAYER));
      expect(b.pushDevices).toBe(String(MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER));
      expect(b.upgradeToLevel2).toBe(upgradeCost(1).toLocaleString(bcp47(locale)));
      expect(b.referralQualifyEnergy).toBe(
        REFERRAL_QUALIFY_TOTAL_ENERGY.toLocaleString(bcp47(locale)),
      );

      // The figures, not the words around them. Nouns and word order are the
      // translation's business, so asserting "1,000 megaprobes" would only ever have
      // passed for English. What has to hold in every language is that the page quotes
      // the number the code compiles, formatted for that language.
      const quotes = async (id: Parameters<typeof pathFor>[1], figures: string[]) => {
        const html = await page(id);
        for (const figure of figures) {
          expect(html, `${where} ${JSON.stringify(id)} is missing ${figure}`).toContain(figure);
        }
      };

      await quotes({ kind: "wiki-article", page: "black-holes" }, [b.collapseThreshold]);
      await quotes({ kind: "wiki-article", page: "meteorites" }, [b.meteoriteSpawnMinutes]);
      await quotes({ kind: "wiki-article", page: "notifications" }, [b.logsKept, b.pushDevices]);
      // The border toll falls with age rather than one bold figure, so what every locale
      // has to carry is the table of it. The rows are `<td>` cells the prose builds from
      // `b.borderToll`, which `borderToll.parity.test.ts` pins against the server's formula.
      // The age cell's day unit is translated per locale ("d", "j", "天", ...), so the
      // pattern only pins the numbers and the cell structure around them. The percent sign
      // may lead the figure too, as Turkish writes it ("%100").
      const attacking = await page({ kind: "wiki-article", page: "attacking" });
      for (const row of b.borderToll) {
        expect(
          attacking,
          `${where} "attacking" is missing the day-${row.age} row`,
        ).toMatch(new RegExp(`<td>${row.age}\\D*</td><td>(?:%${row.loss}|${row.loss}%)</td>`));
      }
      // And the two ends stated as rules, not only as rows.
      expect(b.borderToll.at(0)?.loss).toBe("100");
      expect(b.borderToll.at(-1)?.loss).toBe("0");
      await quotes({ kind: "wiki-article", page: "cosmetics" }, [
        b.commandCentreCredits,
        b.commandCentreDays,
        b.referralQualifyEnergy,
        b.referralReward,
        b.setColourCredits,
      ]);
      // The upgrade curve is spelled out term by term, so check the terms, not the formula.
      await quotes({ kind: "wiki-article", page: "planets" }, [
        b.upgradeToLevel2,
        b.upgradeToLevel3,
        b.upgradeToLevel4,
        b.maxPlanetLevel,
        b.upgradeCostPerLevel,
      ]);
      // A base's radius grows with its level up to this figure; a sun's is fixed. Both
      // pages state the base radius, so both are checked against the same constant.
      await quotes({ kind: "wiki-article", page: "bases" }, [b.baseRadiusMax, b.sunRadius]);
      await quotes({ kind: "wiki-article", page: "energy-and-tech" }, [b.baseRadiusMax]);
      // Prestige is a table of what a fixed holding earns per level, like the toll above.
      const prestige = await page({ kind: "wiki-article", page: "prestige" });
      for (const row of b.prestigeIncome) {
        expect(
          prestige,
          `${where} "prestige" is missing the level-${row.level} income row`,
        ).toContain(row.income);
      }

      // The genre pages quote the same constants at a reader who has never seen the game,
      // and they are the pages most likely to be edited for search rather than for accuracy.
      await quotes({ kind: "genre-hub" }, [
        b.collapseThreshold,
        b.commandCentreCredits,
        b.meteoriteReward,
        b.questReward,
      ]);
      await quotes({ kind: "genre-article", page: "like-ogame" }, [
        b.techRunTotal,
        b.maxTechLevel,
        b.upgradeToLevel2,
      ]);
      await quotes({ kind: "genre-article", page: "like-galcon" }, [
        b.superProbeCost,
        b.megaProbeCost,
        b.collapseThreshold,
      ]);
      await quotes({ kind: "genre-article", page: "idle" }, [
        b.thresholdMin,
        b.thresholdMax,
        b.collapseThreshold,
      ]);
    }
  });
});
