/**
 * The tech tree: one root, Construction, and every other tech opened by its parent's level.
 *
 * The shape is pinned on both sides — `every_tech_reaches_a_root` and its neighbours in
 * server/spacetimedb/src/tests.rs, and techTree.parity.test.ts against the generated
 * fixture. What only shows up end to end is that the reducer enforces the tree at all, that
 * it enforces it as an UNLOCK rather than a standing requirement, and that the panel follows
 * a purchase: buying along a chain opens the next node.
 *
 * `z-` prefixed and resetting, because it spends a player's tech permanently.
 */
import { test, expect } from "./helpers/base-test";
import { callAsPlayer, enterGame, openPanel, resetModuleState } from "./helpers/test-utils";
import { execSql, identityOf } from "./helpers/db";
import { TECH, grantEnergy, setTechLevel, techLevels } from "./helpers/tech";
import { TECH_NEED_LEVELS } from "../src/constants";

const [START, STEP] = TECH_NEED_LEVELS;

test.describe.serial("The tech tree", () => {
  test.beforeAll(async () => {
    await resetModuleState();
  });

  test("refuses a gated upgrade and names what would open it", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    await grantEnergy(page, me);

    // Every chain starts under Construction now, so even Assault is gated on an empty tree.
    const refused = await callAsPlayer(page, "upgrade_player_tech", [TECH.assault]);
    expect(refused, "a chain start was sold to a player with an empty tree").toContain("Requires Construction");
    expect(refused).toContain(String(START));
    expect((await techLevels(me)).assault, "the refused upgrade was bought anyway").toBe(0);

    // The root has no gate.
    expect(await callAsPlayer(page, "upgrade_player_tech", [TECH.construction]), "the root was gated").toBe("");
  });

  test("opens the gated upgrade once its parent is deep enough", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);

    await setTechLevel(page, me, TECH.assault, STEP);
    await grantEnergy(page, me);
    expect(
      await callAsPlayer(page, "upgrade_player_tech", [TECH.salvage]),
      "the gate did not open at the level it names"
    ).toBe("");
    expect((await techLevels(me)).salvage).toBe(1);

    // One under the gate is still short, on a second chain so the first is undisturbed.
    await setTechLevel(page, me, TECH.defense, STEP - 1);
    await grantEnergy(page, me);
    expect(
      await callAsPlayer(page, "upgrade_player_tech", [TECH.toughness]),
      "the gate opened one level early"
    ).toContain("Requires Defense");
  });

  test("never blocks an upgrade the account already holds levels in", async ({ browser }) => {
    // A prerequisite is an unlock condition, so a tech the account already holds levels in
    // keeps going up even with its parent back at zero.
    const page = await (await browser.newContext()).newPage();
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);

    await setTechLevel(page, me, TECH.navigation, 1);
    await execSql(
      `UPDATE player_upgrade SET level = 0 WHERE player_id = x'${me}' AND upgrade_type = ${TECH.velocity}`
    );
    await grantEnergy(page, me);

    const before = (await techLevels(me)).navigation;
    expect(before, "the stand-in account holds no level to grandfather").toBeGreaterThan(0);
    expect(
      await callAsPlayer(page, "upgrade_player_tech", [TECH.navigation]),
      "an account was frozen out of a tech it had already bought"
    ).toBe("");
    expect((await techLevels(me)).navigation).toBe(before + 1);
  });

  test("buying along a chain in the panel opens the next node", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    // One level short of opening the chain starts, with energy for anything.
    await setTechLevel(page, me, TECH.construction, START - 1);
    await grantEnergy(page, me);

    await openPanel(page, "tech");
    const panel = page.getByTestId("tech-panel");
    const conversion = panel.getByTestId("tech-node-conversion");
    await expect(conversion).toHaveAttribute("data-locked", "true");
    await expect(panel.getByTestId("tech-node-step-energy-1")).toHaveAttribute("data-locked", "true");

    // Construction is selected when the panel opens: one more level opens the chains.
    await expect(panel.getByTestId("tech-detail-name")).toHaveText("Construction");
    await panel.getByTestId("tech-buy").click();
    await expect(conversion).toHaveAttribute("data-locked", "false", { timeout: 10_000 });
    expect((await techLevels(me)).construction).toBe(START);

    // The newly open node offers its first level as an unlock, and buying it holds a level.
    // Picked with the keyboard: the node may sit outside the tree's view, and focusing it
    // pans the view to it.
    await conversion.press("Enter");
    await expect(panel.getByTestId("tech-detail-name")).toHaveText("Conversion");
    await panel.getByTestId("tech-buy-bulk").click();
    await expect.poll(async () => (await techLevels(me)).conversion, { timeout: 15_000 }).toBe(5);
    // Nodes show the level against the cap, so "is 100 the max?" answers itself.
    await expect(conversion).toContainText("5/100");
    await expect(panel.getByTestId("tech-node-construction")).toContainText(`${START}/100`);

    // The Refinery step hangs off Conversion 10: still locked at 5, with the energy it is away.
    await panel.getByTestId("tech-node-step-energy-1").press("Enter");
    await expect(panel.getByTestId("tech-detail-name")).toHaveText("Refinery");
    await expect(panel.getByTestId("tech-detail-lock")).toContainText("energy away");
  });

  test("opens fullscreen and remembers when it is turned off", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    await enterGame(page, { freshIdentity: true });

    await openPanel(page, "tech");
    const panel = page.getByTestId("tech-panel");
    const toggle = panel.getByTestId("tech-fullscreen");
    await expect(panel).toHaveAttribute("data-fullscreen", "true");
    // Fullscreen fills the space beside the HUD instead of a column on the right.
    const full = await panel.boundingBox();
    expect(full!.x).toBeLessThan(40);

    await toggle.click();
    await expect(panel).toHaveAttribute("data-fullscreen", "false");
    const docked = await panel.boundingBox();
    expect(docked!.x).toBeGreaterThan(full!.x + 100);

    // The choice is kept for the next time the panel opens.
    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 25000 });
    await openPanel(page, "tech");
    await expect(page.getByTestId("tech-panel")).toHaveAttribute("data-fullscreen", "false");
  });
});
