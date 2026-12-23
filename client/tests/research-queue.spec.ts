/**
 * The research queue: a Command Center perk on the Tech panel. Levels are lined up front
 * first and bought by the sun production tick once the energy for the front one is there.
 *
 * The tick runs once a minute, so the tests that wait on it allow a little over that.
 */
import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGame, openPanel } from "./helpers/test-utils";
import { execSql, identityOf, querySqlAsOwner } from "./helpers/db";
import { TECH, grantEnergy, techLevels } from "./helpers/tech";

/** One production tick and some slack. */
const TICK_WAIT = 80_000;

async function enterRented(page: Page): Promise<string> {
  await enterGame(page, { freshIdentity: true });
  const id = await identityOf(page);
  await execSql(`UPDATE player SET verified = true WHERE identity = x'${id}'`);
  await execSql(`UPDATE player_private SET credits = 1000, energy = 0 WHERE identity = x'${id}'`);
  expect(await callAsPlayer(page, "buy_command_center", [1])).toBe("");
  return id;
}

async function queueOf(id: string): Promise<unknown[]> {
  return querySqlAsOwner(`SELECT items FROM research_queue WHERE player_id = x'${id}'`);
}

test.describe("Research queue", () => {
  test("is offered only with the Command Center", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    await openPanel(page, "tech");
    const panel = page.getByTestId("tech-panel");
    await expect(panel.getByTestId("tech-queue-add")).toBeDisabled();
    await expect(panel.getByTestId("tech-queue-note")).toHaveText("Needs the Command Center");
    expect(await callAsPlayer(page, "set_research_queue", [[TECH.construction]])).not.toBe("");
  });

  test("refuses a level whose prerequisite is not queued ahead of it", async ({ page }) => {
    await enterRented(page);
    expect(await callAsPlayer(page, "set_research_queue", [[TECH.conversion]])).toContain("Requires Construction");
  });

  test("buys the queued levels in order once the energy comes in", async ({ page }) => {
    test.setTimeout(TICK_WAIT + 60_000);
    const id = await enterRented(page);
    await openPanel(page, "tech");
    const panel = page.getByTestId("tech-panel");

    // Construction is selected when the panel opens. Two levels, with no energy to buy either.
    const add = panel.getByTestId("tech-queue-add");
    await add.click();
    await expect(panel.getByTestId("research-queue-entry")).toHaveCount(1);
    await add.click();
    await expect(panel.getByTestId("research-queue-entry")).toHaveText(["Construction 1", "Construction 2"]);
    expect((await techLevels(id)).construction).toBe(0);

    await grantEnergy(page, id);
    await expect(panel.getByTestId("research-queue")).toHaveCount(0, { timeout: TICK_WAIT });
    expect((await techLevels(id)).construction).toBe(2);
    expect(await queueOf(id)).toHaveLength(0);

    const logs = await querySqlAsOwner(
      `SELECT detail FROM game_log2 WHERE player_id = x'${id}' AND log_type = 'command'`
    );
    expect(logs.filter((r) => JSON.stringify(r).includes("log.researchQueue"))).toHaveLength(2);
  });

  test("buys a queued level at once when it is already affordable", async ({ page }) => {
    const id = await enterRented(page);
    await grantEnergy(page, id);
    expect(await callAsPlayer(page, "set_research_queue", [[TECH.construction, TECH.construction]])).toBe("");
    await expect.poll(async () => (await techLevels(id)).construction).toBe(2);
    expect(await queueOf(id)).toHaveLength(0);
  });

  test("pauses while the rental is lapsed and keeps its entries", async ({ page }) => {
    test.setTimeout(TICK_WAIT + 60_000);
    const id = await enterRented(page);
    expect(await callAsPlayer(page, "set_research_queue", [[TECH.construction]])).toBe("");
    await execSql(`DELETE FROM feature_subscription WHERE player_id = x'${id}'`);
    await grantEnergy(page, id);

    await openPanel(page, "tech");
    const panel = page.getByTestId("tech-panel");
    await expect(panel.getByTestId("research-queue-status")).toHaveText("Paused until the Command Center is rented again");

    // A whole tick later nothing has been bought.
    await page.waitForTimeout(TICK_WAIT);
    expect((await techLevels(id)).construction).toBe(0);
    expect(await queueOf(id)).toHaveLength(1);

    // Clearing needs no rental.
    await panel.getByTestId("research-queue-clear").click();
    await expect(panel.getByTestId("research-queue")).toHaveCount(0);
    expect(await queueOf(id)).toHaveLength(0);
  });
});
