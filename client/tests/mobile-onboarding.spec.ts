// A brand-new player's first minute on a phone: what covers the map, whether the first
// target is on screen, and whether a send works by tapping as well as by dragging.
//
// Unlike most specs this one leaves the install popup at its real default, because the
// popup covering the first screen was one of the reasons phone players never sent anything.
import { test, expect, type Page } from "./helpers/base-test";
import { dispatchBeforeInstallPrompt, enterGame, querySql } from "./helpers/test-utils";
import { col, identityOf } from "./helpers/db";
import { GRID_UNIT } from "./helpers/canvas";

async function guide(page: Page) {
  return page.evaluate(
    () => (window as unknown as { __questGuide?: { kind: string; id: string } | null }).__questGuide ?? null,
  );
}

async function sentEvents(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    ((window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? [])
      .map((args) => Array.from(args))
      .filter((args) => args[0] === "event")
      .map((args) => String(args[1])),
  );
}

/** Where grid cell (gx, gy) is on screen right now, from the canvas's `__camera` hook. */
async function screenOf(page: Page, gx: number, gy: number): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ({ gx, gy, unit }) => {
      const cam = (window as unknown as { __camera: { x: number; y: number; zoom: number } }).__camera;
      return {
        x: window.innerWidth / 2 + (gx * unit - cam.x) * cam.zoom,
        y: window.innerHeight / 2 + (gy * unit - cam.y) * cam.zoom,
      };
    },
    { gx, gy, unit: GRID_UNIT },
  );
}

async function planetAt(id: string | number): Promise<{ x: number; y: number }> {
  const rows = await querySql(`SELECT position_x, position_y FROM planet WHERE planet_id = ${id}`);
  return { x: Number(col(rows[0], "position_x", 0)), y: Number(col(rows[0], "position_y", 1)) };
}

test.describe("A new player on a phone", () => {
  test("the first screen shows the map and the first target, not the install popup", async ({ page }) => {
    await enterGame(page, { freshIdentity: true, freshPlayer: true, showInstallPrompt: true });
    await dispatchBeforeInstallPrompt(page);

    await expect(page.getByTestId("quest-panel")).toBeVisible();
    await expect.poll(async () => (await guide(page))?.kind, { timeout: 10_000 }).toBe("planet");
    // Framed at spawn: the marked planet is on screen, so no edge arrow is needed.
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __questArrow?: boolean }).__questArrow), { timeout: 10_000 })
      .toBe(false);
    await page.waitForTimeout(1500);
    await expect(page.getByTestId("install-prompt-panel")).toHaveCount(0);
  });

  test("tap your planet, choose Send, tap the target: the dial opens and Send launches", async ({ page }) => {
    await enterGame(page, { freshIdentity: true, freshPlayer: true });
    const me = await identityOf(page);
    const homeRows = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${me}'`);
    const home = await planetAt(String(col(homeRows[0], "planet_id", 0)));

    await expect.poll(async () => (await guide(page))?.kind, { timeout: 10_000 }).toBe("planet");
    const target = await planetAt((await guide(page))!.id);

    // A tap on your own planet: the ring now offers Send.
    let at = await screenOf(page, home.x, home.y);
    await page.touchscreen.tap(at.x, at.y);
    await page.getByTestId("radial-send").tap();
    await expect(page.getByTestId("toast").getByText(/Tap the planet to send probes to/)).toBeVisible();

    at = await screenOf(page, target.x, target.y);
    await page.touchscreen.tap(at.x, at.y);
    await page.getByTestId("dial-send").tap();

    await expect
      .poll(async () => (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${me}'`)).length, { timeout: 10_000 })
      .toBeGreaterThan(0);
    expect(await sentEvents(page)).toEqual(
      expect.arrayContaining(["own_planet_menu", "tap_send_started", "send_dial_opened", "first_send"]),
    );
  });

  test("a drop just off the target still opens the dial, not the base prompt", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "WebKit refuses `new Touch(...)`; see the note in mobile-layout.spec.ts.");
    await enterGame(page, { freshIdentity: true, freshPlayer: true });
    const me = await identityOf(page);
    const homeRows = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${me}'`);
    const home = await planetAt(String(col(homeRows[0], "planet_id", 0)));
    await expect.poll(async () => (await guide(page))?.kind, { timeout: 10_000 }).toBe("planet");
    const target = await planetAt((await guide(page))!.id);

    const from = await screenOf(page, home.x, home.y);
    const to = await screenOf(page, target.x, target.y);
    const zoom = await page.evaluate(() => (window as unknown as { __camera: { zoom: number } }).__camera.zoom);
    // Released beside the planet: past its press grace, inside the wider drop grace.
    const offset = (38 * zoom) + 28;
    const dir = Math.sign(to.x - from.x) || 1;
    await page.evaluate(
      ({ from, to }) => {
        const canvas = document.querySelector("canvas")!;
        const touch = (x: number, y: number) => new Touch({ identifier: 1, target: canvas, clientX: x, clientY: y });
        const fire = (type: string, touches: Touch[], changed = touches) =>
          canvas.dispatchEvent(new TouchEvent(type, { touches, targetTouches: touches, changedTouches: changed, bubbles: true, cancelable: true }));
        fire("touchstart", [touch(from.x, from.y)]);
        for (let i = 1; i <= 8; i++) fire("touchmove", [touch(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8)]);
        fire("touchend", [], [touch(to.x, to.y)]);
      },
      { from, to: { x: to.x + dir * offset, y: to.y } },
    );

    await expect(page.getByTestId("dial-send")).toBeVisible({ timeout: 5000 });
    await expect(page.getByText(/Raise a base/i)).toHaveCount(0);
  });
});
