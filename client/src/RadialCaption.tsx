/* eslint-disable react-refresh/only-export-components --
   `captionAbove` and `clampCaptionLeft` are this component's own placement rules, split
   out only so they can be tested without a DOM. A separate module for two pure functions
   would hide them. */
import React, { useLayoutEffect, useRef, useState } from "react";
import OverlayChip from "./OverlayChip";

/** Line height of one caption line. Callers size their caption in multiples of it. */
export const CAPTION_LINE_H = 14;
/** Gap between two caption blocks in a menu whose items each carry a detail. */
export const CAPTION_BLOCK_GAP = 6;
/** How close a caption may come to the side of the viewport. */
export const CAPTION_MARGIN = 8;

/**
 * Which side of the ring the caption sits on. Kept pure so the flip is testable
 * without a DOM: `viewportH` is the caller's window height, or Infinity when there
 * is no window (SSR), in which case the preferred side wins.
 *
 * The caption stays on its preferred side unless it does not fit there and does fit
 * on the other one. A caption that fits nowhere stays put rather than flipping into
 * an equally bad position.
 */
export function captionAbove(
  y: number,
  ringEdge: number,
  height: number,
  prefer: "above" | "below",
  viewportH: number,
): boolean {
  const preferAbove = prefer === "above";
  if (!Number.isFinite(viewportH)) return preferAbove;
  const fitsAbove = y - ringEdge >= height;
  const fitsBelow = viewportH - (y + ringEdge) >= height;
  if (preferAbove) return fitsAbove || !fitsBelow;
  return !fitsBelow && fitsAbove;
}

/**
 * Horizontal centre for a caption of `width`, pulled far enough in that it stays inside
 * the viewport. Most captions are `whiteSpace: nowrap`, so on a phone one opened near
 * either side runs off the screen; the ring itself is clamped by `clampRingCenter`, but a
 * caption is wider than the ring it hangs off.
 *
 * A caption too wide to fit at all is centred: it will overflow either way, and
 * symmetrically is the least bad of those.
 */
export function clampCaptionLeft(x: number, width: number, viewportW: number): number {
  if (!Number.isFinite(viewportW) || width <= 0) return x;
  const half = width / 2;
  if (width >= viewportW - 2 * CAPTION_MARGIN) return viewportW / 2;
  return Math.min(viewportW - CAPTION_MARGIN - half, Math.max(CAPTION_MARGIN + half, x));
}

/**
 * The readout that sits clear of a radial control's ring: the menu's item details and
 * the attack dial's intergalactic warning are both this. Drawn on the shared overlay
 * surface, and never a pointer target — a press that lands on it still reaches the
 * control underneath.
 *
 * `height` is supplied rather than measured so the side is decided in the same pass
 * that positions it; measuring would cost a frame in the wrong place. The width has to
 * be measured — it depends on the text and the locale — but the clamp that uses it runs
 * in a layout effect, so it lands before the browser paints and never shows a jump.
 */
export default function RadialCaption({
  x,
  y,
  ringEdge,
  height,
  prefer = "below",
  style,
  children,
  id,
}: {
  x: number;
  y: number;
  /** Distance from the control's centre to the outside of its ring. */
  ringEdge: number;
  /** Rendered height of the caption in px, including its padding. */
  height: number;
  prefer?: "above" | "below";
  style?: React.CSSProperties;
  children: React.ReactNode;
  /** For a control that points at this caption with aria-describedby. */
  id?: string;
}) {
  // Menu coordinates are viewport-relative (the overlay is position: fixed).
  const viewportH = typeof window === "undefined" ? Infinity : window.innerHeight;
  const viewportW = typeof window === "undefined" ? Infinity : window.innerWidth;
  const above = captionAbove(y, ringEdge, height, prefer, viewportH);

  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  // No dependency list: the caption's text changes as the dial moves (the detent name
  // appears and goes), and its width with it. `[width]` — what the lint rule asks for —
  // would be wrong: it re-runs when the measurement changes and not when the text does,
  // which is the opposite of what has to happen. The write is guarded on the value having
  // actually changed, so this settles in one pass rather than looping.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const measured = ref.current?.offsetWidth ?? 0;
    if (measured !== width) setWidth(measured);
  });

  const left = clampCaptionLeft(x, width, viewportW);

  return (
    <div
      ref={ref}
      id={id}
      style={{
        position: "absolute",
        left,
        top: above ? y - ringEdge : y + ringEdge,
        transform: above ? "translate(-50%, -100%)" : "translate(-50%, 0)",
        pointerEvents: "none",
      }}
    >
      <OverlayChip style={{ lineHeight: `${CAPTION_LINE_H}px`, ...style }}>
        {children}
      </OverlayChip>
    </div>
  );
}
