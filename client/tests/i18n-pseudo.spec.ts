import { test, expect } from "./helpers/base-test";
import { ANIMATIONS } from "../src/animations";
import { PARTICLE_EFFECTS } from "../src/particleEffects";
import { enterGame } from "./helpers/test-utils";

/**
 * Catches strings the extraction missed.
 *
 * While only English ships, a missed string is invisible: it renders in English next to
 * strings that are also in English. Under the pseudo-locale every translated string is
 * accented, padded and bracketed, so anything still in plain Latin letters never went
 * through the catalogue.
 *
 * A smoke test, not a proof, and the weaker of the two guards. It only sees the surfaces
 * it opens: a panel behind a subscription, a confirmation that needs two clicks, a warning
 * that only shows for a guest. Sixty-eight strings survived it once for exactly that
 * reason.
 *
 * src/i18n/noHardcodedText.test.ts is the one that catches those, by reading the source
 * rather than the screen. This stays because it sees what that cannot: a string composed
 * at runtime, and one that reaches the DOM from somewhere other than a JSX literal.
 */

/**
 * Text that is correctly not translated.
 *
 * The wordmark is a brand. Numbers, punctuation and short fragments carry no words to
 * translate.
 *
 * Player-written text - usernames, clan names, chat - is not on this list. It is marked in
 * the DOM with `data-user-content` and skipped by the walker below, because a pattern
 * cannot tell "OwnerClan" from a string somebody forgot to extract. A player is free to
 * name a clan "Settings".
 */
const NOT_TRANSLATABLE = [
  /^SWARM/,
  // Skin and particle-effect names are names, the same in every language. Item 0 of each
  // ("None") is a word and is translated, so it is left off. Letters, spaces and hyphens
  // only, so the label is safe to use as a pattern as it is.
  ...[...ANIMATIONS, ...PARTICLE_EFFECTS]
    .filter((item) => item.id !== 0)
    .map((item) => new RegExp(`^${item.label}$`)),
  /^[\d\s.,:%·+#—-]*$/,
  /^[A-Z0-9]{4,8}$/, // referral codes
];

/** Every run of visible text on the page that has no pseudo-locale marker. */
async function untranslated(page: import("@playwright/test").Page): Promise<string[]> {
  return page.evaluate(() => {
    const leaked: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || el.closest("script,style")) continue;
      // Written by a player, so there is nothing to translate and no marker to expect.
      if (el.closest("[data-user-content]")) continue;
      // Only what a player can actually see.
      if (!el.offsetParent && el.tagName !== "BODY") continue;
      const text = (node.textContent ?? "").trim();
      // Four letters in a row is a word; the marker means it came from the catalogue.
      if (/[A-Za-z]{4,}/.test(text) && !text.includes("⟦")) leaked.push(text);
    }
    return leaked;
  });
}

test.describe("nothing is hardcoded", () => {
  test("the main surfaces render no untranslated prose", async ({ page }) => {
    // Seeded rather than passed as ?lang=: enterGame navigates to "/" itself, which would
    // drop the query. The store reads localStorage next, so this is the same code path.
    await page.addInitScript(() => localStorage.setItem("swarm_lang", "en-XA"));
    await enterGame(page);

    // Opened by testid, not by label: every label is accented and padded here, which is
    // the whole point, so text selectors cannot find the buttons.
    const surfaces: Array<[string, string | null]> = [
      ["the map", null],
      ["the logs panel", "btn-logs"],
      ["the tech panel", "btn-tech"],
      ["the clan panel", "btn-clan"],
      ["the leaderboard", "btn-ranks"],
      ["the command center", "btn-command"],
      ["the skins panel", "btn-skins"],
      ["the account panel", "btn-account"],
    ];

    const findings: string[] = [];
    for (const [where, button] of surfaces) {
      const target = button ? page.getByTestId(button) : null;
      if (target) {
        // These are toggles and each panel covers the bar, so a panel left open would
        // block the next button. Skip anything this account cannot open (the Command
        // Center needs a subscription) rather than failing on it.
        if (!(await target.isEnabled().catch(() => false))) continue;
        await target.click({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(400);
      }

      const leaked = (await untranslated(page)).filter(
        (s) => !NOT_TRANSLATABLE.some((re) => re.test(s)),
      );
      for (const s of new Set(leaked)) findings.push(`${where}: ${JSON.stringify(s)}`);

      if (target) {
        await target.click({ timeout: 5000 }).catch(() => {});
        await page.waitForTimeout(200);
      }
    }

    expect(findings, `strings that never went through the catalogue:\n${findings.join("\n")}`)
      .toEqual([]);
  });

  test("an unpublished language is not reachable from a link", async ({ page }) => {
    // The pseudo-locale is a test instrument. ?lang= is attacker-controlled, and a tag
    // that is not a catalogue this build can render must fall back rather than be trusted.
    await page.addInitScript(() => localStorage.setItem("swarm_lang", "../../etc/passwd"));
    await enterGame(page);
    expect(await page.evaluate(() => document.documentElement.lang)).toBe("en");
  });
});
