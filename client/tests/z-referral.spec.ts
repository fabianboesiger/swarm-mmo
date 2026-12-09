import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, apiCall, getToken, openPanel } from "./helpers/test-utils";
import { col, hex, identityOf, querySqlAsOwner } from "./helpers/db";
import { activeReferralCampaign } from "../src/referralCampaign";
import { REFERRAL_CAMPAIGN_MULTIPLIER, REFERRAL_REWARD_CREDITS } from "../src/constants";

const TEST_SPACETIMEDB_PORT = 3001;
const TEST_DB_NAME = "swarm-mmo-test";
const EXPRESS = "http://127.0.0.1:8081";

/**
 * Read through the SQL endpoint with no credentials at all.
 *
 * Both referral tables are private, so this is what proves they stay that way: a plain
 * fetch, no bearer token. Unlike `querySqlAsOwner` this does not throw on a non-2xx — a
 * refusal is the expected outcome for the one test that calls it, not a failure.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SQL rows are dynamically shaped
async function queryUnauthenticated(sql: string): Promise<{ status: number; rows: any[] }> {
  const url = `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/sql`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: sql,
  });
  if (!res.ok) return { status: res.status, rows: [] };
  const data = await res.json();
  const rows = Array.isArray(data) && data.length > 0 && Array.isArray(data[0].rows) ? data[0].rows : [];
  return { status: res.status, rows };
}

/** Open the Customize panel, which is what asks the server for an invite code. */
async function openCustomize(page: Page) {
  await openPanel(page, "skins");
  await expect(page.getByText("Invite friends")).toBeVisible({ timeout: 10000 });
}

/** Fetch this page's own invite code and counts through the real, authenticated path. */
async function fetchInviteCode(
  page: Page
): Promise<{ code: string | null; rows: { paid: boolean; rewardMultiplier: number }[] }> {
  const token = await getToken(page);
  const res = await apiCall("/api/invite-code", { token });
  expect(res.ok, `invite-code call failed (${res.status})`).toBe(true);
  return res.json();
}

// What this file can and cannot reach.
//
// The payout fires from `process_referral_rewards`, a sweep that pays a referral once its
// invitee passes 1,000 total energy. Energy comes only from owned suns at 1 per sun per
// 60 s, so that is at minimum 16 h 40 min of wall clock with a sun already conquered and
// held, and this harness has no state-seeding reducer to fast-forward `total_energy`. So
// the payout rule itself (`referral_payable`), the code alphabet and the round trip
// through `sanitize_referral_code` are covered by Rust unit tests over the pure
// functions, and the 100 credits landing in a referrer's balance is not reachable here.
//
// What IS reachable, and is asserted below: the tables ship (via the owner-authenticated
// path — see the note on `querySqlAsOwner` below), they are NOT readable without it, a
// code is issued on demand and is well-formed, `?ref=` is captured and stripped, a
// brand-new guest arriving on an invite link produces exactly one unpaid referral
// pointing at the referrer, a returning player is never re-attributed, nothing pays out
// early, and no self-referral can exist.
//
// `referral_code2` and `referral2` are private tables (see lib.rs): a client can read
// only its own code and counts, through `/api/invite-code`, never the raw tables. So
// every assertion here that needs to see inside either table for a reason other than "is
// this the caller's own row" goes through `querySqlAsOwner`, the same privileged,
// test-only path the suite already uses for other private tables.
test.describe("Referral links", () => {
  test("schema ships: referral tables are queryable by the owner", async () => {
    // Doubles as a smoke test. `querySqlAsOwner` throws on a non-2xx, so a missing table
    // or a renamed column fails here rather than silently returning no rows.
    await querySqlAsOwner("SELECT code, identity FROM referral_code2");
    await querySqlAsOwner("SELECT invitee, referrer, paid, reward_multiplier FROM referral2");
  });

  test("referral tables are not readable without the owner token", async () => {
    // This is the regression test for the leak: both tables used to be `public`, which
    // meant any client could read every row of either — everyone's invite codes, and
    // who invited whom — with no token at all. A private table refuses the query itself
    // (SpacetimeDB reports it as unknown rather than merely empty).
    const codeResult = await queryUnauthenticated("SELECT code, identity FROM referral_code2");
    expect(codeResult.status).toBe(400);
    expect(codeResult.rows.length).toBe(0);

    const referralResult = await queryUnauthenticated("SELECT invitee, referrer, paid FROM referral2");
    expect(referralResult.status).toBe(400);
    expect(referralResult.rows.length).toBe(0);
  });

  test("a ?ref= code is captured and stripped from the URL", async ({ page }) => {
    await page.goto("/?ref=K7QMX2");
    // The capture effect runs on mount and rewrites the URL in the same pass.
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem("swarm_referral_code")))
      .toBe("K7QMX2");
    expect(new URL(page.url()).search).toBe("");
  });

  test("a lowercase ?ref= code is normalised to uppercase", async ({ page }) => {
    await page.goto("/?ref=k7qmx2");
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem("swarm_referral_code")))
      .toBe("K7QMX2");
  });

  test("a malformed ?ref= code is ignored and play still works", async ({ page }) => {
    // "oops!!" fails `isValidReferralCode`, so nothing is stored. The point is that a
    // broken link degrades to an ordinary visit instead of blocking the spawn.
    await page.addInitScript(() => localStorage.removeItem("swarm_referral_code"));
    await page.goto("/?ref=oops!!");
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => localStorage.getItem("swarm_referral_code"))).toBeNull();

    await enterGame(page);
    await expect(page.locator("canvas")).toBeVisible();
  });

  test("a guest is issued a well-formed invite link", async ({ page }) => {
    // Not gated on a verified account: anybody may share a link, and anybody may be paid
    // for it. If this ever starts failing for a guest, the server gate came back.
    await enterGame(page, { freshIdentity: true });
    await openCustomize(page);

    const link = page.locator("input[readonly]").first();
    await expect(link).toHaveValue(/\/\?ref=[A-HJ-NP-Z2-9]{6}$/, { timeout: 10000 });

    // The real path a player's own client uses, not a peek at the table.
    const invite = await fetchInviteCode(page);
    expect(invite.code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(link).toHaveValue(new RegExp(`\\?ref=${invite.code}$`));
  });

  test("a player cannot fetch another player's invite code", async ({ browser }) => {
    // `/api/invite-code` takes no identity of its own — it resolves the caller from
    // their SpacetimeDB token — so this is really a structural guarantee, but worth
    // pinning end to end: two accounts, each asking for "my code", each gets only theirs.
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    try {
      const pageA = await ctxA.newPage();
      const pageB = await ctxB.newPage();
      await enterGame(pageA, { freshIdentity: true });
      await enterGame(pageB, { freshIdentity: true });
      await openCustomize(pageA);
      await openCustomize(pageB);

      const inviteA = await fetchInviteCode(pageA);
      const inviteB = await fetchInviteCode(pageB);
      expect(inviteA.code).not.toBeNull();
      expect(inviteB.code).not.toBeNull();
      expect(inviteA.code).not.toBe(inviteB.code);
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
  });

  test("an invited guest is attributed to the referrer, unpaid", async ({ browser }) => {
    const referrerCtx = await browser.newContext();
    const inviteeCtx = await browser.newContext();
    try {
      const referrerPage = await referrerCtx.newPage();
      await enterGame(referrerPage, { freshIdentity: true });
      await openCustomize(referrerPage);
      const referrer = await identityOf(referrerPage);

      const referrerInvite = await fetchInviteCode(referrerPage);
      expect(referrerInvite.code).not.toBeNull();
      const code = referrerInvite.code as string;

      // A separate context gets its own fingerprint from `enterGame`, which is what makes
      // it a brand-new account rather than a resume of the referrer's.
      const inviteePage = await inviteeCtx.newPage();
      // Whether the invitee joins inside a social media campaign is decided by the server's
      // clock, from the same windows; sampled on both sides of the join so a window edge
      // passing mid-test cannot fail it.
      const campaignBefore = activeReferralCampaign(Date.now()) !== null;
      await inviteePage.addInitScript((c) => {
        localStorage.setItem("swarm_referral_code", c as string);
      }, code);
      await enterGame(inviteePage, { freshIdentity: true });
      const invitee = await identityOf(inviteePage);
      expect(invitee).not.toBe(referrer);

      const campaignAfter = activeReferralCampaign(Date.now()) !== null;

      const rows = await querySqlAsOwner(
        `SELECT referrer, paid, reward_multiplier FROM referral2 WHERE invitee = x'${invitee}'`
      );
      expect(rows.length).toBe(1);
      expect(hex(col(rows[0], "referrer", 0))).toBe(hex(referrer));
      // Nothing pays out on arrival: the invitee has 0 energy and the sweep must agree.
      expect(col(rows[0], "paid", 1)).toBe(false);
      // The campaign multiplier is fixed at join time.
      const multiplier = Number(col(rows[0], "reward_multiplier", 2));
      if (campaignBefore === campaignAfter) {
        expect(multiplier).toBe(campaignBefore ? REFERRAL_CAMPAIGN_MULTIPLIER : 1);
      }
      // And the referrer's own invite API reports it.
      const counted = await fetchInviteCode(referrerPage);
      expect(counted.rows).toEqual([{ paid: false, rewardMultiplier: multiplier }]);
      // The invite line shows the campaign amount exactly while one runs.
      const line = referrerPage.getByTestId("referral-line");
      if (activeReferralCampaign(Date.now())) {
        await expect(line).toContainText(`${REFERRAL_REWARD_CREDITS * REFERRAL_CAMPAIGN_MULTIPLIER} credits`);
      } else {
        await expect(line).toContainText(`${REFERRAL_REWARD_CREDITS} credits when`);
      }

      // And the referrer has not been credited. The sweep runs once a minute, so this
      // also catches a payout rule that ignores the energy bar entirely.
      // `player_private` is public (unlike the referral tables), so this stays an
      // ordinary owner-authenticated read for state verification, matching the rest of
      // the suite's use of `querySqlAsOwner` for internal checks.
      const priv = await querySqlAsOwner(
        `SELECT credits FROM player_private WHERE identity = x'${referrer}'`
      );
      expect(Number(col(priv[0], "credits", 0))).toBe(0);

      // A returning player must not be re-attributed. Re-entering with somebody else's
      // code hits the "player already exists" branch, which never records.
      await inviteePage.evaluate(() => localStorage.setItem("swarm_referral_code", "AAAAAA"));
      await inviteePage.reload();
      await expect(inviteePage.locator("canvas")).toBeVisible({ timeout: 20000 });
      await inviteePage.waitForTimeout(1000);

      const after = await querySqlAsOwner(
        `SELECT referrer, paid FROM referral2 WHERE invitee = x'${invitee}'`
      );
      expect(after.length).toBe(1);
      expect(hex(col(after[0], "referrer", 0))).toBe(hex(referrer));
    } finally {
      await referrerCtx.close();
      await inviteeCtx.close();
    }
  });

  test("no referral is ever self-referring", async () => {
    // Invariant sweep over whatever the suite has produced by now. `referrer == invitee`
    // would let one account pay itself, and several cleanup paths could create it by
    // re-pointing a row onto its own invitee.
    const rows = await querySqlAsOwner("SELECT invitee FROM referral2 WHERE invitee = referrer");
    expect(rows.length).toBe(0);
  });

  test("the wiki documents the reward and the bar", async ({ request }) => {
    // Assert the numbers, not the phrasing: an earlier spec elsewhere pinned a sentence
    // and broke on a harmless copy edit.
    const res = await request.get(`${EXPRESS}/wiki/cosmetics`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain("100 credits");
    expect(html).toContain("1,000 total energy");
    expect(html).toContain("?ref=");
  });
});
