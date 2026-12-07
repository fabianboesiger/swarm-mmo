/**
 * Screen geometry for driving the game canvas at a chosen zoom: finding a zoom that puts a
 * body on screen and clear of the overlay chrome, and converting a world offset to the
 * screen point it renders at there.
 *
 * Grew out of z-zoomed-out-target.spec.ts, which needed a zoom below
 * ZOOMED_OUT_GRID_THRESHOLD; z-own-sun-target.spec.ts needs the mirror image, a zoom at or
 * above it, so the search is shared and each caller passes the bound it needs.
 */
import { expect, type Locator, type Page } from "@playwright/test";

// Mirrors GRID_UNIT in src/constants.ts.
export const GRID_UNIT = 120;
// Mirrors ZOOMED_OUT_GRID_THRESHOLD in src/constants.ts: the zoom the canvas switches to
// the minimap (grid/square) view at, which is also where hit-testing used to stop.
export const ZOOMED_OUT_GRID_THRESHOLD = 0.12;
// One wheel notch out. Mirrors the 0.9 factor in GameCanvas's wheel handler.
const WHEEL_STEP = 0.9;
// Below this, wheeling stops making progress in floating point. Well past enough notches
// to reach anywhere in a galaxy from its centre.
const ZOOM_FLOOR = 0.0005;

/** The HTML the canvas is covered by, at this project's desktop viewport. Mirrors the box
 *  in z-sun-relay.spec.ts / attack-dial.spec.ts: any of these swallows a click meant for
 *  the canvas underneath it. */
const OVERLAYS = [
  { minX: 0, maxX: 240, minY: 0, maxY: 70 }, // resource bar (and the goal chip while the tutorial runs)
  { minX: 740, maxX: 1280, minY: 0, maxY: 70 }, // navigation
  { minX: 1180, maxX: 1280, minY: 340, maxY: 720 }, // map tools: lines, select, zoom, cursor, shortcuts
  // The selection tray: the "N planets/suns/... selected" readout and its actions, docked
  // bottom centre whenever a selection is live. Generous and centre-anchored rather than
  // measured, since its width varies with which buttons a given selection kind shows.
  { minX: 320, maxX: 960, minY: 560, maxY: 720 },
];
/** How far the dial reaches around the drop point: radius + HIT_BAND in RadialSlider. */
const DIAL_REACH = 128;

export function dialIsPressable(p: { x: number; y: number }, viewport: { width: number; height: number }) {
  // The drop point itself must be canvas, not HUD: a click there would land on the HUD.
  if (OVERLAYS.some((o) => p.x >= o.minX && p.x <= o.maxX && p.y >= o.minY && p.y <= o.maxY)) return false;
  const cx = Math.min(Math.max(p.x, DIAL_REACH), viewport.width - DIAL_REACH);
  const cy = Math.min(Math.max(p.y, DIAL_REACH), viewport.height - DIAL_REACH);
  return OVERLAYS.every(
    (o) =>
      cx + DIAL_REACH < o.minX ||
      cx - DIAL_REACH > o.maxX ||
      cy + DIAL_REACH < o.minY ||
      cy - DIAL_REACH > o.maxY,
  );
}

export async function canvasCentre(page: Page) {
  const box = (await page.locator("canvas").boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Wheel from zoom 1 out to `target`, pointer parked so the world under it stays put.
 *  `target` must be a value the wheel notches themselves land on (see `planZoom`), which is
 *  what makes the screen maths here and the zoom the canvas holds line up. */
export async function zoomOut(page: Page, at: { x: number; y: number }, target: number) {
  await page.mouse.move(at.x, at.y);
  for (let z = 1; z > target; z *= WHEEL_STEP) await page.mouse.wheel(0, 120);
}

/**
 * The largest zoom (i.e. fewest wheel notches, so the least zoomed out) within `range` at
 * which a body offset by `dx, dy` grid units from the camera centre still lands on screen
 * and clear of every overlay. Screen distance from centre shrinks monotonically as the zoom
 * shrinks, so scanning zoom downward from 1 always finds the first (largest) fit within the
 * range, if one exists.
 *
 * `range.below` bounds a search for a zoomed-out (minimap) zoom, skipping every zoom at or
 * above it and continuing to smaller ones. `range.aboveOrEqual` bounds a search for a
 * zoomed-in zoom, stopping the moment the scan would cross below it rather than continuing
 * into the zoomed-out regime. Exactly one of the two is set by any caller — they describe
 * opposite sides of ZOOMED_OUT_GRID_THRESHOLD.
 */
export function planZoom(
  offset: { dx: number; dy: number },
  centre: { x: number; y: number },
  viewport: { width: number; height: number },
  range: { below?: number; aboveOrEqual?: number },
): number | null {
  for (let zoom = 1; zoom > ZOOM_FLOOR; zoom *= WHEEL_STEP) {
    if (range.below !== undefined && zoom >= range.below) continue;
    if (range.aboveOrEqual !== undefined && zoom < range.aboveOrEqual) break;
    const drop = { x: centre.x + offset.dx * GRID_UNIT * zoom, y: centre.y + offset.dy * GRID_UNIT * zoom };
    if (drop.x < 0 || drop.x > viewport.width || drop.y < 0 || drop.y > viewport.height) continue;
    if (!dialIsPressable(drop, viewport)) continue;
    return zoom;
  }
  return null;
}

/** Where a body renders, given the camera centred on `anchor` at `zoom`. */
export function screenOf(
  body: { x: number; y: number },
  anchor: { x: number; y: number },
  centre: { x: number; y: number },
  zoom: number,
) {
  return {
    x: centre.x + (body.x - anchor.x) * GRID_UNIT * zoom,
    y: centre.y + (body.y - anchor.y) * GRID_UNIT * zoom,
  };
}

/**
 * Aim the dial at a detent, the way a finger or a mouse does: pressed with raw mouse events
 * at the tick's own coordinates, since the ticks are drawn in an SVG that takes no pointer
 * events and the overlay above it turns a press on the ring into the value at that angle.
 * Aiming sends nothing; `sendDial` does.
 */
export async function aimDialAt(page: Page, tick: Locator) {
  const box = (await tick.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.up();
}

/** Press the dial's Send, which commits whatever the handle is on. */
export async function sendDial(page: Page) {
  await page.getByTestId("dial-send").click();
}

/**
 * Aim the dial at its last round detent, the full send, and send it.
 *
 * The aim is retried, box included, until the readout shows 100%: the dial mounts at the
 * drop point and settles a frame later, and a press taken from the box measured during
 * that frame lands off the ring, where it aims nothing.
 */
export async function commitFullSend(page: Page) {
  const ticks = page.locator("[data-testid='dial-snap']");
  await expect(ticks.first(), "the dial never opened").toBeVisible();
  // The handle has to be on the full-send mark before Send, since Send commits whatever it
  // is on: a press that missed the ring would otherwise send the dial's opening aim.
  await expect(async () => {
    await aimDialAt(page, ticks.last());
    await expect(page.getByText("100%").first(), "the handle is not on the full send").toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20000 });
  await sendDial(page);
  await expect(ticks.first(), "the dial stayed open after committing").toBeHidden({ timeout: 5000 });
}

/** The single zoomed-out map-mode button, which cycles default -> strategic -> logistics. */
export const MAP_MODE_BUTTON = '[data-testid="btn-map-mode"]';

/** Click the map-mode button until it reports `mode`. The map must already be zoomed out. */
export async function selectMapMode(page: Page, mode: "default" | "strategic" | "logistics") {
  const button = page.locator(MAP_MODE_BUTTON);
  for (let i = 0; i < 3; i++) {
    if ((await button.getAttribute("data-mode")) === mode) return;
    const before = await button.getAttribute("data-mode");
    await button.click();
    await expect(button).not.toHaveAttribute("data-mode", before ?? "");
  }
  await expect(button).toHaveAttribute("data-mode", mode);
}
