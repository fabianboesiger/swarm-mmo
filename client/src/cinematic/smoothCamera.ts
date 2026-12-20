// Eases the camera while filming, so a recording never shows a jump: manual pans, wheel
// notches and pinches glide, and so do the director's cuts and the hand-back on a touch.
//
// The render loop calls `smoothCamera` once per frame, after every input and the director
// have moved the camera, and writes the returned `shown` back into it. Between frames the
// camera therefore holds what is on screen, so hit-testing stays exact. Input moves the
// camera incrementally (a drag by its delta, a notch by a factor around the cursor), so
// that per-frame change is added to the target rather than replacing it; a change too big
// to be a step of input is a jump (focus on a planet) and becomes the target as it is.
import type { Camera } from "../panZoom";

/** How long the camera takes to cover ~63% of the way to where it is headed. */
export const SMOOTH_TAU_MS = 220;
/** A change wider than this share of the view in one frame is a jump, not a step of input. */
const JUMP_SHARE = 0.5;
const JUMP_ZOOM = 2;
/** Closer than this (screen pixels, zoom ratio) and the camera simply arrives. */
const ARRIVE_PX = 0.25;
const ARRIVE_ZOOM = 1e-4;

export interface SmoothState {
  /** What was on screen after the last frame. */
  shown: Camera;
  /** Where the camera is headed. */
  target: Camera;
}

export interface SmoothInput {
  /** The camera as input and the director left it this frame. */
  cam: Camera;
  /** The director placed `cam` itself: it is the target, not a step relative to the screen. */
  absolute: boolean;
  dtMs: number;
  viewW: number;
  viewH: number;
  clampZoom: (z: number) => number;
}

export function startSmoothing(cam: Camera): SmoothState {
  return { shown: { ...cam }, target: { ...cam } };
}

export function smoothCamera(state: SmoothState, input: SmoothInput): SmoothState {
  const { cam, absolute, dtMs, viewW, viewH, clampZoom } = input;
  const { shown } = state;
  const dx = cam.x - shown.x;
  const dy = cam.y - shown.y;
  const ratio = cam.zoom / shown.zoom;
  const jump =
    Math.hypot(dx, dy) * shown.zoom > JUMP_SHARE * Math.max(viewW, viewH) ||
    ratio > JUMP_ZOOM || ratio < 1 / JUMP_ZOOM;
  const target: Camera = absolute || jump
    ? { ...cam }
    : { x: state.target.x + dx, y: state.target.y + dy, zoom: clampZoom(state.target.zoom * ratio) };

  const k = 1 - Math.exp(-Math.max(0, dtMs) / SMOOTH_TAU_MS);
  const next: Camera = {
    x: shown.x + (target.x - shown.x) * k,
    y: shown.y + (target.y - shown.y) * k,
    // Geometric, so zooming in and out feel the same speed.
    zoom: shown.zoom * Math.pow(target.zoom / shown.zoom, k),
  };
  const arrived =
    Math.hypot(target.x - next.x, target.y - next.y) * next.zoom < ARRIVE_PX &&
    Math.abs(target.zoom / next.zoom - 1) < ARRIVE_ZOOM;
  return { shown: arrived ? { ...target } : next, target };
}
