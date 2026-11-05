import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, focusPlayer, querySql } from "./helpers/test-utils";
import { col, identityOf, UNOWNED_KEY } from "./helpers/db";

/**
 * Swarms must not appear to launch from behind their source planet.
 *
 * The bug: swarm progress is `(serverNow - launch_time) / (arrival_time - launch_time)`,
 * and the client used to read `Date.now()` in place of `serverNow`. A browser clock behind
 * the module host's made the numerator negative, and `computeSwarmHeadPosition`
 * extrapolated backwards past the source — the head, the bright travelled segment and the
 * probe-count label all sat on the far side of the planet the swarm launched from.
 *
 * This drives that exact scenario: the browser's clock is pinned 5 s behind, a swarm is
 * launched through the page's own SpacetimeDB connection (so its `launch_time` arrives as
 * a `Reducer`-tagged event the client can sample — `serverClock.ts`), and the fix is
 * verified through the same test hooks a human would read in the console:
 * `window.__serverClockOffsetMs` (the estimated skew) and `window.__minSwarmProgress` (the
 * smallest progress fed to a swarm head this frame — see `GameCanvas.tsx`'s `drawSwarm`).
 * The geometry itself (a negative progress meaning "behind the source") is covered without
 * a browser at all in `src/gameLogic.test.ts`.
 */

const SKEW_MS = 5000;

const offsetMs = (page: Page): Promise<number> =>
  page.evaluate(() => (window as unknown as { __serverClockOffsetMs?: number }).__serverClockOffsetMs ?? 0);

const minSwarmProgress = (page: Page): Promise<number | null> =>
  page.evaluate(() => (window as unknown as { __minSwarmProgress?: number | null }).__minSwarmProgress ?? null);

/** The player's home planet, and the nearest neutral planet in the same galaxy. Mirrors
 *  `nearestNeutral` in impacts.spec.ts. */
async function nearestNeutral(page: Page): Promise<{ home: string; target: string; probes: number }> {
  const id = await identityOf(page);
  const mine = await querySql(
    `SELECT planet_id, position_x, position_y, probe_count, galaxy_id FROM planet WHERE owner_key = x'${id}'`,
  );
  expect(mine.length, "the player owns no planet").toBeGreaterThan(0);
  const home = {
    id: String(col(mine[0], "planet_id", 0)),
    x: Number(col(mine[0], "position_x", 1)),
    y: Number(col(mine[0], "position_y", 2)),
    probes: Number(col(mine[0], "probe_count", 3)),
    galaxy: Number(col(mine[0], "galaxy_id", 4)),
  };

  let best = { id: "", d: Infinity };
  for (let reach = 4; reach <= 128 && best.id === ""; reach *= 2) {
    const free = await querySql(
      `SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${UNOWNED_KEY}'` +
        ` AND galaxy_id = ${home.galaxy}` +
        ` AND position_x > ${home.x - reach} AND position_x < ${home.x + reach}` +
        ` AND position_y > ${home.y - reach} AND position_y < ${home.y + reach}`,
    );
    for (const row of free) {
      const x = Number(col(row, "position_x", 1));
      const y = Number(col(row, "position_y", 2));
      const d = Math.hypot(x - home.x, y - home.y);
      if (d < best.d) best = { id: String(col(row, "planet_id", 0)), d };
    }
  }
  expect(best.id, "the home galaxy has no neutral planet").not.toBe("");
  return { home: home.id, target: best.id, probes: home.probes };
}

/**
 * Launch through the page's own connection, the way a real drag-drop does
 * (`conn.reducers.launchSwarm(...)` at GameCanvas.tsx). Routing through the browser's own
 * WebSocket, rather than the raw HTTP `callAsPlayer`, is what makes the resulting
 * `swarm` row arrive as a `Reducer`-tagged event with a timestamp — the case
 * `serverClock.ts` samples from. A test-only HTTP call from a second connection would
 * arrive as a generic `Transaction` instead and sample nothing.
 */
async function launchThroughOwnConnection(
  page: Page,
  home: string,
  target: string,
  probeCount: number,
): Promise<void> {
  await page.evaluate(
    ({ home, target, probeCount }) => {
      /* eslint-disable @typescript-eslint/no-explicit-any -- generated reducer handle */
      const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
      if (!conn) throw new Error("no __spacetimeDbConn on window");
      conn.reducers.launchSwarm({
        sourcePlanetId: BigInt(home),
        targetPlanetId: BigInt(target),
        probeCount: BigInt(probeCount),
      });
      /* eslint-enable @typescript-eslint/no-explicit-any */
    },
    { home, target, probeCount },
  );
}

test.describe("Swarm rendering under a skewed client clock", () => {
  test("a swarm never renders behind its source planet", async ({ page }) => {
    // Pin the browser 5 s behind wall-clock time, before any client script runs. Only
    // `Date.now()` is patched — the client never reads `new Date()` for anything this test
    // touches (see the site survey in GameCanvas.tsx's server-timestamp comparisons).
    await page.addInitScript((skew) => {
      const realNow = Date.now.bind(Date);
      Date.now = () => realNow() - skew;
    }, SKEW_MS);

    await enterGame(page, { freshIdentity: true });
    await focusPlayer(page);
    const { home, target, probes } = await nearestNeutral(page);

    await launchThroughOwnConnection(page, home, target, Math.max(1, Math.floor(probes / 2)));

    // The launch's own event is what seeds the offset (see `launchThroughOwnConnection`),
    // so it should read close to the artificial skew almost immediately. Loose bounds:
    // real network/render latency and the ~1 s of true clock drift measured between this
    // machine and the test server both eat into the estimate a little (see `offsetFrom`'s
    // "lower bound" doc), and it stays fixed once the round-trip completes.
    await expect
      .poll(() => offsetMs(page), { message: "the client never sampled the server's clock", timeout: 10000 })
      .toBeGreaterThan(SKEW_MS * 0.5);
    expect(await offsetMs(page)).toBeLessThan(SKEW_MS * 1.5);

    // The swarm has to actually be drawn (source planet on screen) for the hook to update.
    await expect
      .poll(() => minSwarmProgress(page), { message: "the swarm never rendered", timeout: 10000 })
      .not.toBeNull();

    // Sample across a couple of seconds of frames. Before the fix this reads roughly
    // `-SKEW_MS / flightMs`, comfortably below zero; after it, only the residual latency in
    // the single offset sample can leave it fractionally negative.
    let worst = Infinity;
    for (let i = 0; i < 8; i++) {
      const p = await minSwarmProgress(page);
      if (p !== null && p < worst) worst = p;
      await page.waitForTimeout(250);
    }
    expect(worst, "a swarm rendered behind its source planet").toBeGreaterThanOrEqual(-0.02);
  });
});
