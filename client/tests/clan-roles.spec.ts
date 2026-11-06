import { test, expect, type Page } from "./helpers/base-test";
import type { Browser } from "@playwright/test";
import { enterGame, enterGameVerified, resetModuleState } from "./helpers/test-utils";

test.beforeAll(async () => { await resetModuleState(); });

test.describe("Clan Roles", () => {
  test("a clanless player is told energy, tech and prestige are not shared", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await enterGameVerified(page);

    await page.locator("[title='Clan']").click();
    const note = page.getByTestId("clan-energy-note");
    await expect(note).toBeVisible({ timeout: 10000 });
    await expect(note).toContainText("never shared");
    await expect(note).toContainText("clan ally's sun or base");

    // Once in a clan the note is gone: it only answers the question before joining.
    await page.getByPlaceholder("Clan name").fill("NoteClan");
    await page.getByRole("button", { name: "Create clan" }).click();
    await expect(page.getByText("OWNER").first()).toBeVisible({ timeout: 10000 });
    await expect(note).toHaveCount(0);

    await ctx.close();
  });

  test("clan creator is shown as OWNER", async ({ browser }) => {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();

    // Clans require a verified account; see CLAUDE.md's guest-account rules.
    await enterGameVerified(page);
    await page.waitForTimeout(2000);

    await page.locator("[title='Clan']").click();
    await page.waitForTimeout(500);
    await page.getByPlaceholder("Clan name").fill("OwnerClan");
    await page.getByRole("button", { name: "Create clan" }).click();
    await page.waitForTimeout(2000);

    // Creator is the owner
    await expect(page.getByText("OWNER").first()).toBeVisible({ timeout: 5000 });

    await ctx.close();
  });

  test("owner can promote a member to leader and grant invite rights", async ({ browser }) => {
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const page1 = await ctx1.newPage();
    const page2 = await ctx2.newPage();

    // Clans require a verified account; see CLAUDE.md's guest-account rules.
    await enterGameVerified(page1);
    await enterGameVerified(page2);
    await page1.waitForTimeout(3000);

    // Get player 2's name
    await page2.locator("[title='Account']").click();
    await page2.waitForTimeout(500);
    const p2Name = await page2
      .locator(".side-panel")
      .getByText(/Guest-/i)
      .first()
      .textContent();
    await page2.locator(".side-panel button[aria-label='Close']").click();
    await page2.waitForTimeout(300);

    // Player 1 creates a clan
    await page1.locator("[title='Clan']").click();
    await page1.waitForTimeout(500);
    await page1.getByPlaceholder("Clan name").fill("RoleClan");
    await page1.getByRole("button", { name: "Create clan" }).click();
    await page1.waitForTimeout(2000);
    await page1.locator(".side-panel button[aria-label='Close']").click();
    await page1.waitForTimeout(300);

    // Player 1 invites Player 2 via leaderboard
    await page1.locator("[title='Leaderboard']").click();
    await page1.waitForTimeout(1000);
    const p2Cell = page1
      .locator(".side-panel table tbody tr")
      .filter({ hasText: p2Name! });
    expect(await p2Cell.count()).toBeGreaterThan(0);
    await p2Cell.first().click();
    await page1.waitForTimeout(500);

    const inviteBtn = page1.getByRole("button", { name: "Invite to clan" });
    await expect(inviteBtn).toBeVisible({ timeout: 5000 });
    await inviteBtn.click();
    await page1.waitForTimeout(2000);

    // Player 2 accepts the invite
    await page2.locator("[title='Clan']").click();
    await page2.waitForTimeout(1000);
    await expect(page2.getByText(/RoleClan/i).first()).toBeVisible({ timeout: 15000 });
    await page2.getByRole("button", { name: "Join" }).click();
    await page2.waitForTimeout(2000);

    // Player 2 is a plain member: no INVITE PLAYER controls
    await expect(page2.getByText("Invite player")).not.toBeVisible();

    // Player 1 opens clan panel and promotes Player 2
    await page1.locator(".side-panel button[aria-label='Close']").click();
    await page1.waitForTimeout(300);
    await page1.locator("[title='Clan']").click();
    await page1.waitForTimeout(1000);

    const promoteBtn = page1.getByRole("button", { name: "Promote" });
    await expect(promoteBtn).toBeVisible({ timeout: 5000 });
    await promoteBtn.click();
    await page1.waitForTimeout(1500);

    // Member row now shows the LEADER badge and a Demote button
    await expect(page1.getByText("LEADER").first()).toBeVisible({ timeout: 5000 });
    await expect(page1.getByRole("button", { name: "Demote" })).toBeVisible();

    // Player 2 now sees leader controls (INVITE PLAYER section)
    await page2.waitForTimeout(1500);
    await expect(page2.getByText("Invite player")).toBeVisible({ timeout: 5000 });

    // Owner can demote back to member
    await page1.getByRole("button", { name: "Demote" }).click();
    await page1.waitForTimeout(1500);
    await expect(page2.getByText("Invite player")).not.toBeVisible({ timeout: 5000 });

    await ctx1.close();
    await ctx2.close();
  });
});

/**
 * What the clan_invite subscription actually delivers to each client.
 *
 * These read the client's row cache rather than the UI, because the subscription — not the
 * rendering — is what decides which invites a browser holds. The clan here is deliberately
 * created AFTER the players connect: a subscription scoped with a `clan_id` taken at connect
 * time would be frozen on "no clan" and the inviter would see none of its own invites.
 */
test.describe.serial("Clan invite visibility", () => {
  let ctxInviter: Awaited<ReturnType<Browser["newContext"]>>;
  let ctxInvitee: Awaited<ReturnType<Browser["newContext"]>>;
  let ctxBystander: Awaited<ReturnType<Browser["newContext"]>>;
  let inviter: Page;
  let invitee: Page;
  let bystander: Page;

  async function invitesOn(page: Page): Promise<{ total: number; toMe: number; forMyClan: number }> {
    return page.evaluate(() => {
      /* eslint-disable @typescript-eslint/no-explicit-any -- generated row types */
      const w = window as unknown as { __spacetimeDbConn?: any; __testIdentity?: string };
      const conn = w.__spacetimeDbConn;
      if (!conn) return { total: -1, toMe: -1, forMyClan: -1 };
      const me = w.__testIdentity || "";
      const myClans = new Set(
        [...conn.db.clan_member2.iter()]
          .filter((m: any) => m.playerId.toHexString() === me)
          .map((m: any) => String(m.clanId))
      );
      const rows = [...conn.db.clan_invite2.iter()];
      return {
        total: rows.length,
        toMe: rows.filter((i: any) => i.toPlayer.toHexString() === me).length,
        forMyClan: rows.filter((i: any) => myClans.has(String(i.clanId))).length,
      };
      /* eslint-enable @typescript-eslint/no-explicit-any */
    });
  }

  test.beforeAll(async ({ browser }) => {
    ctxInviter = await browser.newContext();
    ctxInvitee = await browser.newContext();
    ctxBystander = await browser.newContext();
    inviter = await ctxInviter.newPage();
    invitee = await ctxInvitee.newPage();
    bystander = await ctxBystander.newPage();

    // Clans require a verified account; see CLAUDE.md's guest-account rules. The
    // bystander only ever observes its own (empty) invite set, so it stays a guest.
    await enterGameVerified(inviter);
    await enterGameVerified(invitee);
    await enterGame(bystander);
    await inviter.waitForTimeout(3000);

    // Read the invitee's display name so the inviter can find them on the leaderboard.
    await invitee.locator("[title='Account']").click();
    await invitee.waitForTimeout(500);
    const inviteeName = await invitee
      .locator(".side-panel")
      .getByText(/Guest-/i)
      .first()
      .textContent();
    await invitee.locator(".side-panel button[aria-label='Close']").click();
    await invitee.waitForTimeout(300);

    // Clan created after connecting — see the note on this describe block.
    await inviter.locator("[title='Clan']").click();
    await inviter.waitForTimeout(500);
    await inviter.getByPlaceholder("Clan name").fill("VisibilityClan");
    await inviter.getByRole("button", { name: "Create clan" }).click();
    await inviter.waitForTimeout(2000);
    await inviter.locator(".side-panel button[aria-label='Close']").click();
    await inviter.waitForTimeout(300);

    await inviter.locator("[title='Leaderboard']").click();
    await inviter.waitForTimeout(1000);
    const cell = inviter
      .locator(".side-panel table tbody tr")
      .filter({ hasText: inviteeName! });
    expect(await cell.count()).toBeGreaterThan(0);
    await cell.first().click();
    await inviter.waitForTimeout(500);
    const inviteBtn = inviter.getByRole("button", { name: "Invite to clan" });
    await expect(inviteBtn).toBeVisible({ timeout: 5000 });
    await inviteBtn.click();
    await inviter.waitForTimeout(2500);
  });

  test.afterAll(async () => {
    await ctxInviter.close();
    await ctxInvitee.close();
    await ctxBystander.close();
  });

  test("the invitee receives the invite addressed to them", async () => {
    const seen = await invitesOn(invitee);
    expect(seen.toMe).toBe(1);
  });

  test("the inviting clan sees its own outgoing invite", async () => {
    // Also the regression guard for a clan_id filter captured at connect time: this clan
    // did not exist when the subscription was first built.
    const seen = await invitesOn(inviter);
    expect(seen.forMyClan).toBe(1);
  });

  test("an uninvolved player receives no invite rows at all", async () => {
    // The subscription is scoped to invites addressed to me plus my clan's own, so a player
    // with no relationship to this invite never receives the row. Before that every client
    // subscribed `SELECT * FROM clan_invite2` and cached invites between two other parties.
    const seen = await invitesOn(bystander);
    expect(seen.total).toBe(0);
  });
});
