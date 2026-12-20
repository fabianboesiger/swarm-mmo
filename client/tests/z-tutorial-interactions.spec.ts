import { test, expect } from "./helpers/base-test";
import { enterGame, callAsOwner, focusPlayer, querySql } from "./helpers/test-utils";
import { col, execSql, identityOf, querySqlAsOwner } from "./helpers/db";
import { onScreen } from "./helpers/onboarding";
import { commitFullSend } from "./helpers/canvas";
import { QUEST_CONQUER_PLANET, QUEST_TAKE_RIM, QUEST_GATHER, QUEST_MULTI_SEND } from "../src/constants";

for (const touch of [false, true]) {
  test.describe(touch ? "tutorial group send on touch" : "tutorial group send with a mouse", () => {
    test.use({ hasTouch: touch, viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 720 } });

    test("selecting a target opens the ring and confirming it completes Send from Many", async ({ page }) => {
      await enterGame(page, { freshIdentity: true, freshPlayer: true });
      const me = await identityOf(page);
      const [homeRow] = await querySql(`SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${me}'`);
      const home = { id: Number(col(homeRow, "planet_id", 0)), x: Number(col(homeRow, "position_x", 1)), y: Number(col(homeRow, "position_y", 2)) };
      expect(await callAsOwner("grant_planets", [me, 3, 1000])).toBe("");
      for (const kind of [QUEST_CONQUER_PLANET, QUEST_TAKE_RIM, QUEST_GATHER]) {
        // The first capture can already have been credited by grant_planets.
        const done = await querySqlAsOwner(`SELECT quest_kind FROM player_quest2 WHERE player_id = x'${me}' AND quest_kind = ${kind}`);
        if (done.length === 0) await execSql(`INSERT INTO player_quest2 (quest_row_id, player_id, quest_kind) VALUES (0, x'${me}', ${kind})`);
      }
      const rows = await querySql(`SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${me}'`);
      const sources = rows.filter((r) => Number(col(r, "planet_id", 0)) !== home.id)
        .map((r) => ({ x: Number(col(r, "position_x", 1)), y: Number(col(r, "position_y", 2)) }));
      expect(sources).toHaveLength(3);
      await focusPlayer(page);
      // Keep every source clear of the HUD, selection tray and map controls.
      await page.mouse.move(195, 300);
      await expect(async () => {
        const spots = await Promise.all(sources.map((p) => onScreen(page, p)));
        const view = page.viewportSize()!;
        if (spots.some((p) => p.x < 45 || p.x > view.width - 85 || p.y < 180 || p.y > view.height - 230)) {
          await page.mouse.wheel(0, 120);
          throw new Error("zooming to fit the source planets");
        }
      }).toPass({ timeout: 10_000 });

      for (const [i, source] of sources.entries()) {
        const at = await onScreen(page, source);
        if (touch) {
          await page.touchscreen.tap(at.x, at.y);
          if (i === 0) await page.getByRole("menuitemcheckbox", { name: "Select", exact: true }).tap();
        } else {
          await page.keyboard.down("Control");
          await page.mouse.click(at.x, at.y);
          await page.keyboard.up("Control");
        }
      }
      await expect(page.getByTestId("selection-tray")).toContainText("3 planets selected");
      const target = await onScreen(page, home);
      if (touch) {
        // An ordinary tap edits the selection. Reinforce is in the long-press menu.
        await page.touchscreen.tap(target.x, target.y);
        await expect(page.getByTestId("selection-tray")).toContainText("4 planets selected");
        await page.waitForTimeout(600);
        await page.touchscreen.tap(target.x, target.y);
        await expect(page.getByTestId("selection-tray")).toContainText("3 planets selected");
        await page.evaluate(async ({ x, y }) => {
          const canvas = document.querySelector("canvas")!;
          const finger = new Touch({ identifier: 1, target: canvas, clientX: x, clientY: y });
          canvas.dispatchEvent(new TouchEvent("touchstart", { touches: [finger], changedTouches: [finger], bubbles: true }));
          await new Promise((resolve) => setTimeout(resolve, 800));
          canvas.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: [finger], bubbles: true }));
        }, target);
        await page.getByTestId("radial-reinforce").tap();
      } else {
        await page.mouse.click(target.x, target.y);
      }
      await expect(page.getByTestId("dial-send")).toBeVisible();
      const completed = () => querySqlAsOwner(`SELECT quest_kind FROM player_quest2 WHERE player_id = x'${me}' AND quest_kind = ${QUEST_MULTI_SEND}`);
      expect(await completed()).toHaveLength(0);
      await commitFullSend(page);
      await expect.poll(completed).toHaveLength(1);
    });
  });
}
