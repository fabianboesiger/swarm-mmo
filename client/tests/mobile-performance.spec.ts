import { test, expect } from "./helpers/base-test";
import { callAsOwner, callAsPlayer, enterGame, focusPlayer } from "./helpers/test-utils";

test("opening a planet menu does not rebuild the empire's planet index", async ({ page }) => {
  await enterGame(page, { freshIdentity: true });
  await focusPlayer(page);
  await page.evaluate(() => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- instrument the live SDK */
    const w = window as any;
    w.__menuScans = 0;
    const table = w.__spacetimeDbConn.db.planet;
    const iter = table.iter.bind(table);
    table.iter = () => {
      if ((new Error().stack ?? "").includes("derivedFor")) w.__menuScans++;
      return iter();
    };
    /* eslint-enable @typescript-eslint/no-explicit-any */
  });
  const { width, height } = page.viewportSize()!;
  await page.touchscreen.tap(width / 2, height / 2);
  await expect(page.getByTestId("radial-menu")).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { __menuScans: number }).__menuScans)).toBe(0);
});

test("a held touch drag reads its source without repeated SDK lookups", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Native held touches use Chromium's input protocol.");
  await enterGame(page, { freshIdentity: true });
  await focusPlayer(page);
  await page.evaluate(() => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- instrument the live SDK and canvas */
    const w = window as any;
    w.__dragWork = { frames: 0, finds: 0, lines: 0 };
    const index = w.__spacetimeDbConn.db.planet.planetId;
    const find = index.find.bind(index);
    index.find = (id: bigint) => { w.__dragWork.finds++; return find(id); };
    const fill = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, width, height) {
      if (x === 0 && y === 0 && width === this.canvas.width && height === this.canvas.height) w.__dragWork.frames++;
      return fill.call(this, x, y, width, height);
    };
    const dash = CanvasRenderingContext2D.prototype.setLineDash;
    CanvasRenderingContext2D.prototype.setLineDash = function (segments) {
      if (segments.length === 2 && segments[0] === 6 && segments[1] === 4) w.__dragWork.lines++;
      return dash.call(this, segments);
    };
    /* eslint-enable @typescript-eslint/no-explicit-any */
  });
  const { width, height } = page.viewportSize()!;
  const input = await page.context().newCDPSession(page);
  try {
    await input.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: width / 2, y: height / 2 }] });
    await input.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: width / 2 + 60, y: height / 2 + 60 }] });
    await page.evaluate(() => {
      (window as unknown as { __dragWork: { frames: number; finds: number; lines: number } }).__dragWork = { frames: 0, finds: 0, lines: 0 };
    });
    await expect.poll(() => page.evaluate(() =>
      (window as unknown as { __dragWork: { frames: number } }).__dragWork.frames)).toBeGreaterThanOrEqual(20);
    const work = await page.evaluate(() =>
      (window as unknown as { __dragWork: { finds: number; lines: number } }).__dragWork);
    expect(work.lines, "the launch preview must actually be drawing").toBeGreaterThan(0);
    expect(work.finds).toBe(0);
  } finally {
    await input.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await input.detach();
  }
});

test("Idle follows automation changes on a phone", async ({ page }) => {
  await enterGame(page, { freshIdentity: true });
  const home = await page.evaluate(() => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- the SDK stores bigint IDs */
    const w = window as any;
    return [...w.__spacetimeDbConn.db.planet.iter()].find((p: any) => p.ownerId?.toHexString() === w.__testIdentity)?.planetId.toString();
    /* eslint-enable @typescript-eslint/no-explicit-any */
  });
  expect(home).toBeTruthy();
  const idle = page.getByTestId("btn-idle");
  await expect(idle).toContainText("1");
  expect(await callAsPlayer(page, "set_upgrade_automation", [Number(home)])).toBe("");
  await expect(idle).toHaveCount(0);
  expect(await callAsPlayer(page, "clear_upgrade_automation", [Number(home)])).toBe("");
  await expect(idle).toContainText("1");
  await page.evaluate(() => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- instrument the live SDK */
    const w = window as any;
    w.__idleScans = 0;
    const table = w.__spacetimeDbConn.db.planet;
    const iter = table.iter.bind(table);
    table.iter = () => { w.__idleScans++; return iter(); };
    /* eslint-enable @typescript-eslint/no-explicit-any */
  });
  await page.waitForTimeout(1200);
  // The three-second economy refresh can run once; Idle must not scan four times a second.
  expect(await page.evaluate(() => (window as unknown as { __idleScans: number }).__idleScans)).toBeLessThanOrEqual(1);
});

test("empire totals stop refreshing while hidden and catch up on return", async ({ page }) => {
  await enterGame(page, { freshIdentity: true });
  await page.evaluate(() => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- instrument the live SDK */
    const w = window as any;
    w.__summaryRuns = 0;
    const table = w.__spacetimeDbConn.db.planet;
    const iter = table.iter.bind(table);
    table.iter = () => {
      // AwayRecap can also request a one-off estimate after login. Count the HUD store's
      // periodic work specifically, including its initial read and return-to-page refresh.
      const stack = new Error().stack ?? "";
      if (stack.includes("summariseEmpire") && stack.includes("/src/liveStore.ts")) w.__summaryRuns++;
      return iter();
    };
    w.__testPageHidden = false;
    Object.defineProperty(document, "hidden", { configurable: true, get: () => w.__testPageHidden });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => w.__testPageHidden ? "hidden" : "visible" });
    /* eslint-enable @typescript-eslint/no-explicit-any */
  });
  const runs = () => page.evaluate(() => (window as unknown as { __summaryRuns: number }).__summaryRuns);
  await expect.poll(runs, { timeout: 5000 }).toBeGreaterThan(0);
  await page.evaluate(() => {
    const w = window as unknown as { __testPageHidden: boolean; __summaryRuns: number };
    w.__testPageHidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
    w.__summaryRuns = 0;
  });
  try {
    const identity = await page.evaluate(() => (window as unknown as { __testIdentity: string }).__testIdentity);
    expect(await callAsOwner("grant_planets", [identity, 2, 3])).toBe("");
    // Outlast the real empire summary's three-second refresh interval.
    await page.waitForTimeout(3300);
    expect(await runs()).toBe(0);
  } finally {
    await page.evaluate(() => {
      (window as unknown as { __testPageHidden: boolean }).__testPageHidden = false;
      document.dispatchEvent(new Event("visibilitychange"));
    });
  }
  expect(await runs()).toBe(1);
  await expect(page.getByTestId("btn-idle")).toContainText("3");
});
