import { describe, expect, it } from "vitest";
import { DESKTOP_FRAME_MS, TOUCH_FRAME_MS, frameGate, panScale } from "./frameCap";

/** Frames rendered per second over `seconds` of refreshes at `hz`, with optional jitter. */
function fps(hz: number, interval: number, jitterMs = 0, seconds = 10): number {
  let due = 0;
  let rendered = 0;
  const period = 1000 / hz;
  const total = Math.round(hz * seconds);
  for (let i = 1; i <= total; i++) {
    // Deterministic jitter, alternating early and late.
    const now = i * period + (i % 2 === 0 ? jitterMs : -jitterMs);
    const g = frameGate(now, due, interval);
    due = g.due;
    if (g.render) rendered++;
  }
  return rendered / seconds;
}

describe("frame cap", () => {
  it.each([60, 75, 90, 120, 144, 165, 240])("a %i Hz desktop display averages 60 fps", (hz) => {
    expect(Math.abs(fps(hz, DESKTOP_FRAME_MS) - 60)).toBeLessThanOrEqual(1);
  });

  it("never throttles a jittery 60 Hz display below its refresh rate", () => {
    expect(fps(60, DESKTOP_FRAME_MS, 0.8)).toBeGreaterThanOrEqual(59.5);
  });

  it("leaves a display slower than the cap at its own rate", () => {
    expect(fps(30, DESKTOP_FRAME_MS)).toBeCloseTo(30, 0);
    expect(fps(50, DESKTOP_FRAME_MS)).toBeCloseTo(50, 0);
  });

  it("holds touch devices at 30 fps", () => {
    expect(Math.abs(fps(60, TOUCH_FRAME_MS) - 30)).toBeLessThanOrEqual(1);
    expect(Math.abs(fps(120, TOUCH_FRAME_MS) - 30)).toBeLessThanOrEqual(1);
  });

  it("restarts after a stall instead of rendering a burst to catch up", () => {
    let g = frameGate(0, 0, DESKTOP_FRAME_MS);
    // A 2 s stall, then refreshes resume at 60 Hz.
    g = frameGate(2000, g.due, DESKTOP_FRAME_MS);
    expect(g.render).toBe(true);
    const next = frameGate(2000 + 1000 / 120, g.due, DESKTOP_FRAME_MS);
    expect(next.render).toBe(false);
  });
});

describe("pan scale", () => {
  /** Units a pan of 1 unit per 60 fps frame covers in one second at `fps`. */
  const perSecond = (fps: number) => {
    let last: number | null = null;
    let moved = 0;
    for (let i = 0; i <= fps; i++) {
      const now = (i * 1000) / fps;
      moved += panScale(now, last);
      last = now;
    }
    return moved - 1; // the first frame moves one unit before any time has passed
  };

  it.each([30, 60, 144])("covers the same distance per second at %i fps", (fps) => {
    expect(perSecond(fps)).toBeCloseTo(60, 5);
  });

  it("does not jump the whole gap after a stall", () => {
    expect(panScale(5000, 0)).toBeCloseTo(50 / DESKTOP_FRAME_MS, 5);
  });
});
