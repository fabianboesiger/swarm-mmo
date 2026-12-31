// What the cinematic camera is pointed at, and where that puts the camera at a given time.
// A shot carries everything it needs (a swarm's path is a straight line on a known clock,
// and bodies never move), so `shotFraming` is a pure function of the shot and the time,
// tested in cinematic.test.ts.
import { clampShotZoom, ease, frameBox, type Framing } from "./cameraPath";

/** A swarm's straight path, in world pixels, on the server clock. */
export interface SwarmPath {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  launchMs: number;
  arrivalMs: number;
}

export type Shot =
  /** Follow a swarm's head to its target, then hold on the landing for `holdMs`. */
  | { kind: "swarm"; path: SwarmPath; holdMs: number }
  /** Hold on a point with a slow push in. Never ends when `durationMs` is null. */
  | { kind: "body"; x: number; y: number; zoom: number; durationMs: number | null }
  /** A smooth move from one framing to another. */
  | { kind: "move"; from: Framing; to: Framing; durationMs: number };

export interface ShotFrame {
  framing: Framing;
  done: boolean;
}

/** Zoom of the close-up a swarm shot ends on. */
export const LANDING_ZOOM = 0.9;
/** How much a held body shot pushes in over its length. */
const PUSH_IN = 1.15;
/** How long an endless body shot takes to push in, after which it holds still. */
const ENDLESS_PUSH_MS = 20_000;

export function swarmHead(p: SwarmPath, now: number): { x: number; y: number } {
  const total = p.arrivalMs - p.launchMs;
  const u = total <= 0 ? 1 : Math.min(1, Math.max(0, (now - p.launchMs) / total));
  return { x: p.sx + (p.tx - p.sx) * u, y: p.sy + (p.ty - p.sy) * u };
}

/**
 * Where `shot`, started at `startedAt`, puts the camera at `now`, in a frame of `viewW` by
 * `viewH` screen pixels.
 *
 * A swarm shot frames the head and its target together, so the frame tightens by itself as
 * the swarm closes in and ends on the landing at `LANDING_ZOOM`.
 */
export function shotFraming(shot: Shot, startedAt: number, now: number, viewW: number, viewH: number): ShotFrame {
  switch (shot.kind) {
    case "swarm": {
      const p = shot.path;
      if (now >= p.arrivalMs) {
        return {
          framing: { x: p.tx, y: p.ty, zoom: clampShotZoom(LANDING_ZOOM) },
          done: now >= p.arrivalMs + shot.holdMs,
        };
      }
      const h = swarmHead(p, now);
      const f = frameBox(h.x, h.y, p.tx, p.ty, viewW, viewH, 1.8);
      return { framing: { ...f, zoom: Math.min(f.zoom, clampShotZoom(LANDING_ZOOM)) }, done: false };
    }
    case "body": {
      const elapsed = Math.max(0, now - startedAt);
      const span = shot.durationMs ?? ENDLESS_PUSH_MS;
      const k = ease(elapsed / span);
      return {
        framing: { x: shot.x, y: shot.y, zoom: clampShotZoom(shot.zoom * (1 + (PUSH_IN - 1) * k)) },
        done: shot.durationMs !== null && elapsed >= shot.durationMs,
      };
    }
    case "move": {
      const k = ease((now - startedAt) / shot.durationMs);
      const a = shot.from, b = shot.to;
      // Interpolate zoom geometrically, so a move between two very different zooms does not
      // spend all its time at the wide end.
      return {
        framing: {
          x: a.x + (b.x - a.x) * k,
          y: a.y + (b.y - a.y) * k,
          zoom: a.zoom * Math.pow(b.zoom / a.zoom, k),
        },
        done: now - startedAt >= shot.durationMs,
      };
    }
  }
}
