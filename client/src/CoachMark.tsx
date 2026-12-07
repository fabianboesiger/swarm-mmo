import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { placeCoach, type Rect } from "./coachPlacement";
import { screenInsetsWithHud } from "./hudLayout";
import { FONT_FAMILY, FS, PANEL_BG, PANEL_INPUT_BORDER, RADIUS, SHADOW, TEXT_COLOR, TEXT_FAINT, Z_COACH } from "./theme";

/** The map tools column along the right edge: its buttons plus their margin. */
const MAP_TOOLS_W = 76;

/**
 * A card pinned beside something on screen (a HUD control, a planet on the map) that says
 * what to do with it. Used by the first-send guide and the HUD tour. The card places itself
 * with `placeCoach`, below the target when it fits and above it otherwise, with a pointer at
 * the target's centre.
 */
export default function CoachMark({ target, avoid, children, count, actions, testId }: {
  /** Viewport rectangle of the thing pointed at. */
  target: Rect;
  /** Viewport rectangle the card should not cover when another side fits. */
  avoid?: Rect;
  children: ReactNode;
  /** "1 of 4", shown beside the actions. */
  count?: string;
  actions?: ReactNode;
  testId?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 300, h: 120 });
  // No dependency list: the card's text and the target move, and the guard keeps this to
  // one extra pass when the size actually changed.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.offsetWidth !== size.w || el.offsetHeight !== size.h) setSize({ w: el.offsetWidth, h: el.offsetHeight });
  });
  // Clear of the map tools down the right edge and of the HUD.
  const hud = screenInsetsWithHud();
  const bounds = { x: 0, y: hud.top, w: window.innerWidth - hud.right - MAP_TOOLS_W, h: window.innerHeight - hud.top - hud.bottom };
  const place = placeCoach(target, size, bounds, avoid);
  return (
    <div
      ref={ref}
      role="dialog"
      aria-live="polite"
      data-testid={testId}
      style={{
        position: "fixed",
        left: place.x,
        top: place.y,
        width: `min(320px, calc(100vw - ${MAP_TOOLS_W + 24}px))`,
        zIndex: Z_COACH,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: "12px 14px",
        background: PANEL_BG,
        border: `1px solid ${PANEL_INPUT_BORDER}`,
        borderRadius: RADIUS.lg,
        boxShadow: SHADOW,
        color: TEXT_COLOR,
        fontFamily: FONT_FAMILY,
        fontSize: FS.md,
        lineHeight: 1.45,
        // The card points at the map; it does not take it over. A tap on the card's text goes
        // through to the planet under it, and only its own buttons take input.
        pointerEvents: "none",
      }}
    >
      {/* The pointer: a square turned on its corner, its two outer edges drawn so it reads
          as part of the card's outline. */}
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          left: place.arrowX - 7,
          [place.arrow === "top" ? "top" : "bottom"]: -7,
          width: 12,
          height: 12,
          background: PANEL_BG,
          border: `1px solid ${PANEL_INPUT_BORDER}`,
          [place.arrow === "top" ? "borderRight" : "borderLeft"]: "none",
          [place.arrow === "top" ? "borderBottom" : "borderTop"]: "none",
          transform: "rotate(45deg)",
        }}
      />
      <div>{children}</div>
      {(count || actions) && (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {count && <span style={{ marginRight: "auto", color: TEXT_FAINT, fontSize: FS.xs, fontVariantNumeric: "tabular-nums" }}>{count}</span>}
          <span style={{ display: "flex", gap: 8, pointerEvents: "auto" }}>{actions}</span>
        </div>
      )}
    </div>
  );
}
