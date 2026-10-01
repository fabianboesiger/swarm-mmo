// The keyboard cursor on the galaxy map: the pure half. The canvas builds a snapshot of the
// bodies it has loaded, and everything a blind player asks of the map (which body lies to
// the east, what surrounds this one, where in the galaxy it sits) is answered here from
// that snapshot, so it can be tested without a canvas.
import type { BodyKind } from "./targeting";
import type { TFunc } from "./i18n";
import type { Fmt } from "./i18n/format";
import { GALAXY_RADIUS } from "./constants";

export type Relation = "self" | "ally" | "enemy" | "neutral";

/** One body as the cursor reads it. Grid coordinates; y grows downwards, as on screen. */
export interface MapBody {
  kind: BodyKind;
  id: bigint;
  x: number;
  y: number;
  ownerHex: string | null;
  relation: Relation;
  level: number;
  /** Garrison now, in the body's own unit. */
  probes: number;
  name?: string;
  ownerName?: string;
}

/** A body without its state, which is all the cursor and the send mark need to remember. */
export interface BodyRef {
  kind: BodyKind;
  id: bigint;
}

export type ArrowDir = "up" | "down" | "left" | "right";
export type Compass = "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "nw";
export const COMPASS: readonly Compass[] = ["n", "ne", "e", "se", "s", "sw", "w", "nw"];

export const RELATIONS: readonly Relation[] = ["enemy", "neutral", "ally", "self"];

/** How far the radar looks, in grid cells. About one screen at the default zoom. */
export const RADAR_RADIUS = 60;

export function sameBody(a: BodyRef | null | undefined, b: BodyRef | null | undefined): boolean {
  return !!a && !!b && a.kind === b.kind && a.id === b.id;
}

export function relationOf(ownerHex: string | null, me: string, allies: ReadonlySet<string>): Relation {
  if (ownerHex === null) return "neutral";
  if (ownerHex === me) return "self";
  return allies.has(ownerHex) ? "ally" : "enemy";
}

/**
 * The compass point of an offset. Screen y grows downwards, so north is negative y: up on
 * the screen is north, the way a sighted player would describe it.
 */
export function bearing(dx: number, dy: number): Compass {
  // atan2 with y flipped, so 0 is east and angles grow counter-clockwise towards north.
  const deg = (Math.atan2(-dy, dx) * 180) / Math.PI;
  // East is index 2; each step of 45 degrees counter-clockwise goes one point back round.
  const steps = Math.round(deg / 45);
  return COMPASS[(((2 - steps) % 8) + 8) % 8];
}

const ARROW_VECTOR: Record<ArrowDir, [number, number]> = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

export const ARROW_COMPASS: Record<ArrowDir, Compass> = { up: "n", down: "s", left: "w", right: "e" };

function byRef(a: BodyRef, b: BodyRef): number {
  if (a.kind !== b.kind) return a.kind < b.kind ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * The body an arrow key moves to: the nearest one inside a 90 degree cone pointing that
 * way, with sideways distance counting double, so a body straight ahead wins over a closer
 * one off to the side. Null when the cone is empty. Ties break on kind and id, so the same
 * press from the same place always lands on the same body.
 */
export function stepCursor(
  from: { x: number; y: number } & Partial<BodyRef>,
  dir: ArrowDir,
  bodies: readonly MapBody[],
  accept: (b: MapBody) => boolean = () => true,
): MapBody | null {
  const [vx, vy] = ARROW_VECTOR[dir];
  let best: MapBody | null = null;
  let bestScore = Infinity;
  for (const b of bodies) {
    if (from.kind !== undefined && from.id !== undefined && sameBody(b, from as BodyRef)) continue;
    if (!accept(b)) continue;
    const dx = b.x - from.x;
    const dy = b.y - from.y;
    const along = dx * vx + dy * vy;
    if (along <= 0) continue;
    const side = Math.abs(dx * vy - dy * vx);
    if (side > along) continue;
    const score = along + 2 * side;
    if (score < bestScore || (score === bestScore && best && byRef(b, best) < 0)) {
      best = b;
      bestScore = score;
    }
  }
  return best;
}

/** The body closest to a point, optionally of one kind of relation. */
export function nearestBody(
  at: { x: number; y: number },
  bodies: readonly MapBody[],
  accept: (b: MapBody) => boolean = () => true,
): MapBody | null {
  let best: MapBody | null = null;
  let bestD = Infinity;
  for (const b of bodies) {
    if (!accept(b)) continue;
    const d = Math.hypot(b.x - at.x, b.y - at.y);
    if (d < bestD || (d === bestD && best && byRef(b, best) < 0)) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

/**
 * The next of your own bodies after `from` (or before it, for a negative step), in a fixed
 * order by kind and id, wrapping round. The lap is stable, so pressing it repeatedly visits
 * each body exactly once.
 */
export function cycleOwn(from: BodyRef | null, bodies: readonly MapBody[], step: 1 | -1): MapBody | null {
  const own = bodies.filter((b) => b.relation === "self").sort(byRef);
  if (own.length === 0) return null;
  const at = from ? own.findIndex((b) => sameBody(b, from)) : -1;
  if (at === -1) return step === 1 ? own[0] : own[own.length - 1];
  return own[(at + step + own.length) % own.length];
}

export interface RadarSector {
  dir: Compass;
  counts: Record<Relation, number>;
  /** Distance to the nearest body in this sector, in cells. */
  nearest: number;
}

/**
 * What lies round a point, by compass sector: how many bodies of each relation, and how far
 * the nearest one is. Sectors with nothing in them are left out; the order is the compass
 * order from north, clockwise.
 */
export function radar(center: { x: number; y: number } & Partial<BodyRef>, bodies: readonly MapBody[], radius = RADAR_RADIUS): RadarSector[] {
  const sectors = new Map<Compass, RadarSector>();
  for (const b of bodies) {
    if (center.kind !== undefined && center.id !== undefined && sameBody(b, center as BodyRef)) continue;
    const dx = b.x - center.x;
    const dy = b.y - center.y;
    const d = Math.hypot(dx, dy);
    if (d === 0 || d > radius) continue;
    const dir = bearing(dx, dy);
    let s = sectors.get(dir);
    if (!s) {
      s = { dir, counts: { self: 0, ally: 0, enemy: 0, neutral: 0 }, nearest: Infinity };
      sectors.set(dir, s);
    }
    s.counts[b.relation]++;
    s.nearest = Math.min(s.nearest, d);
  }
  return COMPASS.flatMap((c) => sectors.get(c) ?? []);
}

export interface GalaxyDisk {
  galaxyId: bigint;
  centerX: number;
  centerY: number;
}

export type Whereabouts =
  | { inside: true; galaxyId: bigint; fromCenter: number; dir: Compass | null; toEdge: number }
  | { inside: false; galaxyId: bigint; toEdge: number; dir: Compass }
  | { inside: false; galaxyId: null };

/**
 * Where a point sits: inside a galaxy (how far from its centre, which way, and how far to
 * its edge), or in the void between galaxies (which galaxy is nearest, and which way).
 * `dir` is null at the exact centre, where there is no direction to give.
 */
export function whereabouts(at: { x: number; y: number }, galaxies: Iterable<GalaxyDisk>, radius = GALAXY_RADIUS): Whereabouts {
  let nearest: { g: GalaxyDisk; d: number } | null = null;
  for (const g of galaxies) {
    const d = Math.hypot(at.x - g.centerX, at.y - g.centerY);
    if (!nearest || d < nearest.d) nearest = { g, d };
  }
  if (!nearest) return { inside: false, galaxyId: null };
  const { g, d } = nearest;
  if (d <= radius) {
    const fromCenter = Math.round(d);
    return {
      inside: true,
      galaxyId: g.galaxyId,
      fromCenter,
      dir: fromCenter === 0 ? null : bearing(at.x - g.centerX, at.y - g.centerY),
      toEdge: Math.round(radius - d),
    };
  }
  return { inside: false, galaxyId: g.galaxyId, toEdge: Math.round(d - radius), dir: bearing(g.centerX - at.x, g.centerY - at.y) };
}

// ---------------------------------------------------------------------------------------
// Sentences. Pure too: `t` and `fmt` are passed in, so the tests can read them in English.
// ---------------------------------------------------------------------------------------

export function compassWord(t: TFunc, c: Compass): string {
  return t(`cursor.dir.${c}`);
}

const UNIT_BY_KIND: Record<BodyKind, "noun.probe" | "noun.superProbe" | "noun.megaprobe"> = {
  planet: "noun.probe",
  comet: "noun.probe",
  sun: "noun.superProbe",
  base: "noun.superProbe",
  blackhole: "noun.megaprobe",
};

/** One body, read aloud: "enemy planet Vega, level 12, 340 probes, owner Alice". */
export function describeBody(t: TFunc, fmt: Fmt, b: MapBody): string {
  const kind = t(`noun.${b.kind}`, 1);
  const parts = [t("cursor.bodyHead", t(`cursor.rel.${b.relation}`), kind) + (b.name ? ` ${b.name}` : "")];
  if (b.kind === "planet" || (b.kind === "base" && b.level > 0)) parts.push(t("cursor.level", b.level));
  const probes = Math.floor(b.probes);
  parts.push(`${fmt.n(probes)} ${t(UNIT_BY_KIND[b.kind], probes)}`);
  if (b.ownerName && b.relation !== "self") parts.push(t("cursor.owner", b.ownerName));
  return parts.join(", ");
}

/** A step, read aloud: "north-east, 14 cells: enemy planet Vega, ...". */
export function describeStep(t: TFunc, fmt: Fmt, from: { x: number; y: number }, to: MapBody): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const cells = Math.round(Math.hypot(dx, dy));
  return t("cursor.step", compassWord(t, bearing(dx, dy)), cells, describeBody(t, fmt, to));
}

export function describeRadar(t: TFunc, sectors: readonly RadarSector[], radius = RADAR_RADIUS): string {
  if (sectors.length === 0) return t("cursor.radarEmpty", radius);
  const lines = sectors.map((s) => {
    const counts = RELATIONS.filter((r) => s.counts[r] > 0).map((r) => t(`cursor.radar.${r}`, s.counts[r]));
    return t("cursor.radarSector", compassWord(t, s.dir), counts.join(", "), Math.round(s.nearest));
  });
  return [t("cursor.radarHead", radius), ...lines].join(". ") + ".";
}

export function describeWhereabouts(t: TFunc, w: Whereabouts): string {
  if (w.galaxyId === null) return t("cursor.whereNowhere");
  if (w.inside) {
    if (w.dir === null) return t("cursor.whereCentre", w.galaxyId, w.toEdge);
    return t("cursor.whereGalaxy", w.fromCenter, compassWord(t, w.dir), w.galaxyId, w.toEdge);
  }
  return t("cursor.whereDeep", w.galaxyId, w.toEdge, compassWord(t, w.dir));
}
