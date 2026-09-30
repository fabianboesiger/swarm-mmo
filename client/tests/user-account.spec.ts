/**
 * The User panel: identity, the rename control, the tips preference and logging out.
 *
 * The rename tests need a VERIFIED account, not a guest. `UserPanel` gates both the pencil
 * button and the name input on `playerEmail`, so a guest has no way to reach them — the
 * earlier version of this file drove them as a guest behind an `isVisible().catch()` guard,
 * which meant the whole rename assertion was skipped on every run and the test still
 * reported success. Verifying an address first is what makes the control exist.
 */
import { test, expect, type Page } from "./helpers/base-test";
import {
  enterGame,
  resetModuleState,
  querySql,
  mockSendCode,
  verifyEmailViaUi,
} from "./helpers/test-utils";
import { col, identityOf } from "./helpers/db";

test.beforeAll(async () => { await resetModuleState(); });

const openUserPanel = (page: Page) => page.locator("[title='Account']").click();

async function usernameInDb(identity: string): Promise<string> {
  const rows = await querySql(`SELECT username FROM player WHERE identity = x'${identity}'`);
  expect(rows.length, "no player row for this identity").toBe(1);
  return String(col(rows[0], "username", 0));
}

/** Enter, open the panel, and link an address so the account is verified. */
async function enterVerified(page: Page, email: string): Promise<string> {
  await enterGame(page, { freshIdentity: true });
  await mockSendCode(page);
  await openUserPanel(page);
  await page.getByRole("button", { name: "Link email" }).click();
  await verifyEmailViaUi(page, email);
  // The guest warning gives way to the verified controls once the email lands.
  await expect(page.getByRole("button", { name: "Change email" })).toBeVisible({ timeout: 15000 });
  return identityOf(page);
}

test.describe("User panel as a guest", () => {
  test("shows guest status, the impermanence warning and Link email", async ({ page }) => {
    await enterGame(page);
    await openUserPanel(page);

    // The panel is called Account for everyone; the warning is what says this one is a guest.
    await expect(page.locator(".side-panel", { hasText: "Account" })).toBeVisible({ timeout: 10000 });
    await expect(page.getByText(/Guest accounts are not permanent/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Link email" })).toBeVisible();
    // A guest cannot rename: the control is gated on a verified address.
    await expect(page.locator("[title='Edit username']")).toHaveCount(0);
  });

  // The tips toggle is not tested here: tips.spec.ts already drives the whole round trip
  // (hide for good, re-enable from this panel, uncheck again) with the modal on screen,
  // which is the only state where the preference is observable.
});

test.describe("User panel rename, verified", () => {
  test("a new username reaches the server and shows in the panel", async ({ page }) => {
    const id = await enterVerified(page, "rename@test.swarm.game");
    const before = await usernameInDb(id);

    await page.locator("[title='Edit username']").click();
    const input = page.getByPlaceholder("username");
    await expect(input).toBeVisible();
    await input.fill("RenamedPlayer");
    await page.getByRole("button", { name: "OK" }).click();

    await expect.poll(() => usernameInDb(id), { timeout: 10000 }).toBe("RenamedPlayer");
    expect(before, "the fixture already had the target name").not.toBe("RenamedPlayer");
    await expect(page.getByText("RenamedPlayer")).toBeVisible({ timeout: 10000 });
  });

  test("Enter commits the rename, Escape abandons it", async ({ page }) => {
    const id = await enterVerified(page, "keys@test.swarm.game");

    await page.locator("[title='Edit username']").click();
    await page.getByPlaceholder("username").fill("EnterName");
    await page.getByPlaceholder("username").press("Enter");
    await expect.poll(() => usernameInDb(id), { timeout: 10000 }).toBe("EnterName");

    // Escape closes the editor without sending anything.
    await page.locator("[title='Edit username']").click();
    await page.getByPlaceholder("username").fill("EscapedName");
    await page.getByPlaceholder("username").press("Escape");
    await expect(page.getByPlaceholder("username")).toHaveCount(0);
    expect(await usernameInDb(id), "Escape still saved the name").toBe("EnterName");
  });

  test("an empty username is refused in the form and nothing is sent", async ({ page }) => {
    const id = await enterVerified(page, "empty@test.swarm.game");
    const before = await usernameInDb(id);

    await page.locator("[title='Edit username']").click();
    // Whitespace only: `handleSaveName` trims first, so this is the client-side guard.
    await page.getByPlaceholder("username").fill("   ");
    await page.getByRole("button", { name: "OK" }).click();

    await expect(page.getByText("Username must be 1-24 characters")).toBeVisible();
    expect(await usernameInDb(id), "an empty name was saved").toBe(before);
  });
});

test.describe("Logging out", () => {
  test("a guest is warned, and cancelling keeps the session", async ({ page }) => {
    await enterGame(page);
    await openUserPanel(page);

    await page.getByRole("button", { name: /Log out/i }).click();
    // The warning is the point: a guest token is the only route back to the account.
    await expect(page.getByText(/no way back into it without an email/i)).toBeVisible({ timeout: 5000 });
    await page.getByRole("button", { name: /^Cancel$/i }).click();

    expect(
      await page.evaluate(() => localStorage.getItem("spacetimedb_token")),
      "cancelling dropped the token anyway",
    ).toBeTruthy();
    await expect(page.locator("canvas")).toBeVisible();
  });

  test("confirming clears the token and returns to the landing page", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    await openUserPanel(page);

    await page.getByRole("button", { name: /Log out/i }).click();
    await page.getByRole("button", { name: /^Confirm$/i }).click();

    await expect(page.getByTestId("play")).toBeVisible({ timeout: 15000 });
    expect(
      await page.evaluate(() => localStorage.getItem("spacetimedb_token")),
      "the token outlived the log out",
    ).toBeFalsy();
  });
});
