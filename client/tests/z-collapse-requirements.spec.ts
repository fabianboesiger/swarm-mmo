import { test, expect } from "./helpers/base-test";
import {
  callAsOwner,
  enterGame,
  enterGameVerified,
  focusPlayer,
  getIdentityFromPage,
  querySql,
  resetModuleState,
} from "./helpers/test-utils";
import { col } from "./helpers/db";

/**
 * A black hole someone else owns shows its collapse requirements to whoever clicks it, on a
 * greyed Collapse button, so the megaprobe gate is visible before a player takes it.
 *
 * `z-` prefixed and resetting, because it hands a black hole to test players, which
 * collapse-prestige.spec.ts asserts never happens in a fresh world.
 */

test.beforeAll(async () => { await resetModuleState(); });

test("clicking a black hole you do not own shows its collapse requirements", async ({ page, browser }) => {
  const me = await enterGameVerified(page);
  const rows = await querySql(`SELECT galaxy_id FROM planet WHERE owner_key = x'${me}'`);
  expect(rows.length, "the player owns no planet").toBeGreaterThan(0);
  const galaxyId = Number(col(rows[0], "galaxy_id", 0));

  // Quick focus centres on the strongest body you own, and a garrisoned black hole outweighs
  // a starting planet, so owning it for a moment is how the camera gets there.
  expect(await callAsOwner("grant_black_hole", [galaxyId, me, 5])).toBe("");
  await expect.poll(async () => {
    const bh = await querySql(`SELECT probe_count FROM black_hole WHERE galaxy_id = ${galaxyId}`);
    return Number(col(bh[0], "probe_count", 0));
  }).toBe(5);
  await focusPlayer(page);

  // Then hand it to another player and click it.
  const ctx = await browser.newContext();
  try {
    const other = await ctx.newPage();
    await enterGame(other, { freshIdentity: true });
    const otherId = await getIdentityFromPage(other);
    expect(await callAsOwner("grant_black_hole", [galaxyId, otherId, 5])).toBe("");

    const box = (await page.locator("canvas").first().boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

    const collapse = page.getByTestId("radial-collapse");
    await expect(collapse).toBeVisible({ timeout: 5000 });
    await expect(collapse).toBeDisabled();
    const detail = page.getByTestId("radial-detail");
    await expect(detail.getByText("only the owner can collapse")).toBeVisible();
    await expect(detail.getByText("5 / 1,000 megaprobes")).toBeVisible();
    // Owner-only actions stay off a ring that is not yours.
    await expect(page.getByTestId("radial-give")).toHaveCount(0);
    await expect(page.getByText("Rename", { exact: true })).toHaveCount(0);
  } finally {
    await ctx.close();
  }
});
