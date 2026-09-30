import { test, expect } from "./helpers/base-test";
import { enterGame, querySql } from "./helpers/test-utils";
import { querySqlAsOwner } from "./helpers/db";


test.describe("Individual energy and tech upgrades", () => {
  test("player energy defaults to zero", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(2000);

    // Energy lives on the owner-scoped `player_private` companion table, which carries a
    // row-level security rule; an unauthenticated read of it sees no rows regardless of
    // the WHERE clause, so this needs the owner token.
    const players = await querySqlAsOwner(
      "SELECT player_private.energy FROM player_private JOIN player ON player_private.identity = player.identity WHERE player.eliminated = false"
    );
    expect(players.length).toBeGreaterThan(0);
    for (const row of players) {
      const energy = Array.isArray(row) ? row[0] : row.energy;
      expect(Number(energy)).toBe(0);
    }
  });

  test("upgrade tables exist and are empty for a new player", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(2000);

    // Query should not error; a fresh player has no upgrades yet.
    const upgrades = await querySqlAsOwner("SELECT upgrade_id FROM player_upgrade");
    expect(upgrades.length).toBe(0);

    // `player_tech` is the narrow mirror every client subscribes to. It carries a row
    // only for players with at least one non-zero level, so a world of fresh players has
    // none — an all-zero row here would be the wire cost the table exists to avoid.
    const tech = await querySql("SELECT player_id FROM player_tech");
    expect(tech.length).toBe(0);

    await expect(page.locator("canvas")).toBeVisible();
  });

  test("tech upgrades panel lists every upgrade and gates on energy", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(2000);

    // Tech upgrades live in their own top-bar panel, keyed to the acting player.
    await page.locator("[title='Tech upgrades']").click();
    const panel = page.locator(".side-panel", { hasText: "Tech upgrades" });

    // A fresh player has no energy, so the balance reads zero.
    await expect(panel.getByText("Energy: 0")).toBeVisible({ timeout: 5000 });

    // Every upgrade type is listed at level 0 (mirrors the server's upgrade_type ids).
    // Anchored on the "<Name> Lv <n>" row heading so the match can't drift into the
    // effect description below it.
    for (const name of [
      "Velocity",
      "Construction",
      "Defense",
      "Toughness",
      "Conversion",
      "Assault",
      "Salvage",
      "Navigation",
      "Terraforming",
    ]) {
      await expect(panel.getByText(new RegExp(`^${name} Lv 0$`))).toBeVisible();
    }

    // With zero energy, the level-1 upgrade button (cost 100) is disabled.
    await expect(panel.getByRole("button", { name: "100" }).first()).toBeDisabled();
  });
});
