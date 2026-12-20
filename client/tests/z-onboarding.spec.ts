// The first minutes of a new player: a quiet first screen, a map marker on each quest's
// target, and the advanced panels appearing only once the tutorial is done.
//
// z-prefixed like the other specs that grant a sun: the sun this leaves behind earns its
// owner energy, which the world-wide "energy defaults to zero" check would otherwise see.
//
// Everything is driven through the same reducers a player's clicks reach (launch_swarm,
// launch_swarm_bulk, upgrade_player_tech, upgrade_planet), plus the owner's grant_planets and
// grant_sun for the 50- and 200-planet empires and the sun, so each quest closes the way it
// does in play, through the server's own evaluation.
import { test, expect, type Page } from "./helpers/base-test";
import {
  enterGame,
  callAsOwner,
  callAsPlayer,
  querySql,
  openPanel,
} from "./helpers/test-utils";
import { col, execSql, identityOf, querySqlAsOwner, UNOWNED_KEY, hex } from "./helpers/db";
import { grantSunIn, launchAndRead, planetState, waitForArrival, type SwarmRow } from "./helpers/tech";
import { sumRewards } from "../src/quests";
import {
  BULK_KIND_PLANET_PLANET,
  QUEST_CONQUER_PLANET,
  QUEST_CONQUER_RIM,
  QUEST_CONQUER_RIM_PLANET_COUNT,
  QUEST_CONQUER_SUN,
  QUEST_EXPAND,
  QUEST_EXPAND_PLANET_COUNT,
  QUEST_GATHER,
  QUEST_MULTI_SEND,
  QUEST_MULTI_SEND_SOURCES,
  QUEST_RESEARCH,
  QUEST_REWARD_CREDITS,
  QUEST_TAKE_RIM,
  QUEST_TAKE_RIM_PLANET_COUNT,
  QUEST_UPGRADE_PLANET,
} from "../src/balance.generated";

/** Every quest in tutorial order, the set a skip records. */
const QUEST_KINDS = [
  QUEST_CONQUER_PLANET, QUEST_TAKE_RIM, QUEST_GATHER, QUEST_MULTI_SEND, QUEST_EXPAND,
  QUEST_CONQUER_SUN, QUEST_RESEARCH, QUEST_CONQUER_RIM, QUEST_UPGRADE_PLANET,
];
/** What the whole tutorial pays in credits. */
const TOTAL_CREDITS = QUEST_KINDS.reduce((sum, kind) => sum + (QUEST_REWARD_CREDITS[kind] ?? 0), 0);
/** The Construction tech's id (TECH_TYPE.construction in src/techTree.ts). */
const TECH_CONSTRUCTION = 1;

async function creditsOf(identity: string): Promise<number> {
  const rows = await querySqlAsOwner(`SELECT credits FROM player_private WHERE identity = x'${identity}'`);
  return Number(col(rows[0], "credits", 0));
}

/** The panels the tutorial holds back, as the tabs that open them inside their groups:
 *  Command Center and Tech in Empire, Clan in Social, Customize behind Account. */
const GATED: [Parameters<typeof openPanel>[1], string][] = [
  ["focus", "btn-command"], ["focus", "btn-tech"], ["chat", "btn-clan"], ["account", "btn-skins"],
];

/** Whether every gated panel's tab is there, opening each group to look and closing it. */
async function expectGated(page: Page, shown: boolean) {
  for (const [group, tab] of GATED) {
    await openPanel(page, group);
    await expect(page.getByTestId(tab)).toHaveCount(shown ? 1 : 0);
    await page.getByTestId("panel-close").click();
  }
}

async function questsDone(identity: string): Promise<number[]> {
  const rows = await querySqlAsOwner(`SELECT quest_kind FROM player_quest2 WHERE player_id = x'${identity}'`);
  return rows.map((r) => Number(col(r, "quest_kind", 0)));
}

async function expectQuestsDone(identity: string, kinds: number[]) {
  await expect.poll(async () => questsDone(identity), { timeout: 20_000 }).toEqual(expect.arrayContaining(kinds));
}

/** What the canvas says it is marking; see the `__questGuide` hook in GameCanvas. */
async function guide(page: Page) {
  return page.evaluate(
    () => (window as unknown as { __questGuide?: { kind: string; id: string; sourceId: string | null } | null })
      .__questGuide ?? null,
  );
}

/** The analytics events this page has sent, by name, in order (see src/track.ts). */
async function sentEvents(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    ((window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? [])
      .map((args) => Array.from(args))
      .filter((args) => args[0] === "event")
      .map((args) => String(args[1])),
  );
}

/** Neutral planets of the player's galaxy, nearest the home planet first. */
async function neutralsNear(home: { x: number; y: number; galaxyId: number }) {
  const rows = await querySql(
    `SELECT planet_id, position_x, position_y, owner_key FROM planet WHERE galaxy_id = ${home.galaxyId}`,
  );
  return rows
    .filter((r) => hex(col(r, "owner_key", 3)) === UNOWNED_KEY)
    .map((r) => {
      const x = Number(col(r, "position_x", 1));
      const y = Number(col(r, "position_y", 2));
      return { id: Number(col(r, "planet_id", 0)), d: Math.hypot(x - home.x, y - home.y) };
    })
    .sort((a, b) => a.d - b.d);
}

test.describe("Onboarding", () => {
  test("a new player gets a quiet first screen", async ({ page }) => {
    // showTips lets the tip through, so its absence is the tutorial's doing.
    await enterGame(page, { freshIdentity: true, freshPlayer: true, showTips: true });

    await expect(page.getByTestId("quest-panel")).toBeVisible();
    await expect(page.getByTestId("first-send-coach")).toContainText("This is your planet");
    await expect(page.getByTestId("btn-ranks")).toBeVisible();
    await expectGated(page, false);
    // The tip panel mounts after the patch-notes check, so give it time to have appeared.
    await page.waitForTimeout(3000);
    await expect(page.getByTestId("tips-panel")).toHaveCount(0);

    // The map marks a neutral planet for the first quest.
    await expect.poll(async () => (await guide(page))?.kind, { timeout: 10_000 }).toBe("planet");
    const marked = (await guide(page))!.id;
    const owner = await querySql(`SELECT owner_key FROM planet WHERE planet_id = ${marked}`);
    expect(hex(col(owner[0], "owner_key", 0))).toBe(UNOWNED_KEY);
  });

  test("skipping the tutorial unlocks the top bar and pays nothing", async ({ page }) => {
    await enterGame(page, { freshIdentity: true, freshPlayer: true });
    const me = await identityOf(page);

    // Skip lives in the quest list, which the goal chip opens. Cancel first: nothing is
    // recorded.
    await page.getByTestId("quest-panel").click();
    await page.getByTestId("quest-skip").click();
    await expect(page.getByText("Skip the tutorial?")).toBeVisible();
    const rewards = sumRewards(QUEST_KINDS);
    await expect(page.getByRole("dialog")).toContainText(
      `remaining rewards, ${TOTAL_CREDITS} credits, ${rewards.probes.toLocaleString("en")} probes, ${rewards.energy.toLocaleString("en")} energy, are not paid`,
    );
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.waitForTimeout(1000);
    expect(await questsDone(me)).toEqual([]);
    await expect(page.getByTestId("quest-panel")).toBeVisible();

    await page.getByTestId("quest-skip").click();
    await page.getByRole("dialog").getByRole("button", { name: "Skip tutorial", exact: true }).click();
    await expectQuestsDone(me, QUEST_KINDS);
    await expect(page.getByTestId("quest-panel")).toHaveCount(0, { timeout: 10_000 });
    await expect(page.getByTestId("toast").getByText(/Unlocked/)).toBeVisible({ timeout: 10_000 });
    await expect(page.getByTestId("toast").getByText(/Quest complete/)).toHaveCount(0);
    await expectGated(page, true);
    expect(await sentEvents(page)).toEqual(expect.arrayContaining(["tutorial_skipped", "tutorial_complete"]));

    expect(await creditsOf(me)).toBe(0);
  });

  test("the nine quests close in order in play and unlock the top bar", async ({ page }) => {
    // Rim flights take about fifteen seconds per grid unit, and this flies two rounds.
    test.setTimeout(360_000);
    await enterGame(page, { freshIdentity: true, freshPlayer: true });
    const me = await identityOf(page);

    const homeRows = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${me}'`);
    expect(homeRows.length).toBe(1);
    const homeId = Number(col(homeRows[0], "planet_id", 0));
    expect(await execSql(`UPDATE planet SET probe_count = 1000 WHERE planet_id = ${homeId}`));
    const home = await planetState(homeId);

    // An upgrade before its turn completes nothing: the tutorial closes in order.
    expect(await callAsPlayer(page, "upgrade_planet", [homeId])).toBe("");
    await page.waitForTimeout(1000);
    expect(await questsDone(me)).toEqual([]);

    // Conquer a Planet and Take the Rim: take enough of the nearest neutrals at once.
    const wanted = QUEST_TAKE_RIM_PLANET_COUNT - 1;
    const targets = (await neutralsNear(home)).slice(0, wanted);
    expect(targets.length, "the galaxy is short of neutrals near home").toBe(wanted);
    const flights: SwarmRow[] = [];
    for (const target of targets) flights.push(await launchAndRead(page, me, homeId, target.id, 50));
    for (const flight of flights) await waitForArrival(flight);
    await expectQuestsDone(me, [QUEST_CONQUER_PLANET, QUEST_TAKE_RIM]);
    await expect(page.getByTestId("toast").getByText(/Quest complete: Take the Rim/)).toBeVisible({ timeout: 10_000 });
    // The funnel sees the same steps: the first capture and both quests it closed.
    await expect
      .poll(async () => sentEvents(page), { timeout: 10_000 })
      .toEqual(expect.arrayContaining(["first_capture", "quest_conquerPlanet", "quest_takeRim"]));
    await expectGated(page, false);

    // Follow the frontier marker when there is an interior source in view. If every owned
    // planet borders neutrals, a transfer still teaches the action without inventing a rear.
    const supply = await guide(page);
    await waitForArrival(await launchAndRead(page, me,
      Number(supply?.sourceId ?? targets[0].id), Number(supply?.id ?? homeId), 10));
    await expectQuestsDone(me, [QUEST_GATHER]);
    await expect(page.getByTestId("toast").getByText(/Quest complete: Supply the Front/)).toBeVisible({ timeout: 10_000 });

    // Send from Many: one send from several planets, which counts on launch.
    const sources = targets.slice(1, 1 + QUEST_MULTI_SEND_SOURCES).map((t) => ({ source_id: t.id, probe_count: 5 }));
    expect(await callAsPlayer(page, "launch_swarm_bulk", [BULK_KIND_PLANET_PLANET, homeId, sources])).toBe("");
    await expectQuestsDone(me, [QUEST_MULTI_SEND]);

    // Expand: an empire of the right size, handed over by the owner.
    expect(await callAsOwner("grant_planets", [me, QUEST_EXPAND_PLANET_COUNT - QUEST_TAKE_RIM_PLANET_COUNT, 0])).toBe("");
    await expectQuestsDone(me, [QUEST_EXPAND]);
    expect(await questsDone(me)).not.toContain(QUEST_CONQUER_SUN);

    // Sun. No marker assertion here: the nearest sun is usually outside the chunks loaded
    // around the home planet, and questGuide.test.ts covers which sun is picked. Tech opens
    // with it, ahead of the rest of the top bar.
    await grantSunIn(me, home.galaxyId, 5);
    await expectQuestsDone(me, [QUEST_CONQUER_SUN]);
    await expect(page.getByTestId("toast").getByText(/Unlocked: Tech/)).toBeVisible({ timeout: 15_000 });
    await openPanel(page, "focus");
    await expect(page.getByTestId("btn-tech")).toHaveCount(1);
    await expect(page.getByTestId("btn-command")).toHaveCount(0);
    await page.getByTestId("panel-close").click();

    // Research: the sun paid exactly the energy for Construction's first level.
    expect(await callAsPlayer(page, "upgrade_player_tech", [TECH_CONSTRUCTION])).toBe("");
    await expectQuestsDone(me, [QUEST_RESEARCH]);

    // Conquer the Rim. The home planet reached level 2 at the start, before its turn, so the
    // upgrade quest closes in the same pass the moment it is reached.
    expect(await callAsOwner("grant_planets", [me, QUEST_CONQUER_RIM_PLANET_COUNT - QUEST_EXPAND_PLANET_COUNT, 0])).toBe("");
    await expectQuestsDone(me, [QUEST_CONQUER_RIM, QUEST_UPGRADE_PLANET]);

    // Tutorial over: the checklist goes, the panels appear, and a toast names them.
    await expect(page.getByTestId("quest-panel")).toHaveCount(0, { timeout: 10_000 });
    await expect(page.getByTestId("toast").getByText(/Unlocked/)).toBeVisible({ timeout: 10_000 });
    await expectGated(page, true);
    await expect.poll(async () => guide(page), { timeout: 5_000 }).toBeNull();
    const events = await sentEvents(page);
    for (const name of ["quest_gather", "quest_multiSend", "quest_conquerSun", "quest_research", "quest_upgradePlanet", "tutorial_complete"]) {
      expect(events, `${name} was not sent`).toContain(name);
    }
    expect(events).not.toContain("tutorial_skipped");
    expect(await creditsOf(me)).toBe(TOTAL_CREDITS);
  });

  test("capturing an upgraded planet completes the final quest after it becomes current", async ({ page }) => {
    test.setTimeout(120_000);
    await enterGame(page, { freshIdentity: true, freshPlayer: true });
    const me = await identityOf(page);
    const rows = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${me}'`);
    const homeId = Number(col(rows[0], "planet_id", 0));
    const home = await planetState(homeId);
    for (const kind of QUEST_KINDS.filter((k) => k !== QUEST_UPGRADE_PLANET)) {
      await execSql(`INSERT INTO player_quest2 (quest_row_id, player_id, quest_kind) VALUES (0, x'${me}', ${kind})`);
    }
    const [target] = await neutralsNear(home);
    await execSql(`UPDATE planet SET level = 2, probe_count = 1 WHERE planet_id = ${target.id}`);
    await execSql(`UPDATE planet SET probe_count = 1000 WHERE planet_id = ${homeId}`);
    expect(await questsDone(me)).not.toContain(QUEST_UPGRADE_PLANET);

    await waitForArrival(await launchAndRead(page, me, homeId, target.id, 100));
    await expectQuestsDone(me, [QUEST_UPGRADE_PLANET]);
    expect(await creditsOf(me)).toBe(QUEST_REWARD_CREDITS[QUEST_UPGRADE_PLANET]);
    await page.reload();
    await expect(page.getByTestId("quest-panel")).toHaveCount(0);
    expect(await creditsOf(me)).toBe(QUEST_REWARD_CREDITS[QUEST_UPGRADE_PLANET]);
  });
});
