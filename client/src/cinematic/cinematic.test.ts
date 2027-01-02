import { smoothCamera, startSmoothing, type SmoothState } from "./smoothCamera";
import { describe, expect, it } from "vitest";
import { GRID_UNIT } from "../constants";
import {
  FLIGHT_MAX_MS, FLIGHT_MIN_MS, SHOT_MAX_ZOOM, SHOT_MIN_ZOOM, ease, flight, flightDurationMs, frameBox,
} from "./cameraPath";
import { LANDING_ZOOM, shotFraming, swarmHead, type SwarmPath } from "./shots";
import {
  MIN_LEAD_MS, MOMENT_KINDS, NOVELTY_MS, fightRelation, ownerRelation, pickMoment, scoreMoment, shotFor,
  upcomingFights, type DirectorFilter, type Moment,
} from "./director";
import { CinematicCamera, LOOK_EVERY_MS, type FrameInput } from "./controller";

const ALL: DirectorFilter = { scope: "all", kinds: new Set(MOMENT_KINDS) };

function path(arrivalMs: number, launchMs = 0): SwarmPath {
  return { sx: 0, sy: 0, tx: 10 * GRID_UNIT, ty: 0, launchMs, arrivalMs };
}

function fight(key: string, probes: number, arrivalMs: number, relation: Moment["relation"] = "others"): Moment {
  const p = path(arrivalMs);
  return { key, kind: "fight", relation, x: p.tx, y: p.ty, probes, path: p };
}

describe("cameraPath", () => {
  it("frames a box with margin, clamped to the shot range", () => {
    const f = frameBox(0, 0, 1000, 0, 500, 500, 2);
    expect(f.x).toBe(500);
    expect(f.zoom).toBeCloseTo(0.25);
    expect(frameBox(0, 0, 1, 1, 500, 500, 1).zoom).toBe(SHOT_MAX_ZOOM);
    expect(frameBox(0, 0, 1e9, 0, 500, 500, 1).zoom).toBe(SHOT_MIN_ZOOM);
  });

  it("eases from 0 to 1 and clamps outside", () => {
    expect(ease(-1)).toBe(0);
    expect(ease(0.5)).toBe(0.5);
    expect(ease(2)).toBe(1);
  });

  it("flies from one framing to the other and zooms out on the way across", () => {
    const a = { x: 0, y: 0, zoom: 1 };
    const b = { x: 50_000, y: 0, zoom: 1 };
    const f = flight(a, b, 800);
    expect(f.at(0).x).toBeCloseTo(0);
    expect(f.at(1).x).toBeCloseTo(50_000);
    expect(f.at(1).zoom).toBeCloseTo(1);
    expect(f.at(0.5).zoom).toBeLessThan(0.1);
  });

  it("handles a pure zoom", () => {
    const f = flight({ x: 5, y: 5, zoom: 0.1 }, { x: 5, y: 5, zoom: 1 }, 800);
    expect(f.at(1).zoom).toBeCloseTo(1);
    expect(f.at(0.5).zoom).toBeGreaterThan(0.1);
    expect(f.at(0.5).zoom).toBeLessThan(1);
  });

  it("stays finite for a tiny move with a big zoom", () => {
    for (const [from, to] of [[1, 0.05], [0.05, 1]]) {
      const f = flight({ x: 0, y: 0, zoom: from }, { x: 0.002, y: 0, zoom: to }, 800);
      expect(Number.isFinite(f.length)).toBe(true);
      const mid = f.at(0.5);
      expect([mid.x, mid.y, mid.zoom].every(Number.isFinite)).toBe(true);
      expect(f.at(1).zoom).toBeCloseTo(to, 3);
    }
  });

  it("bounds the flight duration", () => {
    expect(flightDurationMs(flight({ x: 0, y: 0, zoom: 1 }, { x: 1, y: 0, zoom: 1 }, 800))).toBe(FLIGHT_MIN_MS);
    expect(flightDurationMs(flight({ x: 0, y: 0, zoom: 1 }, { x: 1e9, y: 0, zoom: 1 }, 800))).toBe(FLIGHT_MAX_MS);
  });
});

describe("shots", () => {
  it("follows the head and tightens as the swarm closes in", () => {
    const p = path(10_000);
    const early = shotFraming({ kind: "swarm", path: p, holdMs: 1000 }, 0, 1_000, 800, 800);
    const late = shotFraming({ kind: "swarm", path: p, holdMs: 1000 }, 0, 9_000, 800, 800);
    expect(late.framing.zoom).toBeGreaterThanOrEqual(early.framing.zoom);
    expect(swarmHead(p, 5_000).x).toBeCloseTo(5 * GRID_UNIT);
    expect(early.done).toBe(false);
  });

  it("holds on the landing, then ends", () => {
    const p = path(10_000);
    const held = shotFraming({ kind: "swarm", path: p, holdMs: 1000 }, 0, 10_500, 800, 800);
    expect(held.framing).toEqual({ x: p.tx, y: p.ty, zoom: LANDING_ZOOM });
    expect(held.done).toBe(false);
    expect(shotFraming({ kind: "swarm", path: p, holdMs: 1000 }, 0, 11_000, 800, 800).done).toBe(true);
  });

  it("pushes in on a body and never ends without a duration", () => {
    const endless = { kind: "body" as const, x: 1, y: 2, zoom: 0.5, durationMs: null };
    expect(shotFraming(endless, 0, 0, 800, 800).framing.zoom).toBeCloseTo(0.5);
    expect(shotFraming(endless, 0, 1e9, 800, 800).done).toBe(false);
    expect(shotFraming(endless, 0, 1e9, 800, 800).framing.zoom).toBeGreaterThan(0.5);
    expect(shotFraming({ ...endless, durationMs: 100 }, 0, 100, 800, 800).done).toBe(true);
  });

  it("moves between two framings over its duration", () => {
    const shot = { kind: "move" as const, from: { x: 0, y: 0, zoom: 0.1 }, to: { x: 100, y: 0, zoom: 1 }, durationMs: 1000 };
    expect(shotFraming(shot, 0, 0, 800, 800).framing).toEqual(shot.from);
    const end = shotFraming(shot, 0, 1000, 800, 800);
    expect(end.framing.x).toBeCloseTo(100);
    expect(end.framing.zoom).toBeCloseTo(1);
    expect(end.done).toBe(true);
  });
});

describe("director", () => {
  it("classifies fights and ignores reinforcements", () => {
    const group = new Set(["me", "ally"]);
    expect(fightRelation("me", "me", "me", group)).toBeNull();
    expect(fightRelation("me", "ally", "me", group)).toBeNull();
    expect(fightRelation("x", "x", "me", group)).toBeNull();
    expect(fightRelation("me", "x", "me", group)).toBe("mine");
    expect(fightRelation("x", "me", "me", group)).toBe("mine");
    expect(fightRelation("ally", "x", "me", group)).toBe("clan");
    expect(fightRelation("x", "y", "me", group)).toBe("others");
    expect(fightRelation("x", null, "me", group)).toBe("others");
    expect(fightRelation("me", null, "me", group)).toBe("mine");
    expect(ownerRelation(null, "me", group)).toBe("others");
    expect(ownerRelation("ally", "me", group)).toBe("clan");
  });

  it("does not pick a fight landing too soon to catch", () => {
    expect(scoreMoment(fight("a", 1000, MIN_LEAD_MS - 1), 0, [])).toBe(0);
    expect(scoreMoment(fight("a", 1000, MIN_LEAD_MS + 1000), 0, [])).toBeGreaterThan(0);
  });

  it("prefers bigger fights, then the player's own", () => {
    const small = fight("small", 100, 8_000);
    const big = fight("big", 100_000, 8_000);
    expect(pickMoment([small, big], ALL, 0, [])?.key).toBe("big");
    const mine = fight("mine", 100, 8_000, "mine");
    const others = fight("others", 100, 8_000, "others");
    expect(pickMoment([others, mine], ALL, 0, [])?.key).toBe("mine");
  });

  it("does not film the same moment twice within the novelty window", () => {
    const m = fight("a", 1000, 8_000);
    expect(scoreMoment(m, 0, [{ key: "a", x: 0, y: 0, at: 0 }])).toBe(0);
    expect(scoreMoment(m, NOVELTY_MS + 1, [{ key: "a", x: 0, y: 0, at: 0 }])).toBe(0); // landed by then
  });

  it("respects scope and kinds", () => {
    const others = fight("o", 1000, 8_000, "others");
    expect(pickMoment([others], { scope: "mine", kinds: new Set(MOMENT_KINDS) }, 0, [])).toBeNull();
    expect(pickMoment([others], { scope: "all", kinds: new Set(["blackHole"]) }, 0, [])).toBeNull();
  });

  it("lists upcoming fights soonest first", () => {
    const list = upcomingFights([fight("late", 1, 20_000), fight("soon", 1, 5_000), fight("gone", 1, 100)], ALL, 0, 5);
    expect(list.map((m) => m.key)).toEqual(["soon", "late"]);
  });

  it("films a fight as a swarm shot and anything else as a held body shot", () => {
    expect(shotFor(fight("a", 1, 8_000)).kind).toBe("swarm");
    expect(shotFor({ key: "b", kind: "blackHole", relation: "others", x: 0, y: 0, probes: 0 }).kind).toBe("body");
  });
});

describe("CinematicCamera", () => {
  const input = (now: number, moments: Moment[] = [], own: SwarmPath | null = null): FrameInput => ({
    now, cam: { x: 0, y: 0, zoom: 1 }, viewW: 800, viewH: 800,
    moments: () => moments, ownSwarmSince: () => own,
  });

  it("leaves the camera alone in manual mode", () => {
    const c = new CinematicCamera();
    expect(c.frame(input(0))).toBeNull();
  });

  it("directs to the best moment and lets go on interrupt", () => {
    const c = new CinematicCamera();
    c.startDirector(ALL);
    const f = c.frame(input(0, [fight("a", 1000, 8_000)]));
    expect(f).not.toBeNull();
    expect(c.caption()).toEqual({ kind: "fight", probes: 1000 });
    c.interrupt();
    expect(c.getMode().kind).toBe("manual");
    expect(c.frame(input(100))).toBeNull();
  });

  it("looks again only every LOOK_EVERY_MS while idle", () => {
    const c = new CinematicCamera();
    c.startDirector(ALL);
    let scans = 0;
    const counted = (now: number): FrameInput => ({ ...input(now), moments: () => { scans++; return []; } });
    c.frame(counted(0));
    c.frame(counted(LOOK_EVERY_MS - 1));
    c.frame(counted(LOOK_EVERY_MS));
    expect(scans).toBe(2);
  });

  it("follows the next launch once armed, then returns to manual", () => {
    const c = new CinematicCamera();
    c.armNextLaunch(0);
    expect(c.frame(input(10))).toBeNull();
    const p = path(5_000, 600);
    expect(c.frame(input(600, [], p))).not.toBeNull();
    expect(c.getMode().kind).toBe("shot");
    c.frame(input(5_000 + 3_500 + 1));
    expect(c.getMode().kind).toBe("manual");
  });

  it("plays a chosen shot with a flight in, ending at the shot's framing", () => {
    const c = new CinematicCamera();
    c.play({ kind: "body", x: 10_000, y: 0, zoom: 0.5, durationMs: 2_000 });
    const start = c.frame(input(0))!;
    expect(start.x).toBeCloseTo(0);
    const later = c.frame(input(FLIGHT_MAX_MS))!;
    expect(later.x).toBeCloseTo(10_000);
    c.frame(input(FLIGHT_MAX_MS + 2_001));
    expect(c.getMode().kind).toBe("manual");
  });

  it("notifies on mode changes", () => {
    const c = new CinematicCamera();
    let n = 0;
    const off = c.subscribe(() => n++);
    c.startDirector(ALL);
    c.stop();
    off();
    c.startDirector(ALL);
    expect(n).toBe(2);
  });
});

describe("smoothCamera", () => {
  const clamp = (z: number) => Math.min(1.6, Math.max(0.05, z));
  const step = (s: SmoothState, cam: { x: number; y: number; zoom: number }, absolute = false, dtMs = 16) =>
    smoothCamera(s, { cam, absolute, dtMs, viewW: 1000, viewH: 800, clampZoom: clamp });

  it("eases a manual pan instead of jumping, and arrives", () => {
    let s = startSmoothing({ x: 0, y: 0, zoom: 1 });
    // Input pans 100 px in one frame, starting from what is on screen.
    s = step(s, { x: 100, y: 0, zoom: 1 });
    expect(s.target.x).toBe(100);
    expect(s.shown.x).toBeGreaterThan(0);
    expect(s.shown.x).toBeLessThan(20);
    for (let i = 0; i < 200; i++) s = step(s, { ...s.shown });
    expect(s.shown.x).toBe(100);
  });

  it("adds every frame of input to the target, so nothing is lost while easing", () => {
    let s = startSmoothing({ x: 0, y: 0, zoom: 1 });
    for (let i = 0; i < 10; i++) s = step(s, { ...s.shown, x: s.shown.x + 10 });
    expect(s.target.x).toBeCloseTo(100, 6);
    expect(s.shown.x).toBeLessThan(100);
  });

  it("zooms geometrically and keeps the target inside the clamp", () => {
    let s = startSmoothing({ x: 0, y: 0, zoom: 1.5 });
    s = step(s, { x: 0, y: 0, zoom: 1.6 });
    s = step(s, { ...s.shown, zoom: clamp(s.shown.zoom * 1.1) });
    expect(s.target.zoom).toBe(1.6);
  });

  it("takes a jump and the director's framing as the target itself", () => {
    let s = startSmoothing({ x: 0, y: 0, zoom: 1 });
    s = step(s, { x: 50, y: 0, zoom: 1 });
    // Focus on a far planet: the target is that planet, not planet + residual lag.
    s = step(s, { x: 5000, y: 0, zoom: 1 });
    expect(s.target.x).toBe(5000);
    s = step(s, { x: 60, y: 0, zoom: 1 }, true);
    expect(s.target.x).toBe(60);
  });
});
