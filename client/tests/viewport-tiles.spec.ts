import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, focusPlayer, querySql } from "./helpers/test-utils";
import { col, identityOf } from "./helpers/db";

/**
 * Viewport streaming holds one subscription per world-aligned tile rather than one over
 * the whole buffered region, so panning pays only for the tiles it brings into range.
 *
 * The hazard that buys is eviction. Unsubscribing a tile deletes its rows from the
 * client's cache, and the cache is reference-counted across subscriptions, so the order
 * the diff issues subscribes and unsubscribes in is what decides whether a body on a tile
 * boundary survives. These pin the two things that would break silently: the world still
 * being there after the camera comes back, and a pan not fabricating arrival flashes.
 * (The second is also covered from the other direction in impacts.spec.ts.)
 *
 * The tile arithmetic itself — coverage, alignment, the bound on how many tiles are held
 * at once — is unit-tested in src/gameLogic.test.ts, where it is pure.
 */

/** Planets currently in the client's cache. This is what the subscriptions decide. */
const cachedPlanets = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const conn = (window as unknown as { __spacetimeDbConn?: { db: { planet: { iter(): Iterable<unknown> } } } })
      .__spacetimeDbConn;
    return conn ? [...conn.db.planet.iter()].length : 0;
  });

/** Whether one specific planet id is cached. */
const hasPlanet = (page: Page, id: number): Promise<boolean> =>
  page.evaluate((planetId) => {
    const conn = (window as unknown as {
      __spacetimeDbConn?: { db: { planet: { iter(): Iterable<{ planetId: bigint }> } } };
    }).__spacetimeDbConn;
    if (!conn) return false;
    return [...conn.db.planet.iter()].some((p) => String(p.planetId) === String(planetId));
  }, id);

/** The tile keys currently subscribed, straight off the subscription map. */
const tileKeys = (page: Page): Promise<string[]> =>
  page.evaluate(() => (window as unknown as { __tileKeys?: string[] }).__tileKeys ?? []);

/** Focus the player's home so the camera starts somewhere with planets around it. */
async function focusHome(page: Page) {
  await focusPlayer(page);
  await page.waitForTimeout(600);
}

test.describe("Viewport tile subscriptions", () => {
  test("the world is still there after panning away and back", async ({ page }) => {
    await enterGame(page);
    await focusHome(page);

    const id = await identityOf(page);
    const mine = await querySql(
      `SELECT planet_id FROM planet WHERE owner_key = x'${id}'`,
    );
    expect(mine.length, "the player owns no planet").toBeGreaterThan(0);
    const homeId = Number(col(mine[0], "planet_id", 0));

    await expect.poll(() => hasPlanet(page, homeId), { timeout: 10_000 }).toBe(true);
    const before = await cachedPlanets(page);
    expect(before, "nothing was streaming to begin with").toBeGreaterThan(0);

    // Far enough that the home tile leaves the held set entirely, so coming back has to
    // re-subscribe it rather than still be holding it.
    const canvas = page.locator("canvas").first();
    await canvas.click({ position: { x: 40, y: 300 } });
    for (let i = 0; i < 60; i++) await page.keyboard.press("d");
    await page.waitForTimeout(1000);
    for (let i = 0; i < 60; i++) await page.keyboard.press("a");
    await page.waitForTimeout(1000);

    // Back where we started: the home planet must be cached again. A subscribe/unsubscribe
    // ordering bug shows up here as a permanently empty region.
    await focusHome(page);
    await expect.poll(() => hasPlanet(page, homeId), { timeout: 10_000 }).toBe(true);
    await expect.poll(() => cachedPlanets(page), { timeout: 10_000 }).toBeGreaterThan(0);
  });

  test("a pan replaces some tiles and reuses the rest", async ({ page }) => {
    // The mechanism itself, and the whole reason for the change. Under the single-box
    // scheme any pan past the buffer resent every row in the region. Here the set the
    // camera lands on must OVERLAP the set it started from: the reused tiles are exactly
    // the rows that are no longer resent.
    await enterGame(page);
    await focusHome(page);

    // Zoom out until a tile is small relative to the pan speed. Panning is 5 screen px per
    // frame, so at the focus zoom one tile is ~25 s of held key; a few notches out makes it
    // a couple of seconds. Settling first matters because a zoom that is still moving
    // changes the tile SIZE, which renumbers the grid and is not the thing under test.
    const canvas = page.locator("canvas").first();
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    for (let i = 0; i < 6; i++) {
      await page.mouse.wheel(0, 200);
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(1500);

    const before = await tileKeys(page);
    expect(before.length, "nothing was subscribed to begin with").toBeGreaterThan(0);
    // Every tile carries six queries and the server matches every transaction against
    // every standing query, so this ceiling is what keeps the saving from being paid for in
    // server CPU. Mirrors the pure bound in src/gameLogic.test.ts.
    expect(before.length).toBeLessThanOrEqual(9);
    const tiling = before[0].split(":")[0];

    // Hold the key rather than pressing it: the camera moves per frame while a key is
    // down, so a press-and-release barely moves at all.
    await page.keyboard.down("d");
    let after: string[] = [];
    try {
      await expect
        .poll(
          async () => {
            const keys = await tileKeys(page);
            // Ignore readings from a different tiling: that is a zoom still settling, not a
            // pan, and the coordinates are not comparable across tile sizes.
            if (keys.length === 0 || keys[0].split(":")[0] !== tiling) return false;
            if (keys.every((k) => before.includes(k))) return false;
            after = keys;
            return true;
          },
          { timeout: 25_000, intervals: [250] },
        )
        .toBe(true);
    } finally {
      await page.keyboard.up("d");
    }

    expect(after.length).toBeLessThanOrEqual(9);
    const kept = after.filter((k) => before.includes(k));
    const fresh = after.filter((k) => !before.includes(k));
    expect(fresh.length, "the pan subscribed nothing new, so it never moved").toBeGreaterThan(0);
    expect(kept.length, "the pan replaced every tile, so it resent the whole region").toBeGreaterThan(0);
  });

  test("a small pan keeps the planets it already holds", async ({ page }) => {
    await enterGame(page);
    await focusHome(page);
    await expect.poll(() => cachedPlanets(page), { timeout: 10_000 }).toBeGreaterThan(0);

    const id = await identityOf(page);
    const mine = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
    const homeId = Number(col(mine[0], "planet_id", 0));
    await expect.poll(() => hasPlanet(page, homeId), { timeout: 10_000 }).toBe(true);

    // A nudge well inside one tile. Under the old whole-region subscription this could
    // still trip a re-subscription; under tiling the held set must not change at all, so
    // the planet can never blink out.
    const canvas = page.locator("canvas").first();
    await canvas.click({ position: { x: 40, y: 300 } });
    for (let i = 0; i < 3; i++) await page.keyboard.press("d");
    await page.waitForTimeout(800);

    expect(await hasPlanet(page, homeId), "a short pan dropped a planet from the cache").toBe(true);
  });
});
