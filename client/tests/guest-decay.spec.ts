/**
 * Guest decay: an unverified account that has gone quiet is deleted with every row it held,
 * unless it holds credits or invites, which keep the account and cost it only its world.
 *
 * `process_guest_decay` runs hourly and refuses every caller but the scheduler, so these
 * drive the same pass through the service-only `run_guest_decay`, after backdating the
 * account with `age_player_activity`.
 */
import { test, expect } from "./helpers/base-test";
import { callAsOwner, enterGame, enterGameVerified, resetModuleState } from "./helpers/test-utils";
import { col, identityOf, querySqlAsOwner } from "./helpers/db";
import { inviteAGuest } from "./helpers/referral";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

test.beforeAll(async () => { await resetModuleState(); });

async function count(sql: string): Promise<number> {
  return (await querySqlAsOwner(sql)).length;
}

async function decayAfterAWeek(identity: string): Promise<void> {
  expect(await callAsOwner("age_player_activity", [identity, WEEK_MS + 60_000, true])).toBe("");
  expect(await callAsOwner("run_guest_decay", [])).toBe("");
}

test.describe("Guest decay", () => {
  test("a quiet guest is deleted with every row keyed to it", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const id = `x'${me}'`;

    // The tutorial left quest rows, and spawning gave it planets and a score row.
    expect(await count(`SELECT * FROM player WHERE identity = ${id}`)).toBe(1);
    expect(await count(`SELECT * FROM player_quest2 WHERE player_id = ${id}`)).toBeGreaterThan(0);
    expect(await count(`SELECT * FROM planet WHERE owner_key = ${id}`)).toBeGreaterThan(0);

    await decayAfterAWeek(me);

    for (const [table, column] of [
      ["player", "identity"],
      ["player_private", "identity"],
      ["player_score", "identity"],
      ["player_quest2", "player_id"],
      ["game_log2", "player_id"],
      ["player_tech", "player_id"],
      ["guest_fingerprint", "identity"],
      ["identity_link", "identity"],
      ["identity_link", "primary_identity"],
      ["planet", "owner_key"],
    ]) {
      expect(await count(`SELECT * FROM ${table} WHERE ${column} = ${id}`), `${table}.${column}`).toBe(0);
    }
  });

  // Credits take the same branch of `guest_decay_verdict` (unit-tested in Rust), but a test
  // cannot hand a guest credits: `grant_credits` refuses unverified accounts.
  test("a guest who invited a player keeps its account but loses its world", async ({ browser }) => {
    const { referrer, referrerPage, inviteePage } = await inviteAGuest(browser);
    const id = `x'${referrer}'`;

    await decayAfterAWeek(referrer);

    const rows = await querySqlAsOwner(`SELECT eliminated FROM player WHERE identity = ${id}`);
    expect(rows.length).toBe(1);
    expect(col(rows[0], "eliminated", 0)).toBe(true);
    expect(await count(`SELECT * FROM planet WHERE owner_key = ${id}`)).toBe(0);
    expect(await count(`SELECT * FROM referral2 WHERE referrer = ${id}`)).toBe(1);

    // A second pass finds nothing more to do with it.
    expect(await callAsOwner("run_guest_decay", [])).toBe("");
    expect(await count(`SELECT * FROM player WHERE identity = ${id}`)).toBe(1);

    await referrerPage.context().close();
    await inviteePage.context().close();
  });

  test("a verified account is never touched", async ({ page }) => {
    await enterGameVerified(page);
    const me = await identityOf(page);
    const id = `x'${me}'`;

    await decayAfterAWeek(me);

    const rows = await querySqlAsOwner(`SELECT eliminated FROM player WHERE identity = ${id}`);
    expect(rows.length).toBe(1);
    expect(col(rows[0], "eliminated", 0)).toBe(false);
    expect(await count(`SELECT * FROM planet WHERE owner_key = ${id}`)).toBeGreaterThan(0);
  });

  test("returning to a deleted guest starts a new one", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    await decayAfterAWeek(me);
    expect(await count(`SELECT * FROM player WHERE identity = x'${me}'`)).toBe(0);

    // Same browser, same token: the game must come back to a playable state on its own.
    await page.reload();
    await enterGame(page);
    // The canvas can show before the spawn commits, so wait for the row rather than read once.
    const now = await identityOf(page);
    await expect.poll(() => count(`SELECT * FROM player WHERE identity = x'${now}' AND eliminated = false`), { timeout: 15_000 }).toBe(1);
  });
});
