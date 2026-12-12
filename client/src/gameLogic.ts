import { CellGrid } from "./cellGrid";
import { productionPerTick, GALAXY_GRACE_PERIOD_MS, BLACK_HOLE_INSTABILITY_MS, msUntilBlackHoleCollapse, GALAXY_RADIUS, GALAXY_SPAWN_MIN_RADIUS_FRAC, UNREACHABLE_LOSS_PCT, GRID_UNIT, PRODUCTION_INTERVAL_MS, FOCUS_SUN_WEIGHT, FOCUS_BLACK_HOLE_WEIGHT, MAX_CLAN_MEMBERS } from "./constants";

/**
 * Client-side mirror of server apply_production logic.
 * Pure function: computes the current probe count for a planet based on
 * its stored state and elapsed time.
 * There is no capacity — an owned planet gains `rate` probes per interval without
 * bound. Accepts optional `intervalMs` and `effectiveRate` for sun-boosted planets.
 */
export function computeProbes(
  probeCount: number,
  level: number,
  hasOwner: boolean,
  elapsedMs: number,
  intervalMs: number = PRODUCTION_INTERVAL_MS,
  effectiveRate?: number,
): number {
  const rate = effectiveRate ?? productionPerTick(level);
  let count = probeCount;
  // No decay, no cap: gain `rate` probes per elapsed interval (mirrors server
  // `compute_production_with_interval`).
  if (hasOwner && rate > 0) {
    const fullTicks = Math.floor(elapsedMs / intervalMs);
    if (fullTicks > 0) count = count + fullTicks * rate;
  }
  return count;
}

/** One body the focus button could jump to. `probes` is the garrison as the player sees
 *  it: a planet's is projected forward by `computeProbes` before it gets here and a
 *  base's is projected BACKWARD by `baseSuperprobesNow` (a base drains, it does not grow);
 *  a sun, a black hole and a comet have no production or drain of their own and pass their
 *  stored count straight through. `id` is the body's own primary key: `planetId` /
 *  `sunId` / `galaxyId` (a black hole is keyed by its galaxy) / `baseId` / `meteoriteId`,
 *  so a caller can list bodies without re-deriving an identity. `level` is 0 for a sun,
 *  black hole or comet, none of which has one.
 *
 *  A base counts its garrison in SUPER-probes and a comet in probes, exactly as a sun and
 *  a planet do — see `focusWeight`, which is where that unit difference is priced. */
export type FocusCandidate = {
  kind: "planet" | "sun" | "blackHole" | "base" | "comet";
  id: bigint;
  level: number;
  ownerHex: string | null;
  positionX: number;
  positionY: number;
  probes: number;
};

/**
 * The body a focus jump should centre on: the one `identity` owns with the most probes,
 * counting a sun's or a base's probe as FOCUS_SUN_WEIGHT and a black hole's as
 * FOCUS_BLACK_HOLE_WEIGHT. Null when the player owns none of the candidates, which is the
 * caller's cue to fall back to the home position.
 *
 * Picking a maximum rather than the first match is the point: iteration order is insertion
 * order, so the old "first owned sun, else first owned planet" landed on an arbitrary body
 * and moved around as rows streamed in and out.
 */
export function pickFocusTarget(
  identity: string,
  candidates: Iterable<FocusCandidate>,
): FocusCandidate | null {
  let best: FocusCandidate | null = null;
  let bestScore = -1;
  for (const c of candidates) {
    if (c.ownerHex !== identity) continue;
    const score = c.probes * focusWeight(c.kind);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

/**
 * What one probe on `kind` is worth against a planet's. A base holds SUPER-probes exactly
 * as a sun does, so it takes the same weight; a comet holds probes exactly as a planet
 * does, so it takes a planet's weight of 1. See the constants for why the numbers
 * themselves are what they are.
 */
export function focusWeight(kind: FocusCandidate["kind"]): number {
  if (kind === "sun" || kind === "base") return FOCUS_SUN_WEIGHT;
  if (kind === "blackHole") return FOCUS_BLACK_HOLE_WEIGHT;
  return 1;
}

import { SWARM_SPEED_RANGE, SWARM_SPEED_RIM } from "./balance.generated";

/**
 * Linear proximity-to-core factor in [0, 1] for the source's distance from ITS galaxy
 * center (cx, cy). Stays 0 across the whole outer spawn band (radius ≥
 * GALAXY_SPAWN_MIN_RADIUS_FRAC · GALAXY_RADIUS) and ramps linearly to 1 at the core.
 * Mirrors server-side `core_proximity`.
 */
function coreProximity(sourceX: number, sourceY: number, cx: number, cy: number): number {
  const dx = sourceX - cx;
  const dy = sourceY - cy;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const spawnRadius = GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS;
  if (spawnRadius <= 0) return 0;
  return Math.min(1, Math.max(0, 1 - dist / spawnRadius));
}

/**
 * Speed multiplier for a swarm based on the source's distance from ITS galaxy
 * center (cx, cy): flat 4× across the outer spawn band, then ramps down linearly to
 * 0.25× at the core (see `coreProximity`). Independent of swarm size. Mirrors
 * server-side `swarm_speed_multiplier`.
 */
export function swarmSpeedMultiplier(sourceX: number, sourceY: number, cx = 0, cy = 0): number {
  return SWARM_SPEED_RIM - SWARM_SPEED_RANGE * coreProximity(sourceX, sourceY, cx, cy);
}

/**
 * Travel time in ms for a swarm launched from (`sourceX`, `sourceY`) over `distGU`
 * grid units. Baseline is `distGU · PRODUCTION_INTERVAL_MS` (1 tile = 60 s); the
 * distance-from-center speed multiplier (relative to the source's galaxy center (cx,cy))
 * divides that (rim fast, core slow). Client-side preview only — the server
 * `arrival_time` is authoritative.
 */
export function computeTravelTimeMs(distGU: number, sourceX: number, sourceY: number, cx = 0, cy = 0): number {
  return (distGU * PRODUCTION_INTERVAL_MS) / swarmSpeedMultiplier(sourceX, sourceY, cx, cy);
}

/**
 * Client-side mirror of server `apply_cross_galaxy_loss`: the size a swarm actually flies
 * with. Crossing into another galaxy destroys `lossPct`% of the launched probes, floored;
 * `lossPct` is 0 for a launch that stays inside one galaxy. The source pays the full count
 * either way. Preview only — the server applies this at launch and is authoritative.
 *
 * A payload under `minPayloadFor(1, lossPct)` arrives as nothing, which is why every
 * launch path gates on that floor before sending.
 */
export function applyCrossGalaxyLoss(count: number, lossPct: number): number {
  if (lossPct <= 0) return count;
  if (lossPct >= UNREACHABLE_LOSS_PCT) return 0;
  return Math.floor((count * (100 - lossPct)) / 100);
}

/**
 * One galaxy's border toll, as the server last wrote it.
 *
 * Fails CLOSED at UNREACHABLE_LOSS_PCT for a galaxy the client has no row for. The client
 * subscribes to the whole `galaxy` table, so that is a cache that has not arrived yet
 * rather than a galaxy that does not exist — previewing a launch as free when the server
 * would refuse it is the worse of the two guesses.
 */
export function galaxyLossPct(
  galaxies: Iterable<{ galaxyId: bigint; crossLossPct: number }>,
  galaxyId: bigint,
): number {
  for (const g of galaxies) {
    if (g.galaxyId === galaxyId) return g.crossLossPct;
  }
  return UNREACHABLE_LOSS_PCT;
}

/**
 * The border toll a launch from `sourceGalaxyId` into `targetGalaxyId` pays: 0 within one
 * galaxy, otherwise the target galaxy's toll. Mirror of server `border_toll`, and the only
 * place the client turns a pair of galaxy ids into a toll.
 */
/**
 * The galaxy id a body outside every galaxy carries.
 *
 * Galaxy ids are auto-increment from 1, so 0 can never name a real one. A base belongs to no
 * galaxy, and this is what `resolveTarget` and `bodyInfoOf` hand back for one standing in
 * deep space.
 */
export const NO_GALAXY = 0n;

export function crossLossPctFor(
  galaxies: Iterable<{ galaxyId: bigint; crossLossPct: number }>,
  sourceGalaxyId: bigint,
  targetGalaxyId: bigint,
): number {
  if (sourceGalaxyId === targetGalaxyId) return 0;
  // Deep space has no border to cross and so no toll, mirroring the server, where
  // `galaxy_containing` returns None and the launch pays nothing. Without this a base
  // outside every disk falls to `galaxyLossPct`, which fails closed at UNREACHABLE for an
  // id it cannot find, and the dial refuses the one send the mechanic is built around.
  if (targetGalaxyId === NO_GALAXY) return 0;
  return galaxyLossPct(galaxies, targetGalaxyId);
}

/**
 * Whether a launch is refused because it leaves a galaxy still inside its grace period to
 * hit another player outside it. Mirror of server `shield_blocks_attack`: only a fully
 * closed border counts, never a mere toll, and launches inside the galaxy or at neutral
 * bodies are always allowed.
 */
export function shieldBlocksAttack(sourceCrossLossPct: number, sameGalaxy: boolean, targetHostile: boolean): boolean {
  return targetHostile && !sameGalaxy && sourceCrossLossPct >= UNREACHABLE_LOSS_PCT;
}

/**
 * The id of the galaxy whose disk contains (x, y), or `NO_GALAXY` out in deep space.
 * Mirrors the server's `galaxy_containing`. Galaxies never overlap, so at most one matches.
 */
export function galaxyIdContaining(
  galaxies: Iterable<GalaxyDisk>,
  x: number,
  y: number,
): bigint {
  for (const g of galaxies) if (inGalaxy(g, x, y)) return g.galaxyId;
  return NO_GALAXY;
}

type GalaxyDisk = { galaxyId: bigint; centerX: number; centerY: number };

function inGalaxy(g: GalaxyDisk, x: number, y: number): boolean {
  const dx = x - g.centerX;
  const dy = y - g.centerY;
  return dx * dx + dy * dy <= GALAXY_RADIUS * GALAXY_RADIUS;
}

/**
 * `galaxyIdContaining` for many lookups against the same galaxies: they are bucketed once,
 * so each lookup checks the few galaxies near the point instead of all of them. The Focus
 * panel resolves the galaxy of every body in the empire once a second.
 */
export function galaxyLocator(galaxies: Iterable<GalaxyDisk>): (x: number, y: number) => bigint {
  const grid = new CellGrid<GalaxyDisk>(GALAXY_RADIUS);
  for (const g of galaxies) grid.add(g.centerX, g.centerY, g);
  return (x, y) => {
    let found = NO_GALAXY;
    grid.someNear(x, y, (g) => {
      if (!inGalaxy(g, x, y)) return false;
      found = g.galaxyId;
      return true;
    });
    return found;
  };
}

/**
 * Whether a base raised at `raisedAtMs` counts as standing in a galaxy created at
 * `galaxyCreatedAtMs`: only if the galaxy already existed when the base went up. Mirrors
 * the server's `base_is_native`.
 */
export function baseIsNative(raisedAtMs: number, galaxyCreatedAtMs: number): boolean {
  return raisedAtMs >= galaxyCreatedAtMs;
}

/**
 * The galaxy a base at (x, y) raised at `raisedAtMs` counts as standing in for every border
 * toll: the disk containing it if the base is native to it, otherwise `NO_GALAXY`. A base
 * that predates the galaxy generated around it pays that galaxy's toll like any outsider.
 * Mirrors the server's `base_galaxy_at`; use it, not `galaxyIdContaining`, for a base's toll.
 */
export function baseGalaxyId(
  galaxies: Iterable<{ galaxyId: bigint; centerX: number; centerY: number; createdAt: { toMillis(): bigint } }>,
  x: number,
  y: number,
  raisedAtMs: number,
): bigint {
  for (const g of galaxies) {
    const dx = x - g.centerX;
    const dy = y - g.centerY;
    if (dx * dx + dy * dy <= GALAXY_RADIUS * GALAXY_RADIUS) {
      return baseIsNative(raisedAtMs, Number(g.createdAt.toMillis())) ? g.galaxyId : NO_GALAXY;
    }
  }
  return NO_GALAXY;
}

/**
 * Find the center of the galaxy that contains (x, y): the nearest galaxy center within
 * GALAXY_RADIUS, else (0,0). Galaxies don't overlap, so at most one matches.
 */
export function galaxyCenterFor(
  galaxies: Iterable<{ centerX: number; centerY: number }>,
  x: number,
  y: number,
): { cx: number; cy: number } {
  let best: { cx: number; cy: number } | null = null;
  let bestD2 = GALAXY_RADIUS * GALAXY_RADIUS;
  for (const g of galaxies) {
    const dx = x - g.centerX;
    const dy = y - g.centerY;
    const d2 = dx * dx + dy * dy;
    if (d2 <= bestD2) {
      bestD2 = d2;
      best = { cx: g.centerX, cy: g.centerY };
    }
  }
  return best ?? { cx: 0, cy: 0 };
}

/**
 * Format a travel time (ms) as `m:ss`, or `h:mm:ss` once past an hour.
 */
export function formatTravelTime(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/**
 * Format a grace-period countdown (ms remaining) as days/hours/minutes, e.g. "2d 5h",
 * "5h 32m", "32m". Rounds up so the display never hits zero while time remains.
 */
export function formatGraceRemaining(ms: number): string {
  const totalMin = Math.max(1, Math.ceil(ms / 60_000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

/**
 * Compute travel progress [0, 1] for a swarm based on launch/arrival timestamps.
 *
 * `launchMs`/`arrivalMs` are server timestamps; `now` must be `serverNow()`
 * (`serverClock.ts`), never `Date.now()`. There is no lower clamp here on purpose: with an
 * uncorrected `now` behind `launchMs`, progress goes negative and the caller's lerp
 * extrapolates backwards past the source — that was the bug (a swarm appearing to launch
 * from behind its source planet). `serverNow()` cannot read behind the server's own clock
 * by construction, so a caller that follows the rule above never sees a negative result;
 * this function stays a plain lerp rather than papering over a clock a caller forgot to
 * correct.
 */
export function computeSwarmProgress(launchMs: number, arrivalMs: number, now: number): number {
  const totalMs = arrivalMs - launchMs;
  if (totalMs <= 0) return 1;
  return Math.min(1, (now - launchMs) / totalMs);
}

/**
 * Compute the linear interpolation position of a swarm head.
 */
export function computeSwarmHeadPosition(
  sourceX: number,
  sourceY: number,
  targetX: number,
  targetY: number,
  progress: number
): { x: number; y: number } {
  return {
    x: sourceX + (targetX - sourceX) * progress,
    y: sourceY + (targetY - sourceY) * progress,
  };
}

/**
 * Compute the fractional production progress toward the next tick.
 * Used for the production clock arc animation.
 * Accepts an optional custom interval (for sun-boosted planets).
 */
export function computeProductionFraction(elapsedMs: number, intervalMs: number = PRODUCTION_INTERVAL_MS): number {
  return Math.min(1, (elapsedMs % intervalMs) / intervalMs);
}

/**
 * Compute the probe count to send given a percentage of maxProbes,
 * clamped to at least minProbes.
 */
export function computeSendCount(maxProbes: number, percent: number, minProbes: number): number {
  return Math.max(minProbes, Math.floor((maxProbes * percent) / 100));
}

/** Minimal sun shape for `countGalaxySunControl` — plain values, so the function stays
 *  pure and testable without a DbConnection. `ownerHex` is null for a neutral sun. */
export interface SunControlInput {
  galaxyId: bigint;
  ownerHex: string | null;
}

/**
 * Count the friendly and total suns of one galaxy from a given player's point of view.
 * Friendly means owned by that player or by a clan ally; neutral suns count toward
 * `total` but never toward `friendly`, so an unconquered neutral blocks a collapse
 * exactly like an enemy-held sun does.
 *
 * Mirror of the friendly/total half of the server's `galaxy_sun_control`; its
 * recipient list for the collapse reward has no client counterpart. `allyHexes` must
 * already include the player's own identity — build it the way the server's `get_alliance_group` does
 * (the clan roster, or just the player when they have no clan).
 *
 * The result is only as complete as the caller's sun cache. Callers gating UI on this
 * must ensure the whole galaxy is subscribed (see `updateGalaxySunSubscription` in
 * db.ts), otherwise `total` under-reports and the gate opens too early.
 */
export function countGalaxySunControl(
  suns: readonly SunControlInput[],
  galaxyId: bigint,
  allyHexes: ReadonlySet<string>,
): { friendly: number; total: number } {
  let friendly = 0;
  let total = 0;
  for (const sun of suns) {
    if (sun.galaxyId !== galaxyId) continue;
    total++;
    if (sun.ownerHex !== null && allyHexes.has(sun.ownerHex)) friendly++;
  }
  return { friendly, total };
}

export { PRODUCTION_INTERVAL_MS };

// ── Viewport chunking ─────────────────────────────────────────────────────────
// Which slice of the world the client streams. Pure so the containment and
// hysteresis properties can be tested without a connection; `db.ts` owns the
// subscription side effects.

export const CHUNK_SIZE = 64; // grid units per chunk — larger chunks = fewer subscription queries
// Chunks of margin subscribed beyond the viewport on every side. Acts as
// hysteresis: the camera can pan (or zoom out) this far before the viewport
// leaves the loaded region and forces a fresh full-snapshot re-subscription.
export const CHUNK_BUFFER = 2;
// Chunk size for the galaxy-cluster view, where only suns and sun-swarms stream. The bounds
// are a single box either way, so this does not change the query count — it sets how coarsely
// the box snaps, i.e. how far the camera can drift before a re-subscription. A galaxy disk is
// 2 x GALAXY_RADIUS = 512 GU across and centres sit GALAXY_MIN_SEPARATION = 1024 GU apart, so
// one cluster chunk is exactly one galaxy's worth of empty space.
export const CLUSTER_CHUNK_SIZE = 1024;

export interface ChunkBounds {
  minCX: number;
  maxCX: number;
  minCY: number;
  maxCY: number;
}

/**
 * The chunk range the viewport itself occupies, with no buffer. Camera is in
 * pixels; chunks are in grid units.
 */
export function viewportChunkRange(
  camX: number,
  camY: number,
  viewWidth: number,
  viewHeight: number,
  zoom: number,
  chunkSize: number = CHUNK_SIZE,
): ChunkBounds {
  const halfW = viewWidth / 2 / zoom;
  const halfH = viewHeight / 2 / zoom;
  const left = (camX - halfW) / GRID_UNIT;
  const right = (camX + halfW) / GRID_UNIT;
  const top = (camY - halfH) / GRID_UNIT;
  const bottom = (camY + halfH) / GRID_UNIT;
  return {
    minCX: Math.floor(left / chunkSize),
    maxCX: Math.floor(right / chunkSize),
    minCY: Math.floor(top / chunkSize),
    maxCY: Math.floor(bottom / chunkSize),
  };
}

/**
 * The chunk range to subscribe for a viewport: what it occupies, expanded by
 * `CHUNK_BUFFER` on every side so subsequent pans and zoom-outs have room before
 * the next full snapshot.
 *
 * `chunkSize` selects the granularity: `CHUNK_SIZE` for the planet-streaming view,
 * `CLUSTER_CHUNK_SIZE` for the galaxy-cluster view.
 */
export function computeChunkBounds(
  camX: number,
  camY: number,
  viewWidth: number,
  viewHeight: number,
  zoom: number,
  chunkSize: number = CHUNK_SIZE,
): ChunkBounds {
  const view = viewportChunkRange(camX, camY, viewWidth, viewHeight, zoom, chunkSize);
  const buffer = bufferChunksFor(view);
  return {
    minCX: view.minCX - buffer,
    maxCX: view.maxCX + buffer,
    minCY: view.minCY - buffer,
    maxCY: view.maxCY + buffer,
  };
}

/**
 * Chunks of margin to add on every side: `CHUNK_BUFFER`, or half the viewport when larger.
 *
 * Panning moves `PAN_SPEED` screen pixels per frame, so in world terms the camera travels at
 * a speed proportional to 1/zoom — 33x faster at the lowest planet-streaming zoom than at
 * 1:1. A fixed margin is therefore crossed 33x more often down there, and every crossing
 * costs a full snapshot of the region. The viewport also scales as 1/zoom, so sizing the
 * margin against it is what keeps the re-subscription *rate* roughly flat across zoom levels.
 *
 * Half is a deliberate compromise, not a tuned figure: it is comfortably above the fixed
 * floor where it matters (3 chunks instead of 2 at zoom 0.05, 5 instead of 2 just above the
 * cluster cutoff) without ballooning the region. Expect roughly 2x fewer re-subscriptions
 * during a fast zoomed-out pan — a constant factor, not the order of magnitude that
 * per-chunk incremental subscriptions would give. Measure a real pan before tuning further.
 *
 * The trade is a larger region held at low zoom. That is the cheaper half of the deal: those
 * rows are sent once and reused, instead of resent every time the camera drifts.
 */
export function bufferChunksFor(view: ChunkBounds): number {
  const widthChunks = view.maxCX - view.minCX + 1;
  const heightChunks = view.maxCY - view.minCY + 1;
  const halfViewport = Math.ceil(Math.max(widthChunks, heightChunks) / 2);
  return Math.max(CHUNK_BUFFER, halfViewport);
}

// ── Viewport tiling ───────────────────────────────────────────────────────────
// The planet-streaming view subscribes one handle per tile rather than one covering
// the whole region. Panning then pays only for the tiles that come into range: a tile
// is sent once and reused until it goes out of range, where the single-box approach
// resent every row in the region on every crossing.
//
// Tiles are world-grid-aligned and sized in whole chunks, so the same patch of world is
// always the same tile. That is what makes a pan reuse anything at all, and it is why the
// size is quantized to a power of two instead of tracking the viewport exactly — a size
// that drifted with the camera would renumber the grid on every frame and share nothing.

/** A tile of the world, in tile coordinates. Multiply by `tileChunks * CHUNK_SIZE` for GU. */
export interface Tile {
  tx: number;
  ty: number;
}

/**
 * Tile size in chunks for a viewport: the smallest power of two that covers its longer side.
 *
 * Scales with the viewport because the viewport scales as 1/zoom. A fixed size would mean
 * one tile per screen at high zoom and hundreds at low zoom, and the count is what the
 * server pays — every standing query is matched against every committed transaction.
 *
 * Power of two so that zooming steps the size in halves and doubles rather than continuously.
 * Between steps the grid is identical, so an ordinary zoom keeps every tile it already holds.
 */
export function tileChunksFor(view: ChunkBounds): number {
  const span = Math.max(view.maxCX - view.minCX + 1, view.maxCY - view.minCY + 1);
  let tile = 1;
  while (tile < span) tile *= 2;
  return tile;
}

/**
 * Half a tile of margin on every side, in chunks.
 *
 * This is the prefetch: rows for a tile the camera is about to enter are already streaming
 * before it gets there. It replaces `bufferChunksFor`'s half-viewport margin, which existed
 * because a crossing cost a full re-snapshot and so had to be made rare. A crossing now
 * costs one row or column of tiles, so the margin only has to hide the round-trip.
 */
function tilePadChunks(tileChunks: number): number {
  return tileChunks / 2;
}

/**
 * Most tiles a viewport may hold. Every tile is a handful of standing queries and the server
 * matches each one against every committed transaction, so this is the ceiling that keeps a
 * zoomed-out screen from turning into hundreds of them.
 */
export const MAX_TILES = 9;

/**
 * Every tile of the given size that covers the viewport, pad included, nearest the
 * viewport's centre first.
 *
 * The order is the order the caller subscribes in, and each tile is its own snapshot, so it
 * is the order they arrive. Row-major from the top-left made the tile the player is looking
 * at as likely to land last as first; centre-first fills the screen before the margin.
 */
function tileRange(view: ChunkBounds, tileChunks: number): Tile[] {
  const pad = tilePadChunks(tileChunks);

  const minTX = Math.floor((view.minCX - pad) / tileChunks);
  const maxTX = Math.floor((view.maxCX + pad) / tileChunks);
  const minTY = Math.floor((view.minCY - pad) / tileChunks);
  const maxTY = Math.floor((view.maxCY + pad) / tileChunks);

  const tiles: Tile[] = [];
  for (let ty = minTY; ty <= maxTY; ty++) {
    for (let tx = minTX; tx <= maxTX; tx++) tiles.push({ tx, ty });
  }
  // In chunk units: a tile's centre against the view's. `sort` is stable, so equidistant
  // tiles keep row-major order and the result stays deterministic.
  const cx = (view.minCX + view.maxCX + 1) / 2;
  const cy = (view.minCY + view.maxCY + 1) / 2;
  const dist2 = (t: Tile) => {
    const dx = (t.tx + 0.5) * tileChunks - cx;
    const dy = (t.ty + 0.5) * tileChunks - cy;
    return dx * dx + dy * dy;
  };
  return tiles.sort((a, b) => dist2(a) - dist2(b));
}

function isTileSize(n: number): boolean {
  return Number.isInteger(n) && n > 0 && (n & (n - 1)) === 0;
}

/**
 * The tile size to actually use, given the one already subscribed.
 *
 * `tileChunksFor` switches size the moment the viewport crosses a power of two, and a size
 * change renumbers the whole grid: every tile is dropped and re-sent, and the dropped rows
 * travel too. A zoom parked on a boundary would pay that on every wobble.
 *
 * So a size smaller than ideal is kept while it still covers the viewport within `MAX_TILES`
 * — the ceiling itself rather than an approximation of it, so the answer cannot drift from
 * what is actually allowed. That is enough to settle an oscillation: zooming back in makes
 * the kept size the ideal one again, so the grid never renumbers in either direction.
 *
 * Only smaller, never larger. Keeping an oversized tiling would hold four times the world per
 * tile for a screen that has just zoomed in past needing it, which is the cost this is
 * supposed to be avoiding rather than a way of avoiding it.
 */
function tileChunksWithHysteresis(
  view: ChunkBounds,
  ideal: number,
  prevTileChunks: number | null,
): number {
  if (prevTileChunks === null || !isTileSize(prevTileChunks) || prevTileChunks >= ideal) {
    return ideal;
  }
  return tileRange(view, prevTileChunks).length <= MAX_TILES ? prevTileChunks : ideal;
}

/**
 * Every tile to hold for a viewport, and the tile size they are on.
 *
 * The caller subscribes tiles that appear in this list and drops ones that leave it. Both
 * the list and the size are needed: a size change renumbers the grid, so the caller must
 * treat it as a different tiling rather than diffing coordinates across it.
 *
 * `prevTileChunks` is the size currently subscribed, if any. Passing it keeps a zoom that
 * hovers on a size boundary from renumbering the grid every time it crosses.
 */
export function tilesForViewport(
  camX: number,
  camY: number,
  viewWidth: number,
  viewHeight: number,
  zoom: number,
  prevTileChunks: number | null = null,
): { tileChunks: number; tiles: Tile[] } {
  const view = viewportChunkRange(camX, camY, viewWidth, viewHeight, zoom);
  const tileChunks = tileChunksWithHysteresis(view, tileChunksFor(view), prevTileChunks);
  return { tileChunks, tiles: tileRange(view, tileChunks) };
}

/** The half-open grid-unit box a tile covers: `minX <= x < maxX`. */
export function tileGridBounds(
  tile: Tile,
  tileChunks: number,
): { minX: number; maxX: number; minY: number; maxY: number } {
  const size = tileChunks * CHUNK_SIZE;
  return {
    minX: tile.tx * size,
    maxX: (tile.tx + 1) * size,
    minY: tile.ty * size,
    maxY: (tile.ty + 1) * size,
  };
}

/**
 * Whether an existing subscription already covers the whole viewport, i.e. the
 * camera can keep using the rows it has instead of paying for a fresh snapshot.
 */
export function boundsCoverViewport(
  bounds: ChunkBounds,
  camX: number,
  camY: number,
  viewWidth: number,
  viewHeight: number,
  zoom: number,
  chunkSize: number = CHUNK_SIZE,
): boolean {
  const view = viewportChunkRange(camX, camY, viewWidth, viewHeight, zoom, chunkSize);
  return (
    view.minCX >= bounds.minCX &&
    view.maxCX <= bounds.maxCX &&
    view.minCY >= bounds.minCY &&
    view.maxCY <= bounds.maxCY
  );
}

/** Axis-aligned viewport bounds in world pixels (not grid units). */
export interface ViewportBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Whether a segment (grown by `margin` on every side) crosses the viewport at all.
 *
 * A bounding-box overlap test is not enough here: an intra-galaxy link can be up to
 * GALAXY_RADIUS*2 grid units (tens of thousands of world pixels) long against a viewport a few
 * hundred pixels wide at max zoom, so a long diagonal's bounding box can cover the whole
 * viewport while the line itself passes nowhere near it. This does a cheap bbox reject first,
 * then an exact Liang-Barsky clip against the four half-planes.
 *
 * `margin` accounts for ink that hangs off the segment itself — a swarm's head dot and its
 * probe-count label, mainly — by testing against a viewport grown by that amount instead of
 * clipping the segment down to a point.
 */
export function segmentIntersectsViewport(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  view: ViewportBox,
  margin: number = 0,
): boolean {
  const left = view.left - margin;
  const right = view.right + margin;
  const top = view.top - margin;
  const bottom = view.bottom + margin;

  // Cheap reject: bounding box of the segment vs. the viewport.
  if (Math.max(x1, x2) < left || Math.min(x1, x2) > right) return false;
  if (Math.max(y1, y2) < top || Math.min(y1, y2) > bottom) return false;

  // Liang-Barsky: clip the parametric segment p(t) = (x1,y1) + t*(dx,dy), t in [0,1],
  // against each of the four half-planes, narrowing [tEnter, tExit] as we go.
  const dx = x2 - x1;
  const dy = y2 - y1;
  let tEnter = 0;
  let tExit = 1;

  // p, q pairs: p is the direction component along the clip axis (negative on the "near"
  // edges), q is the signed distance from the point to that edge.
  const edges: [number, number][] = [
    [-dx, x1 - left],
    [dx, right - x1],
    [-dy, y1 - top],
    [dy, bottom - y1],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      // Parallel to this pair of edges: entirely outside if on the wrong side.
      if (q < 0) return false;
      continue;
    }
    const t = q / p;
    if (p < 0) {
      if (t > tExit) return false;
      if (t > tEnter) tEnter = t;
    } else {
      if (t < tEnter) return false;
      if (t < tExit) tExit = t;
    }
  }
  return tEnter <= tExit;
}

/**
 * A galaxy's black hole is in exactly one of these at any moment: shielded while the border
 * still refuses everything from outside, capturable while the border toll has not yet
 * decayed to zero, unstable once BLACK_HOLE_INSTABILITY_MS has passed, stable in between.
 *
 * "Shielded" is the toll, not the age. Most galaxies are shielded for their first
 * GALAXY_GRACE_PERIOD_MS and that is where the countdown comes from, but the world also
 * keeps one galaxy that was created with no shield at all so there is always somewhere to
 * attack; that one is never in this phase, however young it is.
 */
export type BlackHolePhase = "shielded" | "capturable" | "unstable" | "stable";

/** The galaxy clock, read once and shared by everything that draws a black hole or its
 *  galaxy disk. Both figures are signed: `graceLeft` goes negative once the grace period is
 *  over, and `unstableFor` is negative until instability arrives. */
export type BlackHoleClock = {
  graceLeft: number;
  crossLossPct: number;
  unstableFor: number;
  phase: BlackHolePhase;
};

export function blackHoleClock(ageMs: number, crossLossPct: number): BlackHoleClock {
  const graceLeft = GALAXY_GRACE_PERIOD_MS - ageMs;
  const unstableFor = ageMs - BLACK_HOLE_INSTABILITY_MS;
  // Mirror of server `accepts_spawns`: the toll decides, not the age. A galaxy created
  // without a shield sits at 0 from birth, so it drops straight past "shielded" to the
  // instability wait even while `graceLeft` is still positive.
  const phase: BlackHolePhase =
    crossLossPct >= UNREACHABLE_LOSS_PCT
      ? "shielded"
      : crossLossPct > 0
        ? "capturable"
        : unstableFor >= 0
          ? "unstable"
          : "stable";
  return { graceLeft, crossLossPct, unstableFor, phase };
}

/**
 * The one line a black hole carries under its garrison count, and the same line the
 * galaxy disk carries in its centre when zoomed out that far: time left in the grace
 * period, the border toll still owed, time until the black hole turns unstable, or, once
 * it has, time until it collapses.
 */
export function blackHoleStatusLabel(
  clock: BlackHoleClock,
  consumedMegaprobes: number,
  garrison: number,
): string {
  // Driven off the phase rather than re-deriving the same chain, so a galaxy created
  // without a shield cannot end up showing a grace countdown it does not have.
  switch (clock.phase) {
    case "shielded":
      return formatGraceRemaining(clock.graceLeft);
    case "capturable":
      return `${clock.crossLossPct}%`;
    case "stable":
      return formatGraceRemaining(-clock.unstableFor);
    case "unstable":
      return formatGraceRemaining(
        msUntilBlackHoleCollapse(consumedMegaprobes, garrison, clock.unstableFor),
      );
  }
}

/**
 * Whether a clan with `memberCount` members (founder included) has no room left. Mirrors the
 * server's check in `invite_to_clan` and `accept_clan_invite`; pending invites do not count.
 */
export function clanIsFull(memberCount: number): boolean {
  return memberCount >= MAX_CLAN_MEMBERS;
}
