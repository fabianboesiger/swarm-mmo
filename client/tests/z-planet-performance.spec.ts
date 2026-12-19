import { test, expect, type Page } from "./helpers/base-test";
import { callAsOwner, enterGame, focusPlayer, resetModuleState } from "./helpers/test-utils";

interface Counts {
  frames: number;
  scans: number;
  sourceFinds: number;
  previews: number;
}

const counts = (page: Page) => page.evaluate(() =>
  (window as unknown as { __planetPerf: Counts }).__planetPerf);

test.afterEach(async () => { await resetModuleState(); });

async function sampleFrames(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { __planetPerf: Counts }).__planetPerf = {
      frames: 0, scans: 0, sourceFinds: 0, previews: 0,
    };
  });
  await expect.poll(async () => (await counts(page)).frames).toBeGreaterThanOrEqual(30);
  const result = await counts(page);
  // Counters and summaries may still enumerate planets on their own slower timers.
  // Drawing must not enumerate the pinned empire once per frame.
  expect.soft(result.scans, "drawing must not scan the pinned planet table every frame").toBeLessThan(result.frames / 2);
  return result;
}

test("pinned planets render spatially and group previews avoid SDK source scans", async ({ page }, info) => {
  test.setTimeout(90_000);
  await resetModuleState();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await enterGame(page, { freshIdentity: true });
  const identity = await page.evaluate(() =>
    (window as unknown as { __testIdentity: string }).__testIdentity);
  expect(await callAsOwner("grant_planets", [identity, 1000, 3])).toBe("");
  await focusPlayer(page);
  await page.mouse.move(640, 360);
  for (let i = 0; i < 18; i++) await page.mouse.wheel(0, 120);
  await expect.poll(() => page.evaluate(() =>
    (window as unknown as { __camera: { zoom: number } }).__camera.zoom)).toBeLessThan(0.17);

  await page.keyboard.down("Control");
  await page.mouse.move(260, 100);
  await page.mouse.down();
  await page.mouse.move(1100, 530, { steps: 12 });
  await page.mouse.up();
  await page.keyboard.up("Control");
  await expect(page.getByText(/^\d+ planets selected$/)).toBeVisible();
  await expect.poll(() => page.evaluate(() => {
    const w = window as unknown as { __spacetimeDbConn: { db: { planet: { count(): bigint } } } };
    return Number(w.__spacetimeDbConn.db.planet.count());
  })).toBeGreaterThanOrEqual(1000);

  // Install counters on the real SDK and canvas, without adding production test hooks.
  await page.evaluate(() => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- inspecting the live SDK cache */
    const w = window as any;
    const table = w.__spacetimeDbConn.db.planet;
    const mine = new Set([...table.iter()].filter((p: any) =>
      p.ownerId?.toHexString() === w.__testIdentity).map((p: any) => p.planetId));
    w.__planetPerf = { frames: 0, scans: 0, sourceFinds: 0, previews: 0 };
    const iter = table.iter.bind(table);
    table.iter = () => { w.__planetPerf.scans++; return iter(); };
    const find = table.planetId.find.bind(table.planetId);
    table.planetId.find = (id: bigint) => {
      if (mine.has(id) && id !== w.__planetTargetId) w.__planetPerf.sourceFinds++;
      return find(id);
    };
    const fillRect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, width, height) {
      if (x === 0 && y === 0 && width === this.canvas.width && height === this.canvas.height) {
        w.__planetPerf.frames++;
      }
      return fillRect.call(this, x, y, width, height);
    };
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, maxWidth) {
      if (text.startsWith("up to ")) w.__planetPerf.previews++;
      return maxWidth === undefined ? fillText.call(this, text, x, y) : fillText.call(this, text, x, y, maxWidth);
    };
    /* eslint-enable @typescript-eslint/no-explicit-any */
  });

  const target = await page.evaluate(() => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- inspecting the live SDK cache */
    const w = window as any;
    const camera = w.__camera;
    for (const p of w.__spacetimeDbConn.db.planet.iter()) {
      const x = innerWidth / 2 + (p.positionX * 120 - camera.x) * camera.zoom;
      const y = innerHeight / 2 + (p.positionY * 120 - camera.y) * camera.zoom;
      if (x > 270 && x < 1090 && y > 150 && y < 520) {
        w.__planetTargetId = p.planetId;
        return { x, y };
      }
    }
    return null;
    /* eslint-enable @typescript-eslint/no-explicit-any */
  });
  expect(target, "a target must be visible beside the selection").not.toBeNull();
  await page.mouse.move(target!.x, target!.y);
  await expect.poll(async () => (await counts(page)).previews).toBeGreaterThan(0);
  const detailed = await sampleFrames(page);
  expect(detailed.previews).toBeGreaterThan(0);
  expect.soft(detailed.sourceFinds, "source rows must use the planet index").toBe(0);

  // Exercise the other planet draw pass too, keeping the whole empire pinned.
  await page.mouse.move(640, 360);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, 120);
  await expect.poll(() => page.evaluate(() =>
    (window as unknown as { __camera: { zoom: number } }).__camera.zoom)).toBeLessThan(0.12);
  await expect.poll(() => page.evaluate(() =>
    (window as unknown as { __camera: { zoom: number } }).__camera.zoom)).toBeGreaterThan(0.06);
  const strategic = await sampleFrames(page);
  await info.attach("planet-work-counts.json", {
    body: JSON.stringify({ detailed, strategic }), contentType: "application/json",
  });
  expect(errors).toEqual([]);
});
