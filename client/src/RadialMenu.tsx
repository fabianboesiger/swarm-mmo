import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { useFocusLayer } from "./focusTrap";
import IconButton from "./IconButton";
import OverlayChip from "./OverlayChip";
import { CAPTION_LINE_H } from "./RadialCaption";
import { safeAreaInsets } from "./safeArea";
import { clampRingCenter, placeItemDetail } from "./radialPlacement";
import { TEXT_COLOR, FONT_FAMILY, CYAN, Z_RADIAL } from "./constants";

const BTN_SIZE = 52;

export interface RadialMenuItem {
  /** Centered icon — typically a Lucide element. */
  icon: React.ReactNode;
  /** Short label curved along the button's lower rim. */
  label?: string;
  /** Straight-text lines for this button, rendered in a chip right next to it, on the
   *  side facing away from the ring. Use these for anything numeric: the curved rim only
   *  stays readable for one short word. Always shown, never hover-gated — the menu is
   *  opened by touch too, and a gate readout the player cannot see on a phone is no
   *  readout. */
  detail?: string[];
  action?: () => void;
  disabled?: boolean;
  active?: boolean;
  /** `data-testid` for the button. Needed where a menu entry is the only route to an
   *  action on some screen size. */
  testId?: string;
  /** The entry the current tutorial quest asks for: drawn with a pulsing ring. */
  highlight?: boolean;
}

export default function RadialMenu({
  items,
  x: rawX,
  y: rawY,
  radius = 72,
  onClose,
  centerLabel,
  label,
}: {
  items: RadialMenuItem[];
  x: number;
  y: number;
  radius?: number;
  onClose: () => void;
  centerLabel?: string;
  /** The menu's name to a screen reader, when there is no `centerLabel` to use. */
  label?: string;
}) {
  const ringEdge = radius + BTN_SIZE / 2 + 8;

  // The menu is a fixed overlay, so its coordinates are viewport-relative and the raw
  // ones can put buttons past an edge. Clamp before laying anything out, so the centre
  // label, the detail chips and the buttons all agree on where the ring is.
  const { x, y } = clampRingCenter(
    rawX,
    rawY,
    ringEdge,
    typeof window === "undefined" ? Infinity : window.innerWidth,
    typeof window === "undefined" ? Infinity : window.innerHeight,
    safeAreaInsets(),
  );

  // A menu to assistive technology: named, its buttons menu items, focus on the first
  // enabled one when it opens, the arrow keys moving round the ring and Tab kept inside.
  // Escape closes it through GameCanvas as before.
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  useFocusLayer(menuRef, true);
  const onMenuKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const buttons = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("button:not([disabled])") ?? [])];
    if (buttons.length === 0) return;
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(i + step + buttons.length) % buttons.length].focus();
  };

  return (
    <div
      ref={menuRef}
      data-testid="radial-menu"
      role="menu"
      aria-label={label ?? centerLabel}
      style={{ position: "fixed", inset: 0, zIndex: Z_RADIAL }}
      onClick={onClose}
      onKeyDown={onMenuKey}
    >
      {centerLabel ? (
        <div
          style={{
            position: "absolute",
            left: x,
            top: y,
            transform: "translate(-50%, -50%)",
            color: TEXT_COLOR,
            fontSize: 12,
            fontWeight: 600,
            fontFamily: FONT_FAMILY,
            whiteSpace: "nowrap",
            pointerEvents: "none",
            textShadow: "0 0 4px rgba(0,0,0,0.8)",
          }}
        >
          {centerLabel}
        </div>
      ) : null}
      {items.map((item, i) => {
        const angle = (i / items.length) * Math.PI * 2 - Math.PI / 2;
        const bx = x + radius * Math.cos(angle);
        const by = y + radius * Math.sin(angle);
        return (
          <React.Fragment key={i}>
          {item.detail?.length ? (
            <ItemDetail id={`${menuId}-d${i}`} lines={item.detail} angle={angle} bx={bx} by={by} />
          ) : null}
          <IconButton
            role={item.active !== undefined ? "menuitemcheckbox" : "menuitem"}
            // The cost or requirement drawn beside the button, read with its name.
            aria-describedby={item.detail?.length ? `${menuId}-d${i}` : undefined}
            icon={item.icon}
            label={item.label}
            active={item.active}
            disabled={item.disabled}
            data-testid={item.testId}
            className={item.highlight ? "quest-highlight" : undefined}
            size={BTN_SIZE}
            onClick={(e) => { e.stopPropagation(); if (item.action) item.action(); }}
            style={{
              position: "absolute",
              left: bx - BTN_SIZE / 2,
              top: by - BTN_SIZE / 2,
            }}
          />
          </React.Fragment>
        );
      })}
    </div>
  );
}

/**
 * One button's detail, placed by `placeItemDetail` beside the button it belongs to. The
 * accent edge faces that button, so the pairing reads even when two chips are close.
 *
 * The unwrapped width steers the fallbacks, and a side chip may be wrapped narrower than
 * that, so it is measured on a hidden unwrapped copy rather than on the chip itself. The
 * measurement runs in a layout effect and so lands before paint.
 */
function ItemDetail({ id, lines, angle, bx, by }: { id: string; lines: string[]; angle: number; bx: number; by: number }) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // No dependency list, for the reason given in RadialCaption: the lines change while the
  // menu stays open (the probe count ticks), and the guard keeps this to one pass.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = measureRef.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    if (w !== size.w || h !== size.h) setSize({ w, h });
  });

  const place = placeItemDetail({
    angle,
    bx,
    by,
    half: BTN_SIZE / 2,
    naturalWidth: size.w,
    height: size.h || lines.length * CAPTION_LINE_H + 8,
    viewportW: typeof window === "undefined" ? Infinity : window.innerWidth,
    viewportH: typeof window === "undefined" ? Infinity : window.innerHeight,
  });

  const accent = `2px solid ${CYAN}`;
  let pos: React.CSSProperties;
  let edge: React.CSSProperties;
  if (place.kind === "side") {
    pos = {
      top: place.y,
      transform: "translateY(-50%)",
      ...(place.dir === "right"
        ? { left: place.anchorX }
        : { right: `calc(100% - ${place.anchorX}px)` }),
    };
    edge = {
      maxWidth: place.maxWidth,
      ...(place.dir === "right" ? { borderLeft: accent, textAlign: "left" } : { borderRight: accent, textAlign: "right" }),
    };
  } else {
    pos = {
      left: place.x,
      top: place.anchorY,
      transform: place.dir === "above" ? "translate(-50%, -100%)" : "translate(-50%, 0)",
    };
    edge = place.dir === "above" ? { borderBottom: accent } : { borderTop: accent };
  }

  const body = lines.map((line, j) => <div key={j}>{line}</div>);
  return (
    <>
      <div
        ref={measureRef}
        aria-hidden
        style={{ position: "absolute", left: 0, top: 0, visibility: "hidden", whiteSpace: "nowrap", pointerEvents: "none" }}
      >
        <OverlayChip>{body}</OverlayChip>
      </div>
      <div id={id} data-testid="radial-detail" style={{ position: "absolute", pointerEvents: "none", ...pos }}>
        <OverlayChip style={edge}>{body}</OverlayChip>
      </div>
    </>
  );
}
