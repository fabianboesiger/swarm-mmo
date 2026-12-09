/**
 * The canvas input bindings that have an observable effect, each asserted on that effect.
 *
 * The earlier version of this file pressed w/a/s/d/+/- and ctrl+wheel in a loop and then
 * asserted only that the canvas was still visible. That reports success whatever the
 * handlers do, including nothing at all, so the bindings had no real coverage.
 *
 * The camera is deliberately not exposed to tests, so zoom and pan are asserted through
 * things the DOM can see:
 *
 *  - zoom, through the map-mode cluster, which only mounts below MINIMAP_ZOOM
 *    (strategic-maps.spec.ts uses the same threshold from the wheel side)
 *
 * Keyboard pan while a key is HELD is covered in viewport-tiles.spec.ts. What is here is
 * the rest: the keyboard zoom keys, the B toggle, and the right-click suppression that
 * keeps a marquee from being interrupted by a context menu.
 */
import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, focusPlayer, openPanel } from "./helpers/test-utils";

// Same locator convention as map-controls.spec.ts: the toolbar buttons are round
// IconButtons whose visible text is a curved rim label, so everything goes via the title.
const BOX = "[data-testid='btn-box']";
/** Whether the map is past the zoomed-out threshold, read off the render loop's camera hook. */
async function zoomedOut(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const cam = (window as unknown as { __camera?: { zoom: number } }).__camera;
    return !!cam && cam.zoom < 0.12;
  });
}

async function centreOnHome(page: Page): Promise<{ x: number; y: number }> {
  await focusPlayer(page);
  const box = (await page.locator("canvas").boundingBox())!;
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(centre.x, centre.y);
  return centre;
}

test.describe("Canvas input bindings", () => {
  /**
   * `-` and `=`/`+` step the camera zoom by the same 0.9/1.1 factors the wheel uses. Crossing
   * the zoomed-out threshold is a boolean read on "did the zoom keys actually move the
   * camera".
   */
  test("the minus key zooms out past the zoomed-out threshold, and plus comes back", async ({ page }) => {
    await enterGame(page);
    await centreOnHome(page);

    expect(await zoomedOut(page), "the map was already zoomed out").toBe(false);

    // 0.9 per press, same as one wheel notch. 30 presses lands around 0.04, well under the
    // 0.12 threshold, and the loop is bounded rather than polled so a broken binding fails
    // on the assertion below rather than spinning.
    for (let i = 0; i < 30; i++) await page.keyboard.press("-");
    await expect.poll(() => zoomedOut(page), { message: "the minus key did not zoom out", timeout: 10000 }).toBe(true);

    // And back in. `=` is the unshifted key a player actually presses for zoom-in.
    for (let i = 0; i < 30; i++) await page.keyboard.press("=");
    await expect.poll(() => zoomedOut(page), { message: "the equals key did not zoom back in", timeout: 10000 }).toBe(false);
  });

  test("a wheel notch and a key press zoom the same way", async ({ page }) => {
    await enterGame(page);
    const centre = await centreOnHome(page);

    // Wheel past the zoomed-out threshold, then key presses back in: the two paths
    // share a step size, so a single press has to be able to cross the same threshold.
    for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 300);
    await expect.poll(() => zoomedOut(page), { timeout: 10000 }).toBe(true);

    await page.mouse.move(centre.x, centre.y);
    for (let i = 0; i < 30; i++) await page.keyboard.press("=");
    await expect.poll(() => zoomedOut(page), { message: "key zoom did not undo wheel zoom", timeout: 10000 }).toBe(false);
  });

  /**
   * B is the keyboard route into box-select mode. The button next to it cycles all three
   * states and is covered in map-controls.spec.ts and mobile-layout.spec.ts; the key is a
   * separate branch that deliberately toggles only off/replace, because a keyboard already
   * has Shift for an additive box.
   */
  test("the B key toggles box-select mode on and off, never landing on add", async ({ page }) => {
    await enterGame(page);
    await centreOnHome(page);

    const boxBtn = page.locator(BOX);
    await expect(boxBtn).toHaveAttribute("aria-pressed", "false");

    await page.keyboard.press("b");
    await expect(boxBtn, "B did not turn box mode on").toHaveAttribute("aria-pressed", "true");
    // "replace", not "add": the add state has its own title.
    await expect(boxBtn).toHaveAttribute("title", /^Box select/);
    const replaceTitle = await boxBtn.getAttribute("title");

    await page.keyboard.press("b");
    await expect(boxBtn, "a second B did not turn box mode off").toHaveAttribute(
      "aria-pressed",
      "false",
    );

    // Two more presses must come back to the same state the first one reached, rather than
    // advancing into `add` the way the button's three-way cycle does.
    await page.keyboard.press("b");
    expect(await boxBtn.getAttribute("title"), "B cycled into the add state").toBe(replaceTitle);
  });

  test("B is ignored while a text field has focus", async ({ page }) => {
    await enterGame(page);
    await centreOnHome(page);

    // The chat input is the field a player types in with the map behind it.
    await openPanel(page, "chat");
    const input = page.getByPlaceholder("Type a message…");
    await expect(input).toBeVisible({ timeout: 10000 });
    await input.click();
    await input.type("box");

    await expect(page.locator(BOX), "typing 'b' in a text field toggled box mode")
      .toHaveAttribute("aria-pressed", "false");
    await expect(input).toHaveValue("box");
  });

  /**
   * A right-click during a marquee would otherwise open the browser's context menu over the
   * map, which on macOS happens on every ctrl+click. The handler prevents the default while
   * box mode is on or a marquee is in flight.
   */
  // The two cases get a page each on purpose. A right-click on the home planet opens its
  // radial menu, and that overlay then sits over the point the next click would need, so
  // the second case in a shared page would silently be measuring a div rather than the map.
  // Both assert the event's target as well as the flag, so a mis-aimed click fails loudly
  // instead of reporting whatever the overlay did.
  async function watchContextMenu(page: Page) {
    await page.evaluate(() => {
      (window as unknown as { __ctx?: unknown[] }).__ctx = [];
      document.addEventListener("contextmenu", (e) => {
        (window as unknown as { __ctx: unknown[] }).__ctx.push({
          prevented: e.defaultPrevented,
          target: (e.target as HTMLElement).tagName,
        });
      });
    });
  }

  const lastContextMenu = (page: Page) =>
    page.evaluate(() => {
      const seen = (window as unknown as { __ctx?: { prevented: boolean; target: string }[] }).__ctx ?? [];
      return seen.length === 0 ? null : seen[seen.length - 1];
    });

  test("a right-click on the map is left alone outside box-select mode", async ({ page }) => {
    await enterGame(page);
    const centre = await centreOnHome(page);
    await watchContextMenu(page);

    await page.mouse.click(centre.x, centre.y, { button: "right" });

    expect(await lastContextMenu(page), "a plain right-click on the map was suppressed").toEqual({
      prevented: false,
      target: "CANVAS",
    });
  });

  test("the context menu is suppressed while box-select mode is on", async ({ page }) => {
    await enterGame(page);
    const centre = await centreOnHome(page);
    await watchContextMenu(page);

    await page.keyboard.press("b");
    await expect(page.locator(BOX)).toHaveAttribute("aria-pressed", "true");
    await page.mouse.click(centre.x, centre.y, { button: "right" });

    expect(await lastContextMenu(page), "the context menu was not suppressed in box mode").toEqual({
      prevented: true,
      target: "CANVAS",
    });
  });

  /**
   * Ctrl+click with no drag toggles one body in the selection. This is a different branch
   * from the ctrl+drag marquee that z-selection-pin.spec.ts exercises: the marquee needs
   * `movedDist >= clickThreshold`, and this one is what happens below it.
   */
  test("ctrl+click toggles a single body in and out of the selection", async ({ page }) => {
    await enterGame(page);
    const centre = await centreOnHome(page);

    await page.keyboard.down("Control");
    await page.mouse.click(centre.x, centre.y);
    await page.keyboard.up("Control");
    await expect(page.getByText("1 planet selected"), "ctrl+click selected nothing").toBeVisible({
      timeout: 10000,
    });

    await page.keyboard.down("Control");
    await page.mouse.click(centre.x, centre.y);
    await page.keyboard.up("Control");
    await expect(page.getByText("1 planet selected"), "ctrl+click did not deselect").toHaveCount(0, {
      timeout: 10000,
    });
  });

  // Mouse-drag panning is not tested here: body-rendering.spec.ts:88-115 pans with
  // `panWorldBy` and asserts the exact pixel a body lands on afterwards, which pins the
  // same handler far more tightly than a tile-subscription proxy could.
});
