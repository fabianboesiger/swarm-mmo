import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, getServiceToken, callAsPlayer, querySql, openPanel } from "./helpers/test-utils";
import { querySqlAsOwner } from "./helpers/db";

const TEST_SPACETIMEDB_PORT = 3001;
const TEST_DB_NAME = "swarm-mmo-test";

import {
  QUEST_CONQUER_PLANET,
  QUEST_EXPAND,
  QUEST_GATHER,
  QUEST_REWARD_CREDITS,
  QUEST_UPGRADE_PLANET,
} from "../src/balance.generated";

/** What one upgrade on a fresh account records: the upgrade and every quest before it. */
const CLOSED_BY_UPGRADE = [QUEST_CONQUER_PLANET, QUEST_EXPAND, QUEST_GATHER, QUEST_UPGRADE_PLANET];

// The SQL endpoint returns rows as positional arrays, so every read goes through the
// column index of the SELECT that produced it.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SQL rows are dynamically shaped
function col(row: any, name: string, index: number) {
  return Array.isArray(row) ? row[index] : row[name];
}

/** A write through the same endpoint; the owner token is what authorizes it. */
async function execSql(sql: string): Promise<boolean> {
  const res = await fetch(
    `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/sql`,
    {
      method: "POST",
      headers: { "Content-Type": "text/plain", Authorization: `Bearer ${getServiceToken()}` },
      body: sql,
    }
  );
  return res.ok;
}

async function identityOf(page: Page): Promise<string> {
  const hex = await page.evaluate(
    () => (window as unknown as { __testIdentity?: string }).__testIdentity || ""
  );
  expect(hex, "page never resolved an identity").toBeTruthy();
  return hex;
}

/** Poll until `check` passes or the budget runs out. */
async function waitFor<T>(fn: () => Promise<T>, check: (v: T) => boolean, timeoutMs = 20000): Promise<T> {
  const start = Date.now();
  let last = await fn();
  while (!check(last) && Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 400));
    last = await fn();
  }
  return last;
}

test.describe("Leaderboard", () => {
  test("leaderboard shows table with player rows", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(2000);

    await openPanel(page, "ranks");
    await page.waitForTimeout(1000);

    // Should display table headers
    await expect(page.locator(".side-panel th").first()).toBeVisible({ timeout: 5000 });

    // At least one player row should be visible
    const rows = page.locator(".side-panel table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 5000 });

    // Table should be rendered (pagination may not exist with few players)
    await expect(page.locator(".side-panel table")).toBeVisible();
  });
});

test.describe("Quest System", () => {
  test("a fresh account sees all five quests, and only the first one's instructions", async ({ page }) => {
    await enterGame(page, { freshPlayer: true });

    // A fresh spawn holds one level-1 planet and no sun, so nothing is complete yet and
    // every quest is listed. Completion comes from the server's `player_quest` table, so
    // this does not depend on which planets happen to be in the viewport.
    // The goal chip opens the list.
    await page.getByTestId("quest-panel").click();
    const sheet = page.getByTestId("quests-sheet");
    await expect(sheet).toBeVisible({ timeout: 10000 });
    for (const title of ["Conquer a Planet", "Expand", "Gather Probes", "Upgrade a Planet", "Conquer a Sun"]) {
      await expect(sheet.getByText(title, { exact: false }).first()).toBeVisible();
    }

    // Only the quest being worked on carries its description.
    await expect(sheet.getByText(/Drag from your planet onto the marked planet/i)).toBeVisible();
    await expect(sheet.getByText(/Take more neutral planets/i)).toHaveCount(0);
    await page.keyboard.press("Escape");

    await expect(page.locator("canvas")).toBeVisible();
  });

  test("the quest panel survives zooming away from the player's own planets", async ({ page }) => {
    // The regression this guards: completion used to be derived from the viewport-scoped
    // planet cache, so panning or zooming out flipped quests back to incomplete and made
    // the panel reappear.
    await enterGame(page, { freshPlayer: true });
    await expect(page.getByTestId("quest-panel")).toContainText("Take the marked planet", { timeout: 10000 });

    const canvas = page.locator("canvas");
    await canvas.hover();
    for (let i = 0; i < 20; i++) {
      await page.mouse.wheel(0, 240);
    }
    await page.waitForTimeout(2000);

    await expect(page.getByTestId("quest-panel")).toContainText("Take the marked planet");
  });

  test("upgrading a planet completes its quest and the ones before it, once each", async ({ page }) => {
    await enterGame(page, { freshPlayer: true });
    const hex = await identityOf(page);

    const rows = await waitFor(
      () => querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${hex}'`),
      (r) => r.length > 0
    );
    const planetId = String(col(rows[0], "planet_id", 0));

    // Level 1 -> 2 costs `upgrade_cost(1)` = 100 probes.
    expect(await execSql(`UPDATE planet SET probe_count = 500 WHERE planet_id = ${planetId}`)).toBe(true);
    expect(await callAsPlayer(page, "upgrade_planet", [Number(planetId)])).toBe("");

    // The upgrade is the fourth quest, and finishing a step closes every step before it:
    // conquer, expand and gather close with it although this player took nothing.
    const quests = await waitFor(
      () => querySqlAsOwner(`SELECT quest_kind FROM player_quest2 WHERE player_id = x'${hex}'`),
      (r) => r.length >= CLOSED_BY_UPGRADE.length
    );
    expect(quests.map((r) => Number(col(r, "quest_kind", 0))).sort()).toEqual([...CLOSED_BY_UPGRADE].sort());

    const credits = async () =>
      querySqlAsOwner(`SELECT credits FROM player_private WHERE identity = x'${hex}'`);
    const expected = QUEST_REWARD_CREDITS * CLOSED_BY_UPGRADE.length;
    const paid = await waitFor(credits, (r) => r.length > 0 && Number(col(r[0], "credits", 0)) >= expected);
    expect(Number(col(paid[0], "credits", 0))).toBe(expected);

    // Upgrading again runs `evaluate_quests` a second time. No quest may pay twice.
    expect(await execSql(`UPDATE planet SET probe_count = 5000 WHERE planet_id = ${planetId}`)).toBe(true);
    expect(await callAsPlayer(page, "upgrade_planet", [Number(planetId)])).toBe("");
    await page.waitForTimeout(1000);
    const after = await credits();
    expect(Number(col(after[0], "credits", 0))).toBe(expected);
    const questRows = await querySqlAsOwner(`SELECT quest_kind FROM player_quest2 WHERE player_id = x'${hex}'`);
    expect(questRows.filter((r) => Number(col(r, "quest_kind", 0)) === QUEST_UPGRADE_PLANET)).toHaveLength(1);

    // And the quest list reflects it without a reload.
    await page.getByTestId("quest-panel").click();
    await expect(page.getByTestId("quests-sheet").getByRole("listitem").filter({ hasText: "Upgrade a Planet" })).toContainText(", done");
  });
});
