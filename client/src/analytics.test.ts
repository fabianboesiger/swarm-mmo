import { describe, it, expect } from "vitest";
import { ANALYTICS_INLINE, GA_MEASUREMENT_ID } from "./ssr/analytics";

/**
 * The host gate on the Google tag. An e2e run walks the whole site on localhost, and
 * before the gate existed those pageviews landed in the live property; the point of these
 * tests is that a rewrite of the snippet cannot quietly re-open that.
 *
 * The snippet is browser source, not a module, so it runs here inside a fake window. The
 * `with` block is what makes bare `dataLayer` and `location` resolve to that fake, exactly
 * as they resolve to the real global object in a page.
 */
type ClickListener = (e: { target: unknown }) => void;

function runSnippet(hostname: string, pathname = "/", referrer = "") {
  const loaded: string[] = [];
  const clicks: ClickListener[] = [];
  const win: Record<string, unknown> = {
    location: { hostname, pathname },
    document: {
      referrer,
      createElement: () => ({ async: false, src: "" }),
      head: { appendChild: (el: { src: string }) => loaded.push(el.src) },
      documentElement: { lang: "es" },
      addEventListener: (type: string, fn: ClickListener) => {
        if (type === "click") clicks.push(fn);
      },
    },
  };
  win.window = win;
  new Function("window", `with (window) {\n${ANALYTICS_INLINE}\n}`)(win);
  const click = (target: unknown) => clicks.forEach((fn) => fn({ target }));
  return { loaded, click, dataLayer: () => (win.dataLayer as unknown[]) ?? [] };
}

/** A stand-in for an element whose nearest matching ancestor is `link` (or none). */
function inside(link: { href: string; placement?: string } | null) {
  return {
    closest: (selector: string) => {
      if (!link || !selector.includes('href^="/play"') || !link.href.startsWith("/play")) return null;
      return { getAttribute: (n: string) => (n === "data-placement" ? link.placement ?? null : null) };
    },
  };
}

describe("the Google tag host gate", () => {
  for (const hostname of ["www.swarm-mmo.com", "swarm-mmo.com"]) {
    it(`loads gtag.js and configures the property on ${hostname}`, () => {
      const { loaded, dataLayer } = runSnippet(hostname);
      expect(loaded).toEqual([
        `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`,
      ]);
      expect(dataLayer().length).toBe(2);
    });
  }

  for (const hostname of [
    "localhost",
    "127.0.0.1",
    // A domain that merely ends in the same letters, and one that merely contains it.
    "notswarm-mmo.com",
    "swarm-mmo.com.evil.test",
    "preview.vercel.app",
  ]) {
    it(`stays off on ${hostname}`, () => {
      const { loaded, dataLayer } = runSnippet(hostname);
      expect(loaded).toEqual([]);
      expect(dataLayer()).toEqual([]);
    });
  }

  it("does not count the return from Stripe's checkout as a referral", () => {
    const config = (referrer: string) => {
      const { dataLayer } = runSnippet("www.swarm-mmo.com", "/play", referrer);
      return Array.from(dataLayer()[1] as ArrayLike<unknown>)[2];
    };
    expect(config("https://checkout.stripe.com/")).toEqual({ ignore_referrer: "true" });
    expect(config("https://checkout.stripe.com")).toEqual({ ignore_referrer: "true" });
    expect(config("https://www.google.com/")).toEqual({});
    expect(config("https://checkout.stripe.com.evil.test/")).toEqual({});
    expect(config("")).toEqual({});
  });

  it("still defines gtag when off, so call sites do not throw", () => {
    const win: Record<string, unknown> = {
      location: { hostname: "localhost" },
      document: {
        createElement: () => ({}),
        head: { appendChild: () => {} },
        addEventListener: () => {},
      },
    };
    win.window = win;
    new Function("window", `with (window) {\n${ANALYTICS_INLINE}\n}`)(win);
    expect(typeof win.gtag).toBe("function");
    (win.gtag as (...a: unknown[]) => void)("event", "test");
    expect((win.dataLayer as unknown[]).length).toBe(1);
  });

  it("reports a click on a link into the game as play_click", () => {
    const { click, dataLayer } = runSnippet("localhost", "/es/wiki/suns");
    click(inside({ href: "/play?lang=es", placement: "article" }));
    expect(dataLayer().map((args) => Array.from(args as ArrayLike<unknown>))).toEqual([
      ["event", "play_click", { placement: "article", page_path: "/es/wiki/suns", locale: "es" }],
    ]);
  });

  it("tags an untagged Play link as other, and ignores every other click", () => {
    const { click, dataLayer } = runSnippet("localhost");
    click(inside({ href: "/wiki" }));
    click(inside(null));
    click(null);
    click(inside({ href: "/play" }));
    const events = dataLayer().map((args) => Array.from(args as ArrayLike<unknown>));
    expect(events).toHaveLength(1);
    expect(events[0][2]).toMatchObject({ placement: "other" });
  });
});
