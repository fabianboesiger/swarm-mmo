import { test, expect } from "@playwright/test";
import { request as httpRequest } from "node:http";

// The crawlable pages (/wiki, /leaderboard, /sitemap.xml) and the 404 handler are
// served by the Express server, not Vite. Hit Express directly so we exercise the
// real production path. The e2e harness runs Express on this fixed port.
const EXPRESS = "http://127.0.0.1:8081";

test.describe("SEO pages", () => {
  test("the landing page renders crawlable HTML with a route into the game", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/`);
    expect(res.status()).toBe(200);
    const html = await res.text();

    // The page the SPA used to occupy: a heading, prose, and the internal links that
    // point at the rest of the site.
    expect(html.match(/<h1>/g)?.length, "the landing page should have exactly one h1").toBe(1);
    expect(html).toContain('rel="canonical" href="https://www.swarm-mmo.com/"');
    expect(html).toContain("Free online space strategy game");
    expect(html).toContain('href="/wiki/getting-started"');
    expect(html).toContain('href="/leaderboard"');

    // Play goes to the app shell, never back to this page.
    expect(html).toContain('class="play" href="/play"');
    // And the scenes are wired to the shipped asset.
    expect(html).toContain('data-scene="frontline"');
    expect(html).toContain('<script src="/scene.js" defer></script>');
  });

  test("a referral code survives the hop from the landing page into the game", async ({ request }) => {
    // Invite links are shared as "/?ref=CODE" and the code is read by the SPA, which is
    // now one navigation away. Dropped codes mean unpaid referrals.
    const withRef = await request.get(`${EXPRESS}/?ref=K7QMX2`);
    const ok = await withRef.text();
    expect(ok).toContain('href="/play?ref=K7QMX2"');

    // This response is personalized to one visitor (their code is baked into the Play
    // links), so a shared cache must never store it — see PERSONALIZED_HTML_CACHE_CONTROL
    // in ssr/http.ts. The plain landing page below keeps the public, cacheable policy.
    expect(withRef.headers()["cache-control"]).toBe("private, no-store");

    // Junk is dropped rather than reflected into the markup. ("ref=" alone would match
    // every href= on the page.)
    const junk = await (await request.get(`${EXPRESS}/?ref=<script>`)).text();
    expect(junk).not.toContain("?ref=");
    expect(junk).not.toContain("<script>Play");
    expect(junk).toContain('class="play" href="/play"');
  });

  test("the plain landing page (no referral code) stays publicly cacheable", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/`);
    expect(res.headers()["cache-control"]).toContain("public");
  });

  test("wiki hub renders and links sub-pages", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/wiki`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain("Swarm MMO Wiki");
    expect(html).toContain('href="/wiki/planets"');
    expect(html).toContain('rel="canonical" href="https://www.swarm-mmo.com/wiki"');
  });

  test("wiki sub-page renders with a www canonical", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/wiki/planets`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain("<h1>Planets</h1>");
    expect(html).toContain('rel="canonical" href="https://www.swarm-mmo.com/wiki/planets"');
  });

  test("the rules page lists the rules and penalties, and the wiki links to it", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/wiki/rules`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain("<h1>Rules</h1>");
    // One rule per report reason, and one penalty per moderator action.
    for (const entry of [
      "No cheating or botting:", "No abusive chat:", "No offensive names:", "No griefing:",
      "Warning:", "Mute:", "Reset name:", "Ban:", "Removal from the game:",
    ]) {
      expect(html).toContain(`<b>${entry}</b>`);
    }

    // Reachable from the hub and from the Moderation page, in another locale as well.
    expect(await (await request.get(`${EXPRESS}/wiki`)).text()).toContain('href="/wiki/rules"');
    expect(await (await request.get(`${EXPRESS}/wiki/moderation`)).text()).toContain('href="/wiki/rules"');
    const de = await request.get(`${EXPRESS}/de/wiki/rules`);
    expect(de.status()).toBe(200);
    expect(await de.text()).toContain('href="/de/wiki/moderation"');
  });

  test("unknown wiki slug returns 404", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/wiki/does-not-exist`, { maxRedirects: 0 });
    expect(res.status()).toBe(404);
  });

  test("genre hub renders, and links its articles and the wiki", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/space-strategy-games`);
    expect(res.status()).toBe(200);
    const html = await res.text();

    expect(html.match(/<h1>/g)?.length, "the genre hub should have exactly one h1").toBe(1);
    expect(html).toContain(
      'rel="canonical" href="https://www.swarm-mmo.com/space-strategy-games"',
    );
    // The hub is the category page as well as the index, so it carries prose of its own.
    expect(html).toContain("Two kinds of game");
    for (const slug of ["like-ogame", "like-galcon", "idle"]) {
      expect(html, `the hub does not link ${slug}`).toContain(
        `href="/space-strategy-games/${slug}"`,
      );
    }
    expect(html).toContain('href="/wiki/planets"');
  });

  test("the genre pages show a map picture an image search can index", async ({ request }) => {
    const altOf = async (path: string) => {
      const html = await (await request.get(`${EXPRESS}${path}`)).text();
      const img = html.match(/<img [^>]*>/)?.[0] ?? "";
      expect(img, `${path} has no map picture`).toContain('src="/screenshot-wide.jpg"');
      // The size reserves the space, so the text below does not jump when it loads.
      expect(img).toContain('width="1280" height="720"');
      return img.match(/alt="([^"]+)"/)?.[1];
    };
    const en = await altOf("/space-strategy-games");
    expect(en).toBeTruthy();
    expect(await altOf("/space-strategy-games/like-ogame")).toBe(en);
    const de = await altOf("/de/weltraum-strategiespiele");
    expect(de).toBeTruthy();
    expect(de).not.toBe(en);

    const shot = await request.get(`${EXPRESS}/screenshot-wide.jpg`);
    expect(shot.status()).toBe(200);
    expect(shot.headers()["content-type"]).toContain("image/jpeg");
    // Image search and link previews load it from another origin.
    expect(shot.headers()["cross-origin-resource-policy"]).toBe("cross-origin");
  });

  test("a genre article carries its own canonical, breadcrumb and FAQ", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/space-strategy-games/like-ogame`);
    expect(res.status()).toBe(200);
    const html = await res.text();

    expect(html).toContain("<h1>Games like OGame</h1>");
    expect(html).toContain(
      'rel="canonical" href="https://www.swarm-mmo.com/space-strategy-games/like-ogame"',
    );
    // Honesty is the thing that keeps a comparison page out of doorway territory, and it is
    // the first thing an edit for search would quietly delete.
    expect(html).toContain("What Swarm MMO does not have");

    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(
      (m) => JSON.parse(m[1].replace(/<\\\//g, "</")),
    );
    const types = blocks.map((b) => b["@type"]);
    expect(types).toContain("BreadcrumbList");
    expect(types).toContain("FAQPage");

    const crumbs = blocks.find((b) => b["@type"] === "BreadcrumbList");
    expect(crumbs.itemListElement.map((c: { item: string }) => c.item)).toEqual([
      "https://www.swarm-mmo.com/space-strategy-games",
      "https://www.swarm-mmo.com/space-strategy-games/like-ogame",
    ]);

    // Each genre page carries its own questions. Sharing the landing page's would put the
    // same rich result on several URLs, which is the duplicate this whole set has to avoid.
    const faq = blocks.find((b) => b["@type"] === "FAQPage");
    expect(faq.mainEntity.length).toBeGreaterThan(0);
    for (const entry of faq.mainEntity) {
      expect(entry.acceptedAnswer.text, `"${entry.name}" leaks markup`).not.toContain("<");
      expect(html, `"${entry.name}" is not on the page itself`).toContain(entry.name);
    }
  });

  test("the German genre pages live at translated URLs", async ({ request }) => {
    // The segment and the slug are both translated, which no other page kind does. A
    // prefix-only rewrite would serve /de/space-strategy-games and 404 here.
    const res = await request.get(`${EXPRESS}/de/weltraum-strategiespiele/wie-ogame`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain('<html lang="de">');
    expect(html).toContain("<h1>Spiele wie OGame</h1>");
    expect(html).toContain(
      'rel="canonical" href="https://www.swarm-mmo.com/de/weltraum-strategiespiele/wie-ogame"',
    );

    // The English segment must not answer under the German prefix, or the same content would
    // be reachable at two URLs.
    const wrong = await request.get(`${EXPRESS}/de/space-strategy-games`, { maxRedirects: 0 });
    expect(wrong.status()).toBe(404);
  });

  test("unknown genre slug returns 404", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/space-strategy-games/does-not-exist`, {
      maxRedirects: 0,
    });
    expect(res.status()).toBe(404);
  });

  test("every genre article renders in English and Spanish with its own canonical and FAQ", async ({
    request,
  }) => {
    // The pages added for search: each keyword cluster has its own URL, in every locale.
    const pages: Array<[string, string]> = [
      ["/space-strategy-games/space-mmo", "/es/juegos-de-estrategia-espacial/mmo-espacial"],
      ["/space-strategy-games/like-travian", "/es/juegos-de-estrategia-espacial/como-travian"],
      ["/space-strategy-games/like-eufloria", "/es/juegos-de-estrategia-espacial/como-eufloria"],
      ["/space-strategy-games/like-auralux", "/es/juegos-de-estrategia-espacial/como-auralux"],
      ["/space-strategy-games/like-state-io", "/es/juegos-de-estrategia-espacial/como-state-io"],
      [
        "/space-strategy-games/like-universal-paperclips",
        "/es/juegos-de-estrategia-espacial/como-universal-paperclips",
      ],
    ];
    for (const path of pages.flat()) {
      const res = await request.get(`${EXPRESS}${path}`);
      expect(res.status(), path).toBe(200);
      const html = await res.text();
      expect(html.match(/<h1>/g)?.length, `${path} should have exactly one h1`).toBe(1);
      expect(html, path).toContain(`rel="canonical" href="https://www.swarm-mmo.com${path}"`);
      expect(html, path).toContain('"@type":"FAQPage"');
    }
  });

  test("comparison pages list other games, the way 'games like X' searches expect", async ({
    request,
  }) => {
    // Search Console showed these pages on page one for "games like state io" and
    // "ogame like games" with almost no clicks: the searcher wants a list, not one game.
    const pages: Array<[string, string]> = [
      ["/space-strategy-games/like-state-io", "<h2>Other games like State.io</h2>"],
      ["/space-strategy-games/like-ogame", "<h2>Other games like OGame</h2>"],
      ["/space-strategy-games/idle", "<h2>Other idle and incremental games</h2>"],
    ];
    for (const [path, heading] of pages) {
      const html = await (await request.get(`${EXPRESS}${path}`)).text();
      expect(html, path).toContain(heading);
    }
    const es = await (
      await request.get(`${EXPRESS}/es/juegos-de-estrategia-espacial/como-ogame`)
    ).text();
    expect(es).toMatch(/<h2>[^<]*OGame[^<]*<\/h2>\s*<ul>\s*<li><b>Astro Empires/);
  });

  test("the hub and the landing page link the space MMO page and every comparison", async ({
    request,
  }) => {
    const hub = await (await request.get(`${EXPRESS}/space-strategy-games`)).text();
    // The hub targets both "space strategy games" and the plural "space MMOs": Search
    // Console showed Google ranking the hub, not the space-mmo page, for space MMO queries in
    // every locale. The space-mmo article keeps the singular angle and stays linked from here.
    expect(hub).toContain("<h1>Space MMOs and strategy games in the browser</h1>");
    expect(hub).toContain('href="/space-strategy-games/space-mmo"');

    const landing = await (await request.get(`${EXPRESS}/`)).text();
    for (const slug of [
      "space-mmo",
      "like-ogame",
      "like-travian",
      "like-galcon",
      "like-eufloria",
      "like-auralux",
      "like-state-io",
      "idle",
      "like-universal-paperclips",
    ]) {
      expect(landing, `the landing page does not link ${slug}`).toContain(
        `href="/space-strategy-games/${slug}"`,
      );
    }
  });

  test("a trailing slash redirects to the canonical path", async ({ request }) => {
    for (const [from, to] of [
      ["/wiki/", "/wiki"],
      ["/space-strategy-games/like-galcon/", "/space-strategy-games/like-galcon"],
      ["/es/wiki/planets/", "/es/wiki/planets"],
    ]) {
      const res = await request.get(`${EXPRESS}${from}`, { maxRedirects: 0 });
      expect(res.status(), from).toBe(301);
      expect(res.headers()["location"], from).toBe(to);
    }
    // A locale root ends in a slash on purpose, and must not be sent anywhere.
    const root = await request.get(`${EXPRESS}/de/`, { maxRedirects: 0 });
    expect(root.status()).toBe(200);
  });

  test("the genre pages are offered in the reader's language", async ({ request }) => {
    // The negotiation middleware works off a table of default-locale paths. A page missing
    // from it fails silently: the page still renders, it just stops being offered in German.
    const res = await request.get(`${EXPRESS}/space-strategy-games`, {
      headers: { "accept-language": "de-DE,de;q=0.9" },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(302);
    expect(res.headers()["location"]).toBe("/de/weltraum-strategiespiele");
    expect(res.headers()["vary"]).toContain("Accept-Language");

    // A crawler sends no Accept-Language, so the English page stays directly crawlable.
    const bare = await request.get(`${EXPRESS}/space-strategy-games`, { maxRedirects: 0 });
    expect(bare.status()).toBe(200);
  });

  test("leaderboard renders tables", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/leaderboard`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain("Swarm MMO Leaderboard");
    expect(html).toContain("Top Players");
    expect(html).toContain("Top Clans");
  });

  test("sitemap lists homepage, leaderboard, and wiki URLs on the www host", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/sitemap.xml`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("xml");
    const xml = await res.text();
    expect(xml).toContain("<loc>https://www.swarm-mmo.com/</loc>");
    expect(xml).toContain("<loc>https://www.swarm-mmo.com/leaderboard</loc>");
    expect(xml).toContain("<loc>https://www.swarm-mmo.com/wiki</loc>");
    expect(xml).toContain("<loc>https://www.swarm-mmo.com/wiki/controls</loc>");
    // The stale apex host must be gone.
    expect(xml).not.toContain("<loc>https://swarm-mmo.com");
  });

  test("the apex domain 301s every path to the same path on www", async () => {
    // Raw http, because the Host header is what decides this and fetch-based clients
    // refuse to set it.
    const res = await new Promise<{ status: number; location: string | undefined }>((resolve, reject) => {
      const req = httpRequest(
        `${EXPRESS}/wiki?x=1`,
        { headers: { Host: "swarm-mmo.com" } },
        (r) => {
          r.resume();
          resolve({ status: r.statusCode ?? 0, location: r.headers.location });
        },
      );
      req.on("error", reject);
      req.end();
    });
    expect(res.status).toBe(301);
    expect(res.location).toBe("https://www.swarm-mmo.com/wiki?x=1");
  });

  test("unknown path returns a real 404 (no soft-404)", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/this-path-does-not-exist-xyz`, { maxRedirects: 0 });
    expect(res.status()).toBe(404);
    const html = await res.text();
    expect(html).toContain("Lost in deep space");
  });
});
