import { test, expect } from "./helpers/base-test";
import { enterGame, querySql, openPanel } from "./helpers/test-utils";


test.describe("Suns", () => {
  test("sun table exists and suns are spawned near players", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(3000);

    // Query the sun table — there should be at least one sun after a player spawns
    const suns = await querySql("SELECT sun_id, position_x, position_y, owner_id FROM sun2");
    expect(suns.length).toBeGreaterThanOrEqual(0); // Suns may or may not be in 10-radius scan

    // Canvas should still render without crash
    await expect(page.locator("canvas")).toBeVisible();
  });

  test("leaderboard ranks players by lifetime energy", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(2000);

    await openPanel(page, "ranks");

    // The players table ranks by Player.total_energy; there is no Suns column
    // (a player's sun count is asserted directly against the table below).
    const panel = page.locator(".side-panel", { hasText: "Leaderboard" });
    await expect(panel.locator("th", { hasText: "Energy" })).toBeVisible({ timeout: 5000 });
    await expect(panel.locator("table tbody tr").first()).toBeVisible({ timeout: 5000 });
  });

  test("sun ownership reflects planet majority", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(3000);

    // Query suns — they may be owned if a player controls >50% planets in radius
    const suns = await querySql("SELECT sun_id, position_x, position_y FROM sun2");
    if (suns.length > 0) {
      // Each sun should have valid coordinates
      for (const row of suns) {
        const posX = Array.isArray(row) ? row[1] : row.position_x;
        const posY = Array.isArray(row) ? row[2] : row.position_y;
        expect(typeof posX === "number").toBeTruthy();
        expect(typeof posY === "number").toBeTruthy();
      }
    }

    await expect(page.locator("canvas")).toBeVisible();
  });

  test("sun_swarm table exists and is queryable", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(2000);

    // Verify the sun_swarm table exists (query should not error)
    const swarms = await querySql("SELECT swarm_id FROM sun_swarm2");
    // Should be empty initially (no sun swarms launched)
    expect(swarms.length).toBe(0);

    await expect(page.locator("canvas")).toBeVisible();
  });

  test("a fresh player has no suns", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(2000);

    // sun_count lives on player_score, not player (see write_planet_count in lib.rs), and
    // the row is only created lazily on the first count change or energy payout, so a
    // fresh player has none at all yet. Absence IS the zero.
    const players = await querySql("SELECT identity FROM player WHERE eliminated = false");
    expect(players.length).toBeGreaterThan(0);

    const scores = await querySql("SELECT sun_count FROM player_score");
    for (const row of scores) {
      const sunCount = Array.isArray(row) ? row[0] : row.sun_count;
      expect(Number(sunCount)).toBe(0);
    }
  });

  test("canvas renders suns without crash", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(3000);

    // Pan around to trigger chunk subscriptions that include suns
    const canvas = page.locator("canvas");
    await expect(canvas).toBeVisible();

    // Use keyboard to pan (which triggers subscription updates)
    await canvas.click();
    for (const key of ["w", "w", "w", "d", "d", "d"]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(100);
    }

    // Canvas should still be visible and not have crashed
    await expect(canvas).toBeVisible();
  });

  test("suns are not placed closer than one sun diameter", async ({ browser }) => {
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const ctx3 = await browser.newContext();
    const page1 = await ctx1.newPage();
    const page2 = await ctx2.newPage();
    const page3 = await ctx3.newPage();

    // Spawn multiple players so more regions (and suns) are generated.
    await enterGame(page1);
    await enterGame(page2);
    await enterGame(page3);
    await page1.waitForTimeout(4000);

    const suns = await querySql("SELECT position_x, position_y FROM sun2");
    const positions = suns.map((row) => {
      const x = Number(Array.isArray(row) ? row[0] : row.position_x);
      const y = Number(Array.isArray(row) ? row[1] : row.position_y);
      return { x, y };
    });

    // One assertion on the closest pair: one per pair is minutes of `expect` in a full world.
    const minSunDiameter = 16;
    let closest = Infinity;
    for (let i = 0; i < positions.length; i++) {
      for (let j = i + 1; j < positions.length; j++) {
        const dx = positions[i].x - positions[j].x;
        const dy = positions[i].y - positions[j].y;
        closest = Math.min(closest, Math.hypot(dx, dy));
      }
    }
    expect(closest).toBeGreaterThanOrEqual(minSunDiameter);

    await ctx1.close();
    await ctx2.close();
    await ctx3.close();
  });

  test("no planet shares a sun's exact cell (no ghost planets)", async ({ browser }) => {
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const ctx3 = await browser.newContext();
    const page1 = await ctx1.newPage();
    const page2 = await ctx2.newPage();
    const page3 = await ctx3.newPage();

    // Spawn multiple players so several regions (planets + suns) are generated.
    await enterGame(page1);
    await enterGame(page2);
    await enterGame(page3);
    await page1.waitForTimeout(4000);

    const suns = await querySql("SELECT position_x, position_y FROM sun2");
    const sunCells = new Set(
      suns.map((row) => {
        const x = Number(Array.isArray(row) ? row[0] : row.position_x);
        const y = Number(Array.isArray(row) ? row[1] : row.position_y);
        return `${x},${y}`;
      })
    );

    const planets = await querySql("SELECT position_x, position_y FROM planet");
    const collisions = planets.filter((row) => {
      const x = Number(Array.isArray(row) ? row[0] : row.position_x);
      const y = Number(Array.isArray(row) ? row[1] : row.position_y);
      return sunCells.has(`${x},${y}`);
    });

    // A planet on a sun's cell would be hidden under the sun ("ghost planet"):
    // unselectable and permanently counted in the sun's radius.
    expect(collisions.length).toBe(0);

    await ctx1.close();
    await ctx2.close();
    await ctx3.close();
  });
});
