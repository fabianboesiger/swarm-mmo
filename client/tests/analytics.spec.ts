import { test, expect } from "./helpers/base-test";
import { PLAY_PATH } from "../src/ssr/site";
import { ANALYTICS_HOST_PATTERN, GA_MEASUREMENT_ID } from "../src/ssr/analytics";

/**
 * That the Google tag is wired into both shells, and that a run of this suite reports
 * nothing to it. The gate itself is unit-tested in src/analytics.test.ts; what can break
 * here is the wiring, either shell losing the snippet or gaining an unconditional
 * gtag.js tag next to it.
 *
 * The SSR pages come from Express at its fixed port; the SPA shell comes through Vite at
 * baseURL, since only Vite applies the plugin that injects the tag.
 */
const EXPRESS = "http://127.0.0.1:8081";
const ANALYTICS_HOSTS = /googletagmanager\.com|google-analytics\.com|analytics\.google\.com/;

test.describe("Google Analytics", () => {
  test("both shells carry the gated tag and nothing else", async ({ request }) => {
    for (const [name, url] of [
      ["the SSR shell", `${EXPRESS}/wiki`],
      ["the SPA shell", PLAY_PATH],
    ] as const) {
      const html = await (await request.get(url)).text();
      expect(html, `${name} lost the Google tag`).toContain(GA_MEASUREMENT_ID);
      expect(html, `${name} no longer gates the tag on the hostname`).toContain(
        ANALYTICS_HOST_PATTERN,
      );
      // A src= tag in the markup fires regardless of the gate, which is the bug this
      // whole arrangement exists to prevent.
      expect(html, `${name} loads gtag.js unconditionally`).not.toMatch(
        /<script[^>]*googletagmanager\.com/,
      );
    }
  });

  test("the game shell's inline scripts carry the CSP nonce", async ({ request }) => {
    // Through Express, the server production runs: Vite sends no Content-Security-Policy,
    // so through baseURL a blocked script runs anyway. Served with sendFile, the shell's
    // Google tag and service worker registration had no nonce and never ran in production,
    // which left the game reporting no funnel events at all. Reads dist/index.html, so it
    // needs a client build (`npm run build`) that includes the Google tag.
    const res = await request.get(`${EXPRESS}${PLAY_PATH}`);
    expect(res.status()).toBe(200);
    const nonce = /'nonce-([^']+)'/.exec(res.headers()["content-security-policy"] ?? "")?.[1];
    expect(nonce, "the CSP header names no script nonce").toBeTruthy();

    const html = await res.text();
    expect(html).toContain(GA_MEASUREMENT_ID);
    const inline = [...html.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>/gi)].map((m) => m[1]);
    expect(inline.length, "the shell has no inline scripts to check").toBeGreaterThan(0);
    for (const attrs of inline) {
      expect(attrs, "an inline script on /play would be blocked by CSP").toContain(`nonce="${nonce}"`);
    }
  });

  test("under the production CSP, the game shell defines gtag and registers its service worker", async ({
    page,
  }) => {
    const blocked: string[] = [];
    page.on("console", (msg) => {
      if (/Content Security Policy/i.test(msg.text())) blocked.push(msg.text());
    });
    await page.goto(`${EXPRESS}${PLAY_PATH}`);
    await expect
      .poll(() => page.evaluate(() => typeof (window as unknown as { gtag?: unknown }).gtag))
      .toBe("function");
    await expect
      .poll(() => page.evaluate(async () => Boolean(await navigator.serviceWorker.getRegistration())))
      .toBe(true);
    expect(blocked, "the shell had a script refused by CSP").toEqual([]);
  });

  test("a local page load sends no hits", async ({ page }) => {
    const hits: string[] = [];
    page.on("request", (req) => {
      if (ANALYTICS_HOSTS.test(req.url())) hits.push(req.url());
    });

    await page.goto("/wiki");
    await expect(page.locator("h1")).toBeVisible();

    expect(hits, "analytics traffic left a localhost page load").toEqual([]);
  });

  test("search landing pages offer Play before the body, tagged by placement", async ({ request }) => {
    for (const [url, placement, href] of [
      ["/space-strategy-games", "hub-top", "/play"],
      ["/space-strategy-games/like-galcon", "article-top", "/play"],
      ["/de/weltraum-strategiespiele/wie-galcon", "article-top", "/play?lang=de"],
      ["/patch-notes", "patch-notes", "/play"],
      ["/wiki/suns", "wiki-top", "/play"],
    ] as const) {
      const html = await (await request.get(`${EXPRESS}${url}`)).text();
      const main = html.slice(html.indexOf("<main"));
      const firstCta = main.match(/<a class="cta" href="([^"]+)" data-placement="([^"]+)"/);
      expect(firstCta, `${url} has no Play button`).not.toBeNull();
      expect(firstCta![2], `${url}: first Play button`).toBe(placement);
      expect(firstCta![1].replace(/&amp;/g, "&"), `${url}: Play link`).toBe(href);
      // Directly under the lead, ahead of the body copy.
      expect(main.indexOf('class="cta"'), `${url}: Play button sits below the body`).toBeLessThan(
        main.indexOf('class="prose"'),
      );
    }
  });

  test("a click on a Play link reports play_click with its placement", async ({ page }) => {
    await page.goto("/wiki/suns");
    // Keep the page: the snippet listens in the capture phase, so it has already run by the
    // time this bubbling handler cancels the navigation into the game.
    await page.evaluate(() =>
      document.addEventListener("click", (e) => e.preventDefault()),
    );

    await page.locator('main a.cta[href^="/play"]').first().click();
    await page.locator('header a[href^="/play"]').first().click();

    const events = await page.evaluate(() =>
      ((window as unknown as { dataLayer: ArrayLike<unknown>[] }).dataLayer ?? [])
        .map((args) => Array.from(args))
        .filter((args) => args[0] === "event"),
    );
    expect(events).toEqual([
      ["event", "play_click", { placement: "wiki-top", page_path: "/wiki/suns", locale: "en" }],
      ["event", "play_click", { placement: "nav", page_path: "/wiki/suns", locale: "en" }],
    ]);
  });
});
