import { useEffect, useState } from "react";

/**
 * Width at or below which the layout treats the screen as a phone. Matches the
 * `.side-panel` media query in index.html, which is the one responsive rule that
 * predates this module — the two must agree or a panel goes full-width at a size the
 * rest of the chrome still lays out as wide.
 */
export const PHONE_MAX_WIDTH = 600;
/**
 * A touchscreen this short is a phone on its side: wider than PHONE_MAX_WIDTH, but with no
 * room for the desktop chrome stacked down the right edge. The media query in index.html
 * carries the same pair of numbers.
 */
export const PHONE_LANDSCAPE_MAX_HEIGHT = 500;

/** Whether a viewport gets the phone layout. Pure, for the unit test. */
export function isPhoneLayout(width: number, height: number, coarse: boolean): boolean {
  return width <= PHONE_MAX_WIDTH || (coarse && height <= PHONE_LANDSCAPE_MAX_HEIGHT);
}

/**
 * Touch capability, not screen size. Kept as a plain function rather than a hook
 * because the render loop reads it once inside an effect, where a hook cannot go.
 *
 * Capability never changes for the life of the page, so there is nothing to subscribe
 * to: a mouse plugged into a tablet does not remove the touchscreen.
 */
export function isTouchDevice(): boolean {
  if (typeof window === "undefined") return false;
  return "ontouchstart" in window || navigator.maxTouchPoints > 0;
}

export interface ViewportInfo {
  width: number;
  height: number;
  /** The primary pointer is a finger or stylus rather than a mouse. */
  coarse: boolean;
  /** Small enough that the chrome has to be laid out for a phone: narrow, or a
   *  touchscreen too short for the desktop chrome (a phone in landscape). */
  phone: boolean;
}

function read(): ViewportInfo {
  if (typeof window === "undefined") {
    // SSR renders the marketing pages, never the game shell, so the value only has to
    // be a plausible desktop rather than correct.
    return { width: 1280, height: 800, coarse: false, phone: false };
  }
  // `visualViewport` is the size actually visible: on mobile Safari `innerHeight`
  // includes the area behind the URL bar. Fall back where it is missing.
  const vv = window.visualViewport;
  const width = Math.round(vv?.width ?? window.innerWidth);
  const height = Math.round(vv?.height ?? window.innerHeight);
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  return { width, height, coarse, phone: isPhoneLayout(width, height, coarse) };
}

/**
 * Viewport size plus the two flags the chrome branches on: `phone` decides layout,
 * `coarse` decides gesture behaviour. They are deliberately separate — a touchscreen
 * laptop wants the touch affordances without losing the wide layout, and a phone in
 * landscape wants the reverse of neither.
 */
export function useViewport(): ViewportInfo {
  const [info, setInfo] = useState(read);

  useEffect(() => {
    let frame = 0;
    // The mobile URL bar showing and hiding fires resize continuously, the same reason
    // the canvas resize is coalesced. One rAF per burst is enough for a layout flag.
    const onChange = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setInfo((prev) => {
          const next = read();
          return prev.width === next.width && prev.height === next.height
            && prev.coarse === next.coarse && prev.phone === next.phone
            ? prev
            : next;
        });
      });
    };

    const vv = window.visualViewport;
    vv?.addEventListener("resize", onChange);
    window.addEventListener("resize", onChange);
    window.addEventListener("orientationchange", onChange);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      vv?.removeEventListener("resize", onChange);
      window.removeEventListener("resize", onChange);
      window.removeEventListener("orientationchange", onChange);
    };
  }, []);

  return info;
}
