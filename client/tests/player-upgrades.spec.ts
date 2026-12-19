import { test, expect } from "./helpers/base-test";
import { enterGame, querySql, openPanel } from "./helpers/test-utils";
import { col, identityOf, querySqlAsOwner } from "./helpers/db";
import { TECH_KEYS, TECH_TYPE } from "../src/techTree";
import { techStepCost } from "../src/constants";
import { BASE_LINES } from "../src/baseModules";


test.describe("Individual energy and tech upgrades", () => {
  // Scoped to a fresh player rather than the whole world: base and tech specs seed energy
  // and levels for their own players, and a world-wide check would read theirs.
  test("player energy defaults to zero", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);

    // Energy lives on the owner-scoped `player_private` companion table, which carries a
    // row-level security rule, so this needs the owner token.
    const rows = await querySqlAsOwner(`SELECT energy FROM player_private WHERE identity = x'${me}'`);
    expect(rows.length).toBe(1);
    expect(Number(col(rows[0], "energy", 0))).toBe(0);
  });

  test("upgrade tables are empty for a new player", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);

    const upgrades = await querySqlAsOwner(`SELECT upgrade_id FROM player_upgrade WHERE player_id = x'${me}'`);
    expect(upgrades.length).toBe(0);

    // `player_tech` is the narrow mirror every client subscribes to. It carries a row only
    // for players with at least one non-zero level, so a fresh player has none.
    const tech = await querySql(`SELECT player_id FROM player_tech WHERE player_id = x'${me}'`);
    expect(tech.length).toBe(0);

    await expect(page.locator("canvas")).toBeVisible();
  });

  test("tech panel draws the whole tree and gates on energy", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(2000);

    // Tech upgrades live in their own top-bar panel, keyed to the acting player.
    await openPanel(page, "tech");
    const panel = page.getByTestId("tech-panel");

    // A fresh player has no energy, so the balance reads zero.
    await expect(panel.getByTestId("tech-energy")).toHaveText("Energy: 0", { timeout: 5000 });

    // One node per tech and per base-line step, all in one tree.
    for (const key of TECH_KEYS) {
      await expect(panel.getByTestId(`tech-node-${key}`)).toHaveCount(1);
    }
    for (const line of BASE_LINES) {
      for (const step of [1, 2, 3]) {
        await expect(panel.getByTestId(`tech-node-step-${line}-${step}`)).toHaveCount(1);
      }
    }

    // Only the root is open on an empty tree; everything under it waits for Construction.
    await expect(panel.getByTestId("tech-node-construction")).toHaveAttribute("data-locked", "false");
    await expect(panel.getByTestId("tech-node-conversion")).toHaveAttribute("data-locked", "true");
    await expect(panel.getByTestId("tech-node-habitat")).toHaveAttribute("data-locked", "true");

    // The root is selected, and with zero energy its first level cannot be bought.
    await expect(panel.getByTestId("tech-detail-name")).toHaveText("Construction");
    const buy = panel.getByTestId("tech-buy");
    await expect(buy).toContainText(String(techStepCost(TECH_TYPE.construction, 0)));
    await expect(buy).toBeDisabled();

    // A locked node says what opens it instead of offering a price.
    await panel.getByTestId("tech-node-salvage").click();
    await expect(panel.getByTestId("tech-detail-lock")).toContainText("Needs Assault 20");
    await expect(panel.getByTestId("tech-buy")).toHaveCount(0);
  });
});
