/**
 * The clan membership lifecycle, driven entirely through ClanPanel's own controls.
 *
 * Every reducer here already has a guard test in z-clan-guards.spec.ts, which calls it
 * directly over the HTTP endpoint. That proves the module refuses the wrong caller; it says
 * nothing about whether a button is wired to it. This file is the other half: it clicks the
 * control a player clicks and asserts the row the reducer was supposed to write.
 *
 * Creation, the leaderboard invite route, accept, promote and demote are covered by
 * clan-roles.spec.ts. What is left, and what this file owns, is the panel's own invite
 * field, Decline, Cancel, Kick, Leave and Disband.
 *
 * Assertions read the database rather than the panel wherever the panel could be right for
 * the wrong reason: a member row disappearing from a list is also what a re-render with a
 * stale subscription looks like.
 */
import { test, expect, type Page } from "./helpers/base-test";
import type { Browser, BrowserContext } from "@playwright/test";
import { enterGameVerified, resetModuleState, querySql, openPanel, settleTutorialToasts } from "./helpers/test-utils";
import { col, hex, identityOf, querySqlAsOwner } from "./helpers/db";

test.beforeAll(async () => { await resetModuleState(); });

/** Open the clan panel. Closing and reopening is how the panel picks up another player's writes. */
async function openClanPanel(page: Page) {
  await openPanel(page, "clan");
}

async function closePanel(page: Page) {
  await page.locator(".side-panel button[aria-label='Close']").click();
  await expect(page.locator(".side-panel")).toHaveCount(0);
}

/** The auto-assigned `Guest-xxxx` name the server gave this identity. */
async function usernameOf(page: Page): Promise<string> {
  const id = await identityOf(page);
  const rows = await querySql(`SELECT username FROM player WHERE identity = x'${id}'`);
  expect(rows.length, "player row not found for this page").toBe(1);
  const name = String(col(rows[0], "username", 0));
  expect(name, "player has no username to invite by").toBeTruthy();
  return name;
}

async function clanIdNamed(name: string): Promise<number | null> {
  const rows = await querySql(`SELECT clan_id FROM clan2 WHERE name = '${name}'`);
  return rows.length === 0 ? null : Number(col(rows[0], "clan_id", 0));
}

async function memberIdentities(clanId: number): Promise<string[]> {
  const rows = await querySql(`SELECT player_id FROM clan_member2 WHERE clan_id = ${clanId}`);
  return rows.map((r) => hex(col(r, "player_id", 0))).sort();
}

async function inviteCount(clanId: number): Promise<number> {
  return (await querySqlAsOwner(`SELECT invite_id FROM clan_invite2 WHERE clan_id = ${clanId}`)).length;
}

/** Create a clan through the panel and return its id, asserting the row landed. */
async function createClan(page: Page, name: string): Promise<number> {
  await openClanPanel(page);
  await page.getByPlaceholder("Clan name").fill(name);
  await page.getByRole("button", { name: "Create clan" }).click();
  // The badge is the panel's own confirmation; the row is the server's.
  await expect(page.getByText("OWNER").first()).toBeVisible({ timeout: 10000 });
  await expect.poll(() => clanIdNamed(name), { timeout: 10000 }).not.toBeNull();
  const id = await clanIdNamed(name);
  expect(id).not.toBeNull();
  return id!;
}

/**
 * Invite `username` from inside the clan panel's own INVITE PLAYER field, and wait for the
 * invite row. This is the route the panel offers a manager; every other spec invites through
 * PlayerPanel off the leaderboard instead, so without this the field has no coverage.
 */
async function inviteByUsername(page: Page, username: string, clanId: number) {
  const before = await inviteCount(clanId);
  await page.getByPlaceholder("Username").fill(username);
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await expect.poll(() => inviteCount(clanId), { timeout: 10000 }).toBe(before + 1);
}

/**
 * Two players in their own contexts, both in the game and verified: founding, inviting
 * and accepting all require it now (see CLAUDE.md's guest-account rules).
 */
async function twoPlayers(browser: Browser): Promise<{
  ctxA: BrowserContext; ctxB: BrowserContext; a: Page; b: Page;
}> {
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  const a = await ctxA.newPage();
  const b = await ctxB.newPage();
  await enterGameVerified(a);
  await enterGameVerified(b);
  return { ctxA, ctxB, a, b };
}

test.describe("Clan panel: creation and its own invite field", () => {
  test("a refused invite says so and keeps the name in the field", async ({ browser }) => {
    const { ctxA, ctxB, a, b } = await twoPlayers(browser);
    // The tutorial seeded on entry ends in a delayed "Unlocked: ..." toast, and there is one
    // toast slot: on a slow run it lands after the refusal and replaces it.
    await settleTutorialToasts(a);
    const bName = await usernameOf(b);
    const clanId = await createClan(a, "RefusedClan");
    await inviteByUsername(a, bName, clanId);

    // The same name again: the server refuses a second pending invite, which the panel
    // cannot know in advance.
    await a.getByPlaceholder("Username").fill(bName);
    await a.getByRole("button", { name: "Invite", exact: true }).click();
    await expect(a.getByTestId("toast")).toContainText("Invite refused", { timeout: 10000 });
    await expect(a.getByPlaceholder("Username")).toHaveValue(bName);
    expect(await inviteCount(clanId)).toBe(1);

    await ctxA.close();
    await ctxB.close();
  });

  test("creating a clan writes the clan and enrols the creator", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await enterGameVerified(page);

    const me = await identityOf(page);
    const clanId = await createClan(page, "FoundedClan");

    const rows = await querySql(`SELECT clan_id, leader FROM clan2 WHERE clan_id = ${clanId}`);
    expect(rows.length, "the clan row is missing").toBe(1);
    expect(hex(col(rows[0], "leader", 1)), "the creator is not the leader").toBe(hex(me));
    expect(await memberIdentities(clanId), "the creator was not enrolled").toEqual([hex(me)]);

    await ctx.close();
  });

  test("an empty name is refused in the form, and no clan is created", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await enterGameVerified(page);

    const before = (await querySql("SELECT clan_id FROM clan2")).length;
    await openClanPanel(page);
    // Whitespace only: `handleCreate` trims before checking, so this exercises the
    // client-side guard rather than the server's own empty-name refusal.
    await page.getByPlaceholder("Clan name").fill("   ");
    await page.getByRole("button", { name: "Create clan" }).click();

    await expect(page.getByText("Name cannot be empty")).toBeVisible();
    // Still on the create form, and the world gained no clan.
    await expect(page.getByRole("button", { name: "Create clan" })).toBeVisible();
    expect((await querySql("SELECT clan_id FROM clan2")).length).toBe(before);

    await ctx.close();
  });

  test("an unknown username is refused without sending an invite", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await enterGameVerified(page);

    const clanId = await createClan(page, "TypoClan");
    await page.getByPlaceholder("Username").fill("NoSuchPlayer9999");
    await page.getByRole("button", { name: "Invite", exact: true }).click();

    await expect(page.getByText("Player not found")).toBeVisible();
    expect(await inviteCount(clanId), "an invite was sent for a name that matches nobody").toBe(0);

    await ctx.close();
  });

  test("the panel's invite field invites the named player", async ({ browser }) => {
    const { ctxA, ctxB, a, b } = await twoPlayers(browser);

    const bName = await usernameOf(b);
    const bId = await identityOf(b);
    const clanId = await createClan(a, "NamedInviteClan");
    await inviteByUsername(a, bName, clanId);

    const rows = await querySqlAsOwner(`SELECT to_player FROM clan_invite2 WHERE clan_id = ${clanId}`);
    expect(rows.length).toBe(1);
    expect(hex(col(rows[0], "to_player", 0)), "the invite went to the wrong player").toBe(hex(bId));

    // The invited player's panel offers the invite.
    await openClanPanel(b);
    await expect(b.getByText("NamedInviteClan").first()).toBeVisible({ timeout: 15000 });
    await expect(b.getByRole("button", { name: "Join" })).toBeVisible();

    await ctxA.close();
    await ctxB.close();
  });

  test("Cancel withdraws an outgoing invite", async ({ browser }) => {
    const { ctxA, ctxB, a, b } = await twoPlayers(browser);

    const bName = await usernameOf(b);
    const clanId = await createClan(a, "WithdrawClan");
    await inviteByUsername(a, bName, clanId);

    // The outgoing row appears under the invite field, with its own Cancel invite button.
    const outgoing = a.locator(".side-panel").getByText(bName, { exact: true });
    await expect(outgoing).toBeVisible({ timeout: 10000 });
    await a.getByRole("button", { name: "Cancel invite", exact: true }).click();

    await expect.poll(() => inviteCount(clanId), { timeout: 10000 }).toBe(0);
    // And the invitee's panel loses it, rather than offering a Join that would now fail.
    await openClanPanel(b);
    await expect(b.getByRole("button", { name: "Join" })).toHaveCount(0, { timeout: 15000 });

    await ctxA.close();
    await ctxB.close();
  });
});

test.describe("Clan panel: leaving, declining, kicking, disbanding", () => {
  test("Decline drops the invite and joins nothing", async ({ browser }) => {
    const { ctxA, ctxB, a, b } = await twoPlayers(browser);

    const bName = await usernameOf(b);
    const bId = await identityOf(b);
    const clanId = await createClan(a, "DeclineClan");
    await inviteByUsername(a, bName, clanId);

    await openClanPanel(b);
    await expect(b.getByText("DeclineClan").first()).toBeVisible({ timeout: 15000 });
    await b.getByRole("button", { name: "Decline" }).click();

    await expect.poll(() => inviteCount(clanId), { timeout: 10000 }).toBe(0);
    const members = await memberIdentities(clanId);
    expect(members, "declining still joined the clan").not.toContain(hex(bId));
    // The panel falls back to the create form, so the invite is gone from the UI too.
    await expect(b.getByRole("button", { name: "Create clan" })).toBeVisible({ timeout: 10000 });

    await ctxA.close();
    await ctxB.close();
  });

  test("Leave Clan removes a plain member and leaves the clan standing", async ({ browser }) => {
    const { ctxA, ctxB, a, b } = await twoPlayers(browser);

    const aId = await identityOf(a);
    const bId = await identityOf(b);
    const bName = await usernameOf(b);
    const clanId = await createClan(a, "LeaveClan");
    await inviteByUsername(a, bName, clanId);

    await openClanPanel(b);
    await b.getByRole("button", { name: "Join" }).click();
    await expect.poll(() => memberIdentities(clanId), { timeout: 15000 }).toEqual(
      [hex(aId), hex(bId)].sort()
    );

    // A member sees Leave, never Disband: that button belongs to the owner.
    await expect(b.getByRole("button", { name: "Disband clan" })).toHaveCount(0);
    await b.getByRole("button", { name: "Leave clan" }).click();
    // Leaving asks first: rejoining needs a new invite.
    const dialog = b.getByTestId("confirm-dialog");
    await expect(dialog).toBeVisible();
    expect(await memberIdentities(clanId), "left before confirming").toHaveLength(2);
    await dialog.getByRole("button", { name: "Leave clan" }).click();

    await expect.poll(() => memberIdentities(clanId), { timeout: 10000 }).toEqual([hex(aId)]);
    expect(await clanIdNamed("LeaveClan"), "leaving destroyed the clan").toBe(clanId);
    await expect(b.getByRole("button", { name: "Create clan" })).toBeVisible({ timeout: 10000 });

    await ctxA.close();
    await ctxB.close();
  });

  test("Kick removes the member the row belongs to", async ({ browser }) => {
    const { ctxA, ctxB, a, b } = await twoPlayers(browser);

    const aId = await identityOf(a);
    const bId = await identityOf(b);
    const bName = await usernameOf(b);
    const clanId = await createClan(a, "KickClan");
    await inviteByUsername(a, bName, clanId);

    await openClanPanel(b);
    await b.getByRole("button", { name: "Join" }).click();
    await expect.poll(() => memberIdentities(clanId), { timeout: 15000 }).toEqual(
      [hex(aId), hex(bId)].sort()
    );

    // Reopen so the owner's panel holds the new member row, then kick from it.
    await closePanel(a);
    await openClanPanel(a);
    const kick = a.getByRole("button", { name: "Kick" });
    await expect(kick, "no Kick button on the member row").toHaveCount(1, { timeout: 10000 });
    await kick.click();
    const dialog = a.getByTestId("confirm-dialog");
    await expect(dialog).toContainText(bName);
    await dialog.getByRole("button", { name: "Kick" }).click();

    await expect.poll(() => memberIdentities(clanId), { timeout: 10000 }).toEqual([hex(aId)]);
    // The kicked player's panel returns to the create form on its own.
    await expect(b.getByRole("button", { name: "Create clan" })).toBeVisible({ timeout: 15000 });

    await ctxA.close();
    await ctxB.close();
  });

  test("Disband deletes the clan and every membership in it", async ({ browser }) => {
    const { ctxA, ctxB, a, b } = await twoPlayers(browser);

    const bName = await usernameOf(b);
    const clanId = await createClan(a, "DoomedClan");
    await inviteByUsername(a, bName, clanId);
    await openClanPanel(b);
    await b.getByRole("button", { name: "Join" }).click();
    await expect.poll(async () => (await memberIdentities(clanId)).length, { timeout: 15000 }).toBe(2);

    await closePanel(a);
    await openClanPanel(a);
    await a.getByRole("button", { name: "Disband clan" }).click();
    // The one clan action that also takes the checkbox: it ends the clan for everyone.
    const dialog = a.getByTestId("confirm-dialog");
    const confirm = dialog.getByRole("button", { name: "Disband clan" });
    await expect(confirm).toBeDisabled();
    await dialog.getByRole("checkbox").check();
    await confirm.click();

    await expect.poll(() => clanIdNamed("DoomedClan"), { timeout: 10000 }).toBeNull();
    expect(await memberIdentities(clanId), "memberships outlived the clan").toEqual([]);
    // Both players are back to being clanless.
    await expect(a.getByRole("button", { name: "Create clan" })).toBeVisible({ timeout: 10000 });
    await expect(b.getByRole("button", { name: "Create clan" })).toBeVisible({ timeout: 15000 });

    await ctxA.close();
    await ctxB.close();
  });
});
