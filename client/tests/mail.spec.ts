// Every mail the game sends, end to end: the server renders it, the Resend SDK sends it, and
// it is read back from the mail catcher (helpers/mail-catcher.mjs) and acted on the way a
// player would act on it: entering the code, following the links in it.
//
// The three mails the server sends: the verification code, the new-galaxy announcement and
// the Command Center watch alert.
import { test, expect, type Page } from "./helpers/base-test";
import { apiCall, callAsOwner, callAsPlayer, enterGame, getToken, openPanel, seedPendingCode } from "./helpers/test-utils";
import { col, execSql, identityOf, querySqlAsOwner } from "./helpers/db";
import { linkIn, mailsTo, waitForMails } from "./helpers/mail";

const EXPRESS = "http://127.0.0.1:8081";
const VERIFY_SUBJECT = "Your SWARM verification code";
const GALAXY_SUBJECT = "SWARM - A new galaxy has spawned!";
const WATCH_SUBJECT = "SWARM - Watch Inbox";

/** An address no other test, and no earlier run against the same database, has used. */
function freshAddress(tag: string): string {
  return `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@mail.e2e.test`;
}

async function isUnsubscribed(id: string): Promise<boolean> {
  const rows = await querySqlAsOwner(`SELECT email_unsubscribed FROM player_private WHERE identity = x'${id}'`);
  return Boolean(col(rows[0], "email_unsubscribed", 0));
}

async function watchEmailOn(presetId: number): Promise<boolean> {
  const rows = await querySqlAsOwner(`SELECT watch_email FROM command_preset WHERE preset_id = ${presetId}`);
  return Boolean(col(rows[0], "watch_email", 0));
}

async function watchLogCount(id: string): Promise<number> {
  const logs = await querySqlAsOwner(`SELECT log_type FROM game_log2 WHERE player_id = x'${id}'`);
  return logs.filter((l) => col(l, "log_type", 0) === "watch").length;
}

/** Let the watch alert again: its condition dropped, and its last alert is long past. */
async function rearm(presetId: number): Promise<void> {
  await execSql(`UPDATE command_preset SET watch_active = false, watch_last_alert_ms = 1 WHERE preset_id = ${presetId}`);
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

    const [mail] = await waitForMails(address, VERIFY_SUBJECT, 1);
    expect(mail.from).toBe("noreply@test.swarm.game");
    const code = /\b(\d{6})\b/.exec(mail.html.replace(/<[^>]+>/g, " "))?.[1];
    expect(code, "no six-digit code in the mail").toBeDefined();

    await page.getByPlaceholder("000000").fill(code!);
    await page.getByRole("button", { name: /Verify/i }).click();
    await expect.poll(() => isVerified(id), { timeout: 15000 }).toBe(true);
  });

  test("a new galaxy is announced to verified players, and both ways to unsubscribe stop the next one", async ({ page, browser }) => {
    const clicking = freshAddress("galaxy-click");
    const oneClick = freshAddress("galaxy-oneclick");
    const staying = freshAddress("galaxy-staying");
    await enterGame(page, { freshIdentity: true });
    const clickingId = await registerEmail(page, clicking);
    const contexts = [await browser.newContext(), await browser.newContext()];
    const [oneClickPage, stayingPage] = await Promise.all(contexts.map((c) => c.newPage()));
    await enterGame(oneClickPage, { freshIdentity: true });
    const oneClickId = await registerEmail(oneClickPage, oneClick);
    await enterGame(stayingPage, { freshIdentity: true });
    await registerEmail(stayingPage, staying);

    await announceGalaxy();
    const [clickMail] = await waitForMails(clicking, GALAXY_SUBJECT, 1);
    const [oneClickMail] = await waitForMails(oneClick, GALAXY_SUBJECT, 1);
    const before = (await waitForMails(staying, GALAXY_SUBJECT, 1)).length;
    expect(clickMail.html).toContain(">Jump back in and claim your territory!</a>");

    // The footer button, as a player uses it: open the link, press Unsubscribe.
    const footer = new URL(linkIn(clickMail, "/api/unsubscribe"));
    const linkPage = await page.context().newPage();
    await linkPage.goto(`${EXPRESS}${footer.pathname}${footer.search}`);
    await expect(linkPage.getByRole("heading", { name: "Unsubscribe" })).toBeVisible();
    // Opening the link alone, as a mail scanner would, changes nothing.
    expect(await isUnsubscribed(clickingId)).toBe(false);
    await linkPage.getByRole("button", { name: "Unsubscribe" }).click();
    await expect(linkPage.getByRole("heading", { name: "Unsubscribed" })).toBeVisible();
    await expect.poll(() => isUnsubscribed(clickingId), { timeout: 15000 }).toBe(true);

    // The mail client's own unsubscribe: the header names the same link and advertises
    // one-click (RFC 8058), a POST with no form.
    const header = oneClickMail.headers?.["List-Unsubscribe"] ?? "";
    expect(header).toBe(`<${linkIn(oneClickMail, "/api/unsubscribe")}>`);
    expect(oneClickMail.headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    const target = new URL(header.slice(1, -1));
    const off = await fetch(`${EXPRESS}${target.pathname}${target.search}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "List-Unsubscribe=One-Click",
    });
    expect(off.status).toBe(200);
    await expect.poll(() => isUnsubscribed(oneClickId), { timeout: 15000 }).toBe(true);

    // The next announcement reaches only the player who stayed.
    const clickedWith = (await mailsTo(clicking, GALAXY_SUBJECT)).length;
    const oneClickedWith = (await mailsTo(oneClick, GALAXY_SUBJECT)).length;
    await announceGalaxy();
    await waitForMails(staying, GALAXY_SUBJECT, before + 1);
    expect(await mailsTo(clicking, GALAXY_SUBJECT)).toHaveLength(clickedWith);
    expect(await mailsTo(oneClick, GALAXY_SUBJECT)).toHaveLength(oneClickedWith);
    await Promise.all(contexts.map((c) => c.close()));
  });

  test("a watch alert arrives by mail, its button stops that watch's mail, and the box turns it back on", async ({ page }) => {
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
    const [mail] = await waitForMails(address, WATCH_SUBJECT, 1);
    // The same sentence the log line shows.
    expect(mail.html).toMatch(/Inbox: 1 or more planets? match/);

    // The button in the mail, as a player uses it: the link only asks, the button acts.
    const link = new URL(linkIn(mail, "/api/watch-email-off"));
    expect(mail.headers?.["List-Unsubscribe"]).toBe(`<${link.href}>`);
    const linkPage = await page.context().newPage();
    await linkPage.goto(`${EXPRESS}${link.pathname}${link.search}`);
    await expect(linkPage.getByRole("heading", { name: "Stop watch emails" })).toBeVisible();
    expect(await watchEmailOn(presetId)).toBe(true);
    await linkPage.getByRole("button", { name: "Stop emails" }).click();
    await expect(linkPage.getByRole("heading", { name: "Watch emails stopped" })).toBeVisible();
    await expect.poll(() => watchEmailOn(presetId), { timeout: 15000 }).toBe(false);
    await linkPage.close();

    // The next alert still writes its log line, and sends no mail.
    await rearm(presetId);
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await expect.poll(() => watchLogCount(id), { timeout: 15000 }).toBe(2);
    // One poll of the mail queue later, still only the first mail.
    await page.waitForTimeout(16_000);
    expect(await mailsTo(address, WATCH_SUBJECT)).toHaveLength(1);

    // Turned back on from the watch's own box in the Command Center, the next alert mails again.
    await openPanel(page, "command");
    const box = page.locator(".side-panel", { hasText: "Command Center" }).getByTestId("cc-preset-watch-email");
    await expect(box).not.toBeChecked();
    await box.click();
    await expect(box).toBeChecked({ timeout: 15000 });
    await rearm(presetId);
    expect(await callAsOwner("fire_command_schedule", [presetId])).toBe("");
    await waitForMails(address, WATCH_SUBJECT, 2);
  });
});
