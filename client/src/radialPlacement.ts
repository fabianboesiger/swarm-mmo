/**
 * Placement rules for the radial controls, kept pure so they can be tested without a
 * DOM — the same split as `captionAbove` in RadialCaption.
 */

import { CAPTION_MARGIN, clampCaptionLeft } from "./RadialCaption";
import { NO_INSETS, type Insets } from "./safeArea";

/**
 * Pull a ring's centre far enough inside the viewport that the whole ring stays
 * reachable. Returns the centre unchanged when the ring already fits.
 *
 * The radial menu and the attack dial both open at the screen position of the body they
 * act on, which near an edge puts buttons and a chunk of the dial's arc off-screen where
 * no finger can reach them. Moving the centre costs the visual link to the body; leaving
 * it costs the control. On a phone that is not a close call.
 *
 * A ring wider than the viewport cannot fit on either axis. Centring it is the least bad
 * answer — clamping both edges in turn would just land on whichever was applied last.
 */
export function clampRingCenter(
  x: number,
  y: number,
  ringEdge: number,
  viewportW: number,
  viewportH: number,
  insets: Insets = NO_INSETS,
): { x: number; y: number } {
  return {
    x: clampAxis(x, ringEdge, insets.left, viewportW - insets.right),
    y: clampAxis(y, ringEdge, insets.top, viewportH - insets.bottom),
  };
}

/** `v` pulled into [lo + edge, hi - edge], the part of the screen outside the notch, the
 *  rounded corners and the home indicator where a ring of `edge` still fits whole. */
function clampAxis(v: number, edge: number, lo: number, hi: number): number {
  if (!Number.isFinite(hi)) return v;
  if (2 * edge >= hi - lo) return (lo + hi) / 2;
  return Math.min(hi - edge, Math.max(lo + edge, v));
}

/** Gap between a radial button and the detail chip that belongs to it. */
export const DETAIL_GAP = 6;
/** Narrowest a side chip may wrap to before it moves above or below its button instead.
 *  Below this, a black hole's collapse gates wrap to a word per line. */
export const DETAIL_MIN_SIDE_WIDTH = 120;
/** A button whose |cos(angle)| is at least this counts as a left/right button. Only the
 *  buttons at 12 and 6 o'clock (and their near neighbours) fall under it. */
const SIDE_COS = 0.2;

/**
 * Where a radial button's detail chip goes. It sits next to its own button, on the side
 * facing away from the ring, so a menu with its cost readout on the upper-right button
 * never shows that cost under the bottom one.
 *
 * - `side`: left or right of the button, vertically centred on it. `anchorX` is the chip's
 *   inner edge (its left edge on the right, its right edge on the left), and `maxWidth`
 *   is what fits before the viewport edge, which the chip wraps to when narrower than its
 *   natural width.
 * - `vertical`: above or below the button, horizontally centred on `x`. Used for the
 *   buttons at 12 and 6 o'clock, and as the fallback when a side chip would have to wrap
 *   below `DETAIL_MIN_SIDE_WIDTH`.
 *
 * `naturalWidth` is the chip's unwrapped width (0 before it has been measured) and
 * `height` its height; both only steer the fallbacks, never the preferred side.
 */
export type DetailPlacement =
  | { kind: "side"; dir: "left" | "right"; anchorX: number; y: number; maxWidth: number }
  | { kind: "vertical"; dir: "above" | "below"; x: number; anchorY: number };

export function placeItemDetail(p: {
  angle: number;
  bx: number;
  by: number;
  half: number;
  naturalWidth: number;
  height: number;
  viewportW: number;
  viewportH: number;
}): DetailPlacement {
  const cos = Math.cos(p.angle);
  const sin = Math.sin(p.angle);
  const reach = p.half + DETAIL_GAP;

  if (Math.abs(cos) >= SIDE_COS) {
    const dir = cos > 0 ? "right" : "left";
    const anchorX = dir === "right" ? p.bx + reach : p.bx - reach;
    const room = Number.isFinite(p.viewportW)
      ? dir === "right"
        ? p.viewportW - CAPTION_MARGIN - anchorX
        : anchorX - CAPTION_MARGIN
      : Infinity;
    if (room >= Math.min(p.naturalWidth, DETAIL_MIN_SIDE_WIDTH)) {
      return { kind: "side", dir, anchorX, y: p.by, maxWidth: room };
    }
  }

  // Top half goes above, bottom half below. A side button that fell through prefers the
  // same, since the other way points back along the ring at its neighbour (the upper-right
  // Upgrade of a five-item planet menu would cover Auto), and takes the other only when
  // its own has no room. A button exactly at 3 or 9 o'clock counts as bottom half.
  const topHalf = sin < -1e-9;
  let dir: "above" | "below" = topHalf ? "above" : "below";
  // A 12 or 6 o'clock chip centres on its button. A side button's fallback chip instead
  // starts at the button's inner edge and runs outward: centred, it reaches back across
  // the ring and under the neighbouring button.
  let x = p.bx;
  if (Math.abs(cos) >= SIDE_COS) {
    if (Number.isFinite(p.viewportH)) {
      const fitsBelow = p.viewportH - (p.by + reach) >= p.height;
      const fitsAbove = p.by - reach >= p.height;
      if (topHalf) dir = !fitsAbove && fitsBelow ? "below" : "above";
      else dir = !fitsBelow && fitsAbove ? "above" : "below";
    }
    x = cos > 0 ? p.bx - p.half + p.naturalWidth / 2 : p.bx + p.half - p.naturalWidth / 2;
  }
  const anchorY = dir === "above" ? p.by - reach : p.by + reach;
  return { kind: "vertical", dir, x: clampCaptionLeft(x, p.naturalWidth, p.viewportW), anchorY };
}
