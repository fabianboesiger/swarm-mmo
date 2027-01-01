// Scripted scenes for everything outside the game that shows the map: the landing page's
// hero and tiles, the itch.io page, the preview card. They are drawn
// with the game's own calls (draw.ts), so what a visitor sees is what a player sees.
//
// A scene is a small world in game terms (bodies, swarms, automations) plus a script of
// timed events and a loop length. Each loop plays its caption from start to finish (a
// planet taken, a sun changing hands, a galaxy collapsing), then fades and starts again.
// The world is plain data and stepping it is pure, so a frozen frame for an image is the
// same code with a fixed time.
import { GRID_UNIT, hueToColor } from "../constants";
import { PALETTES } from "../palette";
import { ACCENT, FONT_DISPLAY, FS, MAP_BG, NEUTRAL_SUN, withAlpha } from "../theme";
import { fitShapes, slotStates } from "../baseFittings";
import type { Fit } from "../baseModules";
import type { BodyKind } from "../targeting";
import {
  captureProgress, drawAutomationLines, drawBase, drawBlackHole, drawCollapse, drawFloat, drawGridMarks,
  drawHitRing, drawMeteorite, drawPill, drawPlanet, drawReinforceRing, drawSun, drawSwarmHead,
  drawSwarmRoute, drawThreatLabel, drawThreatRing, screenLabel, swarmHead, COLLAPSE_MS,
  type BlackHolePhase, type CaptureSweep, type Ctx, type Lod, type SwarmDraw,
} from "./draw";
import { seedOf } from "./geometry";
import { BH_SPEED_SHIELDED, BH_SPEED_UNSTABLE_MAX, FLOAT_MS, PILL_OFFSET_PX, THREAT_GAP, edgeRadius, outerRadius } from "./style";

const PAL = PALETTES.default;

/** The players a scene can use. "me" and "ally" are one side, the rest each their own. */
export type Owner = "me" | "ally" | "rival" | "third";
const HUES: Record<Owner, number> = { me: 205, ally: 150, rival: 355, third: 280 };
const FRIENDLY: ReadonlySet<Owner> = new Set<Owner>(["me", "ally"]);

export function ownerColor(o: Owner): string {
  return hueToColor(HUES[o], "default");
}
function friendly(a: Owner | null, b: Owner | null): boolean {
  if (!a || !b) return false;
  return a === b || (FRIENDLY.has(a) && FRIENDLY.has(b));
}

export interface SceneBody {
  id: string;
  kind: BodyKind;
  /** World pixels. */
  x: number;
  y: number;
  owner: Owner | null;
  count: number;
  level?: number;
  /** Meteorite: share of its hour left, 0..1. */
  remaining?: number;
  /** Base. */
  fit?: Fit;
  dormant?: boolean;
  /** Black hole. */
  phase?: BlackHolePhase;
  autoUpgrade?: boolean;
  capture?: { start: number; old: Owner | null; fromAngle: number };
  /** Black hole: when its collapse began. */
  collapse?: number;
}

export interface SceneSwarm {
  id: string;
  from: string;
  to: string;
  owner: Owner;
  count: number;
  /** Flight time, ms. */
  dur: number;
  /** When it launched. */
  t0: number;
  superProbes?: boolean;
  /** Lands once and is gone; otherwise it relaunches as it lands, like a relay. */
  once?: boolean;
  /** Takes the target on landing, leaving this garrison. */
  capture?: { count: number };
  /** Changes the target's garrison by this on landing. */
  amount?: number;
  /** Progress last step, to tell a landing from a frame. */
  last?: number;
  progress?: number;
}

export interface SceneAuto {
  from: string;
  to: string;
  owner: Owner;
  threshold: number;
}

interface SceneImpact {
  body: SceneBody;
  owner: Owner;
  start: number;
  hit: boolean;
  text: string;
}

export class SceneWorld {
  readonly bodies: SceneBody[] = [];
  readonly byId = new Map<string, SceneBody>();
  readonly swarms: SceneSwarm[] = [];
  readonly autos: SceneAuto[] = [];
  readonly impacts: SceneImpact[] = [];
  /** When the galaxy started to vanish after a collapse, if it has. */
  vanishAt: number | null = null;

  add(b: SceneBody): SceneBody {
    this.bodies.push(b);
    this.byId.set(b.id, b);
    return b;
  }

  /** Launches a swarm `phase` of the way through its flight already. */
  launch(now: number, s: Omit<SceneSwarm, "t0"> & { phase?: number }): void {
    const { phase = 0, ...rest } = s;
    this.swarms.push({ ...rest, t0: now - phase * rest.dur, last: phase });
  }

  /** Records an arrival on `body`: the ring and the floating number. */
  arrival(body: SceneBody, owner: Owner, start: number, hit: boolean, text: string): void {
    this.impacts.push({ body, owner, start, hit, text });
  }

  body(id: string): SceneBody {
    const b = this.byId.get(id);
    if (!b) throw new Error(`scene: no body ${id}`);
    return b;
  }

  /** Advances every swarm to `now`, landing the ones that arrived. */
  step(now: number): void {
    for (const s of [...this.swarms]) {
      const raw = (now - s.t0) / s.dur;
      if (s.once) {
        s.progress = Math.min(1, Math.max(0, raw));
        if (raw >= 1) this.land(s, now);
        continue;
      }
      const p = ((raw % 1) + 1) % 1;
      // A relaunch shows as progress wrapping back to the start. The tolerance keeps a
      // swarm launched mid-flight from "landing" on its first step to rounding.
      if (s.last !== undefined && p < s.last - 1e-6) this.land(s, now);
      s.last = p;
      s.progress = p;
    }
    for (let i = this.impacts.length - 1; i >= 0; i--) {
      if (now - this.impacts[i].start > FLOAT_MS) this.impacts.splice(i, 1);
    }
  }

  private land(s: SceneSwarm, now: number): void {
    const from = this.body(s.from);
    const to = this.body(s.to);
    if (s.once) this.swarms.splice(this.swarms.indexOf(s), 1);
    const fromAngle = Math.atan2(from.y - to.y, from.x - to.x);
    if (s.capture) {
      to.capture = { start: now, old: to.owner, fromAngle };
      to.owner = s.owner;
      to.count = s.capture.count;
      this.arrival(to, s.owner, now, true, `+${s.capture.count}`);
      return;
    }
    const same = friendly(s.owner, to.owner);
    const amount = s.amount ?? s.count;
    if (s.amount !== undefined) to.count = same ? to.count + amount : Math.max(0, to.count - amount);
    this.arrival(to, s.owner, now, !same, `${same ? "+" : "-"}${amount}`);
  }
}

/** A scene: what it shows, in world pixels, and how it plays. */
export interface ScenePreset {
  /** The part of the world the camera keeps in view. */
  bounds: { x0: number; y0: number; x1: number; y1: number };
  /**
   * A full-bleed scene: the height of `bounds` fills the canvas and its sides are cropped to
   * the window. Below NARROW_PX the camera keeps these smaller bounds in view instead.
   */
  narrow?: { x0: number; y0: number; x1: number; y1: number };
  /** Loop length, ms. */
  loop: number;
  build(w: SceneWorld, now: number): void;
  /** Timed events, ms after the loop starts, in order. */
  script: ReadonlyArray<readonly [number, (w: SceneWorld, now: number) => void]>;
}

const C = GRID_UNIT;
const P = (w: SceneWorld, id: string, x: number, y: number, owner: Owner | null, level: number, count: number, extra: Partial<SceneBody> = {}) =>
  w.add({ id, kind: "planet", x, y, owner, level, count, ...extra });

/** Two empires meet at a neutral planet that changes hands twice a loop. The hero. */
const frontline: ScenePreset = {
  bounds: { x0: -0.7 * C, y0: -3.9 * C, x1: 7.7 * C, y1: 3.9 * C },
  loop: 12_000,
  build(w, now) {
    P(w, "m1", 0, -2 * C, "me", 6, 640);
    P(w, "m2", C, C, "me", 8, 980);
    P(w, "m3", 0, 3 * C, "me", 4, 300, { autoUpgrade: true });
    w.add({ id: "ms", kind: "sun", x: 2 * C, y: -3 * C, owner: "me", count: 36 });
    P(w, "v1", 2 * C, 3 * C, "ally", 3, 140);
    P(w, "n", 3 * C, 0, null, 3, 90);
    P(w, "e1", 6 * C, -2 * C, "rival", 7, 900);
    P(w, "e2", 5 * C, 2 * C, "rival", 5, 520);
    P(w, "e3", 7 * C, C, "rival", 9, 1420);
    w.add({ id: "es", kind: "sun", x: 7 * C, y: -3 * C, owner: "rival", count: 28 });
    w.launch(now, { id: "a", from: "m1", to: "e1", owner: "me", count: 300, dur: 9000, phase: 0.45 });
    w.launch(now, { id: "b", from: "e2", to: "m2", owner: "rival", count: 450, dur: 11_000, phase: 0.35 });
    w.launch(now, { id: "c", from: "es", to: "ms", owner: "rival", count: 14, dur: 14_000, phase: 0.5, superProbes: true });
    w.launch(now, { id: "d", from: "v1", to: "e2", owner: "ally", count: 160, dur: 7000, phase: 0.2 });
    w.launch(now, { id: "r", from: "m3", to: "m2", owner: "me", count: 300, dur: 5000, phase: 0.6 });
    w.autos.push({ from: "m3", to: "m2", owner: "me", threshold: 300 });
  },
  script: [
    [900, (w, now) => w.launch(now, { id: "c1", from: "m2", to: "n", owner: "me", count: 160, dur: 2300, once: true, capture: { count: 70 } })],
    [6400, (w, now) => w.launch(now, { id: "c2", from: "e1", to: "n", owner: "rival", count: 220, dur: 2500, once: true, capture: { count: 60 } })],
  ],
};

/**
 * The landing hero: the frontline on the right, a second front on the left, and long flights
 * between them that pass above and below the text in the middle.
 */
const hero: ScenePreset = {
  bounds: { x0: -11.4 * C, y0: frontline.bounds.y0, x1: 8 * C, y1: frontline.bounds.y1 },
  narrow: frontline.bounds,
  loop: frontline.loop,
  build(w, now) {
    frontline.build(w, now);
    P(w, "l1", -8 * C, -2 * C, "third", 7, 830);
    P(w, "l2", -7 * C, 3 * C, "third", 4, 260);
    P(w, "l3", -10 * C, C, "third", 5, 410);
    P(w, "l4", -12 * C, -C, "third", 6, 560);
    P(w, "f1", -7 * C, 0, null, 3, 75);
    P(w, "f2", -3 * C, -3 * C, null, 2, 40);
    P(w, "g1", -11 * C, 3 * C, "ally", 5, 480);
    w.add({ id: "ls", kind: "sun", x: -10 * C, y: -3 * C, owner: "third", count: 31 });
    w.launch(now, { id: "h1", from: "ls", to: "ms", owner: "third", count: 18, dur: 16_000, phase: 0.4, superProbes: true });
    w.launch(now, { id: "h2", from: "l2", to: "v1", owner: "third", count: 240, dur: 13_000, phase: 0.25 });
    w.launch(now, { id: "h3", from: "g1", to: "l3", owner: "ally", count: 190, dur: 6000, phase: 0.3 });
    w.launch(now, { id: "h4", from: "l4", to: "l1", owner: "third", count: 120, dur: 8000, phase: 0.5 });
  },
  // In time order: the frontline's own events start at 900 ms and end at 6400 ms.
  script: [
    frontline.script[0],
    [2600, (w, now) => w.launch(now, { id: "h5", from: "l3", to: "f1", owner: "third", count: 130, dur: 2400, once: true, capture: { count: 55 } })],
    ...frontline.script.slice(1),
  ],
};

/** A home planet takes the six neutrals around it, one after another. */
const expand: ScenePreset = {
  bounds: { x0: -300, y0: -300, x1: 300, y1: 300 },
  loop: 12_000,
  build(w) {
    P(w, "h", 0, 0, "me", 5, 640);
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k / 6) * Math.PI * 2;
      P(w, `n${k}`, Math.cos(a) * 205, Math.sin(a) * 205, null, 1 + (k % 3), 30 + k * 12);
    }
  },
  script: [0, 1, 2, 3, 4, 5].map((k) => [700 + k * 1650, (w: SceneWorld, now: number) => {
    const n = w.body(`n${k}`);
    const h = w.body("h");
    h.count = Math.max(0, h.count - (n.count + 20));
    w.launch(now, { id: `x${k}`, from: "h", to: n.id, owner: "me", count: n.count + 20, dur: 1150, once: true, capture: { count: 20 } });
  }] as const),
};

/** Two players fight over a sun, which changes hands three times. */
const sun: ScenePreset = {
  bounds: { x0: -420, y0: -260, x1: 420, y1: 260 },
  loop: 12_000,
  build(w) {
    w.add({ id: "s", kind: "sun", x: 0, y: 0, owner: null, count: 6 });
    P(w, "p1", -340, -120, "me", 6, 700);
    P(w, "p2", -340, 150, "me", 4, 420);
    P(w, "k1", 340, -120, "rival", 7, 820);
    P(w, "k2", 340, 150, "rival", 5, 610);
  },
  script: [
    [500, (w, now) => w.launch(now, { id: "a", from: "p1", to: "s", owner: "me", count: 600, dur: 1900, once: true, capture: { count: 14 } })],
    [3300, (w, now) => w.launch(now, { id: "b", from: "k1", to: "s", owner: "rival", count: 300, dur: 1900, once: true, amount: 5 })],
    [5600, (w, now) => w.launch(now, { id: "c", from: "k2", to: "s", owner: "rival", count: 600, dur: 1900, once: true, capture: { count: 4 } })],
    [8600, (w, now) => w.launch(now, { id: "d", from: "p2", to: "s", owner: "me", count: 420, dur: 1900, once: true, capture: { count: 8 } })],
  ],
};

/** Four suns feed a black hole until it collapses and takes the galaxy with it. */
const blackhole: ScenePreset = {
  bounds: { x0: -470, y0: -280, x1: 470, y1: 280 },
  loop: 12_000,
  build(w, now) {
    w.add({ id: "bh", kind: "blackhole", x: 0, y: 0, owner: "me", count: 3, phase: "stable" });
    const suns: Array<[string, number, number, Owner]> = [["s1", -380, -150, "me"], ["s2", -380, 160, "me"], ["s3", 380, -150, "ally"], ["s4", 380, 160, "me"]];
    suns.forEach(([id, x, y, owner], i) => {
      w.add({ id, kind: "sun", x, y, owner, count: 40 });
      w.launch(now, { id: `r${i}`, from: id, to: "bh", owner, count: 12, dur: 2400 + i * 300, phase: 0.15 * i, superProbes: true, amount: 1 });
    });
  },
  script: [
    [8200, (w, now) => { w.swarms.length = 0; w.body("bh").collapse = now; w.vanishAt = now + 1300; }],
  ],
};

/** You and a clan member take a rival's planets together, while the rival hits back. */
const clan: ScenePreset = {
  bounds: { x0: -420, y0: -280, x1: 420, y1: 340 },
  loop: 12_000,
  build(w, now) {
    P(w, "m1", -320, -140, "me", 7, 900);
    P(w, "m2", -320, 140, "me", 5, 520);
    P(w, "a1", -40, 260, "ally", 6, 610);
    P(w, "a2", 170, 270, "ally", 4, 330);
    P(w, "r1", 300, -90, "rival", 7, 880);
    P(w, "r2", 330, 140, "rival", 5, 400);
    w.launch(now, { id: "hit", from: "r2", to: "a2", owner: "rival", count: 280, dur: 8000, phase: 0.2 });
  },
  script: [
    [400, (w, now) => w.launch(now, { id: "x1", from: "m1", to: "r1", owner: "me", count: 500, dur: 2200, once: true, amount: 500 })],
    [900, (w, now) => w.launch(now, { id: "x2", from: "a1", to: "r1", owner: "ally", count: 450, dur: 2000, once: true, capture: { count: 70 } })],
    [5200, (w, now) => w.launch(now, { id: "x3", from: "m2", to: "r2", owner: "me", count: 260, dur: 2000, once: true, amount: 260 })],
    [5600, (w, now) => w.launch(now, { id: "x4", from: "a2", to: "r2", owner: "ally", count: 220, dur: 1900, once: true, capture: { count: 80 } })],
  ],
};

/** A meteorite lands between three players; the first two to reach it trade it. */
const meteorite: ScenePreset = {
  bounds: { x0: -420, y0: -260, x1: 420, y1: 320 },
  loop: 12_000,
  build(w) {
    w.add({ id: "m", kind: "comet", x: 0, y: 0, owner: null, count: 96, remaining: 0.62 });
    P(w, "p", -330, 0, "me", 6, 720);
    P(w, "r", 320, -110, "rival", 6, 640);
    P(w, "t", 200, 240, "third", 4, 380);
  },
  script: [
    [500, (w, now) => w.launch(now, { id: "a", from: "r", to: "m", owner: "rival", count: 60, dur: 1800, once: true, amount: 60 })],
    [1500, (w, now) => w.launch(now, { id: "b", from: "p", to: "m", owner: "me", count: 140, dur: 2000, once: true, capture: { count: 104 } })],
    [5200, (w, now) => w.launch(now, { id: "c", from: "t", to: "m", owner: "third", count: 220, dur: 1900, once: true, capture: { count: 116 } })],
    [8300, (w, now) => w.launch(now, { id: "d", from: "p", to: "m", owner: "me", count: 300, dur: 1900, once: true, capture: { count: 184 } })],
  ],
};

export const PRESETS: Record<string, ScenePreset> = { hero, frontline, expand, sun, blackhole, clan, meteorite };
export const PRESET_NAMES = Object.keys(PRESETS);

/** Plays one preset: rebuilds its world at the start of every loop and fires its script. */
export class SceneRunner {
  private world: SceneWorld | null = null;
  private start = 0;
  private fired = 0;
  readonly preset: ScenePreset;

  constructor(preset: ScenePreset) {
    this.preset = preset;
  }

  /** The world at `now`, stepped and with every due event fired. */
  at(now: number): { world: SceneWorld; t: number } {
    if (!this.world || now - this.start >= this.preset.loop || now < this.start) {
      this.world = new SceneWorld();
      this.preset.build(this.world, now);
      this.start = now;
      this.fired = 0;
    }
    const t = now - this.start;
    const script = this.preset.script;
    while (this.fired < script.length && script[this.fired][0] <= t) {
      script[this.fired][1](this.world, now);
      this.fired++;
    }
    this.world.step(now);
    return { world: this.world, t };
  }

  /**
   * The world `t` ms into a loop started at `start`, stepped there in small increments so
   * every scripted event fires and lands when it would have live. A frozen frame (an image,
   * reduced motion) is taken after this. Always from a fresh world: settled twice at the
   * same start, a world already past it would land its swarms again.
   */
  settle(start: number, t: number, step = 50): void {
    this.world = null;
    this.at(start);
    for (let k = step; k < t; k += step) this.at(start + k);
  }

  /**
   * Draws the scene at `now` into a W x H canvas. `leftText` keeps the left part of a
   * wide canvas clear for text beside it, as on the landing hero.
   */
  draw(ctx: Ctx, W: number, H: number, dpr: number, now: number, opts: { still?: boolean; leftText?: number } = {}): void {
    const { world, t } = this.at(now);
    const cam = frameScene(this.preset, W, H, opts.leftText ?? 0);
    renderScene(ctx, world, cam, W, H, dpr, now, opts.still ?? false);
    // A short fade at either end of the loop, so the restart is not a cut.
    const fade = 450;
    const k = Math.max(0, 1 - t / fade, 1 - (this.preset.loop - t) / fade);
    if (k > 0 && !opts.still) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = withAlpha(MAP_BG, Math.min(1, k));
      ctx.fillRect(0, 0, W, H);
    }
  }
}

/** Narrower canvases have no room for text beside or on a scene. */
export const NARROW_PX = 700;

/** The camera for a preset: full-bleed on a wide canvas if it has `narrow` bounds. */
export function frameScene(preset: ScenePreset, W: number, H: number, leftText: number): { x: number; y: number; z: number } {
  const { bounds, narrow } = preset;
  if (!narrow) return frameCamera(bounds, W, H, leftText);
  if (W < NARROW_PX) return frameCamera(narrow, W, H, 0);
  return { x: (bounds.x0 + bounds.x1) / 2, y: (bounds.y0 + bounds.y1) / 2, z: H / (bounds.y1 - bounds.y0) };
}

/** The camera that keeps `bounds` in view, in the part of the canvas right of `leftText`
 *  (a share of the width) when the canvas is wide enough to share. */
export function frameCamera(
  bounds: ScenePreset["bounds"], W: number, H: number, leftText: number,
): { x: number; y: number; z: number } {
  const bw = bounds.x1 - bounds.x0, bh = bounds.y1 - bounds.y0;
  const cx = (bounds.x0 + bounds.x1) / 2, cy = (bounds.y0 + bounds.y1) / 2;
  const share = W >= NARROW_PX ? leftText : 0;
  const room = W * (1 - share);
  const z = Math.min(room / bw, H / bh);
  // The centre of the room, as an offset from the canvas centre, in world units.
  const shift = (W * share) / 2 / z;
  return { x: cx - shift, y: cy, z };
}

/** Draws a scene world. The game's own calls, with the scene's own data. */
export function renderScene(
  ctx: Ctx, w: SceneWorld, cam: { x: number; y: number; z: number }, W: number, H: number, dpr: number, now: number,
  still: boolean,
): void {
  const z = cam.z;
  const lod: Lod = { gauge: z >= 0.25, counts: z >= 0.25 };
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = MAP_BG;
  ctx.fillRect(0, 0, W, H);
  ctx.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cam.x * z), dpr * (H / 2 - cam.y * z));
  const view = { left: cam.x - W / 2 / z, right: cam.x + W / 2 / z, top: cam.y - H / 2 / z, bottom: cam.y + H / 2 / z };
  const toScreen = (x: number, y: number): [number, number] => [(x - cam.x) * z + W / 2, (y - cam.y) * z + H / 2];

  drawGridMarks(ctx, view, z, GRID_UNIT);
  const vanish = w.vanishAt === null ? 1 : Math.max(0, 1 - (now - w.vanishAt) / 700);
  const bodyColor = (b: SceneBody): string =>
    b.owner ? ownerColor(b.owner) : b.kind === "sun" ? NEUTRAL_SUN : b.kind === "comet" || b.kind === "base" ? PAL.meteorite : PAL.neutralRing;

  // Suns grant no tech, so no sun draws an influence disc.

  // Automations, then routes, under the bodies.
  const autoLines = new Map<string, Array<{ sx: number; sy: number; ex: number; ey: number }>>();
  const badges: Array<{ x: number; y: number; text: string; color: string }> = [];
  for (const a of w.autos) {
    const l = edges(w.body(a.from), w.body(a.to));
    const color = ownerColor(a.owner);
    let list = autoLines.get(color);
    if (!list) autoLines.set(color, (list = []));
    list.push(l);
    badges.push({ x: (l.sx + l.ex) / 2, y: (l.sy + l.ey) / 2, text: String(a.threshold), color });
  }
  for (const [color, list] of autoLines) drawAutomationLines(ctx, list, color, z, now, still);

  const swarmDraws: SwarmDraw[] = [];
  const threats: Array<{ body: SceneBody; remaining: number; eta: number; color: string }> = [];
  for (const s of w.swarms) {
    if (s.progress === undefined) continue;
    const from = w.body(s.from), to = w.body(s.to);
    const l = edges(from, to);
    const sw: SwarmDraw = {
      ...l, progress: s.progress, color: ownerColor(s.owner), superProbes: !!s.superProbes, count: s.count,
      seed: seedOf(s.id), quiet: !FRIENDLY.has(s.owner) && !(to.owner && FRIENDLY.has(to.owner)),
    };
    swarmDraws.push(sw);
    drawSwarmRoute(ctx, sw, z);
    if (!FRIENDLY.has(s.owner) && to.owner && FRIENDLY.has(to.owner)) {
      threats.push({ body: to, remaining: 1 - s.progress, eta: (1 - s.progress) * s.dur, color: sw.color });
    }
  }

  for (const b of w.bodies) {
    ctx.globalAlpha = b.kind === "blackhole" ? 1 : vanish;
    if (ctx.globalAlpha <= 0) continue;
    const color = bodyColor(b);
    const capture: CaptureSweep | null = b.capture && captureProgress(b.capture.start, now) < 1
      ? { oldColor: b.capture.old ? ownerColor(b.capture.old) : (b.kind === "sun" ? NEUTRAL_SUN : b.kind === "comet" ? PAL.meteorite : PAL.neutralRing), progress: captureProgress(b.capture.start, now), fromAngle: b.capture.fromAngle }
      : null;
    switch (b.kind) {
      case "planet":
        drawPlanet(ctx, {
          x: b.x, y: b.y, color, owned: !!b.owner, neutralFill: PAL.neutralFill, neutralText: PAL.neutralText,
          level: b.level ?? 1, count: String(b.count), production: b.owner ? ((now / 6000) % 1) : null,
          upgradePulse: null, autoUpgrade: !!b.autoUpgrade, idle: false, capture,
        }, z, lod);
        break;
      case "comet":
        drawMeteorite(ctx, {
          x: b.x, y: b.y, seed: seedOf(b.id), ownerColor: b.owner ? color : null, amber: PAL.meteorite,
          neutralText: PAL.neutralText, count: String(b.count), remaining: b.remaining ?? 1, capture,
        }, z, lod);
        break;
      case "sun":
        drawSun(ctx, { x: b.x, y: b.y, color, count: String(b.count), capture }, z, lod, now, still);
        break;
      case "base":
        drawBase(ctx, {
          x: b.x, y: b.y, color, idle: !b.owner || !!b.dormant, shapes: b.fit ? fitShapes(b.fit) : [],
          pips: slotStates(b.level ?? 1, b.fit ? b.fit.energy + b.fit.radius + b.fit.launch + b.fit.defence : 0),
          count: String(b.count), capture,
        }, z, lod);
        break;
      case "blackhole":
        if (b.collapse !== undefined) {
          const t = now - b.collapse;
          if (t < COLLAPSE_MS) drawCollapse(ctx, b.x, b.y, color, t, true, z);
        } else {
          drawBlackHole(ctx, {
            x: b.x, y: b.y, color, ringColor: b.phase === "unstable" ? PAL.meteorite : color, phase: b.phase ?? "stable",
            speed: b.phase === "unstable" ? BH_SPEED_UNSTABLE_MAX : b.phase === "shielded" ? BH_SPEED_SHIELDED : 1, count: String(b.count), shield: ACCENT,
          }, z, lod, now, still);
        }
        break;
    }
  }
  ctx.globalAlpha = 1;

  for (const i of w.impacts) {
    const r = outerRadius(i.body.kind) - 4;
    if (i.hit) drawHitRing(ctx, i.body.x, i.body.y, r, ownerColor(i.owner), now - i.start, z);
    else drawReinforceRing(ctx, i.body.x, i.body.y, r, ownerColor(i.owner), now - i.start, z);
  }
  for (const sw of swarmDraws) drawSwarmHead(ctx, sw, z, now, still);
  for (const t of threats) drawThreatRing(ctx, t.body.x, t.body.y, outerRadius(t.body.kind), t.remaining, t.color, z);

  // Screen-space text.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (z >= 0.3) {
    for (const b of badges) {
      const [x, y] = toScreen(b.x, b.y);
      drawPill(ctx, x, y, b.text, b.color, "loop");
    }
    for (const sw of swarmDraws) {
      const h = swarmHead(sw);
      const [x, y] = toScreen(h.x, h.y);
      const side = h.uy > 0 ? 1 : -1;
      drawPill(ctx, x - h.uy * PILL_OFFSET_PX * side, y + h.ux * PILL_OFFSET_PX * side, String(sw.count), sw.color, sw.superProbes ? "diamond" : "none");
    }
    for (const t of threats) {
      const [x, y] = toScreen(t.body.x, t.body.y);
      drawThreatLabel(ctx, x, y, (outerRadius(t.body.kind) + THREAT_GAP) * z, t.eta, t.color);
    }
  }
  for (const b of w.bodies) {
    if (b.kind !== "comet" || !lod.gauge) continue;
    const [x, y] = toScreen(b.x, b.y + outerRadius("comet"));
    screenLabel(ctx, x, y + 12, `${Math.ceil((b.remaining ?? 1) * 60)}m`, PAL.meteorite, `600 ${FS.xs}px ${FONT_DISPLAY}`);
  }
  for (const i of w.impacts) {
    const [x, y] = toScreen(i.body.x, i.body.y);
    const r = (outerRadius(i.body.kind) - 4) * z;
    drawFloat(ctx, x + r * 0.8, y - r * 0.6, i.text, ownerColor(i.owner), now - i.start);
  }
}

function edges(a: SceneBody, b: SceneBody): { sx: number; sy: number; ex: number; ey: number } {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const ux = (b.x - a.x) / d, uy = (b.y - a.y) / d;
  const ra = Math.min(edgeRadius(a.kind), d / 3), rb = Math.min(edgeRadius(b.kind), d / 3);
  return { sx: a.x + ux * ra, sy: a.y + uy * ra, ex: b.x - ux * rb, ey: b.y - uy * rb };
}
