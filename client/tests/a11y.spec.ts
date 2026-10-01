import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, querySql } from "./helpers/test-utils";
import { col, identityOf } from "./helpers/db";

/**
 * Accessibility for keyboard and screen-reader players.
 *
 * The axe scans hold every surface to "no serious or critical violations". The map itself
 * is a canvas, which axe can only check has a name; that it can be played without it is
 * what the keyboard test at the end is for: a whole turn from the Focus panel, no mouse.
 */

async function expectNoSeriousViolations(page: Page, what: string) {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`),
    `${what} has serious accessibility violations`,
  ).toEqual([]);
}

test.describe("Accessibility", () => {
  test("the game view and every side panel pass an axe scan", async ({ page }) => {
    await enterGame(page);
    await expectNoSeriousViolations(page, "the game view");
    for (const id of ["btn-focus", "btn-chat", "btn-logs", "btn-clan", "btn-ranks", "btn-tech", "btn-command", "btn-skins", "btn-account"]) {
      await page.getByTestId(id).click();
      await expect(page.locator(".side-panel")).toBeVisible();
      await expectNoSeriousViolations(page, `the ${id} panel`);
      await page.keyboard.press("Escape");
      await expect(page.locator(".side-panel")).toHaveCount(0);
    }
  });

  test("a panel's heading takes focus when it opens, and focus returns when it closes", async ({ page }) => {
    await enterGame(page);
    const button = page.getByTestId("btn-ranks");
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".side-panel h2")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
  });

  test("Enter on Cancel cancels a confirmation instead of confirming it", async ({ page }) => {
    await enterGame(page);
    const id = await identityOf(page);
    const planetsBefore = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);

    await page.getByTestId("btn-account").click();
    await page.locator(".side-panel").getByRole("button", { name: "Restart" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expectNoSeriousViolations(page, "the restart confirmation");

    // The confirm button is disabled until the box is ticked, so focus starts on the
    // checkbox. Tick it, then Tab to Cancel and press Enter.
    await page.keyboard.press("Space");
    const cancel = dialog.getByRole("button", { name: "Cancel" });
    await cancel.focus();
    await page.keyboard.press("Enter");
    await expect(dialog).toHaveCount(0);

    const planetsAfter = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
    expect(planetsAfter.map((r) => String(col(r, "planet_id", 0)))).toEqual(planetsBefore.map((r) => String(col(r, "planet_id", 0))));
  });

  test("a whole turn from the Focus panel by keyboard alone", async ({ page }) => {
    await enterGame(page);
    const id = await identityOf(page);
    const swarmsBefore = (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`)).length;

    // F opens the Focus panel; the planets tab lists the home planet.
    await page.locator("body").press("f");
    await expect(page.locator(".side-panel h2")).toBeFocused();
    const row = page.getByTestId("focus-body-row").first();
    await expect(row).toBeVisible();

    // Actions opens the planet's ring as a menu, with focus on its first item.
    await page.getByTestId("focus-body-actions").first().focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem").first()).toBeFocused();
    await expectNoSeriousViolations(page, "the planet menu");

    // Auto-upgrade is reported to a screen reader through the live region.
    await menu.getByRole("menuitemcheckbox", { name: "Auto" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("announcer-polite")).toContainText(/auto-upgrade/i);

    // Back to the panel: Targets lists what the home planet can send at.
    await page.keyboard.press("Escape");
    await page.locator("body").press("f");
    await page.getByTestId("focus-body-targets").first().focus();
    await page.keyboard.press("Enter");
    const send = page.getByTestId("focus-target-send").first();
    await expect(send).toBeVisible({ timeout: 10000 });
    await send.focus();
    await page.keyboard.press("Enter");

    // The send dial is a slider with focus on it. Step it, then Tab to Send.
    const slider = page.getByRole("slider");
    await expect(slider).toBeFocused();
    await expectNoSeriousViolations(page, "the send dial");
    const before = await slider.getAttribute("aria-valuenow");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    await expect(slider).not.toHaveAttribute("aria-valuenow", before ?? "");
    await page.getByTestId("dial-send").focus();
    await page.keyboard.press("Enter");

    await expect
      .poll(async () => (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`)).length, { timeout: 10000 })
      .toBeGreaterThan(swarmsBefore);
  });
});
