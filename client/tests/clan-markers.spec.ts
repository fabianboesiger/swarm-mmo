import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGameVerified, focusPlayer, querySql } from "./helpers/test-utils";
import { col, identityOf, querySqlAsOwner } from "./helpers/db";

/**
 * Clan markers: a member pins Attack, Defend or Supply on a body for the rest of the clan.
 * The limits and permission rules are pinned by Rust and Vitest tests; this covers what only
 * a live world shows: that a clanmate sees the marker, a non-member does not, the log entry
 * reaches the clanmate, and the ring route sets one.
 */

type MarkerDraw = { body: string; kind: number };

async function markersSeen(page: Page): Promise<MarkerDraw[]> {
  return page.evaluate(
    () => (window as unknown as { __clanMarkers?: { body: string; kind: number }[] }).__clanMarkers ?? [],
  );
}

async function homePlanet(page: Page) {
  const me = await identityOf(page);
  const rows = await querySql(`SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = 0x${me}`);
  expect(rows.length, "player owns no planet").toBeGreaterThan(0);
  return {
    id: Number(col(rows[0], "planet_id", 0)),
    x: Number(col(rows[0], "position_x", 1)),
    y: Number(col(rows[0], "position_y", 2)),
  };
}

test.describe.serial("Clan markers", () => {
  let leader: Page;
  let member: Page;
  let outsider: Page;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(180_000);
    leader = await (await browser.newContext()).newPage();
    member = await (await browser.newContext()).newPage();
    outsider = await (await browser.newContext()).newPage();
    await enterGameVerified(leader);
    await enterGameVerified(member);
    await enterGameVerified(outsider);
    const memberId = await identityOf(member);
    const name = `Mark${Math.random().toString(36).slice(2, 8)}`;
    expect(await callAsPlayer(leader, "create_clan", [name])).toBe("");
    expect(await callAsPlayer(leader, "invite_to_clan", [memberId])).toBe("");
    const [invite] = await querySqlAsOwner(`SELECT invite_id FROM clan_invite2 WHERE to_player = x'${memberId}'`);
    expect(await callAsPlayer(member, "accept_clan_invite", [Number(col(invite, "invite_id", 0))])).toBe("");
  });

  test("a clanmate sees the marker and gets a log entry; a non-member sees nothing", async () => {
    const home = await homePlanet(leader);
    expect(await callAsPlayer(leader, "set_clan_marker", [{ planet: home.id }, 0])).toBe("");

    await expect.poll(async () => (await markersSeen(member)).map((m) => m.body), { timeout: 15000 })
      .toContain(`planet:${home.id}`);
    // The outsider holds no rows for a clan they are not in.
    await outsider.waitForTimeout(1500);
    expect(await markersSeen(outsider)).toEqual([]);

    const memberId = await identityOf(member);
    const logs = await querySqlAsOwner(
      `SELECT log_type FROM game_log2 WHERE player_id = x'${memberId}' AND log_type = 'clan_marker'`,
    );
    expect(logs.length, "the clanmate got no log entry").toBeGreaterThan(0);

    // And the clan panel lists it.
    await member.getByTestId("btn-clan").click();
    await expect(member.getByTestId("clan-marker-row").first()).toBeVisible({ timeout: 10000 });
  });

  test("a new marker replaces the clan's marker on that body", async () => {
    const home = await homePlanet(leader);
    expect(await callAsPlayer(member, "set_clan_marker", [{ planet: home.id }, 2])).toBe("");
    await expect.poll(async () => (await markersSeen(member)).filter((m) => m.body === `planet:${home.id}`), {
      timeout: 15000,
    }).toEqual([{ body: `planet:${home.id}`, kind: 2 }]);
  });

  test("only the setter or the leader can clear", async () => {
    const home = await homePlanet(member);
    expect(await callAsPlayer(member, "set_clan_marker", [{ planet: home.id }, 1])).toBe("");
    // The outsider is not in the clan at all.
    expect(await callAsPlayer(outsider, "set_clan_marker", [{ planet: home.id }, 1])).toContain("Join a clan");
    // The leader may clear a member's marker.
    expect(await callAsPlayer(leader, "clear_clan_marker", [{ planet: home.id }])).toBe("");
    await expect.poll(async () => (await markersSeen(member)).map((m) => m.body), { timeout: 15000 })
      .not.toContain(`planet:${home.id}`);
  });

  test("the ring sets a marker on your own planet", async () => {
    const home = await homePlanet(member);
    await focusPlayer(member);
    await member.waitForTimeout(500);
    const box = (await member.locator("canvas").boundingBox())!;
    await member.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await member.getByTestId("radial-mark").click({ timeout: 10000 });
    await member.getByTestId("marker-defend").click();
    await expect.poll(async () => (await markersSeen(leader)).filter((m) => m.body === `planet:${home.id}`), {
      timeout: 15000,
    }).toEqual([{ body: `planet:${home.id}`, kind: 1 }]);
  });
});
