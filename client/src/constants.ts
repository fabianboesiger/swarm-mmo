export const GRID_UNIT = 120;
// Every balance scalar the server also knows is authored in shared/balance.json and
// generated into balance.generated.ts. They are re-exported from here, unchanged, so the
// modules that already import them from "./constants" keep doing so and the derived helpers
// below sit next to the coefficients they read. Never re-declare one of these by hand:
// balance.generated.test.ts fails if anything else under src/ does.
export {
  ANIMATION_COUNT,
  ATTACK_THRESHOLD_MAX,
  ATTACK_THRESHOLD_MIN,
  AUTOMATION_MIN_FIRE_INTERVAL_MS,
  BLACK_HOLE_CLAIM_WEIGHT,
  BLACK_HOLE_COLLAPSE_THRESHOLD,
  BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS,
  BLACK_HOLE_CONSUMPTION_START_PER_DAY,
  BLACK_HOLE_INSTABILITY_DAYS,
  BLACK_HOLE_INSTABILITY_WIKI_DAYS,
  BORDER_TOLL_DECAY_PCT_PER_DAY,
  BORDER_TOLL_WIKI_DAYS,
  COLLAPSE_SUN_CONTROL_PCT,
  COMMAND_BATCH_SIZE,
  COMMAND_CENTER_COST_CREDITS,
  COMMAND_CENTER_DAY_COST_CREDITS,
  COMMAND_CENTER_DAY_PERIOD_DAYS,
  COMMAND_CENTER_PERIOD_DAYS,
  FEATURE_COMMAND_CENTER,
  GALAXY_GRACE_PERIOD_DAYS,
  GALAXY_MARGIN,
  GALAXY_RADIUS,
  GALAXY_SPAWN_MIN_RADIUS_FRAC,
  LOG_TYPE_ATTACKED,
  LOG_TYPE_BASE_EXPIRED,
  LOG_TYPE_BASE_LOST,
  LOG_TYPE_BASE_MODULE,
  LOG_TYPE_BASE_RAISED,
  LOG_TYPE_BH_ATTACKED,
  LOG_TYPE_BH_CONQUERED,
  LOG_TYPE_BH_INCOMING,
  LOG_TYPE_BH_LOST,
  LOG_TYPE_BH_SUPPORTED,
  LOG_TYPE_CLAN_INVITE,
  LOG_TYPE_CLAN_JOINED,
  LOG_TYPE_CLAN_KICKED,
  LOG_TYPE_CLAN_MARKER,
  LOG_TYPE_COMMAND,
  LOG_TYPE_CONQUERED,
  LOG_TYPE_GAVE,
  LOG_TYPE_INCOMING,
  LOG_TYPE_LOST,
  LOG_TYPE_METEORITE,
  LOG_TYPE_RECEIVED,
  LOG_TYPE_REFERRAL,
  LOG_TYPE_SUN_ATTACKED,
  LOG_TYPE_SUN_CONQUERED,
  LOG_TYPE_SUN_INCOMING,
  LOG_TYPE_SUN_LOST,
  LOG_TYPE_SUN_SUPPORTED,
  LOG_TYPE_SUPPORTED,
  MAX_CHAT_MESSAGE_LENGTH,
  MAX_CLAN_MEMBERS,
  MAX_CLAN_NAME_LENGTH,
  MAX_USERNAME_LENGTH,
  MAX_LEVEL,
  MAX_LOGS_PER_PLAYER,
  LOG_GROUP_WINDOW_MS,
  MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER,
  MAX_UPGRADE_LEVEL,
  MEGAPROBE_COST,
  METEORITE_REWARD_CREDITS,
  NEUTRAL_PROBE_CORE_MAX,
  NEUTRAL_PROBE_CORE_MIN,
  NEUTRAL_PROBE_RIM_MAX,
  NEUTRAL_PROBE_RIM_MIN,
  PARTICLE_EFFECT_COUNT,
  PLANET_UPGRADE_COST_PER_LEVEL,
  PRODUCTION_INTERVAL_MS,
  QUEST_CONQUER_PLANET,
  QUEST_CONQUER_PLANET_COUNT,
  QUEST_CONQUER_SUN,
  QUEST_EXPAND,
  QUEST_EXPAND_PLANET_COUNT,
  QUEST_GATHER,
  QUEST_REWARD_CREDITS,
  QUEST_UPGRADE_PLANET,
  REFERRAL_CODE_LEN,
  REFERRAL_QUALIFY_TOTAL_ENERGY,
  REFERRAL_REWARD_CREDITS,
  SET_COLOR_COST_CREDITS,
  SUN_ATTACK_AUTO_THRESHOLD,
  SUN_CLAIM_WEIGHT,
  SUN_RADIUS,
  SUPERPROBE_COST,
  TECH_ASSAULT_PER_LEVEL,
  TECH_CONSTRUCTION_PER_LEVEL,
  TECH_CONVERSION_PER_LEVEL,
  TECH_DEFENCE_PER_LEVEL,
  TECH_GATE_LEVELS,
  TECH_NAVIGATION_PER_LEVEL,
  TECH_SALVAGE_PER_LEVEL,
  BASE_ENERGY_LEVEL_DIVISOR,
  BASE_ENERGY_PER_LEVEL,
  BASE_RADIUS_PER_LEVEL,
  BASE_UPGRADE_COST_PER_LEVEL,
  TECH_TERRAFORMING_PER_LEVEL,
  TECH_TOUGHNESS_PER_LEVEL,
  TECH_VELOCITY_PER_LEVEL,
  TIERED_THRESHOLD_MAX,
  TIERED_THRESHOLD_MIN,
  UNREACHABLE_LOSS_PCT,
  UPGRADE_COST_PER_LEVEL,
  UPGRADE_RESET_COST_CREDITS,
} from "./balance.generated";
import {
  // Used by the helpers below, so imported as well as re-exported above: the block at the
  // top of this file is `export ... from`, which does not bind the names locally.
  BASE_ENERGY_LEVEL_DIVISOR,
  BASE_ENERGY_PER_LEVEL,
  BASE_RADIUS_PER_LEVEL,
  BASE_UPGRADE_COST_PER_LEVEL,
  BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS,
  BLACK_HOLE_CONSUMPTION_START_PER_DAY,
  BLACK_HOLE_INSTABILITY_DAYS,
  BLACK_HOLE_INSTABILITY_WIKI_DAYS,
  BORDER_TOLL_DECAY_PCT_PER_DAY,
  BORDER_TOLL_WIKI_DAYS,
  COLLAPSE_SUN_CONTROL_PCT,
  GALAXY_DISK_PLANET_ESTIMATE,
  GALAXY_GRACE_PERIOD_DAYS,
  MAX_LEVEL,
  MAX_UPGRADE_LEVEL,
  MEGAPROBE_COST,
  METEORITE_LIFETIME_MINUTES,
  METEORITE_SPAWN_INTERVAL_MINUTES,
  PLANET_UPGRADE_COST_PER_LEVEL,
  PRODUCTION_INTERVAL_MS,
  REFERRAL_CODE_ALPHABET,
  REFERRAL_CODE_LEN,
  SUPERPROBE_COST,
  TECH_CONSTRUCTION_PER_LEVEL,
  TECH_CONVERSION_PER_LEVEL,
  TECH_NAVIGATION_PER_LEVEL,
  TECH_TERRAFORMING_PER_LEVEL,
  TIERED_THRESHOLD_MIN,
  UNREACHABLE_LOSS_PCT,
  UPGRADE_COST_PER_LEVEL,
} from "./balance.generated";
import type { ColourVision } from "./colourVision";
import { PALETTES } from "./palette";
import { superprobesOf } from "./units";
// Camera zoom limits and the thresholds between the map's levels of detail, ordered
// from closest to furthest out:
//
//   MAX_ZOOM ............ 5       closest
//   COSMETIC_LOD_ZOOM ... 0.4     below it, per-body cosmetic skins stop drawing
//   PLANET_GAUGE_LOD .... 0.33    below it, the planet level gauge stops drawing
//   ZOOMED_OUT_GRID ..... 0.12    below it, the minimap: bodies become squares
//   GALAXY_VIEW_ZOOM .... 0.06    below it, the galaxy-cluster view: no planets
//   GALAXY_DISK_ZOOM .... 0.002   below it, the galaxy-disk view: one disk per galaxy
//   MIN_ZOOM ............ 0.0002  furthest out
//
// Each threshold implies the ones above it. GALAXY_VIEW_ZOOM and GALAXY_DISK_ZOOM are
// shared by the renderer (GameCanvas) and the subscription logic (db.ts) so the two stay
// in lock-step: what is not drawn at a level is not streamed either.
export const MIN_ZOOM = 0.0002;
export const MAX_ZOOM = 5;
/** Every place the camera's zoom changes clamps through this, rather than repeating the
 *  two-sided `Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z))` at each call site. */
export function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z));
}
export const ZOOMED_OUT_GRID_THRESHOLD = 0.12;
// Galaxy-cluster view: the whole world of galaxies is visible at once, so planets (far
// too many and sub-pixel at this scale) are neither drawn nor streamed — only suns and
// black holes are.
//
// Raised from 0.03 to 0.06: at 0.03 a typical viewport's planet-scale tiling spans several
// galaxy-widths of planets for a screen where each one is a sub-pixel square, which was the
// single largest snapshot a client could ask for. Doubling the threshold quarters the
// streamed area in that band. `zoomedOutBodySize` below is unaffected either way — its
// floor only departs from the constant sun/black-hole size below zoom ~0.027, under both
// values this constant has held.
export const GALAXY_VIEW_ZOOM = 0.06;
// In the galaxy-cluster view, suns/black holes are floored to this many *screen* pixels
// (dividing by zoom) so each galaxy still reads as a cluster of dots when zoomed far out.
export const GALAXY_ENTITY_MIN_PX = 3;
/** World-space edge of the square a sun or black hole draws as in the zoomed-out map
 *  (`ZOOMED_OUT_GRID_THRESHOLD` and below). Hit-testing reads it too, at
 *  `findSunAt`/`findBlackHoleAt`, so the clickable area matches the drawn one at every
 *  zoom — a sun or black hole is never visible without also being clickable. */
export function zoomedOutBodySize(zoom: number): number {
  return zoom < GALAXY_VIEW_ZOOM
    ? Math.max(GRID_UNIT * 0.92, GALAXY_ENTITY_MIN_PX / zoom)
    : GRID_UNIT * 0.92;
}
// Galaxy-disk view: a galaxy is 512 grid units across, which at this zoom is about 120
// screen pixels, and the ~9 px between neighbouring suns is close enough to their 3 px
// floor that the cluster stops reading as separate dots. Below it each galaxy draws as a
// single filled disk coloured by whoever holds its black hole, over the background grid,
// and nothing streams at all.
//
// Set from the point the cluster stops resolving, not from the point the galaxy stops
// being large: at 0.005 a galaxy was still 300 px wide with 23 px between suns, so the
// disk replaced a cluster that was perfectly legible, and it did so while barely two
// galaxies fitted on screen.
export const GALAXY_DISK_ZOOM = 0.002;
// How long a galaxy is unreachable (UNREACHABLE_LOSS_PCT) after `galaxy.createdAt`, before
// the border toll starts falling. Used to render the countdown on the black hole, the drag
// ring, and the zoomed-out disk view.
export const GALAXY_GRACE_PERIOD_MS = GALAXY_GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000;
// The age (days after creation) at which the border toll bottoms out at 0.
export const BORDER_TOLL_OPEN_DAYS = GALAXY_GRACE_PERIOD_DAYS + 100 / BORDER_TOLL_DECAY_PCT_PER_DAY;
// Mirrors the server's `galaxy_border_toll`: 100 during grace, then falling
// BORDER_TOLL_DECAY_PCT_PER_DAY points per day, floored at 0. Documentation only — nothing in
// the game reads this, because a launch reads the target galaxy's resolved toll off
// `galaxy.crossLossPct`.
//
// This is the curve of a galaxy that starts out sheltering the players who spawned into it,
// which is the one the wiki quotes. The world also keeps one galaxy created with no shield at
// all so there is always somewhere to attack; that one reads 0 at every age.
export function borderTollAtAgeDays(ageDays: number): number {
  if (ageDays < GALAXY_GRACE_PERIOD_DAYS) return 100;
  const decayed = BORDER_TOLL_DECAY_PCT_PER_DAY * (ageDays - GALAXY_GRACE_PERIOD_DAYS);
  return Math.max(0, 100 - Math.ceil(decayed));
}
// The age → lost% rows the wiki quotes. `borderToll.parity.test.ts` pins these against
// shared/fixtures/border-toll.json, which the server generates from the same formula.
export const BORDER_TOLL_ROWS: ReadonlyArray<{ ageDays: number; lossPct: number }> =
  BORDER_TOLL_WIKI_DAYS.map((ageDays) => ({ ageDays, lossPct: borderTollAtAgeDays(ageDays) }));
// ── Unstable black holes ─────────────────────────────────────────────────────
//
// A galaxy's other ending. BLACK_HOLE_INSTABILITY_MS after `galaxy.createdAt` its black hole
// starts eating its own megaprobe garrison, at an accelerating rate, and reaching 0 removes
// the galaxy without paying anyone. The four mirrors below are what the black hole's label
// counts down with.
//
// Unlike `borderTollAtAgeDays`, which is documentation because the game reads each galaxy's
// resolved toll off its row, these ARE read at render time: there is no resolved column to
// read, only `blackHole.consumedMegaprobes` and the clock. So they have to agree with the
// server exactly, which is why every step is integer arithmetic rather than a Math.pow —
// `blackHoleInstability.parity.test.ts` pins them against the fixture the server generates.
export const BLACK_HOLE_INSTABILITY_MS = BLACK_HOLE_INSTABILITY_DAYS * 24 * 60 * 60 * 1000;
// Past this the curve stops growing and simply reports more than any garrison could be. Keeps
// every intermediate below Number.MAX_SAFE_INTEGER, which is what lets this be plain numbers
// rather than BigInt. Mirrors the server's clamp.
const CONSUMPTION_MAX_HOURS = 34 * BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS;
const HOUR_MS = 60 * 60 * 1000;

// Megaprobes a day, `hoursUnstable` in. Doubles every BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS
// and is linearly interpolated between the two powers inside a window — the same chord the
// server walks, deliberately not a true 2^x, so neither side can round the other way.
export function megaprobeConsumptionRatePerDay(hoursUnstable: number): number {
  const h = Math.min(hoursUnstable, CONSUMPTION_MAX_HOURS);
  const d = BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS;
  const whole = Math.floor(h / d);
  const frac = h % d;
  return BLACK_HOLE_CONSUMPTION_START_PER_DAY * 2 ** whole * (d + frac) / d;
}

// Total megaprobes eaten `msUnstable` after the black hole turned unstable. The server's
// closed form: a geometric series over the whole doubling windows plus an arithmetic one over
// the last partial window, doubled to stay integral with a single division at the end.
export function megaprobesConsumedBy(msUnstable: number): number {
  const hours = Math.min(Math.floor(msUnstable / HOUR_MS), CONSUMPTION_MAX_HOURS);
  const d = BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS;
  const whole = Math.floor(hours / d);
  const frac = hours % d;
  const full = (2 ** whole - 1) * d * (3 * d - 1);
  const partial = 2 ** whole * (2 * d * frac + frac * Math.max(frac - 1, 0));
  return Math.floor(BLACK_HOLE_CONSUMPTION_START_PER_DAY * (full + partial) / (2 * 24 * d));
}

// Milliseconds until the garrison reaches 0 and the galaxy collapses. An hour boundary, not an
// interpolated instant: the cumulative above only moves on whole hours, so that is when the
// server acts, and a finer answer would read zero while the garrison still stood. The label
// still moves every minute, because it renders this minus a clock that keeps running.
export function msUntilBlackHoleCollapse(
  consumedMegaprobes: number,
  garrison: number,
  msUnstable: number,
): number {
  const target = consumedMegaprobes + garrison;
  if (megaprobesConsumedBy(msUnstable) >= target) return 0;
  let hi = CONSUMPTION_MAX_HOURS;
  if (megaprobesConsumedBy(hi * HOUR_MS) < target) {
    return Math.max(0, hi * HOUR_MS - msUnstable);
  }
  let lo = Math.floor(msUnstable / HOUR_MS);
  while (hi - lo > 1) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (megaprobesConsumedBy(mid * HOUR_MS) >= target) hi = mid;
    else lo = mid;
  }
  return Math.max(0, hi * HOUR_MS - msUnstable);
}

// The next debit: how long until the garrison drops again, and by how much. The cumulative
// only moves on whole hours, so an unstable black hole takes nothing at all for most of the
// first day and then a megaprobe at once; a per-hour figure read off the rate would say "0"
// through both halves of that.
//
// The wait is `msUntilBlackHoleCollapse` against a garrison of 1, which is the same question:
// the first hour boundary whose total exceeds what has already been taken. Anything the
// server has not collected yet is inside `megaprobes`, because that is what the next tick
// subtracts.
export function nextBlackHoleBite(
  consumedMegaprobes: number,
  msUnstable: number,
): { msUntil: number; megaprobes: number } {
  const msUntil = msUntilBlackHoleCollapse(consumedMegaprobes, 1, msUnstable);
  return {
    msUntil,
    megaprobes: Math.max(0, megaprobesConsumedBy(msUnstable + msUntil) - consumedMegaprobes),
  };
}

// Megaprobes the next 24 hours take, which is the rate a garrison has to be fed at to hold.
//
// Read off the cumulative rather than `megaprobeConsumptionRatePerDay`, which is the rate at
// this instant and so undercounts a day: the last hour of the coming day costs twice what the
// first one does.
export function megaprobesDueNextDay(consumedMegaprobes: number, msUnstable: number): number {
  const dayOut = megaprobesConsumedBy(msUnstable + 24 * HOUR_MS);
  return Math.max(0, dayOut - consumedMegaprobes);
}

// The galaxy age, in whole days, at which a galaxy falls when every planet in its disk is held
// at MAX_LEVEL and everything they make is routed into the black hole. The upper bound on a
// galaxy's life, which is the figure that says whether the doubling period is tuned: one that
// let perfect play hold a galaxy for a year would not be a lifespan.
//
// Simulated hour by hour rather than solved, mirroring `full_disk_lifetime_days` step for step;
// the fixture pins the two against each other.
export function fullDiskLifetimeDays(): number {
  const probesPerMegaprobe = SUPERPROBE_COST * MEGAPROBE_COST;
  const probesPerDay =
    GALAXY_DISK_PLANET_ESTIMATE *
    productionPerTick(MAX_LEVEL) *
    ((24 * 60 * 60 * 1000) / PRODUCTION_INTERVAL_MS);
  const supplyPerHour = Math.floor(Math.floor(probesPerDay / probesPerMegaprobe) / 24);
  let garrison = 0;
  for (let hour = 0; hour < CONSUMPTION_MAX_HOURS; hour++) {
    garrison += supplyPerHour;
    const eaten =
      megaprobesConsumedBy((hour + 1) * HOUR_MS) - megaprobesConsumedBy(hour * HOUR_MS);
    if (eaten > garrison) return BLACK_HOLE_INSTABILITY_DAYS + Math.floor(hour / 24);
    garrison -= eaten;
  }
  return BLACK_HOLE_INSTABILITY_DAYS + Math.floor(CONSUMPTION_MAX_HOURS / 24);
}

// The days-unstable → rate/total rows the wiki quotes, and the garrisons the parity test
// checks a deadline for. Both pinned against shared/fixtures/black-hole-instability.json.
export const BLACK_HOLE_CONSUMPTION_ROWS: ReadonlyArray<{
  daysUnstable: number;
  ratePerDay: number;
  consumedTotal: number;
}> = BLACK_HOLE_INSTABILITY_WIKI_DAYS.map((daysUnstable) => ({
  daysUnstable,
  ratePerDay: megaprobeConsumptionRatePerDay(daysUnstable * 24),
  consumedTotal: megaprobesConsumedBy(daysUnstable * 24 * HOUR_MS),
}));
// What one probe on a sun or a black hole is worth when ranking focus targets against a
// planet's garrison. Presentation only: nothing in the game reads these, they exist so the
// focus button lands on the holding a player would call their most important rather than
// on whichever body the row iteration happened to reach first. A sun garrison is small and
// hard-won compared to a planet's, and a black hole is the galaxy's win condition, so both
// outrank a planet no matter how many probes it has stacked up.
export const FOCUS_SUN_WEIGHT = 100;
export const FOCUS_BLACK_HOLE_WEIGHT = 100_000;
export const BG_COLOR = "#08080f";
export const GRID_COLOR = "#1a1a30";
export const CYAN = "#00e5ff";
export const TEXT_COLOR = "#c0c0d0";
export const FONT_FAMILY = "'Helvetica Neue', sans-serif";

// Stacking layers for everything drawn over the map, lowest first. Modals take their own
// values through `ModalOverlay`'s `zIndex` (1900 to 2000), all above these.
export const Z_MAP_UI = 20; // map controls, selection toolbar
export const Z_TOP_BAR = 1000; // the top bar and the quest card
export const Z_RADIAL = 1050; // radial menus and the attack dial: above the bar and the quest card, below a panel
export const Z_PANEL = 1100; // side panels
export const Z_NOTICE = 1200; // toasts and banners: readable while a full-width panel is open
export const Z_POPOVER = 1250; // the top bar's own popovers, which drop over a panel

// The top bar's height and its distance from the top edge. A side panel starts below it,
// so the buttons that open and switch panels stay reachable while one is open.
export const TOP_BAR_INSET = 12;
export const TOP_BAR_HEIGHT = 52;
/** A `top` that clears the top bar by `gap` px, notch and status bar included. Anything
 *  pinned to the top of the map uses this, so an installed app on a notched phone does
 *  not slide it under the bar. */
export const belowTopBar = (gap: number) =>
  `calc(${TOP_BAR_INSET + TOP_BAR_HEIGHT + gap}px + env(safe-area-inset-top))`;

// The floating surface over the map: the radial-menu caption, the selection readout,
// the quest panel and the toast are all this one thing. `drawOverlayBlock` in
// GameCanvas is its canvas twin and draws the same values. Secondary text on a
// surface is TEXT_COLOR; there is no third level.
export const SURFACE_BG = "rgba(8, 8, 15, 0.82)";
export const SURFACE_BORDER = "rgba(255, 255, 255, 0.15)";
export const SURFACE_RADIUS = 6;
export const SURFACE_TEXT = "#e8e8f2";

// Strategic-map relations (self / ally / enemy). The colours live in palette.ts with every
// other colour the Colour vision setting changes.
export type StrategicRelation = "self" | "ally" | "enemy";

export function strategicColor(relation: StrategicRelation, mode: ColourVision): string {
  return PALETTES[mode][relation];
}

/**
 * A player's colour. The hue is always the one the player picked. Default keeps saturation
 * and lightness fixed, so only the hue tells players apart; the colour vision modes make
 * lightness depend on the hue instead, from default's 60% at the hue that type confuses
 * with the opposite side of the wheel (red for protan/deutan, blue for tritan) up to 80%
 * opposite it, so a pair of hues that look alike in colour still differ in brightness.
 * Only ever lighter than default: a darker blue loses the level text drawn over it.
 */
export function hueToColor(hue: number, mode: ColourVision): string {
  const spread = (darkestHue: number) =>
    Math.round((70 - 10 * Math.cos(((hue - darkestHue) * Math.PI) / 180)) * 10) / 10;
  switch (mode) {
    case "default":
      return `hsl(${hue}, 80%, 60%)`;
    case "protanDeutan":
      return `hsl(${hue}, 80%, ${spread(0)}%)`;
    case "tritan":
      return `hsl(${hue}, 80%, ${spread(240)}%)`;
    case "highContrast":
      return `hsl(${hue}, 100%, ${spread(0)}%)`;
  }
}

/**
 * The same colour at a given alpha, for the few places that need a translucent stop
 * inside a gradient rather than a globalAlpha over a solid fill.
 *
 * Player colours are hsl() strings from hueToColor and the fixed ones are #rrggbb, so
 * both forms are handled; anything else is returned unchanged, which degrades to a
 * fully opaque stop rather than an invalid colour the canvas would ignore.
 */
/** The two colour formats the game produces: `hueToColor`'s `hsl()` and the palettes' hex. */
const HSL_RE = /^hsl\(\s*([\d.]+)[,\s]+([\d.]+)%[,\s]+([\d.]+)%\s*\)$/;
const HEX_RE = /^#([0-9a-f]{6})$/i;

export function withAlpha(color: string, alpha: number): string {
  const hsl = HSL_RE.exec(color);
  if (hsl) return `hsla(${hsl[1]}, ${hsl[2]}%, ${hsl[3]}%, ${alpha})`;
  const hex = HEX_RE.exec(color);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }
  return color;
}

/**
 * sRGB channels in [0, 1] of a colour in either of the game's two formats. Throws on any
 * other format: every colour the renderer can pass is covered by a test, so an unknown one
 * is a new colour source that needs adding there, not something to guess at.
 */
export function colorToRgb(color: string): [number, number, number] {
  const hsl = HSL_RE.exec(color);
  if (hsl) {
    const h = Number(hsl[1]) % 360;
    const s = Number(hsl[2]) / 100;
    const l = Number(hsl[3]) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const channel = (n: number) => {
      const k = (n + h / 30) % 12;
      return l - (c / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    };
    return [channel(0), channel(8), channel(4)];
  }
  const hex = HEX_RE.exec(color);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  throw new Error(`colorToRgb: unsupported colour format ${color}`);
}

/** WCAG 2 relative luminance. */
export function relativeLuminance(color: string): number {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = colorToRgb(color);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2 contrast ratio, 1 (none) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Black or white, whichever reads better on `background`. At least 4.5:1 on any colour. */
export function inkOn(background: string): "#000000" | "#ffffff" {
  return contrastRatio(background, "#000000") >= contrastRatio(background, "#ffffff") ? "#000000" : "#ffffff";
}

// Meteorites: temporary bodies that pay whoever holds them when they expire.
// METEORITE_LIFETIME_MS only scales the countdown ring — the server's `expires_at` is the
// real deadline — and the cadence exists so the wiki can quote it through `balance()`.
export const METEORITE_LIFETIME_MS = METEORITE_LIFETIME_MINUTES * 60 * 1000;
export const METEORITE_SPAWN_INTERVAL_MS = METEORITE_SPAWN_INTERVAL_MINUTES * 60 * 1000;

/**
 * Where the game lives. "/" is the server-rendered landing page, so the SPA is served
 * from here, and a load at this path means the visitor already pressed Play (see
 * App.tsx). Shared with the server-rendered pages through src/ssr/site.ts.
 */
export const PLAY_PATH = "/play";

/** localStorage key holding a captured `?ref=` code until the guest account is created. */
export const REFERRAL_CODE_KEY = "swarm_referral_code";

/**
 * localStorage key holding `"1"` once the player has turned the load-time tip off.
 *
 * Absent means tips are on, so a first-time visitor gets one without anything having been
 * written. Exported rather than module-local to `tips.ts` because the Playwright helper
 * seeds it to keep the modal out of every other spec's way.
 */
export const TIPS_HIDDEN_KEY = "swarm_tips_hidden";

/**
 * localStorage key holding the Colour vision mode (see colourVision.ts). Absent means
 * Default. Exported so a Playwright spec can read it back.
 */
export const COLOUR_VISION_KEY = "swarm_colour_vision";

/** localStorage key for the chat translation switch (see chatTranslate.ts). "1" means on. */
export const CHAT_TRANSLATE_KEY = "swarm_chat_translate";

/**
 * localStorage key holding the `at` timestamp of the newest patch note this browser has
 * been shown.
 *
 * Absent means never shown on this browser: PatchNotesPanel then falls back to the moment
 * the player last did anything (`last_active`), so a note written after they logged off
 * shows and a brand-new account (last_active = now) starts clean. Exported so a Playwright
 * spec can seed it.
 */
export const PATCH_NOTES_SEEN_KEY = "swarm_patch_notes_seen";

/**
 * localStorage key holding `"1"` once the player has turned off the load-time install
 * popup for good.
 *
 * Absent means shown, same convention as TIPS_HIDDEN_KEY. Exported so a Playwright spec
 * can seed it to keep the popup out of every other spec's way.
 */
export const INSTALL_PROMPT_HIDDEN_KEY = "swarm_install_prompt_hidden";

/**
 * Mirror of the server `sanitize_referral_code`: same alphabet, same length, same
 * case-insensitivity.
 *
 * Used to drop junk before it reaches localStorage. The server re-validates, so being
 * wrong here only costs a wasted round trip, never a bad attribution.
 */
export function isValidReferralCode(code: string): boolean {
  const c = code.trim().toUpperCase();
  // Length and alphabet both read off the constants rather than being baked into a
  // pattern, so retuning either cannot leave this silently rejecting every new code.
  return (
    c.length === REFERRAL_CODE_LEN && new RegExp(`^[${REFERRAL_CODE_ALPHABET}]+$`).test(c)
  );
}

/** The link a player shares. Mirrors the `?ref=` param read in App.tsx. */
export function referralLink(origin: string, code: string): string {
  return `${origin}/?ref=${code}`;
}

/**
 * Probes one super-probe costs at `level` of the Conversion tech: 0.5% off per level, so
 * 50 at level 100. Never below one probe. Mirror of server `superprobe_cost_at_conversion`.
 *
 * Only applies when the swarm launches from inside a friendly sun's radius, like every
 * other tech bonus — callers decide that; this only prices the level.
 */
export function superProbeCostAtConversion(level: number): number {
  const l = Math.min(Math.max(level, 0), MAX_UPGRADE_LEVEL);
  return Math.max(1, Math.round(SUPERPROBE_COST * (1 - TECH_CONVERSION_PER_LEVEL * l)));
}

// A sun→sun relay converts nothing, so one super-probe is a whole unit and the lowest
// threshold such a relay may be set to (SUN_ATTACK_AUTO_THRESHOLD); the border correction on
// top of that lives in `relayThresholdRange`. The planet→planet pair (ATTACK_THRESHOLD_*) and
// the tier-up pair (TIERED_THRESHOLD_*) are equal today and stay separate constants: the
// server checks a different one for each, so collapsing them would hide the day one of them
// is retuned.

/**
 * The smallest payload a source must field for at least ONE unit to survive the border
 * AND convert, given a tier-up conversion costing `unitCost` per unit.
 *
 * Within a galaxy (`lossPct` 0) that is just `unitCost`. Across a border the toll is taken
 * at launch and the conversion floors on arrival, so the two compound: `unitCost` probes
 * crossing a 90% border arrive as a tenth of `unitCost`, which converts to zero and is
 * lost outright. Rounds up, so the floor is never one probe short.
 *
 * `null` at UNREACHABLE_LOSS_PCT: nothing arrives at any payload, so there is no floor.
 *
 * Mirror of server `min_payload_for`.
 */
export function minPayloadFor(unitCost: number, lossPct: number): number | null {
  if (lossPct <= 0) return unitCost;
  if (lossPct >= UNREACHABLE_LOSS_PCT) return null;
  return Math.ceil((unitCost * 100) / (100 - lossPct));
}

/**
 * The lowest legal threshold for a tier-up attack automation. An automation drains its
 * source in full on every firing, so a threshold below the payload floor burns the whole
 * output on a timer and delivers nothing. Mirror of server `tiered_threshold_floor`.
 */
export function tieredThresholdFloor(unitCost: number, lossPct: number): number | null {
  const floor = minPayloadFor(unitCost, lossPct);
  return floor === null ? null : Math.max(TIERED_THRESHOLD_MIN, floor);
}

/**
 * A planet level's price after the Terraforming tech, mirror of server
 * `upgrade_cost_at_terraforming`.
 *
 * Floored at one probe so a discount can never make a level free — except at a base of 0,
 * which is what a planet at MAX_LEVEL reads and means "no level to buy" rather than a free
 * one.
 */
export function upgradeCostAtTerraforming(base: number, level: number): number {
  if (base === 0) return 0;
  const l = Math.min(Math.max(level, 0), MAX_UPGRADE_LEVEL);
  return Math.max(1, Math.round(base * (1 - TECH_TERRAFORMING_PER_LEVEL * l)));
}

/**
 * The border toll left after the Navigation tech, mirror of server `toll_at_navigation`.
 *
 * `UNREACHABLE_LOSS_PCT` comes back untouched. That value does not mean "expensive", it
 * means closed — a galaxy inside its spawn grace period reads it, and everything else tests
 * `< UNREACHABLE_LOSS_PCT` to decide a galaxy is reachable at all. A preview that discounted
 * it would draw a send the server is going to refuse.
 */
export function tollAtNavigation(toll: number, level: number): number {
  if (toll >= UNREACHABLE_LOSS_PCT) return toll;
  const l = Math.min(Math.max(level, 0), MAX_UPGRADE_LEVEL);
  return Math.round(toll * (1 - TECH_NAVIGATION_PER_LEVEL * l));
}

/** Friendly suns needed to collapse a galaxy holding `totalSuns` suns, rounded up.
 *  Mirror of server `collapse_required_friendly_suns`. */
export function requiredFriendlySuns(totalSuns: number): number {
  return Math.ceil((totalSuns * COLLAPSE_SUN_CONTROL_PCT) / 100);
}

/**
 * Whether holding `friendly` of a galaxy's `total` suns clears the collapse requirement.
 * The one gate every client-side collapse indicator goes through.
 *
 * `total === 0` is refused rather than trivially satisfied, which is the part that has no
 * server counterpart. `galaxy_sun_control` always sees every sun row; a client counts
 * only what it has subscribed, so a galaxy whose suns have not streamed in yet reports 0 and
 * `requiredFriendlySuns(0)` is 0 — the gate would open on an empty cache and the server would
 * reject the click. See "a partial sun cache can open the collapse gate early" in
 * gameLogic.test.ts, and `updateGalaxySunSubscription` in db.ts for the subscription that
 * fills the count in.
 *
 * The cost is that a galaxy which genuinely holds no suns reads as un-collapsible here while
 * the server would allow it. Generation always places suns, so that galaxy does not exist.
 */
export function sunControlMet(friendly: number, total: number): boolean {
  return total > 0 && friendly >= requiredFriendlySuns(total);
}

/** Energy an owned sun grants its owner per production tick: 1 plus one per galaxy the
 *  owner has collapsed. This is the whole prestige reward — collapsing grants no energy
 *  directly. Mirror of server `sun_energy_per_tick`. */
export function sunEnergyPerTick(collapseCount: number): number {
  return 1 + collapseCount;
}

/** Energy to buy the tech step FROM `level` to `level + 1`: 100·(L+1)² — 100, 400, 900,
 *  1600, … Mirror of server `tech_step_cost_quadratic`.
 *
 *  NOT `upgradeCost` above, which is the PLANET probe curve 100·L². The two produce the
 *  same sequence but are indexed one level apart and are denominated differently
 *  (energy vs probes), so importing the wrong one silently yields plausible numbers.
 *
 *  The server keeps the old linear curve live until the re-pricing migration runs, and
 *  the client cannot see that (private) marker. Mirroring only the quadratic curve is
 *  deliberate: during the brief gap the panel over-states the price, which disables a
 *  button the server would have allowed — the safe direction to be wrong in. */
export function techStepCost(level: number): number {
  const n = Math.min(level, MAX_UPGRADE_LEVEL) + 1;
  return UPGRADE_COST_PER_LEVEL * n * n;
}

/** Total energy spent reaching `level` from 0: 100·L(L+1)(2L+1)/6 — what a re-spec
 *  refunds. Mirror of server `tech_cumulative_quadratic`, using the same operation order
 *  (divide by 6 last) so the two agree exactly. Max 33,835,000, far inside
 *  Number.MAX_SAFE_INTEGER. */
export function techCumulativeCost(level: number): number {
  const l = Math.min(level, MAX_UPGRADE_LEVEL);
  return UPGRADE_COST_PER_LEVEL * ((l * (l + 1) * (2 * l + 1)) / 6);
}

/** Drawn radius of every planet, in world px.
 *
 *  Planets used to grow with their level, 12 px at level 1 up to 40 px at level 10. At the
 *  bottom of that range the body could not hold what was drawn inside it: the probe font
 *  is `max(12, r · 0.55)`, so a four-digit garrison came out wider than the 24 px body it
 *  sat in. The level moved to the ten-slot gauge inside the rim (see planetGauge.ts), which
 *  leaves one size to serve every planet. 38 against a sun's 48 keeps the two apart on
 *  radius, and the widest thing drawn at this radius, the comet countdown ring at `r + 8`, clears
 *  half a grid cell so neighbouring bodies never touch.
 *
 *  Copied by hand into the three ported renderers (client/public/scene.js,
 *  client/scripts/og-scene.mjs, itch/index.html) and baked into public/og-image.jpg, so
 *  moving it means moving those and regenerating the art. */
export const PLANET_RADIUS = 38;

/** Drawn radius of a sun's body, in world px. Pinned, not derived.
 *
 *  It used to be `min(GRID_UNIT · 0.95, radiusForLevel(MAX_LEVEL) + 8)`, meaning "the
 *  biggest planet plus 8". With one planet size that derivation would quietly move the sun
 *  to 46 and shrink every halo, arc, hit radius and ring measured off it. The pair was
 *  tuned together at 48 against a planet's 38, so both are literals now. 48 also stays
 *  inside a grid cell, which is what the old `min()` guarded. */
export const SUN_BODY_RADIUS_PX = 48;

// ---- Emotes ------------------------------------------------------------------------------
// How an emote is drawn above its body. Screen pixels and milliseconds, not gameplay: the
// lifetime itself is EMOTE_LIFETIME_MINUTES in shared/balance.json.

/** Diameter of the owner-coloured disc the glyph sits on, in screen px at every zoom. */
export const EMOTE_DISC_PX = 30;
/** Gap between the top of the body and the bottom of the disc, in screen px. */
export const EMOTE_GAP_PX = 6;
/** The glyph's size as a share of the disc. */
export const EMOTE_GLYPH_SHARE = 0.62;
/** Fade-in after an emote is set. */
export const EMOTE_POP_MS = 200;
/** Fade-out over the end of an emote's life, so it does not blink out. */
export const EMOTE_FADE_MS = 30_000;

// Probes produced per minute (base speed) for a planet of this level: level L
// makes L probes/min. There is no capacity — counts grow without bound. Mirror of
// server `production_per_tick`.
export function productionPerTick(level: number): number {
  if (level <= 0) return 0;
  return level;
}

// ── Bases ──────────────────────────────────────────────────────────────────────
// A base's garrison, upkeep and prices are all in SUPER-PROBES, not probes. Every number
// below is in that unit; a base showing "450" is worth a hundred times a planet showing it.

// Super-probes a base burns per production interval: its level. Mirror of server
// `base_upkeep_per_tick`.
export function baseUpkeepPerTick(level: number): number {
  return Math.max(1, productionPerTick(level));
}

// Energy a base pays per interval at `level`: level * (DIVISOR + level) / DIVISOR, floored,
// so it grows faster than `baseUpkeepPerTick` (20 for 10 at level 10). Mirror of server
// `base_energy_per_tick`, pinned by baseEconomy.parity.test.ts.
export function baseEnergyPerTick(level: number): number {
  return Math.floor(
    (level * BASE_ENERGY_PER_LEVEL * (BASE_ENERGY_LEVEL_DIVISOR + level)) / BASE_ENERGY_LEVEL_DIVISOR,
  );
}

// Super-probes to take a base FROM `level` to the next: 100·L², in super-probes. Mirror of
// server `base_upgrade_cost`. No Terraforming discount: no tech applies TO a base, only
// FROM one (see `baseRadius`).
export function baseUpgradeCost(level: number): number {
  return BASE_UPGRADE_COST_PER_LEVEL * level * level;
}

/**
 * How far a base's influence reaches, in grid units: its level times
 * BASE_RADIUS_PER_LEVEL, so 1 at level 1 and MAX_LEVEL at the top — a quarter further than
 * a sun's SUN_RADIUS of 8. Mirror of server `base_radius`.
 *
 * Inside it a base does exactly what a sun does: it opens the tech gate for bodies owned by
 * the base's owner or a clan ally, and nothing else. The bonus never stacks — a body
 * covered by a sun and two bases gets what one circle gives it — which is why the predicate
 * that reads this returns a boolean and not a count (see `nearFriendlySun` in
 * derivedData.ts).
 *
 * An unowned or dormant (empty) base projects nothing, the same way an unowned sun does;
 * `baseProjects` is that rule.
 */
export function baseRadius(level: number): number {
  return Math.min(level, MAX_LEVEL) * BASE_RADIUS_PER_LEVEL;
}

/**
 * Whether a base opens its owner's tech gate at all: owned and holding super-probes. Mirror
 * of server `base_projection`. An owned base at zero is dormant: it keeps its level but
 * grants nothing until supplied, or a drained level-10 base would be a free radius of 10.
 */
export function baseProjects(base: { ownerId?: unknown; superprobes: number; superprobesHi: number }): boolean {
  return base.ownerId != null && superprobesOf(base) > 0;
}

/** An owned base holding no super-probes. Mirror of server `base_is_dormant`. */
export function baseIsDormant(base: { ownerId?: unknown; superprobes: number; superprobesHi: number }): boolean {
  return base.ownerId != null && superprobesOf(base) === 0;
}

/**
 * A base's garrison and the whole ticks it ran, `elapsedMs` after its last update. Mirror
 * of the server's `base_drain`.
 *
 * A base that empties partway through ran only the ticks it could afford, which is what it
 * is owed energy for. A garrison too small to buy even one tick is burned to zero once a
 * tick has elapsed, exactly as the server does. Used for the live count between settles,
 * so the number on the body counts down although the server only rewrites the row when
 * something happens to the base.
 */
export function baseDrain(
  superprobes: number,
  upkeep: number,
  elapsedMs: number,
): { remaining: number; ticksRun: number } {
  const perTick = Math.max(1, upkeep);
  const elapsedTicks = Math.floor(elapsedMs / PRODUCTION_INTERVAL_MS);
  const affordable = Math.floor(superprobes / perTick);
  if (elapsedTicks > 0 && affordable === 0) return { remaining: 0, ticksRun: 0 };
  const ticksRun = Math.max(0, Math.min(elapsedTicks, affordable));
  return { remaining: superprobes - ticksRun * perTick, ticksRun };
}

// Probes required to upgrade a planet FROM `level` to the next: 100·L². Mirror of
// server `upgrade_cost`.
export function upgradeCost(level: number): number {
  return PLANET_UPGRADE_COST_PER_LEVEL * level * level;
}

/**
 * Effective production interval for a planet whose owner holds `constructionLevel`
 * levels of the Construction tech, applied only inside a friendly sun's radius:
 * `PRODUCTION_INTERVAL_MS / (1 + TECH_CONSTRUCTION_PER_LEVEL·level)`, i.e. +0.5% per level.
 *
 * Mirror of the interval half of server `effective_interval_and_rate`. Lives here as one
 * function rather than inline at each call site: the coefficient was previously written
 * out four times across the client and three of them said 0.01, so a level-100 planet's
 * probe count read 33% high in the planet menu, the production clock and the Command
 * Center — enough for the client to offer an upgrade the server then refused.
 *
 * Callers decide whether the planet is near a friendly sun; this only prices the tech.
 */
export function constructionInterval(constructionLevel: number): number {
  if (constructionLevel <= 0) return PRODUCTION_INTERVAL_MS;
  return Math.floor(
    PRODUCTION_INTERVAL_MS / (1 + TECH_CONSTRUCTION_PER_LEVEL * constructionLevel),
  );
}

