import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, focusPlayer, querySql, getServiceToken, resetModuleState } from "./helpers/test-utils";

/**
 * A large multi-selection has to survive the camera leaving it.
 *
 * A player selected 967 planets, clicked a target to send from all of them, and the send went
 * out from 121. Two things caused it and both are covered here. The selection was kept in the
 * browser by a subscription built as one `planet_id = X OR ...` term per selected id plus a
 * bounding box per selected position, which at that size is a query the server does not
 * answer; and the render loop deleted any selected planet that was missing from the local
 * cache on the very first frame it was missing, so one pan past the pin's failure emptied the
 * selection down to whatever the viewport still held.
 *
 * Both directions of eviction are exercised, because they clear different subscriptions:
 * zooming below GALAXY_VIEW_ZOOM drops every planet tile, and zooming back in to a single
 * planet drops all but the handful of tiles around it. Neither may cost the selection a
 * single planet.
 *
 * `z-` prefixed and resetting: it hands a thousand of the world's planets to one player, and
 * the specs that assume a fresh player owns exactly one planet have to run first.
 */

/** Planets handed to the test player. Comfortably past BULK_MAX_BODIES (200), so a send from
 *  the whole selection is several bulk calls, and past the size the old pin choked on. */
const GRANTED = 1000;

/** Probes each granted planet holds. Enough that every source clears the send floor. */
const GARRISON = 200;

/**
 * Selected planets the test needs before it is testing anything.
 *
 * Not an arbitrary floor: one marquee catches only what fits on screen, around 350 here, and a
 * pin of that size is a query the server still answers, so the selection survives a pan even
 * with the bug present. Somewhere under 800 the bonus-area half of the pin crosses
 * SpacetimeDB's maximum query length ("SQL query exceeds maximum allowed length"), the whole
 * pin is refused, and the next eviction takes the selection with it. The reported case was
 * 967. So the selection is accumulated across pans until it is over this, which is what a
 * player drawing several boxes does anyway.
 */
const MIN_SELECTED = 800;

/** Owned planets the browser must hold before the marquee is worth drawing. */
const MIN_CACHED = 350;

/**
 * Pans to try while accumulating, as (key, hold ms). WASD moves the camera 5 screen pixels a
 * frame, so at MARQUEE_ZOOM a second of holding covers most of a screen. Walked in order until
 * the selection is big enough, so the list is deliberately longer than any one run needs: how
 * far each pan travels depends on the frame rate, and how much it adds depends on where the
 * galaxy scattered the granted cluster.
 */
const PAN_STEPS: Array<[string, number]> = [
  ["d", 900], ["s", 900], ["a", 1800], ["w", 1800],
  ["d", 1800], ["s", 1800], ["a", 900], ["w", 900],
  ["d", 900], ["s", 900], ["a", 1800], ["w", 1800],
  // A fourth ring, longer than any before it, added when MARQUEE_ZOOM moved from 0.032 to
  // 0.064 for the GALAXY_VIEW_ZOOM change (0.03 -> 0.06): the same marquee now sweeps a
  // quarter of the world area per step, so three rings stopped reaching MIN_SELECTED
  // (landed at 684). Longer holds reach further into fresh territory per step, rather than
  // more repetitions of the same distance re-covering ground the marquee already has.
  ["d", 2600], ["s", 2600], ["a", 2600], ["w", 2600],
];

/** A zoom just inside the planet-scale band (GALAXY_VIEW_ZOOM is 0.06), where planets still
 *  stream and a few hundred of them fit on screen at once. Same ~7% margin above the
 *  threshold GALAXY_VIEW_ZOOM held when this was tuned at 0.03; a more zoomed-in view here
 *  covers less area per pan step, so if the accumulation loop below stops reaching
 *  MIN_SELECTED within PAN_STEPS's fixed budget, lengthen that list before lowering
 *  MIN_SELECTED — the threshold itself is the regression this file guards. */
const MARQUEE_ZOOM = 0.064;

/** Below GALAXY_VIEW_ZOOM: the galaxy-cluster view, where db.ts holds no planet tiles at all. */
const CLUSTER_ZOOM = 0.02;

/** One wheel notch. Mirrors the 0.9 / 1.1 factors in GameCanvas's wheel handler. */
const WHEEL_OUT = 0.9;

/**
 * How long the client tolerates a selected body being absent from the cache before dropping
 * it. Mirrors SELECTION_PRUNE_GRACE_MS in src/constants.ts; the waits below have to outlast
 * it, or a selection that is about to be pruned reads as one that survived.
 */
const PRUNE_GRACE_MS = 3000;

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

/** Planets the browser itself holds for this player, which is what the marquee can select. */
function cachedOwnPlanets(page: Page): Promise<number> {
  return page.evaluate(() => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- generated row types */
    const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
    if (!conn) return 0;
    const me = (window as unknown as { __testIdentity?: string }).__testIdentity;
    return [...conn.db.planet.iter()].filter((p: any) => p.ownerId && p.ownerId.toHexString() === me).length;
    /* eslint-enable @typescript-eslint/no-explicit-any */
  });
}

/** The number the selection header is showing, or 0 when there is no header. */
async function selectedPlanets(page: Page): Promise<number> {
  const chip = page.getByText(/^\d+ planets? selected$/);
  if (!(await chip.count())) return 0;
  return Number((await chip.first().innerText()).split(" ")[0]);
}

async function canvasBox(page: Page) {
  return (await page.locator("canvas").boundingBox())!;
}

/**
 * Wheel from zoom 1 out to the last notch at or above `target`, pointer parked so the world
 * under it stays put. Stopping short rather than on the first notch past it matters for
 * MARQUEE_ZOOM: one notch past 0.064 is 0.058, under GALAXY_VIEW_ZOOM, where no planet tile
 * is streamed at all. The overshoot used to pass only because rendering was slow enough that
 * the cache check and the first box ran before the render loop dropped the tiles.
 */
async function zoomOut(page: Page, at: { x: number; y: number }, target: number) {
  await page.mouse.move(at.x, at.y);
  for (let z = 1; z * WHEEL_OUT >= target; z *= WHEEL_OUT) await page.mouse.wheel(0, 120);
}

/**
 * Ctrl + drag a rectangle over the whole canvas, which selects every owned planet whose
 * centre falls inside it.
 *
 * Ctrl rather than the box-select button: the button's marquee only starts on empty space, and
 * with a granted cluster on screen there is no guarantee the corner the drag starts in is
 * empty. Ctrl + drag starts a marquee whatever is underneath.
 */
async function marqueeAll(page: Page) {
  const box = await canvasBox(page);
  await page.keyboard.down("Control");
  await page.mouse.move(box.x + 6, box.y + 6);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 6, box.y + box.height - 6, { steps: 12 });
  await page.mouse.up();
  await page.keyboard.up("Control");
}

/**
 * PAN_STEPS was tuned when keyboard pan moved a fixed step per rendered frame and headless
 * Chromium rendered at 120 fps. Pan now moves by time at the 60 fps rate, half as far per
 * millisecond held, so each hold is doubled to cover the same ground.
 */
const PAN_HOLD_SCALE = 2;

/** Hold a WASD key to pan, then let the tiles for the new region arrive. */
async function pan(page: Page, key: string, holdMs: number) {
  await page.keyboard.down(key);
  await page.waitForTimeout(holdMs * PAN_HOLD_SCALE);
  await page.keyboard.up(key);
  await page.waitForTimeout(1200);
}

/**
 * Marquee, pan, marquee again until more than MIN_SELECTED planets are selected. A Ctrl-drag
 * adds to the selection rather than replacing it, so this accumulates the way a player covering
 * an empire in several boxes does. Returns the count the header ends on.
 */
async function accumulateSelection(page: Page): Promise<number> {
  await marqueeAll(page);
  let selected = await selectedPlanets(page);
  // The first box is drawn at MARQUEE_ZOOM, where planet tiles still stream, and selecting
  // anything arms the owner-scoped pin: from here on every owned planet stays cached at any
  // zoom. One notch further out then widens each later box by a ninth, which the pan rings
  // below were sized for. They used to get this notch by accident, from a zoomOut that
  // overshot MARQUEE_ZOOM and only passed while the first box beat the tile unsubscribe.
  const box = await canvasBox(page);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(300);
  for (const [key, holdMs] of PAN_STEPS) {
    if (selected >= MIN_SELECTED) break;
    await pan(page, key, holdMs);
    await marqueeAll(page);
    selected = await selectedPlanets(page);
  }
  return selected;
}

test.describe.serial("a large selection survives the camera leaving it", () => {
  let page: Page;
  let errors: string[] = [];
  let refusedSubscriptions: string[] = [];
  let hex: string;

  test.beforeAll(async ({ browser }) => {
    // The grant rewrites a thousand planets' ownership, which no other spec expects to find.
    await resetModuleState();
    page = await (await browser.newContext()).newPage();
    // A throw inside a canvas event handler is invisible to Playwright otherwise, and the
    // prune and the pin both run from handlers.
    page.on("pageerror", (e) => errors.push(e.message));
    // The failure this spec exists for announced itself here and nowhere else: the pin's
    // queries grew with the selection until the server answered "SQL query exceeds maximum
    // allowed length", and db.ts logs that and carries on with no pin at all. Asserting on it
    // names the cause, where the selection count only shows the symptom.
    page.on("console", (m) => {
      if (/subscription error/i.test(m.text())) refusedSubscriptions.push(m.text().slice(0, 160));
    });
    await enterGame(page, { freshIdentity: true });

    hex = await page.evaluate(() => (window as unknown as { __testIdentity?: string }).__testIdentity ?? "");
    expect(hex, "the page never resolved an identity").toBeTruthy();

    expect(await callService("grant_planets", [hex, GRANTED, GARRISON])).toBe("");
    await expect
      .poll(
        async () =>
          (await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${hex}'`)).length,
        { timeout: 20000, intervals: [300] },
      )
      .toBeGreaterThanOrEqual(GRANTED);
  });

  test.afterAll(async () => {
    await page?.close();
  });

  test.beforeEach(() => {
    errors = [];
    refusedSubscriptions = [];
  });

  test("the selection outlives a zoom past the planet-streaming band", async () => {
    // PAN_STEPS at PAN_HOLD_SCALE can take most of a minute on its own.
    test.setTimeout(150000);
    await focusPlayer(page);
    const centre = await canvasBox(page).then((b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 }));
    await zoomOut(page, centre, MARQUEE_ZOOM);

    // The marquee reads the browser's cache, not the server's table, so the tiles for the
    // granted cluster have to have arrived before the drag or the selection is short for a
    // reason that has nothing to do with the pin.
    await expect.poll(() => cachedOwnPlanets(page), { timeout: 25000, intervals: [400] })
      .toBeGreaterThanOrEqual(MIN_CACHED);

    const selected = await accumulateSelection(page);
    expect(selected, "never accumulated a selection large enough to break the old pin")
      .toBeGreaterThanOrEqual(MIN_SELECTED);

    // Out to the cluster view, where no planet tile is held at all: every selected planet
    // leaves the cache, and only the pin can bring it back.
    await zoomOut(page, centre, CLUSTER_ZOOM);
    await page.waitForTimeout(PRUNE_GRACE_MS + 2000);
    expect(await selectedPlanets(page), "planets were dropped while the camera was away")
      .toBe(selected);

    // The pin has to be a shape the server accepts at this size, not merely one that happens
    // to leave the selection intact.
    expect(refusedSubscriptions, "the server refused a subscription").toEqual([]);
    expect(
      await page.evaluate(() => (window as unknown as { __pinnedSignature?: string }).__pinnedSignature ?? ""),
      "the pin holds nothing while a selection is live",
    ).not.toBe("");
    expect(errors).toEqual([]);
  });

  test("a send from the whole selection launches one swarm per selected planet", async () => {
    // Still holding the selection from the previous test. `focusPlayer` puts the camera back
    // on one owned planet at zoom 1, whose viewport is a few grid units across, so all but a
    // handful of the selected planets are evicted again, this time by the tiling rather than
    // by leaving the band.
    const before = await selectedPlanets(page);
    expect(before, "the selection was gone before this test started").toBeGreaterThanOrEqual(MIN_SELECTED);

    await focusPlayer(page);
    await page.waitForTimeout(PRUNE_GRACE_MS + 2000);
    expect(await selectedPlanets(page), "zooming back in cost the selection planets").toBe(before);

    const swarmsBefore = (
      await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${hex}'`)
    ).length;

    // The planet under the centre is one of ours, so this is a reinforce; a body is never a
    // source against itself, so the send is one swarm short of the selection at most.
    const centre = await canvasBox(page).then((b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 }));
    await page.mouse.click(centre.x, centre.y);

    const ticks = page.locator("[data-testid='dial-snap']");
    await expect(ticks.first(), "the dial never opened").toBeVisible({ timeout: 10000 });
    // Pressed at the tick's own coordinates, the way z-sun-relay and attack-dial commit: the
    // ticks are drawn in an SVG that takes no pointer events, and the overlay above the ring
    // turns a press into the value at that angle. Retried whole, box included, because the
    // dial settles a frame after it mounts.
    await expect(async () => {
      const tick = (await ticks.last().boundingBox())!;
      await page.mouse.move(tick.x + tick.width / 2, tick.y + tick.height / 2);
      await page.mouse.down();
      await page.mouse.up();
      await expect(ticks.first(), "the dial stayed open after committing").toBeHidden({ timeout: 2000 });
    }).toPass({ timeout: 20000 });

    // One swarm row per source that launched. Polled rather than read once: the send is
    // several bulk calls, and they land one after another.
    await expect
      .poll(
        async () =>
          (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${hex}'`)).length - swarmsBefore,
        { timeout: 40000, intervals: [500] },
      )
      .toBeGreaterThanOrEqual(before - 1);

    expect(errors).toEqual([]);
  });
});
