import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGame, focusPlayer, getIdentityFromPage, querySql } from "./helpers/test-utils";
import { col, UNOWNED_KEY } from "./helpers/db";
import { GRID_UNIT, canvasCentre } from "./helpers/canvas";

// Recording clips: the panel, the cinematic camera following the player's next launch and
// letting go on a touch, and a clip recorded, shown and shared with the invite link. The
// share sheet is replaced by a stub that records what it was given.

type Cam = { x: number; y: number; zoom: number };
const camera = (page: Page) =>
  page.evaluate(() => (window as unknown as { __camera?: Cam }).__camera ?? null);

async function homeAndNeighbour(page: Page) {
  const hex = await getIdentityFromPage(page);
  const home = (await querySql(
    `SELECT planet_id, position_x, position_y, galaxy_id FROM planet WHERE owner_key = x'${hex}'`,
  ))[0];
  expect(home, "the player owns no planet").toBeTruthy();
  const hx = Number(col(home, "position_x", 1));
  const hy = Number(col(home, "position_y", 2));
  const rows = await querySql(
    `SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${UNOWNED_KEY}'` +
      ` AND galaxy_id = ${col(home, "galaxy_id", 3)}` +
      ` AND position_x > ${hx - 8} AND position_x < ${hx + 8} AND position_y > ${hy - 8} AND position_y < ${hy + 8}`,
  );
  const target = rows
    .map((r) => ({ id: Number(col(r, "planet_id", 0)), x: Number(col(r, "position_x", 1)), y: Number(col(r, "position_y", 2)) }))
    .map((r) => ({ ...r, d: Math.hypot(r.x - hx, r.y - hy) }))
    .filter((r) => r.d >= 3)
    .sort((a, b) => b.d - a.d)[0];
  return { homeId: Number(col(home, "planet_id", 0)), home: { x: hx, y: hy }, target };
}

test.describe("Recording", () => {
  test("the camera follows the next launch and lets go when the map is touched", async ({ page }) => {
    test.setTimeout(90000);
    await enterGame(page);
    await focusPlayer(page);
    const { homeId, home, target } = await homeAndNeighbour(page);
    test.skip(!target, "no neutral planet near home");

    await page.keyboard.press("v");
    await expect(page.getByTestId("record-panel")).toBeVisible();
    await page.getByTestId("record-cam-next").click();
    await expect(page.getByTestId("record-cam-next")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("record-armed")).toBeVisible();

    expect(await callAsPlayer(page, "launch_swarm", [homeId, target!.id, 1])).toBe("");
    // The camera leaves home and heads for the swarm and its target.
    const tx = target!.x * GRID_UNIT, ty = target!.y * GRID_UNIT;
    const hx = home.x * GRID_UNIT, hy = home.y * GRID_UNIT;
    await expect.poll(async () => {
      const c = await camera(page);
      return c ? Math.hypot(c.x - tx, c.y - ty) < Math.hypot(hx - tx, hy - ty) * 0.9 : false;
    }, { timeout: 15000 }).toBe(true);
    await expect(page.getByTestId("record-armed")).toHaveCount(0);

    // Director, then a touch on the map hands the camera back.
    await page.getByTestId("record-cam-director").click();
    await expect(page.getByTestId("record-cam-director")).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("v");
    await expect(page.getByTestId("record-panel")).toHaveCount(0);
    const c = await canvasCentre(page);
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.up();
    await page.keyboard.press("v");
    await expect(page.getByTestId("record-cam-manual")).toHaveAttribute("aria-pressed", "true");
  });

  test("a clip records, shows in the panel, and shares with the invite link", async ({ page }) => {
    test.setTimeout(90000);
    await page.addInitScript(() => {
      const w = window as unknown as { __shared?: { files: number; size: number; url: string; text: string } };
      Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (data: { files?: File[]; url?: string; text?: string }) => {
          w.__shared = { files: data.files?.length ?? 0, size: data.files?.[0]?.size ?? 0, url: data.url ?? "", text: data.text ?? "" };
        },
      });
    });
    await enterGame(page);
    await focusPlayer(page);

    await page.keyboard.press("v");
    const panel = page.getByTestId("record-panel");
    await expect(panel).toBeVisible();
    test.skip(await panel.getByText(/cannot record/i).count() > 0, "this browser cannot record a canvas");

    await page.getByTestId("record-aspect-square").click();
    await page.getByTestId("record-seconds-15").click();
    await page.getByTestId("record-start").click();
    // The panel steps aside; the frame and the chip show instead.
    await expect(panel).toHaveCount(0);
    await expect(page.getByTestId("record-chip")).toBeVisible();
    await expect(page.getByTestId("record-viewfinder")).toBeAttached();
    await expect(page.getByTestId("record-elapsed")).toContainText("/ 15");
    // While filming, a zoom step glides over many frames instead of landing in one.
    await page.mouse.move((await canvasCentre(page)).x, (await canvasCentre(page)).y);
    const before = (await camera(page))!.zoom;
    await page.keyboard.press("-");
    const glide = await page.evaluate(async () => {
      const read = () => (window as unknown as { __camera: { zoom: number } }).__camera.zoom;
      const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
      // The hook is written by the render loop, so the first frame after the key is the
      // first sample that can show it.
      await frame();
      const out: number[] = [];
      for (let i = 0; i < 6; i++) {
        await frame();
        out.push(read());
      }
      return out;
    });
    // Still moving several frames later: it glided, where idle play lands in one step.
    expect(glide[0]).toBeLessThan(before);
    expect(glide[5]).toBeLessThan(glide[0]);
    await expect.poll(async () => {
      const a = (await camera(page))!.zoom;
      await page.waitForTimeout(100);
      return Math.abs((await camera(page))!.zoom - a);
    }).toBeLessThan(1e-4);
    await page.waitForTimeout(2500);
    await page.getByTestId("record-stop").click();

    // The panel comes back on the finished clip.
    const clip = page.getByTestId("record-clip");
    await expect(clip).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("record-chip")).toHaveCount(0);
    const size = await clip.locator("video").evaluate(async (v: HTMLVideoElement) => (await (await fetch(v.src)).blob()).size);
    expect(size).toBeGreaterThan(1000);

    await page.getByTestId("record-share").click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __shared?: unknown }).__shared ?? null), { timeout: 15000 })
      .not.toBeNull();
    const shared = await page.evaluate(() => (window as unknown as { __shared: { files: number; size: number; url: string } }).__shared);
    expect(shared.files).toBe(1);
    expect(shared.size).toBe(size);
    expect(shared.url).toMatch(/\/\?ref=\w+/);

    await page.getByTestId("record-discard").click();
    await expect(clip).toHaveCount(0);
  });
});
