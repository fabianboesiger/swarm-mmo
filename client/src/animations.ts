import { SKIN_PRICE_CREDITS } from "./balance.generated";

// Entity animation registry.
//
// This is the single source of truth for cosmetic animation styles applied to a
// player's entities (planets, suns, probe/superprobe swarms). The UI selector
// (UserPanel) and the renderer (GameCanvas) both derive from `ANIMATIONS`, and
// the server only validates the chosen id against the registry length
// (`ANIMATION_COUNT` in server/spacetimedb/src/lib.rs).
//
// To add a new style: append one `{ id, label, drawBody?, drawTransit? }` entry
// here (id = next index) and bump `ANIMATION_COUNT` on the server. Nothing else
// needs to change — the selector and renderer pick it up automatically.

export interface Animation {
  /** Matches the stored `Player.animation` value (= index in `ANIMATIONS`). */
  id: number;
  /** Shown in the animation selector. */
  label: string;
  /**
   * Credit price to buy this skin (must mirror server `skin_price_credits`).
   * Omitted/0 for id 0 ("None"), which is free and never purchased.
   */
  price?: number;
  /**
   * Decorate a planet or sun, centered on its body. Omit for styles that draw
   * nothing on bodies (e.g. "None").
   */
  drawBody?: (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    bodyR: number,
    count: number,
    color: string,
    now: number,
  ) => void;
  /**
   * Decorate a probe/superprobe swarm at its current head position. Omit for
   * styles that draw nothing on swarms (e.g. "None"). `angle` is the swarm's
   * travel direction in radians (atan2 of target - source); styles that don't
   * care about heading can ignore it.
   */
  drawTransit?: (
    ctx: CanvasRenderingContext2D,
    headX: number,
    headY: number,
    count: number,
    color: string,
    now: number,
    isSuper: boolean,
    angle: number,
  ) => void;
}

// --- Batching -------------------------------------------------------------------------
//
// Every style below scatters dozens of particles per body, each at its own opacity. Drawn
// one at a time that is a `globalAlpha` write, a `beginPath` and a `fill` per particle:
// 60 for a firefly body, 50 for an electric one, 66 for a gyro halo, plus another batch per
// swarm head. This was the one draw pass on the map that did not batch, which is why
// GameCanvas gates the whole layer behind COSMETIC_LOD_ZOOM. Every style is dot particles
// for the same reason a particle effect (Glow, Trail) needs one: `withParticleEffect` in
// particleEffects.ts re-renders a style's own draw call under a shadow or at earlier
// timestamps, and a filled dot behaves the same way under both regardless of which style it
// belongs to, where a stroked line would not (see the removed tick-based Gyro Halo).
//
// Quantising opacity and collecting each level into a `Path2D` turns that into at most
// ALPHA_STEPS draw calls per body, whatever the particle count. Same trade and the same
// step count as the map's own square and halo batches; a sixteenth of an alpha step is not
// distinguishable on a dot this size.
const ALPHA_STEPS = 16;

/** The path collecting shapes at this opacity, created on first use. */
function bucket(buckets: Map<number, Path2D>, alpha: number): Path2D {
  const q = Math.max(1, Math.min(ALPHA_STEPS, Math.round(alpha * ALPHA_STEPS)));
  let path = buckets.get(q);
  if (!path) {
    path = new Path2D();
    buckets.set(q, path);
  }
  return path;
}

/**
 * Add a circle to a path.
 *
 * `arc` continues the current subpath, so circles appended back to back would be strung
 * together by a straight line. Moving to the start of each one first is what keeps them
 * separate — the reason the existing batches in GameCanvas could use bare `rect`.
 */
function addDot(path: Path2D, x: number, y: number, r: number): void {
  path.moveTo(x + r, y);
  path.arc(x, y, r, 0, Math.PI * 2);
}

/** Fill each opacity bucket in one call, then hand back a clean context. */
function fillBuckets(
  ctx: CanvasRenderingContext2D,
  buckets: Map<number, Path2D>,
  color: string,
): void {
  ctx.fillStyle = color;
  for (const [q, path] of buckets) {
    ctx.globalAlpha = q / ALPHA_STEPS;
    ctx.fill(path);
  }
  ctx.globalAlpha = 1;
}

// --- Firefly: blinking, wandering dots ---

function fireflyBody(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  bodyR: number,
  count: number,
  color: string,
  now: number,
): void {
  const t = now;
  const numF = Math.min(60, 3 + Math.floor(count / 6));
  // Grow the halo with swarm size but plateau at the 500-probe size so large
  // counts don't enlarge the animation without bound.
  const range = bodyR + 10 + Math.min(count / 500, 1) * 25;
  const buckets = new Map<number, Path2D>();
  for (let i = 0; i < numF; i++) {
    const seed = i * 97.531;
    const baseAngle = seed % 6.28;
    const baseDist = bodyR + 4 + ((seed * 0.3) % (range - bodyR));
    const wanderX = Math.sin(t * 0.002 + seed) * 5;
    const wanderY = Math.cos(t * 0.0025 + seed * 1.3) * 5;
    const x = cx + Math.cos(baseAngle + t * 0.0008) * baseDist + wanderX;
    const y = cy + Math.sin(baseAngle + t * 0.0008) * baseDist + wanderY;
    const blink = Math.max(0, Math.sin(t * 0.005 + seed * 2));
    addDot(bucket(buckets, 0.2 + blink * 0.8), x, y, 1.5 + blink * 1.5);
  }
  fillBuckets(ctx, buckets, color);
}

function fireflyTransit(
  ctx: CanvasRenderingContext2D,
  headX: number,
  headY: number,
  count: number,
  color: string,
  now: number,
  isSuper: boolean,
): void {
  const t = now;
  const numF = Math.min(25, 3 + Math.floor(count / 12));
  const range = isSuper ? 14 : 8;
  const buckets = new Map<number, Path2D>();
  for (let i = 0; i < numF; i++) {
    const seed = i * 97.531;
    const baseAngle = seed % 6.28;
    const baseDist = 3 + ((seed * 0.3) % range);
    const wanderX = Math.sin(t * 0.003 + seed) * 3;
    const wanderY = Math.cos(t * 0.004 + seed * 1.3) * 3;
    const x = headX + Math.cos(baseAngle + t * 0.002) * baseDist + wanderX;
    const y = headY + Math.sin(baseAngle + t * 0.002) * baseDist + wanderY;
    const blink = Math.max(0, Math.sin(t * 0.006 + seed * 2));
    addDot(bucket(buckets, 0.2 + blink * 0.8), x, y, (isSuper ? 2.5 : 1.5) + blink * 1.5);
  }
  fillBuckets(ctx, buckets, color);
}

// --- V-Formation Dots: flocks of dots flying in a chevron (like migrating birds) ---

/**
 * Draw one chevron of dots: a lead dot at (lx, ly) with two arms fanning
 * backward relative to `travel` (radians). Each dot gently "flaps" perpendicular
 * to its arm and fades toward the tail.
 */
function drawChevron(
  buckets: Map<number, Path2D>,
  lx: number,
  ly: number,
  travel: number,
  perArm: number,
  spacing: number,
  dotR: number,
  flapAmp: number,
  now: number,
  seed: number,
  leadAlpha: number,
): void {
  const back = travel + Math.PI;
  const spread = 0.5; // ~29° between each arm and the tail axis
  // Lead dot.
  addDot(bucket(buckets, leadAlpha), lx, ly, dotR + 0.4);
  for (let arm = 0; arm < 2; arm++) {
    const dir = back + (arm === 0 ? spread : -spread);
    const perpX = Math.cos(dir + Math.PI / 2);
    const perpY = Math.sin(dir + Math.PI / 2);
    for (let i = 1; i <= perArm; i++) {
      const d = i * spacing;
      const flap = Math.sin(now * 0.008 + i * 0.7 + seed) * flapAmp;
      const x = lx + Math.cos(dir) * d + perpX * flap;
      const y = ly + Math.sin(dir) * d + perpY * flap;
      addDot(bucket(buckets, Math.max(0.25, leadAlpha - i / (perArm + 1))), x, y, dotR);
    }
  }
}

function vFormationBody(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  bodyR: number,
  count: number,
  color: string,
  now: number,
): void {
  const numFlocks = Math.min(4, 1 + Math.floor(count / 40));
  const perArm = Math.min(5, 1 + Math.floor(count / 30));
  // Plateau the orbit radius at the 500-probe size (see fireflyBody).
  const orbit = bodyR + 12 + Math.min(count / 500, 1) * 20;
  // One batch across every flock, not one per flock: they share a colour, so the whole
  // body costs at most ALPHA_STEPS fills however many chevrons are orbiting it.
  const buckets = new Map<number, Path2D>();
  for (let f = 0; f < numFlocks; f++) {
    const seed = f * 2.399;
    const orbA = now * 0.0006 + (f / numFlocks) * Math.PI * 2;
    const lx = cx + Math.cos(orbA) * orbit;
    const ly = cy + Math.sin(orbA) * orbit;
    // Flock travels along the orbit tangent (counter-clockwise).
    const travel = orbA + Math.PI / 2;
    drawChevron(buckets, lx, ly, travel, perArm, 4, 1.6, 1, now, seed, 0.9);
  }
  fillBuckets(ctx, buckets, color);
}

function vFormationTransit(
  ctx: CanvasRenderingContext2D,
  headX: number,
  headY: number,
  count: number,
  color: string,
  now: number,
  isSuper: boolean,
  angle: number,
): void {
  const perArm = Math.min(8, 1 + Math.floor(count / 15));
  const spacing = isSuper ? 5 : 3.5;
  const dotR = isSuper ? 2.2 : 1.4;
  const flapAmp = isSuper ? 1.2 : 0.8;
  const buckets = new Map<number, Path2D>();
  drawChevron(buckets, headX, headY, angle, perArm, spacing, dotR, flapAmp, now, 0, 1);
  fillBuckets(ctx, buckets, color);
}

// --- Electric Scatter: dots jitter erratically with electric flashes (ported from preview-v4) ---

function electricScatterBody(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  bodyR: number,
  count: number,
  color: string,
  now: number,
): void {
  const numDots = Math.min(50, 3 + Math.floor(count / 8));
  // Plateau the scatter radius at the 500-probe size (see fireflyBody).
  const range = bodyR + 8 + Math.min(count / 500, 1) * 28;
  const buckets = new Map<number, Path2D>();
  for (let i = 0; i < numDots; i++) {
    const seed = i * 41.17;
    const baseAngle = ((seed * 2.618) % (Math.PI * 2)) + now * 0.0005;
    const baseDist = bodyR + 3 + ((seed * 0.4) % (range - bodyR));
    const jitterX = Math.sin(now * 0.01 + seed * 7) * 4;
    const jitterY = Math.cos(now * 0.012 + seed * 5) * 4;
    const x = cx + Math.cos(baseAngle) * baseDist + jitterX;
    const y = cy + Math.sin(baseAngle) * baseDist + jitterY;
    const flash = Math.abs(Math.sin(now * 0.006 + seed * 3));
    addDot(bucket(buckets, 0.2 + flash * 0.7), x, y, 1.3 + flash * 1.5);
  }
  fillBuckets(ctx, buckets, color);
}

function electricScatterTransit(
  ctx: CanvasRenderingContext2D,
  headX: number,
  headY: number,
  count: number,
  color: string,
  now: number,
  isSuper: boolean,
): void {
  const numDots = Math.min(25, 3 + Math.floor(count / 12));
  const range = isSuper ? 14 : 8;
  const buckets = new Map<number, Path2D>();
  for (let i = 0; i < numDots; i++) {
    const seed = i * 41.17;
    const baseAngle = seed % 6.28;
    const baseDist = 3 + ((seed * 0.3) % range);
    const jitterX = Math.sin(now * 0.01 + seed * 7) * (isSuper ? 6 : 3);
    const jitterY = Math.cos(now * 0.012 + seed * 5) * (isSuper ? 6 : 3);
    const x = headX + Math.cos(baseAngle) * baseDist + jitterX;
    const y = headY + Math.sin(baseAngle) * baseDist + jitterY;
    const flash = Math.abs(Math.sin(now * 0.008 + seed * 3));
    addDot(bucket(buckets, 0.3 + flash * 0.6), x, y, (isSuper ? 2.5 : 1.5) + flash);
  }
  fillBuckets(ctx, buckets, color);
}

// --- Gyro Halo: counter-rotating rings of dot particles, banked to the travel axis ---

/**
 * A ring of dot particles around (cx, cy), squashed to `squash` and turned by `tilt`, so a
 * flat top-down canvas reads as a ring standing at an angle. Dots on the half of the ring
 * travelling away are smaller and dimmer, which is the only depth cue: there is no z-order
 * here, just alpha and radius. Dots land in the caller's shared `buckets` map, the same
 * ALPHA_STEPS scheme every other style uses, so a whole halo of rings still costs at most
 * ALPHA_STEPS fills — and, being dots rather than strokes, reads the same under a particle
 * effect (Glow, Trail) as every other style does.
 */
function drawGyroRing(
  buckets: Map<number, Path2D>,
  cx: number,
  cy: number,
  r: number,
  tilt: number,
  squash: number,
  spin: number,
  dots: number,
  dotR: number,
  alphaMax: number,
): void {
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  for (let i = 0; i < dots; i++) {
    const p = (i / dots) * Math.PI * 2 + spin;
    const lx = Math.cos(p) * r;
    const ly = Math.sin(p) * r * squash;
    const x = cx + lx * ct - ly * st;
    const y = cy + lx * st + ly * ct;
    const depth = 0.5 + 0.5 * Math.sin(p);
    const alpha = alphaMax * (0.3 + depth * 0.7);
    addDot(bucket(buckets, alpha), x, y, dotR * (0.5 + depth * 0.5));
  }
}

function gyroHaloBody(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  bodyR: number,
  count: number,
  color: string,
  now: number,
): void {
  // Plateau the outer radii at the 500-probe size (see fireflyBody).
  const reach = Math.min(count / 500, 1) * 12;
  // One batch across every ring: they share a colour, so the whole halo costs at most
  // ALPHA_STEPS fills however many rings are spinning (see vFormationBody).
  const buckets = new Map<number, Path2D>();
  drawGyroRing(buckets, cx, cy, bodyR + 8, 0.35, 0.42, now * 0.0011, 18, 2, 0.75);
  drawGyroRing(buckets, cx, cy, bodyR + 16 + reach, 1.5, 0.3, -now * 0.0008, 22, 2.2, 0.6);
  // A third ring only once the body holds enough probes to be worth the extra 26 dots.
  if (count >= 120) {
    drawGyroRing(buckets, cx, cy, bodyR + 25 + reach, 2.5, 0.5, now * 0.0005, 26, 1.8, 0.45);
  }
  fillBuckets(ctx, buckets, color);
}

function gyroHaloTransit(
  ctx: CanvasRenderingContext2D,
  headX: number,
  headY: number,
  count: number,
  color: string,
  now: number,
  isSuper: boolean,
  angle: number,
): void {
  const r = (isSuper ? 22 : 17) + Math.min(count / 500, 1) * 4;
  const dots = isSuper ? 18 : 14;
  const buckets = new Map<number, Path2D>();
  // The first ring lies in the travel axis, the second stands across it and turns the
  // other way, so the pair reads as a gyroscope carried along rather than as one halo.
  drawGyroRing(buckets, headX, headY, r, angle, 0.34, now * 0.0022, dots, isSuper ? 2.4 : 2, 0.95);
  drawGyroRing(
    buckets,
    headX,
    headY,
    r * 0.7,
    angle + 1.2,
    0.28,
    -now * 0.0016,
    dots,
    isSuper ? 2 : 1.7,
    0.7,
  );
  fillBuckets(ctx, buckets, color);
}

// --- Murmuration: a flock that bunches and thins as waves run around the body ---

/**
 * How many lobes the density wave carries around a body. Three reads as a flock being
 * pulled about rather than as a ring pulsing in and out.
 */
const MURMUR_LOBES = 3;

function murmurationBody(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  bodyR: number,
  count: number,
  color: string,
  now: number,
): void {
  const numDots = Math.min(70, 6 + Math.floor(count / 5));
  // Plateau the band width at the 500-probe size (see fireflyBody).
  const spread = 6 + Math.min(count / 500, 1) * 22;
  const drift = now * 0.0004;
  const buckets = new Map<number, Path2D>();
  for (let i = 0; i < numDots; i++) {
    const seed = i * 31.7;
    // The golden-ratio step keeps the dots from settling into spokes at any count.
    const a = ((i * 2.399) % (Math.PI * 2)) + drift;
    // Two waves running around the band at different rates. Where they agree the flock
    // is pulled inward and packs together; where they cancel it spreads and thins.
    const wave =
      Math.sin(a * MURMUR_LOBES - now * 0.0011) * 0.5 + Math.sin(a * 2 + now * 0.0007) * 0.5;
    const dist = bodyR + 5 + spread * (0.5 + wave * 0.45) + ((seed * 0.7) % 4);
    const swirl = Math.sin(now * 0.0016 + seed) * 0.05;
    const x = cx + Math.cos(a + swirl) * dist;
    const y = cy + Math.sin(a + swirl) * dist;
    const packed = (1 - wave) / 2;
    addDot(bucket(buckets, 0.25 + packed * 0.75), x, y, 1.1 + packed * 0.9);
  }
  fillBuckets(ctx, buckets, color);
}

function murmurationTransit(
  ctx: CanvasRenderingContext2D,
  headX: number,
  headY: number,
  count: number,
  color: string,
  now: number,
  isSuper: boolean,
  angle: number,
): void {
  const numDots = Math.min(30, 5 + Math.floor(count / 10));
  const len = isSuper ? 22 : 15;
  const width = isSuper ? 9 : 6;
  const ax = Math.cos(angle);
  const ay = Math.sin(angle);
  const buckets = new Map<number, Path2D>();
  for (let i = 0; i < numDots; i++) {
    const seed = i * 31.7;
    // 0 at the head, 1 at the tail.
    const u = (i + 0.5) / numDots;
    // The swing runs down the tail rather than moving it as one piece, so the trail
    // whips behind the swarm.
    const swing = Math.sin(now * 0.006 - u * 3 + seed * 0.1);
    const along = -u * len + Math.sin(now * 0.004 + seed) * 1.5;
    const across = swing * width * (0.35 + u * 0.65) + ((seed * 0.37) % 2) - 1;
    const x = headX + ax * along - ay * across;
    const y = headY + ay * along + ax * across;
    const alpha = Math.max(0.2, 1 - u * 0.7) * (0.6 + 0.4 * Math.abs(swing));
    addDot(bucket(buckets, alpha), x, y, isSuper ? 2 : 1.3);
  }
  fillBuckets(ctx, buckets, color);
}

export const ANIMATIONS: Animation[] = [
  { id: 0, label: "None" },
  {
    id: 1,
    label: "Firefly",
    price: SKIN_PRICE_CREDITS[1],
    drawBody: fireflyBody,
    drawTransit: fireflyTransit,
  },
  {
    id: 2,
    label: "V-Formation",
    price: SKIN_PRICE_CREDITS[2],
    drawBody: vFormationBody,
    drawTransit: vFormationTransit,
  },
  {
    id: 3,
    label: "Electric Scatter",
    price: SKIN_PRICE_CREDITS[3],
    drawBody: electricScatterBody,
    drawTransit: electricScatterTransit,
  },
  {
    id: 4,
    label: "Gyro Halo",
    price: SKIN_PRICE_CREDITS[4],
    drawBody: gyroHaloBody,
    drawTransit: gyroHaloTransit,
  },
  {
    id: 5,
    label: "Murmuration",
    price: SKIN_PRICE_CREDITS[5],
    drawBody: murmurationBody,
    drawTransit: murmurationTransit,
  },
];

/** Resolve a stored animation id to its registry entry, falling back to "None". */
export function getAnimation(id: number): Animation {
  return ANIMATIONS[id] ?? ANIMATIONS[0];
}

/** Credit price of a skin. 0 = free. */
export function skinPrice(id: number): number {
  return getAnimation(id).price ?? 0;
}
