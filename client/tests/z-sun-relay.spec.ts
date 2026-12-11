import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGame, execSql, focusPlayer, querySql, getServiceToken } from "./helpers/test-utils";
import { hex, identityOf, querySqlAsOwner, UNOWNED_KEY } from "./helpers/db";
import { commitFullSend, dialIsPressable } from "./helpers/canvas";

/**
 * Sun-sourced launches, driven through the canvas the way a player drives them: press on an
 * owned sun, drag to the target, release, commit on the dial. Clicking a target with a sun
 * selection live is covered too, since that is the other half of the same gesture.
 *
 * This is the layer that had no coverage, and the gap was expensive. Giving a sun launch the
 * Velocity bonus made the shared source-pricing helper read the derived aggregates for a sun
 * source as well as a planet one, and the sun branch was passing it `null` behind a non-null
 * assertion. Every sun-sourced drag then threw out of the mouseup handler: no dial, no
 * launch, no message. The specs stayed green because all of them launch from planets, where
 * the aggregates were never null.
 *
 * So both sun-sourced pairs are exercised here — sun → sun and sun → black hole — and a
 * `pageerror` listener fails the test on the class of bug that caused it, since a throw in an
 * event handler is otherwise invisible to Playwright.
 *
 * `z-` prefixed like z-attestation.spec.ts, for the same reason: it leaves the world changed.
 * A player ends up owning a sun and a swarm ends up in flight for minutes, and suns.spec.ts
 * asserts that no sun swarm exists and that every player's `sun_count` is zero. Those
 * assertions are about a pristine world, so this file has to come after them.
 */

// One grid unit in world pixels. Mirrors GRID_UNIT in src/constants.ts.
const GRID_UNIT = 120;

/** Super-probes the granted sun holds. Enough that every send percentage is non-empty. */
const GARRISON = 400;

/** The zoom the canvas stops drawing bodies at and switches to the grid view. */
const ZOOMED_OUT_GRID_THRESHOLD = 0.12;
/** One wheel notch out. Mirrors the 0.9 factor in GameCanvas's wheel handler. */
const WHEEL_STEP = 0.9;
/**
 * A zoom inside the galaxy-cluster band (GALAXY_DISK_ZOOM … GALAXY_VIEW_ZOOM in
 * src/constants.ts), where db.ts subscribes to suns across a whole galaxy rather than to the
 * planet-scale viewport. Nothing else brings a distant sun into the browser.
 */
const CLUSTER_ZOOM = 0.02;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SQL rows are dynamically shaped
const col = (row: any, i: number) => (Array.isArray(row) ? row[i] : row);

type Body = { x: number; y: number };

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

/** Every sun in the galaxy the fixture works in, plus that galaxy's black hole. */
async function galaxyLayout() {
  // Shielded, i.e. the galaxy the entered player is in. Picking the open galaxy the world
  // keeps as an attack target would put the fixture's suns in a different galaxy from the
  // player and make every relay pay a border toll the spec does not expect.
  const gal = await querySql(
    "SELECT galaxy_id, center_x, center_y FROM galaxy WHERE ready = true AND cross_loss_pct = 100",
  );
  expect(gal.length, "no ready galaxy to work in").toBeGreaterThan(0);
  const galaxyId = String(col(gal[0], 0));
  const bh = { x: Number(col(gal[0], 1)), y: Number(col(gal[0], 2)) };
  const suns = (
    await querySql(
      `SELECT sun_id, position_x, position_y, owner_key FROM sun2 WHERE galaxy_id = ${galaxyId}`,
    )
  ).map((r) => ({
    id: String(col(r, 0)),
    x: Number(col(r, 1)),
    y: Number(col(r, 2)),
    // Read per run rather than assumed: the tests in this file leave suns owned behind them,
    // so "neutral" is only true of whatever nobody has taken yet. Through `hex` because the
    // endpoint prints the unowned identity as the single character "0".
    neutral: hex(col(r, 3)) === UNOWNED_KEY,
  }));
  expect(suns.length, "the galaxy has no suns").toBeGreaterThan(1);
  return { galaxyId, bh, suns };
}

/** The shortest drag that lands on a different body than it started on, in screen pixels. */
const MIN_DRAG_PX = 150;

/**
 * A drag that can actually be performed: which sun to launch from, which body to drop on, and
 * the zoom to do it at.
 *
 * Suns are tens of grid units apart, so a pair only shares a screen zoomed out, and below
 * `ZOOMED_OUT_GRID_THRESHOLD` the canvas draws the grid view and refuses to start a launch
 * drag at all. Which pairs qualify therefore depends on the generated world, and the search
 * runs over the zooms the wheel can actually land on rather than solving for one, so the zoom
 * used for the screen maths and the zoom the canvas holds are the same float. Prefers the
 * largest workable zoom, which is the fewest wheel notches.
 */
function planDrag<T extends Body>(
  candidates: Array<{ source: T; target: Body }>,
  centre: { x: number; y: number },
  viewport: { width: number; height: number },
): { source: T; target: Body; zoom: number } | null {
  let best: { source: T; target: Body; zoom: number } | null = null;
  for (const { source, target } of candidates) {
    for (let zoom = 1; zoom > ZOOMED_OUT_GRID_THRESHOLD; zoom *= WHEEL_STEP) {
      if (best && zoom <= best.zoom) break;
      const drop = {
        x: centre.x + (target.x - source.x) * GRID_UNIT * zoom,
        y: centre.y + (target.y - source.y) * GRID_UNIT * zoom,
      };
      if (Math.hypot(drop.x - centre.x, drop.y - centre.y) < MIN_DRAG_PX) continue;
      if (drop.x < 0 || drop.x > viewport.width || drop.y < 0 || drop.y > viewport.height) continue;
      if (!dialIsPressable(drop, viewport)) continue;
      best = { source, target, zoom };
      break;
    }
  }
  return best;
}

/**
 * Enter the game owning one sun, with the camera centred on it at `zoom`.
 *
 * The sun is granted rather than captured: `grant_sun` exists for exactly this, because a
 * spawn point is tens of grid units from the nearest sun and a swarm crosses one in 15 s.
 * `focusPlayer` then centres the camera on it, since it prefers an owned sun over the home
 * planet, and zooming with the pointer at the centre keeps it pinned there.
 */
async function ownSunAt(
  page: Page,
  sunId: string,
  zoom: number,
  centre: { x: number; y: number },
): Promise<void> {
  const mine = await identityOf(page);
  expect(await callService("grant_sun", [Number(sunId), mine, GARRISON])).toBe("");
  expect(
    (await querySql(`SELECT owner_key FROM sun2 WHERE sun_id = ${sunId}`)).map((r) => String(col(r, 0))).join(),
  ).toContain(mine);

  // `focusPlayer` centres on an owned sun, but it can only see the rows the browser holds,
  // and the grant happened tens of grid units from the spawn the camera is sitting on. The
  // cluster view is what closes that circle: it subscribes to suns galaxy-wide, so zooming
  // out there delivers the granted row, and the button can then find it.
  await zoomOut(page, centre, CLUSTER_ZOOM);
  const cached = await waitForCachedSun(page, sunId, (s) => s.owned && s.probes === GARRISON);
  expect(cached?.probes, "the browser never saw the granted sun").toBe(GARRISON);

  // Back to the sun at zoom 1, then out to where the target fits. The pointer stays at the
  // centre, which is where the sun is, so it does not drift while zooming.
  await focusPlayer(page);
  await zoomOut(page, centre, zoom);
}

/** The middle of the canvas, which is where `focusPlayer` puts the sun it centres on. */
async function canvasCentre(page: Page) {
  const box = (await page.locator("canvas").boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Wheel the camera out from zoom 1 down to `target`, with the pointer on `at` so the world
 * point under it stays put. `target` must be one of the zooms the wheel lands on, which is
 * what `planDrag` searches over, so the multiplication here and the one behind the screen
 * coordinates produce the same float.
 */
async function zoomOut(page: Page, at: { x: number; y: number }, target: number) {
  await page.mouse.move(at.x, at.y);
  for (let z = 1; z > target; z *= WHEEL_STEP) await page.mouse.wheel(0, 120);
}

/**
 * Wait until the browser's own cache holds sun `sunId`, and return what it holds.
 *
 * Every drag asserts against this first. A sun the canvas has not received cannot be pressed
 * or dropped on, so without it a subscription that arrives late reads as a broken drag.
 */
async function waitForCachedSun(
  page: Page,
  sunId: string,
  ok: (s: { probes: number; owned: boolean }) => boolean = () => true,
) {
  return waitFor(
    () =>
      page.evaluate((id) => {
        /* eslint-disable @typescript-eslint/no-explicit-any -- generated row types */
        const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
        const s = conn && [...conn.db.sun2.iter()].find((r: any) => String(r.sunId) === id);
        return s ? { probes: s.probeCount as number, owned: !!s.ownerId } : null;
        /* eslint-enable @typescript-eslint/no-explicit-any */
      }, sunId),
    (v) => v !== null && ok(v),
  );
}

/** Where a body renders, given the camera centred on `anchor` at `zoom`. */
function screenOf(body: Body, anchor: Body, centre: { x: number; y: number }, zoom: number) {
  return {
    x: centre.x + (body.x - anchor.x) * GRID_UNIT * zoom,
    y: centre.y + (body.y - anchor.y) * GRID_UNIT * zoom,
  };
}

/** Drag from source to target and release, which is what opens the dial. */
async function dragTo(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  // Several steps: a drop under CLICK_THRESHOLD counts as a click on the source instead.
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
}

/**
 * The sun swarm the drag just launched at `targetId`, ignoring anything already in flight.
 *
 * Sun swarms take minutes to arrive, so the table is not empty by the time a second test (or a
 * second run against the same world) looks at it. Diffing against the ids taken before the
 * drag is what keeps each test independent of the world's history.
 */
async function launchedSunSwarm(targetId: string, before: Set<string>) {
  const rows = await waitFor(
    () =>
      querySql(
        `SELECT swarm_id, probe_count, target_black_hole FROM sun_swarm2 WHERE target_sun_id = ${targetId}`,
      ),
    (r) => r.some((row) => !before.has(String(col(row, 0)))),
  );
  const fresh = rows.filter((row) => !before.has(String(col(row, 0))));
  expect(fresh.length, "the drag launched no sun swarm").toBe(1);
  return { probes: Number(col(fresh[0], 1)), atBlackHole: col(fresh[0], 2) as boolean };
}

/** The swarm ids already flying at `targetId`, for `launchedSunSwarm` to diff against. */
async function sunSwarmsAt(targetId: string): Promise<Set<string>> {
  const rows = await querySql(`SELECT swarm_id FROM sun_swarm2 WHERE target_sun_id = ${targetId}`);
  return new Set(rows.map((r) => String(col(r, 0))));
}

/**
 * Put the sun at `at` into the map selection through its own radial menu, which is what turns
 * the next click on a body into a send at it.
 */
async function selectSunAt(page: Page, at: { x: number; y: number }) {
  await page.mouse.click(at.x, at.y);
  await page.getByRole("menuitemcheckbox", { name: "Select", exact: true }).click();
  await expect(
    page.getByText("1 sun selected"),
    "the sun's radial menu did not put it in the selection",
  ).toBeVisible();
}

test.describe("Sun launches", () => {
  // A throw inside a canvas event handler produces no failed assertion and no visible
  // change; without this the regression these tests exist for would still pass.
  let pageErrors: string[] = [];
  test.beforeEach(({ page }) => {
    pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
  });
  test.afterEach(() => {
    expect(pageErrors, "the page threw while driving the canvas").toEqual([]);
  });

  test("relays super-probes from one sun to another", async ({ page }) => {
    const { suns } = await galaxyLayout();
    await enterGame(page, { freshIdentity: true });
    const viewport = page.viewportSize()!;
    const centre = await canvasCentre(page);

    // Both orders of every pair are offered, since which of the two makes a pressable dial
    // depends on where the drop point lands.
    const plan = planDrag(
      suns.flatMap((source) => suns.filter((t) => t.id !== source.id).map((target) => ({ source, target }))),
      centre,
      viewport,
    );
    expect(plan, "no two suns in this galaxy share a screen above the grid-view zoom").not.toBeNull();
    const { source, target, zoom } = plan as { source: (typeof suns)[0]; target: (typeof suns)[0]; zoom: number };

    // A garrison the source cannot take on purpose: an affordable capture puts a fifth,
    // emphasised detent on the ring, and what this test commits is the plain full send.
    const outOfReach = GARRISON * 10;
    expect(await execSql(`UPDATE sun2 SET probe_count = ${outOfReach} WHERE sun_id = ${target.id}`)).toBe(true);

    await ownSunAt(page, source.id, zoom, centre);
    await waitForCachedSun(page, target.id, (s) => s.probes === outOfReach);
    const before = await sunSwarmsAt(target.id);
    await dragTo(page, centre, screenOf(target, source, centre, zoom));
    await commitFullSend(page);

    const launch = await launchedSunSwarm(target.id, before);
    // A relay stays in tier and both suns are in one galaxy, so the payload arrives whole:
    // what the dial committed is what flies, and it comes out of the source's garrison.
    expect(launch.probes, "the launch carried nothing").toBeGreaterThan(0);
    expect(launch.probes, "the launch carried more than the sun held").toBeLessThanOrEqual(GARRISON);
    expect(launch.atBlackHole, "a sun-to-sun relay was recorded as a black-hole launch").toBe(false);
    const left = await querySql(`SELECT probe_count FROM sun2 WHERE sun_id = ${source.id}`);
    expect(Number(col(left[0], 0)), "the source sun was not debited").toBe(GARRISON - launch.probes);
  });

  /**
   * SPACE held through a sun-to-sun drag sets a relay instead of launching. It is set at the
   * pairing's floor, one super-probe inside a galaxy, and the drag readout once quoted 1,000
   * while the release set 1. This reads the readout off the canvas while the drag is held over
   * the target, then checks the stored relay agrees with it.
   */
  test("SPACE-drag from one sun to another sets a relay at a threshold of 1", async ({ page }) => {
    const { suns } = await galaxyLayout();
    await enterGame(page, { freshIdentity: true });
    const viewport = page.viewportSize()!;
    const centre = await canvasCentre(page);

    const plan = planDrag(
      suns.flatMap((source) => suns.filter((t) => t.id !== source.id).map((target) => ({ source, target }))),
      centre,
      viewport,
    );
    expect(plan, "no two suns in this galaxy share a screen above the grid-view zoom").not.toBeNull();
    const { source, target, zoom } = plan as { source: (typeof suns)[0]; target: (typeof suns)[0]; zoom: number };

    await ownSunAt(page, source.id, zoom, centre);
    await waitForCachedSun(page, target.id);
    const relay = () =>
      querySqlAsOwner(
        `SELECT target_sun_id, target_black_hole, threshold FROM sun_attack_automation WHERE source_sun_id = ${source.id}`,
      );
    expect(await relay(), "the granted sun already had a relay").toEqual([]);

    // The drag readout is canvas text, so record what the canvas writes while the drag is
    // held over the target. Patched on the prototype, which the live context already uses.
    await page.evaluate(() => {
      const w = window as unknown as { __canvasTexts: string[] };
      w.__canvasTexts = [];
      const fillText = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
        w.__canvasTexts.push(String(text));
        return fillText.call(this, text, ...rest);
      };
    });
    // The canvas reads held keys from keydown on the window, so the key goes down before the
    // press and comes up after the release, the way a player holds it.
    await page.keyboard.down("Space");
    const to = screenOf(target, source, centre, zoom);
    await page.mouse.move(centre.x, centre.y);
    await page.mouse.down();
    // Several steps: a drop under CLICK_THRESHOLD counts as a click on the source instead.
    await page.mouse.move(to.x, to.y, { steps: 10 });
    // Two frames over the target and no more: the target can sit near the screen edge, where
    // a held drag pans the camera and would carry the drop off it.
    const firesAt = await page.evaluate(async () => {
      const w = window as unknown as { __canvasTexts: string[] };
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      w.__canvasTexts.length = 0;
      await frame();
      await frame();
      return w.__canvasTexts.filter((s) => /fires at/i.test(s));
    });
    await page.mouse.up();
    await page.keyboard.up("Space");
    // The readout used to quote 1,000 here while the release set 1.
    expect(firesAt.length, "the SPACE-drag readout showed no threshold over the target sun").toBeGreaterThan(0);
    expect(firesAt.every((s) => /fires at 1 super-probe/i.test(s)), `the readout said "${firesAt[0]}"`).toBe(true);

    const rows = await waitFor(relay, (r) => r.length > 0);
    expect(rows.length, "the SPACE-drag set no relay").toBe(1);
    expect(String(col(rows[0], 0)), "the relay points at the wrong sun").toBe(target.id);
    expect(col(rows[0], 1), "a sun-to-sun relay was stored as a black-hole relay").toBe(false);
    expect(Number(col(rows[0], 2)), "the SPACE-drag relay was not set at the floor").toBe(1);
  });

  test("sends super-probes from a sun at the galaxy's black hole", async ({ page }) => {
    const { galaxyId, bh, suns } = await galaxyLayout();
    await enterGame(page, { freshIdentity: true });
    const viewport = page.viewportSize()!;
    const centre = await canvasCentre(page);

    // The black hole sits at the galaxy centre, so this needs a sun near the core. Whether
    // the generated world put one there is luck, so an unlucky seed skips rather than fails:
    // there is nothing wrong with the code in that case and nothing to assert either.
    const plan = planDrag(suns.map((source) => ({ source, target: bh })), centre, viewport);
    test.skip(plan === null, "this world generated no sun close enough to its black hole");
    const { source, zoom } = plan as { source: (typeof suns)[0]; zoom: number };

    await ownSunAt(page, source.id, zoom, centre);
    // `target_sun_id` carries the target GALAXY id for a black-hole launch, which is what
    // tells the two kinds of sun swarm apart on the wire.
    const before = await sunSwarmsAt(galaxyId);
    await dragTo(page, centre, screenOf(bh, source, centre, zoom));
    await commitFullSend(page);

    const launch = await launchedSunSwarm(galaxyId, before);
    expect(launch.atBlackHole, "the launch was not recorded as a black-hole launch").toBe(true);
    expect(launch.probes, "the launch carried nothing").toBeGreaterThan(0);
  });

  /**
   * The threshold a sun relay was set at is the garrison it waits for. Driven through the
   * reducer rather than the dial: what is under test is the standing order, and the dial
   * only picks the number that goes into it.
   *
   * Both suns come from `galaxyLayout`, so they share a galaxy and the relay pays no border
   * toll. That keeps the floor at one super-probe, which is what makes the low threshold
   * below a threshold and not a floor the server would have raised anyway.
   */
  test("a sun relay holds its garrison until the threshold it was set at", async ({ page }) => {
    const { suns } = await galaxyLayout();
    await enterGame(page, { freshIdentity: true });
    const [source, target] = suns;
    const relayAt = (threshold: number) =>
      callAsPlayer(page, "set_sun_attack_automation", [
        Number(source.id),
        Number(target.id),
        threshold,
      ]);

    expect(await callService("grant_sun", [Number(source.id), await identityOf(page), GARRISON])).toBe("");
    const before = await sunSwarmsAt(target.id);

    // Below the floor: refused outright, the way every other relay's threshold is.
    expect(await relayAt(0), "a threshold under the floor was accepted").not.toBe("");

    // Set above what the sun holds, the relay waits. `set_sun_attack_automation` runs the
    // firing check itself, so if the threshold were ignored the swarm would already be away
    // by the time this returns.
    expect(await relayAt(GARRISON * 10)).toBe("");
    await page.waitForTimeout(1500);
    expect(
      [...(await sunSwarmsAt(target.id))].filter((id) => !before.has(id)),
      "the relay fired below its own threshold",
    ).toEqual([]);
    expect(
      Number(col((await querySql(`SELECT probe_count FROM sun2 WHERE sun_id = ${source.id}`))[0], 0)),
      "the source was debited while its relay was still waiting",
    ).toBe(GARRISON);

    // Set under it, and the garrison it was already holding goes at once.
    expect(await relayAt(GARRISON / 2)).toBe("");
    const launch = await launchedSunSwarm(target.id, before);
    expect(launch.probes, "the relay fired at its threshold but carried nothing").toBe(GARRISON);
    expect(launch.atBlackHole).toBe(false);
  });

  /**
   * The selection toolbar's NoAuto, on a selection of suns. It acted on planets only, so a
   * group of suns had no way to drop its relays short of opening each sun's dial in turn.
   */
  test("NoAuto clears the relays of a selected sun", async ({ page }) => {
    const { suns } = await galaxyLayout();
    await enterGame(page, { freshIdentity: true });
    const centre = await canvasCentre(page);
    const [source, target] = suns;

    // Zoom 1, so the granted sun sits under the canvas centre and can be clicked. Only the
    // source has to be on screen: the relay is set through the reducer.
    await ownSunAt(page, source.id, 1, centre);
    const relays = () =>
      querySqlAsOwner(`SELECT source_sun_id FROM sun_attack_automation WHERE source_sun_id = ${source.id}`);
    // Far above the garrison, so the relay stays put instead of firing and emptying the sun
    // while the test is still driving the toolbar.
    expect(
      await callAsPlayer(page, "set_sun_attack_automation", [
        Number(source.id),
        Number(target.id),
        GARRISON * 10,
      ]),
    ).toBe("");
    expect((await relays()).length, "the relay was never set").toBe(1);

    await selectSunAt(page, centre);
    const noAuto = page.locator('button:has-text("NoAuto")');
    await expect(noAuto, "a sun selection offered no NoAuto button").toBeEnabled();
    await noAuto.click();
    // It clears every relay in the selection at once, so it asks first.
    expect((await relays()).length, "NoAuto cleared before confirming").toBeGreaterThan(0);
    await page.getByTestId("confirm-dialog").getByRole("button", { name: "NoAuto" }).click();

    await expect
      .poll(async () => (await relays()).length, { message: "NoAuto left the relay standing" })
      .toBe(0);
  });

  /**
   * Aiming a sun by clicking rather than dragging: Select in the sun's own menu, then click
   * the target.
   *
   * Both targets below were once unreachable this way. A neutral sun was never recorded as a
   * click target at all, so pressing one fell through to a pan and released into nothing; an
   * owned sun always reopened its own radial menu, so it could not become the selection's
   * target either. Only a sun someone else held responded to a click, which left the drag as
   * the only way to aim a sun at most of the map.
   */
  for (const target of ["a neutral sun", "an owned sun"] as const) {
    test(`a sun selection sends at ${target} on click`, async ({ page }) => {
      const neutralTarget = target === "a neutral sun";
      const { suns } = await galaxyLayout();
      await enterGame(page, { freshIdentity: true });
      const viewport = page.viewportSize()!;
      const centre = await canvasCentre(page);

      // The same geometry search the drag tests use: the dial opens on the target either
      // way, so a pair that makes a pressable dial for a drop makes one for a click.
      const plan = planDrag(
        suns.flatMap((source) =>
          suns
            .filter((t) => t.id !== source.id && (!neutralTarget || t.neutral))
            .map((t) => ({ source, target: t })),
        ),
        centre,
        viewport,
      );
      expect(plan, "no two suns in this galaxy share a screen above the grid-view zoom").not.toBeNull();
      const { source, target: dest, zoom } = plan as {
        source: (typeof suns)[0];
        target: (typeof suns)[0];
        zoom: number;
      };

      await ownSunAt(page, source.id, zoom, centre);
      if (neutralTarget) {
        // Out of reach on purpose, so the ring carries no capture mark and the last detent
        // is the plain full send `commitFullSend` presses.
        const outOfReach = GARRISON * 10;
        expect(await execSql(`UPDATE sun2 SET probe_count = ${outOfReach} WHERE sun_id = ${dest.id}`)).toBe(true);
        await waitForCachedSun(page, dest.id, (s) => !s.owned && s.probes === outOfReach);
      } else {
        // Granted after `ownSunAt` has already centred the camera, which picks whichever
        // owned sun it finds first: with both granted up front, that need not be the source.
        expect(await callService("grant_sun", [Number(dest.id), await identityOf(page), GARRISON])).toBe("");
        await waitForCachedSun(page, dest.id, (s) => s.owned && s.probes === GARRISON);
      }

      const before = await sunSwarmsAt(dest.id);
      await selectSunAt(page, centre);
      const at = screenOf(dest, source, centre, zoom);
      await page.mouse.click(at.x, at.y);
      await commitFullSend(page);

      const launch = await launchedSunSwarm(dest.id, before);
      expect(launch.probes, "the click-driven send carried nothing").toBeGreaterThan(0);
      expect(launch.probes, "the send carried more than the sun held").toBeLessThanOrEqual(GARRISON);
      expect(launch.atBlackHole, "a sun-to-sun relay was recorded as a black-hole launch").toBe(false);
    });
  }
});
