import { test, expect, type Page } from "./helpers/base-test";
import { enterGameVerified, querySql, resetModuleState } from "./helpers/test-utils";
import { col } from "./helpers/db";

test.beforeAll(async () => { await resetModuleState(); });

/** Open the User panel and start editing the username. */
async function startRename(page: Page) {
  await page.locator("[title='User menu']").click();
  const panel = page.locator(".side-panel");
  await panel.locator("[title='Edit username']").click();
  const input = panel.getByPlaceholder("username");
  await expect(input).toBeVisible();
  return { panel, input };
}

async function usernameOf(identity: string): Promise<string> {
  const rows = await querySql(`SELECT username FROM player WHERE identity = x'${identity}'`);
  return String(col(rows[0], "username", 0));
}

test.describe("Username", () => {
  test("a rename lands and closes the editor", async ({ page }) => {
    const id = await enterGameVerified(page);
    const name = `n${Date.now().toString(36)}`;

    const { panel, input } = await startRename(page);
    await input.fill(name);
    await input.press("Enter");

    await expect(input).toHaveCount(0, { timeout: 10000 });
    await expect(panel.getByText(name)).toBeVisible();
    expect(await usernameOf(id)).toBe(name);
  });

  test("a taken name is refused in the panel and the editor stays open", async ({ page, browser }) => {
    const taken = `t${Date.now().toString(36)}`;

    // Another account holds the name first.
    const other = await browser.newPage();
    try {
      await enterGameVerified(other);
      const { input } = await startRename(other);
      await input.fill(taken);
      await input.press("Enter");
      await expect(input).toHaveCount(0, { timeout: 10000 });
    } finally {
      await other.close();
    }

    const id = await enterGameVerified(page);
    const before = await usernameOf(id);
    const { panel, input } = await startRename(page);
    await input.fill(taken.toUpperCase());
    await input.press("Enter");

    await expect(panel.getByText("That username is already taken")).toBeVisible({ timeout: 10000 });
    await expect(input).toBeVisible();
    expect(await usernameOf(id)).toBe(before);
  });
});
