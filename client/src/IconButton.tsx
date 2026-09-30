import React, { forwardRef, useId } from "react";
import { TEXT_COLOR, FONT_FAMILY } from "./constants";

// Shared round-button visual language. Reused by the radial menus (via this
// component) so the idle/active look stays in sync across every icon button.
const ICON_BTN_BG = "rgba(255,255,255,0.08)";
const ICON_BTN_BORDER = "rgba(255,255,255,0.15)";
const ICON_BTN_ACTIVE_BG = "rgba(0,255,200,0.25)";
const ICON_BTN_ACTIVE_BORDER = "rgba(0,255,200,0.6)";

interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Centered glyph — typically a Lucide icon element, e.g. `<Zap size={18} />`. */
  icon: React.ReactNode;
  /** Optional short label, curved along the lower rim. One word; nine characters is
   *  the most that reads cleanly at the default size. */
  label?: string;
  /** On/off state for a toggle. Left undefined by buttons that are not toggles, so
   *  only real toggles report `aria-pressed`. */
  active?: boolean;
  /** Drawn in the active colours without being a toggle: the one button a control
   *  commits with (the dial's Send). Reports no `aria-pressed`. */
  emphasis?: boolean;
  /** Diameter in px. Default fits an 18px icon plus a one-word arc label. */
  size?: number;
}

/**
 * Round button with a centered icon and an optional label that curves along the
 * lower half (SVG textPath). Lucide icons stroke with `currentColor`, so the icon
 * tint follows the button's `color`.
 */
const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, active, emphasis, size = 52, style, disabled, ...rest },
  ref
) {
  const rawId = useId();
  const arcId = `iconbtn-arc-${rawId.replace(/[:]/g, "")}`;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 8; // arc sits just inside the rim
  // Bottom arc, left → right through the bottom (sweep-flag 0) so the label reads
  // upright along the lower rim.
  const arcPath = `M ${cx - r} ${cy} A ${r} ${r} 0 0 0 ${cx + r} ${cy}`;

  return (
    <button
      ref={ref}
      disabled={disabled}
      aria-pressed={active}
      // The label is drawn as curved SVG text, which a screen reader (and a test's
      // role query) does not reliably read as the button's name. A caller's own
      // aria-label or title still wins.
      aria-label={rest["aria-label"] ?? (rest.title ? undefined : label)}
      style={{
        position: "relative",
        width: size,
        height: size,
        borderRadius: "50%",
        background: active || emphasis ? ICON_BTN_ACTIVE_BG : ICON_BTN_BG,
        border: `1px solid ${active || emphasis ? ICON_BTN_ACTIVE_BORDER : ICON_BTN_BORDER}`,
        cursor: disabled ? "default" : "pointer",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        transition: "background 0.15s, border-color 0.15s",
        padding: 0,
        // 0.3 left the rim label unreadable against the canvas; 0.5 still reads as
        // disabled next to a live button.
        opacity: disabled ? 0.5 : 1,
        color: active || emphasis ? "#fff" : "#ccc",
        ...style,
      }}
      {...rest}
    >
      <span
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          // Nudge the icon up so it doesn't collide with the curved label.
          marginBottom: label ? 7 : 0,
        }}
      >
        {icon}
      </span>
      {label ? (
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible" }}
        >
          <path id={arcId} d={arcPath} fill="none" />
          <text
            fontSize={10}
            fontFamily={FONT_FAMILY}
            fontWeight={600}
            letterSpacing="0.2"
            fill={active || emphasis ? "#fff" : TEXT_COLOR}
          >
            <textPath href={`#${arcId}`} startOffset="50%" textAnchor="middle">
              {label}
            </textPath>
          </text>
        </svg>
      ) : null}
    </button>
  );
});

export default IconButton;
