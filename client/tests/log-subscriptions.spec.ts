import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, openPanel } from "./helpers/test-utils";
import { LOG_GROUPS, groupId } from "../src/logTypes";

// The Logs panel's subscription list, which is grouped: five collapsible families rather
// than twenty-one switches in a column.
//
// State is asserted off `data-on` rather than off the switch's pixels: the switch draws
// itself with a background colour and a knob offset, which is not something a test can
// read back without asserting on styling that is free to change.

const GROUPS = ["planets", "suns", "blackHoles", "clan", "other"];

/** Open the Logs panel and expand the Subscriptions section. */
async function openSubscriptions(page: Page) {
  await openPanel(page, "logs");
  await page.getByTestId("logs-subscriptions").click();
  await expect(page.getByTestId("log-group-planets")).toBeVisible({ timeout: 5000 });
}

const group = (page: Page, id: string) => page.getByTestId(`log-group-${id}`);
const member = (page: Page, type: string) => page.getByTestId(`log-sub-${type}`);

/**
 * The group header's switch. Clicking the header itself expands the group instead, which
 * is the one thing about this row that needs a separate handle.
 */
const groupSwitch = (page: Page, id: string) => page.getByTestId(`log-group-switch-${id}`);

test.describe("Log subscription groups", () => {
  test.beforeEach(async ({ page }) => {
    await enterGame(page);
  });

  test("shows the five groups, with their log types hidden until a group is opened", async ({ page }) => {
    await openSubscriptions(page);

    for (const id of GROUPS) {
      await expect(group(page, id)).toBeVisible();
    }
    // A collapsed group renders no member rows at all, so every log type starts hidden.
    await expect(member(page, "attacked")).toHaveCount(0);
    await expect(member(page, "sun_lost")).toHaveCount(0);

    // All five planet events are subscribed by default, and the header says so without
    // being opened.
    await expect(group(page, "planets")).toContainText("5/5");
    await expect(group(page, "planets")).toHaveAttribute("data-on", "true");

    await group(page, "planets").click();
    await expect(member(page, "attacked")).toBeVisible();
    await expect(member(page, "sun_lost")).toHaveCount(0); // still a different group
  });

  test("the group switch mutes and restores every log type in the group", async ({ page }) => {
    await openSubscriptions(page);
    await groupSwitch(page, "planets").click();

    await expect(group(page, "planets")).toHaveAttribute("data-on", "false");
    await expect(group(page, "planets")).toContainText("0/5");
    // Only this group: the switch writes its own five types and nothing else.
    await expect(group(page, "suns")).toHaveAttribute("data-on", "true");

    await group(page, "planets").click();
    for (const type of ["attacked", "conquered", "lost", "supported", "incoming"]) {
      await expect(member(page, type)).toHaveAttribute("data-on", "false");
    }

    await groupSwitch(page, "planets").click();
    await expect(group(page, "planets")).toContainText("5/5");
    await expect(member(page, "attacked")).toHaveAttribute("data-on", "true");
  });

  test("one log type back on reads as a partly muted group, not a muted one", async ({ page }) => {
    await openSubscriptions(page);
    await groupSwitch(page, "suns").click();
    await expect(group(page, "suns")).toHaveAttribute("data-on", "false");

    await group(page, "suns").click();
    await member(page, "sun_lost").click();

    await expect(member(page, "sun_lost")).toHaveAttribute("data-on", "true");
    await expect(member(page, "sun_attacked")).toHaveAttribute("data-on", "false");
    // Any member on means the header reads on. The count is what says the rest are muted.
    await expect(group(page, "suns")).toHaveAttribute("data-on", "true");
    await expect(group(page, "suns")).toContainText("1/5");
  });

  test("the setting survives a reload", async ({ page }) => {
    // Derived from the registry rather than written out: this test is about one muted
    // type surviving a reload, and the group's size is incidental to that. Hard-coding it
    // meant adding a clan log type failed here instead of where it would mean something.
    const clanSize = LOG_GROUPS.find((g) => groupId(g) === "clan")!.types.length;
    const oneMuted = `${clanSize - 1}/${clanSize}`;

    await openSubscriptions(page);
    await group(page, "clan").click();
    await member(page, "clan_invite").click();
    await expect(group(page, "clan")).toContainText(oneMuted);

    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 15000 });
    await openSubscriptions(page);

    // Which groups are open is component state and resets. What is muted round-trips
    // through log_preference on the server, so it does not.
    await expect(group(page, "clan")).toContainText(oneMuted);
    await group(page, "clan").click();
    await expect(member(page, "clan_invite")).toHaveAttribute("data-on", "false");
    await expect(member(page, "clan_joined")).toHaveAttribute("data-on", "true");
  });
});
