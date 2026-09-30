/**
 * The device's safe-area insets in px, for the few placement rules that run in JS rather
 * than CSS (the radial clamps, the edge-pan zone). CSS has `env(safe-area-inset-*)`; script
 * has no direct reading of it, so a hidden probe element carries the four values as padding
 * and is read back through `getComputedStyle`.
 *
 * Read once per viewport change, not per frame: the insets move only when the device
 * rotates or the page goes standalone.
 */
export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

// Cached reading, refreshed on resize. Module state by design: every caller wants the same
// four numbers, and measuring means a style recalculation.
let cached: Insets | null = null;

function measure(): Insets {
  if (typeof document === "undefined") return NO_INSETS;
  const probe = document.createElement("div");
  probe.style.cssText =
    "position:fixed;visibility:hidden;pointer-events:none;" +
    "padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);";
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const insets = {
    top: parseFloat(cs.paddingTop) || 0,
    right: parseFloat(cs.paddingRight) || 0,
    bottom: parseFloat(cs.paddingBottom) || 0,
    left: parseFloat(cs.paddingLeft) || 0,
  };
  probe.remove();
  return insets;
}

if (typeof window !== "undefined") {
  window.addEventListener("resize", () => { cached = null; });
  window.addEventListener("orientationchange", () => { cached = null; });
}

export function safeAreaInsets(): Insets {
  if (cached === null) cached = measure();
  return cached;
}
