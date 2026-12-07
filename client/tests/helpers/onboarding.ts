// Shared by the onboarding specs on every device: where the first quest's two planets are
// on screen, and the checks every HUD control is held to.
import { expect, type Page } from "@playwright/test";
import { querySql } from "./test-utils";
import { col } from "./db";
import { GRID_UNIT } from "./canvas";

/** The first quest's marked pair, as the map's `__questGuide` hook reports it: the player's
 *  planet to send from and the neutral planet to take. Grid coordinates. */
export async function firstQuestPair(page: Page): Promise<{ source: { x: number; y: number }; target: { x: number; y: number } }> {
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __questGuide?: { sourceId: string | null } }).__questGuide?.sourceId ?? null), { timeout: 15_000 })
    .not.toBeNull();
  const guide = await page.evaluate(() => (window as unknown as { __questGuide: { id: string; sourceId: string } }).__questGuide);
  const at = async (id: string) => {
    const rows = await querySql(`SELECT position_x, position_y FROM planet WHERE planet_id = ${id}`);
    return { x: Number(col(rows[0], "position_x", 0)), y: Number(col(rows[0], "position_y", 1)) };
  };
  return { source: await at(guide.sourceId), target: await at(guide.id) };
}

/** Where grid cell (gx, gy) is on screen right now, from the canvas's `__camera` hook. */
export async function onScreen(page: Page, p: { x: number; y: number }): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ({ gx, gy, unit }) => {
      const cam = (window as unknown as { __camera: { x: number; y: number; zoom: number } }).__camera;
      return { x: window.innerWidth / 2 + (gx * unit - cam.x) * cam.zoom, y: window.innerHeight / 2 + (gy * unit - cam.y) * cam.zoom };
    },
    { gx: p.x, gy: p.y, unit: GRID_UNIT },
  );
}

/** Every visible button and link in the HUD, the map tools and any open panel, sheet or
 *  bar, that is smaller than 44 px either way. Text links inside running prose
 *  (`.inline-link`) are exempt, as they are in the global stylesheet. */
export async function undersizedControls(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const roots = document.querySelectorAll("nav, .hud, .map-tools, .side-panel, [data-testid='dial-actions'], [data-testid='select-bar']");
    const seen = new Set<Element>();
    for (const root of roots) {
      const controls = root.matches("button, a") ? [root] : [...root.querySelectorAll("button, a, [role='tab']")];
      for (const el of controls) {
        if (seen.has(el) || el.classList.contains("inline-link")) continue;
        seen.add(el);
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        if (r.width === 0 || r.height === 0 || style.visibility === "hidden") continue;
        if (r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) continue;
        if (r.width < 43.5 || r.height < 43.5) {
          const name = el.getAttribute("data-testid") ?? el.getAttribute("aria-label") ?? el.textContent?.trim().slice(0, 30) ?? el.tagName;
          out.push(`${name}: ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
      }
    }
    return out;
  });
}

/** Every text in the HUD whose computed size is under 12 px. */
export async function undersizedText(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const root of document.querySelectorAll("nav, .hud, .map-tools, .side-panel")) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const text = n.textContent?.trim();
        const el = n.parentElement;
        if (!text || !el || el.closest(".sr-only")) continue;
        const size = parseFloat(getComputedStyle(el).fontSize);
        if (size < 12) out.push(`${text.slice(0, 30)}: ${size}px`);
      }
    }
    return out;
  });
}
