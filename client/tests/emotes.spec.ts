import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGame, querySql } from "./helpers/test-utils";
import { col, identityOf, querySqlAsOwner, scheduleAtMs, timestampMs } from "./helpers/db";
import { EMOTES, EMOTE_LIFETIME_MS, emotePrice } from "../src/emotes";

/**
 * Emotes: a glyph pinned on one of your own bodies, visible to everyone until it runs out.
 *
 * Every player in this file is a fresh guest standing on their own home planet, which
 * `enterGame` centres the camera on, so a click at the centre of the canvas opens that
 * planet's ring.
 */

const SWORDS = EMOTES.findIndex((e) => e.slug === "swords");
const ANGRY = EMOTES.findIndex((e) => e.slug === "angry");

async function clickCentre(page: Page) {
  const box = (await page.locator("canvas").first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** Open the home planet's ring, then swap it for the emote ring. */
async function openEmoteRing(page: Page) {
  await clickCentre(page);
  await page.getByTestId("radial-emote").click({ timeout: 10000 });
  await expect(page.getByTestId(`emote-${EMOTES[0].slug}`)).toBeVisible({ timeout: 10000 });
}

async function homePlanetOf(identity: string): Promise<number> {
  const rows = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${identity}'`);
  expect(rows.length, "the player owns no planet").toBeGreaterThan(0);
  return Number(col(rows[0], "planet_id", 0));
}

/** The emote ids on planet `planetId`, as the server holds them. Kind 0 is a planet. */
async function emotesOnPlanet(planetId: number): Promise<number[]> {
  const rows = await querySql(
    `SELECT emote FROM emote WHERE target_kind = 0 AND target_id = ${planetId}`,
  );
  return rows.map((r) => Number(col(r, "emote", 0)));
}

/** The emotes this page drew on its last frame. */
async function drawnEmotes(page: Page): Promise<{ kind: string; id: string; emote: number }[]> {
  return page.evaluate(
    () => (window as unknown as { __emoteDraws?: { kind: string; id: string; emote: number }[] }).__emoteDraws ?? [],
  );
}

/** The emote ids this page's client cache holds for planet `planetId`. */
async function cachedEmotes(page: Page, planetId: number): Promise<number[]> {
  return page.evaluate((id) => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- generated row types */
    const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
    if (!conn) return [];
    return [...conn.db.emote.iter()]
      .filter((e: any) => e.target.tag === "Planet" && String(e.target.value) === String(id))
      .map((e: any) => e.emote as number);
    /* eslint-enable @typescript-eslint/no-explicit-any */
  }, planetId);
}

test.describe("Emotes", () => {
  test("an emote picked from your own planet's ring shows on it and reaches other players", async ({ page, browser }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const home = await homePlanetOf(me);

    await openEmoteRing(page);
    await page.getByTestId("emote-swords").click();

    await expect.poll(() => emotesOnPlanet(home), { timeout: 10000 }).toEqual([SWORDS]);
    await expect
      .poll(async () => (await drawnEmotes(page)).filter((d) => d.kind === "planet" && d.id === String(home)), { timeout: 10000 })
      .toEqual([{ kind: "planet", id: String(home), emote: SWORDS }]);

    // Another player's client receives it too. Their camera is on their own home, so the
    // check is on the cache the renderer draws from rather than on what is on screen.
    const other = await (await browser.newContext()).newPage();
    await enterGame(other, { freshIdentity: true });
    await expect.poll(() => cachedEmotes(other, home), { timeout: 10000 }).toEqual([SWORDS]);
    await other.context().close();
  });

  test("a second emote replaces the first, and Clear takes it off", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const home = await homePlanetOf(await identityOf(page));

    await openEmoteRing(page);
    await page.getByTestId("emote-swords").click();
    await expect.poll(() => emotesOnPlanet(home), { timeout: 10000 }).toEqual([SWORDS]);

    await openEmoteRing(page);
    await page.getByTestId("emote-angry").click();
    await expect.poll(() => emotesOnPlanet(home), { timeout: 10000 }).toEqual([ANGRY]);

    await openEmoteRing(page);
    await page.getByTestId("emote-clear").click();
    await expect.poll(() => emotesOnPlanet(home), { timeout: 10000 }).toEqual([]);
    await expect.poll(async () => (await drawnEmotes(page)).length, { timeout: 10000 }).toBe(0);
  });

  test("an emote goes with its body when the owner loses it", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const home = await homePlanetOf(await identityOf(page));

    expect(await callAsPlayer(page, "set_emote", [{ planet: home }, SWORDS])).toBe("");
    await expect.poll(() => emotesOnPlanet(home), { timeout: 10000 }).toEqual([SWORDS]);

    // A restart releases every body the player holds, which is an ownership change on
    // each of them.
    expect(await callAsPlayer(page, "restart_player", [])).toBe("");
    await expect.poll(() => emotesOnPlanet(home), { timeout: 10000 }).toEqual([]);
  });

  test("an emote expires one lifetime after it is set, with its removal scheduled for then", async ({ page }) => {
    // The removal itself is not waited for here, since it takes the full lifetime; what
    // is checked is that the row carries the right deadline and that a removal job is
    // queued for exactly that moment. The client's own fade-out against the deadline is
    // covered by emoteAlpha's unit test.
    await enterGame(page, { freshIdentity: true });
    const home = await homePlanetOf(await identityOf(page));

    const before = Date.now();
    expect(await callAsPlayer(page, "set_emote", [{ planet: home }, SWORDS])).toBe("");
    const after = Date.now();

    const rows = await querySql(
      `SELECT emote_row_id, expires_at FROM emote WHERE target_kind = 0 AND target_id = ${home}`,
    );
    expect(rows.length).toBe(1);
    const rowId = Number(col(rows[0], "emote_row_id", 0));
    const expiresAt = timestampMs(col(rows[0], "expires_at", 1));
    // Slack for the test runner's clock against the server's, which share a machine.
    expect(expiresAt).toBeGreaterThanOrEqual(before + EMOTE_LIFETIME_MS - 2000);
    expect(expiresAt).toBeLessThanOrEqual(after + EMOTE_LIFETIME_MS + 2000);

    const jobs = await querySqlAsOwner(
      `SELECT scheduled_at FROM emote_expiry_schedule WHERE emote_row_id = ${rowId}`,
    );
    expect(jobs.length, "no removal is queued for the emote").toBe(1);
    expect(scheduleAtMs(col(jobs[0], "scheduled_at", 0))).toBe(expiresAt);
  });

  test("the server refuses an emote on someone else's body, an unknown emote, and buying a free one", async ({ page, browser }) => {
    await enterGame(page, { freshIdentity: true });
    const other = await (await browser.newContext()).newPage();
    await enterGame(other, { freshIdentity: true });
    const theirs = await homePlanetOf(await identityOf(other));
    const mine = await homePlanetOf(await identityOf(page));

    expect(await callAsPlayer(page, "set_emote", [{ planet: theirs }, SWORDS])).toContain("don't own");
    expect(await callAsPlayer(page, "set_emote", [{ planet: mine }, EMOTES.length])).toContain("Unknown emote");
    expect(await callAsPlayer(page, "buy_emote", [SWORDS])).toContain("free");
    expect(await emotesOnPlanet(theirs)).toEqual([]);
    expect(await emotesOnPlanet(mine)).toEqual([]);
    await other.context().close();
  });

  test("the Customize panel lists every emote, free ones marked free and paid ones for sale", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    await page.getByTestId("btn-skins").click();
    for (const e of EMOTES) {
      const row = page.getByTestId(`skins-emote-${e.slug}`);
      const price = emotePrice(e.id);
      if (price === 0) {
        await expect(row).toContainText("Free", { timeout: 10000 });
      } else {
        // A guest cannot spend, so the Buy button is there but disabled.
        const buy = row.getByRole("button", { name: `Buy · ${price}` });
        await expect(buy, `no priced Buy button for ${e.slug}`).toBeVisible({ timeout: 10000 });
        await expect(buy).toBeDisabled();
      }
    }
  });

  test("the emote ring offers only the emotes the player may place", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    await openEmoteRing(page);
    for (const e of EMOTES) {
      await expect(page.getByTestId(`emote-${e.slug}`)).toHaveCount(emotePrice(e.id) === 0 ? 1 : 0);
    }
  });
});
