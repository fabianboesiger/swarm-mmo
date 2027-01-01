// Every mail the game sends, end to end: the server renders it, the Resend SDK sends it, and
// it is read back from the mail catcher (helpers/mail-catcher.mjs) and acted on the way a
// player would act on it: entering the code, following the links in it.
//
// The three mails the server sends: the verification code, the new-galaxy announcement and
// the Command Center watch alert.
import { test, expect, type Page } from "./helpers/base-test";
import { apiCall, callAsOwner, callAsPlayer, enterGame, getToken, seedPendingCode } from "./helpers/test-utils";
import { col, execSql, identityOf, querySqlAsOwner } from "./helpers/db";
import { linkIn, mailsTo, waitForMails } from "./helpers/mail";

const EXPRESS = "http://127.0.0.1:8081";

/** An address no other test, and no earlier run against the same database, has used. */
function freshAddress(tag: string): string {
  return `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@mail.e2e.test`;
}

async function isVerified(id: string): Promise<boolean> {
  const rows = await querySqlAsOwner(`SELECT verified FROM player WHERE identity = x'${id}'`);
  return Boolean(col(rows[0], "verified", 0));
}

/** Link `address` to this account without the mail round trip. */
async function registerEmail(page: Page, address: string): Promise<string> {
  const raw = await page.evaluate(() => (window as unknown as { __testRawIdentity?: string }).__testRawIdentity || "");
  expect(await seedPendingCode(raw, address, "123456"), "could not seed a verification code").toBe(true);
  const res = await apiCall("/api/verify-code", { code: "123456", token: await getToken(page) });
  expect(res.ok, `verify-code: ${res.status}`).toBe(true);
  return identityOf(page);
}

/**
 * Make the server announce a new galaxy. It mails on a galaxy's `ready` going from false to
 * true, the moment generation finishes; flipping an existing galaxy off and on is that same
 * transition without waiting for world maintenance to need a new one.
 */
async function announceGalaxy(): Promise<void> {
  const rows = await querySqlAsOwner("SELECT galaxy_id FROM galaxy WHERE ready = true");
  expect(rows.length, "no ready galaxy to announce").toBeGreaterThan(0);
  const galaxyId = Number(col(rows[0], "galaxy_id", 0));
  await execSql(`UPDATE galaxy SET ready = false WHERE galaxy_id = ${galaxyId}`);
  await execSql(`UPDATE galaxy SET ready = true WHERE galaxy_id = ${galaxyId}`);
}

test.describe("Mail", () => {
  test("the verification code arrives by mail and verifies the account", async ({ page }) => {
    const address = freshAddress("verify");
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);
    expect(await isVerified(id)).toBe(false);

    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Link email" }).click();
    await page.getByPlaceholder("email@example.com").fill(address);
    await page.getByRole("button", { name: /Send Code/i }).click();

    const [mail] = await waitForMails(address, 1);
    expect(mail.subject).toBe("Your SWARM verification code");
    expect(mail.from).toBe("noreply@test.swarm.game");
    const code = /\b(\d{6})\b/.exec(mail.html.replace(/<[^>]+>/g, " "))?.[1];
    expect(code, "no six-digit code in the mail").toBeDefined();

    await page.getByPlaceholder("000000").fill(code!);
    await page.getByRole("button", { name: /Verify/i }).click();
    await expect.poll(() => isVerified(id), { timeout: 15000 }).toBe(true);
  });

  test("a new galaxy is announced to verified players, and its unsubscribe link stops the next one", async ({ page, browser }) => {
    const leaving = freshAddress("galaxy-leaving");
    const staying = freshAddress("galaxy-staying");
    await enterGame(page, { freshIdentity: true });
    const leavingId = await registerEmail(page, leaving);
    const otherContext = await browser.newContext();
    const other = await otherContext.newPage();
    await enterGame(other, { freshIdentity: true });
    await registerEmail(other, staying);

    await announceGalaxy();
    const [mail] = await waitForMails(leaving, 1);
    await waitForMails(staying, 1);
    expect(mail.subject).toBe("SWARM - A new galaxy has spawned!");
    expect(mail.html).toContain(">Jump back in and claim your territory!</a>");

    // The footer link and the header link are the same address, and the header advertises
    // one-click (RFC 8058): a POST to it with no form unsubscribes.
    const footer = linkIn(mail, "/api/unsubscribe");
    expect(mail.headers?.["List-Unsubscribe"]).toBe(`<${footer}>`);
    expect(mail.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    const local = new URL(footer);
    const ask = await fetch(`${EXPRESS}${local.pathname}${local.search}`);
    expect(await ask.text()).toContain('action="/api/unsubscribe"');
    const off = await fetch(`${EXPRESS}${local.pathname}${local.search}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "List-Unsubscribe=One-Click",
    });
    expect(off.status).toBe(200);
    await expect.poll(async () => {
      const rows = await querySqlAsOwner(`SELECT email_unsubscribed FROM player_private WHERE identity = x'${leavingId}'`);
      return Boolean(col(rows[0], "email_unsubscribed", 0));
    }, { timeout: 15000 }).toBe(true);

    // The next announcement reaches the player who stayed, and not the one who left.
    // Counted from here: a galaxy of the world's own may have opened, and mailed both, above.
    const [left, stayed] = [(await mailsTo(leaving)).length, (await mailsTo(staying)).length];
    await announceGalaxy();
    await waitForMails(staying, stayed + 1);
    expect(await mailsTo(leaving)).toHaveLength(left);
    await otherContext.close();
  });

  test("a watch alert arrives by mail, and its own link turns that watch's mail off", async ({ page }) => {
    const address = freshAddress("watch");
    await enterGame(page, { freshIdentity: true });
    const id = await registerEmail(page, address);
    await execSql(`UPDATE player_private SET credits = 1000 WHERE identity = x'${id}'`);
    expect(await callAsPlayer(page, "buy_command_center", [0])).toBe("");

    // A watch over every planet, so its first check already alerts.
    const watch = { subject: 0, filters: [], action: 40, action_value: 1, target_id: 0, target_is_sun: false };
    expect(await callAsPlayer(page, "save_command_preset", ["Inbox", watch, "", false])).toBe("");
    const rows = await querySqlAsOwner(`SELECT preset_id, name FROM command_preset WHERE owner_id = x'${id}'`);
    const presetId = Number(col(rows.find((r) => col(r, "name", 1) === "Inbox"), "preset_id", 0));
    expect(await callAsPlayer(page, "schedule_command_preset", [presetId, 15])).toBe("");
    expect(await callAsPlayer(page, "set_preset_watch_email", [presetId, true])).toBe("");

    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    const [mail] = await waitForMails(address, 1);
    expect(mail.subject).toBe("SWARM - Watch Inbox");
    // The same sentence the log line shows.
    expect(mail.html).toMatch(/Inbox: 1 or more planets? match/);

    // The link in the mail asks first, then turns this watch's mail off.
    const link = new URL(linkIn(mail, "/api/watch-email-off"));
    expect(mail.headers?.["List-Unsubscribe"]).toBe(`<${link.href}>`);
    const ask = await fetch(`${EXPRESS}${link.pathname}${link.search}`);
    expect(await ask.text()).toContain("Stop emails");
    const off = await fetch(`${EXPRESS}${link.pathname}${link.search}`, { method: "POST" });
    expect(off.status).toBe(200);
    await expect.poll(async () => {
      const r = await querySqlAsOwner(`SELECT watch_email FROM command_preset WHERE preset_id = ${presetId}`);
      return Boolean(col(r[0], "watch_email", 0));
    }, { timeout: 15000 }).toBe(false);

    // The next alert still writes its log line, and sends no mail.
    await execSql(`UPDATE command_preset SET watch_active = false, watch_last_alert_ms = 1 WHERE preset_id = ${presetId}`);
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(async () => {
      const logs = await querySqlAsOwner(`SELECT log_type FROM game_log2 WHERE player_id = x'${id}'`);
      return logs.filter((l) => col(l, "log_type", 0) === "watch").length;
    }, { timeout: 15000 }).toBe(2);
    // One poll of the mail queue later, still only the first watch mail. A galaxy that opened
    // meanwhile mails this address too.
    await page.waitForTimeout(16_000);
    expect((await mailsTo(address)).filter((m) => m.subject === mail.subject)).toHaveLength(1);
  });
});
