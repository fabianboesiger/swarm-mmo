import { test, expect } from "./helpers/base-test";
import { enterGame, focusPlayer } from "./helpers/test-utils";

// Map-control feedback: Escape backing out of menus and the selection, the confirmation
// line a group action leaves behind, and box-select mode. The pointer feedback drawn
// straight onto the canvas (the group-launch preview, the drop-target ring, the drag
// readout) cannot be asserted from the DOM; the rules that decide what gets drawn are
// covered by src/targeting.test.ts.
//
// The toolbar buttons are round IconButtons whose visible text is a curved rim label, so
// every locator here goes through the title attribute — "Auto" would also match "NoAuto".
const AUTO_UPGRADE = "[title='Enable auto-upgrade on selected planets']";
const BOX = "[data-testid='btn-box']";

/** Centre the camera on the player's home body and open its radial menu. */
async function openHomeMenu(page: import("@playwright/test").Page) {
  await focusPlayer(page);
  await page.waitForTimeout(500);
  const box = (await page.locator("canvas").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** The one detail chip in the open radial menu is closer to `testId`'s button than to any
 *  other button, and overlaps none of them. Before the chip moved next to its button, the
 *  planet menu's Upgrade cost sat under the Give and Auto buttons. */
async function expectBesideItsButton(page: import("@playwright/test").Page, testId: string) {
  const chip = (await page.getByTestId("radial-detail").boundingBox())!;
  const buttons = page.getByTestId("radial-menu").locator("button");
  const centre = (b: { x: number; y: number; width: number; height: number }) => ({
    x: b.x + b.width / 2,
    y: b.y + b.height / 2,
  });
  // Distance from a button's centre to the nearest point of the chip.
  const gap = (b: { x: number; y: number; width: number; height: number }) => {
    const c = centre(b);
    const dx = Math.max(chip.x - c.x, 0, c.x - (chip.x + chip.width));
    const dy = Math.max(chip.y - c.y, 0, c.y - (chip.y + chip.height));
    return Math.hypot(dx, dy);
  };
  const own = (await page.getByTestId(testId).boundingBox())!;
  const ownGap = gap(own);
  for (let i = 0; i < (await buttons.count()); i++) {
    const b = (await buttons.nth(i).boundingBox())!;
    const overlaps =
      b.x < chip.x + chip.width && chip.x < b.x + b.width && b.y < chip.y + chip.height && chip.y < b.y + b.height;
    expect(overlaps, `detail chip overlaps button ${i}`).toBe(false);
    if (b.x === own.x && b.y === own.y) continue;
    expect(gap(b), `button ${i} is closer to the chip than ${testId}`).toBeGreaterThan(ownGap);
  }
}

test.describe("Map controls", () => {
  for (const viewport of [null, { width: 390, height: 844 }]) {
    test(`the upgrade cost sits beside the Upgrade button${viewport ? " on a phone" : ""}`, async ({ page }) => {
      if (viewport) await page.setViewportSize(viewport);
      await enterGame(page);
      await openHomeMenu(page);

      // The rim label fits one word, so the probe cost lives in a detail chip next to its
      // button. A level-1 planet costs 100 probes.
      const chip = page.getByTestId("radial-detail");
      await expect(chip).toHaveCount(1);
      await expect(chip).toContainText(/\/ 100 probes/);
      await expectBesideItsButton(page, "radial-upgrade");
    });
  }

  test("Escape closes the radial menu, then clears the selection", async ({ page }) => {
    await enterGame(page);
    await openHomeMenu(page);

    // The menu is open on the home planet. Escape takes the menu, not the selection.
    const selectButton = page.getByRole("menuitemcheckbox", { name: "Select", exact: true });
    await expect(selectButton).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(selectButton).toHaveCount(0);

    // Select the planet, then Escape again with nothing open clears the selection.
    await openHomeMenu(page);
    await page.getByRole("menuitemcheckbox", { name: "Select", exact: true }).click();
    await expect(page.getByText("1 planet selected")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByText("1 planet selected")).toHaveCount(0);
  });

  test("a group action says what it did", async ({ page }) => {
    await enterGame(page);
    await openHomeMenu(page);
    await page.getByRole("menuitemcheckbox", { name: "Select", exact: true }).click();
    await expect(page.getByText("1 planet selected")).toBeVisible();

    await page.locator(AUTO_UPGRADE).click();
    await expect(page.getByTestId("toast").getByText("Auto-upgrade set on 1 planet.")).toBeVisible();
    // The button now reports itself as on, and its title flips to the off action.
    await expect(page.locator("[title='Disable auto-upgrade on selected planets']"))
      .toHaveAttribute("aria-pressed", "true");

    await page.locator("[title='Disable auto-upgrade on selected planets']").click();
    await expect(page.getByTestId("toast").getByText("Auto-upgrade cleared on 1 planet.")).toBeVisible();
  });

  test("box select mode picks up planets from a drag over empty space", async ({ page }) => {
    await enterGame(page);
    await focusPlayer(page);
    await page.waitForTimeout(500);

    const boxButton = page.locator(BOX);
    await expect(boxButton).toHaveAttribute("aria-pressed", "false");
    await boxButton.click();
    await expect(boxButton).toHaveAttribute("aria-pressed", "true");

    // Drag a rectangle across the viewport. The camera is centred on the home planet, so
    // a box around the centre catches it — a fresh guest owns exactly one planet.
    const canvas = (await page.locator("canvas").boundingBox())!;
    const cx = canvas.x + canvas.width / 2;
    const cy = canvas.y + canvas.height / 2;
    await page.mouse.move(cx - 250, cy - 200);
    await page.mouse.down();
    await page.mouse.move(cx + 250, cy + 200, { steps: 10 });
    await page.mouse.up();
    await expect(page.getByText("1 planet selected")).toBeVisible();

    // A single click on nothing keeps the selection; a double click clears it. The
    // marquee started at this corner, so nothing is under it.
    await page.mouse.click(cx - 250, cy - 200);
    await page.waitForTimeout(600);
    await expect(page.getByText("1 planet selected"), "a single click on empty space in box mode cleared the selection").toBeVisible();
    await page.mouse.dblclick(cx - 250, cy - 200);
    await expect(page.getByText("1 planet selected"), "a double click on empty space in box mode kept the selection").toHaveCount(0);

    // Select again with a box, then Escape clears the selection first and leaves the mode.
    await page.mouse.move(cx - 250, cy - 200);
    await page.mouse.down();
    await page.mouse.move(cx + 250, cy + 200, { steps: 10 });
    await page.mouse.up();
    await expect(page.getByText("1 planet selected")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByText("1 planet selected")).toHaveCount(0);
    await expect(boxButton).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(boxButton).toHaveAttribute("aria-pressed", "false");
  });

  test("the zoom buttons move the camera on a mouse too", async ({ page }) => {
    await enterGame(page);
    // Settle past the entry screen's auto-focus retries (App.tsx re-centres and resets
    // zoom to 1 every 100ms until the home body is found), or an early click here races
    // one of those resets and only some of the clicks below end up counting.
    await focusPlayer(page);
    await page.waitForTimeout(600);

    // Same black-box proof as the touch spec: the default-map button only renders once
    // the camera crosses the zoomed-out grid threshold.
    const defaultMapButton = page.locator('[title="Default map"]');
    await expect(defaultMapButton).toHaveCount(0);
    const zoomOut = page.locator("[title^='Zoom out']");
    for (let i = 0; i < 10; i++) await zoomOut.click();
    await expect(defaultMapButton).toBeVisible();

    const zoomIn = page.locator("[title^='Zoom in']");
    for (let i = 0; i < 10; i++) await zoomIn.click();
    await expect(defaultMapButton).toHaveCount(0);
  });
});
