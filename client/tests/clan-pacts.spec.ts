import { test, expect, type Page } from "./helpers/base-test";
import { callAsOwner, callAsPlayer, enterGameVerified, execSql, openPanel, querySql } from "./helpers/test-utils";
import { col, identityOf, querySqlAsOwner, timestampMs, scheduleAtMs } from "./helpers/db";
import { CLAN_NAP_NOTIFICATION_BURST, CLAN_NAP_NOTIFICATION_REGEN_MS, RATE_BUCKET_NAP_NOTIFICATION } from "../src/balance.generated";

/**
 * Non-aggression pacts between clans. The rules (who is bound, offers, renewals, the
 * membership holds) are pinned by the Rust and Vitest tests; this covers the live world:
 * the clan panel flow, leader-only management, immediate protection after a safe join, refused joins during
 * flights, departure obligations, and pact offers and acceptances involving leavers.
 */

const PACT_ERR = "non-aggression pact";

async function homeOf(page: Page): Promise<{ id: number; x: number; y: number }> {
  const me = await identityOf(page);
  const rows = await querySql(`SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${me}'`);
  expect(rows.length, "player owns no planet").toBeGreaterThan(0);
  return { id: Number(col(rows[0], "planet_id", 0)), x: Number(col(rows[0], "position_x", 1)), y: Number(col(rows[0], "position_y", 2)) };
}

async function makeClan(page: Page, prefix: string): Promise<string> {
  const name = `${prefix}${Math.random().toString(36).slice(2, 8)}`;
  expect(await callAsPlayer(page, "create_clan", [name])).toBe("");
  return name;
}

async function invite(leader: Page, joiner: Page, accept = true): Promise<number> {
  const joinerId = await identityOf(joiner);
  expect(await callAsPlayer(leader, "invite_to_clan", [joinerId])).toBe("");
  const [row] = await querySqlAsOwner(`SELECT invite_id FROM clan_invite2 WHERE to_player = x'${joinerId}'`);
  const id = Number(col(row, "invite_id", 0));
  if (accept) expect(await callAsPlayer(joiner, "accept_clan_invite", [id])).toBe("");
  return id;
}

async function clanOf(page: Page): Promise<number> {
  const [row] = await querySql(`SELECT clan_id FROM clan_member2 WHERE player_id = x'${await identityOf(page)}'`);
  return Number(col(row, "clan_id", 0));
}

async function clearFlights(page: Page) {
  expect(await execSql(`DELETE FROM swarm WHERE owner_id = x'${await identityOf(page)}'`)).toBe(true);
}

/** Grant `page`'s player one planet beside `near`'s home, so a flight between them is short and stays inside one galaxy. */
async function plantBeside(page: Page, near: { x: number; y: number }): Promise<number> {
  const id = await identityOf(page);
  const before = new Set(
    (await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`)).map((r) => Number(col(r, "planet_id", 0))),
  );
  expect(await execSql(`UPDATE player SET home_x = ${near.x}, home_y = ${near.y} WHERE identity = x'${id}'`)).toBe(true);
  expect(await callAsOwner("grant_planets", [id, 1, 1000])).toBe("");
  const after = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
  const fresh = after.map((r) => Number(col(r, "planet_id", 0))).find((pid) => !before.has(pid));
  expect(fresh, "grant_planets gave nothing").toBeDefined();
  return fresh!;
}

async function pactState(page: Page): Promise<string | null> {
  const row = page.getByTestId("clan-pact-row").first();
  if ((await row.count()) === 0) return null;
  return row.getAttribute("data-state");
}

test.describe.serial("Clan non-aggression pacts", () => {
  let a: Page;
  let b: Page;
  let c: Page;
  let newcomer: Page;
  let nameB = "";

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(240_000);
    a = await (await browser.newContext()).newPage();
    b = await (await browser.newContext()).newPage();
    c = await (await browser.newContext()).newPage();
    newcomer = await (await browser.newContext()).newPage();
    for (const p of [a, b, c, newcomer]) await enterGameVerified(p);
    await makeClan(a, "PactA");
    nameB = await makeClan(b, "PactB");
    await makeClan(c, "PactC");
    for (const p of [a, b, c]) {
      const home = await homeOf(p);
      expect(await execSql(`UPDATE planet SET probe_count = 1000 WHERE planet_id = ${home.id}`)).toBe(true);
    }
  });

  test("one clan offers a pact in the clan panel and the other accepts it", async () => {
    await openPanel(a, "clan");
    await a.getByTestId("clan-pact-input").fill(nameB);
    await a.getByTestId("clan-pact-offer").click();
    await expect.poll(() => pactState(a), { timeout: 15000 }).toBe("offeredByUs");

    await openPanel(b, "clan");
    await expect.poll(() => pactState(b), { timeout: 15000 }).toBe("offeredToUs");
    await b.getByTestId("clan-pact-accept").click();
    await expect.poll(() => pactState(b), { timeout: 15000 }).toBe("inForce");
    await expect.poll(() => pactState(a), { timeout: 15000 }).toBe("inForce");
  });

  test("the server refuses a send in either direction", async () => {
    const homeA = await homeOf(a);
    const homeB = await homeOf(b);
    // Beside each other, so a refusal can only come from the pact and never from a border.
    const aNearB = await plantBeside(a, homeB);
    expect(await callAsPlayer(a, "launch_swarm", [aNearB, homeB.id, 10])).toContain(PACT_ERR);
    const bNearA = await plantBeside(b, homeA);
    expect(await callAsPlayer(b, "launch_swarm", [bNearA, homeA.id, 10])).toContain(PACT_ERR);
    // A clan outside the pact is unaffected.
    const cNearB = await plantBeside(c, homeB);
    expect(await callAsPlayer(c, "launch_swarm", [cNearB, homeB.id, 10])).toBe("");
  });

  test("relays and Command Center sends at a pact partner are refused", async () => {
    const homeB = await homeOf(b);
    const source = await plantBeside(a, homeB);
    expect(await callAsPlayer(a, "set_attack_automation", [source, homeB.id, 1_000_000])).toContain(PACT_ERR);
    expect(await callAsOwner("grant_credits", [await identityOf(a), 1000, ""])).toBe("");
    expect(await callAsPlayer(a, "buy_command_center", [0])).toBe("");
    // A_SEND_PICKED_TARGET (8) at B's home.
    const req = { subject: 0, filters: [], action: 8, action_value: 50, target_id: homeB.id, target_is_sun: false };
    expect(await callAsPlayer(a, "run_command", [req, "", false])).toContain(PACT_ERR);
  });

  test("an offer is refused while either clan has a swarm on its way to the other", async () => {
    // C's swarm at B from the test above is still flying.
    const [row] = await querySqlAsOwner(`SELECT clan_id FROM clan2 WHERE name = '${nameB}'`);
    const clanB = Number(col(row, "clan_id", 0));
    expect(await callAsPlayer(c, "offer_clan_nap", [clanB])).toContain("swarm on its way");
  });

  test("joining refuses incoming and outgoing pact flights without consuming the invitation", async () => {
    await clearFlights(c);
    const inviteId = await invite(b, newcomer, false);
    const newcomerId = await identityOf(newcomer);
    const homeA = await homeOf(a);
    const target = await plantBeside(newcomer, homeA);
    expect(await callAsPlayer(a, "launch_swarm", [homeA.id, target, 10])).toBe("");
    expect(await callAsPlayer(newcomer, "accept_clan_invite", [inviteId])).toContain("clan pact partner");
    expect(await querySql(`SELECT member_id FROM clan_member2 WHERE player_id = x'${newcomerId}'`)).toHaveLength(0);
    expect(await querySqlAsOwner(`SELECT invite_id FROM clan_invite2 WHERE invite_id = ${inviteId}`)).toHaveLength(1);
    expect(await querySql(`SELECT swarm_id FROM swarm WHERE target_planet_id = ${target}`)).toHaveLength(1);
    await clearFlights(a);

    expect(await callAsPlayer(newcomer, "launch_swarm", [target, homeA.id, 10])).toBe("");
    expect(await callAsPlayer(newcomer, "accept_clan_invite", [inviteId])).toContain("clan pact partner");
    await clearFlights(newcomer);

    // An unrelated clan's incoming swarm does not prevent joining.
    const cNear = await plantBeside(c, homeA);
    expect(await callAsPlayer(c, "launch_swarm", [cNear, target, 10])).toBe("");
    expect(await callAsPlayer(newcomer, "accept_clan_invite", [inviteId])).toBe("");
    await clearFlights(c);
    expect(await querySql(`SELECT hold_id FROM clan_nap_hold WHERE player_id = x'${newcomerId}'`)).toHaveLength(0);
    expect(await callAsPlayer(a, "launch_swarm", [homeA.id, target, 10])).toContain(PACT_ERR);
    expect(await callAsPlayer(newcomer, "launch_swarm", [target, homeA.id, 10])).toContain(PACT_ERR);
  });

  test("only the founder and leaders can manage pacts", async () => {
    // The newcomer is an ordinary member of B, which has a pact in force with A.
    const clanA = await clanOf(a);
    const clanC = await clanOf(c);
    const [row] = await querySql(`SELECT nap_id FROM clan_nap WHERE clan_a = ${Math.min(clanA, await clanOf(b))} AND clan_b = ${Math.max(clanA, await clanOf(b))}`);
    const napId = Number(col(row, "nap_id", 0));
    expect(await callAsPlayer(newcomer, "offer_clan_nap", [clanC])).toContain("Only clan leaders");
    expect(await callAsPlayer(newcomer, "cancel_clan_nap", [napId])).toContain("Only clan leaders");
    expect(await callAsPlayer(newcomer, "accept_clan_nap", [napId])).toContain("Only clan leaders");
    await openPanel(newcomer, "clan");
    await expect.poll(() => pactState(newcomer), { timeout: 15000 }).toBe("inForce");
    await expect(newcomer.getByTestId("clan-pact-row").first().getByRole("button")).toHaveCount(0);
    await expect(newcomer.getByTestId("clan-pact-input")).toHaveCount(0);
  });

  test("leaving, rejoining and being kicked preserve protection in both directions", async () => {
    const homeA = await homeOf(a);
    const target = await plantBeside(newcomer, homeA);
    expect(await callAsPlayer(newcomer, "leave_clan", [])).toBe("");
    const playerId = await identityOf(newcomer);
    const holdsSql = `SELECT hold_id, until FROM clan_nap_hold WHERE player_id = x'${playerId}'`;
    const [firstHold] = await querySql(holdsSql);
    const holdId = Number(col(firstHold, "hold_id", 0));
    const firstUntil = timestampMs(col(firstHold, "until", 1));
    expect(await callAsPlayer(a, "launch_swarm", [homeA.id, target, 10])).toContain(PACT_ERR);
    expect(await callAsPlayer(newcomer, "launch_swarm", [target, homeA.id, 10])).toContain(PACT_ERR);
    await invite(b, newcomer);
    expect(await callAsPlayer(b, "kick_from_clan", [await identityOf(newcomer)])).toBe("");
    // Repeated departures extend one obligation and replace its one targeted job.
    for (let i = 0; i < 3; i++) {
      await invite(b, newcomer);
      expect(await callAsPlayer(newcomer, "leave_clan", [])).toBe("");
    }
    const holds = await querySql(holdsSql);
    expect(holds).toHaveLength(1);
    expect(Number(col(holds[0], "hold_id", 0))).toBe(holdId);
    const until = timestampMs(col(holds[0], "until", 1));
    expect(until).toBeGreaterThan(firstUntil);
    const jobs = await querySqlAsOwner(`SELECT scheduled_at FROM clan_nap_expiry_schedule WHERE hold_id = ${holdId}`);
    expect(jobs).toHaveLength(1);
    expect(scheduleAtMs(col(jobs[0], "scheduled_at", 0))).toBe(until);
    expect(await callAsPlayer(a, "launch_swarm", [homeA.id, target, 10])).toContain(PACT_ERR);
    expect(await callAsPlayer(newcomer, "launch_swarm", [target, homeA.id, 10])).toContain(PACT_ERR);
  });

  test("offer and withdrawal noise cannot fill another clan's logs", async () => {
    const clanA = await clanOf(a);
    const playerId = await identityOf(a);
    // Start with a full notification allowance without changing the general action budget.
    expect(await execSql(`DELETE FROM player_rate_meter WHERE identity = x'${playerId}' AND bucket = ${RATE_BUCKET_NAP_NOTIFICATION}`)).toBe(true);
    const logSql = `SELECT log_id FROM game_log2 WHERE player_id = x'${playerId}' AND log_type = 'clan_nap'`;
    const before = new Set((await querySqlAsOwner(logSql)).map((r) => String(col(r, "log_id", 0))));
    const clanC = await clanOf(c);
    const clanB = await clanOf(b);
    for (let i = 0; i < 4; i++) {
      expect(await callAsPlayer(c, "offer_clan_nap", [clanA])).toBe("");
      const [row] = await querySql(`SELECT nap_id FROM clan_nap WHERE clan_a = ${Math.min(clanA, clanC)} AND clan_b = ${Math.max(clanA, clanC)}`);
      expect(await callAsPlayer(c, "cancel_clan_nap", [Number(col(row, "nap_id", 0))])).toBe("");
    }
    // Real state changes are logged even after the unsolicited budget is exhausted.
    expect(await callAsPlayer(b, "offer_clan_nap", [clanC])).toBe("");
    const [offer] = await querySql(`SELECT nap_id FROM clan_nap WHERE clan_a = ${Math.min(clanB, clanC)} AND clan_b = ${Math.max(clanB, clanC)}`);
    // Acceptance is always logged, even after the unsolicited notification budget is empty.
    expect(await callAsPlayer(c, "accept_clan_nap", [Number(col(offer, "nap_id", 0))])).toBe("");
    const cLogs = await querySqlAsOwner(`SELECT detail FROM game_log2 WHERE player_id = x'${await identityOf(c)}' AND log_type = 'clan_nap'`);
    expect(cLogs.some((r) => String(col(r, "detail", 0)).includes("log.napAccepted"))).toBe(true);
    expect(await callAsPlayer(b, "cancel_clan_nap", [Number(col(offer, "nap_id", 0))])).toBe("");
    // End the test pact so later flight tests have their original diplomacy.
    expect(await execSql(`DELETE FROM clan_nap WHERE nap_id = ${Number(col(offer, "nap_id", 0))}`)).toBe(true);
    const added = (await querySqlAsOwner(logSql)).filter((r) => !before.has(String(col(r, "log_id", 0))));
    expect(added).toHaveLength(CLAN_NAP_NOTIFICATION_BURST);
    // Refill is persistent and survives the offers disappearing.
    const [meter] = await querySqlAsOwner(`SELECT tick_ms FROM player_rate_meter WHERE identity = x'${playerId}' AND bucket = ${RATE_BUCKET_NAP_NOTIFICATION}`);
    expect(await execSql(`UPDATE player_rate_meter SET tick_ms = ${Number(col(meter, "tick_ms", 0)) - CLAN_NAP_NOTIFICATION_REGEN_MS} WHERE identity = x'${playerId}' AND bucket = ${RATE_BUCKET_NAP_NOTIFICATION}`)).toBe(true);
    expect(await callAsPlayer(c, "offer_clan_nap", [clanA])).toBe("");
    const [refilled] = await querySql(`SELECT nap_id FROM clan_nap WHERE clan_a = ${Math.min(clanA, clanC)} AND clan_b = ${Math.max(clanA, clanC)}`);
    expect((await querySqlAsOwner(logSql)).filter((r) => !before.has(String(col(r, "log_id", 0))))).toHaveLength(CLAN_NAP_NOTIFICATION_BURST + 1);
    expect(await callAsPlayer(c, "cancel_clan_nap", [Number(col(refilled, "nap_id", 0))])).toBe("");
  });

  test("pact offers and acceptances include incoming and outgoing flights of former members", async () => {
    const clanB = await clanOf(b);
    const clanC = await clanOf(c);
    const homeC = await homeOf(c);
    const target = await plantBeside(newcomer, homeC);
    expect(await callAsPlayer(b, "offer_clan_nap", [clanC])).toBe("");
    const [row] = await querySql(`SELECT nap_id FROM clan_nap WHERE offered_by_clan = ${clanB}`);
    const napId = Number(col(row, "nap_id", 0));
    expect(await callAsPlayer(c, "launch_swarm", [homeC.id, target, 10])).toBe("");
    expect(await callAsPlayer(c, "accept_clan_nap", [napId])).toContain("swarm on its way");
    expect(await callAsPlayer(b, "cancel_clan_nap", [napId])).toBe("");
    expect(await callAsPlayer(b, "offer_clan_nap", [clanC])).toContain("swarm on its way");
    await clearFlights(c);

    expect(await callAsPlayer(newcomer, "launch_swarm", [target, homeC.id, 10])).toBe("");
    expect(await callAsPlayer(c, "offer_clan_nap", [clanB])).toContain("swarm on its way");
    await clearFlights(newcomer);

    // Removing departure obligations releases the player and removes them from the flight check.
    expect(await execSql(`DELETE FROM clan_nap_hold WHERE player_id = x'${await identityOf(newcomer)}'`)).toBe(true);
    expect(await callAsPlayer(c, "launch_swarm", [homeC.id, target, 10])).toBe("");
    expect(await callAsPlayer(b, "offer_clan_nap", [clanC])).toBe("");
    const [offer] = await querySql(`SELECT nap_id FROM clan_nap WHERE offered_by_clan = ${clanB}`);
    expect(await callAsPlayer(b, "cancel_clan_nap", [Number(col(offer, "nap_id", 0))])).toBe("");
    await clearFlights(c);
    const homeA = await homeOf(a);
    const nearA = await plantBeside(newcomer, homeA);
    expect(await callAsPlayer(a, "launch_swarm", [homeA.id, nearA, 10])).toBe("");
    await clearFlights(a);
  });

  test("cancelling keeps the pact binding through the notice period", async () => {
    await openPanel(a, "clan");
    await a.getByTestId("clan-pact-cancel").click();
    await a.getByTestId("confirm-dialog").getByRole("button", { name: "Cancel pact", exact: true }).click();
    await expect.poll(() => pactState(a), { timeout: 15000 }).toBe("ending");
    await expect.poll(() => pactState(b), { timeout: 15000 }).toBe("ending");
    const homeA = await homeOf(a);
    const homeB = await homeOf(b);
    expect(await callAsPlayer(a, "launch_swarm", [homeA.id, homeB.id, 10])).toContain(PACT_ERR);
  });

  test("a cancelling pact still gates joins and disbanding preserves member obligations", async () => {
    const homeA = await homeOf(a);
    const target = await plantBeside(newcomer, homeA);
    const inviteId = await invite(b, newcomer, false);
    expect(await callAsPlayer(a, "launch_swarm", [homeA.id, target, 10])).toBe("");
    expect(await callAsPlayer(newcomer, "accept_clan_invite", [inviteId])).toContain("clan pact partner");
    await clearFlights(a);
    expect(await callAsPlayer(newcomer, "accept_clan_invite", [inviteId])).toBe("");
    expect(await callAsPlayer(b, "disband_clan", [])).toBe("");
    // The surviving clan is told at once, and cannot offer to renew with a clan that is gone.
    const logs = await querySqlAsOwner(`SELECT detail FROM game_log2 WHERE player_id = x'${await identityOf(a)}' AND log_type = 'clan_nap'`);
    expect(logs.some((r) => String(col(r, "detail", 0)).includes("log.napClanDisbanded"))).toBe(true);
    await openPanel(a, "clan");
    await expect.poll(() => pactState(a), { timeout: 15000 }).toBe("ending");
    await expect(a.getByTestId("clan-pact-row").first().getByRole("button")).toHaveCount(0);
    expect(await callAsPlayer(a, "launch_swarm", [homeA.id, target, 10])).toContain(PACT_ERR);
    expect(await callAsPlayer(newcomer, "launch_swarm", [target, homeA.id, 10])).toContain(PACT_ERR);
  });
});
