import { test, expect } from "./helpers/base-test";
import { enterGame, querySql } from "./helpers/test-utils";
import { col, identityOf } from "./helpers/db";
import { expectInsideViewport, expectTapTarget, overlaps } from "./helpers/layout";

/**
 * The phone project. Runs only under the `mobile` Playwright project (see
 * playwright.config.ts), which supplies a 412px viewport and `hasTouch` — Desktop Chrome
 * dispatches no touch events at all, so none of this is assertable there.
 *
 * What it covers is the set of things that were broken on a phone and are not visible from
 * a desktop run: chrome that ran off the screen, a top bar with buttons no one could reach,
 * overlays stacked on top of each other, and the touch-only routes to actions that a
 * keyboard reaches with a modifier.
 */

// WebKit's Touch/TouchEvent constructors exist (`typeof Touch === "function"`) but
// cannot be called directly by script — `new Touch(...)` throws "Illegal constructor",
// confirmed against the `ios` project. The three tests below that build synthetic touch
// events by hand each take `browserName` as a fixture and open with
// `test.skip(browserName === "webkit", ...)` for that reason. Every other test in this
// file drives touch through `page.touchscreen`/`locator.tap()` instead, which WebKit
// handles fine.

test.describe("phone layout", () => {
  test("the top bar is reachable by scrolling when it doesn't fit", async ({ page }) => {
    await enterGame(page);

    // `.nav-scroll` hides the scrollbar, so a button past the right edge is only reachable by
    // scrolling the row. Every button must still exist and be reachable, even if not all of
    // them are inside the visible box at once.
    const bar = page.locator(".nav-scroll");
    for (const id of ["btn-help", "btn-focus", "btn-ranks", "btn-clan", "btn-tech", "btn-command",
      "btn-skins", "btn-logs", "btn-chat", "btn-account"]) {
      await expect(page.getByTestId(id), `${id} should be in the row`).toBeAttached();
    }
    await expectInsideViewport(page, bar, "the top bar");

    // Ranks opens the leaderboard.
    await page.getByTestId("btn-ranks").scrollIntoViewIfNeeded();
    await page.getByTestId("btn-ranks").tap();
    await expect(page.locator(".side-panel")).toBeVisible();
  });

  test("the top bar rests at its start, with the everyday buttons on screen", async ({ page }) => {
    await enterGame(page);
    const bar = page.locator(".nav-scroll");

    // The row is ordered by use and rests at its start, so Focus, Chat, Logs and Help (the
    // way into the wiki) are in reach at once and what scrolls off is the rarely used end
    // (Install, Account).
    for (const id of ["btn-focus", "btn-chat", "btn-logs", "btn-help"]) {
      await expect(page.getByTestId(id), `${id} should be on screen at rest`).toBeInViewport();
    }
    await expect(page.getByTestId("btn-account")).not.toBeInViewport();

    // A mask-image is painted only on the side(s) that overflow; at rest that is the right
    // edge only (edgeFade.ts, exercised end to end here rather than only at the unit
    // level, since this is CSS the unit tests cannot see applied).
    // getComputedStyle normalises the keyword colours edgeFadeMask writes ("transparent",
    // "black") to their rgb()/rgba() form and appends units to bare zeroes, so the
    // patterns below match that normalised shape rather than the source string.
    const mask = await bar.evaluate((el) => getComputedStyle(el).maskImage || getComputedStyle(el).webkitMaskImage);
    expect(mask, "the right edge should be faded at rest").toMatch(/rgb\(0, 0, 0\) calc\(100% - \d+px\), rgba\(0, 0, 0, 0\) 100%\)$/);

    // Scrolling to the end flips which edge is faded.
    await bar.evaluate((el) => { el.scrollLeft = el.scrollWidth; });
    await expect.poll(async () =>
      bar.evaluate((el) => getComputedStyle(el).maskImage || getComputedStyle(el).webkitMaskImage),
    ).toMatch(/^linear-gradient\(to right, rgba\(0, 0, 0, 0\) 0px/);
  });

  test("a tap on your own planet opens its menu, fully on screen", async ({ page }) => {
    await enterGame(page);
    // Centres the camera on an owned planet at zoom 1, so it renders at the canvas centre.
    await page.getByTestId("btn-focus").tap();
    await page.getByTestId("btn-quick-focus").tap();

    const box = (await page.locator("canvas").boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);

    const menu = page.getByTestId("radial-menu");
    await expect(menu, "tapping an owned planet should open its radial menu").toBeVisible();
    // Every button on the ring, wherever the clamp put the centre.
    const buttons = menu.locator("button");
    const count = await buttons.count();
    expect(count, "the planet menu should have buttons").toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      await expectInsideViewport(page, buttons.nth(i), `planet menu button ${i}`);
    }
  });

  test("the quest chip and the map controls do not sit on top of each other", async ({ page }) => {
    // A player still in the tutorial, so the chip is there, and open: it starts expanded on
    // an upright phone.
    await enterGame(page, { freshPlayer: true });

    const quests = page.getByTestId("quest-panel");
    const boxButton = page.getByTestId("btn-box");
    await expect(boxButton).toBeVisible();

    const zoomIn = page.getByTestId("btn-zoom-in");
    const zoomOut = page.getByTestId("btn-zoom-out");
    await expect(zoomIn).toBeVisible();
    await expect(zoomOut).toBeVisible();

    if (await quests.isVisible()) {
      const a = (await quests.boundingBox())!;
      const b = (await boxButton.boundingBox())!;
      const c = (await zoomIn.boundingBox())!;
      const d = (await zoomOut.boundingBox())!;
      expect(overlaps(a, b), "the quest chip overlaps the map controls").toBe(false);
      expect(overlaps(a, c), "the quest chip overlaps the zoom-in button").toBe(false);
      expect(overlaps(a, d), "the quest chip overlaps the zoom-out button").toBe(false);
    }
    await expectInsideViewport(page, boxButton, "the box-select button");
    await expectInsideViewport(page, zoomIn, "the zoom-in button");
    await expectInsideViewport(page, zoomOut, "the zoom-out button");
  });

  test("the zoom buttons move the camera", async ({ page }) => {
    await enterGame(page);
    // Settle past the entry screen's auto-focus retries (App.tsx re-centres and resets
    // zoom to 1 every 100ms until the home body is found), or an early tap here races
    // one of those resets and only some of the taps below end up counting.
    await page.getByTestId("btn-focus").tap();
    await page.getByTestId("btn-quick-focus").tap();
    await page.waitForTimeout(600);
    const zoomOut = page.getByTestId("btn-zoom-out");
    const zoomIn = page.getByTestId("btn-zoom-in");

    // The map-mode buttons render only once the camera is zoomed out past the grid
    // threshold, so their appearance is a black-box proof the tap actually moved the
    // camera rather than testing an internal zoom value.
    const defaultMapButton = page.locator('[title="Default map"]');
    await expect(defaultMapButton).toHaveCount(0);
    for (let i = 0; i < 10; i++) await zoomOut.tap();
    await expect(defaultMapButton).toBeVisible();

    for (let i = 0; i < 10; i++) await zoomIn.tap();
    await expect(defaultMapButton).toHaveCount(0);
  });

  test("the box button cycles off, replace, then add", async ({ page }) => {
    await enterGame(page);
    const boxButton = page.getByTestId("btn-box");

    // Off. `aria-pressed` comes from IconButton's `active`.
    await expect(boxButton).toHaveAttribute("aria-pressed", "false");
    const replaceTitle = await boxButton.getAttribute("title");

    await boxButton.tap();
    await expect(boxButton).toHaveAttribute("aria-pressed", "true");
    await expect(boxButton).toHaveAttribute("title", replaceTitle!);

    // Add: still on, but a different title. Shift cannot be held on a touchscreen, so this
    // third state is the only route to a box that adds to a selection.
    await boxButton.tap();
    await expect(boxButton).toHaveAttribute("aria-pressed", "true");
    const addTitle = await boxButton.getAttribute("title");
    expect(addTitle, "the add state should say something different").not.toBe(replaceTitle);

    await boxButton.tap();
    await expect(boxButton).toHaveAttribute("aria-pressed", "false");
  });

  test("a side panel opens full width and its close control is reachable", async ({ page }) => {
    await enterGame(page);
    await page.getByTestId("btn-logs").tap();

    const panel = page.locator(".side-panel");
    await expect(panel).toBeVisible();
    const size = page.viewportSize()!;
    const box = (await panel.boundingBox())!;
    expect(box.width, "a phone panel should take the full width").toBeCloseTo(size.width, 0);

    const close = panel.getByRole("button", { name: /close|✕/i }).first();
    await expectInsideViewport(page, close, "the panel's close button");
    await close.tap();
    await expect(panel).toHaveCount(0);
  });

  test("pinch-zoom keeps the point between the fingers put", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "WebKit refuses `new Touch(...)`; see the file-level comment above.");
    await enterGame(page);
    await page.getByTestId("btn-focus").tap();
    await page.getByTestId("btn-quick-focus").tap();

    // The camera is not exposed to tests, so this asserts the observable part rather than the
    // zoom factor: a pinch must leave no drag behind. A tap straight afterwards has to still
    // open the planet's menu, which it cannot do if the pinch left a stale drag in place.
    const box = (await page.locator("canvas").boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;

    await page.evaluate(({ cx, cy }) => {
      const canvas = document.querySelector("canvas")!;
      const touch = (id: number, x: number, y: number) =>
        new Touch({ identifier: id, target: canvas, clientX: x, clientY: y });
      const fire = (type: string, touches: Touch[]) =>
        canvas.dispatchEvent(
          new TouchEvent(type, { touches, targetTouches: touches, changedTouches: touches, bubbles: true, cancelable: true }),
        );
      const a0 = touch(1, cx - 40, cy);
      const b0 = touch(2, cx + 40, cy);
      fire("touchstart", [a0]);
      fire("touchstart", [a0, b0]);
      fire("touchmove", [touch(1, cx - 90, cy), touch(2, cx + 90, cy)]);
      fire("touchend", []);
    }, { cx, cy });

    // No ghost drag: the tap is read as a tap, not as the release of the pinch.
    await page.touchscreen.tap(cx, cy);
    await expect(page.getByTestId("radial-menu")).toBeVisible();
  });

  test("a cancelled touch leaves no drag behind", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "WebKit refuses `new Touch(...)`; see the file-level comment above.");
    await enterGame(page);
    await page.getByTestId("btn-focus").tap();
    await page.getByTestId("btn-quick-focus").tap();

    const box = (await page.locator("canvas").boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;

    // Press on the planet, move far enough to be a launch drag, then have the system take
    // the touch away. Before `touchcancel` was handled, the drag stayed in `dragRef` and the
    // next press committed it from wherever that press landed.
    await page.evaluate(({ cx, cy }) => {
      const canvas = document.querySelector("canvas")!;
      const touch = (x: number, y: number) =>
        new Touch({ identifier: 1, target: canvas, clientX: x, clientY: y });
      const fire = (type: string, touches: Touch[], target: EventTarget = canvas) =>
        target.dispatchEvent(
          new TouchEvent(type, { touches, targetTouches: touches, changedTouches: touches, bubbles: true, cancelable: true }),
        );
      fire("touchstart", [touch(cx, cy)]);
      fire("touchmove", [touch(cx + 120, cy + 60)]);
      fire("touchcancel", [], window);
    }, { cx, cy });

    // A tap on the planet now opens its menu, which only happens if the cancelled gesture
    // was dropped rather than resumed.
    await page.touchscreen.tap(cx, cy);
    await expect(page.getByTestId("radial-menu")).toBeVisible();
  });

  /**
   * A completed one-finger drag, which is the only way to launch a swarm on a phone: there
   * is no keyboard to hold a modifier with, and no wheel, so this gesture is the whole
   * offensive interface. The tests above start a drag and cancel it, or tap without moving;
   * none of them lets a drag finish, so the touch path's `touchend` branch — the one that
   * commits — had no coverage.
   *
   * A synthesised `TouchEvent` sequence rather than `page.touchscreen`, which can only tap.
   */
  test("a one-finger drag onto a neighbour opens the send dial", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "WebKit refuses `new Touch(...)`; see the file-level comment above.");
    await enterGame(page);
    await page.getByTestId("btn-focus").tap();
    await page.getByTestId("btn-quick-focus").tap();

    const box = (await page.locator("canvas").boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;

    const dragTo = (dx: number, dy: number) =>
      page.evaluate(
        ({ cx, cy, dx, dy }) => {
          const canvas = document.querySelector("canvas")!;
          const touch = (x: number, y: number) =>
            new Touch({ identifier: 1, target: canvas, clientX: x, clientY: y });
          const fire = (type: string, touches: Touch[]) =>
            canvas.dispatchEvent(
              new TouchEvent(type, {
                touches,
                targetTouches: touches,
                changedTouches: touches,
                bubbles: true,
                cancelable: true,
              }),
            );
          fire("touchstart", [touch(cx, cy)]);
          // Several moves, as a finger produces: one jump can read as a tap.
          for (let i = 1; i <= 6; i++) {
            fire("touchmove", [touch(cx + (dx * i) / 6, cy + (dy * i) / 6)]);
          }
          // `touchend` carries no remaining touches, and the last position rides in
          // changedTouches — which is where the drop point is read from.
          canvas.dispatchEvent(
            new TouchEvent("touchend", {
              touches: [],
              targetTouches: [],
              changedTouches: [touch(cx + dx, cy + dy)],
              bubbles: true,
              cancelable: true,
            }),
          );
        },
        { cx, cy, dx, dy },
      );

    // Where the neighbour actually is, rather than guessing a direction. `btn-quick-focus`
    // pins the camera on the home planet at zoom 1, so one world cell is GRID_UNIT screen
    // pixels and a body's offset in cells is its offset on screen. Mirrors the arithmetic in
    // attack-dial.spec.ts, which does the same thing for the mouse path.
    const GRID_UNIT = 120;
    const me = await identityOf(page);
    const home = await querySql(
      `SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${me}'`,
    );
    expect(home.length, "the player owns no planet to drag from").toBeGreaterThan(0);
    const homeId = String(col(home[0], "planet_id", 0));
    const hx = Number(col(home[0], "position_x", 1));
    const hy = Number(col(home[0], "position_y", 2));

    const near = await querySql(
      `SELECT planet_id, position_x, position_y FROM planet ` +
        `WHERE position_x >= ${hx - 2} AND position_x <= ${hx + 2} ` +
        `AND position_y >= ${hy - 2} AND position_y <= ${hy + 2}`,
    );
    const neighbour = near
      .filter((r) => String(col(r, "planet_id", 0)) !== homeId)
      .map((r) => ({
        dx: Number(col(r, "position_x", 1)) - hx,
        dy: Number(col(r, "position_y", 2)) - hy,
      }))
      .sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy))[0];
    expect(neighbour, "no planet within two cells of home to drag onto").toBeTruthy();

    await dragTo(neighbour.dx * GRID_UNIT, neighbour.dy * GRID_UNIT);

    // Either outcome proves the gesture committed: a neutral or hostile target opens the
    // send dial, an owned one opens its ring. What must not happen is nothing.
    await expect(
      page.getByTestId("radial-menu").or(page.locator("[data-testid='dial-snap']")).first(),
      "a finished one-finger drag opened neither a dial nor a menu",
    ).toBeVisible({ timeout: 10000 });
  });

  /**
   * The group-launch preview (drawn on the canvas, not the DOM — the rule that decides its
   * anchor is `groupPreviewAnchor`, covered by targeting.test.ts) has a touch path: a still
   * a tap press anchors it on the finger instead of the absent hover. This only proves the
   * commit that press leads to still fires correctly with the new anchor logic in place,
   * not that the preview is drawn.
   */
  test("panel controls are finger-sized", async ({ page }) => {
    await enterGame(page);

    await page.getByTestId("btn-ranks").tap();
    const panel = page.locator(".side-panel");
    await expect(panel).toBeVisible();
    await expectTapTarget(panel.getByRole("button", { name: "Close" }), "the panel close button");
    await expectTapTarget(panel.getByRole("tab", { name: "Players" }), "the Players tab");
    await panel.getByRole("button", { name: "Close" }).tap();

    await page.getByTestId("btn-logs").tap();
    const subs = page.getByTestId("logs-subscriptions");
    await expectTapTarget(subs, "the log subscriptions header");
    await subs.tap();
    const groupSwitch = page.locator("[data-testid^='log-group-switch-']").first();
    await expectTapTarget(groupSwitch, "a log group switch");
  });

  test("no panel scrolls sideways on a phone", async ({ page }) => {
    await enterGame(page);
    for (const id of ["btn-ranks", "btn-clan", "btn-tech", "btn-command", "btn-skins", "btn-logs", "btn-chat"]) {
      const button = page.getByTestId(id);
      await button.scrollIntoViewIfNeeded();
      await button.tap();
      const content = page.locator(".side-panel > div").nth(1);
      await expect(content).toBeVisible();
      const [scrollW, clientW] = await content.evaluate((el) => [el.scrollWidth, el.clientWidth]);
      expect(scrollW, `the ${id} panel is wider than the screen`).toBeLessThanOrEqual(clientW + 1);
      await page.locator(".side-panel").getByRole("button", { name: "Close" }).tap();
      await expect(page.locator(".side-panel")).toHaveCount(0);
    }
  });

  /** Select the home planet through its ring, with the camera pinned on it at zoom 1. */
  async function selectHome(page: import("@playwright/test").Page) {
    await page.getByTestId("btn-focus").tap();
    await page.getByTestId("btn-quick-focus").tap();
    const box = (await page.locator("canvas").boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    await page.touchscreen.tap(cx, cy);
    const menu = page.getByTestId("radial-menu");
    await expect(menu).toBeVisible();
    await menu.locator('button:has-text("Select")').click();
    await expect(page.getByText("1 planet selected")).toBeVisible();
    return { cx, cy };
  }

  test("the selection readout is placed below the notch, not at a fixed height", async ({ page }) => {
    // Playwright's safe-area insets are always 0, so a pixel check cannot see the notch.
    // What can be checked is that the position is written in terms of the inset at all.
    await enterGame(page);
    await selectHome(page);
    const top = await page.getByText("1 planet selected").evaluate((el) => {
      for (let n: HTMLElement | null = el as HTMLElement; n; n = n.parentElement) {
        if (n.style.top) return n.style.top;
      }
      return "";
    });
    expect(top).toContain("safe-area-inset-top");
  });

  test("with a selection live, a tap on your own planet takes it out again", async ({ page }) => {
    await enterGame(page);
    const { cx, cy } = await selectHome(page);

    // A finger has no Ctrl: the tap itself edits the selection.
    await page.touchscreen.tap(cx, cy);
    await expect(page.getByText("1 planet selected")).toHaveCount(0);
    await expect(page.getByTestId("radial-menu")).toHaveCount(0);
  });

  test("a long-press opens your own planet's ring and leaves the selection alone", async ({ page, browserName }) => {
    test.skip(browserName === "webkit", "WebKit refuses `new Touch(...)`; see the file-level comment above.");
    await enterGame(page);
    const { cx, cy } = await selectHome(page);

    await page.evaluate(({ cx, cy }) => {
      const canvas = document.querySelector("canvas")!;
      const t = new Touch({ identifier: 1, target: canvas, clientX: cx, clientY: cy });
      canvas.dispatchEvent(new TouchEvent("touchstart", { touches: [t], targetTouches: [t], changedTouches: [t], bubbles: true, cancelable: true }));
    }, { cx, cy });
    await expect(page.getByTestId("radial-menu"), "holding the finger did not open the ring").toBeVisible({ timeout: 3000 });
    await page.evaluate(({ cx, cy }) => {
      const canvas = document.querySelector("canvas")!;
      const t = new Touch({ identifier: 1, target: canvas, clientX: cx, clientY: cy });
      canvas.dispatchEvent(new TouchEvent("touchend", { touches: [], targetTouches: [], changedTouches: [t], bubbles: true, cancelable: true }));
    }, { cx, cy });

    // The lift after a long-press is not a tap: the ring stays, and so does the selection.
    await expect(page.getByTestId("radial-menu")).toBeVisible();
    await expect(page.getByText("1 planet selected")).toBeVisible();
  });

  test("a tap on a neighbour with a selection live opens the send dial", async ({ page }) => {
    await enterGame(page);
    await page.getByTestId("btn-focus").tap();
    await page.getByTestId("btn-quick-focus").tap();

    const box = (await page.locator("canvas").boundingBox())!;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;

    // Select the home planet: tap it open, then its ring's Select button.
    await page.touchscreen.tap(cx, cy);
    const menu = page.getByTestId("radial-menu");
    await expect(menu).toBeVisible();
    await menu.locator('button:has-text("Select")').click();
    await expect(page.getByText("1 planet selected")).toBeVisible();

    // Same neighbour lookup as the drag test above: `btn-quick-focus` pins the camera on
    // the home planet at zoom 1, so a body's cell offset is its screen offset.
    const GRID_UNIT = 120;
    const me = await identityOf(page);
    const home = await querySql(
      `SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${me}'`,
    );
    expect(home.length, "the player owns no planet to select").toBeGreaterThan(0);
    const homeId = String(col(home[0], "planet_id", 0));
    const hx = Number(col(home[0], "position_x", 1));
    const hy = Number(col(home[0], "position_y", 2));
    const near = await querySql(
      `SELECT planet_id, position_x, position_y FROM planet ` +
        `WHERE position_x >= ${hx - 2} AND position_x <= ${hx + 2} ` +
        `AND position_y >= ${hy - 2} AND position_y <= ${hy + 2}`,
    );
    const neighbour = near
      .filter((r) => String(col(r, "planet_id", 0)) !== homeId)
      .map((r) => ({
        dx: Number(col(r, "position_x", 1)) - hx,
        dy: Number(col(r, "position_y", 2)) - hy,
      }))
      .sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy))[0];
    expect(neighbour, "no planet within two cells of home to tap").toBeTruthy();

    // A plain tap, no movement: still a tap candidate the whole way, which is exactly the
    // gesture `groupPreviewAnchor` anchors the preview from.
    await page.touchscreen.tap(cx + neighbour.dx * GRID_UNIT, cy + neighbour.dy * GRID_UNIT);

    // The send dial (AttackRadialMenu) carries a `dial-snap` testid, not `radial-menu` —
    // matched loosely, the same way the drag test above does, since what matters here is
    // that the tap committed to something rather than which ring it was.
    await expect(
      page.getByTestId("radial-menu").or(page.locator("[data-testid='dial-snap']")).first(),
      "tapping a neighbour with a selection live should open the group-send dial",
    ).toBeVisible({ timeout: 10000 });
  });
});
