import { test, expect, type Page } from "./helpers/base-test";
import { callAsOwner, callAsPlayer, enterGame, focusPlayer, querySql } from "./helpers/test-utils";
import { col, execSql, identityOf } from "./helpers/db";
import { TECH, openSteps, setTechLevel } from "./helpers/tech";
import { GRID_UNIT } from "../src/constants";
import { EMPTY_FIT, packFit } from "../src/baseModules";
import { fieldEffectBit } from "../src/techTree";

/**
 * The Build panel under the tech tree: a line step shows the tech that opens it and builds
 * once it is open, field effects build from the same panel, and a supplied base can relay
 * to another base of yours through the send dial. The rules are pinned by pure tests on
 * both sides (targeting.ts, base_modules.rs); these drive the wiring on a live world.
 */

const LINE = { energy: 0, radius: 1, launch: 2, defence: 3 } as const;

async function home(page: Page) {
  const me = await identityOf(page);
  const rows = await querySql(`SELECT position_x, position_y FROM planet WHERE owner_key = 0x${me}`);
  expect(rows.length, "player owns no planet").toBeGreaterThan(0);
  return { x: Number(col(rows[0], "position_x", 0)), y: Number(col(rows[0], "position_y", 1)) };
}

/** Free cells on the home row within reach of a click from the centred view. */
async function clickableCells(page: Page, hx: number, hy: number, count: number): Promise<number[]> {
  const box = (await page.locator("canvas").boundingBox())!;
  const max = Math.max(1, Math.floor((box.width / 2 - 40) / GRID_UNIT));
  const out: number[] = [];
  for (let x = hx + 1; x <= hx + max && out.length < count; x++) {
    const taken =
      (await querySql(`SELECT planet_id FROM planet WHERE position_x = ${x} AND position_y = ${hy}`)).length +
      (await querySql(`SELECT sun_id FROM sun2 WHERE position_x = ${x} AND position_y = ${hy}`)).length +
      (await querySql(`SELECT base_id FROM base WHERE position_x = ${x} AND position_y = ${hy}`)).length +
      (await querySql(`SELECT meteorite_id FROM meteorite2 WHERE position_x = ${x} AND position_y = ${hy}`)).length;
    if (taken === 0) out.push(x);
  }
  if (out.length < count) throw new Error("not enough free cells within click range of home");
  return out;
}

/** A supplied base of `page`'s player at (x, y), at `level`. */
async function suppliedBase(page: Page, x: number, y: number, level: number, garrison: number): Promise<number> {
  const me = await identityOf(page);
  expect(await callAsPlayer(page, "raise_base", [x, y]), "raise_base").toBe("");
  const rows = await querySql(`SELECT base_id FROM base WHERE position_x = ${x} AND position_y = ${y}`);
  const id = Number(col(rows[0], "base_id", 0));
  expect(await callAsOwner("grant_base", [id, me, garrison]), "grant_base").toBe("");
  await execSql(`UPDATE base SET level = ${level} WHERE base_id = ${id}`);
  return id;
}

async function baseColumns(id: number): Promise<{ modules: number; extra: number }> {
  const rows = await querySql(`SELECT modules, extra_modules FROM base WHERE base_id = ${id}`);
  return { modules: Number(col(rows[0], "modules", 0)), extra: Number(col(rows[0], "extra_modules", 1)) };
}

/** Open a base's Build panel through its ring, with the view still centred on home
 *  (`centreOnHome`, before any supplied base moves what the focus centres on). */
async function openBuildPanelAt(page: Page, h: { x: number; y: number }, cellX: number) {
  const box = (await page.locator("canvas").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2 + (cellX - h.x) * GRID_UNIT, box.y + box.height / 2);
  await page.getByTestId("radial-build").click({ timeout: 10000 });
  await expect(page.getByTestId("build-panel")).toBeVisible();
}

/** Centre the view on home. Called before a supplied base exists: the focus centres on
 *  everything the player holds, and the screen positions below are measured from home. */
async function centreOnHome(page: Page) {
  await focusPlayer(page);
  await page.waitForTimeout(500);
}

async function confirm(page: Page, label: string) {
  await page.getByTestId("confirm-dialog").getByRole("button", { name: label, exact: true }).click();
}

test.describe("The Build panel under the tech tree", () => {
  test("a gated line step names its tech, then builds once the tech is bought", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const h = await home(page);
    // Bastion open (Defense 10), Citadel not yet (Toughness 20).
    await openSteps(page, me, { defence: 1 });
    await centreOnHome(page);
    const [cellX] = await clickableCells(page, h.x, h.y, 1);
    const id = await suppliedBase(page, cellX, h.y, 5, 5000);
    expect(await callAsPlayer(page, "build_base_module", [id, LINE.defence]), "Bastion").toBe("");

    await openBuildPanelAt(page, h, cellX);
    await expect(page.getByTestId("build-action-defence")).toBeDisabled();
    await expect(page.getByTestId("build-reason-defence")).toHaveText("Needs Toughness 20");

    // Buying the gate opens the step while the panel is open.
    await setTechLevel(page, me, TECH.toughness, 20);
    await expect(page.getByTestId("build-action-defence")).toBeEnabled({ timeout: 10000 });
    await page.getByTestId("build-action-defence").click();
    await confirm(page, "Build");
    await expect.poll(async () => (await baseColumns(id)).modules, { timeout: 10000 })
      .toBe(packFit({ ...EMPTY_FIT, defence: 2 }));
  });

  test("a field effect builds from the panel once unlocked and with a Radius step", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const h = await home(page);
    await openSteps(page, me, { radius: 1 });
    await setTechLevel(page, me, TECH.habitat, 1);
    await centreOnHome(page);
    const [cellX] = await clickableCells(page, h.x, h.y, 1);
    const id = await suppliedBase(page, cellX, h.y, 5, 5000);

    await openBuildPanelAt(page, h, cellX);
    const fx = page.getByTestId("build-field-effects");
    await expect(fx.getByTestId(/^build-fx-[a-z]+$/)).toHaveCount(8);
    // No Radius step yet: the effect would reach nothing.
    await expect(page.getByTestId("build-fx-reason-habitat")).toHaveText("Needs a Radius step");
    // Never bought: sent to the tech tree.
    await expect(page.getByTestId("build-fx-reason-siphon")).toHaveText("Unlock in the tech tree");
    await expect(page.getByTestId("build-fx-action-siphon")).toBeDisabled();

    await page.getByTestId("build-action-radius").click();
    await confirm(page, "Build");
    const habitat = page.getByTestId("build-fx-action-habitat");
    await expect(habitat).toBeEnabled({ timeout: 10000 });
    await habitat.click();
    await confirm(page, "Build");
    await expect.poll(async () => (await baseColumns(id)).extra, { timeout: 10000 })
      .toBe(fieldEffectBit("habitat"));
    await expect(page.getByTestId("build-fx-habitat")).toHaveAttribute("data-built", "true");
    // Radius 1 + Habitat 2 of 5 slots.
    await expect(page.getByTestId("build-slots").locator("[data-cell=used]")).toHaveCount(3);
  });
});

test.describe("Base relays", () => {
  test("a supplied base without a Shipyard relays to another base, and the relay clears", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const h = await home(page);
    await focusPlayer(page);
    await page.waitForTimeout(500);
    const [sourceX, targetX] = await clickableCells(page, h.x, h.y, 2);
    const source = await suppliedBase(page, sourceX, h.y, 3, 5000);
    const target = await suppliedBase(page, targetX, h.y, 1, 100);
    await page.waitForTimeout(500);
    const relays = async () =>
      (await querySql(`SELECT source_base_id, target_base_id, threshold FROM base_relay_automation WHERE source_base_id = ${source}`))
        .map((r) => ({ target: Number(col(r, "target_base_id", 1)), threshold: Number(col(r, "threshold", 2)) }));

    const box = (await page.locator("canvas").boundingBox())!;
    const screenX = (x: number) => box.x + box.width / 2 + (x - h.x) * GRID_UNIT;
    const screenY = box.y + box.height / 2;
    const dragToTarget = async () => {
      await page.mouse.move(screenX(sourceX), screenY);
      await page.mouse.down();
      await page.mouse.move(screenX(targetX), screenY, { steps: 12 });
      await page.mouse.up();
    };

    // A relay has no send by hand: the dial opens on the threshold, and Set is what commits.
    await dragToTarget();
    const set = page.getByTestId("dial-send");
    await expect(set).toHaveText("Set", { timeout: 10000 });
    await set.click();
    await expect.poll(relays, { timeout: 10000 }).toEqual([expect.objectContaining({ target })]);

    // The same gesture on a relaying base clears it.
    await dragToTarget();
    await expect(page.getByTestId("dial-repeat")).toHaveAttribute("aria-pressed", "true", { timeout: 10000 });
    await page.getByTestId("dial-repeat").click();
    await confirm(page, "NoAuto");
    await expect.poll(relays, { timeout: 10000 }).toEqual([]);
  });
});
