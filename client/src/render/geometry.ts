// The map's geometry as plain arithmetic: segment rings, the meteorite outline, sun rays,
// the black hole's falling rings, swarm formations, countdowns. No canvas here, so all of it
// is unit-tested (geometry.test.ts), and the game, the landing scenes and the image
// generators all compute the same shapes.
import {
  BH_RING_COUNT, BH_RING_INNER, BH_RING_OUTER, BH_RING_PERIOD_MS, SUN_RAY_COUNT, SUN_RAY_LONG,
  SUN_RAY_PERIOD_MS, SUN_RAY_SHORT,
} from "./style";

const TAU = Math.PI * 2;

/** One arc of a segmented ring, in radians, clockwise from the top. */
export interface Segment {
  a0: number;
  a1: number;
  /** The middle of the arc: where a test samples it. */
  mid: number;
}

/** `n` equal arcs around a circle, the first starting at the top, each `gap` radians
 *  short of touching the next. */
export function ringSegments(n: number, gap: number): Segment[] {
  const step = TAU / n;
  const out: Segment[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = -Math.PI / 2 + i * step + gap / 2;
    const a1 = a0 + step - gap;
    out.push({ a0, a1, mid: (a0 + a1) / 2 });
  }
  return out;
}

/** A path anything with `moveTo` and `arc` can take: a 2D context or a Path2D. */
export interface ArcSink {
  moveTo(x: number, y: number): void;
  arc(x: number, y: number, r: number, a0: number, a1: number): void;
}

/**
 * Adds the segments `from` (inclusive) up to `to` (exclusive, may be fractional: the last
 * one is drawn that far along) to `sink`, centred at (x, y) on radius `r`.
 */
export function traceSegments(
  sink: ArcSink, x: number, y: number, r: number, segs: readonly Segment[], from: number, to: number,
): void {
  const end = Math.min(segs.length, to);
  for (let i = Math.max(0, Math.floor(from)); i < end; i++) {
    const s = segs[i];
    const a1 = i + 1 > end ? s.a0 + (s.a1 - s.a0) * (end - i) : s.a1;
    sink.moveTo(x + Math.cos(s.a0) * r, y + Math.sin(s.a0) * r);
    sink.arc(x, y, r, s.a0, a1);
  }
}

/** A small deterministic generator, so a body's rock or a swarm's formation is the same on
 *  every frame and every client. */
export function seededRandom(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable seed from an id or a position. */
export function seedOf(...parts: Array<number | bigint | string>): number {
  let h = 7;
  for (const p of parts) {
    const s = String(p);
    for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  }
  return h;
}

export interface Point {
  x: number;
  y: number;
}

/**
 * A meteorite's outline: ten vertices at 80 to 100 percent of `r`, nudged around the
 * circle by up to a tenth of a turn's share, so every meteorite is its own rock and none
 * reaches past the radius its hit test covers.
 */
export function rockOutline(seed: number, r: number, n = 10): Point[] {
  const rnd = seededRandom(seed);
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (rnd() - 0.5) * 0.35;
    const k = 0.8 + rnd() * 0.2;
    out.push({ x: Math.cos(a) * r * k, y: Math.sin(a) * r * k });
  }
  return out;
}

/** A sun's rays at `now`: angle and length, alternating long and short. */
export function sunRays(now: number, still = false): Array<{ angle: number; length: number }> {
  const rot = still ? 0 : ((now % SUN_RAY_PERIOD_MS) / SUN_RAY_PERIOD_MS) * TAU;
  const out: Array<{ angle: number; length: number }> = [];
  for (let i = 0; i < SUN_RAY_COUNT; i++) {
    out.push({ angle: rot + (i / SUN_RAY_COUNT) * TAU, length: i % 2 ? SUN_RAY_SHORT : SUN_RAY_LONG });
  }
  return out;
}

/** One of a black hole's falling rings. */
export interface FallingRing {
  /** Radius as a multiple of the horizon. */
  radius: number;
  /** 0 at the outer edge, 1 at the horizon. */
  near: number;
  alpha: number;
  /** Stroke width in world units. */
  width: number;
}

/**
 * The rings falling into a black hole at `now`, outermost first. `speed` 1 is a stable
 * black hole; a shielded one falls slower and an unstable one faster. Each ring brightens
 * and thickens as it nears the horizon, so the motion reads as a pull without any glow.
 */
export function fallingRings(now: number, speed: number): FallingRing[] {
  const period = BH_RING_PERIOD_MS / Math.max(0.01, speed);
  const phase = (now % period) / period;
  const out: FallingRing[] = [];
  for (let k = 0; k < BH_RING_COUNT; k++) {
    const f = ((k / BH_RING_COUNT - phase) % 1 + 1) % 1;
    const near = 1 - f;
    out.push({
      radius: BH_RING_INNER + (BH_RING_OUTER - BH_RING_INNER) * f,
      near,
      alpha: 0.12 + 0.68 * near * near,
      width: 1 + 2.2 * near,
    });
  }
  return out.sort((a, b) => b.radius - a.radius);
}

/** How fast an unstable black hole's rings fall, rising with how long it has been eating
 *  its garrison up to BH_SPEED_UNSTABLE_MAX. */
export function unstableRingSpeed(unstableForMs: number, rampMs: number, max: number): number {
  const k = Math.min(1, Math.max(0, unstableForMs / rampMs));
  return 1 + (max - 1) * k * k;
}

/** How many dots a swarm's formation shows for `count` probes. */
export function formationSize(count: number): number {
  return Math.max(5, Math.min(16, Math.round(Math.log2(count + 1) * 1.6)));
}

/** The most formation dots the map draws in one frame, over every swarm on screen. A few
 *  thousand swarms in view at 16 dots each cost tens of thousands of arcs a frame, which
 *  is most of the frame; past this many dots each formation is thinned instead. */
export const FORMATION_DOT_BUDGET = 3000;

/** How many dots each formation may draw when `headsOnScreen` swarms share the budget:
 *  the full formation for a handful, down to the single head dot in a crowded view. */
export function formationDotCap(headsOnScreen: number): number {
  if (headsOnScreen <= 0) return 16;
  return Math.max(1, Math.min(16, Math.floor(FORMATION_DOT_BUDGET / headsOnScreen)));
}

/** How much a formation is scaled up at `zoom`, so it stays legible zoomed out. */
export function formationScale(zoom: number): number {
  return Math.max(1, 0.9 / zoom);
}

/** The furthest any part of a formation reaches from its head, in world units at scale 1:
 *  22 back, 11.8 across with the wobble, plus the largest marker (a 4.2 super-probe diamond),
 *  rounded up. */
export const FORMATION_REACH = 30;

/** One dot of a formation, relative to the swarm's head and direction of travel: `back`
 *  units behind it, `side` units across, wobbling on `phase`. */
export interface FormationDot {
  back: number;
  side: number;
  phase: number;
}

// Interior mutability, deliberately: a swarm's formation depends only on its count and seed,
// both fixed for its whole flight, so it is computed once and read every frame after. Dropped
// wholesale past FORMATION_LIMIT entries, which only many thousands of launches reach.
const FORMATION_LIMIT = 4096;
const formationMemo = new Map<string, FormationDot[]>();

/** A loose teardrop of dots trailing the head, widening further back. */
export function formation(count: number, seed: number): FormationDot[] {
  const key = `${formationSize(count)}|${seed}`;
  const hit = formationMemo.get(key);
  if (hit) return hit;
  if (formationMemo.size >= FORMATION_LIMIT) formationMemo.clear();
  const out = buildFormation(count, seed);
  formationMemo.set(key, out);
  return out;
}

function buildFormation(count: number, seed: number): FormationDot[] {
  const rnd = seededRandom(seed);
  const out: FormationDot[] = [];
  const n = formationSize(count);
  for (let i = 0; i < n; i++) {
    const back = i === 0 ? 0 : rnd() * 22;
    const side = i === 0 ? 0 : (rnd() - 0.5) * (6 + back * 0.6);
    out.push({ back, side, phase: i * 2.1 });
  }
  return out;
}

/** Share of the flight still ahead, 1 at launch and 0 on arrival. */
export function remainingFraction(launchMs: number, arrivalMs: number, now: number): number {
  if (arrivalMs <= launchMs) return 0;
  return Math.min(1, Math.max(0, (arrivalMs - now) / (arrivalMs - launchMs)));
}

/** "m:ss" for a countdown. */
export function clockLabel(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s >= 3600) return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Ease-out quad, the curve every arrival ring uses. */
export function easeOut(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return 1 - (1 - k) * (1 - k);
}
