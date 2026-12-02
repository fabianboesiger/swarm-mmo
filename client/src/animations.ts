import { SKIN_PRICE_CREDITS } from "./balance.generated";
import type { DotSink } from "./dotBatch";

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
   * Emit the dots decorating a planet or sun, centered on its body. Omit for styles that
   * draw nothing on bodies (e.g. "None"). Must stay within `COSMETIC_BODY_REACH` of the rim
   * (checked in particleEffects.test.ts), which is what GameCanvas culls on.
   */
  drawBody?: (
    sink: DotSink,
    cx: number,
    cy: number,
    bodyR: number,
    count: number,
    now: number,
  ) => void;
  /**
   * Emit the dots decorating a probe/superprobe swarm at its current head position. Omit
   * for styles that draw nothing on swarms (e.g. "None"). `angle` is the swarm's travel
   * direction in radians (atan2 of target - source); styles that don't care about heading
   * can ignore it. Must stay within `COSMETIC_TRANSIT_REACH` of the head.
   */
  drawTransit?: (
    sink: DotSink,
    headX: number,
    headY: number,
    count: number,
    now: number,
    isSuper: boolean,
    angle: number,
  ) => void;
}

// Every style is a pure function from (position, probe count, time) to dots, written into
// a `DotSink` (dotBatch.ts). Styles never see the context or the colour: the caller batches
// the dots into at most ALPHA_STEPS fills, and a particle effect (particleEffects.ts) can
// draw the same dots as a glow or re-emit them at earlier timestamps for a trail. That is
// also why every style is dot particles rather than strokes (see the removed tick-based
// Gyro Halo): a dot is the one shape every effect treats the same way.

// --- Firefly: blinking, wandering dots ---

function fireflyBody(
  sink: DotSink,
  cx: number,
  cy: number,
  bodyR: number,
  count: number,
  now: number,
): void {
  const t = now;
  const numF = Math.min(60, 3 + Math.floor(count / 6));
  // Grow the halo with swarm size but plateau at the 500-probe size so large
  // counts don't enlarge the animation without bound.
  const range = bodyR + 10 + Math.min(count / 500, 1) * 25;
  for (let i = 0; i < numF; i++) {
    const seed = i * 97.531;
    const baseAngle = seed % 6.28;
    const baseDist = bodyR + 4 + ((seed * 0.3) % (range - bodyR));
    const wanderX = Math.sin(t * 0.002 + seed) * 5;
    const wanderY = Math.cos(t * 0.0025 + seed * 1.3) * 5;
    const x = cx + Math.cos(baseAngle + t * 0.0008) * baseDist + wanderX;
    const y = cy + Math.sin(baseAngle + t * 0.0008) * baseDist + wanderY;
    const blink = Math.max(0, Math.sin(t * 0.005 + seed * 2));
    sink.dot(x, y, 1.5 + blink * 1.5, 0.2 + blink * 0.8);
  }
}

function fireflyTransit(
  sink: DotSink,
  headX: number,
  headY: number,
  count: number,
  now: number,
  isSuper: boolean,
): void {
  const t = now;
  const numF = Math.min(25, 3 + Math.floor(count / 12));
  const range = isSuper ? 14 : 8;
  for (let i = 0; i < numF; i++) {
    const seed = i * 97.531;
    const baseAngle = seed % 6.28;
    const baseDist = 3 + ((seed * 0.3) % range);
    const wanderX = Math.sin(t * 0.003 + seed) * 3;
    const wanderY = Math.cos(t * 0.004 + seed * 1.3) * 3;
    const x = headX + Math.cos(baseAngle + t * 0.002) * baseDist + wanderX;
    const y = headY + Math.sin(baseAngle + t * 0.002) * baseDist + wanderY;
    const blink = Math.max(0, Math.sin(t * 0.006 + seed * 2));
    sink.dot(x, y, (isSuper ? 2.5 : 1.5) + blink * 1.5, 0.2 + blink * 0.8);
  }
}

// --- V-Formation Dots: flocks of dots flying in a chevron (like migrating birds) ---

/**
 * Draw one chevron of dots: a lead dot at (lx, ly) with two arms fanning
 * backward relative to `travel` (radians). Each dot gently "flaps" perpendicular
 * to its arm and fades toward the tail.
 */
function drawChevron(
  sink: DotSink,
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
  sink.dot(lx, ly, dotR + 0.4, leadAlpha);
  for (let arm = 0; arm < 2; arm++) {
    const dir = back + (arm === 0 ? spread : -spread);
    const perpX = Math.cos(dir + Math.PI / 2);
    const perpY = Math.sin(dir + Math.PI / 2);
    for (let i = 1; i <= perArm; i++) {
      const d = i * spacing;
      const flap = Math.sin(now * 0.008 + i * 0.7 + seed) * flapAmp;
      const x = lx + Math.cos(dir) * d + perpX * flap;
      const y = ly + Math.sin(dir) * d + perpY * flap;
      sink.dot(x, y, dotR, Math.max(0.25, leadAlpha - i / (perArm + 1)));
    }
  }
}

function vFormationBody(
  sink: DotSink,
  cx: number,
  cy: number,
  bodyR: number,
  count: number,
  now: number,
): void {
  const numFlocks = Math.min(4, 1 + Math.floor(count / 40));
  const perArm = Math.min(5, 1 + Math.floor(count / 30));
  // Plateau the orbit radius at the 500-probe size (see fireflyBody).
  const orbit = bodyR + 12 + Math.min(count / 500, 1) * 20;
  for (let f = 0; f < numFlocks; f++) {
    const seed = f * 2.399;
    const orbA = now * 0.0006 + (f / numFlocks) * Math.PI * 2;
    const lx = cx + Math.cos(orbA) * orbit;
    const ly = cy + Math.sin(orbA) * orbit;
    // Flock travels along the orbit tangent (counter-clockwise).
    const travel = orbA + Math.PI / 2;
    drawChevron(sink, lx, ly, travel, perArm, 4, 1.6, 1, now, seed, 0.9);
  }
}

function vFormationTransit(
  sink: DotSink,
  headX: number,
  headY: number,
  count: number,
  now: number,
  isSuper: boolean,
  angle: number,
): void {
  const perArm = Math.min(8, 1 + Math.floor(count / 15));
  const spacing = isSuper ? 5 : 3.5;
  const dotR = isSuper ? 2.2 : 1.4;
  const flapAmp = isSuper ? 1.2 : 0.8;
  drawChevron(sink, headX, headY, angle, perArm, spacing, dotR, flapAmp, now, 0, 1);
}

// --- Electric Scatter: dots jitter erratically with electric flashes (ported from preview-v4) ---

function electricScatterBody(
  sink: DotSink,
  cx: number,
  cy: number,
  bodyR: number,
  count: number,
  now: number,
): void {
  const numDots = Math.min(50, 3 + Math.floor(count / 8));
  // Plateau the scatter radius at the 500-probe size (see fireflyBody).
  const range = bodyR + 8 + Math.min(count / 500, 1) * 28;
  for (let i = 0; i < numDots; i++) {
    const seed = i * 41.17;
    const baseAngle = ((seed * 2.618) % (Math.PI * 2)) + now * 0.0005;
    const baseDist = bodyR + 3 + ((seed * 0.4) % (range - bodyR));
    const jitterX = Math.sin(now * 0.01 + seed * 7) * 4;
    const jitterY = Math.cos(now * 0.012 + seed * 5) * 4;
    const x = cx + Math.cos(baseAngle) * baseDist + jitterX;
    const y = cy + Math.sin(baseAngle) * baseDist + jitterY;
    const flash = Math.abs(Math.sin(now * 0.006 + seed * 3));
    sink.dot(x, y, 1.3 + flash * 1.5, 0.2 + flash * 0.7);
  }
}

function electricScatterTransit(
  sink: DotSink,
  headX: number,
  headY: number,
  count: number,
  now: number,
  isSuper: boolean,
): void {
  const numDots = Math.min(25, 3 + Math.floor(count / 12));
  const range = isSuper ? 14 : 8;
  for (let i = 0; i < numDots; i++) {
    const seed = i * 41.17;
    const baseAngle = seed % 6.28;
    const baseDist = 3 + ((seed * 0.3) % range);
    const jitterX = Math.sin(now * 0.01 + seed * 7) * (isSuper ? 6 : 3);
    const jitterY = Math.cos(now * 0.012 + seed * 5) * (isSuper ? 6 : 3);
    const x = headX + Math.cos(baseAngle) * baseDist + jitterX;
    const y = headY + Math.sin(baseAngle) * baseDist + jitterY;
    const flash = Math.abs(Math.sin(now * 0.008 + seed * 3));
    sink.dot(x, y, (isSuper ? 2.5 : 1.5) + flash, 0.3 + flash * 0.6);
  }
}

// --- Gyro Halo: counter-rotating rings of dot particles, banked to the travel axis ---

/**
 * A ring of dot particles around (cx, cy), squashed to `squash` and turned by `tilt`, so a
 * flat top-down canvas reads as a ring standing at an angle. Dots on the half of the ring
 * travelling away are smaller and dimmer, which is the only depth cue: there is no z-order
 * here, just alpha and radius.
 */
function drawGyroRing(
  sink: DotSink,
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
    sink.dot(x, y, dotR * (0.5 + depth * 0.5), alpha);
  }
}

function gyroHaloBody(
  sink: DotSink,
  cx: number,
  cy: number,
  bodyR: number,
  count: number,
  now: number,
): void {
  // Plateau the outer radii at the 500-probe size (see fireflyBody).
  const reach = Math.min(count / 500, 1) * 12;
  drawGyroRing(sink, cx, cy, bodyR + 8, 0.35, 0.42, now * 0.0011, 18, 2, 0.75);
  drawGyroRing(sink, cx, cy, bodyR + 16 + reach, 1.5, 0.3, -now * 0.0008, 22, 2.2, 0.6);
  // A third ring only once the body holds enough probes to be worth the extra 26 dots.
  if (count >= 120) {
    drawGyroRing(sink, cx, cy, bodyR + 25 + reach, 2.5, 0.5, now * 0.0005, 26, 1.8, 0.45);
  }
}

function gyroHaloTransit(
  sink: DotSink,
  headX: number,
  headY: number,
  count: number,
  now: number,
  isSuper: boolean,
  angle: number,
): void {
  const r = (isSuper ? 22 : 17) + Math.min(count / 500, 1) * 4;
  const dots = isSuper ? 18 : 14;
  // The first ring lies in the travel axis, the second stands across it and turns the
  // other way, so the pair reads as a gyroscope carried along rather than as one halo.
  drawGyroRing(sink, headX, headY, r, angle, 0.34, now * 0.0022, dots, isSuper ? 2.4 : 2, 0.95);
  drawGyroRing(
    sink,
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
}

// --- Murmuration: a flock that bunches and thins as waves run around the body ---

/**
 * How many lobes the density wave carries around a body. Three reads as a flock being
 * pulled about rather than as a ring pulsing in and out.
 */
const MURMUR_LOBES = 3;

function murmurationBody(
  sink: DotSink,
  cx: number,
  cy: number,
  bodyR: number,
  count: number,
  now: number,
): void {
  const numDots = Math.min(70, 6 + Math.floor(count / 5));
  // Plateau the band width at the 500-probe size (see fireflyBody).
  const spread = 6 + Math.min(count / 500, 1) * 22;
  const drift = now * 0.0004;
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
    sink.dot(x, y, 1.1 + packed * 0.9, 0.25 + packed * 0.75);
  }
}

function murmurationTransit(
  sink: DotSink,
  headX: number,
  headY: number,
  count: number,
  now: number,
  isSuper: boolean,
  angle: number,
): void {
  const numDots = Math.min(30, 5 + Math.floor(count / 10));
  const len = isSuper ? 22 : 15;
  const width = isSuper ? 9 : 6;
  const ax = Math.cos(angle);
  const ay = Math.sin(angle);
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
    sink.dot(x, y, isSuper ? 2 : 1.3, alpha);
  }
}

// --- Event Horizon: accretion disk, polar jets and a periodic flare ---

/** Length of one flare cycle; the disk pulls in over EH_PULL_START..EH_RELEASE, then the ring goes. */
const EH_CYCLE_MS = 6000;
const EH_PULL_START = 0.72;
const EH_RELEASE = 0.9;
/** How long the shock ring takes to fade. */
const EH_RING_MS = 2200;
/** Probe counts at which the jets and the flare join the disk, so a bigger stack shows more. */
export const EVENT_HORIZON_JETS_FROM = 50;
export const EVENT_HORIZON_FLARE_FROM = 150;

/** Position within the flare cycle, 0..1. */
function ehCycle(now: number): number {
  return (((now % EH_CYCLE_MS) + EH_CYCLE_MS) % EH_CYCLE_MS) / EH_CYCLE_MS;
}

/** 0 at rest, rising to 1 as the disk pulls in before the release, falling back right after. */
function ehPull(cyc: number): number {
  if (cyc > EH_PULL_START && cyc < EH_RELEASE) {
    return Math.sin(((cyc - EH_PULL_START) / (EH_RELEASE - EH_PULL_START)) * (Math.PI / 2));
  }
  if (cyc >= EH_RELEASE) return 1 - (cyc - EH_RELEASE) / (1 - EH_RELEASE);
  return 0;
}

/** Age of the current shock ring as 0..1, or null while no ring is showing. */
function ehRingAge(now: number): number | null {
  const since = (((now - EH_RELEASE * EH_CYCLE_MS) % EH_CYCLE_MS) + EH_CYCLE_MS) % EH_CYCLE_MS;
  return since < EH_RING_MS ? since / EH_RING_MS : null;
}

function eventHorizonBody(
  sink: DotSink,
  cx: number,
  cy: number,
  bodyR: number,
  count: number,
  now: number,
): void {
  const k = Math.min(count / 500, 1);
  // The disk precesses slowly, phased by position so neighbouring bodies are rarely in step.
  const tilt = 0.5 + Math.sin(now * 0.00011 + cx * 0.01) * 0.35;
  const squash = 0.38;
  const ct = Math.cos(tilt);
  const st = Math.sin(tilt);
  const flare = count >= EVENT_HORIZON_FLARE_FROM;
  const cyc = ehCycle(now);
  const pull = flare ? ehPull(cyc) : 0;

  // Accretion disk. Angular speed falls off as r^-1.5, so the inner edge laps the outer one
  // and the spiral arms shear instead of turning as one rigid ring.
  const inner = bodyR + 5;
  const width = (14 + k * 22) * (1 - pull * 0.22);
  const n = Math.min(44, 14 + Math.floor(count / 10));
  for (let i = 0; i < n; i++) {
    const u = (i * 0.618034) % 1;
    const r = inner + u * width;
    const q = inner / r;
    const a = ((i * 2.399) % (Math.PI * 2)) + now * 0.0036 * q * Math.sqrt(q);
    const arm = 0.5 + 0.5 * Math.cos(2 * a - Math.log(r) * 9);
    const lx = Math.cos(a) * r;
    const ly = Math.sin(a) * r * squash;
    const depth = 0.5 + 0.5 * Math.sin(a);
    const hot = 1 - u;
    sink.dot(
      cx + lx * ct - ly * st,
      cy + lx * st + ly * ct,
      (1 + hot * 0.9 + arm * 0.5) * (0.6 + depth * 0.4),
      Math.min(1, (0.2 + arm * 0.55 + hot * 0.3) * (0.35 + depth * 0.65) + pull * 0.2),
    );
  }

  // Polar jets along the disk's minor axis, leaving from the rim.
  if (count >= EVENT_HORIZON_JETS_FROM) {
    const jets = Math.min(15, 6 + Math.floor(count / 36));
    const flash = flare && cyc < 0.25 ? 1 - cyc / 0.25 : 0;
    const len = 22 + k * 20;
    for (let side = 0; side < 2; side++) {
      const sign = side === 0 ? 1 : -1;
      for (let i = 0; i < jets; i++) {
        const p = (now * 0.00055 + (i + side * 0.5) / jets) % 1;
        const d = bodyR + p * len;
        const lat = Math.sin(i * 7.1 + now * 0.006) * (0.6 + p * 4);
        sink.dot(
          cx - st * d * sign + ct * lat,
          cy + ct * d * sign + st * lat,
          1.1 + (1 - p) * 0.9 + flash * 0.6,
          Math.min(1, (1 - p) * (0.55 + flash * 0.45)),
        );
      }
    }
  }

  // Shock ring, released at the end of the pull. It opens out of the disk plane toward a
  // circle as it grows and has faded before it reaches the cull radius.
  if (flare) {
    const age = ehRingAge(now);
    if (age !== null) {
      const rr = bodyR + 8 + age * 36;
      const flat = 0.55 + age * 0.45;
      const m = 28;
      for (let i = 0; i < m; i++) {
        const a = (i / m) * Math.PI * 2 + age * 0.4;
        const lx = Math.cos(a) * rr;
        const ly = Math.sin(a) * rr * flat;
        sink.dot(cx + lx * ct - ly * st, cy + lx * st + ly * ct, 1.6 - age * 0.8, (1 - age) * 0.9);
      }
    }
  }
}

function eventHorizonTransit(
  sink: DotSink,
  headX: number,
  headY: number,
  count: number,
  now: number,
  isSuper: boolean,
  angle: number,
): void {
  const k = Math.min(count / 500, 1);
  const ax = Math.cos(angle);
  const ay = Math.sin(angle);

  // Compact disk standing across the travel axis.
  const diskR = (isSuper ? 13 : 10) + k * 3;
  const ct = Math.cos(angle + Math.PI / 2);
  const st = Math.sin(angle + Math.PI / 2);
  const diskN = isSuper ? 16 : 12;
  for (let i = 0; i < diskN; i++) {
    const a = (i / diskN) * Math.PI * 2 + now * 0.006;
    const r = diskR * (0.7 + ((i * 0.618) % 1) * 0.3);
    const lx = Math.cos(a) * r;
    const ly = Math.sin(a) * r * 0.32;
    const depth = 0.5 + 0.5 * Math.sin(a);
    sink.dot(
      headX + lx * ct - ly * st,
      headY + lx * st + ly * ct,
      (isSuper ? 2 : 1.5) * (0.6 + depth * 0.4),
      0.3 + depth * 0.65,
    );
  }

  // Double-helix wake down the path. The phase runs along the wake, so the strands twist
  // backward as the swarm moves; the strand on the near side is larger and brighter.
  const perStrand = Math.min(15, 6 + Math.floor(count / 36));
  const len = (isSuper ? 34 : 28) + k * 4;
  const w = isSuper ? 9 : 6;
  for (let strand = 0; strand < 2; strand++) {
    for (let i = 0; i < perStrand; i++) {
      const u = (i + 0.5) / perStrand;
      const ph = now * 0.009 - u * 9 + strand * Math.PI;
      const along = -u * len;
      const across = Math.sin(ph) * w * (0.35 + u * 0.65);
      const depth = 0.5 + 0.5 * Math.cos(ph);
      sink.dot(
        headX + ax * along - ay * across,
        headY + ay * along + ax * across,
        (isSuper ? 1.9 : 1.4) * (0.55 + depth * 0.45),
        (1 - u * 0.75) * (0.3 + depth * 0.7),
      );
    }
  }

  // Infall: dots drawn in from behind, brightening as they reach the head.
  if (count >= EVENT_HORIZON_JETS_FROM) {
    const fall = 7;
    for (let i = 0; i < fall; i++) {
      const p = (now * 0.0011 + i / fall) % 1;
      const d = (1 - p) * 26;
      const a = angle + Math.PI + Math.sin((1 - p) * 2.4 + i) * 0.9;
      sink.dot(headX + Math.cos(a) * d, headY + Math.sin(a) * d, 0.9 + p * 0.8, p * 0.9);
    }
  }

  // Flare: a ring shed behind the swarm, standing across the path.
  if (count >= EVENT_HORIZON_FLARE_FROM) {
    const age = ehRingAge(now);
    if (age !== null) {
      const back = 6 + age * 28;
      const rr = 6 + age * 12;
      const bx = headX - ax * back;
      const by = headY - ay * back;
      const m = 18;
      for (let i = 0; i < m; i++) {
        const a = (i / m) * Math.PI * 2;
        const lx = Math.cos(a) * rr * 0.35;
        const ly = Math.sin(a) * rr;
        sink.dot(bx + lx * ax - ly * ay, by + lx * ay + ly * ax, 1.4 - age * 0.6, (1 - age) * 0.85);
      }
    }
  }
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
  {
    id: 6,
    label: "Event Horizon",
    price: SKIN_PRICE_CREDITS[6],
    drawBody: eventHorizonBody,
    drawTransit: eventHorizonTransit,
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
