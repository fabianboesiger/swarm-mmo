/**
 * Refunding one tech: every level of it back to 0, its energy returned, for
 * TECH_REFUND_COST_CREDITS. Refused while a tech that has it as a prerequisite still holds
 * levels, because a prerequisite only gates a first level and refunding the parent would
 * otherwise hand back the energy the gate charged.
 *
 * The blocker rule itself is pinned on both sides (`refund_blocker` in tests.rs,
 * `refundBlocker` in techTree.parity.test.ts). What only shows up end to end is that the
 * reducer enforces it, moves credits and energy by the right amounts, and that the panel's
 * button says the same thing the reducer would.
 *
 * Credits are set over SQL like `grantEnergy` sets energy: the webhook path a real purchase
 * takes is proven in stripe-purchase.spec.ts and is not what this file is about.
 *
 * `z-` prefixed and resetting, because it spends a player's tech permanently.
 */
import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGameVerified, openPanel, resetModuleState, runMigrations } from "./helpers/test-utils";
import { col, execSql, querySqlAsOwner } from "./helpers/db";
import { TECH, setTechLevel, techLevels } from "./helpers/tech";
import { TECH_NEED_LEVELS, TECH_REFUND_COST_CREDITS, techCumulativeCost } from "../src/constants";

const [START] = TECH_NEED_LEVELS;
/** What the player holds after seeding, so every change below is an exact difference. */
const ENERGY = 1_000;

async function wallet(identity: string): Promise<{ energy: number; credits: number }> {
  const rows = await querySqlAsOwner(
    `SELECT energy, credits FROM player_private WHERE identity = x'${identity}'`,
  );
  expect(rows.length, "no player_private row").toBe(1);
  return { energy: Number(col(rows[0], "energy", 0)), credits: Number(col(rows[0], "credits", 1)) };
}

async function setWallet(identity: string, credits: number): Promise<void> {
  await execSql(
    `UPDATE player_private SET energy = ${ENERGY}, credits = ${credits} WHERE identity = x'${identity}'`,
  );
}

/** A verified player holding Construction at the chain gate and `leaf` at `level` on top. */
async function seeded(page: Page, leaf: number, level: number, credits: number): Promise<string> {
  const me = await enterGameVerified(page);
  await setTechLevel(page, me, TECH.construction, START);
  await setTechLevel(page, me, leaf, level);
  await setWallet(me, credits);
  return me;
}

test.describe.serial("Refunding one tech", () => {
  test.beforeAll(async () => {
    await resetModuleState();
    // A fresh database prices tech on the linear curve until the repricing migrations run;
    // production, and `techCumulativeCost`, are on the depth curve. The refund is right
    // either way (it returns what the live curve charged), but the figures here are the
    // client's, so the server has to be on the same curve.
    expect(await runMigrations(), "migration_update").toBe(true);
  });

  test("refunds a leaf's energy for the price, and refuses a parent under it", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    const me = await seeded(page, TECH.velocity, 5, 3 * TECH_REFUND_COST_CREDITS);

    // Construction opens Velocity, and Velocity holds levels: the root is blocked by it.
    const refused = await callAsPlayer(page, "refund_player_tech", [TECH.construction]);
    expect(refused, "a parent was refunded under a levelled child").toContain("Refund Velocity first");
    expect((await techLevels(me)).construction).toBe(START);
    expect(await wallet(me), "a refused refund moved credits or energy").toEqual({
      energy: ENERGY,
      credits: 3 * TECH_REFUND_COST_CREDITS,
    });

    // Velocity has nothing levelled under it.
    expect(await callAsPlayer(page, "refund_player_tech", [TECH.velocity]), "leaf refund").toBe("");
    expect((await techLevels(me)).velocity).toBe(0);
    expect(await wallet(me)).toEqual({
      energy: ENERGY + techCumulativeCost(TECH.velocity, 5),
      credits: 2 * TECH_REFUND_COST_CREDITS,
    });

    // With Velocity gone, Construction is a leaf too.
    expect(await callAsPlayer(page, "refund_player_tech", [TECH.construction])).toBe("");
    expect((await techLevels(me)).construction).toBe(0);

    // Nothing left to refund, and the price is checked.
    expect(await callAsPlayer(page, "refund_player_tech", [TECH.construction])).toContain("No levels to refund");
    await setTechLevel(page, me, TECH.construction, 1);
    await setWallet(me, TECH_REFUND_COST_CREDITS - 1);
    expect(await callAsPlayer(page, "refund_player_tech", [TECH.construction])).toContain("Not enough credits");
    expect((await techLevels(me)).construction).toBe(1);
  });

  test("the panel's Refund button follows the same rules and refunds on confirm", async ({ browser }) => {
    const page = await (await browser.newContext()).newPage();
    const me = await seeded(page, TECH.assault, 3, TECH_REFUND_COST_CREDITS + 50);

    await openPanel(page, "tech");
    const panel = page.getByTestId("tech-panel");

    // Construction is selected when the panel opens, and Assault holds it.
    await expect(panel.getByTestId("tech-detail-name")).toHaveText("Construction");
    await expect(panel.getByTestId("tech-refund")).toBeDisabled();
    await expect(panel.getByTestId("tech-refund-note")).toHaveText("Refund Assault first.");

    await panel.getByTestId("tech-node-assault").press("Enter");
    await expect(panel.getByTestId("tech-detail-name")).toHaveText("Assault");
    const refund = techCumulativeCost(TECH.assault, 3);
    await expect(panel.getByTestId("tech-refund-note")).toHaveText(`Refunds ${refund.toLocaleString("en")} energy`);
    await panel.getByTestId("tech-refund").click();
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect.poll(async () => (await techLevels(me)).assault, { timeout: 15_000 }).toBe(0);
    expect(await wallet(me)).toEqual({ energy: ENERGY + refund, credits: 50 });
    // A tech at level 0 has nothing to refund, so the button goes.
    await expect(panel.getByTestId("tech-refund")).toHaveCount(0);
    // And Construction is now a leaf, but 50 credits do not pay for it.
    await panel.getByTestId("tech-node-construction").press("Enter");
    await expect(panel.getByTestId("tech-refund")).toBeDisabled();
    await expect(panel.getByTestId("tech-refund-note")).toHaveText(
      `Needs ${TECH_REFUND_COST_CREDITS} credits. You have 50.`,
    );
  });
});
