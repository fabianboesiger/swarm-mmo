/**
 * The Leaderboard panel's Clans tab, its empty states and its pagination.
 *
 * leaderboard-quests.spec.ts and panels.spec.ts open this panel and assert the players table
 * is visible; panel-hardening.spec.ts clicks a player row. Nothing clicked the Clans tab, so
 * `ClansTable` was never rendered by any test, and nothing ever put more than PAGE_SIZE rows
 * in front of the pager, so paging was never exercised either.
 *
 * The ranking arithmetic itself is pure and unit-tested in src/leaderboard.test.ts. What is
 * here is the panel: which table the tab shows, what it says with nothing to show, and that
 * the pager moves through the rows.
 *
 * `z-`-free but it resets, because it creates clans and writes energy scores that later
 * specs would otherwise rank against.
 */
import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGame, enterGameVerified, querySql, resetModuleState } from "./helpers/test-utils";
// The throwing `execSql`, not test-utils' boolean-returning one: a seed that fails silently
// leaves the test asserting against a world it never built.
import { execSql, identityOf } from "./helpers/db";

// Mirrors PAGE_SIZE in src/LeaderboardPanel.tsx. The pager only appears above it.
const PAGE_SIZE = 20;

test.beforeAll(async () => { await resetModuleState(); });

// And again afterwards. The pager test seeds twenty-one players with more energy than any
// real one, so leaving them behind would put fabricated names at the top of every later
// spec's leaderboard — panel-hardening.spec.ts clicks the first row and asserts the profile
// that opens matches it, which those rows would break.
test.afterAll(async () => { await resetModuleState(); });

const openLeaderboard = (page: Page) => page.getByTestId("btn-ranks").click();

const panel = (page: Page) => page.locator(".side-panel");

test.describe("Leaderboard tabs", () => {
  test("with no clans in the world, the Clans tab says so", async ({ page }) => {
    await enterGame(page);
    // Nothing has created a clan yet in this freshly reset world.
    expect((await querySql("SELECT clan_id FROM clan2")).length).toBe(0);

    await openLeaderboard(page);
    // The Players tab is the default and has at least this player in it.
    await expect(panel(page).getByRole("button", { name: "Players" })).toBeVisible({ timeout: 10000 });
    await expect(panel(page).locator("tbody tr").first()).toBeVisible();

    await panel(page).getByRole("button", { name: "Clans" }).click();

    await expect(panel(page).getByText("No clans yet")).toBeVisible({ timeout: 10000 });
    // The clans table's own header, which is what proves the tab actually swapped tables
    // rather than leaving the players one on screen.
    await expect(panel(page).getByText("Members")).toBeVisible();
    await expect(panel(page).getByRole("columnheader", { name: "Player" })).toHaveCount(0);
  });

  test("a clan appears on the Clans tab with its member count and energy", async ({ page }) => {
    // Founding a clan requires a verified account; see CLAUDE.md's guest-account rules.
    await enterGameVerified(page);
    const me = await identityOf(page);

    expect(await callAsPlayer(page, "create_clan", ["Rankers"])).toBe("");
    await expect
      .poll(async () => (await querySql("SELECT clan_id FROM clan2 WHERE name = 'Rankers'")).length,
        { timeout: 10000 })
      .toBe(1);

    // Give the one member some energy, so the clan's total is a figure the row has to add up
    // rather than a zero that would look the same however it was computed.
    //
    // Written to both tables, like scheduled-ticks.spec.ts's referral test: the panel reads
    // player_score first and falls back to the retired player.total_energy only when no
    // score row exists yet (see LeaderboardPanel.tsx), and a fresh spawn already has one —
    // recount_planets runs on spawn and creates it via write_planet_count — so the fallback
    // alone would silently do nothing here.
    await execSql(`UPDATE player_private SET energy = 4242 WHERE identity = x'${me}'`);
    await execSql(`UPDATE player SET total_energy = 4242 WHERE identity = x'${me}'`);
    await execSql(`UPDATE player_score SET total_energy = 4242 WHERE identity = x'${me}'`);

    await openLeaderboard(page);
    await panel(page).getByRole("button", { name: "Clans" }).click();

    const row = panel(page).locator("tbody tr").filter({ hasText: "Rankers" });
    await expect(row, "the clan is not on the Clans tab").toHaveCount(1, { timeout: 15000 });
    // One member, and the clan's energy is that member's.
    await expect(row).toContainText("1");
    // Rendered through the locale number format, so 4242 reaches the DOM as "4,242".
    await expect(row).toContainText("4,242");
    await expect(panel(page).getByText("No clans yet")).toHaveCount(0);
  });

  test("switching back to Players restores that table", async ({ page }) => {
    await enterGame(page);
    await openLeaderboard(page);

    await panel(page).getByRole("button", { name: "Clans" }).click();
    await expect(panel(page).getByText("Members")).toBeVisible({ timeout: 10000 });

    await panel(page).getByRole("button", { name: "Players" }).click();
    await expect(panel(page).getByRole("columnheader", { name: "Player" })).toBeVisible();
    await expect(panel(page).getByRole("columnheader", { name: "Members" })).toHaveCount(0);
  });

  test("the pager appears above a page of rows and walks through them", async ({ page }) => {
    await enterGame(page);

    // One more player than fits a page. Seeding rows directly rather than joining 21
    // browsers: the panel ranks whatever `player` holds, and the arithmetic that turns rows
    // into pages is what is under test here.
    //
    // `player` needs a unique identity per row, so the hex is built from the index. The
    // energies descend, which also pins the ordering the pager pages through.
    // Every column, in declaration order: the endpoint rejects a partial INSERT outright
    // ("the number of fields does not match the number of columns"), which is what keeps this
    // from quietly seeding nothing if the table gains a column.
    const total = PAGE_SIZE + 1;
    for (let i = 0; i < total; i++) {
      const id = (i + 1).toString(16).padStart(64, "0");
      const name = `Ranked${String(i).padStart(2, "0")}`;
      await execSql(
        `INSERT INTO player (identity, username, username_lower, color, home_x, home_y, ` +
          `eliminated, verified, planet_count, sun_count, animation, total_energy, ` +
          `collapse_count, particle_effect) VALUES (x'${id}', '${name}', '${name.toLowerCase()}', 200, ` +
          `0, 0, false, false, 0, 0, 0, ${100000 - i}, 0, 0)`,
      );
    }
    const seeded = (await querySql("SELECT identity FROM player")).length;
    expect(seeded, "not enough players to page").toBeGreaterThan(PAGE_SIZE);

    await openLeaderboard(page);
    await expect(panel(page).locator("tbody tr").first()).toBeVisible({ timeout: 15000 });

    // Exactly one page of rows, and a pager that says which page.
    await expect(panel(page).locator("tbody tr")).toHaveCount(PAGE_SIZE);
    const pager = panel(page).getByText(/^1 \/ \d+$/);
    await expect(pager, "no pager above a full page of rows").toBeVisible();

    // Back is disabled on the first page; forward moves and brings the remainder.
    const [back, forward] = [
      panel(page).getByRole("button", { name: "Previous page" }),
      panel(page).getByRole("button", { name: "Next page" }),
    ];
    await expect(back).toBeDisabled();
    const firstRowOnPageOne = await panel(page).locator("tbody tr").first().textContent();

    await forward.click();
    await expect(panel(page).getByText(/^2 \/ \d+$/)).toBeVisible();
    await expect(back).toBeEnabled();
    expect(
      await panel(page).locator("tbody tr").first().textContent(),
      "page two shows the same first row as page one",
    ).not.toBe(firstRowOnPageOne);

    // And back again, to the page it started on.
    await back.click();
    await expect(panel(page).getByText(/^1 \/ \d+$/)).toBeVisible();
    expect(await panel(page).locator("tbody tr").first().textContent()).toBe(firstRowOnPageOne);
  });
});
