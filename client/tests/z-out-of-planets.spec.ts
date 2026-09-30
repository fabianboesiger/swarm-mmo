import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, querySql, resetModuleState } from "./helpers/test-utils";
import { col, execSql, identityOf } from "./helpers/db";

/**
 * The out-of-planets popup: appears once the player holds nothing, is dismissible without
 * staying gone, and its Restart button drives the same confirmation the Account panel
 * uses.
 *
 * There is no way to reach the trigger condition by actually releasing the player's
 * holdings here: giving bodies away is disabled, and eliminating the player (the only
 * other route to zero planets) would make the popup's own precondition — a live,
 * non-eliminated player — false along with it.
 * So this seeds the
 * condition directly through the counter the popup actually reads, `player_score.planet_count`
 * (see `useOutOfBodies.ts` for why that counter, not a live scan of the `planet` table, is
 * what the popup trusts), the same way `z-lifecycle.spec.ts` seeds garrisons no quest could
 * grant in a reasonable number of reducer calls.
 *
 * `z-` prefixed and resetting: it drives a real `restart_player`, which no later spec could
 * work around.
 */
test.describe.serial("Out of planets popup", () => {
  let page: Page;
  let id: string;

  test.beforeAll(async ({ browser }) => {
    await resetModuleState();
    page = await (await browser.newContext()).newPage();
    await enterGame(page, { freshIdentity: true });
    id = await identityOf(page);
  });

  test.afterAll(async () => {
    await page?.context().close();
  });

  test("appears once the player holds nothing, and stays hidden while dismissed", async () => {
    const dialog = page.getByTestId("out-of-planets");
    await expect(dialog).toHaveCount(0);

    await execSql(`UPDATE player_score SET planet_count = 0, sun_count = 0 WHERE identity = x'${id}'`);
    await expect(dialog).toBeVisible();

    // GameCanvas would otherwise also treat this Escape as "back out one layer" (clear the
    // selection, close a menu); the popup owns the key itself while open, in capture phase,
    // for the same reason ConfirmDialog does.
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    // Dismissal is a render-time latch, not a persisted preference: it stays hidden only
    // until the condition changes, which it has not here.
    await page.waitForTimeout(500);
    await expect(dialog).toHaveCount(0);

    // A reload re-arms it.
    await page.reload();
    await expect(page.getByTestId("out-of-planets")).toBeVisible();
  });

  test("Restart clears it, through the same checkbox-gated confirmation as the Account panel", async () => {
    await page.getByRole("button", { name: "Restart" }).click();

    const confirm = page.getByRole("button", { name: "Confirm restart" });
    await expect(confirm).toBeDisabled();
    await page.getByLabel("I understand this cannot be undone.").check();
    await expect(confirm).toBeEnabled();
    await confirm.click();

    await expect.poll(async () => {
      const rows = await querySql(`SELECT planet_count FROM player_score WHERE identity = x'${id}'`);
      return rows.length ? Number(col(rows[0], "planet_count", 0)) : -1;
    }, { timeout: 20000 }).toBe(1);

    await expect(page.getByTestId("out-of-planets")).toHaveCount(0);
  });
});
