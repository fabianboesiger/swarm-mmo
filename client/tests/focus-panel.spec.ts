import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, callAsPlayer, callAsOwner, querySql, openPanel as openHudPanel } from "./helpers/test-utils";
import { col, identityOf, querySqlAsOwner } from "./helpers/db";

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
  await openHudPanel(page, "focus");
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

  test("a garrison past 4,294,967,295 is stored whole and listed abbreviated", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);
    // Past u32::MAX, the old ceiling: the high word has to carry it.
    expect(await grantPlanets(id, 1, 5_000_000_000)).toBe("");

    const rows = await querySql(
      `SELECT probe_count, probe_count_hi FROM planet WHERE owner_key = x'${id}' AND probe_count_hi > 0`
    );
    expect(rows.length, "no granted planet holds a high word").toBe(1);
    const lo = Number(col(rows[0], "probe_count", 0));
    const hi = Number(col(rows[0], "probe_count_hi", 1));
    expect(hi * 2 ** 32 + lo).toBeGreaterThanOrEqual(5_000_000_000);

    await openPanel(page);
    await expect(panel(page).getByText("5B", { exact: true })).toBeVisible({ timeout: 15000 });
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

  test("an off-screen movement launched after the game reconnects is listed", async ({ page }) => {
    test.setTimeout(90_000);
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);

    // A move between two planets next to home, as in the test above.
    expect(await grantPlanets(id, 2, 500)).toBe("");
    const granted = await querySql(
      `SELECT planet_id FROM planet WHERE owner_key = x'${id}' AND probe_count = 500`,
    );
    expect(granted.length).toBeGreaterThanOrEqual(2);
    const [source, target] = granted.map((r) => Number(col(r, "planet_id", 0))).sort((a, b) => a - b);
    expect(await callAsPlayer(page, "launch_swarm", [source, target, 100])).toBe("");
    const launched = await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`);
    expect(launched.length, "the swarm never launched").toBe(1);
    const swarmId = String(col(launched[0], "swarm_id", 0));
    const swarmCached = () => page.evaluate((sid) => {
      /* eslint-disable @typescript-eslint/no-explicit-any -- generated row types */
      const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
      return !!conn && [...conn.db.swarm.iter()].some((r: any) => String(r.swarmId) === sid);
      /* eslint-enable @typescript-eslint/no-explicit-any */
    }, swarmId);

    // The sun farthest from home, so that jumping the camera to it leaves the swarm well
    // outside the viewport: from then on only the Focus panel's own subscription holds it.
    const home = await querySql(`SELECT home_x, home_y FROM player WHERE identity = x'${id}'`);
    const hx = Number(col(home[0], "home_x", 0));
    const hy = Number(col(home[0], "home_y", 1));
    const suns = await querySql("SELECT sun_id, position_x, position_y FROM sun2");
    expect(suns.length, "the world generated no sun").toBeGreaterThan(0);
    const far = suns
      .map((r) => ({
        id: Number(col(r, "sun_id", 0)),
        d2: (Number(col(r, "position_x", 1)) - hx) ** 2 + (Number(col(r, "position_y", 2)) - hy) ** 2,
      }))
      .sort((a, b) => b.d2 - a.d2)[0];
    expect(far.d2, "no sun far enough from home to leave it off-screen").toBeGreaterThan(60 ** 2);
    expect(await callAsOwner("grant_sun", [far.id, id, 10])).toBe("");

    await openPanel(page);
    await panel(page).getByTestId("focus-body-tab-sun").click();
    const sunRow = panel(page).getByTestId("focus-body-row");
    await expect(sunRow, "the granted sun never appeared").toHaveCount(1, { timeout: 15000 });
    // Centres the camera on the far sun; the panel stays open at this width.
    await sunRow.click();

    // With the panel closed, only the viewport could still hold the swarm. It has to drop
    // out of the cache here, or the rest of this test passes whether or not the panel
    // re-subscribes after the reconnect.
    await page.locator(".side-panel button[aria-label='Close']").click();
    await expect(panel(page)).toBeHidden();
    await expect
      .poll(swarmCached, { message: "the swarm is still on screen after the camera jump", timeout: 15000 })
      .toBe(false);

    await openPanel(page);
    await panel(page).getByTestId("focus-movement-tab-move").click();
    const rows = panel(page).getByTestId("focus-movement-row");
    await expect(rows, "the off-screen movement was not listed").toHaveCount(1, { timeout: 15000 });

    // Drop the socket and wait for the client to come back on a new connection. The panel
    // stays open throughout, so nothing reopens it: the subscription has to re-arm itself.
    await page.evaluate(() => {
      const w = window as unknown as { __spacetimeDbConn?: { disconnect(): void; __dropped?: boolean } };
      if (!w.__spacetimeDbConn) throw new Error("no live connection to drop");
      w.__spacetimeDbConn.__dropped = true;
      w.__spacetimeDbConn.disconnect();
    });
    await expect
      .poll(
        () => page.evaluate(() => {
          const c = (window as unknown as { __spacetimeDbConn?: { isActive?: boolean; __dropped?: boolean } })
            .__spacetimeDbConn;
          return !!c && c.isActive === true && !c.__dropped;
        }),
        { timeout: 40_000 },
      )
      .toBe(true);

    await expect(panel(page)).toBeVisible();

    // A movement that starts after the reconnect. The row above is no proof on its own: the
    // panel keeps rendering it from before the drop even when the new connection holds no
    // such swarm. A new launch only reaches the cache through a live subscription, and the
    // panel only lists it if it is still listening to the new connection's tables.
    // The reverse direction: a repeat of the first launch within seconds would join that
    // swarm instead of making a second row.
    expect(await callAsPlayer(page, "launch_swarm", [target, source, 37])).toBe("");
    await expect(rows, "a movement launched off-screen after the reconnect was not listed").toHaveCount(2, {
      timeout: 15000,
    });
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

  test("a starred body is kept by the Starred filter, and the star is saved on the account", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);
    expect(await grantPlanets(id, 2, 500)).toBe("");

    await openPanel(page);
    const rows = panel(page).getByTestId("focus-body-row");
    const stars = panel(page).getByTestId("focus-body-star");
    await expect(rows).toHaveCount(3, { timeout: 15000 });

    // Star the second row, then keep only starred bodies.
    const starredId = (await rows.nth(1).textContent())?.match(/#(\d+)/)?.[1];
    expect(starredId).toBeTruthy();
    await stars.nth(1).click();
    await expect(stars.nth(1)).toHaveAttribute("aria-pressed", "true");
    await panel(page).getByTestId("focus-filters").locator("summary").click();
    await panel(page).getByTestId("focus-filter-starred").check();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText(`#${starredId}`);
    await expect(panel(page).getByTestId("focus-count")).toHaveText("1 of 3 planets");

    // The star is a row on the server, so it is still there after a reload.
    const starRows = () => querySqlAsOwner(`SELECT star_id FROM body_star WHERE owner_id = x'${id}'`);
    expect(await starRows()).toHaveLength(1);
    await page.reload();
    await openPanel(page);
    await expect(rows).toHaveCount(3, { timeout: 15000 });
    const starredRow = panel(page).locator("li", { hasText: `#${starredId}` });
    await expect(starredRow.getByTestId("focus-body-star")).toHaveAttribute("aria-pressed", "true");
    await expect(stars.and(panel(page).locator('[aria-pressed="true"]'))).toHaveCount(1);

    // Unstarring removes the row.
    await starredRow.getByTestId("focus-body-star").click();
    await expect(starredRow.getByTestId("focus-body-star")).toHaveAttribute("aria-pressed", "false");
    await expect.poll(async () => (await starRows()).length).toBe(0);

    // A body the player does not own cannot be starred.
    const foreign = await querySql(`SELECT planet_id FROM planet WHERE owner_key != x'${id}' LIMIT 1`);
    const foreignId = Number(col(foreign[0], "planet_id", 0));
    expect(await callAsPlayer(page, "set_body_starred", [{ planet: foreignId }, true])).toContain("You don't own this body");
  });

  test("the header box selects every filtered body on every page, and deselects them", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);
    // More than one page of well-stocked planets, plus the home planet's small garrison.
    expect(await grantPlanets(id, PAGE_SIZE + 5, 500)).toBe("");

    await openPanel(page);
    const count = panel(page).getByTestId("focus-count");
    await expect(count).toHaveText(`${PAGE_SIZE + 6} of ${PAGE_SIZE + 6} planets`, { timeout: 15000 });

    // Filter out the home planet; what is left spans two pages.
    await panel(page).getByTestId("focus-filters").locator("summary").click();
    await panel(page).getByTestId("focus-filter-min-probes").fill("100");
    await expect(count).toHaveText(`${PAGE_SIZE + 5} of ${PAGE_SIZE + 6} planets`);

    const selectAll = panel(page).getByTestId("focus-select-all");
    const toggles = panel(page).getByTestId("focus-body-select");
    await expect(selectAll).toHaveAttribute("aria-pressed", "false");
    await expect(selectAll).toHaveAttribute("aria-label", `Select all ${PAGE_SIZE + 5} matching planets`);
    await selectAll.click();
    await expect(selectAll).toHaveAttribute("aria-pressed", "true");

    const allPressed = async (pressed: string) => {
      const n = await toggles.count();
      for (let i = 0; i < n; i++) await expect(toggles.nth(i)).toHaveAttribute("aria-pressed", pressed);
    };
    await allPressed("true");
    await panel(page).getByRole("button", { name: "Next page" }).click();
    await expect(toggles).toHaveCount(5);
    await allPressed("true");

    // Without the filter the unselected home planet is listed too: a partial selection.
    await panel(page).getByRole("button", { name: "Clear filters" }).click();
    await expect(selectAll).toHaveAttribute("aria-pressed", "mixed");

    // Back under the filter, a second press deselects every matching planet. Clearing may
    // have folded the filter box shut, so open it again if it did.
    const filters = panel(page).getByTestId("focus-filters");
    if (!(await filters.evaluate((d) => (d as HTMLDetailsElement).open))) await filters.locator("summary").click();
    await panel(page).getByTestId("focus-filter-min-probes").fill("100");
    await expect(selectAll).toHaveAttribute("aria-pressed", "true");
    await selectAll.click();
    await expect(selectAll).toHaveAttribute("aria-pressed", "false");
    await allPressed("false");
    await panel(page).getByRole("button", { name: "Next page" }).click();
    await allPressed("false");
  });
});
