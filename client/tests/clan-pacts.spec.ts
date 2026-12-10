import { test, expect, type Page } from "./helpers/base-test";
import { callAsOwner, callAsPlayer, enterGameVerified, execSql, openPanel, querySql } from "./helpers/test-utils";
import { col, identityOf, querySqlAsOwner } from "./helpers/db";

/**
 * Non-aggression pacts between clans. The rules (who is bound, offers, renewals, the
 * membership holds) are pinned by the Rust and Vitest tests; this covers the live world:
 * the clan panel flow, the server refusing a send both ways, a new member waiting out the
 * notice period, a swarm landing on a pact partner being lost, and an offer refused while a
 * swarm is in flight.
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

async function invite(leader: Page, joiner: Page) {
  const joinerId = await identityOf(joiner);
  expect(await callAsPlayer(leader, "invite_to_clan", [joinerId])).toBe("");
  const [row] = await querySqlAsOwner(`SELECT invite_id FROM clan_invite2 WHERE to_player = x'${joinerId}'`);
  expect(await callAsPlayer(joiner, "accept_clan_invite", [Number(col(row, "invite_id", 0))])).toBe("");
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

  test("an offer is refused while either clan has a swarm on its way to the other", async () => {
    // C's swarm at B from the test above is still flying.
    const [row] = await querySqlAsOwner(`SELECT clan_id FROM clan2 WHERE name = '${nameB}'`);
    const clanB = Number(col(row, "clan_id", 0));
    expect(await callAsPlayer(c, "offer_clan_nap", [clanB])).toContain("swarm on its way");
  });

  test("a new member is covered only after the notice period, and a swarm landing on a covered body is lost", async () => {
    test.setTimeout(300_000);
    await invite(b, newcomer);
    const newcomerId = await identityOf(newcomer);
    // Joined just now: the pact does not cover them yet.
    const holds = await querySqlAsOwner(`SELECT hold_id FROM clan_nap_hold WHERE player_id = x'${newcomerId}'`);
    expect(holds.length, "joining wrote no hold").toBe(1);

    // Give the newcomer a planet beside A's home, so the flight is short.
    const homeA = await homeOf(a);
    const target = await plantBeside(newcomer, homeA);

    expect(await callAsPlayer(a, "launch_swarm", [homeA.id, target, 10]), "a newcomer is not covered yet").toBe("");

    // Lift the hold as if the notice period had passed. The swarm is now aimed at a body
    // the pact covers, and is lost on arrival.
    expect(await execSql(`DELETE FROM clan_nap_hold WHERE player_id = x'${newcomerId}'`)).toBe(true);
    const aId = await identityOf(a);
    const [flight] = await querySql(`SELECT arrival_time FROM swarm WHERE target_planet_id = ${target}`);
    const due = Number(col(flight, "arrival_time", 0)) / 1000;
    await expect
      .poll(async () => (await querySql(`SELECT swarm_id FROM swarm WHERE target_planet_id = ${target}`)).length, {
        timeout: Math.max(0, due - Date.now()) + 30000,
      })
      .toBe(0);
    const kept = await querySql(`SELECT planet_id FROM planet WHERE planet_id = ${target} AND owner_key = x'${newcomerId}'`);
    expect(kept.length, "the swarm fought instead of being lost").toBe(1);
    const logs = await querySqlAsOwner(`SELECT log_type FROM game_log2 WHERE player_id = x'${aId}' AND log_type = 'clan_nap'`);
    expect(logs.length, "the sender got no pact log").toBeGreaterThan(0);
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
});
