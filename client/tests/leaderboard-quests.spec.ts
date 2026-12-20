import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, getServiceToken, callAsPlayer, querySql, openPanel } from "./helpers/test-utils";
import { querySqlAsOwner } from "./helpers/db";

const TEST_SPACETIMEDB_PORT = 3001;
const TEST_DB_NAME = "swarm-mmo-test";

import {
  QUEST_CONQUER_PLANET,
  QUEST_CONQUER_RIM,
  QUEST_CONQUER_SUN,
  QUEST_EXPAND,
  QUEST_GATHER,
  QUEST_MULTI_SEND,
  QUEST_RESEARCH,
  QUEST_REWARD_CREDITS,
  QUEST_TAKE_RIM,
  QUEST_UPGRADE_PLANET,
} from "../src/balance.generated";

/** Every quest before the upgrade, the last one. */
const BEFORE_UPGRADE = [
  QUEST_CONQUER_PLANET, QUEST_TAKE_RIM, QUEST_GATHER, QUEST_MULTI_SEND, QUEST_EXPAND,
  QUEST_CONQUER_SUN, QUEST_RESEARCH, QUEST_CONQUER_RIM,
];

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
  test("a fresh account sees all nine quests, and only the first one's instructions", async ({ page }) => {
    await enterGame(page, { freshPlayer: true });

    // A fresh spawn holds one level-1 planet and no sun, so nothing is complete yet and
    // every quest is listed. Completion comes from the server's `player_quest` table, so
    // this does not depend on which planets happen to be in the viewport.
    // The goal chip opens the list.
    await page.getByTestId("quest-panel").click();
    const sheet = page.getByTestId("quests-sheet");
    await expect(sheet).toBeVisible({ timeout: 10000 });
    for (const title of [
      "Conquer a Planet", "Take the Rim", "Supply the Front", "Send from Many", "Expand",
      "Conquer a Sun", "Research", "Conquer the Rim", "Upgrade a Planet",
    ]) {
      await expect(sheet.getByText(title, { exact: false }).first()).toBeVisible();
    }

    // Only the quest being worked on carries its description.
    await expect(sheet.getByText(/Drag from your planet onto the marked planet/i)).toBeVisible();
    await expect(sheet.getByText(/Take neutral planets until/i)).toHaveCount(0);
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

  test("an upgrade completes its quest only on its turn, and only once", async ({ page }) => {
    await enterGame(page, { freshPlayer: true });
    const hex = await identityOf(page);

    const rows = await waitFor(
      () => querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${hex}'`),
      (r) => r.length > 0
    );
    const planetId = String(col(rows[0], "planet_id", 0));
    const quests = async () =>
      (await querySqlAsOwner(`SELECT quest_kind FROM player_quest2 WHERE player_id = x'${hex}'`))
        .map((r) => Number(col(r, "quest_kind", 0)));
    const credits = async () =>
      Number(col((await querySqlAsOwner(`SELECT credits FROM player_private WHERE identity = x'${hex}'`))[0], "credits", 0));

    // Level 1 -> 2 costs `upgrade_cost(1)` = 100 probes. The upgrade is the last quest, so on
    // a fresh account it closes nothing, and nothing before it either.
    expect(await execSql(`UPDATE planet SET probe_count = 500 WHERE planet_id = ${planetId}`)).toBe(true);
    expect(await callAsPlayer(page, "upgrade_planet", [Number(planetId)])).toBe("");
    await page.waitForTimeout(1500);
    expect(await quests()).toEqual([]);
    expect(await credits()).toBe(0);

    // Every quest before it done (recorded directly, so they pay nothing): the next upgrade
    // closes it and pays its own reward.
    for (const kind of BEFORE_UPGRADE) {
      expect(await execSql(`INSERT INTO player_quest2 (quest_row_id, player_id, quest_kind) VALUES (0, x'${hex}', ${kind})`)).toBe(true);
    }
    expect(await execSql(`UPDATE planet SET probe_count = 5000 WHERE planet_id = ${planetId}`)).toBe(true);
    expect(await callAsPlayer(page, "upgrade_planet", [Number(planetId)])).toBe("");
    const reward = QUEST_REWARD_CREDITS[QUEST_UPGRADE_PLANET];
    await waitFor(credits, (c) => c >= reward);
    expect(await credits()).toBe(reward);

    // Upgrading again runs the quest check a second time. No quest may pay twice.
    expect(await callAsPlayer(page, "upgrade_planet", [Number(planetId)])).toBe("");
    await page.waitForTimeout(1000);
    expect(await credits()).toBe(reward);
    expect((await quests()).filter((k) => k === QUEST_UPGRADE_PLANET)).toHaveLength(1);
  });
});
