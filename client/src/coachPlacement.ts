// Where a coach mark's card goes relative to the thing it points at. Pure, so the choice of
// side and the clamping are unit tested without a DOM.

export interface Rect { x: number; y: number; w: number; h: number }

export interface CoachPlacement {
  /** Top-left of the card. */
  x: number;
  y: number;
  /** Which side of the card the pointer sits on, facing the target. */
  arrow: "top" | "bottom";
  /** The pointer's horizontal position within the card, from its left edge. */
  arrowX: number;
}

/** Space kept between the card and the target, and between the card and a screen edge. */
export const COACH_GAP = 12;

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Below the target when the card fits there, above it otherwise; horizontally centred on
 * the target and clamped inside `bounds` (the screen minus the HUD). The pointer follows the
 * target's centre even when the card had to move. With `avoid` (something the card must not
 * hide, such as the planet the player is told to drag to), a side that would cover it loses
 * to one that fits and does not.
 */
export function placeCoach(target: Rect, card: { w: number; h: number }, bounds: Rect, avoid?: Rect): CoachPlacement {
  const cx = target.x + target.w / 2;
  const minX = bounds.x + COACH_GAP;
  const maxX = bounds.x + bounds.w - COACH_GAP - card.w;
  const x = Math.max(minX, Math.min(cx - card.w / 2, Math.max(minX, maxX)));
  const below = target.y + target.h + COACH_GAP;
  const above = target.y - COACH_GAP - card.h;
  const fitsBelow = below + card.h <= bounds.y + bounds.h;
  const fitsAbove = above >= bounds.y;
  const hides = (y: number) => avoid !== undefined && overlaps({ x, y, w: card.w, h: card.h }, avoid);
  let arrow: "top" | "bottom" = fitsBelow || !fitsAbove ? "top" : "bottom";
  if (arrow === "top" && hides(below) && fitsAbove && !hides(above)) arrow = "bottom";
  const rawY = arrow === "top" ? below : above;
  const y = Math.max(bounds.y, Math.min(rawY, bounds.y + bounds.h - card.h));
  const arrowX = Math.max(16, Math.min(cx - x, card.w - 16));
  return { x, y, arrow, arrowX };
}
