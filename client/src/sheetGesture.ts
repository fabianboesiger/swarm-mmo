/** What a finished drag on a bottom sheet's handle does. */
export type SheetDragOutcome = "toggle" | "expand" | "collapse" | "close" | "stay";

/** Movement under this many pixels is a tap, not a drag. */
export const SHEET_TAP_SLOP = 6;
/** A release faster than this (px/ms) counts as a flick in its direction. */
const FLICK_VELOCITY = 0.5;

/**
 * Decide what a released drag on the sheet does.
 *
 * @param expanded whether the sheet was at full height when the drag began
 * @param dy finger travel, positive downwards
 * @param velocity release speed in px/ms, positive downwards
 * @param collapsedPx the sheet's height when not expanded
 * @param expandedPx the sheet's height when expanded
 */
export function sheetDragOutcome({ expanded, dy, velocity, collapsedPx, expandedPx }: {
  expanded: boolean;
  dy: number;
  velocity: number;
  collapsedPx: number;
  expandedPx: number;
}): SheetDragOutcome {
  if (Math.abs(dy) < SHEET_TAP_SLOP) return "toggle";
  const flickDown = velocity > FLICK_VELOCITY;
  const flickUp = velocity < -FLICK_VELOCITY;
  // How far below its collapsed height the sheet was let go.
  const startPx = expanded ? expandedPx : collapsedPx;
  const belowCollapsed = dy - (startPx - collapsedPx);

  if (belowCollapsed > collapsedPx / 4 || (!expanded && flickDown)) return "close";
  if (expanded) {
    const travel = expandedPx - collapsedPx;
    return flickDown || dy > travel / 3 ? "collapse" : "stay";
  }
  const travel = expandedPx - collapsedPx;
  return flickUp || -dy > travel / 3 ? "expand" : "stay";
}
