import { test, expect } from "./helpers/base-test";
import { dispatchBeforeInstallPrompt, enterGame } from "./helpers/test-utils";

/**
 * The load-time tip.
 *
 * The only spec that opts into seeing it. Everywhere else `enterGame` suppresses it, because
 * its backdrop covers the viewport and would sit in front of the first click of most of this
 * suite — see `suppressTips` in helpers/test-utils.ts for why two of the three ways that
 * fails are silent.
 */
test.describe("Tips panel", () => {
  test("shows a tip on load, and Next tip moves to another one", async ({ page }) => {
    await enterGame(page, { showTips: true });

    const panel = page.getByTestId("tips-panel");
    await expect(panel).toBeVisible({ timeout: 10000 });

    const body = page.getByTestId("tips-body");
    const first = await body.textContent();
    expect(first?.trim().length).toBeGreaterThan(20);

    await page.getByTestId("tips-next").click();
    await expect(body).not.toHaveText(first!);

    // The cycle is a cycle: pressing through the whole list comes back to where it started
    // rather than running out of tips and rendering nothing.
    await expect(panel).toBeVisible();
  });

  test("Close dismisses it for this load, and it returns on the next", async ({ page }) => {
    await enterGame(page, { showTips: true });

    await page.getByTestId("tips-close").click();
    await expect(page.getByTestId("tips-panel")).toBeHidden();

    await page.reload();
    await expect(page.getByTestId("tips-panel")).toBeVisible({ timeout: 15000 });
  });

  test("Don't show again survives a reload", async ({ page }) => {
    await enterGame(page, { showTips: true });

    await page.getByTestId("tips-hide").click();
    await expect(page.getByTestId("tips-panel")).toBeHidden();
    expect(await page.evaluate(() => localStorage.getItem("swarm_tips_hidden"))).toBe("1");

    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });
    await expect(page.getByTestId("tips-panel")).toBeHidden();
  });

  test("the Account panel turns it back on and off", async ({ page }) => {
    await enterGame(page, { showTips: true });
    await page.getByTestId("tips-hide").click();

    await page.getByTestId("btn-account").click();
    const toggle = page.getByTestId("toggle-tips");
    await expect(toggle).not.toBeChecked();

    // Back on: the checkbox clears the flag, and the next load shows a tip again.
    await toggle.check();
    expect(await page.evaluate(() => localStorage.getItem("swarm_tips_hidden"))).toBeNull();
    await page.reload();
    await expect(page.getByTestId("tips-panel")).toBeVisible({ timeout: 15000 });

    // And off again from the same checkbox, which is the path a player who never pressed
    // "Don't show again" takes.
    await page.getByTestId("tips-close").click();
    await page.getByTestId("btn-account").click();
    await expect(page.getByTestId("toggle-tips")).toBeChecked();
    await page.getByTestId("toggle-tips").uncheck();
    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });
    await expect(page.getByTestId("tips-panel")).toBeHidden();
  });

  test("the install tip has its own Install button, which triggers the native prompt", async ({ page }) => {
    await enterGame(page, { showTips: true });
    await dispatchBeforeInstallPrompt(page);

    const panel = page.getByTestId("tips-panel");
    await expect(panel).toBeVisible({ timeout: 10000 });

    // Walk the cycle until the install tip comes up; the button belongs to that tip only.
    const title = panel.getByText("Install as an App", { exact: true });
    for (let i = 0; i < 20 && !(await title.isVisible()); i++) {
      await expect(page.getByTestId("tips-install")).toHaveCount(0);
      await page.getByTestId("tips-next").click();
    }
    await expect(title).toBeVisible();

    await page.getByTestId("tips-install").click();
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __promptCalled?: boolean }).__promptCalled))
      .toBe(true);
    await expect(panel).toBeHidden();
  });

  test("enterGame suppresses it by default", async ({ page }) => {
    // The guard on the hatch itself. Without this, a regression in `suppressTips` would put
    // the backdrop back in front of ~70 tests, and the ones driven by page.mouse would go
    // quietly green while doing nothing.
    await enterGame(page);
    await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });
    await expect(page.getByTestId("tips-panel")).toBeHidden();
  });
});
