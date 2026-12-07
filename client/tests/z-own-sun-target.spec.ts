import { test, expect, type Page } from "./helpers/base-test";
import { callAsOwner, enterGame, execSql, focusPlayer, querySql } from "./helpers/test-utils";
import { identityOf } from "./helpers/db";
import { canvasCentre, commitFullSend } from "./helpers/canvas";

/**
 * Clicking your own sun with a selection live, zoomed in.
 *
 * Every other click-on-a-body branch in the mouseup handler dispatches through
 * `sendSelectionAt`, which tries a sun selection and then a planet selection at the clicked
 * body. The own-sun branch (reached only for a sun you own, zoomed in — any other sun takes
 * the ordinary "pan" click branch, which already used `sendSelectionAt`) called `trySendGroup`
 * directly instead, and only ever with the sun selection. With a planet selected and no sun
 * selected, that call always found an empty set and fell through to opening the sun's own
 * radial menu, so a planet selection could never send at your own sun by clicking it — only
 * by dragging to it. Reported as: the probe dial shows up when dragging from a planet to a
 * friendly sun, but not when selecting the planet and then clicking the sun.
 *
 * The second test covers a defect the same fix touches: `trySendGroup` used to report success
 * whenever the pairing was legal, even when the only source turned out to be the target
 * itself (a single body selected, then clicked again). `openAttackMenu` opens nothing in that
 * case, so the click did nothing at all — no dial and no fallback to the body's own menu,
 * since the branch had already returned. It now reports whether a dial actually opened, so
 * that click reaches the fallback like every other one.
 *
 * `z-` prefixed: it grants the player a sun, the same reason z-sun-relay.spec.ts and
 * z-zoomed-out-target.spec.ts carry the prefix.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SQL rows are dynamically shaped
const col = (row: any, i: number) => (Array.isArray(row) ? row[i] : row);

/** Super-probes the granted sun holds. Unused by either assertion; just non-zero so nothing
 *  downstream mistakes an empty garrison for a broken grant. */
const GARRISON = 100;
/** Probes the home planet holds, comfortably above SUPERPROBE_COST so a planet→sun send
 *  actually has something to commit (a fresh planet starts well under it). */
const HOME_PROBES = 5000;

async function waitFor<T>(fn: () => Promise<T>, ok: (v: T) => boolean, timeoutMs = 20000): Promise<T> {
  const start = Date.now();
  let last = await fn();
  while (!ok(last) && Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 300));
    last = await fn();
  }
  return last;
}

/** Wait until the browser's own cache holds sun `sunId` as owned by `identity`. A click that
 *  classifies as "launch" (own sun, zoomed in) reads ownership off this cache, not off SQL. */
async function waitForOwnedSun(page: Page, sunId: string, identity: string) {
  await waitFor(
    () =>
      page.evaluate(
        ([id, who]) => {
          /* eslint-disable @typescript-eslint/no-explicit-any -- generated row types */
          const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
          const s = conn && [...conn.db.sun2.iter()].find((r: any) => String(r.sunId) === id);
          return s?.ownerId ? s.ownerId.toHexString() === who : false;
          /* eslint-enable @typescript-eslint/no-explicit-any */
        },
        [sunId, identity] as [string, string],
      ),
    (owned) => owned === true,
  );
}

test.describe("Clicking your own sun with a selection live", () => {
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

  test("a planet selection sends at your own sun clicked while zoomed in", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);

    const home = await waitFor(
      () => querySql(`SELECT planet_id, position_x, position_y, galaxy_id FROM planet WHERE owner_key = x'${me}'`),
      (r) => r.length > 0,
    );
    expect(home.length, "a fresh player should hold exactly their home planet").toBe(1);
    const homeId = String(col(home[0], 0));
    const hx = Number(col(home[0], 1));
    const hy = Number(col(home[0], 2));
    const galaxyId = String(col(home[0], 3));

    // Centre on the home planet and select it BEFORE granting a sun: focusPlayer prefers an
    // owned sun over the home planet, so granting first would centre the camera somewhere
    // else, and the home planet might not even be on screen to click.
    await focusPlayer(page);
    const centre = await canvasCentre(page);
    await page.mouse.click(centre.x, centre.y);
    await page.getByRole("menuitemcheckbox", { name: "Select", exact: true }).click();
    await expect(page.getByText("1 planet selected")).toBeVisible();

    const suns = await querySql(
      `SELECT sun_id, position_x, position_y FROM sun2 WHERE galaxy_id = ${galaxyId}`,
    );
    expect(suns.length, "the home galaxy has no suns to grant").toBeGreaterThan(0);
    const sun = suns
      .map((r) => ({ id: String(col(r, 0)), x: Number(col(r, 1)), y: Number(col(r, 2)) }))
      .sort((a, b) => Math.hypot(a.x - hx, a.y - hy) - Math.hypot(b.x - hx, b.y - hy))[0];

    expect(await callAsOwner("grant_sun", [Number(sun.id), me, GARRISON]), "granting the sun failed").toBe("");
    await waitForOwnedSun(page, sun.id, me);

    // Re-centre now that the sun is owned: focusPlayer prefers it over the home planet, so
    // this puts the sun at zoom 1 dead centre — the click below needs only the sun on
    // screen, not both bodies at once, since the source is the selection already in hand.
    await focusPlayer(page);
    const sunCentre = await canvasCentre(page);

    expect(await execSql(`UPDATE planet SET probe_count = ${HOME_PROBES} WHERE planet_id = ${homeId}`)).toBe(true);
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
      .toBeGreaterThanOrEqual(HOME_PROBES);

    const before = Number(
      col((await querySql(`SELECT probe_count FROM planet WHERE planet_id = ${homeId}`))[0], 0),
    );
    await page.mouse.click(sunCentre.x, sunCentre.y);

    // Before the fix: this click found the sun selection empty, fell through, and opened the
    // sun's own radial menu instead — no dial, selection untouched but unusable against it.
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

  test("clicking the only selected planet opens its own menu instead of doing nothing", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);

    const home = await waitFor(
      () => querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${me}'`),
      (r) => r.length > 0,
    );
    expect(home.length, "a fresh player should hold exactly their home planet").toBe(1);

    await focusPlayer(page);
    const centre = await canvasCentre(page);

    await page.mouse.click(centre.x, centre.y);
    await page.getByRole("menuitemcheckbox", { name: "Select", exact: true }).click();
    await expect(page.getByText("1 planet selected")).toBeVisible();

    // Click the same planet again. It is the only thing selected, so excluding it as its own
    // target leaves nothing to send: before the fix, `trySendGroup` still reported success
    // (the pairing planet→planet is legal) and the branch returned without opening anything.
    await page.mouse.click(centre.x, centre.y);

    await expect(page.locator("[data-testid='dial-snap']"), "a dial opened with no source left to send").toHaveCount(0);
    // Scoped to the radial menu itself: the selection toolbar's own "Upgrade" button (which
    // acts on the whole selection) is already on screen from the readout above, and a plain
    // text locator would match both. The radial menu's icon-only buttons carry no accessible
    // name of their own (the icon is decorative), so a role query has to filter on rendered
    // text rather than an accessible `name`.
    await expect(
      page.getByTestId("radial-menu").getByRole("menuitem").filter({ hasText: "Upgrade" }),
      "the planet's own menu never opened",
    ).toBeVisible();
    await expect(page.getByText("1 planet selected"), "the selection was lost").toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
