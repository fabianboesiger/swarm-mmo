import { test, expect } from "./helpers/base-test";
import {
  enterGame,
  enterGameVerified,
  callAsPlayer,
  execSql,
  querySql,
  runMigrations,
  resetModuleState,
} from "./helpers/test-utils";
import { col, identityOf, querySqlAsOwner } from "./helpers/db";

/**
 * Guests cannot found, join or be invited into a clan. See CLAUDE.md's guest-account
 * rules and `clan_ops::require_verified_for_clan`.
 *
 * `clan-roles.spec.ts`, `z-alliances.spec.ts` and `z-clan-guards.spec.ts` cover the
 * verified-account paths; this file is the other half, the refusals a guest hits, plus
 * the migration that purges guests out of clans that predate the gate.
 *
 * `z-` prefixed and resetting: it creates clans, which is global state no other spec can
 * work around.
 */

async function clanIdOf(name: string): Promise<number | null> {
  const rows = await querySql(`SELECT clan_id FROM clan2 WHERE name = '${name}'`);
  return rows.length === 0 ? null : Number(col(rows[0], "clan_id", 0));
}

async function memberCount(clanId: number): Promise<number> {
  return (await querySql(`SELECT member_id FROM clan_member2 WHERE clan_id = ${clanId}`)).length;
}

async function inviteCount(clanId: number): Promise<number> {
  return (await querySqlAsOwner(`SELECT invite_id FROM clan_invite2 WHERE clan_id = ${clanId}`)).length;
}

test.describe.serial("Guests cannot use clans", () => {
  test.beforeAll(async () => { await resetModuleState(); });

  test("a guest cannot found a clan, over the reducer or the panel", async ({ page }) => {
    await enterGame(page);

    expect(await callAsPlayer(page, "create_clan", ["GuestFounded"])).toContain(
      "Verify your email to join a clan",
    );
    expect(await clanIdOf("GuestFounded")).toBeNull();

    // The panel offers the verify message instead of the create form.
    await page.locator("[title='Clan']").click();
    await expect(page.getByText("Verify your email to found or join a clan.")).toBeVisible({ timeout: 5000 });
    await expect(page.getByPlaceholder("Clan name")).toHaveCount(0);
  });

  test("a verified owner cannot invite a guest, over the reducer or the panel", async ({ browser }) => {
    const ownerCtx = await browser.newContext();
    const guestCtx = await browser.newContext();
    const owner = await ownerCtx.newPage();
    const guest = await guestCtx.newPage();

    await enterGameVerified(owner);
    await enterGame(guest);
    const guestId = await identityOf(guest);

    expect(await callAsPlayer(owner, "create_clan", ["NoGuestsHere"])).toBe("");
    const clanId = await clanIdOf("NoGuestsHere");
    expect(clanId).not.toBeNull();

    expect(await callAsPlayer(owner, "invite_to_clan", [guestId])).toContain(
      "That player has not verified their email",
    );
    expect(await inviteCount(clanId!)).toBe(0);

    // PlayerPanel offers no invite button for an unverified target. Reach it through the
    // leaderboard, the same route clan-roles.spec.ts uses. The name comes from the
    // database rather than the guest's own panel, which nothing here has opened.
    const rows = await querySql(`SELECT username FROM player WHERE identity = x'${guestId}'`);
    const name = String(col(rows[0], "username", 0));

    await owner.locator("[title='Leaderboard']").click();
    const cell = owner
      .locator(".side-panel table tbody tr[role='button']")
      .filter({ hasText: name });
    await expect.poll(() => cell.count(), { timeout: 10000 }).toBeGreaterThan(0);
    await cell.first().click();

    await expect(owner.getByRole("button", { name: "Invite to clan" })).toHaveCount(0, { timeout: 5000 });

    await ownerCtx.close();
    await guestCtx.close();
  });

  test("a guest cannot accept a clan invite even if one is seeded directly", async ({ browser }) => {
    const ownerCtx = await browser.newContext();
    const guestCtx = await browser.newContext();
    const owner = await ownerCtx.newPage();
    const guest = await guestCtx.newPage();

    await enterGameVerified(owner);
    await enterGame(guest);
    const guestId = await identityOf(guest);

    expect(await callAsPlayer(owner, "create_clan", ["SeededInvite"])).toBe("");
    const clanId = await clanIdOf("SeededInvite");
    expect(clanId).not.toBeNull();

    const ownerId = await identityOf(owner);
    // Seeded directly rather than through invite_to_clan, which already refuses a guest
    // target — this is the defense-in-depth check that accept_clan_invite refuses on its
    // own, in case a stale invite ever exists (e.g. from before this gate shipped).
    expect(
      await execSql(
        `INSERT INTO clan_invite2 (invite_id, clan_id, to_player, from_player) ` +
          `VALUES (0, ${clanId}, x'${guestId}', x'${ownerId}')`,
      ),
    ).toBe(true);
    const [invite] = await querySqlAsOwner(`SELECT invite_id FROM clan_invite2 WHERE clan_id = ${clanId}`);
    expect(invite, "the seeded invite is missing").toBeDefined();
    const inviteId = Number(col(invite, "invite_id", 0));

    expect(await callAsPlayer(guest, "accept_clan_invite", [inviteId])).toContain(
      "Verify your email to join a clan",
    );
    expect(await memberCount(clanId!)).toBe(1);

    await ownerCtx.close();
    await guestCtx.close();
  });

  test("the migration disbands a guest-led clan and drops guests from surviving ones", async ({ browser }) => {
    const guestOwnerCtx = await browser.newContext();
    const verifiedOwnerCtx = await browser.newContext();
    const guestMemberCtx = await browser.newContext();
    const verifiedMemberCtx = await browser.newContext();
    const guestOwner = await guestOwnerCtx.newPage();
    const verifiedOwner = await verifiedOwnerCtx.newPage();
    const guestMember = await guestMemberCtx.newPage();
    const verifiedMember = await verifiedMemberCtx.newPage();

    await enterGame(guestOwner);
    await enterGameVerified(verifiedOwner);
    await enterGame(guestMember);
    await enterGameVerified(verifiedMember);

    const guestOwnerId = await identityOf(guestOwner);
    const verifiedOwnerId = await identityOf(verifiedOwner);
    const guestMemberId = await identityOf(guestMember);
    const verifiedMemberId = await identityOf(verifiedMember);

    // A clan led by a guest — seeded directly, since create_clan itself now refuses a
    // guest and this world has to predate the gate to prove the migration cleans it up.
    expect(
      await execSql(
        `INSERT INTO clan2 (clan_id, name, name_lower, leader) ` +
          `VALUES (0, 'GuestLed', 'guestled', x'${guestOwnerId}')`,
      ),
    ).toBe(true);
    const guestLedId = await clanIdOf("GuestLed");
    expect(guestLedId).not.toBeNull();
    await execSql(
      `INSERT INTO clan_member2 (member_id, clan_id, player_id, role) ` +
        `VALUES (0, ${guestLedId}, x'${guestOwnerId}', 0)`,
    );
    await execSql(
      `INSERT INTO clan_invite2 (invite_id, clan_id, to_player, from_player) ` +
        `VALUES (0, ${guestLedId}, x'${verifiedMemberId}', x'${guestOwnerId}')`,
    );

    // A clan led by a verified player, with one verified and one guest member.
    expect(
      await execSql(
        `INSERT INTO clan2 (clan_id, name, name_lower, leader) ` +
          `VALUES (0, 'MixedRoster', 'mixedroster', x'${verifiedOwnerId}')`,
      ),
    ).toBe(true);
    const mixedId = await clanIdOf("MixedRoster");
    expect(mixedId).not.toBeNull();
    await execSql(
      `INSERT INTO clan_member2 (member_id, clan_id, player_id, role) ` +
        `VALUES (0, ${mixedId}, x'${verifiedOwnerId}', 0)`,
    );
    await execSql(
      `INSERT INTO clan_member2 (member_id, clan_id, player_id, role) ` +
        `VALUES (0, ${mixedId}, x'${guestMemberId}', 0)`,
    );

    expect(await runMigrations()).toBe(true);

    // The guest-led clan is gone entirely: the clan row, its member, and its invite.
    expect(await clanIdOf("GuestLed")).toBeNull();
    expect(await querySql(`SELECT member_id FROM clan_member2 WHERE clan_id = ${guestLedId}`)).toHaveLength(0);
    expect(await querySqlAsOwner(`SELECT invite_id FROM clan_invite2 WHERE clan_id = ${guestLedId}`)).toHaveLength(0);

    // The mixed clan survives, minus its guest member.
    expect(await clanIdOf("MixedRoster")).toBe(mixedId);
    const remaining = await querySql(`SELECT player_id FROM clan_member2 WHERE clan_id = ${mixedId}`);
    expect(remaining).toHaveLength(1);

    // Idempotent: running it again changes nothing further.
    expect(await runMigrations()).toBe(true);
    expect(await clanIdOf("MixedRoster")).toBe(mixedId);
    expect(await querySql(`SELECT player_id FROM clan_member2 WHERE clan_id = ${mixedId}`)).toHaveLength(1);

    await guestOwnerCtx.close();
    await verifiedOwnerCtx.close();
    await guestMemberCtx.close();
    await verifiedMemberCtx.close();
  });

  test("an orphaned clan_member row does not abort the migration for every other clan", async ({ browser }) => {
    // Regression test: `migrate_purge_guest_clans` used to look up a dropped member's
    // clan with `leader_by_clan[&member.clan_id]`, a HashMap index that panics on a
    // missing key. A `clan_member2` row that outlived its clan — orphaned rows are, per
    // this codebase's own history, the most-repeated bug it has had — hit exactly that,
    // and a panic aborts the WHOLE `migration_update` transaction: every disband and
    // drop this pass had already made in the same call rolled back too, not just the
    // orphaned row. This seeds one alongside a plain guest-led clan and asserts both are
    // gone afterwards, and that the call itself still reports success.
    const orphanCtx = await browser.newContext();
    const guestOwnerCtx = await browser.newContext();
    const orphan = await orphanCtx.newPage();
    const guestOwner = await guestOwnerCtx.newPage();

    await enterGame(orphan);
    await enterGame(guestOwner);
    const orphanId = await identityOf(orphan);
    const guestOwnerId = await identityOf(guestOwner);

    const bogusClanId = 999999999;
    expect(
      await execSql(
        `INSERT INTO clan_member2 (member_id, clan_id, player_id, role) ` +
          `VALUES (0, ${bogusClanId}, x'${orphanId}', 0)`,
      ),
    ).toBe(true);

    expect(
      await execSql(
        `INSERT INTO clan2 (clan_id, name, name_lower, leader) ` +
          `VALUES (0, 'OrphanNeighbour', 'orphanneighbour', x'${guestOwnerId}')`,
      ),
    ).toBe(true);
    const neighbourId = await clanIdOf("OrphanNeighbour");
    expect(neighbourId).not.toBeNull();
    await execSql(
      `INSERT INTO clan_member2 (member_id, clan_id, player_id, role) ` +
        `VALUES (0, ${neighbourId}, x'${guestOwnerId}', 0)`,
    );

    expect(await runMigrations()).toBe(true);

    expect(await querySql(`SELECT member_id FROM clan_member2 WHERE clan_id = ${bogusClanId}`)).toHaveLength(0);
    expect(await clanIdOf("OrphanNeighbour")).toBeNull();

    await orphanCtx.close();
    await guestOwnerCtx.close();
  });
});
