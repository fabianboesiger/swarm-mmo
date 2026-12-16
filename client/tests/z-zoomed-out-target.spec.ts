import { test, expect } from "./helpers/base-test";
import { enterGame, focusPlayer, querySql, execSql, getServiceToken } from "./helpers/test-utils";
import { hex as normalizeHex, identityOf, UNOWNED_KEY } from "./helpers/db";
import { canvasCentre, commitFullSend, planZoom, screenOf, zoomOut, ZOOMED_OUT_GRID_THRESHOLD } from "./helpers/canvas";

/**
 * Clicking a target on the zoomed-out map (below ZOOMED_OUT_GRID_THRESHOLD), with a
 * multi-selection live.
 *
 * A sun and a black hole were never hit-tested below that zoom, only planets were, even
 * though both are still drawn there (as squares on the minimap). A click that landed on
 * one fell through to the "clicked empty space" branch and cleared the selection instead
 * of sending it. Reported as: a multi-selection would not let the player target a neutral
 * sun. Zoomed in, the same click already worked (mouseup already treats any non-owned sun
 * as a group-send target regardless of its owner) — the gap was only below the threshold.
 *
 * `z-` prefixed: it grants a sun to the test player and leaves a swarm in flight, the same
 * reason z-sun-relay.spec.ts carries the prefix.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SQL rows are dynamically shaped
const col = (row: any, i: number) => (Array.isArray(row) ? row[i] : row);

async function callService(reducer: string, args: unknown[]): Promise<string> {
  const res = await fetch(
    `http://127.0.0.1:3001/v1/database/swarm-mmo-test/call/${reducer}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${getServiceToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify(args),
    },
  );
  return res.ok ? "" : await res.text();
}

async function waitFor<T>(fn: () => Promise<T>, ok: (v: T) => boolean, timeoutMs = 20000): Promise<T> {
  const start = Date.now();
  let last = await fn();
  while (!ok(last) && Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 300));
    last = await fn();
  }
  return last;
}

test.describe("Zoomed-out map targeting", () => {
  // A throw inside a canvas event handler produces no failed assertion and no visible
  // change; without this the regression this file exists for would still pass.
  let pageErrors: string[] = [];
  test.beforeEach(({ page }) => {
    pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
  });
  test.afterEach(() => {
    expect(pageErrors, "the page threw while driving the canvas").toEqual([]);
  });

  test("a planet selection sends at a neutral sun clicked on the minimap", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);

    const home = await waitFor(
      () => querySql(`SELECT planet_id, position_x, position_y, galaxy_id, probe_count FROM planet WHERE owner_key = x'${me}'`),
      (r) => r.length > 0,
    );
    expect(home.length, "a fresh player should hold exactly their home planet").toBe(1);
    const homeId = String(col(home[0], 0));
    const hx = Number(col(home[0], 1));
    const hy = Number(col(home[0], 2));
    const galaxyId = String(col(home[0], 3));

    const suns = await querySql(
      `SELECT sun_id, position_x, position_y, owner_key FROM sun2 WHERE galaxy_id = ${galaxyId}`,
    );
    const neutral = suns
      .filter((r) => normalizeHex(col(r, 3)) === UNOWNED_KEY)
      .map((r) => ({ id: String(col(r, 0)), x: Number(col(r, 1)), y: Number(col(r, 2)) }))
      .sort((a, b) => Math.hypot(a.x - hx, a.y - hy) - Math.hypot(b.x - hx, b.y - hy));
    expect(neutral.length, "the home galaxy has no neutral sun").toBeGreaterThan(0);
    const sun = neutral[0];
    // Out of reach on purpose, so the ring carries no capture/exact mark and the last
    // detent is the plain full send `commitFullSend` presses (same reasoning as
    // z-sun-relay.spec.ts's `outOfReach`).
    expect(await execSql(`UPDATE sun2 SET probe_count = 999999 WHERE sun_id = ${sun.id}`)).toBe(true);
    // A fresh home planet starts well under SUPERPROBE_COST (100), so a planet->sun send
    // would floor out at zero super-probes and the dial would never actually commit.
    expect(await execSql(`UPDATE planet SET probe_count = 5000 WHERE planet_id = ${homeId}`)).toBe(true);
    await expect
      .poll(async () =>
        page.evaluate((id) => {
          /* eslint-disable @typescript-eslint/no-explicit-any -- generated row types */
          const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
          const p = conn && [...conn.db.planet.iter()].find((r: any) => String(r.planetId) === id);
          return p ? p.probeCount : null;
          /* eslint-enable @typescript-eslint/no-explicit-any */
        }, homeId),
      )
      .toBeGreaterThanOrEqual(5000);

    await focusPlayer(page);
    const centre = await canvasCentre(page);
    const viewport = page.viewportSize()!;
    const zoom = planZoom({ dx: sun.x - hx, dy: sun.y - hy }, centre, viewport, { below: ZOOMED_OUT_GRID_THRESHOLD });
    expect(zoom, "no zoom below the threshold puts this sun on a pressable screen").not.toBeNull();
    const z = zoom as number;

    // Select the home planet from its own radial menu, zoomed in — findPlanetAt and the
    // radial menu are both unaffected by this fix, so this half of the setup is unchanged.
    await page.mouse.click(centre.x, centre.y);
    await page.getByRole("menuitemcheckbox", { name: "Select", exact: true }).click();
    await expect(page.getByText("1 planet selected")).toBeVisible();

    // Now drop below ZOOMED_OUT_GRID_THRESHOLD, where the sun renders as a square on the
    // minimap, and click it. Suns stream per viewport chunk like planets do, so the sun
    // has to have actually arrived in the browser's cache before the click can land on it.
    await zoomOut(page, centre, z);
    await expect
      .poll(async () =>
        page.evaluate((id) => {
          /* eslint-disable @typescript-eslint/no-explicit-any -- generated row types */
          const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
          return !!(conn && [...conn.db.sun2.iter()].some((r: any) => String(r.sunId) === id));
          /* eslint-enable @typescript-eslint/no-explicit-any */
        }, sun.id),
      )
      .toBe(true);
    const before = Number(
      col((await querySql(`SELECT probe_count FROM planet WHERE planet_id = ${homeId}`))[0], 0),
    );
    const at = screenOf(sun, { x: hx, y: hy }, centre, z);
    await page.mouse.click(at.x, at.y);

    // Before the fix: this click fell through to "clicked empty space" and cleared the
    // selection instead, so the dial never opened and the readout below would already be
    // gone by this point.
    await expect(page.locator("[data-testid='dial-snap']").first(), "the dial never opened").toBeVisible();

    await commitFullSend(page);
    // The selection bar is hidden while the dial is open; the selection is still there after it.
    await expect(page.getByText("1 planet selected"), "the click cleared the selection instead of targeting the sun").toBeVisible();

    // The launch debits the source planet immediately (arrival is a travel-time later).
    await expect
      .poll(
        async () =>
          Number(col((await querySql(`SELECT probe_count FROM planet WHERE planet_id = ${homeId}`))[0], 0)),
        { message: "the source planet was never debited for the send" },
      )
      .toBeLessThan(before);

    expect(pageErrors).toEqual([]);
  });

  test("a sun selection sends at a black hole clicked on the minimap", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const garrison = 400;

    const gal = await querySql(
      "SELECT galaxy_id, center_x, center_y FROM galaxy WHERE ready = true AND cross_loss_pct = 100",
    );
    expect(gal.length, "no ready galaxy to work in").toBeGreaterThan(0);
    const galaxyId = String(col(gal[0], 0));
    const bh = { x: Number(col(gal[0], 1)), y: Number(col(gal[0], 2)) };

    const suns = await querySql(
      `SELECT sun_id, position_x, position_y FROM sun2 WHERE galaxy_id = ${galaxyId}`,
    );
    expect(suns.length, "the galaxy has no suns to grant").toBeGreaterThan(0);
    const sun = { id: String(col(suns[0], 0)), x: Number(col(suns[0], 1)), y: Number(col(suns[0], 2)) };

    expect(await callService("grant_sun", [Number(sun.id), me, garrison]), "granting the sun failed").toBe("");

    const centre = await canvasCentre(page);
    const viewport = page.viewportSize()!;

    // The default viewport subscription is centred on the spawn point, and db.ts only
    // brings in a sun elsewhere in the galaxy through the galaxy-wide subscription that
    // the cluster view opens. Bring the granted sun into the cache before Focus Player
    // looks for it, or it centres on the home planet instead (sun beats planet, but only
    // once the sun's ownership has actually arrived).
    const CLUSTER_ZOOM = 0.02;
    await zoomOut(page, centre, CLUSTER_ZOOM);
    await expect
      .poll(async () =>
        page.evaluate((id) => {
          /* eslint-disable @typescript-eslint/no-explicit-any -- generated row types */
          const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
          const s = conn && [...conn.db.sun2.iter()].find((r: any) => String(r.sunId) === id);
          return s ? !!s.ownerId : false;
          /* eslint-enable @typescript-eslint/no-explicit-any */
        }, sun.id),
      )
      .toBe(true);

    // Resets zoom to 1, centred on the now-cached owned sun. The pointer stays at centre,
    // which is where the sun now sits, so it does not drift while zooming below.
    await focusPlayer(page);
    const zoom = planZoom({ dx: bh.x - sun.x, dy: bh.y - sun.y }, centre, viewport, { below: ZOOMED_OUT_GRID_THRESHOLD });
    expect(zoom, "no zoom below the threshold puts this black hole on a pressable screen").not.toBeNull();
    const z = zoom as number;

    await page.mouse.click(centre.x, centre.y);
    await page.getByRole("menuitemcheckbox", { name: "Select", exact: true }).click();
    await expect(page.getByText("1 sun selected")).toBeVisible();

    await zoomOut(page, centre, z);
    const at = screenOf(bh, sun, centre, z);
    await page.mouse.click(at.x, at.y);

    await expect(page.locator("[data-testid='dial-snap']").first(), "the dial never opened").toBeVisible();

    await commitFullSend(page);
    // The selection bar is hidden while the dial is open; the selection is still there after it.
    await expect(page.getByText("1 sun selected"), "the click cleared the selection instead of targeting the black hole").toBeVisible();
    await expect
      .poll(
        async () => Number(col((await querySql(`SELECT probe_count FROM sun2 WHERE sun_id = ${sun.id}`))[0], 0)),
        { message: "the source sun was never debited for the send" },
      )
      .toBeLessThan(garrison);

    expect(pageErrors).toEqual([]);
  });

  test("double-clicking empty space on the minimap clears the selection, a single click does not", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });

    await focusPlayer(page);
    const centre = await canvasCentre(page);
    await page.mouse.click(centre.x, centre.y);
    await page.getByRole("menuitemcheckbox", { name: "Select", exact: true }).click();
    await expect(page.getByText("1 planet selected")).toBeVisible();

    // Below the threshold, then panned well clear of the home galaxy: WASD moves the
    // camera 5 screen px/frame regardless of zoom, so at 0.05 a couple of seconds covers
    // tens of thousands of world units, several galaxy radii past anything the test world
    // generates near spawn. Moving the camera this way (rather than the planet, over SQL)
    // sidesteps the chunk subscription entirely, so there is nothing to wait to catch up.
    await zoomOut(page, centre, 0.05);
    await page.keyboard.down("d");
    await page.waitForTimeout(2500);
    await page.keyboard.up("d");
    await page.waitForTimeout(500);

    // One click on empty space keeps the selection: a stray click must not lose it.
    await page.mouse.click(centre.x, centre.y);
    await page.waitForTimeout(600);
    await expect(page.getByText("1 planet selected"), "a single click on empty space cleared the selection").toBeVisible();

    // Nor do two empty clicks with a pan between them: only back-to-back clicks pair up.
    // The pan is 15 px, past the 8 px click slop but inside the 24 px a double click
    // allows, so the second click lands close enough that only the pan keeps them apart.
    await page.mouse.click(centre.x, centre.y);
    await page.mouse.move(centre.x, centre.y);
    await page.mouse.down();
    await page.mouse.move(centre.x + 15, centre.y, { steps: 3 });
    await page.mouse.up();
    // Where the pan ended: the map moved with the pointer, so the empty point that was
    // under it is still under it.
    await page.mouse.click(centre.x + 15, centre.y);
    await page.waitForTimeout(600);
    await expect(page.getByText("1 planet selected"), "an empty click, a pan and an empty click cleared the selection").toBeVisible();

    await page.mouse.dblclick(centre.x, centre.y);

    await expect(page.getByText(/planet selected/), "a double click on empty space on the minimap no longer clears the selection").toHaveCount(0);
    expect(pageErrors).toEqual([]);
  });
});
