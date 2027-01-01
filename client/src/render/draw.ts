// The map's drawing calls. Everything here takes resolved values (positions in world units,
// colours, labels already formatted) and draws them, so the game, the landing scenes and
// the image generators share one look without sharing any data plumbing.
//
// Rules this file is held to (theme.test.ts checks the first): no shadowBlur, no
// gradients, no additive blending. Strokes that should stay one screen width divide by the
// zoom; everything else scales with the world.
//
// Nothing here uses Path2D, so the same code runs on a node canvas for the generators.
import { PLANET_RADIUS, SUN_BODY_RADIUS_PX } from "../constants";
import {
  BLACK, CANVAS_TEXT, FONT_DISPLAY, FONT_FAMILY, FS, MAP_BG, MAP_GRID_MAJOR, MAP_GRID_MARK, SELECTION,
  SURFACE_BG, TEXT_MUTED, WHITE, bodyFill, inkOn, mixColor, withAlpha,
} from "../theme";
import { SLOT_LOCKED_ALPHA, SLOT_PIP_SIZE, slotPip, type FittingShape, type SlotState } from "../baseFittings";
import {
  clockLabel, easeOut, fallingRings, formation, formationScale, ringSegments, rockOutline, sunRays, traceSegments,
  type ArcSink, type Segment,
} from "./geometry";
import {
  AUTOMATION_ALPHA, AUTOMATION_CRAWL_PX_PER_MS, AUTOMATION_DOT_PX, AUTOMATION_DOT_SPACING_PX,
  BASE_OUTLINE_WIDTH, BH_HORIZON_WIDTH, BH_SHIELD_R, CAPTURE_SWEEP_MS, CHEVRON_PX, FLOAT_MS, HIT_MS, INFLUENCE_EDGE_ALPHA,
  INFLUENCE_EDGE_DASH, INFLUENCE_FILL_ALPHA, LEVEL_RING_R, LEVEL_RING_WIDTH, METEORITE_RING_R,
  METEORITE_RING_WIDTH, METEORITE_SEGMENTS, METEORITE_SEGMENT_GAP, METEORITE_UNLIT_ALPHA, OUTLINE_MIN_PX,
  OUTLINE_WIDTH, PRODUCTION_ARC_ALPHA, PRODUCTION_ARC_R, PRODUCTION_ARC_WIDTH, ROUTE_AHEAD_ALPHA,
  ROUTE_AHEAD_PX, ROUTE_AHEAD_SUPER_PX, ROUTE_BEHIND_ALPHA, ROUTE_BEHIND_PX, SEGMENT_GAP,
  SEGMENT_UNLIT_ALPHA, SELECT_GAP, SELECT_RING_PX, SUN_RAY_GAP, SUN_RAY_WIDTH, SWARM_DIAMOND, SWARM_DOT_R,
  SWARM_WOBBLE, THREAT_GAP, THREAT_RING_PX,
} from "./style";

/** The 2D context every call takes. A browser context, or a node canvas cast to one. */
export type Ctx = CanvasRenderingContext2D;

const TAU = Math.PI * 2;
const LEVEL_SEGMENTS = ringSegments(10, SEGMENT_GAP);
const METEORITE_SEGS = ringSegments(METEORITE_SEGMENTS, METEORITE_SEGMENT_GAP);

/** Count font, world units: the big number on a planet, a base, a meteorite. */
export const COUNT_PX = 21;
export const SUN_COUNT_PX = 25;
export const countFont = (px: number) => `600 ${px}px ${FONT_DISPLAY}`;

// ---------------------------------------------------------------- grid and influence

/**
 * A small cross at every grid corner, a heavier one every ten cells. Corners sit half a
 * cell off the body centres, which are on the integer grid.
 */
export function drawGridMarks(
  ctx: Ctx, view: { left: number; right: number; top: number; bottom: number }, zoom: number, cell: number,
): void {
  let step = cell;
  while (step * zoom < 30) step *= 2;
  const arm = 3.5 / zoom;
  const armMajor = 6 / zoom;
  const x0 = Math.floor((view.left - cell / 2) / step) * step + cell / 2;
  const y0 = Math.floor((view.top - cell / 2) / step) * step + cell / 2;
  const isMajor = (v: number) => Math.round((v - cell / 2) / cell) % 10 === 0;
  ctx.lineWidth = 1 / zoom;
  ctx.lineCap = "butt";
  for (const major of [false, true]) {
    ctx.beginPath();
    for (let x = x0; x <= view.right; x += step) {
      for (let y = y0; y <= view.bottom; y += step) {
        if ((isMajor(x) && isMajor(y)) !== major) continue;
        const a = major ? armMajor : arm;
        ctx.moveTo(x - a, y); ctx.lineTo(x + a, y);
        ctx.moveTo(x, y - a); ctx.lineTo(x, y + a);
      }
    }
    ctx.strokeStyle = major ? MAP_GRID_MAJOR : MAP_GRID_MARK;
    ctx.stroke();
  }
}

/** Influence radii: a faint fill and a dashed edge, one path per colour so an owner's
 *  overlapping circles fill once. */
export function drawInfluence(ctx: Ctx, discs: ReadonlyArray<{ x: number; y: number; r: number; color: string }>, zoom: number): void {
  const byColor = new Map<string, Array<{ x: number; y: number; r: number }>>();
  for (const d of discs) {
    let list = byColor.get(d.color);
    if (!list) byColor.set(d.color, (list = []));
    list.push(d);
  }
  ctx.save();
  for (const [color, list] of byColor) {
    ctx.beginPath();
    for (const d of list) { ctx.moveTo(d.x + d.r, d.y); ctx.arc(d.x, d.y, d.r, 0, TAU); }
    ctx.fillStyle = withAlpha(color, INFLUENCE_FILL_ALPHA);
    ctx.fill();
    ctx.setLineDash(INFLUENCE_EDGE_DASH.map((v) => v / zoom));
    ctx.lineWidth = 1.2 / zoom;
    ctx.strokeStyle = withAlpha(color, INFLUENCE_EDGE_ALPHA);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- segment rings

/**
 * Collects segment arcs per colour so a frame with hundreds of planets strokes each
 * colour twice (lit and unlit) instead of twice per planet. `makePath` gives a fresh
 * path; the game passes Path2D, a scene draws straight away with `null`.
 */
export class SegmentBatch {
  private readonly lit = new Map<string, ArcSink>();
  private readonly unlit = new Map<string, ArcSink>();
  private readonly makePath: () => ArcSink;
  constructor(makePath: () => ArcSink) {
    this.makePath = makePath;
  }

  add(x: number, y: number, r: number, segs: readonly Segment[], lit: number, color: string): void {
    const take = (m: Map<string, ArcSink>) => {
      let p = m.get(color);
      if (!p) m.set(color, (p = this.makePath()));
      return p;
    };
    if (lit > 0) traceSegments(take(this.lit), x, y, r, segs, 0, lit);
    // The unlit part starts where the lit part ends, a fractional segment included.
    const from = Math.ceil(lit - 1e-9);
    if (from < segs.length) traceSegments(take(this.unlit), x, y, r, segs, from, segs.length);
    if (lit % 1 > 1e-9) {
      // The rest of a partly lit segment, unlit.
      const i = Math.floor(lit);
      const s = segs[i];
      const a = s.a0 + (s.a1 - s.a0) * (lit - i);
      const p = take(this.unlit);
      p.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      p.arc(x, y, r, a, s.a1);
    }
  }

  /** Strokes everything collected and empties the batch. */
  flush(ctx: Ctx, width: number, unlitAlpha: number): void {
    ctx.save();
    ctx.lineWidth = width;
    ctx.lineCap = "butt";
    for (const [color, p] of this.unlit) {
      ctx.strokeStyle = withAlpha(color, unlitAlpha);
      ctx.stroke(p as unknown as Path2D);
    }
    for (const [color, p] of this.lit) {
      ctx.strokeStyle = color;
      ctx.stroke(p as unknown as Path2D);
    }
    ctx.restore();
    this.lit.clear();
    this.unlit.clear();
  }
}

/** One segmented ring drawn straight away: `lit` of `segs` in `color`, the rest faint. */
export function drawSegmentRing(
  ctx: Ctx, x: number, y: number, r: number, segs: readonly Segment[], lit: number, color: string,
  width: number, unlitAlpha: number,
): void {
  ctx.save();
  ctx.lineWidth = width;
  ctx.lineCap = "butt";
  ctx.beginPath();
  traceSegments(ctx, x, y, r, segs, Math.ceil(lit - 1e-9), segs.length);
  if (lit % 1 > 1e-9) {
    const i = Math.floor(lit);
    const s = segs[i];
    const a = s.a0 + (s.a1 - s.a0) * (lit - i);
    ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.arc(x, y, r, a, s.a1);
  }
  ctx.strokeStyle = withAlpha(color, unlitAlpha);
  ctx.stroke();
  ctx.beginPath();
  traceSegments(ctx, x, y, r, segs, 0, lit);
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- bodies

/** Which details a body draws at the current zoom. */
export interface Lod {
  gauge: boolean;
  counts: boolean;
}

/** A capture in progress: the old outline, redrawn in the new colour from `fromAngle`. */
export interface CaptureSweep {
  oldColor: string;
  /** 0 at the landing, 1 when the new colour has gone all the way round. */
  progress: number;
  fromAngle: number;
}

export function captureProgress(start: number, now: number): number {
  return Math.min(1, Math.max(0, (now - start) / CAPTURE_SWEEP_MS));
}

function outline(ctx: Ctx, color: string, width: number, zoom: number, sweep: CaptureSweep | null | undefined): void {
  ctx.lineWidth = Math.max(width, OUTLINE_MIN_PX / zoom);
  ctx.strokeStyle = sweep ? sweep.oldColor : color;
  ctx.stroke();
}

/** The new owner's colour going round the outline of a body being captured. */
function sweepArc(ctx: Ctx, x: number, y: number, r: number, color: string, zoom: number, sweep: CaptureSweep): void {
  const k = easeOut(sweep.progress);
  ctx.beginPath();
  ctx.arc(x, y, r, sweep.fromAngle, sweep.fromAngle + TAU * k);
  ctx.lineWidth = Math.max(4, 2 / zoom);
  ctx.lineCap = "round";
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.lineCap = "butt";
}

function count(ctx: Ctx, x: number, y: number, text: string, px: number, color: string, superDiamond = false): void {
  ctx.font = countFont(px);
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  if (!superDiamond) {
    ctx.textAlign = "center";
    ctx.fillText(text, x, y + 1);
    return;
  }
  const w = ctx.measureText(text).width;
  const g = px * 0.32;
  const gap = px * 0.22;
  const left = x - (w + g * 1.4 + gap) / 2;
  ctx.beginPath();
  diamond(ctx, left + g * 0.7, y, g);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.fillText(text, left + g * 1.4 + gap, y + 1);
}

/** A diamond centred at (x, y), `s` from centre to top. The super-probe glyph. */
export function diamond(ctx: { moveTo(x: number, y: number): void; lineTo(x: number, y: number): void; closePath(): void }, x: number, y: number, s: number): void {
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s * 0.7, y);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s * 0.7, y);
  ctx.closePath();
}

export interface PlanetDraw {
  x: number;
  y: number;
  /** Owner colour, or the neutral ring colour. */
  color: string;
  owned: boolean;
  /** Fill for an unowned planet, and the colour its count is drawn in. */
  neutralFill: string;
  neutralText: string;
  level: number;
  count: string;
  /** 0..1 through the current production tick, or null for an unowned planet. */
  production: number | null;
  /** 0..1 pulse for the next level segment when an upgrade is affordable, else null. */
  upgradePulse: number | null;
  autoUpgrade: boolean;
  idle: boolean;
  capture?: CaptureSweep | null;
}

/**
 * A planet: disc filled from the owner's colour, outline, the level ring outside, the
 * production clock inside, the count in white. `gauge` batches the level ring when given.
 */
export function drawPlanet(ctx: Ctx, p: PlanetDraw, zoom: number, lod: Lod, gauge?: SegmentBatch): void {
  const r = PLANET_RADIUS;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, TAU);
  ctx.fillStyle = p.owned ? bodyFill(p.color) : p.neutralFill;
  ctx.fill();
  outline(ctx, p.color, OUTLINE_WIDTH, zoom, p.capture);
  if (p.capture) sweepArc(ctx, p.x, p.y, r, p.color, zoom, p.capture);
  if (lod.gauge) {
    if (gauge) gauge.add(p.x, p.y, LEVEL_RING_R, LEVEL_SEGMENTS, p.level, p.color);
    else drawSegmentRing(ctx, p.x, p.y, LEVEL_RING_R, LEVEL_SEGMENTS, p.level, p.color, LEVEL_RING_WIDTH, SEGMENT_UNLIT_ALPHA);
    if (p.upgradePulse !== null && p.level < LEVEL_SEGMENTS.length) {
      const s = LEVEL_SEGMENTS[Math.floor(p.level)];
      ctx.beginPath();
      ctx.arc(p.x, p.y, LEVEL_RING_R, s.a0, s.a1);
      ctx.lineWidth = LEVEL_RING_WIDTH;
      ctx.strokeStyle = withAlpha(p.color, 0.25 + 0.75 * p.upgradePulse);
      ctx.stroke();
    }
    if (p.production !== null) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, PRODUCTION_ARC_R, -Math.PI / 2, -Math.PI / 2 + TAU * p.production);
      ctx.lineWidth = PRODUCTION_ARC_WIDTH;
      ctx.strokeStyle = withAlpha(p.color, PRODUCTION_ARC_ALPHA);
      ctx.stroke();
    }
    // Both badges sit on a gap between two level segments, so neither hides a segment's
    // middle: auto-upgrade between the first and second, idle between the ninth and tenth.
    if (p.autoUpgrade) badge(ctx, p.x, p.y, -0.3 * Math.PI, p.color, zoom, "upgrade");
    if (p.idle) badge(ctx, p.x, p.y, -0.7 * Math.PI, TEXT_MUTED, zoom, "idle");
  }
  if (lod.counts) count(ctx, p.x, p.y, p.count, COUNT_PX, p.owned ? CANVAS_TEXT : p.neutralText);
}

/** A small round badge on the level ring: a chevron for auto-upgrade, a pause mark for a
 *  planet with nothing to do. */
function badge(ctx: Ctx, cx: number, cy: number, angle: number, color: string, zoom: number, kind: "upgrade" | "idle"): void {
  const x = cx + Math.cos(angle) * LEVEL_RING_R;
  const y = cy + Math.sin(angle) * LEVEL_RING_R;
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, TAU);
  ctx.fillStyle = MAP_BG;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, 1 / zoom);
  ctx.strokeStyle = color;
  ctx.stroke();
  if (kind === "upgrade") {
    ctx.beginPath();
    ctx.moveTo(x - 3.5, y + 1.8);
    ctx.lineTo(x, y - 2);
    ctx.lineTo(x + 3.5, y + 1.8);
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.lineCap = "butt";
  } else {
    ctx.fillStyle = color;
    ctx.fillRect(x - 3, y - 3.5, 2, 7);
    ctx.fillRect(x + 1, y - 3.5, 2, 7);
  }
}

export interface MeteoriteDraw {
  x: number;
  y: number;
  seed: number;
  /** Owner colour, or null while it is still neutral. */
  ownerColor: string | null;
  amber: string;
  neutralText: string;
  count: string;
  /** Share of the hour left, 0..1. */
  remaining: number;
  capture?: CaptureSweep | null;
}

/** A meteorite: the only body with an irregular outline, and its hour as twelve segments. */
export function drawMeteorite(ctx: Ctx, m: MeteoriteDraw, zoom: number, lod: Lod): void {
  const pts = rockOutline(m.seed, PLANET_RADIUS);
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(m.x + p.x, m.y + p.y) : ctx.moveTo(m.x + p.x, m.y + p.y)));
  ctx.closePath();
  const color = m.ownerColor ?? m.amber;
  ctx.fillStyle = bodyFill(color);
  ctx.fill();
  ctx.lineJoin = "round";
  outline(ctx, color, OUTLINE_WIDTH, zoom, m.capture);
  if (m.capture) sweepArc(ctx, m.x, m.y, PLANET_RADIUS * 0.9, color, zoom, m.capture);
  if (lod.gauge) {
    drawSegmentRing(ctx, m.x, m.y, METEORITE_RING_R, METEORITE_SEGS, m.remaining * METEORITE_SEGMENTS, m.amber,
      METEORITE_RING_WIDTH, METEORITE_UNLIT_ALPHA);
  }
  if (lod.counts) count(ctx, m.x, m.y, m.count, COUNT_PX, m.ownerColor ? CANVAS_TEXT : m.neutralText);
}

export interface SunDraw {
  x: number;
  y: number;
  color: string;
  count: string;
  capture?: CaptureSweep | null;
}

/** A sun: a disc in the owner's colour with sixteen rays turning slowly, count knocked out. */
export function drawSun(ctx: Ctx, s: SunDraw, zoom: number, lod: Lod, now: number, still: boolean): void {
  const r = SUN_BODY_RADIUS_PX;
  const inner = r + SUN_RAY_GAP;
  ctx.beginPath();
  for (const ray of sunRays(now, still)) {
    ctx.moveTo(s.x + Math.cos(ray.angle) * inner, s.y + Math.sin(ray.angle) * inner);
    ctx.lineTo(s.x + Math.cos(ray.angle) * (inner + ray.length), s.y + Math.sin(ray.angle) * (inner + ray.length));
  }
  ctx.lineWidth = SUN_RAY_WIDTH;
  ctx.lineCap = "round";
  ctx.strokeStyle = s.capture ? s.capture.oldColor : s.color;
  ctx.stroke();
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, TAU);
  ctx.fillStyle = s.capture && s.capture.progress < 0.5 ? s.capture.oldColor : s.color;
  ctx.fill();
  if (s.capture) sweepArc(ctx, s.x, s.y, r + 1, s.color, zoom, s.capture);
  if (lod.counts) count(ctx, s.x, s.y, s.count, SUN_COUNT_PX, inkOn(s.color) === BLACK ? MAP_BG : WHITE, true);
}

export type BlackHolePhase = "shielded" | "capturable" | "stable" | "unstable";

export interface BlackHoleDraw {
  x: number;
  y: number;
  /** Owner colour, or the neutral ring colour. */
  color: string;
  /** The colour the rings and horizon take: amber when unstable, else `color`. */
  ringColor: string;
  phase: BlackHolePhase;
  /** How fast the rings fall: 1 for a stable one. */
  speed: number;
  count: string;
  /** Shield barrier colour. */
  shield: string;
}

/** A black hole: dashed rings falling in and turning faster near the horizon, a black
 *  disc with its photon ring. Unstable breaks the photon ring into flickering pieces. */
export function drawBlackHole(ctx: Ctx, b: BlackHoleDraw, zoom: number, lod: Lod, now: number, still: boolean): void {
  const r = SUN_BODY_RADIUS_PX;
  const t = still ? 0 : now;
  ctx.save();
  ctx.lineCap = "round";
  for (const ring of fallingRings(t, b.speed)) {
    const R = r * ring.radius;
    ctx.setLineDash([R * 0.42, R * 0.3]);
    ctx.lineDashOffset = -((t * 0.02 * b.speed * (0.6 + 1.6 * ring.near)) % (R * 0.72 * 64));
    ctx.lineWidth = Math.max(1.2 / zoom, ring.width);
    ctx.strokeStyle = withAlpha(b.ringColor, ring.alpha);
    ctx.beginPath();
    ctx.arc(b.x, b.y, R, 0, TAU);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  if (b.phase === "shielded") {
    ctx.setLineDash([8 / zoom, 6 / zoom]);
    ctx.lineWidth = Math.max(1.5 / zoom, 1.5);
    ctx.strokeStyle = withAlpha(b.shield, 0.8);
    ctx.beginPath();
    ctx.arc(b.x, b.y, r * BH_SHIELD_R, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.beginPath();
  ctx.arc(b.x, b.y, r, 0, TAU);
  ctx.fillStyle = BLACK;
  ctx.fill();
  ctx.lineWidth = Math.max(BH_HORIZON_WIDTH, 1.4 / zoom);
  ctx.lineCap = "butt";
  ctx.strokeStyle = b.ringColor;
  ctx.beginPath();
  if (b.phase === "unstable") {
    const j = t / 900;
    for (let i = 0; i < 7; i++) {
      const a0 = (i / 7) * TAU + Math.sin(j + i * 1.7) * 0.12;
      const a1 = a0 + (TAU / 7) * (0.62 + 0.18 * Math.sin(j * 1.3 + i));
      ctx.moveTo(b.x + Math.cos(a0) * r, b.y + Math.sin(a0) * r);
      ctx.arc(b.x, b.y, r, a0, a1);
    }
  } else ctx.arc(b.x, b.y, r, 0, TAU);
  ctx.stroke();
  ctx.restore();
  if (lod.counts) count(ctx, b.x, b.y, b.count, 22, CANVAS_TEXT);
}

/**
 * A collapse, `t` ms in: the rings rush in (0..900), the horizon closes (900..1500), one
 * white ring goes out (1500..2400). `victory` false is a galaxy that ran dry: it gets the
 * first two stages in grey and no ring.
 */
export const COLLAPSE_MS = 2400;
export function drawCollapse(ctx: Ctx, x: number, y: number, color: string, t: number, victory: boolean, zoom: number): void {
  const r = SUN_BODY_RADIUS_PX;
  ctx.save();
  if (t < 1500) {
    const shrink = t < 900 ? 0 : easeOut((t - 900) / 600);
    const speed = 1 + 7 * Math.min(1, t / 900);
    ctx.lineCap = "round";
    for (const ring of fallingRings(t * 4, speed)) {
      const R = r * ring.radius * (1 - shrink);
      if (R < 1) continue;
      ctx.setLineDash([R * 0.42, R * 0.3]);
      ctx.lineDashOffset = -t * 0.3;
      ctx.lineWidth = Math.max(1.2 / zoom, ring.width);
      ctx.strokeStyle = withAlpha(color, Math.min(1, ring.alpha + 0.2));
      ctx.beginPath();
      ctx.arc(x, y, R, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const hr = r * (1 - shrink);
    if (hr > 0.5) {
      ctx.beginPath();
      ctx.arc(x, y, hr, 0, TAU);
      ctx.fillStyle = BLACK;
      ctx.fill();
      ctx.lineWidth = Math.max(BH_HORIZON_WIDTH, 1.4 / zoom);
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  } else if (victory && t < COLLAPSE_MS) {
    const k = easeOut((t - 1500) / 900);
    ctx.beginPath();
    ctx.arc(x, y, r * (0.3 + 3.7 * k), 0, TAU);
    ctx.lineWidth = Math.max(1.5 / zoom, 4 * (1 - k));
    ctx.strokeStyle = withAlpha(WHITE, 1 - k);
    ctx.stroke();
  }
  ctx.restore();
}

export interface BaseDraw {
  x: number;
  y: number;
  color: string;
  /** Dormant or neutral: dashed hull, dimmed modules, dim count. */
  idle: boolean;
  shapes: readonly FittingShape[];
  pips: readonly SlotState[];
  count: string;
  capture?: CaptureSweep | null;
}

/** A base: hexagon hull, one block per module step on its side, slot pips under the
 *  super-probe count. */
export function drawBase(ctx: Ctx, b: BaseDraw, zoom: number, lod: Lod): void {
  const r = PLANET_RADIUS;
  ctx.save();
  ctx.globalAlpha = b.idle ? 0.4 : 1;
  ctx.fillStyle = b.color;
  ctx.strokeStyle = b.color;
  for (const s of b.shapes) {
    if (s.kind === "rect") ctx.fillRect(b.x + s.x, b.y + s.y, s.w, s.h);
    else {
      ctx.lineWidth = Math.max(s.width, 1.2 / zoom);
      ctx.beginPath();
      if (s.kind === "line") { ctx.moveTo(b.x + s.x0, b.y + s.y0); ctx.lineTo(b.x + s.x1, b.y + s.y1); }
      else ctx.arc(b.x + s.cx, b.y + s.cy, s.r, 0, TAU);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const px = b.x + Math.cos(a) * r, py = b.y + Math.sin(a) * r;
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = b.idle ? idleFill(b.color) : bodyFill(b.color);
  ctx.fill();
  ctx.lineJoin = "round";
  if (b.idle) ctx.setLineDash([8, 6]);
  outline(ctx, b.color, BASE_OUTLINE_WIDTH, zoom, b.capture);
  ctx.setLineDash([]);
  ctx.restore();
  if (lod.counts) count(ctx, b.x, b.y - 5, b.count, 19, b.idle ? TEXT_MUTED : CANVAS_TEXT, true);
  if (lod.gauge) {
    const h = SLOT_PIP_SIZE / 2;
    ctx.save();
    ctx.fillStyle = b.color;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 1;
    b.pips.forEach((state, i) => {
      const p = slotPip(i);
      const x = b.x + p.x, y = b.y + p.y;
      if (state === "used") ctx.fillRect(x - h, y - h, SLOT_PIP_SIZE, SLOT_PIP_SIZE);
      else if (state === "free") ctx.strokeRect(x - h + 0.5, y - h + 0.5, SLOT_PIP_SIZE - 1, SLOT_PIP_SIZE - 1);
      else { ctx.globalAlpha = SLOT_LOCKED_ALPHA; ctx.fillRect(x - h, y - h, SLOT_PIP_SIZE, SLOT_PIP_SIZE); ctx.globalAlpha = 1; }
    });
    ctx.restore();
  }
}

/** Half the usual tint, for a base that is not working. */
function idleFill(color: string): string {
  return mixColor(color, MAP_BG, 0.08);
}

// ---------------------------------------------------------------- swarms and automations

export interface SwarmDraw {
  /** Route start and end, already pulled back to the bodies' edges. */
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  /** 0 at launch, 1 on arrival. */
  progress: number;
  color: string;
  superProbes: boolean;
  count: number;
  seed: number;
  /** Faint: someone else's fight, not yours. */
  quiet: boolean;
}

export function swarmHead(s: SwarmDraw): { x: number; y: number; ux: number; uy: number } {
  const dx = s.ex - s.sx, dy = s.ey - s.sy;
  const d = Math.hypot(dx, dy) || 1;
  return { x: s.sx + dx * s.progress, y: s.sy + dy * s.progress, ux: dx / d, uy: dy / d };
}

/** The route: a hairline behind the swarm, the line ahead of it, a chevron at the target. */
export function drawSwarmRoute(ctx: Ctx, s: SwarmDraw, zoom: number): void {
  const h = swarmHead(s);
  ctx.save();
  ctx.globalAlpha = s.quiet ? 0.45 : 1;
  ctx.lineCap = "butt";
  ctx.lineWidth = ROUTE_BEHIND_PX / zoom;
  ctx.strokeStyle = withAlpha(s.color, ROUTE_BEHIND_ALPHA);
  ctx.beginPath(); ctx.moveTo(s.sx, s.sy); ctx.lineTo(h.x, h.y); ctx.stroke();
  ctx.lineWidth = (s.superProbes ? ROUTE_AHEAD_SUPER_PX : ROUTE_AHEAD_PX) / zoom;
  ctx.strokeStyle = withAlpha(s.color, ROUTE_AHEAD_ALPHA);
  ctx.beginPath(); ctx.moveTo(h.x, h.y); ctx.lineTo(s.ex, s.ey); ctx.stroke();
  chevron(ctx, s.ex, s.ey, h.ux, h.uy, CHEVRON_PX / zoom);
  ctx.lineWidth = 2 / zoom;
  ctx.lineJoin = "round";
  ctx.strokeStyle = s.color;
  ctx.stroke();
  ctx.restore();
}

/** An open chevron whose tip sits at (x, y), pointing along (ux, uy). Starts a new path. */
export function chevron(ctx: Ctx, x: number, y: number, ux: number, uy: number, size: number): void {
  const nx = -uy, ny = ux;
  ctx.beginPath();
  ctx.moveTo(x - ux * size + nx * size * 0.8, y - uy * size + ny * size * 0.8);
  ctx.lineTo(x, y);
  ctx.lineTo(x - ux * size - nx * size * 0.8, y - uy * size - ny * size * 0.8);
}

/** The swarm itself: a small formation trailing its head, dots or super-probe diamonds.
 *  `maxDots` thins it in a crowded view; the first dot is always the head itself. */
export function drawSwarmHead(ctx: Ctx, s: SwarmDraw, zoom: number, now: number, still: boolean, maxDots = Infinity): void {
  const h = swarmHead(s);
  const nx = -h.uy, ny = h.ux;
  const scale = formationScale(zoom);
  ctx.save();
  ctx.globalAlpha = s.quiet ? 0.45 : 1;
  ctx.fillStyle = s.color;
  ctx.beginPath();
  const dots = formation(s.count, s.seed);
  const n = Math.min(dots.length, maxDots);
  for (let i = 0; i < n; i++) {
    const d = dots[i];
    const wob = still ? 0 : Math.sin(now * 0.004 + d.phase) * SWARM_WOBBLE;
    const x = h.x - h.ux * d.back * scale + nx * (d.side + wob) * scale;
    const y = h.y - h.uy * d.back * scale + ny * (d.side + wob) * scale;
    if (s.superProbes) diamond(ctx, x, y, SWARM_DIAMOND * scale);
    else { ctx.moveTo(x + SWARM_DOT_R * scale, y); ctx.arc(x, y, SWARM_DOT_R * scale, 0, TAU); }
  }
  ctx.fill();
  ctx.restore();
}

/**
 * Standing automations of one colour: dotted lines crawling from source to target.
 * `lines` are already pulled back to the bodies' edges.
 */
export function drawAutomationLines(
  ctx: Ctx, lines: ReadonlyArray<{ sx: number; sy: number; ex: number; ey: number }>, color: string, zoom: number,
  now: number, still: boolean,
): void {
  if (lines.length === 0) return;
  const spacing = AUTOMATION_DOT_SPACING_PX / zoom;
  ctx.save();
  ctx.setLineDash([0.001, spacing]);
  ctx.lineDashOffset = still ? 0 : -(((now * AUTOMATION_CRAWL_PX_PER_MS) / zoom) % spacing);
  ctx.lineWidth = AUTOMATION_DOT_PX / zoom;
  ctx.lineCap = "round";
  ctx.strokeStyle = withAlpha(color, AUTOMATION_ALPHA);
  ctx.beginPath();
  for (const l of lines) { ctx.moveTo(l.sx, l.sy); ctx.lineTo(l.ex, l.ey); }
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- arrivals

/** A hit: one ring outward from the body in the sender's colour. `t` in ms. */
export function drawHitRing(ctx: Ctx, x: number, y: number, r: number, color: string, t: number, zoom: number): void {
  if (t >= HIT_MS) return;
  const e = easeOut(t / HIT_MS);
  ctx.beginPath();
  ctx.arc(x, y, r * (1.02 + 0.85 * e), 0, TAU);
  ctx.lineWidth = Math.max(1 / zoom, 4 * (1 - e) + 0.5);
  ctx.strokeStyle = withAlpha(color, 1 - e);
  ctx.stroke();
}

/** A reinforcement: one ring drawn in onto the body. */
export function drawReinforceRing(ctx: Ctx, x: number, y: number, r: number, color: string, t: number, zoom: number): void {
  if (t >= HIT_MS) return;
  const e = easeOut(t / HIT_MS);
  ctx.beginPath();
  ctx.arc(x, y, r * (1.8 - 0.78 * e), 0, TAU);
  ctx.lineWidth = Math.max(1 / zoom, 2.5);
  ctx.strokeStyle = withAlpha(color, Math.sin(Math.PI * e) * 0.9);
  ctx.stroke();
}

/** The floating number over an arrival, in screen space. Returns false once it is over. */
export function drawFloat(ctx: Ctx, sx: number, sy: number, text: string, color: string, t: number): boolean {
  if (t >= FLOAT_MS) return false;
  const k = t / FLOAT_MS;
  ctx.save();
  ctx.globalAlpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
  screenLabel(ctx, sx, sy - 22 * easeOut(k), text, color, `700 ${FS.sm}px ${FONT_DISPLAY}`);
  ctx.restore();
  return true;
}

// ---------------------------------------------------------------- rings around a body

/** The hostile-swarm countdown: a faint full ring and the part still to go, emptying
 *  clockwise from the top. `outer` is the body's outer radius. */
export function drawThreatRing(ctx: Ctx, x: number, y: number, outer: number, remaining: number, color: string, zoom: number): void {
  const R = outer + THREAT_GAP;
  ctx.save();
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.arc(x, y, R, 0, TAU);
  ctx.lineWidth = 2 / zoom;
  ctx.strokeStyle = withAlpha(color, 0.22);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + TAU * remaining);
  ctx.lineWidth = THREAT_RING_PX / zoom;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.restore();
}

/** Adds a selection ring to the current path, outside every other ring. */
export function traceSelectionRing(ctx: { moveTo(x: number, y: number): void; arc(x: number, y: number, r: number, a0: number, a1: number): void }, x: number, y: number, outer: number): void {
  const R = outer + SELECT_GAP;
  ctx.moveTo(x + R, y);
  ctx.arc(x, y, R, 0, TAU);
}
export const SELECTION_COLOR = SELECTION;
export const SELECTION_WIDTH_PX = SELECT_RING_PX;

// ---------------------------------------------------------------- screen-space text

/** Text with a dark keyline so it reads over any body or line. Screen space. */
export function screenLabel(ctx: Ctx, x: number, y: number, text: string, color: string, font = `600 ${FS.xs}px ${FONT_FAMILY}`): void {
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.strokeStyle = MAP_BG;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

/** A count pill: the swarm's or the automation's number on the floating surface colour,
 *  outlined in its owner's colour. `glyph` adds the super-probe diamond or the loop mark. */
export function drawPill(ctx: Ctx, x: number, y: number, text: string, border: string, glyph: "none" | "diamond" | "loop" = "none"): void {
  ctx.save();
  ctx.font = `600 ${FS.xs}px ${FONT_DISPLAY}`;
  const glyphW = glyph === "loop" ? 14 : glyph === "diamond" ? 10 : 0;
  const w = ctx.measureText(text).width + 14 + glyphW;
  const h = 20;
  const lx = x - w / 2, ly = y - h / 2;
  ctx.beginPath();
  roundRect(ctx, lx, ly, w, h, 6);
  ctx.fillStyle = SURFACE_BG;
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = border;
  ctx.stroke();
  let tx = lx + 7;
  if (glyph === "loop") {
    ctx.beginPath();
    ctx.arc(tx + 5, y, 4.2, -Math.PI * 0.15, Math.PI * 1.55);
    ctx.lineWidth = 1.6;
    ctx.stroke();
    const a = Math.PI * 1.55;
    const px = tx + 5 + Math.cos(a) * 4.2, py = y + Math.sin(a) * 4.2;
    ctx.beginPath();
    ctx.moveTo(px - 2.5, py - 1.6); ctx.lineTo(px + 0.4, py); ctx.lineTo(px - 1.8, py + 2.6);
    ctx.stroke();
    tx += glyphW;
  } else if (glyph === "diamond") {
    ctx.beginPath();
    diamond(ctx, tx + 3, y, 4);
    ctx.fillStyle = border;
    ctx.fill();
    tx += glyphW;
  }
  ctx.fillStyle = CANVAS_TEXT;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, tx, y + 0.5);
  ctx.restore();
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The countdown text beside a threat ring, screen space. */
export function drawThreatLabel(ctx: Ctx, sx: number, sy: number, ringScreenR: number, ms: number, color: string): void {
  screenLabel(ctx, sx + ringScreenR * 0.72 + 18, sy - ringScreenR * 0.72 - 4, clockLabel(ms), color, `600 ${FS.xs}px ${FONT_DISPLAY}`);
}

// ---------------------------------------------------------------- zoomed out

export type GlyphKind = "planet" | "planetIdle" | "sun" | "base" | "baseIdle" | "meteorite" | "blackhole";

/** What a glyph's outline needs from a path: a 2D context or a Path2D. */
export interface GlyphSink extends ArcSink {
  lineTo(x: number, y: number): void;
  closePath(): void;
}

/** Whether a glyph is drawn as an outline rather than filled. */
function hollow(kind: GlyphKind): boolean {
  return kind === "planetIdle" || kind === "baseIdle";
}

/**
 * Adds a glyph's outline at (x, y) to `path`. Sizes are screen pixels times `k`, the world
 * units per screen pixel the caller draws at, so a glyph keeps its pixel size at any zoom.
 */
export function traceGlyph(path: GlyphSink, kind: GlyphKind, x: number, y: number, k: number): void {
  switch (kind) {
    case "planet":
    case "planetIdle": {
      const r = (kind === "planet" ? 3 : 2.6) * k;
      path.moveTo(x + r, y);
      path.arc(x, y, r, 0, TAU);
      return;
    }
    case "sun":
      diamond(path, x, y, 6 * k);
      return;
    case "base":
    case "baseIdle":
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        if (i) path.lineTo(x + Math.cos(a) * 5 * k, y + Math.sin(a) * 5 * k);
        else path.moveTo(x + 5 * k, y);
      }
      path.closePath();
      return;
    case "meteorite":
      path.moveTo(x, y - 4.5 * k);
      path.lineTo(x + 4 * k, y + 3 * k);
      path.lineTo(x - 4 * k, y + 3 * k);
      path.closePath();
      return;
    case "blackhole":
      path.moveTo(x + 8 * k, y);
      path.arc(x, y, 8 * k, 0, TAU);
      return;
  }
}

/**
 * A body on the zoomed-out map, in screen space: each kind keeps its own shape at a fixed
 * pixel size, so the map still says what is where without any text. One at a time; the
 * zoomed-out map batches its thousands of bodies through GlyphBatch instead.
 */
export function drawGlyph(ctx: Ctx, kind: GlyphKind, x: number, y: number, color: string, ring?: string): void {
  ctx.beginPath();
  traceGlyph(ctx, kind, x, y, 1);
  if (kind === "blackhole") {
    ctx.fillStyle = BLACK;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = ring ?? color;
    ctx.stroke();
  } else if (hollow(kind)) {
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = color;
    ctx.stroke();
  } else {
    ctx.fillStyle = color;
    ctx.fill();
  }
}

/**
 * Glyphs collected per kind and colour, then filled or stroked once each: a zoomed-out empire
 * of thousands of bodies costs a handful of draws a frame. `makePath` gives a fresh path; the
 * game passes Path2D.
 */
export class GlyphBatch {
  private readonly groups = new Map<string, { kind: GlyphKind; color: string; path: GlyphSink }>();
  private readonly makePath: () => GlyphSink;
  constructor(makePath: () => GlyphSink) {
    this.makePath = makePath;
  }

  /** `k` is world units per screen pixel; every add between flushes must use the same one. */
  add(kind: GlyphKind, x: number, y: number, color: string, k: number): void {
    const key = `${kind}|${color}`;
    let g = this.groups.get(key);
    if (!g) this.groups.set(key, (g = { kind, color, path: this.makePath() }));
    traceGlyph(g.path, kind, x, y, k);
  }

  flush(ctx: Ctx, k: number): void {
    for (const g of this.groups.values()) {
      if (hollow(g.kind)) {
        ctx.lineWidth = 1.4 * k;
        ctx.strokeStyle = g.color;
        ctx.stroke(g.path as unknown as Path2D);
      } else {
        ctx.fillStyle = g.color;
        ctx.fill(g.path as unknown as Path2D);
      }
    }
    this.groups.clear();
  }
}

/** A countdown ring around a glyph on the zoomed-out map. */
export function drawGlyphThreat(ctx: Ctx, x: number, y: number, remaining: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y, 8, 0, TAU);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = withAlpha(color, 0.3);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 8, -Math.PI / 2, -Math.PI / 2 + TAU * remaining);
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  ctx.stroke();
}
