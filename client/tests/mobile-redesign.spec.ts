// The redesigned first session and HUD on a phone held upright: the touch send flow end to
// end, panels as bottom sheets, and the 44 px floor for every control. Runs under the
// `mobile` (Chromium) and `ios` (WebKit) projects; the landscape twin is landscape-redesign.
import { test, expect } from "./helpers/base-test";
import { enterGame } from "./helpers/test-utils";
import { QUEST_CONQUER_PLANET, QUEST_REWARD_CREDITS } from "../src/constants";
import { firstQuestPair, onScreen, undersizedControls, undersizedText } from "./helpers/onboarding";

test.describe("phone, held upright", () => {
  test("tap your planet, Send, tap the target: the dial docks at the bottom and the first quest completes", async ({ page }) => {
    await enterGame(page, { freshIdentity: true, freshPlayer: true });
    await expect(page.getByTestId("first-send-coach")).toContainText("This is your planet");

    const { source, target } = await firstQuestPair(page);
    await page.touchscreen.tap(...Object.values(await onScreen(page, source)) as [number, number]);
    await page.getByTestId("radial-send").tap();
    // Picking the target: the coach card steps aside, and the selection tray docks at the
    // bottom rather than over the planet to tap.
    await expect(page.getByTestId("first-send-coach")).toBeHidden();
    const to = await onScreen(page, target);
    const tray = (await page.getByTestId("selection-tray").boundingBox())!;
    const trayCoversTarget = to.x > tray.x && to.x < tray.x + tray.width && to.y > tray.y && to.y < tray.y + tray.height;
    expect(trayCoversTarget, "the selection tray covers the target").toBe(false);
    await page.touchscreen.tap(...Object.values(await onScreen(page, target)) as [number, number]);

    // The action bar spans the bottom of the screen, above the home indicator.
    const bar = page.getByTestId("dial-actions");
    await expect(bar).toBeVisible();
    const box = (await bar.boundingBox())!;
    const view = page.viewportSize()!;
    expect(view.height - (box.y + box.height)).toBeLessThan(40);
    expect(box.width).toBeGreaterThan(view.width * 0.8);
    await expect(page.getByTestId("dial-summary")).toContainText("Takes it");
    expect(await undersizedControls(page)).toEqual([]);

    await page.getByTestId("dial-send").tap();
    await expect(page.locator("[data-testid='toast'][data-tone='success']")).toContainText("Quest complete", { timeout: 30_000 });
    await expect(page.getByTestId("hud-credits")).toContainText(String(QUEST_REWARD_CREDITS[QUEST_CONQUER_PLANET]));
  });

  test("a panel opens as a bottom sheet above the navigation, expands, and closes", async ({ page }) => {
    await enterGame(page);
    await page.getByTestId("btn-ranks").tap();
    const sheet = page.locator(".side-panel");
    await expect(sheet).toBeVisible();
    const view = page.viewportSize()!;
    const nav = (await page.getByRole("navigation", { name: /main/i }).boundingBox())!;
    const box = (await sheet.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(view.width - 1);
    expect(box.y, "the sheet starts too high to be a sheet").toBeGreaterThan(view.height * 0.2);
    expect(Math.abs(box.y + box.height - nav.y), "the sheet does not sit on the navigation bar").toBeLessThan(2);

    // The handle takes it to full height and back.
    await sheet.locator(".sheet-grab").tap();
    await expect(sheet).toHaveAttribute("data-expanded", "true");
    await expect.poll(async () => (await sheet.boundingBox())!.y).toBeLessThan(box.y);

    // One sheet at a time: another nav entry replaces it.
    await page.getByTestId("btn-logs").tap();
    await expect(page.locator(".side-panel")).toHaveCount(1);

    await page.getByTestId("panel-close").tap();
    await expect(page.locator(".side-panel")).toHaveCount(0);
  });

  test("the sheet follows a drag on its handle: up to full height, down to close", async ({ page }) => {
    await enterGame(page);
    await page.getByTestId("btn-ranks").tap();
    const sheet = page.locator(".side-panel");
    await expect(sheet).toBeVisible();
    const grab = sheet.locator(".sheet-grab");
    const drag = async (dy: number) => {
      const b = (await grab.boundingBox())!;
      const x = b.x + b.width / 2, y = b.y + b.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (let i = 1; i <= 8; i++) await page.mouse.move(x, y + (dy * i) / 8);
      return { x, y };
    };

    // Mid-drag the sheet is under the finger, then it settles at full height.
    const before = (await sheet.boundingBox())!;
    await drag(-100);
    expect(Math.abs((await sheet.boundingBox())!.y - (before.y - 100))).toBeLessThan(4);
    await page.mouse.up();
    await expect(sheet).toHaveAttribute("data-expanded", "true");

    // Back down to two thirds, and then off the screen.
    await drag(200);
    await page.mouse.up();
    await expect(sheet).toHaveAttribute("data-expanded", "false");
    await drag(250);
    await page.mouse.up();
    await expect(page.locator(".side-panel")).toHaveCount(0);
  });

  test("a panel's tab row keeps its height when the content below it is long", async ({ page }) => {
    await enterGame(page);
    await page.getByTestId("btn-help").tap();
    await page.getByTestId("help-tab-basics").tap();
    // The row, not its buttons: a squeezed row clips them, and a clipped button still
    // reports its full box.
    const row = (await page.locator(".side-panel [role=tablist]").boundingBox())!;
    for (const tab of await page.locator(".side-panel [role=tab]").all()) {
      const box = (await tab.boundingBox())!;
      expect(box.y, await tab.innerText()).toBeGreaterThanOrEqual(row.y);
      expect(box.y + box.height, await tab.innerText()).toBeLessThanOrEqual(row.y + row.height + 0.5);
    }
  });

  test("no control is smaller than 44 px and no text smaller than 12 px", async ({ page }) => {
    await enterGame(page, { freshIdentity: true, freshPlayer: true });
    expect(await undersizedControls(page)).toEqual([]);
    expect(await undersizedText(page)).toEqual([]);
    // The quest sheet, with Skip tutorial in it.
    await page.getByTestId("quest-panel").tap();
    await expect(page.getByTestId("quests-sheet")).toBeVisible();
    expect(await undersizedControls(page)).toEqual([]);
    // Help, every tab.
    await page.getByTestId("btn-help").tap();
    for (const tab of ["help-tab-basics", "help-tab-touch", "help-tab-keys"]) {
      await page.getByTestId(tab).tap();
      expect(await undersizedControls(page), tab).toEqual([]);
      expect(await undersizedText(page), tab).toEqual([]);
    }
  });

  test("a browser toolbar sliding in mid-game moves nothing on the map and keeps the HUD on the edges", async ({ page }) => {
    await enterGame(page, { freshIdentity: true, freshPlayer: true });
    const { source, target } = await firstQuestPair(page);
    const full = page.viewportSize()!;
    const toolbar = { width: full.width, height: full.height - 80 };

    // The send dial is open over the target when the visible area loses 80 px.
    const s = await onScreen(page, source);
    await page.touchscreen.tap(s.x, s.y);
    await page.getByTestId("radial-send").tap();
    const before = await onScreen(page, target);
    await page.touchscreen.tap(before.x, before.y);
    await expect(page.getByTestId("dial-actions")).toBeVisible();
    const ring = async () => {
      const b = (await page.getByTestId("dial-slider").boundingBox())!;
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
    };
    const ringBefore = await ring();
    await page.setViewportSize(toolbar);

    // The map did not move. The dial stays where it was too, except that it is lifted, by
    // no more than the height lost, if its ring no longer clears its action card (the same
    // clamp it applies when opened near the bottom edge).
    await expect.poll(async () => (await onScreen(page, target)).y).toBeCloseTo(before.y, 0);
    const ringAfter = await ring();
    expect(Math.abs(ringAfter.x - ringBefore.x)).toBeLessThan(2);
    expect(ringAfter.y).toBeLessThanOrEqual(ringBefore.y + 1);
    expect(ringBefore.y - ringAfter.y).toBeLessThanOrEqual(80);

    // The docked pieces follow the new bottom edge: the action card sits on it, and once
    // the dial closes the navigation bar does too.
    const actions = (await page.getByTestId("dial-actions").boundingBox())!;
    expect(actions.y + actions.height).toBeLessThanOrEqual(toolbar.height);
    await page.getByTestId("dial-send").tap();
    const nav = (await page.getByRole("navigation", { name: /main/i }).boundingBox())!;
    expect(Math.abs(nav.y + nav.height - toolbar.height)).toBeLessThan(2);

    // And back: the toolbar slides away, and the map still has not moved.
    const settled = await onScreen(page, target);
    await page.setViewportSize(full);
    await expect.poll(async () => (await onScreen(page, target)).y).toBeCloseTo(settled.y, 0);
  });
});
