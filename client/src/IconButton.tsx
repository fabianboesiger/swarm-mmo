import React, { forwardRef } from "react";
import {
  ACCENT, ACCENT_INK, ACCENT_SOFT, FONT_FAMILY, FS, PANEL_BORDER, PANEL_INPUT_BORDER, RADIUS,
  SHADOW, SURFACE_BG, TEXT_MUTED, TEXT_COLOR, TOUCH_TARGET,
} from "./theme";

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Centered glyph, typically a Lucide icon element, e.g. `<Zap size={18} />`. */
  icon: React.ReactNode;
  /** Short label, one word, set upright under the icon. RIM_MAX_CHARS in i18n/limits.ts is
   *  the budget a translation has to fit. */
  label?: string;
  /** On/off state for a toggle. Left undefined by buttons that are not toggles, so only
   *  real toggles report `aria-pressed`. */
  active?: boolean;
  /** The one button a control commits with: a solid accent fill. Reports no
   *  `aria-pressed`. */
  emphasis?: boolean;
  /**
   * `tile` (default): icon over label, for controls stacked in a column or a bar (the map
   * tools, the navigation rail and bottom bar). Without a label it is a 44 px square.
   * `inline`: icon beside label, 44 px tall, for controls in a horizontal row (the wide top
   * bar, the selection bar). `round`: a circle with the label on a small plate under it,
   * for the menus that ring a body on the map.
   */
  shape?: "tile" | "inline" | "round";
  /** `round` only: the circle's diameter in px. */
  size?: number;
  /** Sits in a bar that is already a surface (the rail, the bottom navigation): no fill or
   *  border of its own until it is active. */
  bare?: boolean;
  /** Drawn over the button's top-right corner, e.g. an unread dot. */
  badge?: React.ReactNode;
  /** A number drawn as a pill over the button's top-right corner, e.g. how many planets are idle. */
  count?: string;
}

/**
 * The icon button. Lucide icons stroke with `currentColor`, so the icon follows the
 * button's text colour. Hover and pressed tints come from the global stylesheet (`.hud`).
 */
const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, active, emphasis, shape = "tile", size = 56, bare, badge, count, style, disabled, className, ...rest },
  ref
) {
  const on = active || emphasis;
  const colours: React.CSSProperties = {
    background: emphasis ? ACCENT : active ? ACCENT_SOFT : bare ? "transparent" : SURFACE_BG,
    borderColor: on ? ACCENT : bare ? "transparent" : shape === "round" ? PANEL_INPUT_BORDER : PANEL_BORDER,
    color: emphasis ? ACCENT_INK : active ? ACCENT : TEXT_MUTED,
  };
  const base: React.CSSProperties = {
    position: "relative",
    borderWidth: 1,
    borderStyle: "solid",
    cursor: disabled ? "default" : "pointer",
    display: "flex",
    flexDirection: shape === "inline" ? "row" : "column",
    alignItems: "center",
    justifyContent: "center",
    gap: shape === "inline" ? 6 : 3,
    padding: 0,
    fontFamily: FONT_FAMILY,
    transition: "background 0.15s, border-color 0.15s",
    // 0.5 still reads as disabled next to a live button without losing the label.
    opacity: disabled ? 0.5 : 1,
    flexShrink: 0,
    ...colours,
  };
  const shapeStyle: React.CSSProperties = shape === "round"
    ? { width: size, height: size, borderRadius: "50%", boxShadow: SHADOW }
    : !label
      ? { width: TOUCH_TARGET, height: TOUCH_TARGET, borderRadius: RADIUS.md }
      : shape === "inline"
        ? { height: TOUCH_TARGET, padding: "0 12px", borderRadius: RADIUS.md, whiteSpace: "nowrap" }
        : { minWidth: 52, height: 52, padding: "0 8px", borderRadius: RADIUS.md };

  return (
    <button
      ref={ref}
      disabled={disabled}
      className={["hud", className].filter(Boolean).join(" ")}
      // A toggle's on/off state, in the attribute its role allows: `aria-checked` for a
      // menu item that toggles, nothing for another menu item, `aria-pressed` for a plain
      // toggle button.
      {...(rest.role === "menuitemcheckbox"
        ? { "aria-checked": active ?? false }
        : rest.role
          ? {}
          : { "aria-pressed": active })}
      // A caller's own aria-label first, then the title, which is the fuller wording
      // ("Leaderboard" where the button says "Ranks"), then the label.
      aria-label={rest["aria-label"] ?? rest.title ?? label}
      style={{ ...base, ...shapeStyle, ...style }}
      {...rest}
    >
      <span aria-hidden="true" style={{ display: "flex", lineHeight: 0 }}>{icon}</span>
      {label && shape !== "round" && (
        <span aria-hidden="true" style={{ fontSize: shape === "inline" ? FS.sm : FS.xs, fontWeight: 500, lineHeight: 1, whiteSpace: "nowrap" }}>
          {label}
        </span>
      )}
      {badge}
      {count !== undefined && (
        <span
          style={{
            position: "absolute",
            top: -6,
            right: -6,
            minWidth: 20,
            padding: "2px 5px",
            borderRadius: RADIUS.pill,
            background: ACCENT,
            color: ACCENT_INK,
            fontSize: FS.xs,
            fontWeight: 600,
            lineHeight: 1.25,
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          {count}
        </span>
      )}
      {label && shape === "round" && (
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            top: "100%",
            left: "50%",
            transform: "translate(-50%, 4px)",
            padding: "2px 6px",
            borderRadius: RADIUS.sm,
            background: SURFACE_BG,
            color: on ? ACCENT : TEXT_COLOR,
            fontSize: FS.xs,
            fontWeight: 600,
            lineHeight: 1.25,
            // Two lines at most for a long word pair ("Auto-upgrade"), centred, so a plate
            // never reaches the next item round the ring.
            width: "max-content",
            maxWidth: 84,
            textAlign: "center",
            pointerEvents: "none",
          }}
        >
          {label}
        </span>
      )}
    </button>
  );
});

export default IconButton;
