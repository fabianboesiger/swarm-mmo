import { describe, expect, it } from "vitest";

import {
  LOCALE_COOKIE,
  localeFromCookie,
  negotiateLocale,
  parseAcceptLanguage,
  redirectLocaleFor,
} from "./negotiate.js";

describe("parsing Accept-Language", () => {
  it("orders by quality, best first", () => {
    expect(parseAcceptLanguage("en;q=0.8,de;q=0.9").map((p) => p.tag)).toEqual(["de", "en"]);
  });

  it("treats a missing q as 1", () => {
    expect(parseAcceptLanguage("de,en;q=0.9").map((p) => p.tag)).toEqual(["de", "en"]);
  });

  it("keeps the header's order within a quality band", () => {
    // The spec leaves ties to the server; keeping the sent order is the least surprising.
    expect(parseAcceptLanguage("fr,de,en").map((p) => p.tag)).toEqual(["fr", "de", "en"]);
  });

  it("drops entries a reader cannot have meant", () => {
    // q=0 means "not this one", and this header is attacker-controlled, so anything
    // malformed is dropped rather than throwing on a request path.
    expect(parseAcceptLanguage("de;q=0,en").map((p) => p.tag)).toEqual(["en"]);
    expect(parseAcceptLanguage(",,;q=,en").map((p) => p.tag)).toEqual(["en"]);
    expect(() => parseAcceptLanguage("!!! not a header !!!")).not.toThrow();
  });
});

describe("choosing a published locale", () => {
  it("matches on the primary subtag", () => {
    // A reader in Austria or Switzerland gets German; the territory is not published
    // separately, and refusing them German over it would be absurd.
    expect(negotiateLocale("de-AT")).toBe("de");
    expect(negotiateLocale("de-CH,de;q=0.9")).toBe("de");
    expect(negotiateLocale("en-GB")).toBe("en");
  });

  it("sends every Chinese variant to the Simplified pages", () => {
    // The one case where the primary subtag hides a real difference: zh-TW and zh-HK read
    // Traditional, and the site only publishes Simplified. Serving it is still the better
    // of the two options on offer, since the alternative is English. Publishing zh-Hant
    // would mean a second catalogue and a second set of pages, and would make this a
    // script match rather than a language match.
    expect(negotiateLocale("zh-CN,zh;q=0.9")).toBe("zh");
    expect(negotiateLocale("zh-Hans")).toBe("zh");
    expect(negotiateLocale("zh-TW,zh;q=0.9")).toBe("zh");
  });

  it("takes the best published language, not the first listed", () => {
    // Portuguese is not published, so it is skipped rather than falling straight to default.
    expect(negotiateLocale("pt-PT,pt;q=0.9,de;q=0.8,en;q=0.7")).toBe("de");
    expect(negotiateLocale("ja,ko;q=0.9,es;q=0.8")).toBe("es");
  });

  it("gives no answer when nothing is published, or nothing was asked", () => {
    // Deliberately languages this site does not publish; the list grows, so these are
    // chosen to stay unpublished rather than to be convenient examples.
    expect(negotiateLocale("pt,it,ja")).toBeNull();
    expect(negotiateLocale("")).toBeNull();
    expect(negotiateLocale(undefined)).toBeNull();
    // "*" means anything will do, and for that reader the default is as good as any.
    expect(negotiateLocale("*")).toBeNull();
  });
});

describe("reading an explicit choice", () => {
  it("finds the cookie among others", () => {
    expect(localeFromCookie(`a=1; ${LOCALE_COOKIE}=de; b=2`)).toBe("de");
  });

  it("ignores anything that is not a published locale", () => {
    // As attacker-controlled as a query parameter, and it decides which content is served.
    expect(localeFromCookie(`${LOCALE_COOKIE}=pt`)).toBeNull();
    expect(localeFromCookie(`${LOCALE_COOKIE}=../../etc/passwd`)).toBeNull();
    expect(localeFromCookie(`${LOCALE_COOKIE}=`)).toBeNull();
    // Percent escapes that do not decode used to throw, and so answer every page with a 500.
    expect(localeFromCookie(`${LOCALE_COOKIE}=%`)).toBeNull();
    expect(localeFromCookie(undefined)).toBeNull();
  });
});

describe("deciding whether to redirect", () => {
  it("sends a German browser to German", () => {
    expect(redirectLocaleFor(undefined, "de-DE,de;q=0.9,en;q=0.8")).toBe("de");
  });

  it("leaves a reader who has chosen exactly where they are", () => {
    // Both directions matter. Without the first, the switcher cannot work: picking English
    // with a German browser would be undone by the next request.
    expect(redirectLocaleFor(`${LOCALE_COOKIE}=en`, "de-DE,de;q=0.9")).toBeNull();
    expect(redirectLocaleFor(`${LOCALE_COOKIE}=de`, "en-US")).toBeNull();
  });

  it("leaves a crawler alone", () => {
    // Googlebot sends no Accept-Language. Redirecting it would hide half the site behind
    // a header it does not send.
    expect(redirectLocaleFor(undefined, undefined)).toBeNull();
    expect(redirectLocaleFor(undefined, "")).toBeNull();
  });

  it("does not redirect a reader who already wants the default", () => {
    expect(redirectLocaleFor(undefined, "en-GB,en;q=0.9")).toBeNull();
    expect(redirectLocaleFor(undefined, "pt,it")).toBeNull();
  });
});
