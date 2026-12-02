/**
 * The scheduled reducers, observed by waiting for a real tick.
 *
 * Every `process_*` reducer is gated behind `is_scheduler`, so no test can force one: the
 * only way to see one run is to wait out its interval. Nothing did, so the whole scheduled
 * half of the module — production, payouts, automation — was covered only by the pure Rust
 * tests of its arithmetic, with nothing showing that the loops are armed and that the
 * reducers they call reach the tables a player sees.
 *
 * These deliberately cost wall-clock. Both loops here run once a minute, so each test is
 * given three minutes: one to arm the world, one for the tick, and one of slack for a tick
 * that has just gone past when the fixture finishes. They are the two shortest loops in the
 * module and therefore the only ones a test can observe at all.
 *
 * NOT covered here, and not coverable this way:
 *  - `process_guest_decay` runs hourly. No test can wait that out, and the reducer refuses
 *    every caller but the scheduler, so reaching it would need a service-only forcing hook
 *    in the module. Its decision function is unit-tested in Rust (`rate_decision`).
 *  - `process_galaxy_maintenance` is on a 30 s loop and IS reachable, but the specs that
 *    care about it (black-hole-instability, z-galaxy-provisioning) already drive it through
 *    `age_galaxy`, which is faster and deterministic.
 *  - `process_meteorite_spawn` picks a galaxy on a multi-minute cadence; `spawn_meteorite`
 *    exists precisely so meteorites.spec.ts does not have to wait for it.
 */
import { test, expect } from "./helpers/base-test";
import {
  callAsOwner,
  enterGame,
  querySql,
  resetModuleState,
} from "./helpers/test-utils";
import { col, execSql, identityOf, querySqlAsOwner } from "./helpers/db";
import { inviteAGuest } from "./helpers/referral";
import { REFERRAL_QUALIFY_TOTAL_ENERGY, REFERRAL_REWARD_CREDITS } from "../src/balance.generated";

// Both loops fire every 60 s. Three minutes leaves room for the fixture plus two windows.
const TICK_WAIT_MS = 180_000;

test.describe.configure({ timeout: TICK_WAIT_MS + 60_000 });

test.beforeAll(async () => { await resetModuleState(); });

async function energyOf(identity: string): Promise<number> {
  const rows = await querySqlAsOwner(`SELECT energy FROM player_private WHERE identity = x'${identity}'`);
  expect(rows.length, "no player_private row").toBe(1);
  return Number(col(rows[0], "energy", 0));
}

async function creditsOf(identity: string): Promise<number> {
  const rows = await querySqlAsOwner(`SELECT credits FROM player_private WHERE identity = x'${identity}'`);
  expect(rows.length, "no player_private row").toBe(1);
  return Number(col(rows[0], "credits", 0));
}

test.describe("Scheduled ticks", () => {
  test("a sun pays its owner energy on the production tick", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);

    // `grant_sun` stages the same ownership flip a capture does, which is what puts this
    // player into `process_sun_production_v2`'s tally.
    const suns = await querySql("SELECT sun_id FROM sun2 LIMIT 1");
    expect(suns.length, "the world generated no sun").toBe(1);
    const sunId = Number(col(suns[0], "sun_id", 0));
    expect(await callAsOwner("grant_sun", [sunId, me, 5000])).toBe("");

    const before = await energyOf(me);

    // The tick pays one energy per sun per minute at collapse count zero, so this is
    // strictly greater rather than an exact figure: the wait may span two ticks.
    await expect
      .poll(() => energyOf(me), { timeout: TICK_WAIT_MS, intervals: [5_000] })
      .toBeGreaterThan(before);

    // It lands in the lifetime score too, not only the spendable balance — the two are
    // written separately and the leaderboard reads the other one.
    const score = await querySql(
      `SELECT total_energy FROM player_score WHERE identity = x'${me}'`,
    );
    expect(score.length, "the production tick wrote no score row").toBe(1);
    expect(Number(col(score[0], "total_energy", 0))).toBeGreaterThan(0);
  });

  test("a qualifying invitee pays the referrer on the reward tick", async ({ browser }) => {
    const { referrer, referrerPage, invitee, inviteePage } = await inviteAGuest(browser);

    const referral = await querySqlAsOwner(
      `SELECT paid FROM referral2 WHERE invitee = x'${invitee}'`,
    );
    expect(referral.length, "joining with a code wrote no referral row").toBe(1);
    expect(col(referral[0], "paid", 0), "the referral was paid before qualifying").toBe(false);

    const creditsBefore = await creditsOf(referrer);

    // Push the invitee over the qualification bar. `total_energy_of` reads `player_score`
    // first and falls back to the retired `player.total_energy`, so both are written —
    // otherwise which one decides depends on whether a score row exists yet.
    const qualifying = REFERRAL_QUALIFY_TOTAL_ENERGY + 1;
    await execSql(
      `UPDATE player SET total_energy = ${qualifying} WHERE identity = x'${invitee}'`,
    );
    const hasScore = (
      await querySql(`SELECT total_energy FROM player_score WHERE identity = x'${invitee}'`)
    ).length;
    if (hasScore > 0) {
      await execSql(
        `UPDATE player_score SET total_energy = ${qualifying} WHERE identity = x'${invitee}'`,
      );
    }

    // Now wait for the loop. Nothing else can settle this row: `settle_referral` is only
    // called from the scheduled reducer.
    await expect
      .poll(
        async () => {
          const rows = await querySqlAsOwner(`SELECT paid FROM referral2 WHERE invitee = x'${invitee}'`);
          return rows.length === 1 ? col(rows[0], "paid", 0) : null;
        },
        { timeout: TICK_WAIT_MS, intervals: [5_000] },
      )
      .toBe(true);

    expect(
      await creditsOf(referrer),
      "the referral was marked paid without paying",
    ).toBe(creditsBefore + REFERRAL_REWARD_CREDITS);

    // And it settles once: the reducer re-reads the unpaid set every minute, so a row that
    // stayed unpaid would pay again on the next pass.
    const afterFirst = await creditsOf(referrer);
    await new Promise((r) => setTimeout(r, 65_000));
    expect(await creditsOf(referrer), "the referral paid twice").toBe(afterFirst);

    await referrerPage.context().close();
    await inviteePage.context().close();
  });
});
