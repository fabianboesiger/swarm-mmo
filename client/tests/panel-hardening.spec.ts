import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, querySql, suppressTips, openPanel } from "./helpers/test-utils";
import { col, execSql, identityOf, querySqlAsOwner } from "./helpers/db";

/**
 * The panels and dialogs, exercised the way a player reaches them.
 *
 * Three things live here that nothing else covers. `ConfirmDialog` is the last gate in
 * front of every credit spend in the game and had no test at all, keyboard or otherwise.
 * The Restart confirmation is the only destructive action in the UI and its guard is a
 * checkbox that must be ticked before Confirm does anything, which is the kind of check a
 * refactor loosens without noticing. And opening a panel is the cheapest way there is to
 * find out whether its React tree still mounts — `resilience.spec.ts` watches for console
 * errors on the landing screen only, which is the one screen with almost nothing on it.
 *
 * The credit spend is real: this file seeds a verified account with credits and then
 * spends fifty of them on a recolour, because a dialog that cancels correctly but does
 * not commit is the same bug in the other direction.
 *
 * What it cannot reach: anything drawn on the canvas. The radial menus and the selection
 * chip are pixels, and `map-controls.spec.ts` already covers what of that is assertable
 * from the DOM.
 */

/** Mirror of the server's SET_COLOR_COST_CREDITS. */
const SET_COLOR_COST = 50;
const SEEDED_CREDITS = 1000;

/** Every panel the top bar can open, by the title its button carries. */
const PANELS = ["ranks", "clan", "tech", "command", "focus", "skins", "logs", "chat", "account", "help"] as const;

async function creditsOf(identity: string): Promise<number> {
  const rows = await querySqlAsOwner(
    `SELECT credits FROM player_private WHERE identity = x'${identity}'`,
  );
  expect(rows.length, "the player has no private row").toBe(1);
  return Number(col(rows[0], "credits", 0));
}

async function colorOf(identity: string): Promise<number> {
  const rows = await querySql(`SELECT color FROM player WHERE identity = x'${identity}'`);
  expect(rows.length, "the player row vanished").toBe(1);
  return Number(col(rows[0], "color", 0));
}

/** Verify the account and give it a balance, then wait for the panel to see both. */
async function makeSpender(page: Page): Promise<string> {
  const id = await identityOf(page);
  await execSql(`UPDATE player SET verified = true WHERE identity = x'${id}'`);
  await execSql(
    `UPDATE player_private SET credits = ${SEEDED_CREDITS} WHERE identity = x'${id}'`,
  );
  await expect.poll(() => creditsOf(id)).toBe(SEEDED_CREDITS);
  return id;
}

test.describe("Panels", () => {
  test("no panel throws when it opens", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
    });

    await enterGame(page);

    // Eight React trees for the price of one test. A panel that throws on mount renders
    // nothing and takes the overlay with it, which is easy to miss in a suite where every
    // other spec opens one panel and asserts on its contents.
    //
    // Closed with its own close button rather than by clicking the top-bar button again: the open
    // panel sits over that button and intercepts the second click.
    for (const id of PANELS) {
      await openPanel(page, id);
      await expect(page.locator(".side-panel")).toBeVisible({ timeout: 5000 });
      await page.getByTestId("panel-close").click();
      await expect(page.locator(".side-panel")).toHaveCount(0, { timeout: 5000 });
    }

    const critical = errors.filter(
      (e) => !e.includes("ResizeObserver") && !e.includes("Non-Error"),
    );
    expect(critical, `panels logged errors:\n${critical.join("\n")}`).toHaveLength(0);
  });

  test("the clan chat tab tells a clanless player why it is empty", async ({ page }) => {
    await enterGame(page);
    await openPanel(page, "chat");
    await expect(page.locator(".side-panel")).toBeVisible();

    // The tab is always selectable, so the explanation is text a touchscreen can read
    // rather than a hover tooltip; sending stays impossible.
    await page.getByTestId("chat-tab-clan").click();
    await expect(page.locator(".side-panel").getByText("Join a clan to use clan chat")).toBeVisible();
    await expect(page.getByPlaceholder("Message your clan…")).toBeDisabled();
  });

  test("a leaderboard row opens the player it names", async ({ page }) => {
    await enterGame(page);
    const id = await identityOf(page);

    await openPanel(page, "ranks");
    const rows = page.locator(".side-panel table tbody tr");
    await expect(rows.first()).toBeVisible({ timeout: 10000 });

    // The name cell is the click target, not the row.
    const name = await rows.first().locator("td").nth(1).innerText();
    await rows.first().locator("td").nth(1).click();

    await expect(page.locator(".side-panel").getByText("Player", { exact: true })).toBeVisible();
    await expect(page.locator(".side-panel")).toContainText(name.replace(/^\[.*?\]\s*/, ""));

    // planet_count is a cached mirror the server recounts on every ownership change (it
    // lives on player_score, not player — see write_planet_count in lib.rs), and this is
    // the only place a test reads it through the UI rather than out of SQL.
    // Read the count of the player the row names, which is whoever leads the board and
    // not necessarily this one.
    const shown = name.replace(/^\[.*?\]\s*/, "").trim();
    const named = await querySql(`SELECT identity FROM player WHERE username = '${shown.replace(/'/g, "''")}'`);
    const who = named.length === 1 ? String(col(named[0], "identity", 0)).replace(/^0x/, "") : id;
    const rowsForMe = await querySql(
      `SELECT planet_count FROM player_score WHERE identity = x'${who}'`,
    );
    if (named.length === 1 && rowsForMe.length === 1) {
      const count = Number(col(rowsForMe[0], "planet_count", 0));
      await expect(page.locator(".side-panel")).toContainText(
        `Planets: ${count.toLocaleString("en-US")}`,
      );
    }
  });
});

test.describe("Confirmation dialogs", () => {
  test("Escape and the backdrop both cancel a credit spend", async ({ page }) => {
    await enterGame(page);
    const id = await makeSpender(page);

    await openPanel(page, "skins");
    await expect(page.locator(".side-panel")).toBeVisible();

    const startingColor = await colorOf(id);
    const newHue = String((startingColor + 90) % 360);
    await page.getByLabel("Colour hue").fill(newHue);

    const apply = page.getByRole("button", { name: `Apply colour · ${SET_COLOR_COST} credits` });
    await expect(apply).toBeEnabled();

    const confirm = page.getByRole("button", { name: "Confirm" });

    // Escape.
    await apply.click();
    await expect(confirm).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(confirm).toHaveCount(0);

    // Backdrop. The dialog stops propagation on its own box, so anything on the overlay
    // around it cancels — and the far corner of the screen is on the overlay, which is the
    // part worth asserting. Most callers render this dialog inside a SidePanel, and a
    // SidePanel sets a `transform` for its slide-in; a transformed ancestor is the
    // containing block for `position: fixed`, so before the dialog was portalled out of
    // that subtree the backdrop covered the 400px panel and nothing else. A click here
    // did nothing, and the map underneath a confirmation stayed live.
    await apply.click();
    await expect(confirm).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(confirm).toHaveCount(0);

    // Neither route may have spent anything, and neither may have applied the colour.
    expect(await creditsOf(id)).toBe(SEEDED_CREDITS);
    expect(await colorOf(id)).toBe(startingColor);
  });

  test("Enter confirms a credit spend and the balance moves once", async ({ page }) => {
    await enterGame(page);
    const id = await makeSpender(page);

    await openPanel(page, "skins");
    await expect(page.locator(".side-panel")).toBeVisible();

    const startingColor = await colorOf(id);
    const newHue = (startingColor + 120) % 360;
    await page.getByLabel("Colour hue").fill(String(newHue));

    await page.getByRole("button", { name: `Apply colour · ${SET_COLOR_COST} credits` }).click();
    await expect(page.getByRole("button", { name: "Confirm" })).toBeVisible();
    await page.keyboard.press("Enter");

    await expect.poll(() => colorOf(id)).toBe(newHue);

    // Exactly one charge. Confirming is the only place in the game that spends credits
    // without a second chance, so the count matters as much as the fact.
    expect(await creditsOf(id)).toBe(SEEDED_CREDITS - SET_COLOR_COST);

    // And the dialog is gone. Clicking Apply leaves that button focused, so unless the
    // handler suppresses the keystroke's default action the same Enter both confirms and
    // re-activates the focused button, putting a second dialog on screen and making a
    // successful spend look like a failed one.
    await expect(page.getByRole("button", { name: "Confirm" })).toHaveCount(0);
  });

  test("dismissing a dialog does not also reach the map behind it", async ({ page }) => {
    await enterGame(page);
    await makeSpender(page);

    // Box-select mode is the cheapest observable piece of map state there is: it survives
    // a panel opening and closing, and it is the last thing GameCanvas's Escape handler
    // backs out of, so it only changes if that handler ran.
    const boxToggle = page.getByTestId("btn-box");
    await boxToggle.click();
    await expect(boxToggle).toHaveAttribute("aria-pressed", "true");

    await openPanel(page, "skins");
    const startingColor = await colorOf(await identityOf(page));
    await page.getByLabel("Colour hue").fill(String((startingColor + 45) % 360));
    await page.getByRole("button", { name: `Apply colour · ${SET_COLOR_COST} credits` }).click();
    await expect(page.getByRole("button", { name: "Confirm" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Confirm" })).toHaveCount(0);

    await page.locator(".side-panel button[aria-label='Close']").click();

    // GameCanvas listens for Escape on window and treats it as "back out one layer": close
    // the open menu, else clear the selection, else leave box-select. It cannot see that a
    // panel opened a dialog, so before the dialog started claiming the key, cancelling a
    // spend also silently undid whatever the player had set up on the map.
    await expect(boxToggle).toHaveAttribute("aria-pressed", "true");
  });

  test("the restart confirmation only enables once its checkbox is ticked", async ({ page }) => {
    await enterGame(page);
    const id = await identityOf(page);

    await page.locator("[title='Account']").click();
    await page.getByRole("button", { name: "Restart" }).click();

    const checkbox = page.getByLabel("I understand this cannot be undone.");
    const confirm = page.getByRole("button", { name: "Confirm restart" });
    await expect(checkbox).toBeVisible();
    await expect(confirm).toBeDisabled();

    // Checking and clearing the box toggles the gate both ways. Nothing besides the
    // checkbox may arm the only destructive button in the game.
    await checkbox.check();
    await expect(confirm).toBeEnabled();
    await checkbox.uncheck();
    await expect(confirm).toBeDisabled();
    await checkbox.check();
    await expect(confirm).toBeEnabled();

    // Escape backs out of the whole confirmation. Deliberately not confirmed here: this
    // spec shares its world with every spec that follows, and z-lifecycle owns the
    // restart itself.
    await page.keyboard.press("Escape");
    await expect(confirm).toHaveCount(0);

    const rows = await querySql(`SELECT eliminated FROM player WHERE identity = x'${id}'`);
    expect(rows.length).toBe(1);
    expect(col(rows[0], "eliminated", 0), "the player was restarted anyway").toBe(false);
  });
});

test.describe("Entry URLs", () => {
  for (const status of ["success", "cancelled"]) {
    test(`a ?purchase=${status} return is stripped from the URL`, async ({ page }) => {
      // Stripe sends the player back to one of these two, and the app rewrites the URL so a
      // reload or a bookmark does not replay it. Nothing tested the rewrite, or that the
      // game still starts with a query string attached.
      await page.addInitScript(() => {
        (window as unknown as { __testFingerprint?: string }).__testFingerprint =
          "test" + Math.floor(Math.random() * 1e15).toString(16).padStart(28, "0").slice(0, 28);
      });
      await suppressTips(page);
      await page.goto(`/?purchase=${status}`);

      const playBtn = page.getByRole("button", { name: "PLAY" });
      if (await playBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
        await playBtn.click();
      }
      await expect(page.locator("canvas")).toBeVisible({ timeout: 20000 });

      await expect.poll(() => new URL(page.url()).search).toBe("");
    });
  }
});
