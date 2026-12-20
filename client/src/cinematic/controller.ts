// The cinematic camera: who is steering (the player, the director, a single shot the player
// chose, or a wait for the player's next launch) and what the camera should show this frame.
//
// One instance lives for the game session, shared by the map (which asks it for a framing
// every frame and tells it when the player touches the camera) and the recording panel
// (which changes its mode). It holds mutable state on purpose: the map's render loop reads
// it 30 to 60 times a second, and routing that through React state would re-render the
// panel every frame. Nothing outside this class writes its fields. Its logic is still a
// function of its inputs, with the clock passed in, so it is unit-tested without a DOM
// (controller.test.ts).
import { flight, flightDurationMs, ease, type Flight, type Framing } from "./cameraPath";
import {
  pickMoment, pruneShown, shotFor, type DirectorFilter, type Moment, type Shown,
} from "./director";
import { shotFraming, type Shot, type SwarmPath } from "./shots";

export type CameraMode =
  | { kind: "manual" }
  | { kind: "director"; filter: DirectorFilter }
  /** Waiting for the player's next launch, to follow it. */
  | { kind: "armed"; since: number }
  /** One shot the player picked; back to manual when it ends. */
  | { kind: "shot" };

/** What the caption on a recording says about the current shot. */
export type Caption =
  | { kind: "fight"; probes: number }
  | { kind: "blackHole" }
  | { kind: "meteorite" }
  | { kind: "base" };

/** What the map hands in each frame. */
export interface FrameInput {
  now: number;
  cam: Framing;
  /** Size of the frame being filmed, in screen pixels. */
  viewW: number;
  viewH: number;
  /** Only called when the director needs to choose, so a frame that does not choose pays
   *  nothing for the scan. */
  moments: () => Iterable<Moment>;
  /** The player's newest launch since a time, for the armed mode. */
  ownSwarmSince: (sinceMs: number) => SwarmPath | null;
}

interface Active {
  shot: Shot;
  /** When the shot's own clock starts: after the flight in. */
  startedAt: number;
  entry: { flight: Flight; startedAt: number; durationMs: number } | null;
  caption: Caption | null;
}

/** How often the director or the armed mode looks for something new while idle. */
export const LOOK_EVERY_MS = 500;

function captionFor(m: Moment): Caption {
  return m.kind === "fight" ? { kind: "fight", probes: m.probes } : { kind: m.kind };
}

export class CinematicCamera {
  private mode: CameraMode = { kind: "manual" };
  private active: Active | null = null;
  private shown: Shown[] = [];
  private lastLook = -Infinity;
  /** Pending shot the player asked for, started on the next frame (which has the camera). */
  private queued: { shot: Shot; caption: Caption | null } | null = null;
  private listeners = new Set<() => void>();

  getMode(): CameraMode {
    return this.mode;
  }

  caption(): Caption | null {
    return this.active?.caption ?? null;
  }

  /** Subscribe to mode changes (not to per-frame motion). */
  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private setMode(mode: CameraMode) {
    this.mode = mode;
    for (const fn of this.listeners) fn();
  }

  /** Hand the camera back to the player. */
  stop() {
    this.active = null;
    this.queued = null;
    this.lastLook = -Infinity;
    if (this.mode.kind !== "manual") this.setMode({ kind: "manual" });
  }

  /** The player touched the camera: whatever was steering lets go. */
  interrupt() {
    if (this.mode.kind !== "manual" || this.active || this.queued) this.stop();
  }

  startDirector(filter: DirectorFilter) {
    this.active = null;
    this.queued = null;
    this.lastLook = -Infinity;
    this.setMode({ kind: "director", filter });
  }

  /** Change what the director looks for without restarting the current shot. */
  setFilter(filter: DirectorFilter) {
    if (this.mode.kind === "director") this.setMode({ kind: "director", filter });
  }

  armNextLaunch(now: number) {
    this.active = null;
    this.queued = null;
    this.lastLook = -Infinity;
    this.setMode({ kind: "armed", since: now });
  }

  play(shot: Shot, caption: Caption | null = null) {
    this.active = null;
    this.queued = { shot, caption };
    this.setMode({ kind: "shot" });
  }

  /** Where the camera goes this frame, or null when the player is steering. */
  frame(input: FrameInput): Framing | null {
    const { now } = input;
    if (this.mode.kind === "manual") return null;

    if (this.queued) {
      this.begin(this.queued.shot, this.queued.caption, input);
      this.queued = null;
    }

    if (!this.active && now - this.lastLook >= LOOK_EVERY_MS) {
      this.lastLook = now;
      if (this.mode.kind === "director") {
        this.shown = pruneShown(this.shown, now);
        const m = pickMoment(input.moments(), this.mode.filter, now, this.shown);
        if (m) {
          this.shown.push({ key: m.key, x: m.x, y: m.y, at: now });
          this.begin(shotFor(m), captionFor(m), input);
        }
      } else if (this.mode.kind === "armed") {
        const path = input.ownSwarmSince(this.mode.since);
        if (path) {
          this.setMode({ kind: "shot" });
          this.begin({ kind: "swarm", path, holdMs: 3_500 }, null, input);
        }
      }
    }

    const a = this.active;
    if (!a) return null;

    if (a.entry && now < a.entry.startedAt + a.entry.durationMs) {
      return a.entry.flight.at(ease((now - a.entry.startedAt) / a.entry.durationMs));
    }
    const f = shotFraming(a.shot, a.startedAt, now, input.viewW, input.viewH);
    if (f.done) {
      this.active = null;
      if (this.mode.kind === "shot") this.setMode({ kind: "manual" });
    }
    return f.framing;
  }

  /** Start `shot` with a flight in from where the camera is. The flight aims at where the
   *  shot will be when the flight ends, so a moving swarm is met, not chased. */
  private begin(shot: Shot, caption: Caption | null, input: FrameInput) {
    const { now, cam, viewW, viewH } = input;
    let duration = 1_500;
    let path = flight(cam, shotFraming(shot, now + duration, now + duration, viewW, viewH).framing, viewW);
    duration = flightDurationMs(path);
    path = flight(cam, shotFraming(shot, now + duration, now + duration, viewW, viewH).framing, viewW);
    // A move shot starts from its own first framing, so its entry is a flight to there.
    this.active = {
      shot,
      startedAt: now + duration,
      entry: { flight: path, startedAt: now, durationMs: duration },
      caption,
    };
  }
}
