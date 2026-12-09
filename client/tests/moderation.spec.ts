import type { Browser, Page } from "@playwright/test";
import { test, expect } from "./helpers/base-test";
import { callAsOwner, callAsPlayer, enterGame, getToken, querySql, readIdentities, TEST_SPACETIMEDB_PORT, openPanel } from "./helpers/test-utils";
import { querySqlAsOwner } from "./helpers/db";

// Kinds, from the `modAction` enum in shared/balance.json.
const MOD_WARN = 0;
const MOD_MUTE = 3;
const MOD_BAN = 5;
const MOD_LIFT_BAN = 6;
const MOD_REMOVE = 8;

const idArg = (hex: string) => ({ __identity__: `0x${hex}` });

async function player(browser: Browser): Promise<{ page: Page; id: string; close: () => Promise<void> }> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await enterGame(page);
  const id = (await readIdentities(page)).primary;
  expect(id).not.toBe("");
  return { page, id, close: () => ctx.close() };
}

/** The sanction row on `id`, or undefined. `querySql` returns rows as positional arrays. */
async function sanction(id: string) {
  const rows = await querySql(
    `SELECT ban_until_ms, permanent, ban_binding, mute_until_ms FROM sanction WHERE identity = x'${id}'`,
  );
  if (!rows[0]) return undefined;
  const [banUntil, permanent, binding, muteUntil] = rows[0];
  return { banUntil: Number(banUntil), permanent, binding, muteUntil: Number(muteUntil) };
}

async function proposalFor(target: string): Promise<number> {
  const rows = await querySql(`SELECT proposal_id FROM mod_proposal WHERE target = x'${target}'`);
  expect(rows).toHaveLength(1);
  return Number(rows[0][0]);
}

/** Run a read as this player, so the server's visibility rules apply. */
async function sqlAs(page: Page, sql: string): Promise<unknown[][]> {
  const res = await fetch(`http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/swarm-mmo-test/sql`, {
    method: "POST",
    headers: { "Content-Type": "text/plain", Authorization: `Bearer ${await getToken(page)}` },
    body: sql,
  });
  expect(res.ok).toBe(true);
  const data = await res.json();
  return data[0]?.rows ?? [];
}

/** Letters only: chat masks long digit runs as possible phone numbers. */
const tag = () => Math.random().toString(36).replace(/[^a-z]/g, "").slice(0, 8);

/** Open `target`'s player card on `page` through a chat message `target` sends. */
async function openCardViaChat(page: Page, targetPage: Page, text: string) {
  await openPanel(targetPage, "chat");
  const input = targetPage.getByPlaceholder(/message/i);
  await input.fill(text);
  await input.press("Enter");
  await expect(targetPage.getByText(text)).toBeVisible({ timeout: 10000 });
  await targetPage.keyboard.press("Escape");

  await openPanel(page, "chat");
  const row = page.getByText(text);
  await expect(row).toBeVisible({ timeout: 10000 });
  // The sender's name is the button at the top of the card holding the message; a card
  // gathers consecutive messages from one sender under one name.
  await row.locator("xpath=ancestor::*[.//button[@data-user-content]][1]").locator("button[data-user-content]").first().click();
  await expect(page.getByTestId("mod-section")).toBeVisible({ timeout: 10000 });
}

test.describe("Moderation", () => {
  test("a moderator mutes and bans alone from the player card, and the target sees it", async ({ browser }) => {
    const mod = await player(browser);
    const target = await player(browser);
    expect(await callAsOwner("grant_moderator", [mod.id])).toBe("");

    await openCardViaChat(mod.page, target.page, `please mute me ${tag()}`);

    // Mute for an hour: one moderator may do this alone.
    await mod.page.getByTestId("mod-action").selectOption({ label: "Mute" });
    await mod.page.getByTestId("mod-duration").selectOption({ index: 0 });
    await mod.page.getByTestId("mod-reason").fill("spamming chat");
    await mod.page.getByTestId("mod-submit").click();
    await expect.poll(async () => (await sanction(target.id))?.muteUntil ?? 0, { timeout: 10000 })
      .toBeGreaterThan(Date.now());

    // The target is told in chat and the server refuses the message.
    await openPanel(target.page, "chat");
    await expect(target.page.getByTestId("chat-muted")).toBeVisible({ timeout: 10000 });
    expect(await callAsPlayer(target.page, "send_chat_message", ["still here"])).toContain("muted");
    await target.page.keyboard.press("Escape");

    // Ban for an hour, alone.
    await mod.page.getByTestId("mod-action").selectOption({ label: "Ban" });
    await mod.page.getByTestId("mod-duration").selectOption({ index: 0 });
    await mod.page.getByTestId("mod-reason").fill("griefing");
    await mod.page.getByTestId("mod-submit").click();
    await expect(target.page.getByTestId("banned-overlay")).toBeVisible({ timeout: 10000 });
    await expect(target.page.getByTestId("ban-reason")).toContainText("griefing");
    // Every gated action is refused while banned.
    expect(await callAsPlayer(target.page, "restart_player", [])).toContain("banned");

    // Lifting a solo ban is solo too, and the overlay goes.
    expect(await callAsPlayer(mod.page, "mod_act", [MOD_LIFT_BAN, idArg(target.id), 0, 0, "appeal accepted"])).toBe("");
    await expect(target.page.getByTestId("banned-overlay")).toHaveCount(0, { timeout: 10000 });

    const log = await querySql(`SELECT kind FROM mod_action WHERE target = x'${target.id}'`);
    expect(log.map((r) => Number(r[0])).sort()).toEqual([MOD_MUTE, MOD_BAN, MOD_LIFT_BAN].sort());

    await mod.close();
    await target.close();
  });

  test("a long ban needs a second moderator, approved from the moderation panel", async ({ browser }) => {
    const a = await player(browser);
    const b = await player(browser);
    const target = await player(browser);
    expect(await callAsOwner("grant_moderator", [a.id])).toBe("");
    expect(await callAsOwner("grant_moderator", [b.id])).toBe("");

    const week = 7 * 24 * 60;
    // Alone, the server refuses it.
    expect(await callAsPlayer(a.page, "mod_act", [MOD_BAN, idArg(target.id), 0, week, "repeat offender"]))
      .toContain("needs_second_moderator");
    expect(await callAsPlayer(a.page, "mod_propose", [MOD_BAN, idArg(target.id), 0, week, "repeat offender"])).toBe("");
    expect(await sanction(target.id)).toBeUndefined();

    // The proposer cannot approve their own proposal.
    const proposal = await proposalFor(target.id);
    expect(await callAsPlayer(a.page, "mod_approve", [proposal])).toContain("second moderator");

    // The second moderator approves it in the panel.
    await b.page.locator("[title='Account']").click();
    await b.page.getByTestId("open-moderation").click();
    await expect(b.page.getByTestId("mod-proposal")).toHaveCount(1, { timeout: 10000 });
    await b.page.getByTestId("mod-approve").click();
    await expect(target.page.getByTestId("banned-overlay")).toBeVisible({ timeout: 10000 });
    const s = await sanction(target.id);
    expect(s?.binding).toBe(true);
    expect(await querySql("SELECT * FROM mod_proposal")).toHaveLength(0);

    // A binding ban cannot be lifted by one moderator.
    expect(await callAsPlayer(a.page, "mod_act", [MOD_LIFT_BAN, idArg(target.id), 0, 0, "oops"]))
      .toContain("needs_second_moderator");
    // Moderators cannot act on each other.
    expect(await callAsPlayer(a.page, "mod_act", [MOD_WARN, idArg(b.id), 0, 0, "hi"])).toContain("other moderators");
    // The owner can lift it alone.
    expect(await callAsOwner("mod_act", [MOD_LIFT_BAN, idArg(target.id), 0, 0, "owner review"])).toBe("");
    await expect(target.page.getByTestId("banned-overlay")).toHaveCount(0, { timeout: 10000 });

    await a.close();
    await b.close();
    await target.close();
  });

  test("removal wipes the player and keeps them out", async ({ browser }) => {
    const a = await player(browser);
    const b = await player(browser);
    const target = await player(browser);
    expect(await callAsOwner("grant_moderator", [a.id])).toBe("");
    expect(await callAsOwner("grant_moderator", [b.id])).toBe("");
    expect((await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${target.id}'`)).length).toBeGreaterThan(0);

    expect(await callAsPlayer(a.page, "mod_propose", [MOD_REMOVE, idArg(target.id), 0, 0, "botting"])).toBe("");
    expect(await callAsPlayer(b.page, "mod_approve", [await proposalFor(target.id)])).toBe("");

    expect(await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${target.id}'`)).toHaveLength(0);
    expect((await sanction(target.id))?.permanent).toBe(true);
    await expect(target.page.getByTestId("banned-overlay")).toBeVisible({ timeout: 10000 });

    // Coming back with the same token lands on the banned screen, not a fresh start.
    await target.page.reload();
    await target.page.getByRole("button", { name: /play/i }).first().click().catch(() => {});
    await expect(target.page.getByTestId("banned-screen")).toBeVisible({ timeout: 20000 });
    const [p] = await querySql(`SELECT eliminated FROM player WHERE identity = x'${target.id}'`);
    expect(p[0]).toBe(true);

    await a.close();
    await b.close();
    await target.close();
  });

  test("a warning is shown once, and revoking a moderator lifts their solo bans", async ({ browser }) => {
    const mod = await player(browser);
    const target = await player(browser);
    expect(await callAsOwner("grant_moderator", [mod.id])).toBe("");

    expect(await callAsPlayer(mod.page, "mod_act", [MOD_WARN, idArg(target.id), 0, 0, "Please stop spamming."])).toBe("");
    await expect(target.page.getByTestId("mod-warning")).toContainText("Please stop spamming.", { timeout: 10000 });
    await target.page.getByTestId("mod-warning-dismiss").click();
    await expect(target.page.getByTestId("mod-warning")).toHaveCount(0, { timeout: 10000 });

    expect(await callAsPlayer(mod.page, "mod_act", [MOD_BAN, idArg(target.id), 0, 60, "test"])).toBe("");
    await expect(target.page.getByTestId("banned-overlay")).toBeVisible({ timeout: 10000 });
    expect(await callAsOwner("revoke_moderator", [mod.id, false])).toBe("");
    await expect(target.page.getByTestId("banned-overlay")).toHaveCount(0, { timeout: 10000 });
    // No longer a moderator.
    expect(await callAsPlayer(mod.page, "mod_act", [MOD_WARN, idArg(target.id), 0, 0, "x"])).toContain("Not a moderator");

    await mod.close();
    await target.close();
  });

  test("reports reach the moderators' queue, and acting on the player closes them", async ({ browser }) => {
    const mod = await player(browser);
    const reporter = await player(browser);
    const other = await player(browser);
    const target = await player(browser);
    expect(await callAsOwner("grant_moderator", [mod.id])).toBe("");

    // From the player card.
    const text = `please report me ${tag()}`;
    await openPanel(target.page, "chat");
    const input = target.page.getByPlaceholder(/message/i);
    await input.fill(text);
    await input.press("Enter");
    await expect(target.page.getByText(text)).toBeVisible({ timeout: 10000 });

    await openPanel(reporter.page, "chat");
    const row = reporter.page.getByText(text);
    await expect(row).toBeVisible({ timeout: 10000 });
    await row.locator("xpath=ancestor::*[.//button[@data-user-content]][1]").locator("button[data-user-content]").first().click();
    await reporter.page.getByTestId("player-report").click();
    await reporter.page.getByTestId("report-category").selectOption({ label: "Griefing" });
    await reporter.page.getByTestId("report-text").fill("keeps attacking new players");
    await reporter.page.getByTestId("report-send").click();
    await expect(reporter.page.getByTestId("player-reported")).toBeVisible({ timeout: 10000 });
    // One open report per target.
    expect(await callAsPlayer(reporter.page, "report_player", [idArg(target.id), 3, 0, "again"])).toContain("already reported");
    // Nobody reports themselves.
    expect(await callAsPlayer(target.page, "report_player", [idArg(target.id), 3, 0, ""])).toContain("yourself");

    // From a chat message: the message is attached as evidence.
    await openPanel(other.page, "chat");
    await expect(other.page.getByText(text)).toBeVisible({ timeout: 10000 });
    await other.page.getByText(text).locator("xpath=..").getByTestId("chat-report").click();
    await other.page.getByTestId("report-send").click();
    await expect.poll(async () => (await querySqlAsOwner(`SELECT evidence FROM mod_report WHERE target = x'${target.id}'`)).length, { timeout: 10000 }).toBe(2);

    // Visibility: a reporter reads only their own report; a moderator reads their copies.
    expect(await sqlAs(reporter.page, "SELECT report_id FROM mod_report")).toHaveLength(1);
    expect(await sqlAs(target.page, "SELECT report_id FROM mod_report")).toHaveLength(0);
    expect(await sqlAs(target.page, "SELECT report_id FROM mod_report_inbox")).toHaveLength(0);
    expect(await sqlAs(mod.page, `SELECT report_id FROM mod_report_inbox WHERE target = x'${target.id}'`)).toHaveLength(2);

    // The moderator's queue shows one group with both reports and the chat evidence.
    await mod.page.locator("[title='Account']").click();
    await mod.page.getByTestId("open-moderation").click();
    await expect(mod.page.getByTestId("mod-report-group")).toHaveCount(1, { timeout: 10000 });
    await expect(mod.page.getByTestId("mod-report-count")).toContainText("2");
    await expect(mod.page.getByTestId("mod-report-evidence")).toContainText(text);

    // Acting on the player closes their reports.
    expect(await callAsPlayer(mod.page, "mod_act", [MOD_WARN, idArg(target.id), 0, 0, "reported twice"])).toBe("");
    expect(await querySqlAsOwner(`SELECT report_id FROM mod_report WHERE target = x'${target.id}'`)).toHaveLength(0);
    await expect(mod.page.getByTestId("mod-report-group")).toHaveCount(0, { timeout: 10000 });

    // Dismissing closes a report too, and is logged.
    expect(await callAsPlayer(reporter.page, "report_player", [idArg(other.id), 4, 0, ""])).toBe("");
    await expect(mod.page.getByTestId("mod-report-group")).toHaveCount(1, { timeout: 10000 });
    await mod.page.getByTestId("mod-report-dismiss").click();
    await expect(mod.page.getByTestId("mod-report-group")).toHaveCount(0, { timeout: 10000 });
    const log = await querySql(`SELECT kind FROM mod_action WHERE target = x'${other.id}'`);
    expect(log.map((r) => Number(r[0]))).toEqual([11]);

    await mod.close();
    await reporter.close();
    await other.close();
    await target.close();
  });
});
