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
  CLAN_NAP_NOTICE_HOURS,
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
  LOG_TYPE_CLAN_NAP,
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
  LOG_TYPE_TECH_REFUND,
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
  QUEST_CONQUER_RIM,
  QUEST_CONQUER_RIM_PLANET_COUNT,
  QUEST_CONQUER_SUN,
  QUEST_EXPAND,
  QUEST_EXPAND_PLANET_COUNT,
  QUEST_GATHER,
  QUEST_MULTI_SEND,
  QUEST_MULTI_SEND_SOURCES,
  QUEST_RESEARCH,
  QUEST_REWARD_CREDITS,
  QUEST_REWARD_CREDITS_DEFAULT,
  QUEST_REWARD_PROBES,
  QUEST_REWARD_PROBES_DEFAULT,
  QUEST_TAKE_RIM,
  QUEST_TAKE_RIM_PLANET_COUNT,
  QUEST_UPGRADE_PLANET,
  REFERRAL_CAMPAIGN_MULTIPLIER,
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
  TECH_NEED_LEVELS,
  TECH_NAVIGATION_PER_LEVEL,
  TECH_REFINING_PER_LEVEL,
  TECH_BOMBARD_PER_LEVEL,
  TECH_RAMPARTS_PER_LEVEL,
  TECH_EXPRESS_PER_LEVEL,
  FIELD_EFFECT_PER_LEVEL,
  TECH_COST_MULT_BY_DEPTH,
  FIELD_HELPER_COST_MULT,
  FIELD_HINDERER_COST_MULT,
  TECH_MULT_CAP_LO,
  TECH_MULT_CAP_HI,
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
  TECH_COST_MULT_BY_DEPTH,
  FIELD_HELPER_COST_MULT,
  FIELD_HINDERER_COST_MULT,
  TECH_CONSTRUCTION_PER_LEVEL,
  TECH_CONVERSION_PER_LEVEL,
  TECH_MULT_CAP_HI,
  TECH_MULT_CAP_LO,
  TECH_NAVIGATION_PER_LEVEL,
  TECH_REFINING_PER_LEVEL,
  TECH_TERRAFORMING_PER_LEVEL,
  TIERED_THRESHOLD_MIN,
  UNREACHABLE_LOSS_PCT,
  UPGRADE_COST_PER_LEVEL,
} from "./balance.generated";
import type { ColourVision } from "./colourVision";
import { PALETTES } from "./palette";
import { superprobesOf } from "./units";
import { fieldEffectOfTech, isHinderer, techDepth, techKind } from "./techTree";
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
// Colours, fonts and stacking layers live in theme.ts.

// Offsets that clear the HUD. Its size depends on the layout (hudLayout.ts), which
// publishes it as CSS variables; the fallbacks are the wide layout's, for a frame drawn
// before the HUD has mounted. Safe-area insets are added here, so a notched phone never
// slides anything under the HUD either.
/** A `top` that clears the HUD's top edge by `gap` px. */
export const belowTopBar = (gap: number) =>
  `calc(var(--hud-top, 64px) + ${gap}px + env(safe-area-inset-top))`;
/** A `bottom` that clears the bottom navigation (portrait phones) by `gap` px. */
export const aboveHudBottom = (gap: number) =>
  `calc(var(--hud-bottom, 0px) + ${gap}px + env(safe-area-inset-bottom))`;
/** A `bottom` that clears the bottom navigation and, while there is a selection, the
 *  selection tray docked above it (SelectionTray.tsx). */
export const aboveSelectionTray = (gap: number) =>
  `calc(var(--hud-bottom, 0px) + var(--select-tray, 0px) + ${gap}px + env(safe-area-inset-bottom))`;
/** A `right` that clears the navigation rail (phones on their side) by `gap` px. */
export const leftOfHudRail = (gap: number) =>
  `calc(var(--hud-right, 0px) + ${gap}px + env(safe-area-inset-right))`;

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

/** localStorage key for relation colours on the map (see mapColours.ts): "relations" or
 *  "players". Absent means player colours, unless the old Strategic map mode was saved. */
export const MAP_COLOURS_KEY = "swarm_map_colours";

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
 * Probes one super-probe costs at `level` of the Conversion tech: TECH_CONVERSION_PER_LEVEL
 * off per level. Never below one probe. Mirror of server `superprobe_cost_at_conversion`.
 * A probe tech, so it applies wherever the swarm launches from.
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

/** Energy to buy the quadratic tech step FROM `level` to `level + 1`: 100·(L+1)² — 100,
 *  400, 900, 1600, … Mirror of server `tech_step_cost_quadratic`.
 *
 *  NOT `upgradeCost` above, which is the PLANET probe curve 100·L². The two produce the
 *  same sequence but are indexed one level apart and are denominated differently
 *  (energy vs probes), so importing the wrong one silently yields plausible numbers. */
function techStepCostQuadratic(level: number): number {
  const n = Math.min(level, MAX_UPGRADE_LEVEL) + 1;
  return UPGRADE_COST_PER_LEVEL * n * n;
}

/** How many times the quadratic step a step of `type` costs, by where it sits in the tree:
 *  TECH_COST_MULT_BY_DEPTH by depth for a probe or base tech, FIELD_HELPER_COST_MULT or
 *  FIELD_HINDERER_COST_MULT for a field effect, 1 for an id that is not a tech. Mirror of
 *  `tech_cost_quarters` / 4, pinned by the `costMult` column of shared/fixtures/tech-tree.json. */
export function techCostMult(type: number): number {
  const kind = techKind(type);
  if (kind === null) return 1;
  if (kind === "field") {
    const fx = fieldEffectOfTech(type);
    if (fx === null) throw new Error(`tech ${type} is a field effect without one`);
    return isHinderer(fx) ? FIELD_HINDERER_COST_MULT : FIELD_HELPER_COST_MULT;
  }
  const mult = TECH_COST_MULT_BY_DEPTH[techDepth(type)];
  if (mult === undefined) throw new Error(`no TECH_COST_MULT_BY_DEPTH entry for tech ${type}`);
  return mult;
}

/** `quadratic` (a multiple of 100) times `type`'s multiplier, a multiple of 0.25, computed in
 *  quarters as the server's `quarter_price` does so both sides agree exactly. */
function quarterPrice(quadratic: number, type: number): number {
  const quarters = techCostMult(type) * 4;
  if (!Number.isInteger(quarters)) throw new Error(`tech ${type}'s cost multiplier is not a multiple of 0.25`);
  return (quadratic * quarters) / 4;
}

/** Energy to buy the step of tech `type` FROM `level` to `level + 1`. Mirror of server
 *  `tech_step_cost_of`, pinned by shared/fixtures/tech-tree.json.
 *
 *  The server keeps the previous curve live until the depth re-pricing migration runs, and
 *  the client cannot see that (private) marker. Mirroring only the depth curve is
 *  deliberate: during the seconds between a publish and the migration the panel overstates
 *  the price of a deep tech and understates that of a shallow one. The first disables a
 *  button the server would allow; the second shows a button the server then refuses with
 *  "Not enough energy". Neither moves energy the wrong way. */
export function techStepCost(type: number, level: number): number {
  return quarterPrice(techStepCostQuadratic(level), type);
}

/** Total energy spent reaching `level` of tech `type` from 0: 100·L(L+1)(2L+1)/6 times the
 *  tech's multiplier — what a re-spec refunds. Mirror of server `tech_cumulative_of`, using
 *  the same operation order (divide by 6 first, then multiply) so the two agree exactly.
 *  Max 1,353,400,000 (a hinderer at 100), far inside Number.MAX_SAFE_INTEGER. */
export function techCumulativeCost(type: number, level: number): number {
  const l = Math.min(level, MAX_UPGRADE_LEVEL);
  return quarterPrice(UPGRADE_COST_PER_LEVEL * ((l * (l + 1) * (2 * l + 1)) / 6), type);
}

/** What a full re-spec refunds for `levels` (level by tech id). */
export function techRefund(levels: (type: number) => number, techCount: number): number {
  let sum = 0;
  for (let type = 0; type < techCount; type++) sum += techCumulativeCost(type, levels(type));
  return sum;
}

/** `1 + perLevel · level`, the multiplier every tech grants at `level`, the level clamped to
 *  MAX_UPGRADE_LEVEL first. Mirror of `tech_bonus`. */
export function techBonus(perLevel: number, level: number): number {
  return 1 + perLevel * Math.min(Math.max(level, 0), MAX_UPGRADE_LEVEL);
}

/** The combined cap: the product of tech and field-effect multipliers for one quantity
 *  (production rate, attack, defense, swarm speed) clamped into
 *  [TECH_MULT_CAP_LO, TECH_MULT_CAP_HI]. Base lines apply outside it. Mirror of
 *  `cap_tech_mult`. */
export function capTechMult(product: number): number {
  return Math.min(TECH_MULT_CAP_HI, Math.max(TECH_MULT_CAP_LO, product));
}

/** Energy a base pays after its owner's Refining, floored. Not under the combined cap.
 *  Mirror of `refined_energy`. */
export function refinedEnergy(energy: number, refiningLevel: number): number {
  const bp = Math.round(techBonus(TECH_REFINING_PER_LEVEL, refiningLevel) * 10_000);
  return Math.floor((energy * bp) / 10_000);
}

/** Drawn radius of every planet, in world px.
 *
 *  Planets used to grow with their level, 12 px at level 1 up to 40 px at level 10. At the
 *  bottom of that range the body could not hold what was drawn inside it: the probe font
 *  is `max(12, r · 0.55)`, so a four-digit garrison came out wider than the 24 px body it
 *  sat in. The level moved to the ten-segment ring just outside the rim (see
 *  planetGauge.ts), which leaves one size to serve every planet. 38 against a sun's 48 keeps
 *  the two apart on radius, and everything drawn round a planet, threat and selection rings
 *  included (render/style.ts), clears half a grid cell so neighbouring bodies never touch.
 *
 *  The landing scenes, the preview card, the icons and the itch.io page all draw through
 *  src/render, so they follow it; the generated images have to be regenerated. */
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
 * Production interval for a planet whose owner holds `constructionLevel` levels of the
 * Construction tech, under a production field multiplier `field` (Habitat over Siphon, 1
 * with none in range): `PRODUCTION_INTERVAL_MS / cap(bonus · field)`. Construction is a probe
 * tech and applies to every planet its owner holds, wherever it stands.
 *
 * Mirror of server `production_interval_ms`. Lives here as one function rather than inline
 * at each call site: the coefficient was previously written out four times across the
 * client and three of them disagreed.
 */
export function constructionInterval(constructionLevel: number, field = 1): number {
  const mult = capTechMult(techBonus(TECH_CONSTRUCTION_PER_LEVEL, constructionLevel) * field);
  return Math.floor(PRODUCTION_INTERVAL_MS / mult);
}
