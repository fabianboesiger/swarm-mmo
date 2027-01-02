// Camera arithmetic for the cinematic camera: framing a box, and flying smoothly from one
// framing to another. Pure, so the motion itself is unit-tested (cinematic.test.ts).
//
// A `Framing` is the map's own camera shape (panZoom.ts `Camera`): the world point at the
// centre of the frame and the zoom, `screen = (world - centre) * zoom + frameCentre`.
import type { Camera } from "../panZoom";

export type Framing = Camera;

/** The zoom range a cinematic shot uses. Tighter than the map's own: closer than this the
 *  bodies fill the frame, further out the galaxy reads as dots. */
export const SHOT_MIN_ZOOM = 0.05;
export const SHOT_MAX_ZOOM = 1.6;

export function clampShotZoom(z: number): number {
  return Math.min(SHOT_MAX_ZOOM, Math.max(SHOT_MIN_ZOOM, z));
}

/**
 * The framing that shows the world box `[x0, x1] x [y0, y1]` inside a frame of `viewW` by
 * `viewH` screen pixels, with `margin` (>= 1) of room around it. Clamped to the shot range.
 */
export function frameBox(
  x0: number, y0: number, x1: number, y1: number,
  viewW: number, viewH: number, margin: number,
): Framing {
  if (!(viewW > 0 && viewH > 0)) throw new Error(`bad view ${viewW}x${viewH}`);
  const w = Math.max(1, Math.abs(x1 - x0)) * margin;
  const h = Math.max(1, Math.abs(y1 - y0)) * margin;
  return {
    x: (x0 + x1) / 2,
    y: (y0 + y1) / 2,
    zoom: clampShotZoom(Math.min(viewW / w, viewH / h)),
  };
}

/** Smoothstep: slow out, slow in. */
export function ease(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

// The curvature of the zoom-out/zoom-in arc, as in van Wijk and Nuij, "Smooth and efficient
// zooming and panning" (2003). Higher zooms out further on a long flight.
const RHO = 1.4;

/** A flight between two framings, in a frame of width `viewW`. */
export interface Flight {
  /** The framing at `t` in [0, 1] (unclamped input is clamped). */
  at(t: number): Framing;
  /** Length of the path in the paper's units, which sets how long the flight takes. */
  length: number;
}

/**
 * The optimal zoom-and-pan path from `a` to `b`: on a long move it zooms out, pans and zooms
 * back in, so the eye never loses its bearings; on a short one it is a plain pan and zoom.
 * The same construction d3's interpolateZoom uses, in terms of visible width `viewW / zoom`.
 */
export function flight(a: Framing, b: Framing, viewW: number): Flight {
  const w0 = viewW / a.zoom;
  const w1 = viewW / b.zoom;
  const dx = b.x - a.x, dy = b.y - a.y;
  const d2 = dx * dx + dy * dy;
  const rho2 = RHO * RHO, rho4 = rho2 * rho2;

  if (d2 < 1e-6) {
    // Pure zoom.
    const S = Math.log(w1 / w0) / RHO;
    return {
      length: Math.abs(S),
      at(t) {
        const s = Math.min(1, Math.max(0, t));
        return { x: a.x + dx * s, y: a.y + dy * s, zoom: viewW / (w0 * Math.exp(RHO * s * S)) };
      },
    };
  }

  const d1 = Math.sqrt(d2);
  const b0 = (w1 * w1 - w0 * w0 + rho4 * d2) / (2 * w0 * rho2 * d1);
  const b1 = (w1 * w1 - w0 * w0 - rho4 * d2) / (2 * w1 * rho2 * d1);
  // ln(sqrt(b² + 1) - b), written so a large b (a tiny move with a big zoom) cannot round to
  // ln(0) and send the camera to NaN.
  const r0 = -Math.asinh(b0);
  const r1 = -Math.asinh(b1);
  const S = (r1 - r0) / RHO;
  return {
    length: S,
    at(t) {
      const c = Math.min(1, Math.max(0, t));
      const s = c * S;
      const coshr0 = Math.cosh(r0);
      const u = (w0 / (rho2 * d1)) * (coshr0 * Math.tanh(RHO * s + r0) - Math.sinh(r0));
      const w = (w0 * coshr0) / Math.cosh(RHO * s + r0);
      return { x: a.x + u * dx, y: a.y + u * dy, zoom: viewW / w };
    },
  };
}

const FLIGHT_MS_PER_UNIT = 900;
export const FLIGHT_MIN_MS = 700;
export const FLIGHT_MAX_MS = 3500;

/** How long a flight takes on screen: proportional to its path length, within bounds. */
export function flightDurationMs(f: Flight): number {
  return Math.min(FLIGHT_MAX_MS, Math.max(FLIGHT_MIN_MS, f.length * FLIGHT_MS_PER_UNIT));
}
