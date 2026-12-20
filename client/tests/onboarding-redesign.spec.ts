// The guided first session on a desktop: the map marks which planet is yours and which to
// take, the dial opens on the amount that takes it and says so, and the first quest
// completes with a reward the HUD shows. Plus the two things the redesign moved into the
// game: Help, and the theme itself. The phone and landscape twins are mobile-redesign and
// landscape-redesign.
import { test, expect } from "./helpers/base-test";
import { enterGame } from "./helpers/test-utils";
import { firstQuestPair, onScreen, undersizedText } from "./helpers/onboarding";
import { QUEST_CONQUER_PLANET, QUEST_REWARD_CREDITS } from "../src/constants";
import { MAP_BG, ACCENT } from "../src/theme";

/** `#rrggbb` as the `rgb(r, g, b)` a computed style reports. */
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
};

test.describe("guided first session", () => {
  test("the marked pair, the dial on the exact amount, and the first quest done", async ({ page }) => {
    await enterGame(page, { freshIdentity: true, freshPlayer: true });

    // The goal chip says what to do, and the coach card sits by the player's own planet.
    await expect(page.getByTestId("quest-panel")).toContainText("Take the marked planet");
    const coach = page.getByTestId("first-send-coach");
    await expect(coach).toBeVisible();
    await expect(coach).toContainText("This is your planet");

    const { source, target } = await firstQuestPair(page);
    const from = await onScreen(page, source);
    const to = await onScreen(page, target);
    // The card points at the source planet: its pointer is within the planet's column.
    const card = (await coach.boundingBox())!;
    expect(from.x).toBeGreaterThan(card.x);
    expect(from.x).toBeLessThan(card.x + card.width);
    // And it never covers the planet it tells the player to drag to.
    const coversTarget = to.x > card.x && to.x < card.x + card.width && to.y > card.y && to.y < card.y + card.height;
    expect(coversTarget, "the coach card hides the Target").toBe(false);
    // A panel open over the map hides it until it closes again.
    await page.getByTestId("btn-focus").click();
    await expect(coach).toBeHidden();
    await page.getByTestId("panel-close").click();
    await expect(coach).toBeVisible();

    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 6 });
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();

    // The dial opened on the exact send, and says in words that it takes the planet.
    const outcome = page.getByTestId("dial-outcome");
    await expect(outcome).toHaveAttribute("data-enough", "true");
    await expect(page.getByTestId("dial-summary")).toContainText("Takes it");
    // No escape sequence leaks into the readout as literal text.
    await expect(page.locator("body")).not.toContainText("\\u00");
    // Off the map: the action card is not on top of the target planet.
    const actions = (await page.getByTestId("dial-actions").boundingBox())!;
    const overTarget = to.x > actions.x && to.x < actions.x + actions.width && to.y > actions.y && to.y < actions.y + actions.height;
    expect(overTarget, "the dial's buttons cover the target").toBe(false);
    await page.getByTestId("dial-send").click();

    // Quest complete: the card at the top names it and the next one, and the credits show.
    const toast = page.locator("[data-testid='toast'][data-tone='success']");
    await expect(toast).toContainText("Quest complete: Conquer a Planet", { timeout: 30_000 });
    await expect(toast).toContainText("Next: Take the Rim");
    await expect(page.getByTestId("hud-credits")).toContainText(String(QUEST_REWARD_CREDITS[QUEST_CONQUER_PLANET]));
    await expect(page.getByTestId("quest-panel")).toContainText("Take the cheapest planets");
    await expect(page.getByTestId("first-send-coach")).toHaveCount(0);
  });

  test("the HUD tour runs once after the first quest and can be replayed from Help", async ({ page }) => {
    await enterGame(page, { showTour: true });
    // The tutorial is done for this player, so the tour starts only when asked for.
    await page.getByTestId("btn-help").click();
    await page.getByTestId("help-replay-tour").click();
    const card = page.getByTestId("hud-tour-card");
    await expect(card).toContainText("1 of");
    await page.getByTestId("hud-tour-next").click();
    // The goal chip is gone once the tutorial is done, so its stop is skipped: Empire next.
    await expect(card).toContainText("Empire lists your planets");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("hud-tour")).toHaveCount(0);
  });
});

test.describe("help in the game", () => {
  test("Help opens a panel with the basics, the touch gestures and the keys, and no new tab", async ({ page, context }) => {
    await enterGame(page);
    await page.getByTestId("btn-help").click();
    const panel = page.getByTestId("help-panel");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("Garrison");
    await page.getByTestId("help-tab-touch").click();
    await expect(panel).toContainText("Pinch");
    await page.getByTestId("help-tab-keys").click();
    await expect(panel).toContainText("box select");
    expect(context.pages()).toHaveLength(1);
    // The full guide opens in one named tab, so a second tap reuses it.
    await expect(page.getByTestId("help-wiki")).toHaveAttribute("target", "swarm-wiki");
    // Esc closes it, like every panel.
    await page.keyboard.press("Escape");
    await expect(panel).toHaveCount(0);
  });
});

test.describe("theme", () => {
  test("the map, the HUD and a panel are drawn from the theme tokens", async ({ page }) => {
    await enterGame(page);
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(rgb(MAP_BG));
    const font = await page.getByTestId("resource-bar").evaluate((el) => getComputedStyle(el).fontFamily);
    expect(font).toContain("Inter");
    // The HUD publishes its edges for everything else to place itself by.
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--hud-top"))).toMatch(/\d+px/);
    await page.getByTestId("btn-focus").click();
    await expect(page.locator(".side-panel")).toBeVisible();
    // The selected nav entry is outlined in the accent, all the way round.
    const nav = page.getByTestId("btn-focus");
    for (const side of ["Top", "Right", "Bottom", "Left"]) {
      expect(await nav.evaluate((el, s) => getComputedStyle(el).getPropertyValue(`border-${s.toLowerCase()}-color`), side)).toBe(rgb(ACCENT));
    }
    expect(await undersizedText(page)).toEqual([]);
  });
});
