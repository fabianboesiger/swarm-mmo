import { MAX_LEVEL, PLANET_RADIUS } from "./constants";
import { BASE_LINES, LINE_STEPS, hasFieldEffect, type BaseLine, type Fit } from "./baseModules";
import { FIELD_EFFECTS, fieldEffectChain, isHinderer, type FieldEffect, type TechChain } from "./techTree";

/**
 * What a base has built, drawn onto its hull, and the slot pips under its count.
 *
 * Each module line owns one part of the hexagon, so the outline says what a base does
 * before any text is read:
 *
 *   energy ... the left and right vertices: one block outward per step
 *   radius ... the top edge: a mast with one bar per step, widening as they climb
 *   launch ... the bottom edge: a docking clamp, holding a gate ring from the Warp Gate on,
 *              and an Anchor's two flukes either side of the ring
 *   defence .. the four diagonal edges: one plate per step, parallel to the edge
 *   field effects: the other four hull corners, one per tech chain; a helper is a filled
 *              square at the corner, a hinderer a ring further out
 *
 * Everything is a flat filled block or a plain stroke, one per step, so the number of
 * steps can be counted off the silhouette. Every base is drawn at PLANET_RADIUS, so the
 * geometry depends only on (line, step) and is built once into FITTING_SHAPES. Pure
 * arithmetic, testable without a canvas, like planetGauge.ts.
 */

const R = PLANET_RADIUS;
/** Distance from the centre to the middle of a hexagon edge. */
export const BASE_APOTHEM = R * Math.cos(Math.PI / 6);

/** Primitives in world units, as offsets from the base centre. `width` is a stroke width
 *  in world units before the draw pass applies its screen-pixel floor. */
export type FittingShape =
  | { kind: "line"; x0: number; y0: number; x1: number; y1: number; width: number }
  /** A filled rectangle. */
  | { kind: "rect"; x: number; y: number; w: number; h: number }
  /** A stroked circle. */
  | { kind: "ring"; cx: number; cy: number; r: number; width: number };

function line(x0: number, y0: number, x1: number, y1: number, width: number): FittingShape {
  return { kind: "line", x0, y0, x1, y1, width };
}

function energy(step: number): FittingShape[] {
  const out: FittingShape[] = [];
  for (const s of [1, -1]) {
    out.push(line(s * R, 0, s * (R + 4), 0, 2));
    for (let k = 0; k < step; k++) {
      const off = R + 4 + k * 6.5;
      out.push({ kind: "rect", x: s > 0 ? off : -off - 4, y: -6, w: 4, h: 12 });
    }
  }
  return out;
}

function radius(step: number): FittingShape[] {
  const top = -BASE_APOTHEM;
  const out: FittingShape[] = [{ kind: "rect", x: -1.5, y: top - 6, w: 3, h: 6 }];
  for (let k = 0; k < step; k++) {
    const half = 5 + k * 3;
    out.push({ kind: "rect", x: -half, y: top - 9.5 - k * 6, w: half * 2, h: 3.5 });
  }
  return out;
}

function launch(step: number): FittingShape[] {
  const bot = BASE_APOTHEM;
  const out: FittingShape[] = [
    { kind: "rect", x: -11, y: bot + 2, w: 4, h: 8 },
    { kind: "rect", x: 7, y: bot + 2, w: 4, h: 8 },
    { kind: "rect", x: -11, y: bot + 8, w: 22, h: 3.5 },
  ];
  if (step >= 2) out.push({ kind: "ring", cx: 0, cy: bot + 18.5, r: 5.5, width: 2.5 });
  if (step >= 3) {
    out.push({ kind: "rect", x: -14, y: bot + 15, w: 4, h: 7 });
    out.push({ kind: "rect", x: 10, y: bot + 15, w: 4, h: 7 });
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
    for (let k = 0; k < step; k++) {
      const d = BASE_APOTHEM + 5 + k * 5;
      const half = 11 - k * 3;
      out.push(line(nx * d + ny * half, ny * d - nx * half, nx * d - ny * half, ny * d + nx * half, 3));
    }
  }
  return out;
}

const BUILDERS: Record<BaseLine, (step: number) => FittingShape[]> = { energy, radius, launch, defence };

/** `FITTING_SHAPES[line][step - 1]`: the shapes a line draws at that step. */
export const FITTING_SHAPES: Record<BaseLine, FittingShape[][]> = Object.fromEntries(
  BASE_LINES.map((l) => [l, LINE_STEPS[l].map((_, i) => BUILDERS[l](i + 1))]),
) as Record<BaseLine, FittingShape[][]>;

/** The hull corner (degrees, y down) each chain's pair of field effects sits at. Energy
 *  owns the 0 and 180 degree corners, so these are the other four. */
const FIELD_CORNER_DEG: Record<TechChain["key"], number> = {
  economy: 300,
  offense: 240,
  defense: 120,
  logistics: 60,
};

function fieldEffectShapes(fx: FieldEffect): FittingShape[] {
  const a = (FIELD_CORNER_DEG[fieldEffectChain(fx).key] * Math.PI) / 180;
  const [ux, uy] = [Math.cos(a), Math.sin(a)];
  if (isHinderer(fx)) {
    const d = R + 15;
    return [{ kind: "ring", cx: ux * d, cy: uy * d, r: 3.5, width: 2 }];
  }
  const d = R + 6;
  const half = 3;
  return [{ kind: "rect", x: ux * d - half, y: uy * d - half, w: half * 2, h: half * 2 }];
}

/** `FIELD_EFFECT_SHAPES[fx]`: what a base carrying `fx` draws at its corner. */
export const FIELD_EFFECT_SHAPES: Record<FieldEffect, FittingShape[]> = Object.fromEntries(
  FIELD_EFFECTS.map((fx) => [fx, fieldEffectShapes(fx)]),
) as Record<FieldEffect, FittingShape[]>;

/** Every shape a fit and its field effects (`extra`, a `Base.extra_modules` value) draw, in
 *  line order and then tech-id order. */
export function fitShapes(fit: Fit, extra = 0): FittingShape[] {
  const out: FittingShape[] = [];
  for (const l of BASE_LINES) if (fit[l] > 0) out.push(...FITTING_SHAPES[l][fit[l] - 1]);
  for (const fx of FIELD_EFFECTS) if (hasFieldEffect(extra, fx)) out.push(...FIELD_EFFECT_SHAPES[fx]);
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
      return Math.max(...xs.flatMap((x) => ys.map((y) => Math.hypot(x, y))));
    }
    case "ring":
      return Math.hypot(s.cx, s.cy) + s.r + s.width / 2;
  }
}

// --- slot pips --------------------------------------------------------------

/** A base's level is its slot count, so the pip row under its count shows both: `used`
 *  slots filled, `free` slots (up to the level) outlined, `locked` slots (above the level)
 *  faint. */
export type SlotState = "used" | "free" | "locked";

export function slotStates(level: number, used: number): SlotState[] {
  const out: SlotState[] = [];
  for (let i = 0; i < MAX_LEVEL; i++) out.push(i < used ? "used" : i < level ? "free" : "locked");
  return out;
}

export const SLOT_LOCKED_ALPHA = 0.18;
/** The pip row: centred SLOT_PIP_DY under the base centre, SLOT_PIP_SPACING apart. */
export const SLOT_PIP_SIZE = 3.6;
export const SLOT_PIP_SPACING = 5.4;
export const SLOT_PIP_DY = 14;

/** Centre of pip `i`, as an offset from the base centre. */
export function slotPip(i: number): { x: number; y: number } {
  return { x: (i - (MAX_LEVEL - 1) / 2) * SLOT_PIP_SPACING, y: SLOT_PIP_DY };
}

/** Distance from the centre to the hexagon's boundary along angle `a` (flat top). */
export function hexBoundary(a: number): number {
  // Edge normals sit at -90 + 60k degrees; the nearest one decides the distance.
  const sector = Math.PI / 3;
  const rel = a + Math.PI / 2;
  const off = rel - Math.round(rel / sector) * sector;
  return BASE_APOTHEM / Math.cos(off);
}

// --- minimap marker ----------------------------------------------------------

/** Screen pixels a base's minimap marker never shrinks below. */
export const MINIMAP_BASE_MIN_PX = 14;
/** The minimap marker against a sun square: a touch larger, so a base is not mistaken
 *  for one. */
export const MINIMAP_BASE_SUN_RATIO = 1.2;

/** Width in world units of a base's minimap marker, given the sun square's width there. */
export function minimapBaseSize(sunSquareSize: number, zoom: number): number {
  return Math.max(sunSquareSize * MINIMAP_BASE_SUN_RATIO, MINIMAP_BASE_MIN_PX / zoom);
}
