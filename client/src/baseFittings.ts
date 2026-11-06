import { MAX_LEVEL, PLANET_RADIUS } from "./constants";
import { BASE_LINES, LINE_STEPS, type BaseLine, type Fit } from "./baseModules";
import type { GaugeTick } from "./planetGauge";

/**
 * What a base has built, drawn onto its hull, and the slot gauge inside it.
 *
 * Each module line owns one part of the hexagon, so the outline says what a base does
 * before any text is read (base-proposals/modules.html):
 *
 *   energy ... the left and right vertices: panels, one more cell per step
 *   radius ... the top edge: a mast, then a dish, then broadcast arcs
 *   launch ... the bottom edge: a docking clamp, then a clamp holding a gate ring
 *   defence .. the four diagonal edges: armour plates, then double plates
 *
 * Every base is drawn at PLANET_RADIUS, so the geometry depends only on (line, step) and is
 * built once into FITTING_SHAPES. The draw pass only translates and strokes. Pure
 * arithmetic, testable without a canvas, like planetGauge.ts.
 */

const R = PLANET_RADIUS;
/** Distance from the centre to the middle of a hexagon edge. */
export const BASE_APOTHEM = R * Math.cos(Math.PI / 6);

/** Primitives in world units, as offsets from the base centre. `width` is a stroke width
 *  in world units before the draw pass applies its screen-pixel floor. */
export type FittingShape =
  | { kind: "line"; x0: number; y0: number; x1: number; y1: number; width: number }
  /** A rectangle stroked at `width` and filled at `fillAlpha` of the owner colour. */
  | { kind: "rect"; x: number; y: number; w: number; h: number; width: number; fillAlpha: number }
  /** A circular arc from `a0` to `a1` (radians, clockwise on canvas). A full circle with
   *  `fillAlpha > 0` is also filled. */
  | { kind: "arc"; cx: number; cy: number; r: number; a0: number; a1: number; width: number; fillAlpha: number; alpha: number }
  /** A filled disc. */
  | { kind: "dot"; cx: number; cy: number; r: number };

function line(x0: number, y0: number, x1: number, y1: number, width: number): FittingShape {
  return { kind: "line", x0, y0, x1, y1, width };
}

function energy(step: number): FittingShape[] {
  const len = [0, 8, 12, 15][step];
  const h = 16;
  const out: FittingShape[] = [];
  for (const s of [1, -1]) {
    out.push(line(s * R, 0, s * (R + 5), 0, 2));
    const x = s > 0 ? R + 5 : -(R + 5 + len);
    out.push({ kind: "rect", x, y: -h / 2, w: len, h, width: 1.5, fillAlpha: step === 3 ? 0.5 : 0.15 });
    for (let c = 1; c < step; c++) {
      const cx = x + (len * c) / step;
      out.push(line(cx, -h / 2, cx, h / 2, 1));
    }
  }
  return out;
}

function radius(step: number): FittingShape[] {
  const out: FittingShape[] = [line(0, -BASE_APOTHEM, 0, -44, 2)];
  if (step === 1) {
    out.push({ kind: "dot", cx: 0, cy: -47, r: 3 });
    return out;
  }
  // A dish: a bowl opening upwards, with its feed in the middle.
  out.push({ kind: "arc", cx: 0, cy: -53, r: 9, a0: Math.PI * 0.18, a1: Math.PI * 0.82, width: 2, fillAlpha: 0, alpha: 1 });
  out.push({ kind: "dot", cx: 0, cy: -50, r: 1.8 });
  if (step === 3) {
    out.push({ kind: "arc", cx: 0, cy: -50, r: 6, a0: Math.PI * 1.28, a1: Math.PI * 1.72, width: 1.5, fillAlpha: 0, alpha: 0.9 });
    out.push({ kind: "arc", cx: 0, cy: -50, r: 9, a0: Math.PI * 1.28, a1: Math.PI * 1.72, width: 1.5, fillAlpha: 0, alpha: 0.55 });
  }
  return out;
}

function launch(step: number): FittingShape[] {
  const px = step === 1 ? 9 : 13;
  const foot = step === 1 ? 46 : 44;
  const out: FittingShape[] = [];
  for (const s of [1, -1]) {
    out.push(line(s * px, BASE_APOTHEM, s * px, foot, 2));
    out.push(line(s * px, foot, s * (px - 4), foot, 2));
  }
  if (step === 2) {
    out.push(line(0, BASE_APOTHEM, 0, 41, 1.5));
    out.push({ kind: "arc", cx: 0, cy: 48, r: 7, a0: 0, a1: Math.PI * 2, width: 2.5, fillAlpha: 0.25, alpha: 1 });
  }
  return out;
}

function defence(step: number): FittingShape[] {
  const out: FittingShape[] = [];
  // The four diagonal edges, by their outward normals.
  for (const deg of [-30, 30, 150, 210]) {
    const a = (deg * Math.PI) / 180;
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    const plate = (d: number, half: number, width: number) => {
      const cx = nx * (BASE_APOTHEM + d);
      const cy = ny * (BASE_APOTHEM + d);
      out.push(line(cx + ny * half, cy - nx * half, cx - ny * half, cy + nx * half, width));
    };
    plate(5, 11, 3);
    if (step === 2) plate(10, 6, 2.5);
  }
  return out;
}

const BUILDERS: Record<BaseLine, (step: number) => FittingShape[]> = { energy, radius, launch, defence };

/** `FITTING_SHAPES[line][step - 1]`: the shapes a line draws at that step. */
export const FITTING_SHAPES: Record<BaseLine, FittingShape[][]> = Object.fromEntries(
  BASE_LINES.map((l) => [l, LINE_STEPS[l].map((_, i) => BUILDERS[l](i + 1))]),
) as Record<BaseLine, FittingShape[][]>;

/** Every shape a fit draws, in line order. */
export function fitShapes(fit: Fit): FittingShape[] {
  const out: FittingShape[] = [];
  for (const l of BASE_LINES) if (fit[l] > 0) out.push(...FITTING_SHAPES[l][fit[l] - 1]);
  return out;
}

/** The furthest any part of a shape reaches from the base centre, stroke included. */
export function shapeReach(s: FittingShape): number {
  switch (s.kind) {
    case "line":
      return Math.max(Math.hypot(s.x0, s.y0), Math.hypot(s.x1, s.y1)) + s.width / 2;
    case "rect": {
      const xs = [s.x, s.x + s.w];
      const ys = [s.y, s.y + s.h];
      return Math.max(...xs.flatMap((x) => ys.map((y) => Math.hypot(x, y)))) + s.width / 2;
    }
    case "arc": {
      // Sampled: a partial arc reaches much less far than its whole circle would.
      let best = 0;
      for (let i = 0; i <= 64; i++) {
        const a = s.a0 + ((s.a1 - s.a0) * i) / 64;
        best = Math.max(best, Math.hypot(s.cx + Math.cos(a) * s.r, s.cy + Math.sin(a) * s.r));
      }
      return best + s.width / 2;
    }
    case "dot":
      return Math.hypot(s.cx, s.cy) + s.r;
  }
}

// --- slot gauge --------------------------------------------------------------

/** A base's level is its slot count, so its ring shows both: `used` slots full length,
 *  `free` slots (up to the level) half length and half bright, `locked` slots (above the
 *  level) half length and faint. */
export type SlotState = "used" | "free" | "locked";

export function slotStates(level: number, used: number): SlotState[] {
  const out: SlotState[] = [];
  for (let i = 0; i < MAX_LEVEL; i++) out.push(i < used ? "used" : i < level ? "free" : "locked");
  return out;
}

export const SLOT_FREE_ALPHA = 0.55;
export const SLOT_LOCKED_ALPHA = 0.12;
/** Width of the hull outline, which the gauge ticks hang inside. */
export const BASE_HULL_WIDTH = 3;

/** Distance from the centre to the hexagon's boundary along angle `a` (flat top). */
export function hexBoundary(a: number): number {
  // Edge normals sit at -90 + 60k degrees; the nearest one decides the distance.
  const sector = Math.PI / 3;
  const rel = a + Math.PI / 2;
  const off = rel - Math.round(rel / sector) * sector;
  return BASE_APOTHEM / Math.cos(off);
}

/** The planet gauge's ten slots, each pulled in so it ends just inside the hull rather
 *  than poking through the flat top and bottom edges. */
function baseGauge(): { full: GaugeTick[]; half: GaugeTick[]; lineWidth: number } {
  const litLen = Math.max(4, R * 0.24);
  const full: GaugeTick[] = [];
  const half: GaugeTick[] = [];
  for (let i = 0; i < MAX_LEVEL; i++) {
    const a = -Math.PI / 2 + (i / MAX_LEVEL) * Math.PI * 2;
    const outer = Math.min(R - 1.5, hexBoundary(a) - BASE_HULL_WIDTH);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    full.push({ x0: ca * (outer - litLen), y0: sa * (outer - litLen), x1: ca * outer, y1: sa * outer });
    half.push({ x0: ca * (outer - litLen / 2), y0: sa * (outer - litLen / 2), x1: ca * outer, y1: sa * outer });
  }
  return { full, half, lineWidth: Math.max(1.8, R * 0.085) };
}

export const BASE_GAUGE = baseGauge();

// --- drawing -----------------------------------------------------------------

/** Strokes and fills `shapes` at `(cx, cy)` in `color`. Every stroke is at least
 *  `minWidth` world units, which the caller sets to a fixed screen width so fittings do
 *  not thin out of sight before the hull does. Leaves the context's state as it found it. */
export function drawFittings(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  shapes: readonly FittingShape[],
  color: string,
  minWidth: number,
): void {
  if (shapes.length === 0) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const base = ctx.globalAlpha;
  for (const s of shapes) {
    ctx.globalAlpha = base;
    switch (s.kind) {
      case "line":
        ctx.lineWidth = Math.max(s.width, minWidth);
        ctx.beginPath();
        ctx.moveTo(cx + s.x0, cy + s.y0);
        ctx.lineTo(cx + s.x1, cy + s.y1);
        ctx.stroke();
        break;
      case "rect":
        ctx.globalAlpha = base * s.fillAlpha;
        ctx.fillRect(cx + s.x, cy + s.y, s.w, s.h);
        ctx.globalAlpha = base;
        ctx.lineWidth = Math.max(s.width, minWidth);
        ctx.strokeRect(cx + s.x, cy + s.y, s.w, s.h);
        break;
      case "arc":
        ctx.beginPath();
        ctx.arc(cx + s.cx, cy + s.cy, s.r, s.a0, s.a1);
        if (s.fillAlpha > 0) {
          ctx.globalAlpha = base * s.fillAlpha;
          ctx.fill();
        }
        ctx.globalAlpha = base * s.alpha;
        ctx.lineWidth = Math.max(s.width, minWidth);
        ctx.stroke();
        break;
      case "dot":
        ctx.beginPath();
        ctx.arc(cx + s.cx, cy + s.cy, Math.max(s.r, minWidth / 2), 0, Math.PI * 2);
        ctx.fill();
        break;
    }
  }
  ctx.restore();
}

// --- minimap marker ----------------------------------------------------------

/** Screen pixels a base's minimap marker never shrinks below. */
export const MINIMAP_BASE_MIN_PX = 14;
/** The minimap marker against a sun square: a touch larger, so a base is not mistaken
 *  for one. */
export const MINIMAP_BASE_SUN_RATIO = 1.2;
/** The dark core's radius as a share of the marker's width. */
export const MINIMAP_BASE_CORE = 0.18;
/** Fill alpha of a dormant base's marker. */
export const MINIMAP_DORMANT_ALPHA = 0.35;

/** Width in world units of a base's minimap marker, given the sun square's width there. */
export function minimapBaseSize(sunSquareSize: number, zoom: number): number {
  return Math.max(sunSquareSize * MINIMAP_BASE_SUN_RATIO, MINIMAP_BASE_MIN_PX / zoom);
}
