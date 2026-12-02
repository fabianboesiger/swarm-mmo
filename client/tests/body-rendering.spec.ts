import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, execSql, querySql, getIdentityFromPage, callAsPlayer } from "./helpers/test-utils";
import { UNOWNED_KEY } from "./helpers/db";
import { MAX_LEVEL, PLANET_RADIUS, SUN_BODY_RADIUS_PX } from "../src/constants";
import { PLANET_GAUGE, litOnlyRadius } from "../src/planetGauge";

// Suns and black holes are drawn so they cannot be mistaken for a planet: a sun is a
// disc filled in its owner's colour, a black hole is a black disc with arcs of
// infalling matter around it. A planet writes two numbers on itself, its garrison and
// its level under it, and marks the same level again on ten tick slots around its rim.
// All of it is canvas-only, so the checks read pixels back out of the canvas rather than
// looking for DOM.

const GRID_UNIT = 120;
const BH_ARC_R = 1.25; // innermost arc, BH_ARCS[0].radius

type Pt = { x: number; y: number };
type Box = { x: number; y: number; width: number; height: number };

const cell = (row: unknown, index: number, key: string): number =>
  Number(Array.isArray(row) ? row[index] : (row as Record<string, unknown>)[key]);

/** Canvas pixels at the given viewport points, as [r, g, b]. */
async function samplePixels(page: Page, points: Pt[]): Promise<number[][]> {
  return page.evaluate((pts) => {
    const canvas = document.querySelector("canvas") as HTMLCanvasElement;
    const ctx = canvas.getContext("2d")!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return pts.map((p) => {
      const x = Math.round((p.x - rect.left) * scaleX);
      const y = Math.round((p.y - rect.top) * scaleY);
      const d = ctx.getImageData(x, y, 1, 1).data;
      return [d[0], d[1], d[2]];
    });
  }, points);
}

/**
 * Rows of the canvas that carry label ink, as offsets in viewport px from `centre.y`.
 * Only a column `halfWidth` px either side of `centre.x` is read, and only rows within
 * `halfHeight`. Ink is anything brighter than the grid background (#08080f) and a
 * planet's fill (#0a1a2a), which the owner-coloured labels always are.
 */
async function inkRows(page: Page, centre: Pt, halfWidth: number, halfHeight: number): Promise<number[]> {
  return page.evaluate(
    ({ centre, halfWidth, halfHeight }) => {
      const canvas = document.querySelector("canvas") as HTMLCanvasElement;
      const ctx = canvas.getContext("2d")!;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const x0 = Math.round((centre.x - halfWidth - rect.left) * scaleX);
      const y0 = Math.round((centre.y - halfHeight - rect.top) * scaleY);
      const w = Math.max(1, Math.round(halfWidth * 2 * scaleX));
      const h = Math.max(1, Math.round(halfHeight * 2 * scaleY));
      const d = ctx.getImageData(x0, y0, w, h).data;
      const out: number[] = [];
      for (let row = 0; row < h; row++) {
        for (let col = 0; col < w; col++) {
          const i = (row * w + col) * 4;
          if (Math.max(d[i], d[i + 1], d[i + 2]) > 90) {
            out.push(row / scaleY - halfHeight);
            break;
          }
        }
      }
      return out;
    },
    { centre, halfWidth, halfHeight },
  );
}

/**
 * Zoom by whole wheel notches (0.9 out, 1.1 in) with the cursor parked on `at`. The
 * handler re-anchors the world point under the cursor, so zooming at the point the
 * body sits on leaves it exactly where it is.
 */
async function zoomBy(page: Page, at: Pt, notches: number, out: boolean) {
  await page.mouse.move(at.x, at.y);
  for (let i = 0; i < notches; i++) {
    await page.mouse.wheel(0, out ? 300 : -300);
    await page.waitForTimeout(20);
  }
}

/** Where the camera is centred (world px) and its zoom, from the canvas's `__camera` hook. */
async function cameraOf(page: Page): Promise<{ x: number; y: number; zoom: number }> {
  return page.evaluate(
    () => (window as unknown as { __camera: { x: number; y: number; zoom: number } }).__camera,
  );
}

/**
 * Drag empty space until the camera is centred on `target` (world px). One drag cannot
 * cross more than the window, so this repeats: press, drag, release, and go back to the
 * start without a button held, which moves nothing.
 *
 * Each drag is sized from where the camera actually is rather than from where the previous
 * drags should have left it. Adding up the planned deltas let a few lost pixels per drag
 * pile up over a long pan, and a sun that ended up off the sampled points failed the test
 * with nothing wrong in the rendering.
 */
async function panCameraTo(page: Page, box: Box, start: Pt, target: Pt) {
  const step = Math.round(Math.min(box.width, box.height) * 0.3);
  for (let guard = 0; guard < 80; guard++) {
    const cam = await cameraOf(page);
    const remX = (cam.x - target.x) * cam.zoom;
    const remY = (cam.y - target.y) * cam.zoom;
    if (Math.abs(remX) < 1 && Math.abs(remY) < 1) break;
    const dx = Math.round(Math.max(-step, Math.min(step, remX)));
    const dy = Math.round(Math.max(-step, Math.min(step, remY)));
    if (dx === 0 && dy === 0) break;
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + dx, start.y + dy, { steps: 3 });
    await page.mouse.up();
  }
  await page.waitForTimeout(600); // let the chunk subscription catch up
}

/**
 * A point to start the pan drag from. Pressing on a body you own starts a launch
 * instead of a pan, so this keeps clear of your own planets and suns.
 */
function safeStart(box: Box, camX: number, camY: number, zoom: number, mine: Pt[]): Pt {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const offsets = [
    { x: box.width * 0.3, y: 0 },
    { x: -box.width * 0.3, y: 0 },
    { x: 0, y: box.height * 0.3 },
    { x: 0, y: -box.height * 0.3 },
  ];
  for (const o of offsets) {
    const wx = camX + o.x / zoom;
    const wy = camY + o.y / zoom;
    if (mine.every((m) => Math.hypot(m.x - wx, m.y - wy) > 100 / zoom)) {
      return { x: Math.round(cx + o.x), y: Math.round(cy + o.y) };
    }
  }
  return { x: Math.round(cx + offsets[0].x), y: Math.round(cy + offsets[0].y) };
}

/** Home position (world px) of the player this page is signed in as. */
async function homeOf(page: Page): Promise<Pt | null> {
  const hex = await getIdentityFromPage(page);
  if (!hex) return null;
  const rows = await querySql(`SELECT home_x, home_y FROM player WHERE identity = x'${hex}'`);
  if (rows.length === 0) return null;
  return { x: cell(rows[0], 0, "home_x") * GRID_UNIT, y: cell(rows[0], 1, "home_y") * GRID_UNIT };
}

/** Bodies owned by this player, in world px, so the pan does not grab one. */
async function myBodies(page: Page): Promise<Pt[]> {
  const hex = await getIdentityFromPage(page);
  if (!hex) return [];
  const rows = await querySql(
    `SELECT position_x, position_y FROM planet WHERE owner_id = x'${hex}'`,
  );
  return rows.map((r) => ({
    x: cell(r, 0, "position_x") * GRID_UNIT,
    y: cell(r, 1, "position_y") * GRID_UNIT,
  }));
}

/**
 * `window.__linkDraws`: the per-frame count of attack-automation/relay dashes and swarm
 * lines GameCanvas actually stroked, in the style of `__impactCount`. A canvas draw is
 * otherwise unobservable from a Playwright test.
 */
async function linkDraws(page: Page): Promise<{ dashes: number; swarms: number }> {
  return page.evaluate(
    () => (window as unknown as { __linkDraws?: { dashes: number; swarms: number } }).__linkDraws
      ?? { dashes: 0, swarms: 0 },
  );
}

/** The player's home planet: id, grid-unit position, world px, and galaxy id. */
async function homePlanet(page: Page): Promise<{ id: number; gx: number; gy: number; x: number; y: number; galaxyId: string; probes: number }> {
  const hex = await getIdentityFromPage(page);
  expect(hex).not.toBeNull();
  // `owner_key` (an `Identity::ZERO`-for-None mirror), not `owner_id`: SpacetimeDB SQL
  // cannot compare an `Option<Identity>` column at all (see `Planet.owner_key`'s comment
  // in lib.rs), so `owner_id = x'...'` is rejected outright — silently, since `querySql`
  // returns `[]` on a non-ok response.
  const rows = await querySql(
    `SELECT planet_id, position_x, position_y, galaxy_id, probe_count FROM planet WHERE owner_key = x'${hex}'`,
  );
  expect(rows.length, "the player owns no planet").toBeGreaterThan(0);
  const gx = cell(rows[0], 1, "position_x");
  const gy = cell(rows[0], 2, "position_y");
  return {
    id: cell(rows[0], 0, "planet_id"),
    gx, gy,
    x: gx * GRID_UNIT, y: gy * GRID_UNIT,
    galaxyId: String(cell(rows[0], 3, "galaxy_id")),
    probes: cell(rows[0], 4, "probe_count"),
  };
}

/**
 * A neutral planet between `minGU` and `maxGU` grid units from `home`, in the same
 * galaxy. The band matters for both tests that use this: close enough to keep the flight
 * or the automation setup fast, far enough that zooming in on the target reliably pushes
 * the source off screen (see the tests below, which zoom in centred on the target).
 */
async function neutralInBand(
  page: Page,
  home: { gx: number; gy: number; galaxyId: string },
  minGU: number,
  maxGU: number,
): Promise<{ id: number; gx: number; gy: number; x: number; y: number } | null> {
  const rows = await querySql(
    `SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${UNOWNED_KEY}'` +
      ` AND galaxy_id = ${home.galaxyId}` +
      ` AND position_x > ${home.gx - maxGU} AND position_x < ${home.gx + maxGU}` +
      ` AND position_y > ${home.gy - maxGU} AND position_y < ${home.gy + maxGU}`,
  );
  let best: { id: number; gx: number; gy: number; x: number; y: number; d: number } | null = null;
  for (const row of rows) {
    const gx = cell(row, 1, "position_x");
    const gy = cell(row, 2, "position_y");
    const d = Math.hypot(gx - home.gx, gy - home.gy);
    if (d < minGU || d > maxGU) continue;
    if (!best || d < best.d) {
      best = { id: cell(row, 0, "planet_id"), gx, gy, x: gx * GRID_UNIT, y: gy * GRID_UNIT, d };
    }
  }
  return best;
}

test.describe("Body rendering", () => {
  test("a sun draws as a disc filled in its owner's colour", async ({ page }) => {
    test.setTimeout(90000);
    await enterGame(page);
    await page.waitForTimeout(3000);

    const home = await homeOf(page);
    expect(home).not.toBeNull();
    const suns = await querySql("SELECT position_x, position_y FROM sun2");
    test.skip(suns.length === 0, "no sun in this world");

    const targets = suns.map((r) => ({
      x: cell(r, 0, "position_x") * GRID_UNIT,
      y: cell(r, 1, "position_y") * GRID_UNIT,
    }));
    targets.sort(
      (a, b) => Math.hypot(a.x - home!.x, a.y - home!.y) - Math.hypot(b.x - home!.x, b.y - home!.y),
    );
    const sun = targets[0];

    const box = (await page.locator("canvas").boundingBox())!;
    const start = safeStart(box, home!.x, home!.y, 1, await myBodies(page));
    await panCameraTo(page, box, start, sun);
    await page.waitForTimeout(1200);

    // The sun is now at the centre of the canvas. Sample off the vertical axis so the
    // garrison count, which is knocked out of the body in the background colour, is
    // not what gets read.
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const points = [60, 120, 240, 300].map((deg) => {
      const a = (deg * Math.PI) / 180;
      return {
        x: cx + Math.cos(a) * SUN_BODY_RADIUS_PX * 0.6,
        y: cy + Math.sin(a) * SUN_BODY_RADIUS_PX * 0.6,
      };
    });
    const pixels = await samplePixels(page, points);

    // Every sample sits on the filled body. A planet's fill is #0a1a2a / #1a0a1a and the
    // background is #08080f, so nothing else on the map reaches this brightness.
    for (const [r, g, b] of pixels) {
      expect(Math.max(r, g, b)).toBeGreaterThan(120);
    }
  });

  test("a black hole draws a black core ringed by infalling arcs", async ({ page }) => {
    test.setTimeout(120000);
    await enterGame(page);
    await page.waitForTimeout(3000);

    const home = await homeOf(page);
    expect(home).not.toBeNull();
    const holes = await querySql("SELECT position_x, position_y FROM black_hole");
    test.skip(holes.length === 0, "no black hole in this world");

    const targets = holes.map((r) => ({
      x: cell(r, 0, "position_x") * GRID_UNIT,
      y: cell(r, 1, "position_y") * GRID_UNIT,
    }));
    targets.sort(
      (a, b) => Math.hypot(a.x - home!.x, a.y - home!.y) - Math.hypot(b.x - home!.x, b.y - home!.y),
    );
    const hole = targets[0];

    const box = (await page.locator("canvas").boundingBox())!;
    const centre = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };

    // A galaxy centre is tens of thousands of world pixels from a spawn, so zoom out
    // for the crossing (0.9^18, still above the threshold where bodies become squares)
    // and back in once it is centred. Both zooms are done on the canvas centre, which
    // is the point the body ends up at, so they do not move it.
    const outNotches = 18;
    const zoom = Math.pow(0.9, outNotches);
    await zoomBy(page, centre, outNotches, true);
    await page.waitForTimeout(500);

    const start = safeStart(box, home!.x, home!.y, zoom, await myBodies(page));
    await panCameraTo(page, box, start, hole);

    const inNotches = 18;
    await zoomBy(page, centre, inNotches, false);
    await page.waitForTimeout(1200);
    const finalZoom = zoom * Math.pow(1.1, inNotches);
    const r = SUN_BODY_RADIUS_PX * finalZoom;

    // The event horizon is black. Sampled below the garrison count, which is drawn at
    // the centre. Sampled until it holds rather than once: under load the zoom and pan can still be
    // settling after the fixed wait above, and a frame mid-move puts neither the core nor
    // the arcs where they are sampled.
    await expect(async () => {
      const core = await samplePixels(page, [{ x: centre.x, y: centre.y + r * 0.6 }]);
      expect(Math.max(...core[0])).toBeLessThan(25);

      // The innermost arc covers 2.1 rad of its circle and turns, so a full sweep of the
      // circle always crosses it wherever it happens to be.
      const ring: Pt[] = [];
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        for (const scale of [0.99, 1, 1.01]) {
          ring.push({
            x: centre.x + Math.cos(a) * r * BH_ARC_R * scale,
            y: centre.y + Math.sin(a) * r * BH_ARC_R * scale,
          });
        }
      }
      const lit = (await samplePixels(page, ring)).filter(([r0, g0, b0]) => Math.max(r0, g0, b0) > 60);
      expect(lit.length).toBeGreaterThanOrEqual(3);
    }).toPass({ timeout: 15000 });
  });

  test("a planet writes its level as a small number under the probe count", async ({ page }) => {
    test.setTimeout(90000);
    await enterGame(page);
    await page.waitForTimeout(3000);

    const hex = await getIdentityFromPage(page);
    expect(hex).not.toBeNull();
    const home = await homeOf(page);
    expect(home).not.toBeNull();
    const planets = await querySql(
      `SELECT level FROM planet WHERE position_x = ${home!.x / GRID_UNIT} AND position_y = ${home!.y / GRID_UNIT}`,
    );
    expect(planets.length).toBe(1);

    // The camera starts on the home planet, so it is already at the canvas centre. Zoom
    // in on it (1.1^12) so the two label lines are tens of pixels apart, then park the
    // cursor in a corner so nothing hover-driven paints over the body.
    const box = (await page.locator("canvas").boundingBox())!;
    const centre = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
    const notches = 12;
    const zoom = Math.pow(1.1, notches);
    await zoomBy(page, centre, notches, false);
    await page.mouse.move(Math.round(box.x + 10), Math.round(box.y + 10));
    await page.waitForTimeout(800);

    // The label geometry from GameCanvas, in screen px at this zoom. It no longer depends
    // on the level: every planet is drawn at PLANET_RADIUS.
    const probePx = Math.max(12, PLANET_RADIUS * 0.55) * zoom;
    const levelPx = Math.max(8, PLANET_RADIUS * 0.26) * zoom;
    const levelDy = probePx / 2 + levelPx / 3;

    // Rows are read out to just inside the level gauge, the way they used to stop short of
    // the ring: the ticks are ink of their own, and their inner ends are the first thing
    // inward of the rim that paints. A window inside them sees the two label lines only.
    const labelWindow = (litOnlyRadius(PLANET_GAUGE) - PLANET_GAUGE.lineWidth) * zoom;
    const rows = await inkRows(page, centre, levelPx, labelWindow);
    expect(rows.length).toBeGreaterThan(0);

    // The garrison stays centred on the body, and the level hangs under it.
    expect(rows.some((y) => Math.abs(y) <= 2)).toBe(true);
    expect(rows.some((y) => Math.abs(y - levelDy) <= 2)).toBe(true);

    // They are two lines, not one: somewhere between the two middles is a run of blank
    // rows, where one digit has ended and the next has not started. Read off the rows
    // rather than from an em fraction, which depends on the font's digit height.
    const between = rows.filter((y) => y > 0 && y < levelDy).sort((a, b) => a - b);
    const blank = between.reduce(
      (widest, y, i) => (i === 0 ? widest : Math.max(widest, y - between[i - 1])),
      levelDy - (between[between.length - 1] ?? 0),
    );
    expect(blank).toBeGreaterThan(1.5);
  });

  test("a planet marks its level on ten tick slots around its rim", async ({ page }) => {
    test.setTimeout(90000);
    await enterGame(page);
    await page.waitForTimeout(3000);

    // Set the level directly rather than paying for six upgrades: what is under test is the
    // drawing, and the renderer reads planet.level off the subscription either way. A small
    // garrison keeps the count to one digit, so no label ink can reach out to the rim.
    const home = await homeOf(page);
    expect(home).not.toBeNull();
    const rows = await querySql(
      `SELECT planet_id FROM planet WHERE position_x = ${home!.x / GRID_UNIT} AND position_y = ${home!.y / GRID_UNIT}`,
    );
    expect(rows.length).toBe(1);
    const planetId = String(cell(rows[0], 0, "planet_id"));
    const LEVEL = 7;
    expect(
      await execSql(`UPDATE planet SET level = ${LEVEL}, probe_count = 3 WHERE planet_id = ${planetId}`),
    ).toBe(true);

    // The camera starts on the home planet, so it is already centred. Zoom in so a 9 px
    // tick is tens of pixels long, and park the cursor in a corner so no hover ring paints.
    const box = (await page.locator("canvas").boundingBox())!;
    const centre = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
    const notches = 12;
    const zoom = Math.pow(1.1, notches);
    await zoomBy(page, centre, notches, false);
    await page.mouse.move(Math.round(box.x + 10), Math.round(box.y + 10));
    await page.waitForTimeout(800);

    // Two radii per slot, both derived from the gauge itself: one only a lit tick reaches,
    // one every tick reaches. Directions come from the precomputed rim ends, so the test
    // does no trigonometry of its own and cannot disagree with the renderer about which
    // slot is which.
    const rimR = Math.hypot(PLANET_GAUGE.lit[0].x1, PLANET_GAUGE.lit[0].y1);
    const litOnly = litOnlyRadius(PLANET_GAUGE);
    const anyTick = (rimR + Math.hypot(PLANET_GAUGE.unlit[0].x0, PLANET_GAUGE.unlit[0].y0)) / 2;
    const at = (i: number, radius: number) => ({
      x: centre.x + (PLANET_GAUGE.lit[i].x1 / rimR) * radius * zoom,
      y: centre.y + (PLANET_GAUGE.lit[i].y1 / rimR) * radius * zoom,
    });
    const slots = [...Array(MAX_LEVEL).keys()];

    const inner = await samplePixels(page, slots.map((i) => at(i, litOnly)));
    const atRim = await samplePixels(page, slots.map((i) => at(i, anyTick)));

    // Inside the unlit ticks' reach, ink means the slot is lit. A planet's own fill is
    // #0a1a2a, so an empty slot cannot pass 60, and a lit tick is the owner colour at full
    // alpha. Comparing the whole array proves three things at once: the count matches the
    // level, the fill starts at the top, and it runs clockwise.
    expect(inner.map(([r, g, b]) => Math.max(r, g, b) > 120)).toEqual(slots.map((i) => i < LEVEL));

    // All ten slots are drawn out at the rim, and the unlit ones are visibly dimmer there.
    for (const i of slots) {
      const brightest = Math.max(...atRim[i]);
      expect(brightest, `slot ${i} is not drawn`).toBeGreaterThan(50);
      if (i >= LEVEL) expect(brightest, `slot ${i} is not dim`).toBeLessThan(150);
    }
  });

  test("the Glow particle effect lights up the space around a skin's particles", async ({ page }) => {
    test.setTimeout(90000);
    await enterGame(page);
    await page.waitForTimeout(3000);

    // Firefly on a full garrison: its particle count is capped from 342 probes, so the
    // ring is as dense as it gets and the two readings below average over many dots.
    const hex = await getIdentityFromPage(page);
    expect(hex).not.toBeNull();
    const home = await homePlanet(page);
    expect(await execSql(`UPDATE planet SET probe_count = 400 WHERE planet_id = ${home.id}`)).toBe(true);

    const box = (await page.locator("canvas").boundingBox())!;
    const centre = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
    const notches = 6;
    const zoom = Math.pow(1.1, notches);
    await zoomBy(page, centre, notches, false);
    await page.mouse.move(Math.round(box.x + 10), Math.round(box.y + 10));

    /**
     * Lit pixels in the band just past the planet's rim, where only cosmetic particles
     * paint (it stops short of the neighbouring planets, 120 world px away), summed over
     * a few frames because the particles move. "Lit" is well above the background and
     * the grid lines, so it counts particles and any halo around them.
     */
    const litInBand = async (): Promise<number> => {
      let total = 0;
      for (let frame = 0; frame < 6; frame++) {
        total += await page.evaluate(({ centre, inner, outer }) => {
          const canvas = document.querySelector("canvas") as HTMLCanvasElement;
          const ctx = canvas.getContext("2d")!;
          const rect = canvas.getBoundingClientRect();
          const s = canvas.width / rect.width;
          const cx = (centre.x - rect.left) * s;
          const cy = (centre.y - rect.top) * s;
          const R = Math.ceil(outer * s);
          const d = ctx.getImageData(Math.round(cx - R), Math.round(cy - R), R * 2, R * 2).data;
          let lit = 0;
          for (let y = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++) {
            const dist = Math.hypot(x - R, y - R) / s;
            if (dist < inner || dist > outer) continue;
            const i = (y * R * 2 + x) * 4;
            if (Math.max(d[i], d[i + 1], d[i + 2]) > 45) lit++;
          }
          return lit;
        }, { centre, inner: (PLANET_RADIUS + 12) * zoom, outer: (PLANET_RADIUS + 38) * zoom });
        await page.waitForTimeout(120);
      }
      return total;
    };

    const equip = async (effect: number) => {
      expect(
        await execSql(`UPDATE player SET animation = 1, particle_effect = ${effect} WHERE identity = x'${hex}'`),
      ).toBe(true);
      await page.waitForTimeout(800);
    };

    await equip(0);
    const plain = await litInBand();
    await equip(1);
    const glowing = await litInBand();

    // The halo is several times a dot's radius, so it lights far more of the band.
    expect(plain, "Firefly drew no particles to compare against").toBeGreaterThan(0);
    expect(glowing).toBeGreaterThan(plain * 2);
  });
});

// Attack-automation dashes, sun relays and in-flight swarm lines used to depend on their
// SOURCE body surviving the planet/sun viewport cull (dashes) or on both endpoints sitting
// inside the same streamed tile (swarms). A link now has to stay drawn as long as either
// endpoint is on screen. Every test here zooms in centred on the TARGET, which pushes the
// source planet far off screen, and checks the link still draws.
test.describe("Automation links", () => {
  /** Pan the camera (starting on the home planet, per `enterGame`) onto `target`, then
   *  zoom in centred there so `target` stays put and everything else recedes. */
  async function focusOnTarget(page: Page, box: Box, home: Pt, target: Pt, notches: number) {
    const start = safeStart(box, home.x, home.y, 1, await myBodies(page));
    await panCameraTo(page, box, start, target);
    const centre = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
    await zoomBy(page, centre, notches, false);
    await page.mouse.move(Math.round(box.x + 10), Math.round(box.y + 10)); // clear of hover rings
    await page.waitForTimeout(1200);
    return Math.pow(1.1, notches);
  }

  /** Points on-screen, spread along the line from `target` (screen centre) towards where
   *  `home` now sits — off screen, past the near edge. Spread rather than one point: the
   *  dash pattern animates, so a single point can sit in a gap between dashes at the
   *  moment it is sampled. */
  function pointsTowardsHome(box: Box, home: Pt, target: Pt, distances: number[]): Pt[] {
    const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const dx = home.x - target.x, dy = home.y - target.y;
    const len = Math.hypot(dx, dy) || 1;
    return distances.map((d) => ({ x: centre.x + (dx / len) * d, y: centre.y + (dy / len) * d }));
  }

  test("an attack-automation dash stays drawn when only its target planet is on screen", async ({ page }) => {
    test.setTimeout(90000);
    await enterGame(page);
    await page.waitForTimeout(3000);

    const home = await homePlanet(page);
    const target = await neutralInBand(page, home, 5, 15);
    test.skip(target === null, "no neutral planet in range");

    // A threshold at the ceiling never fires during the test: the automation stays a
    // dash, never an in-flight swarm that would suppress it.
    expect(await callAsPlayer(page, "set_attack_automation", [home.id, target!.id, 10000])).toBe("");

    const box = (await page.locator("canvas").boundingBox())!;
    const zoom = await focusOnTarget(page, box, home, target!, 14);

    const draws = await linkDraws(page);
    expect(draws.dashes, "no dash was drawn with the source off screen").toBeGreaterThanOrEqual(1);

    // Corroborate on pixels: several points along the on-screen stub of the line towards
    // home, spread out (so the dash's own animation cannot land every one of them in a
    // gap) and clear of the target planet's own body and gauge — which, on screen, is
    // PLANET_RADIUS scaled by the zoom this test just applied, not the world-unit radius.
    const r = PLANET_RADIUS * zoom;
    const near = pointsTowardsHome(box, home, target!, [r * 1.5, r * 2, r * 2.5]);
    const before = await samplePixels(page, near);
    const lit = Math.max(...before.map((p) => Math.max(...p)));

    expect(await callAsPlayer(page, "clear_attack_automation", [home.id])).toBe("");
    await page.waitForTimeout(600);
    const after = await samplePixels(page, near);

    expect(lit, "the sampled points never lit up").toBeGreaterThan(Math.max(...after.map((p) => Math.max(...p))));
  });

  test("a planet-to-sun attack-automation dash stays drawn when only its target sun is on screen", async ({ page }) => {
    test.setTimeout(90000);
    await enterGame(page);
    await page.waitForTimeout(3000);

    const home = await homePlanet(page);
    const suns = await querySql(
      `SELECT sun_id, position_x, position_y FROM sun2 WHERE galaxy_id = ${home.galaxyId}`,
    );
    test.skip(suns.length === 0, "no sun in this galaxy");
    const targets = suns
      .map((r) => ({ id: cell(r, 0, "sun_id"), gx: cell(r, 1, "position_x"), gy: cell(r, 2, "position_y") }))
      .map((s) => ({ ...s, x: s.gx * GRID_UNIT, y: s.gy * GRID_UNIT, d: Math.hypot(s.gx - home.gx, s.gy - home.gy) }))
      // Suns are far sparser than planets (SUN_DENSITY_FACTOR = 0.04), so this band is
      // wider than the planet one — still comfortably off screen at the zoom below, since
      // even its lower bound is many screen widths away once zoomed in.
      .filter((s) => s.d >= 5 && s.d <= 60)
      .sort((a, b) => a.d - b.d);
    test.skip(targets.length === 0, "no sun in range");
    const sun = targets[0];

    expect(await callAsPlayer(page, "set_planet_sun_attack_automation", [home.id, sun.id, 10000])).toBe("");

    const box = (await page.locator("canvas").boundingBox())!;
    await focusOnTarget(page, box, home, sun, 14);

    const draws = await linkDraws(page);
    expect(draws.dashes, "no dash was drawn with the source off screen").toBeGreaterThanOrEqual(1);
  });

  test("an in-flight swarm line stays drawn when only its target planet is on screen", async ({ page }) => {
    test.setTimeout(90000);
    await enterGame(page);
    await page.waitForTimeout(3000);

    const home = await homePlanet(page);
    test.skip(home.probes < 2, "not enough probes to launch");
    const target = await neutralInBand(page, home, 5, 15);
    test.skip(target === null, "no neutral planet in range");

    expect(
      await callAsPlayer(page, "launch_swarm", [home.id, target!.id, Math.max(1, Math.floor(home.probes / 2))]),
    ).toBe("");
    const inFlight = await querySql(`SELECT arrival_time FROM swarm WHERE target_planet_id = ${target!.id}`);
    expect(inFlight.length, "the swarm never launched").toBeGreaterThan(0);
    // SpacetimeDB timestamps are in microseconds; at rim speed 1 grid unit is ~15s of
    // flight, so even the 5 GU floor of the search band leaves well over a minute.
    const arrivalMs = Number(cell(inFlight[0], 0, "arrival_time")) / 1000;
    expect(arrivalMs - Date.now(), "not enough flight time left to sample").toBeGreaterThan(5000);

    const box = (await page.locator("canvas").boundingBox())!;
    await focusOnTarget(page, box, home, target!, 14);

    const draws = await linkDraws(page);
    expect(draws.swarms, "no swarm line was drawn with the source off screen").toBeGreaterThanOrEqual(1);
  });
});
