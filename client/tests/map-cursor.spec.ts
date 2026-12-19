import { test, expect, type Page } from "./helpers/base-test";
import { enterGame as enterGameSeeded, focusPlayer, querySql, settleTutorialToasts } from "./helpers/test-utils";
import { identityOf } from "./helpers/db";
import { canvasCentre } from "./helpers/canvas";

/**
 * The map cursor: a mode in which the arrow keys step from body to body and each body is
 * read aloud through the polite live region and shown in a caption under the map. A blind
 * player reaches it with M or Tab, a sighted one also with the Cursor button.
 */

const polite = (page: Page) => page.getByTestId("announcer-polite");

/** Every spec here listens to the polite region, so the tutorial's own toasts go first. */
async function enterGame(page: Page) {
  await enterGameSeeded(page);
  await settleTutorialToasts(page);
}
const caption = (page: Page) => page.getByTestId("cursor-caption");
const button = (page: Page) => page.getByTestId("btn-cursor");

const STEP = /^(north|south|east|west|north-east|north-west|south-east|south-west), \d+ cells?: /;

async function cursorOn(page: Page) {
  await page.locator("body").press("m");
  await expect(button(page)).toHaveAttribute("aria-pressed", "true");
  await expect(polite(page)).toContainText("Map cursor on.");
}

/** Press arrow keys round the compass until the reading matches, as the area loads. */
async function walkUntil(page: Page, want: (said: string) => boolean) {
  await expect(async () => {
    for (const key of ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"]) {
      await page.keyboard.press(key);
      if (want((await polite(page).textContent()) ?? "")) return;
    }
    throw new Error("no matching body yet");
  }).toPass({ timeout: 20000 });
}

test.describe("Map cursor", () => {
  test("M and the Cursor button switch the mode on and off", async ({ page }) => {
    await enterGame(page);
    await expect(button(page)).toHaveAttribute("aria-pressed", "false");

    await cursorOn(page);
    await expect(page.getByRole("application")).toBeFocused();
    await expect(caption(page)).toBeVisible();

    await page.keyboard.press("m");
    await expect(button(page)).toHaveAttribute("aria-pressed", "false");
    await expect(polite(page)).toContainText("Map cursor off.");
    await expect(caption(page)).toHaveCount(0);

    await button(page).click();
    await expect(button(page)).toHaveAttribute("aria-pressed", "true");
    await expect(caption(page)).toBeVisible();
    await button(page).click();
    await expect(button(page)).toHaveAttribute("aria-pressed", "false");
  });

  test("the mode is remembered across a reload", async ({ page }) => {
    await enterGame(page);
    await cursorOn(page);
    await page.reload();
    await expect(button(page)).toHaveAttribute("aria-pressed", "true", { timeout: 20000 });
    await button(page).click();
  });

  test("arrow keys step and show what they read; WASD still pans without stepping", async ({ page }) => {
    await enterGame(page);
    await cursorOn(page);
    await page.keyboard.press("Home");
    await expect(polite(page)).toContainText("your planet");

    await walkUntil(page, (said) => STEP.test(said));
    const said = (await polite(page).textContent()) ?? "";
    await expect(caption(page)).toHaveText(said);

    for (const key of ["w", "a", "s", "d"]) await page.keyboard.press(key);
    await expect(polite(page)).toHaveText(said);

    await page.keyboard.press("r");
    await expect(caption(page)).toContainText(/Within \d+ cells/);
    await page.keyboard.press("l");
    await expect(caption(page)).toContainText(/[Gg]alaxy \d+/);
  });

  test("Space selects the home planet, and Enter on a neutral planet sends the selection", async ({ page }) => {
    await enterGame(page);
    const id = await identityOf(page);
    const swarmsBefore = (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`)).length;
    await cursorOn(page);

    await page.keyboard.press("Home");
    await expect(polite(page)).toContainText("your planet");
    await page.keyboard.press(" ");
    await expect(polite(page)).toHaveText("1 selected");

    await walkUntil(page, (said) => /neutral planet/.test(said) && /A send takes/.test(said));
    await page.keyboard.press("Enter");
    const slider = page.getByRole("slider");
    await expect(slider).toBeFocused();
    await page.keyboard.press("End");
    await page.getByTestId("dial-send").focus();
    await page.keyboard.press("Enter");

    await expect
      .poll(async () => (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`)).length, { timeout: 10000 })
      .toBeGreaterThan(swarmsBefore);
  });

  test("Escape backs out of the menu, then the selection, then the mode", async ({ page }) => {
    await enterGame(page);
    await cursorOn(page);
    await page.keyboard.press("Home");
    await page.keyboard.press(" ");
    await expect(page.getByText("1 planet selected")).toBeVisible();

    // With only the planet itself selected, Enter on it opens its ring rather than sending.
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(button(page)).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(page.getByText("1 planet selected")).toHaveCount(0);
    await expect(button(page)).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(button(page)).toHaveAttribute("aria-pressed", "false");
  });

  test("with the mode off, a click does not start it and arrow keys do not step", async ({ page }) => {
    await enterGame(page);
    const box = (await page.getByRole("application").boundingBox())!;
    await page.mouse.click(box.x + 40, box.y + box.height - 40);
    await expect(page.getByRole("application")).not.toBeFocused();
    await expect(button(page)).toHaveAttribute("aria-pressed", "false");
    await page.keyboard.press("ArrowRight");
    await expect(polite(page)).not.toContainText(/cells?: /);
  });

  test("arrow keys inside a panel's tabs move between tabs, not the cursor", async ({ page }) => {
    await enterGame(page);
    await cursorOn(page);
    await page.keyboard.press("Home");
    // Home's own reading has to land before it is taken as the baseline.
    await expect(polite(page)).not.toHaveText("Map cursor on.");
    const said = (await polite(page).textContent()) ?? "";

    await page.getByTestId("btn-ranks").click();
    const tabs = page.locator(".side-panel").getByRole("tab");
    await tabs.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(tabs.nth(1)).toBeFocused();
    await expect(polite(page)).toHaveText(said);
  });
});

test.describe("Arrow keys in the planet ring", () => {
  test("move between the ring's items without panning the map", async ({ page }) => {
    await enterGame(page);
    await focusPlayer(page);
    const centre = await canvasCentre(page);
    await page.mouse.click(centre.x, centre.y);
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    const items = menu.getByRole("menuitem");
    await expect(items.first()).toBeFocused();

    // Held, not tapped: a held arrow key is what pans the camera.
    await page.keyboard.down("ArrowRight");
    await page.waitForTimeout(600);
    await page.keyboard.up("ArrowRight");
    await expect(items.first()).not.toBeFocused();

    // Had the camera moved, the home planet would no longer be under the centre of the map
    // and a click there would open nothing.
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await page.mouse.click(centre.x, centre.y);
    await expect(menu).toBeVisible();
  });
});
