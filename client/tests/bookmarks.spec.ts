import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, focusPlayer, openPanel } from "./helpers/test-utils";

/**
 * Planet bookmarks: one selected planet is bookmarked from the selection tray and listed
 * under Empire > Bookmarks, where it can be renamed, removed, selected without moving the
 * camera, or gone to. Bookmarks live in this browser's storage, so a fresh identity
 * starts with none.
 */

const panel = (page: Page) => page.locator(".side-panel", { hasText: "Bookmarks" });

async function camera(page: Page) {
  return page.evaluate(() => {
    const c = (window as unknown as { __camera?: { x: number; y: number } }).__camera!;
    return { x: c.x, y: c.y };
  });
}

/** Ctrl-clicks the home planet, which sits at the canvas centre after focusing the player. */
async function selectHome(page: Page) {
  await focusPlayer(page);
  const box = (await page.locator("canvas").boundingBox())!;
  await page.keyboard.down("Control");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.keyboard.up("Control");
  await expect(page.getByText("1 planet selected")).toBeVisible({ timeout: 10000 });
}

test.describe("Planet bookmarks", () => {
  test("bookmark, rename, select, go to and remove a planet", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    await selectHome(page);

    const bookmark = page.getByTestId("btn-bookmark");
    await bookmark.click();
    await expect(page.getByTestId("toast")).toContainText("Planet bookmarked");
    await expect(bookmark).toHaveAttribute("title", "Remove this bookmark");

    // Clear the selection and pan away, so the steps below can tell the two buttons apart.
    // Clear is the tray's last button.
    await page.getByTestId("selection-tray").locator("button").last().click();
    await expect(page.getByText("1 planet selected")).toHaveCount(0);
    const home = await camera(page);
    await page.keyboard.down("d");
    await page.waitForTimeout(600);
    await page.keyboard.up("d");
    const away = await camera(page);
    expect(away, "holding D did not pan the map").not.toEqual(home);

    await openPanel(page, "bookmarks");
    const rows = panel(page).getByTestId("bookmark-row");
    await expect(rows).toHaveCount(1);
    await expect(rows.first().getByTestId("bookmark-name")).toHaveText(/^#\d+$/);

    // Escape cancels a rename and leaves the panel open.
    await rows.first().getByTestId("bookmark-rename").click();
    await panel(page).getByTestId("bookmark-rename-input").fill("Discarded");
    await page.keyboard.press("Escape");
    await expect(panel(page).getByTestId("bookmark-rename-input")).toHaveCount(0);
    await expect(panel(page)).toBeVisible();
    await expect(rows.first().getByTestId("bookmark-name")).toHaveText(/^#\d+$/);

    await rows.first().getByTestId("bookmark-rename").click();
    await panel(page).getByTestId("bookmark-rename-input").fill("Capital");
    await panel(page).getByTestId("bookmark-rename-input").press("Enter");
    await expect(rows.first().getByTestId("bookmark-name")).toContainText("Capital");

    // Clicking the name selects the planet and leaves the camera alone.
    await rows.first().getByTestId("bookmark-name").click();
    await expect(page.getByText("1 planet selected")).toBeVisible({ timeout: 10000 });
    expect(await camera(page)).toEqual(away);

    // Go to moves the camera back to the planet.
    await rows.first().getByTestId("bookmark-goto").click();
    await expect.poll(() => camera(page)).toEqual(home);

    await rows.first().getByTestId("bookmark-remove").click();
    await expect(rows).toHaveCount(0);
    await expect(panel(page).getByText("No bookmarks yet", { exact: false })).toBeVisible();
    await expect(page.getByTestId("btn-bookmark")).toHaveAttribute("title", "Bookmark this planet");
  });
});
