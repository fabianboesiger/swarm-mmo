// Frame cap for the map's render loop.
//
// `requestAnimationFrame` fires at the display's refresh rate, so a 144 Hz monitor redraws
// the whole map 144 times a second. The loop instead renders only when a frame is due, and
// the due time advances by the interval rather than restarting from the frame that ran:
// resetting it would round every skipped refresh up, turning a 144 Hz display (6.9 ms per
// refresh) into 48 fps and a 75 Hz one into 37.5, where advancing it averages the target.

/** Target on a desktop: the map has nothing that reads better above this. */
export const DESKTOP_FRAME_MS = 1000 / 60;
/** Target on touch devices, to save battery. */
export const TOUCH_FRAME_MS = 1000 / 30;

/**
 * How early a refresh may arrive and still count as the due frame. rAF timestamps jitter
 * by a fraction of a millisecond, and without this a 60 Hz display would drop a frame
 * whenever one landed a hair before its due time.
 */
const EARLY_SLACK_MS = 2;

export interface FrameGate {
  render: boolean;
  /** Pass back in as `due` on the next refresh. */
  due: number;
}

/**
 * Decide whether the refresh at `now` renders. Start with `due = 0`. After a stall longer
 * than one interval (a hidden tab, a long frame), the schedule restarts from `now` instead
 * of rendering a burst of back-to-back frames to catch up.
 */
export function frameGate(now: number, due: number, interval: number): FrameGate {
  if (now < due - EARLY_SLACK_MS) return { render: false, due };
  const next = due + interval;
  return { render: true, due: next < now ? now + interval : next };
}

/**
 * Longest gap between rendered frames that per-frame motion scales up to. Past it (a stall,
 * a tab coming back) the camera moves as if one long frame ran, not the whole gap at once.
 */
const MAX_PAN_GAP_MS = 50;

/** Per-frame pan speeds are written for this frame length (60 fps). */
const PAN_REFERENCE_FRAME_MS = 1000 / 60;

/**
 * Multiplier for motion written as "units per frame" (keyboard and edge pan), so it covers
 * the same distance per second at any frame rate: 1 at 60 fps, 2 at 30 fps. `lastMs` is the
 * previous rendered frame's time, or null on the first frame.
 */
export function panScale(nowMs: number, lastMs: number | null): number {
  if (lastMs === null) return 1;
  return Math.min(Math.max(nowMs - lastMs, 0), MAX_PAN_GAP_MS) / PAN_REFERENCE_FRAME_MS;
}
