import React from "react";
import { FONT_FAMILY, SURFACE_BG, SURFACE_BORDER, SURFACE_RADIUS, SURFACE_TEXT } from "./constants";

/**
 * The one floating surface used over the map: the radial-menu caption, the selection
 * readout, the quest panel and the toast. Callers merge `style` over it for position
 * and, where the content is a block of prose rather than a readout, for padding and
 * alignment. `drawOverlayBlock` in GameCanvas draws the same thing on the canvas.
 */
export default function OverlayChip({
  children,
  style,
  testId,
  ariaHidden,
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
  /** `data-testid`, for a chip a test has to find by something other than its prose. */
  testId?: string;
  /** Hide from assistive technology, for a chip whose text is announced separately. */
  ariaHidden?: boolean;
}) {
  return (
    <div
      data-testid={testId}
      aria-hidden={ariaHidden || undefined}
      style={{
        background: SURFACE_BG,
        border: `1px solid ${SURFACE_BORDER}`,
        borderRadius: SURFACE_RADIUS,
        padding: "4px 8px",
        fontFamily: FONT_FAMILY,
        fontSize: 11,
        fontWeight: 500,
        lineHeight: "14px",
        color: SURFACE_TEXT,
        textAlign: "center",
        ...style,
      }}
    >
      {children}
    </div>
  );
}
