import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, getServiceToken, callAsPlayer, callAsOwner, openPanel as openHudPanel } from "./helpers/test-utils";
import { col, UNOWNED_KEY, querySqlAsOwner, scheduleAtMs } from "./helpers/db";
import { RATE_BUCKET_SMALL_SWARM, COMMAND_CENTER_COST_CREDITS, WATCH_EMAIL_MAX_PER_DAY, MOD_RESET_AUTOMATIONS, SCHEDULE_STATUS_INVALID, SCHEDULE_STATUS_NO_TARGET, SCHEDULE_STATUS_RAN, SCHEDULE_STATUS_RENT_LAPSED, TRIGGER_PLANET_ATTACKED, TRIGGER_PLANET_INCOMING, TRIGGER_PLANET_LOST, TRIGGER_SUN_ATTACKED, TRIGGER_SUN_INCOMING } from "../src/balance.generated";
import { signToken, watchEmailPayload } from "../src/watchMail";

const TEST_SPACETIMEDB_PORT = 3001;
const TEST_DB_NAME = "swarm-mmo-test";
const EXPRESS = "http://127.0.0.1:8081";
const SQL_URL = `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/sql`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SQL rows are dynamically shaped
async function querySql(sql: string): Promise<any[]> {
  const res = await fetch(SQL_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain", Authorization: `Bearer ${getServiceToken()}` },
    body: sql,
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) && data.length > 0 && Array.isArray(data[0].rows) ? data[0].rows : [];
}

/** Writes go through the same endpoint; the owner token is what authorizes them. */
async function execSql(sql: string): Promise<boolean> {
  const res = await fetch(SQL_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain", Authorization: `Bearer ${getServiceToken()}` },
    body: sql,
  });
  return res.ok;
}

async function identityOf(page: Page): Promise<string> {
  return page.evaluate(
    () => (window as unknown as { __testIdentity?: string }).__testIdentity ?? ""
  );
}

/**
 * Hands `id` the `count` nearest-to-home unowned planets, each with `garrison` probes,
 * via the service-only `grant_planets` reducer. They land inside the starter cluster
 * `establish_home` guarantees around every fresh spawn, which is what gives this player
 * several source planets close enough together to share a nearest unclaimed neighbour —
 * exactly the layout the spreading fix and its regression tests need.
 */
async function grantPlanets(id: string, count: number, garrison: number): Promise<string> {
  const res = await fetch(
    `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/call/grant_planets`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${getServiceToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify([id, count, garrison]),
    }
  );
  return res.ok ? "" : await res.text();
}

/** A cell far from any galaxy, so a raised base cannot collide with anything generated.
 *  Offset per run: the suite shares one world and never resets it, so a fixed cell would
 *  make a retry collide with a base its own earlier attempt left behind. Mirrors
 *  `deepSpaceCell` in base-building.spec.ts. */
const BASE_RUN_OFFSET = Math.floor(Math.random() * 100000) * 20;
function farCell(n: number): { x: number; y: number } {
  return { x: 800000 + BASE_RUN_OFFSET + n * 5, y: 800000 };
}

/** Raise a base at a cell nothing else occupies and hand it to `id` with `garrison`
 *  super-probes standing, the way a capture would. Returns the new base's id. */
async function raiseAndGrantBase(page: Page, id: string, garrison: number, n: number): Promise<number> {
  const cell = farCell(n);
  expect(await callAsPlayer(page, "raise_base", [cell.x, cell.y])).toBe("");
  const rows = await querySql(
    `SELECT base_id FROM base WHERE position_x = ${cell.x} AND position_y = ${cell.y}`
  );
  expect(rows.length, "raise_base reported success but added no row").toBe(1);
  const baseId = Number(col(rows[0], "base_id", 0));
  expect(await callAsOwner("grant_base", [baseId, id, garrison])).toBe("");
  return baseId;
}

/** Give the signed-in guest a verified account with credits, the way a purchase would. */
async function makePayingPlayer(page: Page): Promise<string> {
  const id = await identityOf(page);
  expect(id).not.toBe("");
  await execSql(`UPDATE player SET verified = true WHERE identity = x'${id}'`);
  await execSql(`UPDATE player_private SET credits = 1000 WHERE identity = x'${id}'`);
  return id;
}

const panel = (page: Page) => page.locator(".side-panel", { hasText: "Command Center" });

/** Mirrors `MATCH_PAGE_SIZE` in CommandCenterPanel.tsx. */
const MATCH_PAGE_SIZE = 20;

/** The match list's rows, in the order the panel put them in. */
const matchRows = (page: Page) => panel(page).getByTestId("cc-match-row");

/** The ids the match list is showing, top row first. */
async function listedIds(page: Page): Promise<number[]> {
  const texts = await matchRows(page).allTextContents();
  return texts.map((text) => Number(text.match(/#(\d+)/)?.[1]));
}

async function openPanel(page: Page) {
  await openHudPanel(page, "command");
  await expect(panel(page)).toBeVisible({ timeout: 5000 });
}

/** Enter as a fresh verified player, rent the Command Center, open the builder. */
async function enterWithSubscription(page: Page): Promise<string> {
  await enterGame(page, { freshIdentity: true });
  const id = await makePayingPlayer(page);
  await openPanel(page);
  await panel(page).getByRole("button", { name: new RegExp(`Rent · ${COMMAND_CENTER_COST_CREDITS} credits`) }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(panel(page).getByRole("tab", { name: "Planets" })).toBeVisible({ timeout: 10000 });
  return id;
}

test.describe("Command Center", () => {
  test("shows a guest the whole builder, with Apply locked", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    await openPanel(page);

    // The rent pitch is there, but so is everything it is selling: what the panel does
    // has to be discoverable before paying for it.
    await expect(panel(page)).toContainText("Verify your email");
    await expect(panel(page).getByRole("tab", { name: "Planets" })).toBeVisible();
    await expect(panel(page).getByLabel("Action")).toBeVisible();
    await expect(panel(page).getByTestId("cc-cpu")).toBeVisible();

    // Acting is what the rent buys.
    await expect(panel(page).getByRole("button", { name: "Apply" })).toBeDisabled();
    await expect(panel(page).getByRole("button", { name: "Select on map" })).toBeDisabled();
    await expect(panel(page).getByTestId("cc-lock-reason")).toContainText("Verify your email");
  });

  test("counts a locked player's real empire, and says the rent is what unlocks Apply", async ({
    page,
  }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await makePayingPlayer(page); // verified and funded, but not rented
    await openPanel(page);

    // The counts are the player's own, not zeroes: a locked panel reporting nothing
    // matched would be worse than not showing the panel at all.
    const owned = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
    expect(owned.length).toBeGreaterThan(0);
    const planets = owned.length === 1 ? "planet" : "planets";
    await expect(panel(page)).toContainText(`${owned.length} ${planets} matched`, { timeout: 15000 });

    await expect(panel(page).getByRole("button", { name: "Apply" })).toBeDisabled();
    await expect(panel(page).getByTestId("cc-lock-reason")).toContainText("Rent the Command Center");

    const rent = panel(page).getByRole("button", { name: new RegExp(`Rent · ${COMMAND_CENTER_COST_CREDITS} credits`) });
    await expect(rent).toBeVisible({ timeout: 10000 });
    await rent.click();
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect(panel(page)).toContainText("30 days left", { timeout: 10000 });
    await expect(panel(page).getByRole("button", { name: "Apply" })).toBeEnabled();
    await expect(panel(page).getByTestId("cc-lock-reason")).toHaveCount(0);
  });

  test("rents a single day for 10 credits", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await makePayingPlayer(page);
    await openPanel(page);

    const rent = panel(page).getByRole("button", { name: /Rent · 10 credits/ });
    await expect(rent).toBeVisible({ timeout: 10000 });
    await rent.click();
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect(panel(page)).toContainText("1 day left", { timeout: 10000 });
    await expect(panel(page).getByRole("button", { name: "Apply" })).toBeEnabled();

    const priv = await querySqlAsOwner(`SELECT credits FROM player_private WHERE identity = x'${id}'`);
    expect(Number(col(priv[0], "credits", 0))).toBe(1000 - 10);
    const sub = await querySqlAsOwner(
      `SELECT expires_at FROM feature_subscription WHERE player_id = x'${id}'`
    );
    expect(sub.length).toBe(1);
  });

  test("renewing a running month with the day plan adds one day, not thirty", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await makePayingPlayer(page);
    expect(await callAsPlayer(page, "buy_command_center", [0])).toBe("");

    const before = await querySqlAsOwner(
      `SELECT expires_at FROM feature_subscription WHERE player_id = x'${id}'`
    );
    expect(await callAsPlayer(page, "buy_command_center", [1])).toBe("");
    const after = await querySqlAsOwner(
      `SELECT expires_at FROM feature_subscription WHERE player_id = x'${id}'`
    );

    const oneDayMs = 24 * 60 * 60 * 1000;
    const beforeUs = BigInt(col(before[0], "expires_at", 0));
    const afterUs = BigInt(col(after[0], "expires_at", 0));
    const delta = Number(afterUs - beforeUs);
    // Micros in the SQL export; allow slack for the surrounding call latency.
    expect(Math.abs(delta / 1000 - oneDayMs)).toBeLessThan(5000);
  });

  test("rejects an unknown rental plan and spends nothing", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await makePayingPlayer(page);

    const err = await callAsPlayer(page, "buy_command_center", [2]);
    expect(err).toContain("Unknown rental plan");

    const priv = await querySqlAsOwner(`SELECT credits FROM player_private WHERE identity = x'${id}'`);
    expect(Number(col(priv[0], "credits", 0))).toBe(1000);
    const sub = await querySqlAsOwner(
      `SELECT feature_id FROM feature_subscription WHERE player_id = x'${id}'`
    );
    expect(sub.length).toBe(0);
  });

  test("switching subject drops filters that do not apply to the new one", async ({ page }) => {
    await enterWithSubscription(page);

    // "level >" is planet-only; "probes >" applies to every subject.
    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("level_gt");
    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("probes_gt");
    await expect(panel(page).getByLabel("level_gt above")).toBeVisible();

    await panel(page).getByRole("tab", { name: "Suns" }).click();
    await expect(panel(page).getByLabel("level_gt above")).toHaveCount(0);
    await expect(panel(page).getByLabel("probes_gt more than")).toBeVisible();
  });

  test("disables Apply on an impossible range and explains why", async ({ page }) => {
    await enterWithSubscription(page);

    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("probes_gt");
    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("probes_lt");
    // Both default to the same number, which leaves no integer between them.
    await expect(panel(page)).toContainText("No body can match that range");
    await expect(panel(page).getByRole("button", { name: "Apply" })).toBeDisabled();

    // Widen the upper bound and the query becomes runnable again.
    await panel(page).getByLabel("probes_lt fewer than").fill("5000");
    await expect(panel(page)).not.toContainText("No body can match that range");
  });

  test("applies an action to the matching planets and logs it", async ({ page }) => {
    const id = await enterWithSubscription(page);

    const owned = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
    expect(owned.length).toBeGreaterThan(0);
    // The noun agrees with the count. It used to be a hardcoded "planets", so a player
    // with one planet read "1 planets matched"; the panel pluralises through the
    // catalogue now, and a one-planet spawn is the common case here.
    const planets = owned.length === 1 ? "planet" : "planets";
    await expect(panel(page)).toContainText(`${owned.length} ${planets} matched`);

    // Default action is "Set auto-upgrade", with no filters: every owned planet.
    const apply = panel(page).getByRole("button", { name: "Apply" });
    await expect(apply).toBeEnabled();
    await apply.click();

    await expect
      .poll(
        async () =>
          (await querySqlAsOwner(`SELECT planet_id FROM upgrade_automation WHERE owner_id = x'${id}'`)).length,
        { timeout: 15000 }
      )
      .toBe(owned.length);

    const logs = await querySqlAsOwner(`SELECT log_type FROM game_log2 WHERE player_id = x'${id}'`);
    expect(logs.length).toBeGreaterThan(0);

    // Re-running now changes nothing, and the panel says so by disabling Apply.
    await expect(panel(page)).toContainText("0 will change", { timeout: 15000 });
    await expect(apply).toBeDisabled();
  });

  test("credits the upgrade quest in the same run, without a reconnect", async ({ page }) => {
    const id = await enterWithSubscription(page);
    // enterGame records the whole tutorial as done, which is what puts Command Center in the
    // top bar. Take the upgrade quest back out now the panel is open, so this run has
    // something to credit, and the sun quest with it: a later quest closes every one before
    // it, so leaving that row would close the upgrade quest without any upgrade at all.
    for (const kind of [1, 2]) { // QUEST_UPGRADE_PLANET, QUEST_CONQUER_SUN
      expect(await execSql(`DELETE FROM player_quest2 WHERE player_id = x'${id}' AND quest_kind = ${kind}`)).toBe(true);
    }

    // `apply_planet_action` upgrades through `do_upgrade_planet` and skips the per-body
    // `recount_planets` — it is O(planets owned) and a batch would be quadratic — so the
    // quest evaluation that hangs off it is hoisted to once per slice instead. Before
    // that hoist this landed only on the player's next connect.
    const before = await querySqlAsOwner(`SELECT quest_kind FROM player_quest2 WHERE player_id = x'${id}'`);
    expect(before.flat()).not.toContain(1); // QUEST_UPGRADE_PLANET

    // Level 1 -> 2 costs 100 probes; a fresh home planet starts with 10.
    expect(await execSql(`UPDATE planet SET probe_count = 500 WHERE owner_key = x'${id}'`)).toBe(true);

    await panel(page).getByLabel("Action").selectOption("upgrade_once");
    const apply = panel(page).getByRole("button", { name: "Apply" });
    await expect(apply).toBeEnabled({ timeout: 10000 });
    await apply.click();

    // The planet levels up...
    await expect
      .poll(
        async () =>
          (await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}' AND level > 1`))
            .length,
        { timeout: 15000 }
      )
      .toBeGreaterThan(0);

    // ...and the quest is credited by the same transaction, with no reload in between.
    await expect
      .poll(
        async () =>
          (await querySqlAsOwner(`SELECT quest_kind FROM player_quest2 WHERE player_id = x'${id}'`)).flat(),
        { timeout: 15000 }
      )
      .toContain(1);
  });

  test("offers the unclaimed-target actions, priced as the dearest in the panel", async ({
    page,
  }) => {
    const id = await enterWithSubscription(page);
    // A send carries at least an automation's minimum, which a fresh home planet's few
    // probes do not reach; with nothing to change there is no price to show.
    expect(await execSql(`UPDATE planet SET probe_count = 1000 WHERE owner_key = x'${id}'`)).toBe(true);

    const actionSelect = panel(page).getByLabel("Action");
    const planetOptions = await actionSelect.locator("option").evaluateAll((os) =>
      os.map((o) => (o as HTMLOptionElement).value)
    );
    expect(planetOptions).toContain("send_nearest_neutral_planet");
    expect(planetOptions).toContain("send_nearest_neutral_sun");

    // Expansion is the expensive thing: 20 CPU a planet against 1 for a flag.
    await actionSelect.selectOption("send_nearest_neutral_planet");
    await expect(panel(page).getByTestId("cc-cpu-cost")).toContainText("20 CPU each", {
      timeout: 15000,
    });

    await panel(page).getByRole("tab", { name: "Suns", exact: true }).click();
    const sunOptions = await actionSelect.locator("option").evaluateAll((os) =>
      os.map((o) => (o as HTMLOptionElement).value)
    );
    expect(sunOptions).toContain("send_nearest_neutral_sun_from_sun");

    // A_SEND_NEAREST_NEUTRAL_PLANET is 9, A_SEND_NEAREST_NEUTRAL_SUN 10, and
    // A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN 25 on the sun subject. All three reach the
    // reducer now; what used to refuse them by op refuses nothing.
    for (const [subject, action] of [[0, 9], [0, 10], [1, 25]]) {
      const err = await callAsPlayer(page, "run_command", [
        { subject, filters: [], action, action_value: 50, target_id: 0, target_is_sun: false },
        "",
        false,
      ]);
      expect(err, `action ${action}`).toBe("");
    }
  });

  test("spends CPU on Apply, and refuses a command the pool cannot cover", async ({ page }) => {
    const id = await enterWithSubscription(page);

    // A fresh player starts full: the stored pair is (0, 0), which reads as all of time
    // elapsed and clamps to CPU_MAX.
    await expect(panel(page).getByTestId("cc-cpu-pool")).toContainText("30,000 / 30,000");

    const owned = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
    expect(owned.length).toBeGreaterThan(0);
    // Default action is "Set auto-upgrade": 1 CPU a planet.
    await expect(panel(page).getByTestId("cc-cpu-cost")).toContainText("1 CPU each");

    await panel(page).getByRole("button", { name: "Apply" }).click();

    // Charged per planet actually changed, so the pool drops by exactly the empire size.
    await expect
      .poll(
        async () => {
          const rows = await querySqlAsOwner(`SELECT cpu FROM player_private WHERE identity = x'${id}'`);
          return rows.length > 0 ? Number(rows[0].cpu ?? rows[0][0]) : -1;
        },
        { timeout: 15000 }
      )
      .toBe(30000 - owned.length);
  });

  test("names the shortfall and the wait when the pool is empty", async ({ page }) => {
    const id = await enterWithSubscription(page);

    // Drain the pool and stamp it now, so no regen has accrued yet.
    const nowMs = Date.now();
    expect(
      await execSql(
        `UPDATE player_private SET cpu = 0, cpu_tick_ms = ${nowMs} WHERE identity = x'${id}'`
      )
    ).toBe(true);

    await expect(panel(page).getByTestId("cc-cpu-short")).toBeVisible({ timeout: 15000 });
    await expect(panel(page).getByTestId("cc-cpu-short")).toContainText("Not enough CPU");
    await expect(panel(page).getByRole("button", { name: "Apply" })).toBeDisabled();

    // And the reducer refuses it too, so the greyed-out button is a courtesy rather
    // than the enforcement. Emptied again and stamped ahead first: at two points a second,
    // the regen since the drain above already pays for this one-planet command.
    expect(
      await execSql(
        `UPDATE player_private SET cpu = 0, cpu_tick_ms = ${Date.now() + 3_600_000} WHERE identity = x'${id}'`
      )
    ).toBe(true);
    const err = await callAsPlayer(page, "run_command", [
      { subject: 0, filters: [], action: 0, action_value: 0, target_id: 0, target_is_sun: false },
      "",
      false,
    ]);
    expect(err).toContain("Not enough CPU");
  });

  test("aims the empire at a chosen player's nearest planets", async ({ page, browser }) => {
    // A second player is the whole point: the action needs someone to attack, and the
    // dropdown is built from the globally subscribed player table.
    const victimContext = await browser.newContext();
    const victimPage = await victimContext.newPage();
    await enterGame(victimPage, { freshIdentity: true });
    const victimId = await identityOf(victimPage);
    expect(victimId).not.toBe("");
    await execSql(`UPDATE player SET username = 'Victim' WHERE identity = x'${victimId}'`);

    const id = await enterWithSubscription(page);
    // Enough probes that half a garrison is a real payload, and enough CPU for the run.
    await execSql(`UPDATE planet SET probe_count = 1000 WHERE owner_key = x'${id}'`);

    await panel(page).getByLabel("Action").selectOption("send_nearest_player_planet");

    // Nothing to aim at yet, so the command cannot run and there is nothing to price.
    const apply = panel(page).getByRole("button", { name: "Apply" });
    await expect(apply).toBeDisabled();

    const playerSelect = panel(page).getByLabel("target player");
    const options = await playerSelect.locator("option").evaluateAll((os) =>
      os.map((o) => (o as HTMLOptionElement).value)
    );
    expect(options).toContain(victimId);
    // You cannot attack yourself.
    expect(options).not.toContain(id);

    await playerSelect.selectOption(victimId);
    await expect(apply).toBeEnabled({ timeout: 15000 });

    // 180 CPU a planet: every change aimed at another player costs the hostile rate.
    await expect(panel(page).getByTestId("cc-cpu-cost")).toContainText("180 CPU each");

    await apply.click();
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect
      .poll(
        async () => (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`)).length,
        { timeout: 20000 }
      )
      .toBeGreaterThan(0);

    // Every swarm must be aimed at a planet that player owns. Compared in SQL rather
    // than by reading an Identity column back, and both counts are read together so an
    // arrival between them cannot skew the comparison.
    const [launched, atVictim] = await Promise.all([
      querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`),
      querySql(
        `SELECT s.swarm_id FROM swarm s JOIN planet p ON s.target_planet_id = p.planet_id ` +
          `WHERE s.owner_id = x'${id}' AND p.owner_key = x'${victimId}'`
      ),
    ]);
    expect(atVictim.length).toBeGreaterThan(0);
    expect(atVictim.length).toBe(launched.length);

    await victimContext.close();
  });

  test("refuses a hand-built player attack that names nobody", async ({ page }) => {
    await enterWithSubscription(page);

    // Action 11 with an empty identity has nothing to resolve against.
    const err = await callAsPlayer(page, "run_command", [
      { subject: 0, filters: [], action: 11, action_value: 50, target_id: 0, target_is_sun: false },
      "",
      false,
    ]);
    expect(err).toContain("Choose a player");

    // And an identity on an action that never reads one is refused rather than ignored.
    const stray = await callAsPlayer(page, "run_command", [
      { subject: 0, filters: [], action: 0, action_value: 0, target_id: 0, target_is_sun: false },
      "ab".repeat(32),
      false,
    ]);
    expect(stray).toContain("takes no player");
  });

  test("hands the matched planets to the map selection", async ({ page }) => {
    const id = await enterWithSubscription(page);

    const owned = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
    await panel(page).getByRole("button", { name: "Select on map" }).click();

    // The existing selection header is what should pick them up. Match it exactly:
    // the panel's own "N planets matched" and status line would otherwise collide.
    await expect(
      page.getByText(`${owned.length} planet${owned.length === 1 ? "" : "s"} selected`, { exact: true })
    ).toBeVisible({ timeout: 5000 });
  });

  test("rejects a hand-built command from a player with no subscription", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    await makePayingPlayer(page); // verified, funded, but has NOT rented

    const err = await callAsPlayer(page, "run_command", [
      { subject: 0, filters: [], action: 0, action_value: 0, target_id: 0, target_is_sun: false },
      "",
      false,
    ]);
    expect(err).toContain("subscription");
  });

  test("rejects contradictory filters the panel would never build", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await makePayingPlayer(page);
    expect(await callAsPlayer(page, "buy_command_center", [0])).toBe("");
    expect(
      (await querySqlAsOwner(`SELECT feature_id FROM feature_subscription WHERE player_id = x'${id}'`)).length
    ).toBe(1);

    // has_upgrade_auto (16) together with no_upgrade_auto (17).
    const err = await callAsPlayer(page, "run_command", [
      {
        subject: 0,
        filters: [{ op: 16, values: [] }, { op: 17, values: [] }],
        action: 0,
        action_value: 0,
        target_id: 0,
        target_is_sun: false,
      },
      "",
      false,
    ]);
    expect(err).toContain("Contradictory filters");

    // A black-hole subject has no server-side action at all.
    const bhErr = await callAsPlayer(page, "run_command", [
      { subject: 2, filters: [], action: 0, action_value: 0, target_id: 0, target_is_sun: false },
      "",
      false,
    ]);
    expect(bhErr).toContain("does not apply");
  });

  test("saves a query as a preset, reloads it, and deletes it", async ({ page }) => {
    const id = await enterWithSubscription(page);

    // Build something distinctive enough that loading it back is provable: a filter the
    // default query does not have, and an action that is not the default.
    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("level_gt");
    await panel(page).getByLabel("level_gt above").fill("3");
    await panel(page).getByLabel("Action").selectOption("upgrade_once");

    await panel(page).getByLabel("Preset name").fill("Low planets");
    await panel(page).getByRole("button", { name: "Save", exact: true }).click();

    await expect
      .poll(
        async () =>
          (await querySqlAsOwner(`SELECT name FROM command_preset WHERE owner_id = x'${id}'`)).flat(),
        { timeout: 15000 }
      )
      .toContain("Low planets");

    // The preset lives on the server, so it is still there for a browser that has
    // thrown away everything it had in memory.
    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });
    await openPanel(page);

    const preset = panel(page).getByRole("button", { name: "Low planets", exact: true });
    await expect(preset).toBeVisible({ timeout: 15000 });

    // The reloaded panel starts on the default query; loading the preset restores both
    // halves of what was saved, not just the filters.
    await expect(panel(page).getByLabel("level_gt above")).toHaveCount(0);
    await preset.click();
    await expect(panel(page).getByLabel("level_gt above")).toHaveValue("3");
    await expect(panel(page).getByLabel("Action")).toHaveValue("upgrade_once");

    await panel(page).getByRole("button", { name: "Delete Low planets" }).click();
    // Deleting asks first; the preset survives until the dialog is confirmed.
    await page.getByTestId("confirm-dialog").getByRole("button", { name: "Delete" }).click();
    await expect(preset).toHaveCount(0, { timeout: 15000 });
    await expect
      .poll(
        async () =>
          (await querySqlAsOwner(`SELECT name FROM command_preset WHERE owner_id = x'${id}'`)).length,
        { timeout: 15000 }
      )
      .toBe(0);
  });

  test("overwrites a preset of the same name rather than keeping two", async ({ page }) => {
    const id = await enterWithSubscription(page);

    const save = async (action: string) => {
      await panel(page).getByLabel("Action").selectOption(action);
      await panel(page).getByLabel("Preset name").fill("Sweep");
      await panel(page).getByRole("button", { name: "Save", exact: true }).click();
    };
    await save("set_upgrade_auto");
    await expect
      .poll(
        async () =>
          (await querySqlAsOwner(`SELECT name FROM command_preset WHERE owner_id = x'${id}'`)).length,
        { timeout: 15000 }
      )
      .toBe(1);

    // Same name, different action: one row, carrying the newer query.
    await save("upgrade_once");
    await expect
      .poll(
        async () => await querySqlAsOwner(`SELECT name FROM command_preset WHERE owner_id = x'${id}'`),
        { timeout: 15000 }
      )
      .toHaveLength(1);

    await panel(page).getByLabel("Action").selectOption("set_upgrade_auto");
    await panel(page).getByRole("button", { name: "Sweep", exact: true }).click();
    await expect(panel(page).getByLabel("Action")).toHaveValue("upgrade_once");
  });

  test("refuses an eleventh preset and a preset the panel would not apply", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await makePayingPlayer(page);
    expect(await callAsPlayer(page, "buy_command_center", [0])).toBe("");

    const req = {
      subject: 0,
      filters: [],
      action: 0, // A_SET_UPGRADE_AUTO
      action_value: 0,
      target_id: 0,
      target_is_sun: false,
    };
    for (let i = 0; i < 10; i++) {
      expect(await callAsPlayer(page, "save_command_preset", [`preset ${i}`, req, "", false])).toBe("");
    }
    expect(await callAsPlayer(page, "save_command_preset", ["one too many", req, "", false])).toContain(
      "At most 10 presets"
    );
    // The cap counts distinct names, so overwriting one of the ten still works.
    expect(await callAsPlayer(page, "save_command_preset", ["preset 3", req, "", false])).toBe("");
    expect(
      (await querySqlAsOwner(`SELECT name FROM command_preset WHERE owner_id = x'${id}'`)).length
    ).toBe(10);

    expect(await callAsPlayer(page, "save_command_preset", ["   ", req, "", false])).toContain(
      "Name cannot be empty"
    );
    // The same gate `run_command` uses: a picked-target action with no target saves no
    // preset, so loading one can never hand the panel a query the server would reject.
    expect(
      await callAsPlayer(page, "save_command_preset", [
        "no target",
        { ...req, action: 8, action_value: 50 }, // A_SEND_PICKED_TARGET
        "",
        false,
      ])
    ).toContain("Pick a target");
  });

  // "Select on map" is applied by the browser, so it long travelled as a client-side
  // sentinel op of -1. Saving a preset put that on the wire into a u8, the server read 255
  // and refused the whole request, and the panel had already said "Saved as ..." — so the
  // save looked like a button that did nothing. It bit every subject, and black holes
  // hardest: it is their only action, so they could hold no preset at all.
  test("saves a Select-on-map preset on every subject", async ({ page }) => {
    const id = await enterWithSubscription(page);
    const rejections: string[] = [];
    page.on("pageerror", (e) => rejections.push(e.message));

    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("within_radius");

    for (const subject of ["Planets", "Suns", "Black holes", "Bases"]) {
      await panel(page).getByRole("tab", { name: subject, exact: true }).click();
      await panel(page).getByLabel("Action").selectOption("select_on_map");
      await panel(page).getByLabel("Preset name").fill(`map ${subject}`);
      await panel(page).getByRole("button", { name: "Save", exact: true }).click();
      await expect
        .poll(
          async () =>
            (await querySqlAsOwner(`SELECT name FROM command_preset WHERE owner_id = x'${id}'`)).flat(),
          { timeout: 15000 }
        )
        .toContain(`map ${subject}`);
    }
    expect(rejections, "the reducer was refused").toEqual([]);

    // And it comes back as what was saved, rather than being dropped as undecodable.
    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });
    await openPanel(page);
    const preset = panel(page).getByRole("button", { name: "map Black holes", exact: true });
    await expect(preset).toBeVisible({ timeout: 15000 });
    await preset.click();
    await expect(panel(page).getByLabel("Action")).toHaveValue("select_on_map");
    await expect(panel(page)).toContainText("within distance of a point");
  });

  // Save is gated on the whole query validating, so a bad operand kills it too. The reason
  // used to live only in the preview box at the foot of the panel, far below the button.
  test("says beside Save why Save is off", async ({ page }) => {
    await enterWithSubscription(page);

    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("within_radius");
    await panel(page).getByLabel("Preset name").fill("too far");

    const save = panel(page).getByRole("button", { name: "Save", exact: true });
    await expect(save).toBeEnabled();
    await expect(panel(page).getByTestId("cc-save-reason")).toHaveCount(0);

    await panel(page).getByLabel("within_radius distance").fill("2000000");
    await expect(save).toBeDisabled();
    await expect(panel(page).getByTestId("cc-save-reason")).toContainText("must be between");

    await panel(page).getByLabel("within_radius distance").fill("100");
    await expect(save).toBeEnabled();
    await expect(panel(page).getByTestId("cc-save-reason")).toHaveCount(0);
  });

  test("spreads sends across distinct unclaimed neighbours instead of piling onto one", async ({ page }) => {
    const id = await enterWithSubscription(page);

    // Four planets right next to home, all with the same huge garrison, so every one of
    // them clears the payload floor by a wide margin. `establish_home` guarantees at
    // least six unclaimed neighbours within a radius of 5 of every fresh spawn, and
    // `grant_planets` takes the ones nearest to home — so these four sit close enough
    // together that several of them would share the same single nearest unclaimed
    // planet if sends were not spread across targets.
    expect(await grantPlanets(id, 4, 5000)).toBe("");
    await expect
      .poll(
        async () =>
          (
            await querySql(
              `SELECT planet_id FROM planet WHERE owner_key = x'${id}' AND probe_count = 5000`
            )
          ).length,
        { timeout: 15000 }
      )
      .toBe(4);

    const home = await querySql(`SELECT home_x, home_y FROM player WHERE identity = x'${id}'`);
    const hx = Number(col(home[0], "home_x", 0));
    const hy = Number(col(home[0], "home_y", 1));

    // Every unclaimed planet close enough to matter, stripped down to a garrison of 1:
    // a single swarm from any of the four sources clears one on its own, so if two
    // sources still end up aimed at the same body, that is the bug and not a
    // coincidence of nobody having sent enough.
    const nearbyFilter =
      `owner_key = x'${UNOWNED_KEY}' ` +
      `AND position_x >= ${hx - 80} AND position_x <= ${hx + 80} ` +
      `AND position_y >= ${hy - 80} AND position_y <= ${hy + 80}`;
    const nearby = await querySql(`SELECT planet_id FROM planet WHERE ${nearbyFilter}`);
    expect(nearby.length).toBeGreaterThanOrEqual(4);
    expect(
      await execSql(`UPDATE planet SET probe_count = 1 WHERE ${nearbyFilter}`)
    ).toBe(true);

    // Filtered to just the four granted planets: home's own handful of starting probes
    // would add a fifth, less predictable, source.
    const err = await callAsPlayer(page, "run_command", [
      {
        subject: 0,
        filters: [{ op: 0, values: [4999] }],
        action: 9,
        action_value: 100,
        target_id: 0,
        target_is_sun: false,
      },
      "",
      false,
    ]);
    expect(err).toBe("");

    await expect
      .poll(
        async () => (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`)).length,
        { timeout: 15000 }
      )
      .toBe(4);

    const targets = await querySql(
      `SELECT target_planet_id FROM swarm WHERE owner_id = x'${id}'`
    );
    const targetIds = targets.map((r) => String(col(r, "target_planet_id", 0)));
    expect(new Set(targetIds).size).toBe(targetIds.length);
  });

  test("keeps piling onto one heavy neighbour instead of abandoning it", async ({ page }) => {
    const id = await enterWithSubscription(page);

    // One source, one heavy neighbour, two separate commands: the second Apply runs in
    // its own transaction with a brand-new candidate cache, so this is what proves the
    // ledger is re-derived from the swarm the first Apply actually left behind, not
    // carried in memory across the two calls.
    expect(await grantPlanets(id, 1, 5000)).toBe("");
    await expect
      .poll(
        async () => (await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`)).length,
        { timeout: 15000 }
      )
      .toBe(2);

    const owned = await querySql(
      `SELECT planet_id, position_x, position_y, probe_count FROM planet WHERE owner_key = x'${id}'`
    );
    const b = owned.find((r) => Number(col(r, "probe_count", 3)) >= 4000)!;
    const bId = Number(col(b, "planet_id", 0));
    const bx = Number(col(b, "position_x", 1));
    const by = Number(col(b, "position_y", 2));

    // Every unclaimed neighbour close enough to matter, not just the single nearest
    // one: two candidates can tie on distance, and the server's tie-break (lowest id)
    // need not agree with whichever one a test computes as "the" nearest. Setting them
    // all to the same crushing garrison sidesteps the tie-break entirely — whichever
    // one the server actually picks, it stays picked on both calls.
    const nearbyFilter =
      `owner_key = x'${UNOWNED_KEY}' ` +
      `AND position_x >= ${bx - 80} AND position_x <= ${bx + 80} ` +
      `AND position_y >= ${by - 80} AND position_y <= ${by + 80}`;
    expect((await querySql(`SELECT planet_id FROM planet WHERE ${nearbyFilter}`)).length).toBeGreaterThan(
      0
    );
    // Heavier than two sends of 5000 probes could ever cover, so neither Apply clears it.
    expect(await execSql(`UPDATE planet SET probe_count = 1000000 WHERE ${nearbyFilter}`)).toBe(true);

    const req = {
      subject: 0,
      filters: [{ op: 0, values: [4000] }],
      action: 9,
      action_value: 100,
      target_id: 0,
      target_is_sun: false,
    };
    expect(await callAsPlayer(page, "run_command", [req, "", false])).toBe("");
    await expect
      .poll(
        async () => (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`)).length,
        { timeout: 15000 }
      )
      .toBe(1);

    const first = await querySql(`SELECT target_planet_id, probe_count FROM swarm WHERE owner_id = x'${id}'`);
    const firstTarget = Number(col(first[0], "target_planet_id", 0));
    const firstProbes = Number(col(first[0], "probe_count", 1));

    // Refill B so it has something left to send a second time, then run the identical
    // command again. A launch from the same planet at the same target within seconds of
    // the first joins the swarm still in flight, so piling on shows as that one swarm
    // growing, not as a second one.
    expect(await execSql(`UPDATE planet SET probe_count = 5000 WHERE planet_id = ${bId}`)).toBe(true);
    expect(await callAsPlayer(page, "run_command", [req, "", false])).toBe("");
    await expect
      .poll(
        async () => {
          const rows = await querySql(`SELECT probe_count FROM swarm WHERE owner_id = x'${id}'`);
          return rows.reduce((sum, r) => sum + Number(col(r, "probe_count", 0)), 0);
        },
        { timeout: 15000 }
      )
      .toBeGreaterThan(firstProbes);

    const targets = await querySql(`SELECT target_planet_id FROM swarm WHERE owner_id = x'${id}'`);
    for (const r of targets) expect(Number(col(r, "target_planet_id", 0))).toBe(firstTarget);
  });

  test("looks past an unclaimed planet a swarm already in flight will take", async ({ page }) => {
    const id = await enterWithSubscription(page);

    // One granted planet (B) to run the actual command from, kept apart from the home
    // planet by garrison so a filter can pick out B alone.
    expect(await grantPlanets(id, 1, 5000)).toBe("");
    await expect
      .poll(
        async () => (await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`)).length,
        { timeout: 15000 }
      )
      .toBe(2);

    const owned = await querySql(
      `SELECT planet_id, position_x, position_y, probe_count FROM planet WHERE owner_key = x'${id}'`
    );
    const b = owned.find((r) => Number(col(r, "probe_count", 3)) >= 4000)!;
    const home = owned.find((r) => Number(col(r, "probe_count", 3)) < 4000)!;
    const bx = Number(col(b, "position_x", 1));
    const by = Number(col(b, "position_y", 2));
    const homeId = Number(col(home, "planet_id", 0));

    // The unclaimed planet nearest to B, dropped to a garrison a decoy swarm will
    // swamp on its own.
    const nearby = await querySql(
      `SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${UNOWNED_KEY}' ` +
        `AND position_x >= ${bx - 80} AND position_x <= ${bx + 80} ` +
        `AND position_y >= ${by - 80} AND position_y <= ${by + 80}`
    );
    expect(nearby.length).toBeGreaterThan(0);
    const nearest = nearby
      .map((r) => ({
        id: Number(col(r, "planet_id", 0)),
        d2: (Number(col(r, "position_x", 1)) - bx) ** 2 + (Number(col(r, "position_y", 2)) - by) ** 2,
      }))
      .sort((a, b2) => a.d2 - b2.d2)[0].id;
    expect(await execSql(`UPDATE planet SET probe_count = 5 WHERE planet_id = ${nearest}`)).toBe(true);

    // A real swarm, launched from home directly through `launch_swarm` rather than the
    // Command Center, carrying far more than the garrison it is aimed at. It is still
    // in flight (travel takes tens of seconds even at rim speed) for the rest of this
    // test, which is what "already in flight" means here.
    expect(await execSql(`UPDATE planet SET probe_count = 3000 WHERE planet_id = ${homeId}`)).toBe(true);
    expect(await callAsPlayer(page, "launch_swarm", [homeId, nearest, 1000])).toBe("");

    // Only B: a probes-above filter that home's bumped garrison does not clear.
    const err = await callAsPlayer(page, "run_command", [
      {
        subject: 0,
        filters: [{ op: 0, values: [4000] }],
        action: 9,
        action_value: 100,
        target_id: 0,
        target_is_sun: false,
      },
      "",
      false,
    ]);
    expect(err).toBe("");

    const bSwarmQuery =
      `SELECT target_planet_id FROM swarm WHERE owner_id = x'${id}' ` +
      `AND source_x = ${bx} AND source_y = ${by}`;
    await expect
      .poll(async () => (await querySql(bSwarmQuery)).length, { timeout: 15000 })
      .toBeGreaterThan(0);
    const bSwarm = await querySql(bSwarmQuery);
    expect(Number(col(bSwarm[0], "target_planet_id", 0))).not.toBe(nearest);
  });

  test("spreads sun sends the same way, across distinct unclaimed suns", async ({ page }) => {
    const id = await enterWithSubscription(page);

    // Same shape as the planet spread test, but for A_SEND_NEAREST_NEUTRAL_SUN (10):
    // several source planets clustered near home, each with far more probes than a
    // single super-probe conversion needs.
    expect(await grantPlanets(id, 4, 5000)).toBe("");
    await expect
      .poll(
        async () => (await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`)).length,
        { timeout: 15000 }
      )
      .toBe(5);

    const galaxy = await querySql(`SELECT galaxy_id FROM planet WHERE owner_key = x'${id}' LIMIT 1`);
    const galaxyId = col(galaxy[0], "galaxy_id", 0);

    // Every unclaimed sun in the galaxy, dropped to one super-probe: a single planet's
    // send converts 5000 probes into 50 super-probes at the base 100:1 rate, which
    // clears that on its own. A galaxy holds on the order of 150 suns, so this is a
    // small, cheap update, not a table scan of planets.
    expect(
      await execSql(
        `UPDATE sun2 SET probe_count = 1 WHERE galaxy_id = ${galaxyId} AND owner_key = x'${UNOWNED_KEY}'`
      )
    ).toBe(true);
    const unclaimedSuns = await querySql(
      `SELECT sun_id FROM sun2 WHERE galaxy_id = ${galaxyId} AND owner_key = x'${UNOWNED_KEY}'`
    );
    expect(unclaimedSuns.length).toBeGreaterThanOrEqual(4);

    const err = await callAsPlayer(page, "run_command", [
      {
        subject: 0,
        filters: [{ op: 0, values: [4000] }],
        action: 10,
        action_value: 100,
        target_id: 0,
        target_is_sun: false,
      },
      "",
      false,
    ]);
    expect(err).toBe("");

    await expect
      .poll(
        async () =>
          (
            await querySql(
              `SELECT swarm_id FROM swarm WHERE owner_id = x'${id}' AND target_sun_id != 0`
            )
          ).length,
        { timeout: 15000 }
      )
      .toBe(4);

    const targets = await querySql(
      `SELECT target_sun_id FROM swarm WHERE owner_id = x'${id}' AND target_sun_id != 0`
    );
    const targetIds = targets.map((r) => Number(col(r, "target_sun_id", 0)));
    expect(new Set(targetIds).size).toBe(targetIds.length);
  });

  // ── Schedules ──

  /** Save the query on screen under `name` and return the preset's id once it has landed. */
  async function savePresetNamed(page: Page, id: string, name: string): Promise<number> {
    await panel(page).getByLabel("Preset name").fill(name);
    await panel(page).getByRole("button", { name: "Save", exact: true }).click();
    let presetId = 0;
    await expect
      .poll(
        async () => {
          const rows = await querySqlAsOwner(`SELECT preset_id, name FROM command_preset WHERE owner_id = x'${id}'`);
          const row = rows.find((r) => col(r, "name", 1) === name);
          presetId = row ? Number(col(row, "preset_id", 0)) : 0;
          return presetId;
        },
        { timeout: 15000 }
      )
      .toBeGreaterThan(0);
    return presetId;
  }

  /** The timer rows behind one preset. Private table, so the owner token reads it. */
  async function timersOf(presetId: number): Promise<unknown[]> {
    return querySqlAsOwner(`SELECT scheduled_at FROM command_schedule2 WHERE preset_id = ${presetId}`);
  }

  async function presetRow(id: string, presetId: number) {
    const rows = await querySqlAsOwner(
      `SELECT interval_minutes, last_run_status, last_run_changed FROM command_preset WHERE preset_id = ${presetId} AND owner_id = x'${id}'`
    );
    expect(rows).toHaveLength(1);
    return {
      interval: Number(col(rows[0], "interval_minutes", 0)),
      status: Number(col(rows[0], "last_run_status", 1)),
      changed: Number(col(rows[0], "last_run_changed", 2)),
    };
  }

  const scheduleLine = (page: Page) => panel(page).getByTestId("cc-preset-schedule");

  /** Schedule the default query (set auto-upgrade, no filters) every 15 minutes. */
  async function scheduleDefault(page: Page, id: string): Promise<number> {
    const presetId = await savePresetNamed(page, id, "Nightly");
    await expect(scheduleLine(page)).toHaveAttribute("data-interval", "0", { timeout: 15000 });
    await panel(page).getByLabel("Minutes between runs of Nightly").fill("15");
    await panel(page).getByRole("button", { name: "Schedule Nightly" }).click();
    await expect(scheduleLine(page)).toHaveAttribute("data-interval", "15", { timeout: 15000 });
    return presetId;
  }

  test("runs a scheduled preset on the server and charges it like Apply", async ({ page }) => {
    const id = await enterWithSubscription(page);
    const owned = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
    expect(owned.length).toBeGreaterThan(0);

    const presetId = await scheduleDefault(page, id);
    await expect(scheduleLine(page)).toContainText("Every 15 min");
    // The countdown to the next run ticks by the second rather than sitting still.
    const countdown = scheduleLine(page).getByText(/next in/);
    const before = await countdown.textContent();
    await expect(countdown).not.toHaveText(before ?? "", { timeout: 5000 });

    // One timer, fifteen minutes long, and arming it ran nothing: the first run is one
    // interval out.
    const timers = await timersOf(presetId);
    expect(timers).toHaveLength(1);
    expect(scheduleAtMs(col(timers[0], "scheduled_at", 0))).toBe(15 * 60_000);
    expect(
      (await querySqlAsOwner(`SELECT planet_id FROM upgrade_automation WHERE owner_id = x'${id}'`)).length
    ).toBe(0);

    // Fire it the way the scheduler would.
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect
      .poll(
        async () =>
          (await querySqlAsOwner(`SELECT planet_id FROM upgrade_automation WHERE owner_id = x'${id}'`)).length,
        { timeout: 15000 }
      )
      .toBe(owned.length);
    await expect(scheduleLine(page)).toHaveAttribute("data-status", "1", { timeout: 15000 });
    await expect(panel(page).getByTestId("cc-preset-schedule-status")).toContainText(
      `${owned.length} changed`
    );

    // Priced per changed planet, the same 1 CPU each Apply charges, and logged the same way.
    const cpu = await querySqlAsOwner(`SELECT cpu FROM player_private WHERE identity = x'${id}'`);
    expect(Number(col(cpu[0], "cpu", 0))).toBe(30000 - owned.length);
    const logs = await querySqlAsOwner(`SELECT log_type FROM game_log2 WHERE player_id = x'${id}'`);
    expect(logs.filter((r) => col(r, "log_type", 0) === "command")).toHaveLength(1);

    // The timer survives the run.
    expect(await timersOf(presetId)).toHaveLength(1);
  });

  test("skips a scheduled run the pool cannot cover, and one without a subscription", async ({ page }) => {
    const id = await enterWithSubscription(page);
    const presetId = await scheduleDefault(page, id);

    // Empty pool: the run is skipped whole rather than shortened, and the timer stays.
    expect(
      await execSql(`UPDATE player_private SET cpu = 0, cpu_tick_ms = ${Date.now()} WHERE identity = x'${id}'`)
    ).toBe(true);
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect(scheduleLine(page)).toHaveAttribute("data-status", "2", { timeout: 15000 });
    await expect(panel(page).getByTestId("cc-preset-schedule-status")).toContainText("not enough CPU");
    expect(
      (await querySqlAsOwner(`SELECT planet_id FROM upgrade_automation WHERE owner_id = x'${id}'`)).length
    ).toBe(0);
    expect(await timersOf(presetId)).toHaveLength(1);

    // Lapsed rent: skipped as well, and the schedule is kept so it resumes on renewal.
    // The panel hides its presets while unrented, so the row is read from the server.
    expect(await execSql(`DELETE FROM feature_subscription WHERE player_id = x'${id}'`)).toBe(true);
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(async () => (await presetRow(id, presetId)).status, { timeout: 15000 }).toBe(3);
    expect((await presetRow(id, presetId)).interval).toBe(15);
    expect(await timersOf(presetId)).toHaveLength(1);
  });

  // ── Partial execution ──

  /** Set the pool to `cpu` and stamp it an hour ahead, so no regen accrues during the test:
   *  a tick in the future elapses as zero on both sides. */
  async function freezeCpu(id: string, cpu: number): Promise<void> {
    expect(
      await execSql(
        `UPDATE player_private SET cpu = ${cpu}, cpu_tick_ms = ${Date.now() + 3_600_000} WHERE identity = x'${id}'`
      )
    ).toBe(true);
  }

  async function cpuOf(id: string): Promise<number> {
    const rows = await querySqlAsOwner(`SELECT cpu FROM player_private WHERE identity = x'${id}'`);
    return Number(col(rows[0], "cpu", 0));
  }

  async function autoUpgradedIds(id: string): Promise<number[]> {
    const rows = await querySqlAsOwner(`SELECT planet_id FROM upgrade_automation WHERE owner_id = x'${id}'`);
    return rows.map((r) => Number(col(r, "planet_id", 0))).sort((a, b) => a - b);
  }

  async function ownedIds(id: string): Promise<number[]> {
    const rows = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
    return rows.map((r) => Number(col(r, "planet_id", 0))).sort((a, b) => a - b);
  }

  /** The newest Command Center summary, as [key, subject, changed, matched, skipped?]. */
  async function lastCommandLog(id: string): Promise<string[]> {
    const rows = await querySqlAsOwner(
      `SELECT log_id, log_type, detail FROM game_log2 WHERE player_id = x'${id}'`
    );
    const commands = rows
      .filter((r) => col(r, "log_type", 1) === "command")
      .sort((a, b) => Number(col(b, "log_id", 0)) - Number(col(a, "log_id", 0)));
    if (commands.length === 0) return [];
    return String(col(commands[0], "detail", 2)).replace("\u0001", "").split("\u001f");
  }

  /** Enough planets that a small pool covers some of them and not the rest. */
  async function enterWithFivePlanets(page: Page): Promise<{ id: string; owned: number[] }> {
    const id = await enterWithSubscription(page);
    expect(await grantPlanets(id, 5, 10)).toBe("");
    let owned: number[] = [];
    await expect
      .poll(async () => (owned = await ownedIds(id)).length, { timeout: 15000 })
      .toBeGreaterThanOrEqual(5);
    return { id, owned };
  }

  test("runs part of a command the pool cannot cover when partial execution is allowed", async ({ page }) => {
    const { id, owned } = await enterWithFivePlanets(page);
    const apply = panel(page).getByRole("button", { name: "Apply" });
    const short = panel(page).getByTestId("cc-cpu-short");
    const allow = panel(page).getByTestId("cc-allow-partial");

    // A pool that cannot pay for one change refuses even a partial run.
    await freezeCpu(id, 0);
    await allow.check();
    await expect(short).toContainText("Not enough CPU", { timeout: 15000 });
    await expect(apply).toBeDisabled();
    const req = { subject: 0, filters: [], action: 0, action_value: 0, target_id: 0, target_is_sun: false };
    expect(await callAsPlayer(page, "run_command", [req, "", true])).toContain(
      "Not enough CPU: 1 needed, 0 available"
    );

    // Three CPU at one a planet: all or nothing refuses, partial runs on three.
    await freezeCpu(id, 3);
    await allow.uncheck();
    await expect(short).toContainText(`Not enough CPU: ${owned.length} needed, 3 available`, {
      timeout: 15000,
    });
    await expect(apply).toBeDisabled();
    expect(await callAsPlayer(page, "run_command", [req, "", false])).toContain("Not enough CPU");

    await allow.check();
    await expect(short).toContainText(`Runs on 3 of ${owned.length} planets`);
    await expect(apply).toBeEnabled();
    await apply.click();

    // Apply starts from the first body, so the three lowest ids are the ones reached.
    await expect.poll(() => autoUpgradedIds(id), { timeout: 15000 }).toEqual(owned.slice(0, 3));
    expect(await cpuOf(id)).toBe(0);
    await expect.poll(() => lastCommandLog(id), { timeout: 15000 }).toEqual([
      "log.commandOutOfCpu", "planet", "3", "3",
    ]);
  });

  test("saves partial execution with a preset and restores it on load", async ({ page }) => {
    const id = await enterWithSubscription(page);
    const allow = panel(page).getByTestId("cc-allow-partial");

    await allow.check();
    const presetId = await savePresetNamed(page, id, "Partial");
    const allowPartialOf = async () => {
      const rows = await querySqlAsOwner(`SELECT allow_partial FROM command_preset WHERE preset_id = ${presetId}`);
      return col(rows[0], "allow_partial", 0);
    };
    await expect.poll(allowPartialOf, { timeout: 15000 }).toBe(true);
    await expect(panel(page).getByTestId("cc-preset-partial")).toHaveText("partial");

    await allow.uncheck();
    await panel(page).getByRole("button", { name: "Partial", exact: true }).click();
    await expect(allow).toBeChecked();

    // Saving over the name with the box clear turns it off again.
    await allow.uncheck();
    await savePresetNamed(page, id, "Partial");
    await expect.poll(allowPartialOf, { timeout: 15000 }).toBe(false);
    await expect(panel(page).getByTestId("cc-preset-partial")).toHaveCount(0);
  });

  test("a partial scheduled preset continues where its last run stopped", async ({ page }) => {
    const { id, owned } = await enterWithFivePlanets(page);
    await panel(page).getByTestId("cc-allow-partial").check();
    const presetId = await scheduleDefault(page, id);
    const cursorOf = async () => {
      const rows = await querySqlAsOwner(`SELECT resume_cursor FROM command_preset WHERE preset_id = ${presetId}`);
      return Number(col(rows[0], "resume_cursor", 0));
    };

    // Two CPU: the first two planets, then the pool is empty and the run stops there.
    await freezeCpu(id, 2);
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(() => autoUpgradedIds(id), { timeout: 15000 }).toEqual(owned.slice(0, 2));
    await expect(scheduleLine(page)).toHaveAttribute("data-status", "6", { timeout: 15000 });
    await expect(panel(page).getByTestId("cc-preset-schedule-status")).toContainText(
      "2 changed, stopped when CPU ran out"
    );
    expect(await cursorOf()).toBe(owned[1]);

    // The next fire starts after the second planet. Starting over would have matched the
    // two already flagged as well, so `matched` is what shows where it began.
    await freezeCpu(id, 2);
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(() => autoUpgradedIds(id), { timeout: 15000 }).toEqual(owned.slice(0, 4));
    await expect.poll(() => lastCommandLog(id), { timeout: 15000 }).toEqual([
      "log.commandOutOfCpu", "planet", "2", "2",
    ]);
    expect(await cursorOf()).toBe(owned[3]);

    // Plenty of CPU: it reaches the end, reports a full run, and the next one starts over.
    await freezeCpu(id, 30000);
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(() => autoUpgradedIds(id), { timeout: 15000 }).toEqual(owned);
    const rest = String(owned.length - 4);
    await expect.poll(() => lastCommandLog(id), { timeout: 15000 }).toEqual([
      "log.command", "planet", rest, rest,
    ]);
    await expect(scheduleLine(page)).toHaveAttribute("data-status", "1", { timeout: 15000 });
    expect(await cursorOf()).toBe(0);
  });

  // ── Pricing by target owner ──

  test("charges the hostile rate per body sent at another player's planet, and 1 at your own", async ({ page, browser }) => {
    const victimContext = await browser.newContext();
    const victimPage = await victimContext.newPage();
    await enterGame(victimPage, { freshIdentity: true });
    const victimId = await identityOf(victimPage);
    expect(victimId).not.toBe("");
    let victimPlanets: unknown[] = [];
    await expect
      .poll(async () => (victimPlanets = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${victimId}'`)).length, { timeout: 15000 })
      .toBeGreaterThan(0);
    const victimPlanet = Number(col(victimPlanets[0], "planet_id", 0));

    const { id, owned } = await enterWithFivePlanets(page);
    const send = (target: number) => ({
      subject: 0, filters: [], action: 8, action_value: 50, target_id: target, target_is_sun: false,
    });
    const launchedAt = async (target: number) =>
      (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}' AND target_planet_id = ${target}`)).length;

    // At one of your own planets: one CPU per planet that sends.
    await execSql(`UPDATE planet SET probe_count = 5000 WHERE owner_key = x'${id}'`);
    await freezeCpu(id, 30000);
    expect(await callAsPlayer(page, "run_command", [send(owned[0]), "", false])).toBe("");
    await expect.poll(() => launchedAt(owned[0]), { timeout: 15000 }).toBeGreaterThan(0);
    const ownSends = await launchedAt(owned[0]);
    expect(30000 - (await cpuOf(id))).toBe(ownSends);

    // At another player's planet: the hostile rate for every planet that sends.
    await execSql(`UPDATE planet SET probe_count = 5000 WHERE owner_key = x'${id}'`);
    await freezeCpu(id, 30000);
    expect(await callAsPlayer(page, "run_command", [send(victimPlanet), "", false])).toBe("");
    await expect.poll(() => launchedAt(victimPlanet), { timeout: 15000 }).toBeGreaterThan(0);
    const hostileSends = await launchedAt(victimPlanet);
    expect(30000 - (await cpuOf(id))).toBe(180 * hostileSends);

    // A pool short of one hostile change refuses the run, partial or not.
    await execSql(`UPDATE planet SET probe_count = 5000 WHERE owner_key = x'${id}'`);
    await freezeCpu(id, 179);
    expect(await callAsPlayer(page, "run_command", [send(victimPlanet), "", true])).toContain(
      "Not enough CPU: 180 needed, 179 available"
    );
    await victimContext.close();
  });

  // ── CPU regen boost ──

  const BOOST_CPU_REGEN = 0;

  async function creditsOf(id: string): Promise<number> {
    const rows = await querySqlAsOwner(`SELECT credits FROM player_private WHERE identity = x'${id}'`);
    return Number(col(rows[0], "credits", 0));
  }

  /** The boost row's expiry in ms, or 0 when there is none. */
  async function boostExpiryMs(id: string): Promise<number> {
    const rows = await querySqlAsOwner(
      `SELECT expires_ms FROM player_boost WHERE player_id = x'${id}' AND kind = ${BOOST_CPU_REGEN}`
    );
    return rows.length === 0 ? 0 : Number(col(rows[0], "expires_ms", 0));
  }

  test("buys a CPU regen boost that doubles regen for a day, and extends it", async ({ page }) => {
    const id = await enterWithSubscription(page);
    const before = await creditsOf(id);
    // A pool below full, so the rate is on screen.
    expect(
      await execSql(`UPDATE player_private SET cpu = 0, cpu_tick_ms = ${Date.now()} WHERE identity = x'${id}'`)
    ).toBe(true);
    await expect(panel(page).getByTestId("cc-cpu-rate")).toHaveText("+120/min", { timeout: 15000 });
    await expect(panel(page).getByTestId("cc-cpu-boost")).toHaveCount(0);

    const buy = panel(page).getByTestId("cc-buy-boost");
    await expect(buy).toHaveText("Regen x2 for 24 h · 20 credits");
    await buy.click();
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect.poll(() => creditsOf(id), { timeout: 15000 }).toBe(before - 20);
    const firstExpiry = await boostExpiryMs(id);
    expect(Math.abs(firstExpiry - (Date.now() + 24 * 3_600_000))).toBeLessThan(60_000);
    await expect(panel(page).getByTestId("cc-cpu-boost")).toContainText("Regen x2");
    await expect(panel(page).getByTestId("cc-cpu-rate")).toHaveText("+240/min");
    await expect(buy).toHaveText("Extend 24 h · 20 credits");

    // Ten seconds of boosted regen. Buying again writes the pool as of now, which is how
    // the server's own number becomes readable: about 40, where the base rate gives 20.
    expect(
      await execSql(
        `UPDATE player_private SET cpu = 0, cpu_tick_ms = ${Date.now() - 10_000} WHERE identity = x'${id}'`
      )
    ).toBe(true);
    expect(await callAsPlayer(page, "buy_boost", [BOOST_CPU_REGEN])).toBe("");
    const pool = await cpuOf(id);
    expect(pool).toBeGreaterThanOrEqual(40);
    expect(pool).toBeLessThan(60);

    // Another day on top of the running one, and still x2.
    expect(Math.abs((await boostExpiryMs(id)) - firstExpiry - 24 * 3_600_000)).toBeLessThan(5_000);
    expect(await creditsOf(id)).toBe(before - 40);
    await expect(panel(page).getByTestId("cc-cpu-rate")).toHaveText("+240/min");
  });

  test("an ended boost regens at the base rate again", async ({ page }) => {
    const id = await enterWithSubscription(page);
    expect(await callAsPlayer(page, "buy_boost", [BOOST_CPU_REGEN])).toBe("");
    expect(
      await execSql(`UPDATE player_private SET cpu = 0, cpu_tick_ms = ${Date.now()} WHERE identity = x'${id}'`)
    ).toBe(true);
    await expect(panel(page).getByTestId("cc-cpu-boost")).toBeVisible({ timeout: 15000 });
    await expect(panel(page).getByTestId("cc-cpu-rate")).toHaveText("+240/min");

    expect(
      await execSql(
        `UPDATE player_boost SET expires_ms = ${Date.now() - 1_000} WHERE player_id = x'${id}'`
      )
    ).toBe(true);
    await expect(panel(page).getByTestId("cc-cpu-boost")).toHaveCount(0, { timeout: 15000 });
    await expect(panel(page).getByTestId("cc-cpu-rate")).toHaveText("+120/min");
    await expect(panel(page).getByTestId("cc-buy-boost")).toHaveText("Regen x2 for 24 h · 20 credits");
  });

  test("refuses a boost without the rent, without the credits, or of an unknown kind", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await makePayingPlayer(page);

    // No Command Center yet: the boost has nothing to act on.
    expect(await callAsPlayer(page, "buy_boost", [BOOST_CPU_REGEN])).not.toBe("");
    expect(await creditsOf(id)).toBe(1000);

    expect(await callAsPlayer(page, "buy_command_center", [1])).toBe("");
    expect(await callAsPlayer(page, "buy_boost", [200])).toContain("Unknown boost");

    expect(await execSql(`UPDATE player_private SET credits = 19 WHERE identity = x'${id}'`)).toBe(true);
    expect(await callAsPlayer(page, "buy_boost", [BOOST_CPU_REGEN])).toContain("Not enough credits");
    expect(await boostExpiryMs(id)).toBe(0);
    await openPanel(page);
    await expect(panel(page).getByTestId("cc-buy-boost")).toBeDisabled({ timeout: 15000 });
  });

  test("stopping, deleting or replacing a scheduled preset ends its timer", async ({ page }) => {
    const id = await enterWithSubscription(page);
    const presetId = await scheduleDefault(page, id);

    await panel(page).getByRole("button", { name: "Stop the schedule of Nightly" }).click();
    await expect(scheduleLine(page)).toHaveAttribute("data-interval", "0", { timeout: 15000 });
    await expect.poll(async () => (await timersOf(presetId)).length, { timeout: 15000 }).toBe(0);

    // Re-arm, then overwrite the preset with a browser-only action: the timer goes and
    // the row offers no schedule at all.
    await panel(page).getByLabel("Minutes between runs of Nightly").fill("60");
    await panel(page).getByRole("button", { name: "Schedule Nightly" }).click();
    await expect(scheduleLine(page)).toHaveAttribute("data-interval", "60", { timeout: 15000 });
    await panel(page).getByLabel("Action").selectOption("select_on_map");
    await panel(page).getByLabel("Preset name").fill("Nightly");
    await panel(page).getByRole("button", { name: "Save", exact: true }).click();
    await expect(scheduleLine(page)).toHaveCount(0, { timeout: 15000 });
    await expect.poll(async () => (await timersOf(presetId)).length, { timeout: 15000 }).toBe(0);
    expect((await presetRow(id, presetId)).interval).toBe(0);

    // A browser-only preset cannot be scheduled by hand either.
    const err = await callAsPlayer(page, "schedule_command_preset", [presetId, 15]);
    expect(err).toContain("browser");

    // Back to a runnable action, arm it, delete it: the timer goes with the preset.
    // Saving clears the name field, so it is filled again.
    await panel(page).getByLabel("Action").selectOption("set_upgrade_auto");
    await panel(page).getByLabel("Preset name").fill("Nightly");
    await panel(page).getByRole("button", { name: "Save", exact: true }).click();
    await expect(scheduleLine(page)).toHaveAttribute("data-interval", "0", { timeout: 15000 });
    await panel(page).getByLabel("Minutes between runs of Nightly").fill("15");
    await panel(page).getByRole("button", { name: "Schedule Nightly" }).click();
    await expect(scheduleLine(page)).toHaveAttribute("data-interval", "15", { timeout: 15000 });
    await panel(page).getByRole("button", { name: "Delete Nightly" }).click();
    // Deleting asks first; the preset survives until the dialog is confirmed.
    await page.getByTestId("confirm-dialog").getByRole("button", { name: "Delete" }).click();
    await expect(scheduleLine(page)).toHaveCount(0, { timeout: 15000 });
    await expect.poll(async () => (await timersOf(presetId)).length, { timeout: 15000 }).toBe(0);
  });

  // ── Watches ──

  async function watchLogCount(id: string): Promise<number> {
    const rows = await querySqlAsOwner(`SELECT log_type FROM game_log2 WHERE player_id = x'${id}'`);
    return rows.filter((r) => col(r, "log_type", 0) === "watch").length;
  }

  test("a watch alerts once when its condition holds, then stays quiet for the dedup window", async ({ page }) => {
    const id = await enterWithSubscription(page);
    await freezeCpu(id, 1000);

    // A watch has no Apply: it is saved and scheduled, and costs a flat price per check.
    await panel(page).getByLabel("Action").selectOption("notify");
    await expect(panel(page).getByLabel("matches at least")).toHaveValue("1");
    await expect(panel(page).getByRole("button", { name: "Apply" })).toHaveCount(0);
    await expect(panel(page).getByTestId("cc-watch-cost")).toHaveText("10 CPU per check");

    // No filters: every planet matches, so the condition holds from the first check.
    const presetId = await savePresetNamed(page, id, "Alarm");
    await panel(page).getByLabel("Minutes between runs of Alarm").fill("15");
    await panel(page).getByRole("button", { name: "Schedule Alarm" }).click();
    await expect(scheduleLine(page)).toHaveAttribute("data-interval", "15", { timeout: 15000 });

    // First check: one alert, priced at the flat rate.
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(() => watchLogCount(id), { timeout: 15000 }).toBe(1);
    expect(await cpuOf(id)).toBe(990);
    await expect(panel(page).getByTestId("cc-preset-schedule-status")).toContainText("1 or more matched", {
      timeout: 15000,
    });
    await expect(panel(page).getByTestId("cc-preset-watch-alert")).toContainText("Silent for another");

    // Still holding: checked and charged, but silent.
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(() => cpuOf(id), { timeout: 15000 }).toBe(980);
    expect(await watchLogCount(id)).toBe(1);

    // The condition drops and rises again inside the window: still silent.
    expect(await execSql(`UPDATE command_preset SET watch_active = false WHERE preset_id = ${presetId}`)).toBe(true);
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(() => cpuOf(id), { timeout: 15000 }).toBe(970);
    expect(await watchLogCount(id)).toBe(1);

    // The same rise after the window has passed alerts again.
    const longAgo = Date.now() - 7 * 3_600_000;
    expect(
      await execSql(
        `UPDATE command_preset SET watch_active = false, watch_last_alert_ms = ${longAgo} WHERE preset_id = ${presetId}`
      )
    ).toBe(true);
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(() => watchLogCount(id), { timeout: 15000 }).toBe(2);
  });

  test("a watch on an empty pool is skipped without changing what it remembers", async ({ page }) => {
    const id = await enterWithSubscription(page);
    await panel(page).getByLabel("Action").selectOption("notify");
    const presetId = await savePresetNamed(page, id, "Broke");
    expect(await callAsPlayer(page, "schedule_command_preset", [presetId, 15])).toBe("");
    await freezeCpu(id, 5);
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(async () => (await presetRow(id, presetId)).status, { timeout: 15000 }).toBe(2);
    expect(await watchLogCount(id)).toBe(0);
    expect(await cpuOf(id)).toBe(5);
  });

  async function outboxCount(id: string): Promise<number> {
    return (await querySqlAsOwner(`SELECT id FROM watch_email_outbox WHERE player_id = x'${id}'`)).length;
  }

  /** Save and schedule an every-planet watch named `name`, and return its id. */
  async function armWatch(page: Page, id: string, name: string): Promise<number> {
    await panel(page).getByLabel("Action").selectOption("notify");
    const presetId = await savePresetNamed(page, id, name);
    expect(await callAsPlayer(page, "schedule_command_preset", [presetId, 15])).toBe("");
    return presetId;
  }

  test("a watch with email on queues one mail per alert, within the daily quota", async ({ page }) => {
    const id = await enterWithSubscription(page);
    const presetId = await armWatch(page, id, "Mailer");

    // No address on file: the box can be ticked only once one is.
    const box = panel(page).getByTestId("cc-preset-watch-email");
    expect(await callAsPlayer(page, "set_preset_watch_email", [presetId, true])).toContain("Verify");
    expect(await execSql(`INSERT INTO player_email2 (identity, email) VALUES (x'${id}', 'w${Date.now()}@example.test')`)).toBe(true);
    // Controlled by the preset row, so it flips once the server has the change.
    await box.click();
    await expect(box).toBeChecked({ timeout: 15000 });
    await expect.poll(async () => {
      const rows = await querySqlAsOwner(`SELECT watch_email FROM command_preset WHERE preset_id = ${presetId}`);
      return col(rows[0], "watch_email", 0);
    }, { timeout: 15000 }).toBe(true);

    // The alert queues a mail; the web server (no mail key here) takes it off the queue.
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(() => watchLogCount(id), { timeout: 15000 }).toBe(1);
    const quota = await querySqlAsOwner(`SELECT sent FROM watch_email_quota WHERE player_id = x'${id}'`);
    expect(Number(col(quota[0], "sent", 0))).toBe(1);
    await expect.poll(() => outboxCount(id), { timeout: 30000 }).toBe(0);

    // Today's quota used up: the next alert still logs, and queues nothing.
    expect(await execSql(`UPDATE watch_email_quota SET sent = ${WATCH_EMAIL_MAX_PER_DAY} WHERE player_id = x'${id}'`)).toBe(true);
    expect(await execSql(`UPDATE command_preset SET watch_active = false, watch_last_alert_ms = 1 WHERE preset_id = ${presetId}`)).toBe(true);
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(() => watchLogCount(id), { timeout: 15000 }).toBe(2);
    expect(await outboxCount(id)).toBe(0);
    const after = await querySqlAsOwner(`SELECT sent FROM watch_email_quota WHERE player_id = x'${id}'`);
    expect(Number(col(after[0], "sent", 0))).toBe(WATCH_EMAIL_MAX_PER_DAY);
  });

  test("the link in a watch email turns that watch's email off", async ({ page, request }) => {
    const id = await enterWithSubscription(page);
    const presetId = await armWatch(page, id, "Linked");
    expect(await execSql(`INSERT INTO player_email2 (identity, email) VALUES (x'${id}', 'l${Date.now()}@example.test')`)).toBe(true);
    expect(await callAsPlayer(page, "set_preset_watch_email", [presetId, true])).toBe("");

    const secret = process.env.UNSUBSCRIBE_SECRET || "test-unsubscribe-secret";
    const token = signToken(secret, watchEmailPayload(BigInt(presetId), id));
    // The GET only asks; the POST is what turns it off.
    const ask = await request.get(`${EXPRESS}/api/watch-email-off?token=${token}`);
    expect(ask.status(), await ask.text()).toBe(200);
    expect(await ask.text()).toContain("Stop emails");
    const forged = await request.post(`${EXPRESS}/api/watch-email-off?token=${token}x`);
    expect(forged.status()).toBe(400);
    const off = await request.post(`${EXPRESS}/api/watch-email-off?token=${token}`);
    expect(off.status()).toBe(200);
    await expect(panel(page).getByTestId("cc-preset-watch-email")).not.toBeChecked({ timeout: 15000 });
  });

  // ── Triggers ──

  /** A second player ten cells from `targetId`, with a planet to launch from. */
  async function enemyNear(browser: import("@playwright/test").Browser, targetId: number) {
    const target = await querySql(`SELECT position_x, position_y, galaxy_id FROM planet WHERE planet_id = ${targetId}`);
    const tx = Number(col(target[0], "position_x", 0));
    const ty = Number(col(target[0], "position_y", 1));
    const galaxyId = Number(col(target[0], "galaxy_id", 2));
    const context = await browser.newContext();
    const enemy = await context.newPage();
    await enterGame(enemy, { freshIdentity: true });
    const enemyHex = await identityOf(enemy);
    const before = new Set((await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${enemyHex}'`)).map((r) => Number(col(r, "planet_id", 0))));
    expect(await execSql(`UPDATE player SET home_x = ${tx + 10}, home_y = ${ty} WHERE identity = x'${enemyHex}'`)).toBe(true);
    expect(await callAsOwner("grant_planets", [enemyHex, 2, 10_000])).toBe("");
    const after = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${enemyHex}'`);
    const sources = after.map((r) => Number(col(r, "planet_id", 0))).filter((x) => !before.has(x));
    expect(sources.length, "the enemy was granted too little").toBeGreaterThanOrEqual(2);
    // A fresh player may spawn in another galaxy, and a launch across a border into a galaxy
    // still in its grace period is refused. Moved into the target's galaxy, it is a local raid.
    for (const src of sources) {
      expect(await execSql(`UPDATE planet SET galaxy_id = ${galaxyId} WHERE planet_id = ${src}`)).toBe(true);
    }
    // Each launch from its own planet, so the second is a swarm of its own, not one that
    // joins the first in flight.
    let next = 0;
    return {
      launch: async () => expect(await callAsPlayer(enemy, "launch_swarm", [sources[next++], targetId, 500])).toBe(""),
      close: () => context.close(),
    };
  }

  async function armedFires(presetId: number): Promise<number> {
    return (await querySqlAsOwner(`SELECT scheduled_id FROM command_trigger_fire WHERE preset_id = ${presetId}`)).length;
  }

  test("a trigger runs once on a hostile launch, then ignores the next one during its cooldown", async ({ page, browser }) => {
    const { id, owned } = await enterWithFivePlanets(page);
    await execSql(`UPDATE planet SET probe_count = 1000 WHERE owner_key = x'${id}'`);
    const targetId = owned[0];

    // Only a trigger can aim at the event's body: no Apply, no timer.
    await panel(page).getByLabel("Action").selectOption("send_trigger_target");
    await expect(panel(page).getByTestId("cc-trigger-only")).toBeVisible();
    await expect(panel(page).getByRole("button", { name: "Apply" })).toBeDisabled();
    const presetId = await savePresetNamed(page, id, "Defend");
    await expect(panel(page).getByLabel("Minutes between runs of Defend")).toHaveCount(0);
    expect(await callAsPlayer(page, "schedule_command_preset", [presetId, 15])).toContain("trigger");
    await panel(page).getByLabel("When Defend runs").selectOption(String(1));
    await expect.poll(async () => {
      const rows = await querySqlAsOwner(`SELECT trigger_kind FROM command_preset WHERE preset_id = ${presetId}`);
      return Number(col(rows[0], "trigger_kind", 0));
    }, { timeout: 15000 }).toBe(1);

    // The launch is logged as incoming and arms the trigger once.
    const enemy = await enemyNear(browser, targetId);
    await enemy.launch();
    await expect.poll(() => armedFires(presetId), { timeout: 15000 }).toBe(1);

    // Fire it now rather than after the delay: the other planets send at the attacked one.
    expect(await callAsOwner("fire_command_trigger", [presetId])).toBe("");
    await expect.poll(
      async () => (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}' AND target_planet_id = ${targetId}`)).length,
      { timeout: 20000 },
    ).toBeGreaterThan(0);
    await expect(scheduleLine(page)).toHaveAttribute("data-status", "1", { timeout: 15000 });
    await expect(panel(page).getByTestId("cc-preset-trigger-quiet")).toContainText("ignores events for");

    // A second launch inside the cooldown arms nothing.
    await enemy.launch();
    // It may join the swarm already in flight, but it is logged as a second incoming event.
    await expect.poll(async () => {
      const rows = await querySqlAsOwner(`SELECT log_type, event_count FROM game_log2 WHERE player_id = x'${id}'`);
      return rows.filter((r) => col(r, "log_type", 0) === "incoming")
        .reduce((n, r) => n + Number(col(r, "event_count", 1)), 0);
    }, { timeout: 15000 }).toBeGreaterThanOrEqual(2);
    expect(await armedFires(presetId)).toBe(0);
    expect(await callAsOwner("fire_command_trigger", [presetId])).toContain("not armed");
    await enemy.close();
  });

  /** Save `req` as a preset through the reducer, put it on "incoming at a planet", return its id. */
  async function triggerPreset(page: Page, id: string, name: string, req: object, kind = TRIGGER_PLANET_INCOMING): Promise<number> {
    expect(await callAsPlayer(page, "save_command_preset", [name, req, "", false])).toBe("");
    let presetId = 0;
    await expect.poll(async () => {
      const rows = await querySqlAsOwner(`SELECT preset_id, name FROM command_preset WHERE owner_id = x'${id}'`);
      presetId = Number(col(rows.find((r) => col(r, "name", 1) === name) ?? [0], "preset_id", 0));
      return presetId;
    }, { timeout: 15000 }).toBeGreaterThan(0);
    expect(await callAsPlayer(page, "set_preset_trigger", [presetId, kind])).toBe("");
    return presetId;
  }

  const sendToEvent = (filters: object[] = []) => ({
    subject: 0, filters, action: 12, action_value: 50, target_id: 0, target_is_sun: false,
  });

  async function positions(id: string): Promise<Map<number, { x: number; y: number }>> {
    const rows = await querySql(`SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${id}'`);
    return new Map(rows.map((r) => [Number(col(r, "planet_id", 0)), { x: Number(col(r, "position_x", 1)), y: Number(col(r, "position_y", 2)) }]));
  }

  test("a trigger's near-event filter keeps the run to planets close to the event", async ({ page, browser }) => {
    const { id, owned } = await enterWithFivePlanets(page);
    await execSql(`UPDATE planet SET probe_count = 1000 WHERE owner_key = x'${id}'`);
    const targetId = owned[0];
    const pos = await positions(id);
    const t = pos.get(targetId)!;
    const dist = (p: { x: number; y: number }) => Math.hypot(p.x - t.x, p.y - t.y);
    const others = owned.filter((o) => o !== targetId);
    // The closest other planet sets the radius, so at least one planet is inside and the
    // farther ones are out.
    const radius = Math.ceil(Math.min(...others.map((o) => dist(pos.get(o)!))));
    const inside = new Set(others.filter((o) => dist(pos.get(o)!) <= radius));
    expect(inside.size).toBeGreaterThan(0);
    expect(inside.size, "every planet is equally far, so the radius filters nothing").toBeLessThan(others.length);

    const presetId = await triggerPreset(page, id, "Near", sendToEvent([{ op: 45, values: [radius] }]));
    const enemy = await enemyNear(browser, targetId);
    await enemy.launch();
    await expect.poll(() => armedFires(presetId), { timeout: 15000 }).toBe(1);
    expect(await callAsOwner("fire_command_trigger", [presetId])).toBe("");

    let sources: { x: number; y: number }[] = [];
    await expect.poll(async () => {
      const rows = await querySql(`SELECT source_x, source_y FROM swarm WHERE owner_id = x'${id}' AND target_planet_id = ${targetId}`);
      sources = rows.map((r) => ({ x: Number(col(r, "source_x", 0)), y: Number(col(r, "source_y", 1)) }));
      return sources.length;
    }, { timeout: 20000 }).toBe(inside.size);
    for (const src of sources) {
      expect(dist(src), "a planet outside the radius sent").toBeLessThanOrEqual(radius);
    }
    await enemy.close();
  });

  test("a trigger run is skipped when the event's body is gone or the rent has lapsed", async ({ page, browser }) => {
    const { id, owned } = await enterWithFivePlanets(page);
    await execSql(`UPDATE planet SET probe_count = 1000 WHERE owner_key = x'${id}'`);
    const targetId = owned[0];
    const presetId = await triggerPreset(page, id, "Gone", sendToEvent());
    const enemy = await enemyNear(browser, targetId);

    // Point the armed run at an empty cell: there is no body to send at, so nothing goes.
    await enemy.launch();
    await expect.poll(() => armedFires(presetId), { timeout: 15000 }).toBe(1);
    expect(await execSql(`UPDATE command_trigger_fire SET event_x = 999999 WHERE preset_id = ${presetId}`)).toBe(true);
    expect(await callAsOwner("fire_command_trigger", [presetId])).toBe("");
    await expect.poll(async () => (await presetRow(id, presetId)).status, { timeout: 15000 }).toBe(SCHEDULE_STATUS_NO_TARGET);
    expect((await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`)).length).toBe(0);
    // The trigger itself stays.
    const kept = await querySqlAsOwner(`SELECT trigger_kind FROM command_preset WHERE preset_id = ${presetId}`);
    expect(Number(col(kept[0], "trigger_kind", 0))).toBe(TRIGGER_PLANET_INCOMING);

    // Past the cooldown, with the rent gone: armed again, skipped again, nothing sent.
    expect(await execSql(`UPDATE command_preset SET trigger_quiet_until_ms = 0 WHERE preset_id = ${presetId}`)).toBe(true);
    await enemy.launch();
    await expect.poll(() => armedFires(presetId), { timeout: 15000 }).toBe(1);
    expect(await execSql(`DELETE FROM feature_subscription WHERE player_id = x'${id}'`)).toBe(true);
    expect(await callAsOwner("fire_command_trigger", [presetId])).toBe("");
    await expect.poll(async () => (await presetRow(id, presetId)).status, { timeout: 15000 }).toBe(SCHEDULE_STATUS_RENT_LAPSED);
    expect((await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`)).length).toBe(0);
    await enemy.close();
  });

  test("deleting an armed preset, or a moderator's automation reset, ends its trigger", async ({ page, browser }) => {
    const { id, owned } = await enterWithFivePlanets(page);
    const targetId = owned[0];
    const armed = await triggerPreset(page, id, "Armed", sendToEvent());
    const other = await triggerPreset(page, id, "Other", { ...sendToEvent(), action: 0, action_value: 0 });

    const enemy = await enemyNear(browser, targetId);
    await enemy.launch();
    await expect.poll(() => armedFires(armed), { timeout: 15000 }).toBe(1);
    expect(await callAsPlayer(page, "delete_command_preset", [armed])).toBe("");
    await expect.poll(() => armedFires(armed), { timeout: 15000 }).toBe(0);
    // Its fire row went too, so the scheduler has nothing to run for a preset that is gone.
    expect(await callAsOwner("fire_command_trigger", [armed])).toContain("not armed");
    await enemy.close();

    const modContext = await browser.newContext();
    const mod = await modContext.newPage();
    await enterGame(mod, { freshIdentity: true });
    const modId = await identityOf(mod);
    expect(await callAsOwner("grant_moderator", [modId])).toBe("");
    expect(await callAsPlayer(mod, "mod_act", [MOD_RESET_AUTOMATIONS, { __identity__: `0x${id}` }, 0, 0, "test"])).toBe("");
    await expect.poll(async () => {
      const rows = await querySqlAsOwner(`SELECT trigger_kind FROM command_preset WHERE preset_id = ${other}`);
      return Number(col(rows[0], "trigger_kind", 0));
    }, { timeout: 15000 }).toBe(0);
    expect(await armedFires(other)).toBe(0);
    await modContext.close();
  });

  // The events below need a swarm to land. Both ends are parked one grid unit apart, a
  // few hundred units out from the galaxy centre where swarms fly at rim speed, so a real
  // flight lands well inside a minute. Same placement as z-launch-matrix.spec.ts.
  const ARRIVAL_MS = 60_000;

  async function rimCell(galaxyId: number, n: number): Promise<{ x: number; y: number }> {
    const rows = await querySql(`SELECT center_x, center_y FROM galaxy WHERE galaxy_id = ${galaxyId}`);
    // Positive: the SQL endpoint refuses a negative literal in a SET.
    return { x: Math.abs(Number(col(rows[0], "center_x", 0))) + 300 + n * 5, y: Math.abs(Number(col(rows[0], "center_y", 1))) + 300 };
  }

  /** A second player with one planet of `probes`, parked at `at`. */
  async function parkedEnemy(browser: import("@playwright/test").Browser, galaxyId: number, at: { x: number; y: number }, probes: number) {
    const context = await browser.newContext();
    const enemy = await context.newPage();
    await enterGame(enemy, { freshIdentity: true });
    const enemyHex = await identityOf(enemy);
    const before = new Set((await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${enemyHex}'`)).map((r) => Number(col(r, "planet_id", 0))));
    expect(await callAsOwner("grant_planets", [enemyHex, 1, probes])).toBe("");
    const after = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${enemyHex}'`);
    const planetId = after.map((r) => Number(col(r, "planet_id", 0))).find((x) => !before.has(x))!;
    expect(planetId, "the enemy was granted nothing").toBeDefined();
    // Into the target's galaxy too: a fresh player may spawn in another one, and a launch
    // across a border into a galaxy still in its grace period is refused.
    expect(await execSql(`UPDATE planet SET position_x = ${at.x}, position_y = ${at.y}, probe_count = ${probes}, galaxy_id = ${galaxyId} WHERE planet_id = ${planetId}`)).toBe(true);
    return { page: enemy, planetId, close: () => context.close() };
  }

  async function galaxyOfPlanet(planetId: number): Promise<number> {
    const rows = await querySql(`SELECT galaxy_id FROM planet WHERE planet_id = ${planetId}`);
    return Number(col(rows[0], "galaxy_id", 0));
  }

  const upkeep = { subject: 0, filters: [], action: 0, action_value: 0, target_id: 0, target_is_sun: false };

  test("planet attacked and planet lost triggers each arm on their own landing", async ({ page, browser }) => {
    const { id, owned } = await enterWithFivePlanets(page);
    const targetId = owned[0];
    const galaxyId = await galaxyOfPlanet(targetId);
    const cell = await rimCell(galaxyId, 20);
    expect(await execSql(`UPDATE planet SET position_x = ${cell.x}, position_y = ${cell.y}, probe_count = 1000 WHERE planet_id = ${targetId}`)).toBe(true);
    const attacked = await triggerPreset(page, id, "Hit", upkeep, TRIGGER_PLANET_ATTACKED);
    const lost = await triggerPreset(page, id, "Taken", upkeep, TRIGGER_PLANET_LOST);
    const enemy = await parkedEnemy(browser, galaxyId, { x: cell.x + 1, y: cell.y }, 100_000);

    // A raid the garrison survives: attacked, not lost.
    expect(await callAsPlayer(enemy.page, "launch_swarm", [enemy.planetId, targetId, 10])).toBe("");
    await expect.poll(() => armedFires(attacked), { timeout: ARRIVAL_MS }).toBe(1);
    expect(await armedFires(lost)).toBe(0);
    expect(await callAsOwner("fire_command_trigger", [attacked])).toBe("");
    await expect.poll(async () => (await presetRow(id, attacked)).status, { timeout: 15000 }).toBe(SCHEDULE_STATUS_RAN);

    // A raid that takes the planet: lost. The attacked trigger is in its cooldown.
    expect(await callAsPlayer(enemy.page, "launch_swarm", [enemy.planetId, targetId, 50_000])).toBe("");
    await expect.poll(() => armedFires(lost), { timeout: ARRIVAL_MS }).toBe(1);
    const owner = await querySql(`SELECT owner_key FROM planet WHERE planet_id = ${targetId}`);
    expect(String(col(owner[0], "owner_key", 0)).replace(/^0x/, "")).not.toBe(id);
    expect(await armedFires(attacked)).toBe(0);
    expect(await callAsOwner("fire_command_trigger", [lost])).toBe("");
    await expect.poll(async () => (await presetRow(id, lost)).status, { timeout: 15000 }).toBe(SCHEDULE_STATUS_RAN);
    await enemy.close();
  });

  test("sun incoming arms at launch and sun attacked on landing, and planet triggers ignore both", async ({ page, browser }) => {
    const { id, owned } = await enterWithFivePlanets(page);
    const galaxyId = await galaxyOfPlanet(owned[0]);
    const free = await querySql(`SELECT sun_id FROM sun2 WHERE galaxy_id = ${galaxyId} AND owner_key = x'${UNOWNED_KEY}' LIMIT 1`);
    expect(free.length, "the home galaxy has no unowned sun left to grant").toBeGreaterThan(0);
    const sunId = Number(col(free[0], "sun_id", 0));
    expect(await callAsOwner("grant_sun", [sunId, id, 5000])).toBe("");
    const cell = await rimCell(galaxyId, 22);
    expect(await execSql(`UPDATE sun2 SET position_x = ${cell.x}, position_y = ${cell.y} WHERE sun_id = ${sunId}`)).toBe(true);

    const incoming = await triggerPreset(page, id, "SunIn", upkeep, TRIGGER_SUN_INCOMING);
    const hit = await triggerPreset(page, id, "SunHit", upkeep, TRIGGER_SUN_ATTACKED);
    const planetIn = await triggerPreset(page, id, "PlanetIn", upkeep, TRIGGER_PLANET_INCOMING);
    const planetHit = await triggerPreset(page, id, "PlanetHit", upkeep, TRIGGER_PLANET_ATTACKED);
    const enemy = await parkedEnemy(browser, galaxyId, { x: cell.x + 1, y: cell.y }, 100_000);

    // 1,000 probes land as 10 super-probes against 5,000: the sun holds.
    expect(await callAsPlayer(enemy.page, "launch_swarm_at_sun", [enemy.planetId, sunId, 1000])).toBe("");
    await expect.poll(() => armedFires(incoming), { timeout: 15000 }).toBe(1);
    expect(await armedFires(hit)).toBe(0);
    await expect.poll(() => armedFires(hit), { timeout: ARRIVAL_MS }).toBe(1);
    expect(await armedFires(planetIn)).toBe(0);
    expect(await armedFires(planetHit)).toBe(0);
    const held = await querySql(`SELECT owner_key FROM sun2 WHERE sun_id = ${sunId}`);
    expect(String(col(held[0], "owner_key", 0)).replace(/^0x/, "")).toBe(id);
    await enemy.close();
  });

  test("saving a trigger-only query over a scheduled preset ends its timer", async ({ page }) => {
    const { id } = await enterWithFivePlanets(page);
    const near = { subject: 0, filters: [{ op: 45, values: [30] }], action: 0, action_value: 0, target_id: 0, target_is_sun: false };
    const toEvent = { ...near, filters: [], action: 12, action_value: 50 };
    for (const query of [near, toEvent]) {
      const presetId = await scheduleDefault(page, id);
      expect(await timersOf(presetId)).toHaveLength(1);
      expect(await callAsPlayer(page, "save_command_preset", ["Nightly", query, "", false])).toBe("");
      expect(await timersOf(presetId)).toHaveLength(0);
      expect((await presetRow(id, presetId)).interval).toBe(0);
      expect(await callAsOwner("fire_command_schedule", [presetId])).toContain("not scheduled");
      expect(await callAsPlayer(page, "delete_command_preset", [presetId])).toBe("");
      await expect(scheduleLine(page)).toHaveCount(0, { timeout: 15000 });
    }
    // Nothing ran on the way: the query it replaced sets auto-upgrade.
    expect(await querySqlAsOwner(`SELECT planet_id FROM upgrade_automation WHERE owner_id = x'${id}'`)).toHaveLength(0);
  });

  test("a timer left on a trigger-only query stops at its next run and changes nothing", async ({ page }) => {
    const { id } = await enterWithFivePlanets(page);
    const timerId = await scheduleDefault(page, id);
    const near = { subject: 0, filters: [{ op: 45, values: [30] }], action: 0, action_value: 0, target_id: 0, target_is_sun: false };
    expect(await callAsPlayer(page, "save_command_preset", ["Stuck", near, "", false])).toBe("");
    const rows = await querySqlAsOwner(`SELECT preset_id, name FROM command_preset WHERE owner_id = x'${id}'`);
    const presetId = Number(col(rows.find((r) => col(r, "name", 1) === "Stuck"), "preset_id", 0));
    // The state an overwrite used to leave behind. No reducer produces it any more, so the
    // other preset's timer is handed over by SQL.
    expect(await execSql(`UPDATE command_schedule2 SET preset_id = ${presetId} WHERE preset_id = ${timerId}`)).toBe(true);
    expect(await execSql(`UPDATE command_preset SET interval_minutes = 15 WHERE preset_id = ${presetId}`)).toBe(true);
    expect(await timersOf(presetId)).toHaveLength(1);

    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    expect(await presetRow(id, presetId)).toEqual({ interval: 0, status: SCHEDULE_STATUS_INVALID, changed: 0 });
    expect(await timersOf(presetId)).toHaveLength(0);
    expect(await querySqlAsOwner(`SELECT planet_id FROM upgrade_automation WHERE owner_id = x'${id}'`)).toHaveLength(0);
  });

  test("refuses a trigger-only query from Apply and a watch on a trigger", async ({ page }) => {
    const id = await enterWithSubscription(page);
    const send = { subject: 0, filters: [], action: 12, action_value: 50, target_id: 0, target_is_sun: false };
    expect(await callAsPlayer(page, "run_command", [send, "", false])).toContain("trigger");
    const near = { subject: 0, filters: [{ op: 45, values: [30] }], action: 0, action_value: 0, target_id: 0, target_is_sun: false };
    expect(await callAsPlayer(page, "run_command", [near, "", false])).toContain("trigger");

    await panel(page).getByLabel("Action").selectOption("notify");
    const presetId = await savePresetNamed(page, id, "NoTrigger");
    expect(await callAsPlayer(page, "set_preset_trigger", [presetId, 1])).toContain("schedule");
    expect(await callAsPlayer(page, "set_preset_trigger", [presetId, 99])).toContain("Unknown");
  });

  test("refuses a watch from Apply and a watch threshold of zero", async ({ page }) => {
    const id = await enterWithSubscription(page);
    const watch = (action_value: number) => ({
      subject: 2, filters: [], action: 40, action_value, target_id: 0, target_is_sun: false,
    });
    expect(await callAsPlayer(page, "run_command", [watch(1), "", false])).toContain("schedule");
    expect(await callAsPlayer(page, "save_command_preset", ["Zero", watch(0), "", false])).toContain(
      "between"
    );
    // A black-hole watch is a valid preset, the first server-side action that subject has,
    // and it runs: unclaimed black holes (filter 41) exist in a fresh world.
    const unclaimed = { ...watch(1), filters: [{ op: 41, values: [] }] };
    expect(await callAsPlayer(page, "save_command_preset", ["Holes", unclaimed, "", false])).toBe("");
    let presetId = 0;
    await expect
      .poll(async () => {
        const rows = await querySqlAsOwner(`SELECT preset_id, name FROM command_preset WHERE owner_id = x'${id}'`);
        presetId = Number(col(rows.find((r) => col(r, "name", 1) === "Holes") ?? [0], "preset_id", 0));
        return presetId;
      }, { timeout: 15000 })
      .toBeGreaterThan(0);
    expect(await callAsPlayer(page, "schedule_command_preset", [presetId, 15])).toBe("");
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(() => watchLogCount(id), { timeout: 15000 }).toBe(1);
  });

  test("refuses an interval outside the bounds, and a fire from anyone but the service", async ({ page }) => {
    const id = await enterWithSubscription(page);
    const presetId = await savePresetNamed(page, id, "Bounds");

    expect(await callAsPlayer(page, "schedule_command_preset", [presetId, 14])).toContain("between");
    expect(await callAsPlayer(page, "schedule_command_preset", [presetId, 1441])).toContain("between");
    expect(await timersOf(presetId)).toHaveLength(0);

    // Nothing to fire until it is scheduled, and only the service may fire it at all.
    expect(await callAsOwner("fire_command_schedule", [presetId])).toContain("not scheduled");
    expect(await callAsPlayer(page, "schedule_command_preset", [presetId, 1440])).toBe("");
    await expect.poll(async () => (await timersOf(presetId)).length, { timeout: 15000 }).toBe(1);
    expect(await callAsPlayer(page, "fire_command_schedule", [presetId])).toContain("Not authorized");
  });

  test("wiki documents the price and the rules", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/wiki/command-center`);
    expect(res.status()).toBe(200);
    const html = await res.text();

    // Assert the rules and numbers, not the surrounding prose — pinning a phrase
    // makes this fail on an unrelated copy edit.
    expect(html).toContain(`${COMMAND_CENTER_COST_CREDITS} credits for 30 days`);
    expect(html).toContain("10 credits for a single day");
    expect(html).toContain("100 &times; level&sup2;");
    expect(html).toContain("100:1");
    expect(html).toContain("canonical");

    // CPU: the pool, the refill time, and the price of the dearest action.
    expect(html).toContain("30,000");
    expect(html).toContain("120 per minute");
    expect(html).toContain("250 minutes");
    expect(html).toContain("180 CPU");
    // The regen boost: its price, its length, and the boosted rate and refill time.
    expect(html).toContain("20 credits");
    expect(html).toContain("24 hours");
    expect(html).toContain("240 per minute");
    expect(html).toContain("125 minutes");

    // Schedules: the interval bounds.
    expect(html).toContain("Schedules");
    expect(html).toMatch(/15 minutes/);
    expect(html).toMatch(/24 hours/);

    // The hub and the sitemap must both list it.
    const hub = await request.get(`${EXPRESS}/wiki`);
    expect(await hub.text()).toContain("/wiki/command-center");
    const sitemap = await request.get(`${EXPRESS}/sitemap.xml`);
    expect(await sitemap.text()).toContain("/wiki/command-center");
  });

  /**
   * Controls the panel offers that nothing clicked: the per-filter remove button, the
   * results-list rows, and the map-selection route to a picked target. Every earlier test
   * here builds a query and applies it; these are the parts of the builder a player uses to
   * change their mind, and the one action family whose target comes off the map rather than
   * out of a dropdown.
   */
  test("the X on a filter removes just that filter", async ({ page }) => {
    await enterWithSubscription(page);

    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("level_gt");
    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("probes_gt");
    await expect(panel(page).getByLabel("level_gt above")).toBeVisible();
    await expect(panel(page).getByLabel("probes_gt more than")).toBeVisible();

    // The remove control is labelled with the filter it belongs to, which is what makes
    // "just that filter" assertable rather than "one fewer filter".
    await panel(page).getByRole("button", { name: /^Remove .*level/i }).click();

    await expect(panel(page).getByLabel("level_gt above"), "the wrong filter survived")
      .toHaveCount(0);
    await expect(panel(page).getByLabel("probes_gt more than"), "removing one dropped both")
      .toBeVisible();

    // And the last one can go too, back to an unfiltered query over everything owned.
    await panel(page).getByRole("button", { name: /^Remove .*probes/i }).click();
    await expect(panel(page).getByLabel("probes_gt more than")).toHaveCount(0);
    await expect(panel(page).getByRole("button", { name: "Apply" })).toBeEnabled();
  });

  test("the results list names the bodies the query matched", async ({ page }) => {
    const id = await enterWithSubscription(page);
    await grantPlanets(id, 3, 500);

    const owned = await querySql(
      `SELECT planet_id, level, probe_count FROM planet WHERE owner_key = x'${id}'`,
    );
    expect(owned.length, "the fixture granted no planets").toBeGreaterThan(1);

    const rows = matchRows(page);
    await expect(rows.first(), "the query produced no result rows").toBeVisible({ timeout: 15000 });
    // Few enough planets to sit on one page, so the whole set is on screen at once.
    expect(owned.length).toBeLessThanOrEqual(MATCH_PAGE_SIZE);
    await expect(rows).toHaveCount(owned.length);

    // Every row is one of the player's own planets, listed with its id and level. The rows
    // were rendered but never asserted before, so a list showing somebody else's bodies —
    // or the right count of wrong ones — would have gone unnoticed.
    const listed = (await rows.allTextContents()).map((text) => text.match(/#(\d+)/)?.[1]).sort();
    const expectedIds = owned.map((r) => String(col(r, "planet_id", 0))).sort();
    expect(listed).toEqual(expectedIds);

    for (const row of owned) {
      const rowId = String(col(row, "planet_id", 0));
      const level = Number(col(row, "level", 1));
      await expect(
        rows.filter({ hasText: `#${rowId}` }),
        `the row for planet ${rowId} does not show its level`,
      ).toContainText(`Lv ${level}`);
    }

    // What a row does when clicked — `focusPlanet`, which recentres the camera — is not
    // asserted here. The camera is deliberately not exposed to tests (see the same note in
    // mobile-layout.spec.ts), and the only proxy for it, the viewport tile subscriptions,
    // cannot separate this move from its own buffering: every body the rows name sits in the
    // starter cluster, inside the tiles already held.
  });

  test("the results list sorts by the column header that was clicked", async ({ page }) => {
    const id = await enterWithSubscription(page);
    await grantPlanets(id, 3, 500);

    // Distinct garrisons, far enough apart that the growth between writing them and reading
    // the rows cannot reorder them.
    const owned = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
    const ids = owned.map((r) => Number(col(r, "planet_id", 0))).sort((a, b) => a - b);
    expect(ids.length, "the fixture granted no planets").toBeGreaterThan(2);
    // Probes descend as the ids ascend, so no assertion below can pass on both orders.
    for (const [i, planetId] of ids.entries()) {
      expect(
        await execSql(
          `UPDATE planet SET probe_count = ${100000 - i * 10000} WHERE planet_id = ${planetId}`,
        ),
      ).toBe(true);
    }

    const rows = matchRows(page);
    await expect(rows.first(), "the query produced no result rows").toBeVisible({ timeout: 15000 });
    await expect(rows).toHaveCount(ids.length);
    await expect(
      panel(page).getByTestId("cc-sort-probes"),
      "the list does not open ordered by probes",
    ).toHaveAttribute("data-sort-dir", "desc");
    // Biggest garrison first, which is the descending-probes order and so the ascending-id one.
    await expect
      .poll(() => listedIds(page), { message: "the rows are not in probes-descending order" })
      .toEqual(ids);

    // Clicking a fresh column opens it ascending for ids, which here is unchanged...
    await panel(page).getByTestId("cc-sort-id").click();
    await expect(panel(page).getByTestId("cc-sort-id")).toHaveAttribute("data-sort-dir", "asc");
    await expect(panel(page).getByTestId("cc-sort-probes")).not.toHaveAttribute("data-sort-dir", /.*/);
    expect(await listedIds(page)).toEqual(ids);

    // ...and clicking it again reverses it.
    await panel(page).getByTestId("cc-sort-id").click();
    await expect(panel(page).getByTestId("cc-sort-id")).toHaveAttribute("data-sort-dir", "desc");
    expect(await listedIds(page)).toEqual([...ids].reverse());

    // Level orders too, and every row still names one of the player's own planets.
    await panel(page).getByTestId("cc-sort-level").click();
    await expect(panel(page).getByTestId("cc-sort-level")).toHaveAttribute("data-sort-dir", "desc");
    expect((await listedIds(page)).slice().sort((a, b) => a - b)).toEqual(ids);
  });

  test("the results list pages through every match", async ({ page }) => {
    const id = await enterWithSubscription(page);
    // More than one page of them, so the matches past the first page are only reachable
    // through the pager.
    await grantPlanets(id, MATCH_PAGE_SIZE + 5, 500);

    const owned = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
    const expectedIds = owned.map((r) => Number(col(r, "planet_id", 0))).sort((a, b) => a - b);
    expect(expectedIds.length).toBeGreaterThan(MATCH_PAGE_SIZE);

    const rows = matchRows(page);
    await expect(rows.first(), "the query produced no result rows").toBeVisible({ timeout: 15000 });
    // The label counts every match, not the page.
    await expect(panel(page).getByText(`Matches (${expectedIds.length})`)).toBeVisible();

    const pages = Math.ceil(expectedIds.length / MATCH_PAGE_SIZE);
    await expect(panel(page).getByText(`1 / ${pages}`, { exact: true })).toBeVisible();
    await expect(rows).toHaveCount(MATCH_PAGE_SIZE);

    // Every match is reachable by paging, and no body is listed twice on the way.
    const seen: number[] = [...(await listedIds(page))];
    for (let p = 2; p <= pages; p++) {
      await panel(page).getByRole("button", { name: "Next page" }).click();
      await expect(panel(page).getByText(`${p} / ${pages}`, { exact: true })).toBeVisible();
      seen.push(...(await listedIds(page)));
    }
    expect(new Set(seen).size, "a body was listed on two pages").toBe(seen.length);
    expect(seen.slice().sort((a, b) => a - b)).toEqual(expectedIds);

    // A different query puts the reader back on the first page rather than on a page its
    // result set may not even have. This filter keeps every planet, so the page count is
    // unchanged and only the page itself can move.
    await expect(panel(page).getByText(`${pages} / ${pages}`, { exact: true })).toBeVisible();
    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("probes_gt");
    await panel(page).getByLabel("probes_gt more than").fill("1");
    await expect(panel(page).getByText(`1 / ${pages}`, { exact: true })).toBeVisible();
  });

  test("the level column belongs to the bodies that have one", async ({ page }) => {
    const id = await enterWithSubscription(page);
    await grantPlanets(id, 3, 500);
    await expect(matchRows(page).first()).toBeVisible({ timeout: 15000 });
    await expect(panel(page).getByTestId("cc-sort-level")).toBeVisible();

    // A black hole has no level, so the column it would be sorted by is not offered. Every
    // black hole in the world matches, so there are rows to show without granting anything.
    await panel(page).getByRole("tab", { name: "Black holes", exact: true }).click();
    await expect(matchRows(page).first()).toBeVisible({ timeout: 15000 });
    await expect(panel(page).getByTestId("cc-sort-id")).toBeVisible();
    await expect(panel(page).getByTestId("cc-sort-level")).toHaveCount(0);
    await expect(panel(page).getByTestId("cc-sort-probes")).toHaveAttribute("data-sort-dir", "desc");

    // A base has a real level, just like a planet, unlike a black hole or a sun. It is the
    // second and only other subject that keeps the column.
    await raiseAndGrantBase(page, id, 500, 0);
    await panel(page).getByRole("tab", { name: "Bases", exact: true }).click();
    await expect(matchRows(page).first()).toBeVisible({ timeout: 15000 });
    await expect(panel(page).getByTestId("cc-sort-level")).toBeVisible();
  });

  test("upgrades a base through the panel like any other subject", async ({ page }) => {
    const id = await enterWithSubscription(page);
    // Enough to clear the level-1 cost (100 super-probes) with room to spare.
    const baseId = await raiseAndGrantBase(page, id, 500, 1);

    await panel(page).getByRole("tab", { name: "Bases", exact: true }).click();
    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("owner_mine");
    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("can_upgrade");
    // Every other base in the world is either not the caller's or not affordable, so this
    // one granted base is the only match.
    await expect(matchRows(page), "the query matched something other than the granted base")
      .toHaveCount(1, { timeout: 15000 });

    await panel(page).getByLabel("Action").selectOption("upgrade_base_once");
    const apply = panel(page).getByRole("button", { name: "Apply" });
    await expect(apply).toBeEnabled({ timeout: 10000 });
    await apply.click();
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect
      .poll(
        async () =>
          Number(col((await querySql(`SELECT level FROM base WHERE base_id = ${baseId}`))[0], "level", 0)),
        { timeout: 15000 }
      )
      .toBe(2);
  });

  test("hands the matched bases to the map selection", async ({ page }) => {
    const id = await enterWithSubscription(page);
    await raiseAndGrantBase(page, id, 500, 2);
    await raiseAndGrantBase(page, id, 500, 3);

    await panel(page).getByRole("tab", { name: "Bases", exact: true }).click();
    await panel(page).getByRole("button", { name: "Add filter" }).click();
    await panel(page).getByLabel("Choose a filter").selectOption("owner_mine");
    // Scoped to the caller's own bases: without this filter the base subject lists every
    // base in the shared test world, not just the two just granted.
    await expect(matchRows(page)).toHaveCount(2, { timeout: 15000 });

    await panel(page).getByRole("button", { name: "Select on map" }).click();
    await expect(page.getByText("2 bases selected", { exact: true })).toBeVisible({ timeout: 5000 });
  });

  test("Use map selection sets the picked target the action fires at", async ({ page }) => {
    // Inlines `enterWithSubscription` rather than calling it, so the granted planets exist
    // — and the Focus panel detour below can centre on one of them — before the Command
    // Center opens. Only one panel is open at a time, so doing the detour after would close
    // this one and lose the query built up through the test.
    await enterGame(page, { freshIdentity: true });
    const id = await makePayingPlayer(page);
    await grantPlanets(id, 3, 500);

    // Centre the camera on the largest holding, now one of the granted planets, via the
    // Focus panel's quick focus rather than the button directly: the button opens a panel.
    await openHudPanel(page, "focus");
    await page.getByRole("button", { name: "Quick focus" }).click();
    await page.locator(".side-panel button[aria-label='Close']").click();

    await openPanel(page);
    await panel(page).getByRole("button", { name: new RegExp(`Rent · ${COMMAND_CENTER_COST_CREDITS} credits`) }).click();
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(panel(page).getByRole("tab", { name: "Planets" })).toBeVisible({ timeout: 10000 });

    // A picked-target action is the only family whose target is not chosen in the panel, so
    // selecting it is what makes the map control appear at all.
    await panel(page).getByLabel("Action").selectOption("send_picked_target");
    const pick = panel(page).getByRole("button", { name: "Use map selection" });
    await expect(pick, "the picked-target action offers no map control").toBeVisible();
    await expect(panel(page), "a fresh query should have no target yet").toContainText("no target");

    // Nothing selected on the map yet, so the panel still has nothing to aim at and refuses
    // to run rather than firing at whatever it last held.
    await pick.click();
    await expect(panel(page)).toContainText("no target");
    await expect(panel(page).getByRole("button", { name: "Apply" })).toBeDisabled();

    // A click on the already-centred planet selects it.
    const box = (await page.locator("canvas").boundingBox())!;
    await page.keyboard.down("Control");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await page.keyboard.up("Control");
    await expect(page.getByText("1 planet selected")).toBeVisible({ timeout: 10000 });

    await pick.click();

    // The panel now names the body it will fire at, by id, instead of "no target".
    await expect(panel(page), "the map selection did not become the target")
      .toContainText(/planet #\d+/, { timeout: 10000 });
    await expect(panel(page)).not.toContainText("no target");
  });

  // An empty small-swarm allowance holds back small swarms and nothing else: a large Command
  // Center send and relay changes still apply, and neither touches the allowance.
  test("large sends and relays apply while the small-swarm allowance is empty", async ({ page }) => {
    test.setTimeout(90_000);
    const id = await enterWithSubscription(page);
    expect(await grantPlanets(id, 3, 5000)).toBe("");
    const granted = async () =>
      (await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}' AND probe_count >= 4000`))
        .map((r) => Number(col(r, "planet_id", 0)));
    await expect.poll(async () => (await granted()).length, { timeout: 15000 }).toBe(3);
    const sources = await granted();

    const mine = await querySql(
      `SELECT planet_id, galaxy_id FROM planet WHERE owner_key = x'${id}' AND probe_count < 4000`
    );
    const home = Number(col(mine[0], "planet_id", 0));
    const galaxy = Number(col(mine[0], "galaxy_id", 1));
    expect(await execSql(`UPDATE planet SET probe_count = 1000 WHERE planet_id = ${home}`)).toBe(true);
    const free = (await querySql(
      `SELECT planet_id FROM planet WHERE owner_key = x'${UNOWNED_KEY}' AND galaxy_id = ${galaxy}`
    )).map((r) => Number(col(r, "planet_id", 0)));
    const [ccTarget, ...smallTargets] = free.slice(0, 5);

    // One small send creates the allowance row; then empty it and stop it refilling.
    expect(await callAsPlayer(page, "launch_swarm", [home, smallTargets[0], 1])).toBe("");
    expect(await execSql(
      `UPDATE player_rate_meter SET tokens = 0, tick_ms = ${Date.now() + 120_000} ` +
        `WHERE identity = x'${id}' AND bucket = ${RATE_BUCKET_SMALL_SWARM}`
    )).toBe(true);
    const meterRow = async () =>
      (await querySqlAsOwner(
        `SELECT tokens, tick_ms FROM player_rate_meter ` +
          `WHERE identity = x'${id}' AND bucket = ${RATE_BUCKET_SMALL_SWARM}`
      )).map((r) => [col(r, "tokens", 0), col(r, "tick_ms", 1)].map(Number))[0];
    const empty = await meterRow();
    expect(empty[0]).toBe(0);

    // Send half of every granted planet at one target, then point their relays at it.
    const onGranted = { op: 0, values: [3999] };
    expect(await callAsPlayer(page, "run_command", [
      { subject: 0, filters: [onGranted], action: 8, action_value: 50, target_id: ccTarget, target_is_sun: false },
      "",
      false,
    ])).toBe("");
    await expect
      .poll(
        async () =>
          (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}' AND target_planet_id = ${ccTarget}`))
            .length,
        { timeout: 15000 }
      )
      .toBe(sources.length);

    expect(await callAsPlayer(page, "run_command", [
      { subject: 0, filters: [{ op: 0, values: [1999] }], action: 6, action_value: 1000, target_id: ccTarget, target_is_sun: false },
      "",
      false,
    ])).toBe("");
    await expect
      .poll(
        async () =>
          (await querySqlAsOwner(
            `SELECT source_planet_id FROM attack_automation WHERE owner_id = x'${id}' AND target_planet_id = ${ccTarget}`
          )).length,
        { timeout: 15000 }
      )
      .toBe(sources.length);

    // Neither Apply touched the allowance, and nothing went to the moderators.
    expect(await meterRow()).toEqual(empty);
    expect(await querySqlAsOwner(`SELECT category FROM mod_report WHERE target = x'${id}'`)).toHaveLength(0);
  });
});
