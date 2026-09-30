import { test, expect, type Page } from "./helpers/base-test";
import {
  enterGame,
  resetModuleState,
  readIdentities,
  getToken,
  mockSendCode,
  verifyEmailViaUi,
} from "./helpers/test-utils";

/**
 * The standing regression test for row-level security (see `server/spacetimedb/src/rls.rs`).
 *
 * Every other spec in this suite drives the game through its own client, whose subscriptions
 * already say `WHERE identity = <self>` — so they would pass identically whether or not RLS
 * exists, the same way the whole suite passed before this file did. What only this file
 * checks is the thing RLS actually added: that the SERVER refuses a query wider than the
 * honest client ever sends, not merely that the honest client never sends one.
 *
 * Every query below is deliberately UNSCOPED (`SELECT * FROM t`, no `WHERE`) and issued
 * through the connection's own `window.__spacetimeDbConn`, i.e. with the SAME credentials
 * the game already holds — so a passing assertion here means the row-level security rule
 * did the filtering, not a WHERE clause this test chose not to write.
 */

/** Run `sql` as an unscoped subscription on `page`'s own live connection, and return every
 *  row it was allowed to see, as an array of column arrays. An `Identity`-typed column comes
 *  back from the SDK as an object with `toHexString()`, not a plain value, so it is
 *  serialized to its hex string here rather than leaving every caller to know which columns
 *  need that. */
async function readUnscoped(page: Page, sql: string): Promise<unknown[][]> {
  return page.evaluate((query) => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- generated table/row types */
    const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
    if (!conn) throw new Error("no __spacetimeDbConn on window");
    const plain = (v: unknown) =>
      v && typeof (v as { toHexString?: unknown }).toHexString === "function"
        ? (v as { toHexString(): string }).toHexString()
        : v;
    return new Promise<unknown[][]>((resolvePromise, reject) => {
      conn.subscriptionBuilder()
        .onApplied((ctx: any) => {
          const table = query.match(/FROM\s+(\w+)/i)?.[1];
          if (!table) return reject(new Error(`could not parse table from: ${query}`));
          const accessor = table.replace(/_([a-z])/g, (_: string, c: string) => c.toUpperCase());
          const rows = [...ctx.db[accessor].iter()].map((r: any) => Object.values(r).map(plain));
          resolvePromise(rows);
        })
        .onError((_ctx: any, err: Error) => reject(err))
        .subscribe([query]);
    });
    /* eslint-enable @typescript-eslint/no-explicit-any */
  }, sql);
}

test.describe("Row-level security", () => {
  test.beforeAll(async () => {
    await resetModuleState();
  });

  test("an unscoped query against player_private sees only the caller's own row", async ({ browser }) => {
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    try {
      const pageA = await ctxA.newPage();
      const pageB = await ctxB.newPage();
      await enterGame(pageA, { freshIdentity: true });
      await enterGame(pageB, { freshIdentity: true });
      const a = (await readIdentities(pageA)).primary;

      // Both players exist by now (each spawned a home planet, which is what creates their
      // player_private row), so a genuine leak would show two rows here, not zero.
      const rows = await readUnscoped(pageA, "SELECT * FROM player_private");
      expect(rows.length, "an unscoped query returned more than the caller's own row").toBe(1);
      expect(String(rows[0][0]).toLowerCase().replace(/^0x/, "")).toBe(a.toLowerCase());
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
  });

  test("identity_link carries no row-level security — a documented, verified exception", async ({ browser }) => {
    // NOT a leak this suite is trying to close. `identity_link` is the one table `rls.rs`
    // deliberately ships with no rule at all: every `_LINKED` alias rule on the tables above
    // joins INTO this table, and giving it a rule of its own broke every one of them at
    // connect time, verified against a live server (`Invalid number of tables in
    // subscription`, even for a plain, non-joined query on the OTHER table). See the long
    // comment in `rls.rs` where `IDENTITY_LINK_OWN` would otherwise sit.
    //
    // This test exists so that gap stays visible and intentional rather than silently
    // assumed. It links B to A (the same flow the next test uses) and then reads the table
    // unscoped from a completely unrelated THIRD device — one with no link of its own, and
    // no reason under any correct scoping to see anyone else's. If a future SpacetimeDB
    // version lifts the limitation, this test should start failing, and that is the signal
    // to add `IDENTITY_LINK_OWN` back to `rls.rs`.
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const ctxC = await browser.newContext();
    try {
      const pageA = await ctxA.newPage();
      const pageB = await ctxB.newPage();
      const pageC = await ctxC.newPage();
      await enterGame(pageA, { freshIdentity: true });
      await enterGame(pageB, { freshIdentity: true });
      await enterGame(pageC, { freshIdentity: true });
      const a = (await readIdentities(pageA)).primary;
      const bRaw = (await readIdentities(pageB)).raw;

      const email = `rls-link-${Date.now()}@swarm-mmo.com`;
      await mockSendCode(pageA);
      await pageA.locator("[title='Account']").click();
      await pageA.getByRole("button", { name: "Link email" }).click();
      await verifyEmailViaUi(pageA, email);
      await mockSendCode(pageB);
      await pageB.locator("[title='Account']").click();
      await pageB.getByRole("button", { name: "Link email" }).click();
      await verifyEmailViaUi(pageB, email);
      await expect.poll(async () => (await readIdentities(pageB)).primary, { timeout: 25000 }).toBe(a);

      const rows = await readUnscoped(pageC, "SELECT * FROM identity_link");
      expect(
        rows.some((r) => String(r[0]).toLowerCase().replace(/^0x/, "") === bRaw.toLowerCase()),
        "identity_link started filtering — if this is intentional, add IDENTITY_LINK_OWN back to rls.rs",
      ).toBe(true);
    } finally {
      await ctxA.close();
      await ctxB.close();
      await ctxC.close();
    }
  });

  test("a linked second device reads its primary's player_private row, not its own", async ({ browser }) => {
    // The plan's central risk: `WHERE identity = :sender` alone returns nothing for a linked
    // device, because every row it owns lives under the account's PRIMARY identity. This is
    // the alias rule (`PLAYER_PRIVATE_LINKED` in rls.rs) proving it does not silently empty
    // a returning player's game.
    const email = `rls-recover-${Date.now()}@swarm-mmo.com`;
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    try {
      const pageA = await ctxA.newPage();
      await enterGame(pageA, { freshIdentity: true });
      const a = (await readIdentities(pageA)).primary;
      await mockSendCode(pageA);
      await pageA.locator("[title='Account']").click();
      await pageA.getByRole("button", { name: "Link email" }).click();
      await verifyEmailViaUi(pageA, email);
      await expect.poll(async () => (await readIdentities(pageA)).primary, { timeout: 10000 }).toBe(a);

      const pageB = await ctxB.newPage();
      await enterGame(pageB, { freshIdentity: true });
      const bRawBefore = (await readIdentities(pageB)).raw;
      const bTokenBefore = await getToken(pageB);
      await mockSendCode(pageB);
      await pageB.locator("[title='Account']").click();
      await pageB.getByRole("button", { name: "Link email" }).click();
      await verifyEmailViaUi(pageB, email);

      // The link resolves on the reconnect the form triggers.
      await expect.poll(async () => (await readIdentities(pageB)).primary, { timeout: 25000 }).toBe(a);
      expect((await readIdentities(pageB)).raw, "the device kept its own identity")
        .toBe(bRawBefore);
      expect(await getToken(pageB), "B's stored token was replaced by linking")
        .toBe(bTokenBefore);

      // B is now a linked device acting as A. An unscoped read from B must see A's row —
      // proving the alias rule reaches it — and only A's.
      const rows = await readUnscoped(pageB, "SELECT * FROM player_private");
      expect(rows.length, "the linked device's game emptied instead of seeing its primary's row")
        .toBe(1);
      expect(String(rows[0][0]).toLowerCase().replace(/^0x/, "")).toBe(a.toLowerCase());

      // And the game itself did not empty: the world subscription (phase 2 in db.ts) still
      // applied, which is what the canvas rendering proves.
      await expect(pageB.locator("canvas")).toBeVisible({ timeout: 10000 });
    } finally {
      await ctxA.close();
      await ctxB.close();
    }
  });
});
