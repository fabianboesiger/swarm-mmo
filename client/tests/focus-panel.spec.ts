import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, callAsPlayer, callAsOwner, querySql } from "./helpers/test-utils";
import { col, identityOf } from "./helpers/db";

/**
 * The Focus panel: the top bar's Focus button opens it instead of jumping the camera
 * directly (see FocusPanel.tsx), with a Quick focus button inside for the old one-tap
 * behaviour, a paginated list of the player's own planets/suns/black holes, and a
 * paginated list of their in-flight probe movements.
 *
 * The camera itself is not exposed to tests (see command-center.spec.ts, which has the
 * same limit for its own focus-on-click rows), so what is asserted here is the wiring:
 * the panel opens instead of the camera jumping, the lists page correctly, a seeded
 * movement is classified into the right tab, and clicking a row closes the panel only
 * where the drawer would otherwise cover the map (a narrow viewport).
 */

// Mirrors PAGE_SIZE in FocusPanel.tsx.
const PAGE_SIZE = 20;

const panel = (page: Page) => page.locator(".side-panel", { hasText: "Focus" });

async function openPanel(page: Page) {
  await page.locator("[title='Focus']").click();
  await expect(panel(page)).toBeVisible({ timeout: 5000 });
}

/** Hands `id` `count` nearest-to-home unowned planets, each with `garrison` probes. */
async function grantPlanets(id: string, count: number, garrison: number): Promise<string> {
  return callAsOwner("grant_planets", [id, count, garrison]);
}

test.describe("Focus panel", () => {
  test("the Focus button opens a panel with quick focus, rather than jumping the camera", async ({ page }) => {
    await enterGame(page);
    await openPanel(page);

    const quickFocus = panel(page).getByRole("button", { name: "Quick focus" });
    await expect(quickFocus).toBeVisible();
    await quickFocus.click();

    // On a normal-width viewport the drawer does not cover the map, so it stays open
    // after quick focus the same way the Command Center stays open after a match click.
    await expect(panel(page)).toBeVisible();
  });

  test("the body tabs list every owned planet, paginated past one page", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);
    // More than one page, so the planets past the first are only reachable through the
    // pager.
    expect(await grantPlanets(id, PAGE_SIZE + 5, 10)).toBe("");

    const owned = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
    const expectedIds = owned.map((r) => Number(col(r, "planet_id", 0))).sort((a, b) => a - b);
    expect(expectedIds.length).toBeGreaterThan(PAGE_SIZE);

    await openPanel(page);
    // Planets is the default tab.
    const rows = panel(page).getByTestId("focus-body-row");
    await expect(rows.first(), "no body rows appeared").toBeVisible({ timeout: 15000 });
    await expect(rows).toHaveCount(PAGE_SIZE);

    const pages = Math.ceil(expectedIds.length / PAGE_SIZE);
    await expect(panel(page).getByText(`1 / ${pages}`, { exact: true })).toBeVisible();

    const idsOnPage = async () => {
      const texts = await rows.allTextContents();
      return texts.map((t) => Number(t.match(/#(\d+)/)?.[1]));
    };

    // Every planet is reachable by paging, and none is listed twice on the way. Wrapped in
    // `toPass`: the panel's own page count reads "1 / 2" as soon as a bare majority of the
    // granted planets have streamed in through the subscription, well before all of them
    // have — so a walk taken right after that label appears can land on a page 2 that is
    // still short a planet or two. Retrying the whole walk until it converges is what
    // actually waits for the full backfill, rather than trusting the label or the first
    // page alone.
    await expect(async () => {
      // Re-selecting the tab resets to page 1 (`FocusPanel.tsx`'s tab click handler), so a
      // retry after a failed attempt starts the walk over rather than resuming wherever
      // the previous attempt's pager was left.
      await panel(page).getByTestId("focus-body-tab-planet").click();
      const seen: number[] = [...(await idsOnPage())];
      for (let p = 2; p <= pages; p++) {
        await panel(page).getByRole("button", { name: "Next page" }).click();
        await expect(panel(page).getByText(`${p} / ${pages}`, { exact: true })).toBeVisible();
        seen.push(...(await idsOnPage()));
      }
      expect(new Set(seen).size, "a planet was listed on two pages").toBe(seen.length);
      expect(seen.slice().sort((a, b) => a - b)).toEqual(expectedIds);
    }).toPass({ timeout: 15000 });
  });

  test("a body kind you own none of shows the empty state", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    await openPanel(page);

    // A fresh player owns no sun.
    await panel(page).getByTestId("focus-body-tab-sun").click();
    await expect(panel(page).getByText("Nothing here yet")).toBeVisible();
    await expect(panel(page).getByTestId("focus-body-row")).toHaveCount(0);
  });

  test("an outgoing swarm between two of your own planets appears under Movement", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);
    // Two planets with a known garrison, rather than the home planet: a fresh spawn's
    // garrison is small and its exact value is not this test's concern. Sending between
    // two of the player's own planets is a "move" (sender and target owner both mine,
    // the same case the server's `are_allied` self-check covers) — the simplest
    // movement kind to seed deterministically. The other four kinds are exhaustively
    // covered by movements.test.ts; this only proves the panel is wired to the real
    // subscription and table data.
    expect(await grantPlanets(id, 2, 500)).toBe("");
    // No ORDER BY: combined with a WHERE clause, this SQL endpoint silently returns no
    // rows rather than an error (see the other specs, none of which sort in SQL either).
    // Sort client-side instead.
    const granted = await querySql(
      `SELECT planet_id FROM planet WHERE owner_key = x'${id}' AND probe_count = 500`,
    );
    expect(granted.length).toBeGreaterThanOrEqual(2);
    const grantedIds = granted.map((r) => Number(col(r, "planet_id", 0))).sort((a, b) => a - b);
    const source = grantedIds[0];
    const target = grantedIds[1];

    expect(await callAsPlayer(page, "launch_swarm", [source, target, 100])).toBe("");
    const inFlight = await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`);
    expect(inFlight.length, "the swarm never launched").toBeGreaterThan(0);

    await openPanel(page);
    // Attacks is the default movement tab; nothing seeded belongs there.
    await expect(panel(page).getByText("Nothing in flight")).toBeVisible();

    await panel(page).getByTestId("focus-movement-tab-move").click();
    const rows = panel(page).getByTestId("focus-movement-row");
    await expect(rows.first(), "the seeded movement never appeared").toBeVisible({ timeout: 15000 });
    await expect(rows).toHaveCount(1);
    // Probe count and a countdown, the two columns next to the row's relation dot.
    await expect(rows.first()).toContainText("100");
    await expect(rows.first()).toContainText(/\d+:\d{2}/);

    await rows.first().click();
    // Same as quick focus: the drawer does not cover the map at this width, so it stays
    // open after a row focuses the camera.
    await expect(panel(page)).toBeVisible();
  });

  test.describe("on a narrow viewport", () => {
    test.use({ viewport: { width: 400, height: 800 } });

    test("clicking a body row closes the panel", async ({ page }) => {
      await enterGame(page);
      await openPanel(page);

      const rows = panel(page).getByTestId("focus-body-row");
      await expect(rows.first(), "the home planet never appeared").toBeVisible({ timeout: 10000 });
      await rows.first().click();

      // The drawer is full-width below 600px and would otherwise cover the map the
      // click just centred on.
      await expect(page.locator(".side-panel")).toHaveCount(0);
    });
  });

  test("filters narrow the body list, sorting reorders it, and both survive closing the panel", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);
    // Five well-stocked planets beside the home planet's small starting garrison.
    expect(await grantPlanets(id, 5, 500)).toBe("");

    await openPanel(page);
    const rows = panel(page).getByTestId("focus-body-row");
    await expect(rows).toHaveCount(6, { timeout: 15000 });
    await expect(panel(page).getByTestId("focus-count")).toHaveText("6 of 6 planets");

    // At least 100 probes leaves out the home planet, and the count line says so.
    await panel(page).getByTestId("focus-filters").locator("summary").click();
    await panel(page).getByTestId("focus-filter-min-probes").fill("100");
    await expect(rows).toHaveCount(5);
    await expect(panel(page).getByTestId("focus-count")).toHaveText("5 of 6 planets");

    // Closing and reopening keeps the filter.
    await page.keyboard.press("Escape");
    await openPanel(page);
    await expect(panel(page).getByTestId("focus-count")).toHaveText("5 of 6 planets");

    // Cleared, then sorted by probes: the list opens biggest first, and a press flips it.
    await panel(page).getByRole("button", { name: "Clear filters" }).click();
    await expect(rows).toHaveCount(6);
    const firstId = async () => (await rows.first().textContent())?.match(/#(\d+)/)?.[1];
    const biggestFirst = await firstId();
    await panel(page).getByTestId("focus-sort-probes").click();
    await expect.poll(firstId).not.toBe(biggestFirst);
    await expect(panel(page).getByTestId("focus-sort-probes")).toHaveAttribute("aria-label", /ascending/);
  });
});
