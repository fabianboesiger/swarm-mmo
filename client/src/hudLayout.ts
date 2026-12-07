// Where the HUD sits on each kind of screen, and how much of each edge it takes.
//
// Three layouts, phone portrait first:
// - `portrait`: resources and the goal chip stacked at the top, navigation along the bottom.
// - `landscape`: a phone on its side; resources and goal on one row at the top, navigation as
//   a rail down the right edge.
// - `wide`: tablet and desktop; one row at the top with resources, goal and navigation.
//
// Everything else that floats over the map (map tools, notices, the selection bar, side
// panels, camera framing) places itself off the edges this reports, through the CSS
// variables `applyHudMetrics` sets, so nothing slides under the HUD on any screen.
//
// Pure apart from `applyHudMetrics`, so the numbers are unit tested.
import { space, TOUCH_TARGET } from "./theme";
import { safeAreaInsets, type Insets } from "./safeArea";

export type HudLayout = "portrait" | "landscape" | "wide";

/** The gap between the HUD and a screen edge, and between HUD rows. */
export const HUD_GAP = space(3);
/** Height of the resource row, the goal chip and a top-bar button. */
export const HUD_ROW = TOUCH_TARGET + 8;
/** Height of the bottom navigation bar in portrait, above the home indicator. */
export const HUD_NAV_HEIGHT = 64;
/** Width of the navigation rail in landscape. */
export const HUD_RAIL_WIDTH = 76;

export function hudLayout(phone: boolean, width: number, height: number): HudLayout {
  if (!phone) return "wide";
  return width > height ? "landscape" : "portrait";
}

/** Pixels of each edge the HUD covers, safe-area insets not included (CSS adds them). */
export interface HudMetrics {
  top: number;
  bottom: number;
  right: number;
}

/**
 * The edges the HUD takes in `layout`. `goal` is whether the goal chip is showing; in
 * portrait it is a second row under the resources, everywhere else it shares the row.
 */
export function hudMetrics(layout: HudLayout, goal: boolean): HudMetrics {
  switch (layout) {
    case "portrait":
      return {
        top: HUD_GAP + HUD_ROW + (goal ? space(2) + HUD_ROW : 0),
        bottom: HUD_NAV_HEIGHT,
        right: 0,
      };
    case "landscape":
      return { top: HUD_GAP + HUD_ROW, bottom: 0, right: HUD_RAIL_WIDTH };
    case "wide":
      return { top: HUD_GAP + HUD_ROW, bottom: 0, right: 0 };
  }
}

/** What `applyHudMetrics` last published. It is the only writer of the three variables, so
 *  readers take this instead of `getComputedStyle`, which the map would otherwise call every
 *  frame while it points at an off-screen quest target. Module state on purpose: the root
 *  element's style is a single global too. */
let published: HudMetrics | null = null;

/** Publish the metrics as `--hud-top`, `--hud-bottom` and `--hud-right` on the root. */
export function applyHudMetrics(m: HudMetrics): void {
  if (typeof document === "undefined") return;
  published = { ...m };
  const style = document.documentElement.style;
  style.setProperty("--hud-top", `${m.top}px`);
  style.setProperty("--hud-bottom", `${m.bottom}px`);
  style.setProperty("--hud-right", `${m.right}px`);
}

/** The HUD's edges in screen pixels right now, safe areas not included, for code that cannot
 *  use CSS (the canvas framing a camera, a radial menu clamping its ring). */
export function hudInsetsPx(): HudMetrics {
  if (typeof window === "undefined") return { top: 0, bottom: 0, right: 0 };
  if (published) return { ...published };
  const css = getComputedStyle(document.documentElement);
  const read = (name: string) => parseFloat(css.getPropertyValue(name)) || 0;
  return { top: read("--hud-top"), bottom: read("--hud-bottom"), right: read("--hud-right") };
}

/** The device's safe-area insets with the HUD's edges added: everything a menu or a framed
 *  camera has to stay clear of. */
export function screenInsetsWithHud(): Insets {
  const safe = safeAreaInsets();
  const hud = hudInsetsPx();
  return { top: safe.top + hud.top, right: safe.right + hud.right, bottom: safe.bottom + hud.bottom, left: safe.left };
}
