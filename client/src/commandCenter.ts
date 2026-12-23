// Command Center registry: the single source of truth for which filters and actions
// exist, which subject each applies to, and which combinations are legal. The panel
// builds its dropdowns from these tables, so a new filter is one entry here rather
// than a change in three files.
//
// Must mirror the server's `filter_matches`, `request_valid` and `action_outcome` in
// server/spacetimedb/src/lib.rs, including the `F_*` / `A_*` wire ids below. The
// client evaluation is a preview only: the server re-runs every rule authoritatively,
// and the world moves between preview and Apply regardless.
import { MAX_LEVEL } from "./constants";
// Wire ids, the CPU pool and the query limits, all authored in shared/balance.json. The
// server reads the same values out of the same file, so a renumbered op is impossible
// rather than merely tested for.
import {
  ACTION_CPU_COST,
  CPU_HOSTILE_TARGET_COST,
  A_CLEAR_ATTACK_AUTO,
  A_CLEAR_RELAY,
  A_CLEAR_UPGRADE_AUTO,
  A_RELAY_BLACK_HOLE,
  A_RELAY_NEAREST_SUN,
  A_RELAY_PICKED_SUN,
  A_RELAY_PICKED_TARGET,
  A_SEND_BLACK_HOLE,
  A_SEND_NEAREST_NEUTRAL_PLANET,
  A_SEND_NEAREST_NEUTRAL_SUN,
  A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN,
  A_SEND_NEAREST_PLAYER_PLANET,
  A_SEND_NEAREST_SUN,
  A_SELECT_ON_MAP,
  A_NOTIFY,
  A_SEND_TRIGGER_TARGET,
  A_SEND_PICKED_SUN,
  A_SEND_PICKED_TARGET,
  A_SET_UPGRADE_AUTO,
  A_UPGRADE_BASE_MAX,
  A_UPGRADE_BASE_ONCE,
  A_UPGRADE_MAX,
  A_UPGRADE_ONCE,
  COMMAND_PERCENT_MAX,
  COMMAND_PERCENT_MIN,
  BOOST_CPU_REGEN,
  BOOSTS,
  CPU_MAX,
  CPU_REGEN_PER_MIN,
  F_AUTO_TARGETS_SAME_TIER,
  F_AUTO_TARGETS_UPPER_TIER,
  F_AUTO_THRESHOLD_GT,
  F_AUTO_THRESHOLD_LT,
  F_CAN_UPGRADE,
  F_COLLAPSE_READY,
  F_HAS_ATTACK_AUTO,
  F_HAS_UPGRADE_AUTO,
  F_IN_GALAXY,
  F_LEVEL_EQ,
  F_LEVEL_GT,
  F_LEVEL_LT,
  F_MAX_LEVEL,
  F_NEAR_FRIENDLY_SUN,
  F_NO_ATTACK_AUTO,
  F_NO_AUTOMATION,
  F_NO_UPGRADE_AUTO,
  F_NOT_MAX_LEVEL,
  F_NOT_NEAR_FRIENDLY_SUN,
  F_OWNER_HOSTILE,
  F_OWNER_MINE,
  F_OWNER_NEUTRAL,
  F_PLANETS_IN_RADIUS_GT,
  F_PROBES_GT,
  F_PROBES_LT,
  F_SUN_CONTROL_GTE,
  F_UNDER_ATTACK,
  F_WITHIN_RADIUS,
  F_NEAR_TRIGGER,
  SUBJECT_BASE,
  SUBJECT_BLACK_HOLE,
  SUBJECT_PLANET,
  SUBJECT_SUN,
} from "./balance.generated";
import {
  relayTargetsUpperTier,
  sameTier,
  type LaunchKind,
} from "./launchSpec";
import type { CommandRequest } from "./generated/types";
import { hasKey, type TFunc } from "./i18n/t";
import type { Key } from "./i18n/types";

export type Subject = "planet" | "sun" | "blackhole" | "base";

export const SUBJECTS: { id: Subject; wire: number }[] = [
  { id: "planet", wire: SUBJECT_PLANET },
  { id: "sun", wire: SUBJECT_SUN },
  { id: "blackhole", wire: SUBJECT_BLACK_HOLE },
  { id: "base", wire: SUBJECT_BASE },
];

// The threshold bounds a tier-up relay operand is held to, saved-query limits, and the
// bodies `preview_command` examines before it reports a lower bound: all re-exported from
// the generated file, which the server reads too.
import {
  MAX_FILTERS,
  MAX_PRESET_NAME,
  MAX_PRESETS,
  PREVIEW_SCAN_LIMIT,
  SCHEDULE_MAX_MINUTES,
  SCHEDULE_MIN_MINUTES,
  SCHEDULE_STATUS_BUSY,
  SCHEDULE_STATUS_INVALID,
  SCHEDULE_STATUS_NEVER,
  SCHEDULE_STATUS_NO_CPU,
  SCHEDULE_STATUS_PARTIAL,
  SCHEDULE_STATUS_RAN,
  SCHEDULE_STATUS_RENT_LAPSED,
  SUN_ATTACK_AUTO_THRESHOLD,
  TIERED_THRESHOLD_MAX as THRESHOLD_MAX,
  TIERED_THRESHOLD_MIN as THRESHOLD_MIN,
  WATCH_CPU_COST,
  WATCH_DEDUP_MINUTES,
  WATCH_THRESHOLD_MAX,
  SCHEDULE_STATUS_NO_TARGET,
  TRIGGER_COOLDOWN_MINUTES,
  TRIGGER_PLANET_ATTACKED,
  TRIGGER_PLANET_INCOMING,
  TRIGGER_PLANET_LOST,
  TRIGGER_SUN_ATTACKED,
  TRIGGER_SUN_INCOMING,
} from "./balance.generated";
export { MAX_FILTERS, MAX_PRESET_NAME, MAX_PRESETS, PREVIEW_SCAN_LIMIT, THRESHOLD_MAX, THRESHOLD_MIN };

// ── Schedules ─────────────────────────────────────────────────────────────────
//
// A saved preset can run on its own every so many minutes. The bounds and the codes the
// server stamps on the preset row after each fire come from the generated file, so the
// panel and the reducer agree on both without a second copy.
export {
  SCHEDULE_MAX_MINUTES,
  SCHEDULE_MIN_MINUTES,
  SCHEDULE_STATUS_BUSY,
  SCHEDULE_STATUS_INVALID,
  SCHEDULE_STATUS_NEVER,
  SCHEDULE_STATUS_NO_CPU,
  SCHEDULE_STATUS_PARTIAL,
  SCHEDULE_STATUS_RAN,
  SCHEDULE_STATUS_RENT_LAPSED,
};

// ── Watches ───────────────────────────────────────────────────────────────────
//
// A watch check costs a flat price, and after an alert the watch stays silent for the
// dedup window. Both mirror the server's `fire_watch`.
export { WATCH_CPU_COST, WATCH_THRESHOLD_MAX };
export const WATCH_DEDUP_MS = WATCH_DEDUP_MINUTES * 60_000;

/**
 * Until when a watch that last alerted at `lastAlertMs` stays silent, or null when it has
 * never alerted or the window has passed by `nowMs`.
 */
export function watchQuietUntil(lastAlertMs: number, nowMs: number): number | null {
  if (lastAlertMs === 0) return null;
  const until = lastAlertMs + WATCH_DEDUP_MS;
  return until > nowMs ? until : null;
}

// ── Triggers ──────────────────────────────────────────────────────────────────
//
// A preset can run when an event happens to your bodies instead of on a timer. Ids are the
// catalogue's (`cc.trigger.<id>`), kinds are the wire values the server stores.
export const TRIGGERS: { id: string; kind: number }[] = [
  { id: "planet_incoming", kind: TRIGGER_PLANET_INCOMING },
  { id: "planet_attacked", kind: TRIGGER_PLANET_ATTACKED },
  { id: "planet_lost", kind: TRIGGER_PLANET_LOST },
  { id: "sun_incoming", kind: TRIGGER_SUN_INCOMING },
  { id: "sun_attacked", kind: TRIGGER_SUN_ATTACKED },
];
export const TRIGGER_COOLDOWN_MS = TRIGGER_COOLDOWN_MINUTES * 60_000;
export { SCHEDULE_STATUS_NO_TARGET };

/** Whether the query uses a filter or action only a trigger can run. */
export function queryNeedsTrigger(q: { action: string; filters: { id: string }[] }): boolean {
  return !!getAction(q.action)?.triggerOnly || q.filters.some((f) => getFilter(f.id)?.triggerOnly);
}

/** Whether `minutes` is an interval the server would accept for a schedule. */
export function scheduleIntervalValid(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes >= SCHEDULE_MIN_MINUTES && minutes <= SCHEDULE_MAX_MINUTES;
}

// ── CPU ───────────────────────────────────────────────────────────────────────
//
// A command spends CPU per body it changes, priced per action, from a pool that refills
// on its own. Mirror of the server's CPU_* constants and `action_cpu_cost`, pinned by
// shared/fixtures/cpu-costs.json — the panel prices a command locally so it can grey out Apply
// and name the shortfall, and `run_command` charges the authoritative amount.

export { CPU_HOSTILE_TARGET_COST, CPU_MAX, CPU_REGEN_PER_MIN };
/** Milliseconds per regained point; the unit the pool advances in. */
export const CPU_REGEN_INTERVAL_MS = 60_000 / CPU_REGEN_PER_MIN;

// CPU one body costs, by action id. `select_on_map` is absent on purpose: it never reaches
// the server.
export { ACTION_CPU_COST };

/** CPU one body costs for this action. Zero for anything the server never runs. */
export function actionCpuCost(actionId: string): number {
  return ACTION_CPU_COST[actionId] ?? 0;
}

/**
 * CPU one changed body costs: the action's own price, or `CPU_HOSTILE_TARGET_COST` when the
 * body's target belongs to another player, whichever is higher. Mirrors the server's
 * `body_cpu_cost`; pinned by shared/fixtures/cpu-costs.json.
 */
export function bodyCpuCost(actionId: string, targetHostile: boolean): number {
  const own = actionCpuCost(actionId);
  return targetHostile ? Math.max(own, CPU_HOSTILE_TARGET_COST) : own;
}

/**
 * Bodies a partial run reaches before a pool of `cpu` runs out. The run walks the changes in
 * body-id order and stops at the first it cannot pay for. With the per-change prices to
 * hand (`costs`, the local tally) that is exact; the server's count carries only the total
 * and the first price, so it is estimated from the average there.
 */
export function partialFit(t: CpuTally, cpu: number): number {
  if (t.cpu <= cpu) return t.changed;
  if (t.firstCost > cpu) return 0;
  if (t.costs) {
    let spent = 0;
    let n = 0;
    for (const c of t.costs) {
      if (spent + c > cpu) break;
      spent += c;
      n++;
    }
    return n;
  }
  return Math.max(1, Math.min(t.changed, Math.floor((cpu * t.changed) / t.cpu)));
}

/** The CPU half of a tally: what the changes cost, from the local evaluator or the server. */
export interface CpuTally {
  changed: number;
  /** Total CPU of every change. */
  cpu: number;
  /** Price of the first change in body-id order; 0 when nothing changes. */
  firstCost: number;
  /** Each change's price in body-id order. Local tally only. */
  costs?: number[];
}

// ── Boosts ──
//
// The catalogue lives in shared/balance.json; `BOOSTS` is generated from it, the same rows
// the server's `boost_spec` reads.
export { BOOST_CPU_REGEN, BOOSTS };

export interface BoostSpec {
  priceCredits: number;
  periodMs: number;
  /** Percent of the unboosted rate; 200 is twice as fast. */
  multiplierPct: number;
}

/** The catalogue row for `kind`, or null for a kind that is not for sale. */
export function boostSpec(kind: number): BoostSpec | null {
  const row = BOOSTS.find((b) => b.kind === kind);
  if (!row) return null;
  return {
    priceCredits: row.priceCredits,
    periodMs: row.hours * 60 * 60 * 1000,
    multiplierPct: row.multiplierPct,
  };
}

function requireCpuBoost(): BoostSpec {
  const spec = boostSpec(BOOST_CPU_REGEN);
  if (!spec) throw new Error("the CPU regen boost is missing from the catalogue");
  return spec;
}

/** Milliseconds per regained point while the CPU regen boost is active. */
export const CPU_BOOST_INTERVAL_MS = (CPU_REGEN_INTERVAL_MS * 100) / requireCpuBoost().multiplierPct;

/** Whether a boost ending at `expiresMs` is still running at `nowMs`. Zero is none. */
export function boostActive(expiresMs: number, nowMs: number): boolean {
  return expiresMs > nowMs;
}

/** Points regained per minute right now. */
export function cpuRegenPerMin(boostExpiresMs: number, nowMs: number): number {
  return boostActive(boostExpiresMs, nowMs)
    ? (CPU_REGEN_PER_MIN * requireCpuBoost().multiplierPct) / 100
    : CPU_REGEN_PER_MIN;
}

function regenSegment(pool: number, tick: number, end: number, intervalMs: number): [number, number] {
  const gained = Math.min(CPU_MAX, Math.floor(Math.max(0, end - tick) / intervalMs));
  return [pool + gained, tick + gained * intervalMs];
}

/**
 * The pool and its tick at `nowMs`, from what the server stores. Mirror of
 * `apply_cpu_regen`, pinned by shared/fixtures/cpu-regen.json: the pool advances in whole
 * points, boosted up to the boost's expiry and at the base rate after it, with the part of
 * a boosted interval left at the boundary dropped. The cap is `CPU_MAX` either way.
 *
 * `cpuTickMs === 0` means never stamped, which elapses to all of time and clamps to
 * `CPU_MAX`. That is how a player who has never run a command reads as full.
 */
export function applyCpuRegen(
  cpu: number,
  cpuTickMs: number,
  nowMs: number,
  boostExpiresMs: number,
): [number, number] {
  if (cpu >= CPU_MAX) return [CPU_MAX, nowMs];
  let pool = cpu;
  let tick = cpuTickMs;
  if (boostExpiresMs > tick) {
    [pool, tick] = regenSegment(pool, tick, Math.min(nowMs, boostExpiresMs), CPU_BOOST_INTERVAL_MS);
    if (pool >= CPU_MAX) return [CPU_MAX, nowMs];
    if (nowMs <= boostExpiresMs) return [pool, tick];
    tick = Math.max(tick, boostExpiresMs);
  }
  [pool, tick] = regenSegment(pool, tick, nowMs, CPU_REGEN_INTERVAL_MS);
  if (pool >= CPU_MAX) return [CPU_MAX, nowMs];
  return [pool, tick];
}

/** Whole CPU points available at `nowMs`. */
export function computeCpu(cpu: number, cpuTickMs: number, nowMs: number, boostExpiresMs: number): number {
  return applyCpuRegen(cpu, cpuTickMs, nowMs, boostExpiresMs)[0];
}

/**
 * Progress toward the next point, in [0, 1). Mirrors `computeProductionFraction`: the
 * stored value only moves a whole point at a time, so this is what lets the bar creep
 * rather than step once a second. Zero once the pool is full.
 */
export function computeCpuFraction(
  cpu: number,
  cpuTickMs: number,
  nowMs: number,
  boostExpiresMs: number,
): number {
  const [pool, tick] = applyCpuRegen(cpu, cpuTickMs, nowMs, boostExpiresMs);
  if (pool >= CPU_MAX) return 0;
  const interval = boostActive(boostExpiresMs, nowMs) ? CPU_BOOST_INTERVAL_MS : CPU_REGEN_INTERVAL_MS;
  return (Math.max(0, nowMs - tick) / interval) % 1;
}

/**
 * Milliseconds until the pool holds `target` points, or 0 when it already does. What the
 * panel turns into "ready in 8 min" beside an unaffordable command. Counts the boosted
 * rate up to the boost's expiry and the base rate after it. `Infinity` when the target is
 * past a full pool, which no amount of waiting reaches.
 */
export function cpuWaitMs(available: number, target: number, nowMs: number, boostExpiresMs: number): number {
  if (available >= target) return 0;
  if (target > CPU_MAX) return Infinity;
  const needed = target - available;
  const boostedLeft = boostActive(boostExpiresMs, nowMs)
    ? Math.floor((boostExpiresMs - nowMs) / CPU_BOOST_INTERVAL_MS)
    : 0;
  if (needed <= boostedLeft) return needed * CPU_BOOST_INTERVAL_MS;
  // The rest of the boost goes by in full (its last partial interval earns nothing, as in
  // `applyCpuRegen`), then the remainder comes in at the base rate.
  const boostLeftMs = boostedLeft > 0 ? boostExpiresMs - nowMs : 0;
  return boostLeftMs + (needed - boostedLeft) * CPU_REGEN_INTERVAL_MS;
}

/** Re-exported so the Command Center's own modules keep importing it from here, while
 *  the value itself lives with the rest of the server mirrors. */
export { SUN_RADIUS } from "./constants";

export type Outcome = "change" | "noop" | "under-floor";

/** Everything the evaluator can ask about one body. Mirrors the server's `BodyFacts`. */
export interface BodyFacts {
  id: bigint;
  probes: number;
  /** 0 for suns and black holes, which have no level. */
  level: number;
  galaxyId: bigint;
  x: number;
  y: number;
  /** Probes needed for the next level; 0 at max level. */
  upgradeCost: number;
  hasUpgradeAuto: boolean;
  hasAttackAuto: boolean;
  autoTargetId: bigint;
  /** What `autoTargetId` names. "same" for a planet aiming at a planet or a sun aiming at
   *  a sun; "upper" for a planet aiming at a sun or a sun aiming at a black hole; "base"
   *  for a planet relaying into a base, which is neither of the other two — a base shares
   *  no `LaunchKind` with anything, so it cannot be "the tier above". Unread when
   *  `hasAttackAuto` is false. */
  autoTargetTier: "same" | "upper" | "base";
  autoThreshold: number;
  nearFriendlySun: boolean;
  underAttack: boolean;
  /** "mine" | "neutral" | "hostile" — only ever varies for the black hole and base
   *  subjects, the two that list bodies the caller may not own. */
  ownerRel: "mine" | "neutral" | "hostile";
  nearbyPlanets: number;
  sunControlPct: number;
  collapseReady: boolean;
  /** A planet's nearest friendly sun, or a sun's galaxy black hole. 0n for none. */
  nearestTarget: bigint;
  /** Smallest payload this body's send action is accepted at, already folding in the
   *  Conversion discount and the border toll. Produced by `payloadFloor` — the same call
   *  the server's launch reducers gate on. 0 when the request sends nothing,
   *  FLOOR_UNREACHABLE when the target galaxy takes no launch at all.
   *
   *  Pre-computed rather than carried as ingredients on purpose: with no unit cost and no
   *  border toll reachable from `BodyFacts`, `actionOutcome` cannot re-derive a floor,
   *  which is how this mirror and the launcher drifted apart before. */
  payloadFloor: number;
  /** Lowest threshold this body's relay action is accepted at, from
   *  `relayThresholdRange`. 0 when the request sets no automation, FLOOR_UNREACHABLE when
   *  the target galaxy takes no relay at all. */
  thresholdFloor: number;
  /** This body's change would land on a body another player owns (not the caller, not a
   *  clan ally): the picked target, the named player's planets, or this sun's galaxy black
   *  hole. What `bodyCpuCost` prices at the hostile rate. */
  targetHostile: boolean;
}

/** The `payloadFloor` / `thresholdFloor` of a body whose target galaxy is unreachable.
 *  Mirror of the server's `FLOOR_UNREACHABLE`.
 *
 *  Tested for by name in `sendOutcome` and `relayOutcome` rather than left to the ordinary
 *  `payload < floor` comparison: a body sitting on this many probes would compare equal
 *  and slip through as a change the reducer then refuses. */
export const FLOOR_UNREACHABLE = 0xffffffff;

export interface OperandSpec {
  min: number;
  max: number;
  default: number;
}

export interface FilterDef {
  id: string;
  /** Wire op sent to the server. */
  op: number;
  subjects: Subject[];
  /**
   * Set when the wording differs by subject ("probes >" against "super-probes >"), which
   * makes the label key `cc.filter.<id>.<subject>` rather than `cc.filter.<id>`.
   */
  perSubjectLabel?: boolean;
  operands: OperandSpec[];
  /** Filter ids no body could satisfy alongside this one. */
  conflicts?: string[];
  /** Filter id that must be present for this one to mean anything. */
  requires?: string;
  /** Group id: two filters in the same group form a range rather than conflicting. */
  rangePartner?: string;
  /**
   * This filter's leading operands name a place in the world, not a number a player
   * could type: the game shows nobody a grid coordinate or a galaxy id. The panel
   * fills them off the map instead, from the selected body or from the view.
   * `point` takes operands 0 and 1 (x, y); `galaxy` takes operand 0 (a galaxy id).
   * Anything past those is typed as usual.
   */
  fromMap?: "point" | "galaxy";
  /** Means something only once a trigger's event says where: Apply and timers refuse it. */
  triggerOnly?: boolean;
}

export interface ActionDef {
  id: string;
  op: number;
  subjects: Subject[];
  operand?: OperandSpec;
  /** What the action needs picked on the map. */
  target?: "any" | "sun";
  /** Launches probes or destroys automation: route through ConfirmDialog. */
  confirm?: boolean;
  /**
   * Applying it is the panel's own job, so Apply never calls `run_command`. It still has
   * a real `op`: saving a preset puts the action on the wire whatever it does, and a
   * sentinel that only makes sense here would be stored as a number the server rejects.
   */
  clientOnly?: boolean;
  /**
   * The local evaluator cannot judge this action, so the panel asks the server for
   * the counts through the `previewCommand` procedure. True for the actions that
   * resolve an unclaimed target: the client only subscribes to its own bodies, so it
   * has no unclaimed ones to measure against.
   */
  serverPreview?: boolean;
  /**
   * Aims at a player named in the query rather than at a body, so the panel shows a
   * player dropdown and `targetPlayerHex` must be set.
   */
  targetPlayer?: boolean;
  /**
   * Runs only from a saved preset's schedule, never from Apply. A watch alerts when its
   * count crosses a threshold between two checks, and a one-off run has nothing to
   * compare against. The server refuses it in `run_command` for the same reason.
   */
  scheduleOnly?: boolean;
  /** Aims at the body a trigger's event happened at, so only a trigger can run it. */
  triggerOnly?: boolean;
}

const probes = (): OperandSpec => ({ min: 0, max: 1_000_000_000, default: 1000 });
const level = (): OperandSpec => ({ min: 1, max: MAX_LEVEL, default: 5 });
const threshold: OperandSpec = {
  min: THRESHOLD_MIN,
  max: THRESHOLD_MAX,
  default: 1000,
};
// A sun→sun relay converts nothing, so the server takes a threshold as low as one
// super-probe and the panel has to be able to ask for it. Defaulted there, which is what
// the pairing did before it took a threshold at all: forward as soon as there is anything.
const sunRelayThreshold: OperandSpec = {
  min: SUN_ATTACK_AUTO_THRESHOLD,
  max: THRESHOLD_MAX,
  default: SUN_ATTACK_AUTO_THRESHOLD,
};
const percent: OperandSpec = { min: COMMAND_PERCENT_MIN, max: COMMAND_PERCENT_MAX, default: 50 };

export const FILTERS: FilterDef[] = [
  // ── Garrison, position, galaxy: every subject has these ──
  {
    id: "probes_gt",
    op: F_PROBES_GT,
    subjects: ["planet", "sun", "blackhole", "base"],
    perSubjectLabel: true,
    operands: [probes()],
    rangePartner: "probes_lt",
  },
  {
    id: "probes_lt",
    op: F_PROBES_LT,
    subjects: ["planet", "sun", "blackhole", "base"],
    perSubjectLabel: true,
    operands: [probes()],
    rangePartner: "probes_gt",
  },
  {
    // A base belongs to no galaxy and outlives the one it stands in — see `Base`'s own
    // doc comment server-side — so this is the one position filter it does not take.
    id: "in_galaxy",
    op: F_IN_GALAXY,
    subjects: ["planet", "sun", "blackhole"],
    operands: [{ min: 0, max: Number.MAX_SAFE_INTEGER, default: 0 }],
    fromMap: "galaxy",
  },
  {
    id: "within_radius",
    op: F_WITHIN_RADIUS,
    subjects: ["planet", "sun", "blackhole", "base"],
    operands: [
      { min: -1_000_000, max: 1_000_000, default: 0 },
      { min: -1_000_000, max: 1_000_000, default: 0 },
      { min: 0, max: 1_000_000, default: 100 },
    ],
    fromMap: "point",
    conflicts: ["near_trigger"],
  },
  {
    // Becomes `within_radius` around the event when a trigger runs, which is why the two
    // cannot be combined.
    id: "near_trigger",
    op: F_NEAR_TRIGGER,
    subjects: ["planet", "sun"],
    operands: [{ min: 0, max: 1_000_000, default: 30 }],
    conflicts: ["within_radius"],
    triggerOnly: true,
  },

  // ── Level: planets and bases both have one ──
  {
    id: "level_gt",
    op: F_LEVEL_GT,
    subjects: ["planet", "base"],
    operands: [level()],
    conflicts: ["level_eq"],
    rangePartner: "level_lt",
  },
  {
    id: "level_lt",
    op: F_LEVEL_LT,
    subjects: ["planet", "base"],
    operands: [level()],
    conflicts: ["level_eq", "max_level"],
    rangePartner: "level_gt",
  },
  {
    id: "level_eq",
    op: F_LEVEL_EQ,
    subjects: ["planet", "base"],
    operands: [level()],
    conflicts: ["level_gt", "level_lt"],
  },
  {
    id: "max_level",
    op: F_MAX_LEVEL,
    subjects: ["planet", "base"],
    operands: [],
    conflicts: ["not_max_level", "level_lt", "can_upgrade"],
  },
  {
    id: "not_max_level",
    op: F_NOT_MAX_LEVEL,
    subjects: ["planet", "base"],
    operands: [],
    conflicts: ["max_level"],
  },
  {
    id: "can_upgrade",
    op: F_CAN_UPGRADE,
    subjects: ["planet", "base"],
    operands: [],
    conflicts: ["max_level"],
  },

  // ── Automation ──
  {
    id: "has_upgrade_auto",
    op: F_HAS_UPGRADE_AUTO,
    subjects: ["planet"],
    operands: [],
    conflicts: ["no_upgrade_auto", "no_automation"],
  },
  {
    id: "no_upgrade_auto",
    op: F_NO_UPGRADE_AUTO,
    subjects: ["planet"],
    operands: [],
    conflicts: ["has_upgrade_auto"],
  },
  {
    id: "has_attack_auto",
    op: F_HAS_ATTACK_AUTO,
    subjects: ["planet", "sun"],
    perSubjectLabel: true,
    operands: [],
    conflicts: ["no_attack_auto", "no_automation"],
  },
  {
    id: "no_attack_auto",
    op: F_NO_ATTACK_AUTO,
    subjects: ["planet", "sun"],
    perSubjectLabel: true,
    operands: [],
    conflicts: ["has_attack_auto"],
  },
  {
    id: "auto_targets_same_tier",
    op: F_AUTO_TARGETS_SAME_TIER,
    subjects: ["planet", "sun"],
    perSubjectLabel: true,
    operands: [],
    conflicts: ["auto_targets_upper_tier"],
    requires: "has_attack_auto",
  },
  {
    id: "auto_targets_upper_tier",
    op: F_AUTO_TARGETS_UPPER_TIER,
    subjects: ["planet", "sun"],
    perSubjectLabel: true,
    operands: [],
    conflicts: ["auto_targets_same_tier"],
    requires: "has_attack_auto",
  },
  {
    id: "auto_threshold_gt",
    op: F_AUTO_THRESHOLD_GT,
    subjects: ["planet", "sun"],
    operands: [threshold],
    requires: "has_attack_auto",
    rangePartner: "auto_threshold_lt",
  },
  {
    id: "auto_threshold_lt",
    op: F_AUTO_THRESHOLD_LT,
    subjects: ["planet", "sun"],
    operands: [threshold],
    requires: "has_attack_auto",
    rangePartner: "auto_threshold_gt",
  },
  {
    id: "no_automation",
    op: F_NO_AUTOMATION,
    subjects: ["planet"],
    operands: [],
    conflicts: ["has_upgrade_auto", "has_attack_auto"],
  },

  // ── Position relative to other bodies ──
  {
    id: "near_friendly_sun",
    op: F_NEAR_FRIENDLY_SUN,
    subjects: ["planet"],
    operands: [],
    conflicts: ["not_near_friendly_sun"],
  },
  {
    id: "not_near_friendly_sun",
    op: F_NOT_NEAR_FRIENDLY_SUN,
    subjects: ["planet"],
    operands: [],
    conflicts: ["near_friendly_sun"],
  },
  {
    id: "under_attack",
    op: F_UNDER_ATTACK,
    subjects: ["planet", "sun"],
    operands: [],
  },
  {
    id: "planets_in_radius_gt",
    op: F_PLANETS_IN_RADIUS_GT,
    subjects: ["sun"],
    operands: [{ min: 0, max: 1000, default: 0 }],
  },

  // ── Ownership: black holes and bases both list bodies the caller may not own ──
  {
    id: "owner_mine",
    op: F_OWNER_MINE,
    subjects: ["blackhole", "base"],
    operands: [],
    conflicts: ["owner_neutral", "owner_hostile"],
  },
  {
    id: "owner_neutral",
    op: F_OWNER_NEUTRAL,
    subjects: ["blackhole", "base"],
    operands: [],
    conflicts: ["owner_mine", "owner_hostile", "collapse_ready"],
  },
  {
    id: "owner_hostile",
    op: F_OWNER_HOSTILE,
    subjects: ["blackhole", "base"],
    operands: [],
    conflicts: ["owner_mine", "owner_neutral", "collapse_ready"],
  },
  {
    id: "collapse_ready",
    op: F_COLLAPSE_READY,
    subjects: ["blackhole"],
    operands: [],
    conflicts: ["owner_neutral", "owner_hostile"],
  },
  {
    id: "sun_control_gte",
    op: F_SUN_CONTROL_GTE,
    subjects: ["blackhole"],
    operands: [{ min: 0, max: 100, default: 50 }],
  },
];

export const ACTIONS: ActionDef[] = [
  // ── Planets ──
  { id: "set_upgrade_auto", op: A_SET_UPGRADE_AUTO, subjects: ["planet"] },
  {
    id: "clear_upgrade_auto",
    op: A_CLEAR_UPGRADE_AUTO,
    subjects: ["planet"],
    confirm: true,
  },
  { id: "upgrade_once", op: A_UPGRADE_ONCE, subjects: ["planet"] },
  {
    id: "upgrade_max",
    op: A_UPGRADE_MAX,
    subjects: ["planet"],
  },
  {
    id: "clear_attack_auto",
    op: A_CLEAR_ATTACK_AUTO,
    subjects: ["planet"],
    confirm: true,
  },
  {
    id: "relay_nearest_sun",
    op: A_RELAY_NEAREST_SUN,
    subjects: ["planet"],
    operand: threshold,
  },
  {
    id: "relay_picked_target",
    op: A_RELAY_PICKED_TARGET,
    subjects: ["planet"],
    operand: threshold,
    target: "any",
  },
  {
    id: "send_nearest_sun",
    op: A_SEND_NEAREST_SUN,
    subjects: ["planet"],
    operand: percent,
    confirm: true,
  },
  {
    id: "send_picked_target",
    op: A_SEND_PICKED_TARGET,
    subjects: ["planet"],
    operand: percent,
    target: "any",
    confirm: true,
  },
  {
    id: "send_nearest_neutral_planet",
    op: A_SEND_NEAREST_NEUTRAL_PLANET,
    subjects: ["planet"],
    operand: percent,
    confirm: true,
    serverPreview: true,
  },
  {
    id: "send_nearest_neutral_sun",
    op: A_SEND_NEAREST_NEUTRAL_SUN,
    subjects: ["planet"],
    operand: percent,
    confirm: true,
    serverPreview: true,
  },
  {
    id: "send_trigger_target",
    op: A_SEND_TRIGGER_TARGET,
    subjects: ["planet"],
    operand: percent,
    confirm: true,
    triggerOnly: true,
  },
  {
    id: "send_nearest_player_planet",
    op: A_SEND_NEAREST_PLAYER_PLANET,
    subjects: ["planet"],
    operand: percent,
    confirm: true,
    serverPreview: true,
    targetPlayer: true,
  },

  // ── Suns ──
  {
    id: "relay_black_hole",
    op: A_RELAY_BLACK_HOLE,
    subjects: ["sun"],
    operand: threshold,
  },
  {
    id: "relay_picked_sun",
    op: A_RELAY_PICKED_SUN,
    subjects: ["sun"],
    operand: sunRelayThreshold,
    target: "sun",
  },
  {
    id: "clear_relay",
    op: A_CLEAR_RELAY,
    subjects: ["sun"],
    confirm: true,
  },
  {
    id: "send_black_hole",
    op: A_SEND_BLACK_HOLE,
    subjects: ["sun"],
    operand: percent,
    confirm: true,
  },
  {
    id: "send_picked_sun",
    op: A_SEND_PICKED_SUN,
    subjects: ["sun"],
    operand: percent,
    target: "sun",
    confirm: true,
  },
  {
    // Distinct from the planet subject's `send_nearest_neutral_sun`: same target
    // tier, different source tier, and ids are the registry's primary key.
    id: "send_nearest_neutral_sun_from_sun",
    op: A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN,
    subjects: ["sun"],
    operand: percent,
    confirm: true,
    serverPreview: true,
  },

  // ── Bases: upgrade only, no automation and no launch ──
  {
    id: "upgrade_base_once",
    op: A_UPGRADE_BASE_ONCE,
    subjects: ["base"],
    confirm: true,
  },
  {
    id: "upgrade_base_max",
    op: A_UPGRADE_BASE_MAX,
    subjects: ["base"],
    confirm: true,
  },

  // ── Every subject ──
  {
    id: "select_on_map",
    op: A_SELECT_ON_MAP,
    subjects: ["planet", "sun", "blackhole", "base"],
    clientOnly: true,
  },
  {
    // A watch. Listed after `select_on_map` so the black-hole subject still opens on
    // selecting, as it did before it had a second action.
    id: "notify",
    op: A_NOTIFY,
    subjects: ["planet", "sun", "blackhole", "base"],
    operand: { min: 1, max: WATCH_THRESHOLD_MAX, default: 1 },
    scheduleOnly: true,
  },
];

/** Filter pairs that bound a range rather than contradicting each other. */
const RANGE_PAIRS: [string, string][] = [
  ["probes_gt", "probes_lt"],
  ["level_gt", "level_lt"],
  ["auto_threshold_gt", "auto_threshold_lt"],
];

const FILTER_BY_ID = new Map(FILTERS.map((f) => [f.id, f]));
const ACTION_BY_ID = new Map(ACTIONS.map((a) => [a.id, a]));

export const getFilter = (id: string) => FILTER_BY_ID.get(id);
export const getAction = (id: string) => ACTION_BY_ID.get(id);

/*
 * Label lookup. The registry is a table of wire ids and rules with no prose in it, so
 * every label is resolved from an id through the catalogue. Building the keys here rather
 * than at each call site is what lets catalogCoverage.test.ts enumerate them and prove
 * every filter, action and operand has one.
 */

/** Key for a filter's label. Per-subject when the wording differs by tier. */
export function filterLabelKey(def: FilterDef, subject: Subject): string {
  return def.perSubjectLabel ? `cc.filter.${def.id}.${subject}` : `cc.filter.${def.id}`;
}

/** Key for the name of a filter's nth operand. */
export const filterOperandKey = (id: string, index: number) => `cc.filter.${id}.operand${index}`;

/** Key for the unit shown after a filter's nth operand input, if it has one. */
export const filterUnitKey = (id: string, index: number) => `cc.filter.${id}.unit${index}`;

export const actionLabelKey = (id: string) => `cc.action.${id}`;
export const actionOperandKey = (id: string) => `cc.action.${id}.operand`;
export const actionUnitKey = (id: string) => `cc.action.${id}.unit`;
export const subjectLabelKey = (id: Subject) => `cc.subject.${id}`;

export function filterLabel(def: FilterDef, subject: Subject, t: TFunc): string {
  return t(filterLabelKey(def, subject) as Key);
}

export function filtersFor(subject: Subject): FilterDef[] {
  return FILTERS.filter((f) => f.subjects.includes(subject));
}

export function actionsFor(subject: Subject): ActionDef[] {
  return ACTIONS.filter((a) => a.subjects.includes(subject));
}

export interface ActiveFilter {
  id: string;
  values: number[];
}

export interface Query {
  subject: Subject;
  filters: ActiveFilter[];
  action: string;
  actionValue: number;
  /** Body picked on the map for the picked-target actions; 0n when none. */
  targetId: bigint;
  targetIsSun: boolean;
  /**
   * Hex identity of the player a `targetPlayer` action aims at; "" when none. Travels
   * beside the request on the wire rather than inside it, because `CommandRequest` is a
   * column of the server's continuation table and cannot gain fields.
   */
  targetPlayerHex: string;
}

export function emptyQuery(subject: Subject = "planet"): Query {
  const action = actionsFor(subject)[0];
  return {
    subject,
    filters: [],
    action: action ? action.id : "select_on_map",
    actionValue: action?.operand?.default ?? 0,
    targetId: 0n,
    targetIsSun: false,
    targetPlayerHex: "",
  };
}

/** Drop whatever no longer applies after the subject changes, keeping the rest. */
export function retargetQuery(q: Query, subject: Subject): Query {
  const filters = q.filters.filter((f) => getFilter(f.id)?.subjects.includes(subject));
  const keepsAction = getAction(q.action)?.subjects.includes(subject) ?? false;
  const action = keepsAction ? q.action : actionsFor(subject)[0]?.id ?? "select_on_map";
  const def = getAction(action);
  return {
    ...q,
    subject,
    filters,
    action,
    actionValue: keepsAction ? q.actionValue : def?.operand?.default ?? 0,
  };
}

/** Whether one filter holds for one body. Mirrors the server's `filter_matches`. */
export function filterMatches(active: ActiveFilter, b: BodyFacts): boolean {
  const def = getFilter(active.id);
  if (!def) return false;
  const v0 = active.values[0] ?? 0;
  switch (def.op) {
    case F_PROBES_GT: return b.probes > v0;
    case F_PROBES_LT: return b.probes < v0;
    case F_IN_GALAXY: return b.galaxyId === BigInt(v0);
    case F_WITHIN_RADIUS: {
      const dx = b.x - v0;
      const dy = b.y - (active.values[1] ?? 0);
      const d = active.values[2] ?? 0;
      return dx * dx + dy * dy <= d * d;
    }
    case F_LEVEL_GT: return b.level > v0;
    case F_LEVEL_LT: return b.level < v0;
    case F_LEVEL_EQ: return b.level === v0;
    case F_MAX_LEVEL: return b.level >= MAX_LEVEL;
    case F_NOT_MAX_LEVEL: return b.level < MAX_LEVEL;
    case F_CAN_UPGRADE: return b.level < MAX_LEVEL && b.probes >= b.upgradeCost;
    case F_HAS_UPGRADE_AUTO: return b.hasUpgradeAuto;
    case F_NO_UPGRADE_AUTO: return !b.hasUpgradeAuto;
    case F_NEAR_FRIENDLY_SUN: return b.nearFriendlySun;
    case F_NOT_NEAR_FRIENDLY_SUN: return !b.nearFriendlySun;
    case F_HAS_ATTACK_AUTO: return b.hasAttackAuto;
    case F_NO_ATTACK_AUTO: return !b.hasAttackAuto;
    case F_AUTO_TARGETS_SAME_TIER: return b.hasAttackAuto && b.autoTargetTier === "same";
    case F_AUTO_TARGETS_UPPER_TIER: return b.hasAttackAuto && b.autoTargetTier === "upper";
    case F_AUTO_THRESHOLD_GT: return b.hasAttackAuto && b.autoThreshold > v0;
    case F_AUTO_THRESHOLD_LT: return b.hasAttackAuto && b.autoThreshold < v0;
    case F_NO_AUTOMATION: return !b.hasUpgradeAuto && !b.hasAttackAuto;
    case F_UNDER_ATTACK: return b.underAttack;
    case F_PLANETS_IN_RADIUS_GT: return b.nearbyPlanets > v0;
    case F_OWNER_MINE: return b.ownerRel === "mine";
    case F_OWNER_NEUTRAL: return b.ownerRel === "neutral";
    case F_OWNER_HOSTILE: return b.ownerRel === "hostile";
    case F_COLLAPSE_READY: return b.collapseReady;
    case F_SUN_CONTROL_GTE: return b.sunControlPct >= v0;
    // A preview has no event; every body might be near the next one, as on the server.
    case F_NEAR_TRIGGER: return true;
    default: return false;
  }
}

export function allFiltersMatch(filters: ActiveFilter[], b: BodyFacts): boolean {
  return filters.every((f) => filterMatches(f, b));
}

/** Probes that would actually leave the body. Floors, exactly like the server. */
export function payloadFor(percentValue: number, probeCount: number): number {
  return Math.floor((probeCount * percentValue) / 100);
}

/** Which pairing this query launches at, from a body's point of view. The lookup that
 *  picks the floor, mirroring the server's `request_launch_kind`. */
export function queryLaunchKind(q: Query): LaunchKind | null {
  switch (getAction(q.action)?.op) {
    case A_SEND_NEAREST_SUN:
    case A_SEND_NEAREST_NEUTRAL_SUN: return "planet->sun";
    case A_SEND_NEAREST_NEUTRAL_PLANET:
    case A_SEND_NEAREST_PLAYER_PLANET: return "planet->planet";
    case A_SEND_PICKED_TARGET: return q.targetIsSun ? "planet->sun" : "planet->planet";
    case A_SEND_BLACK_HOLE: return "sun->blackhole";
    case A_SEND_PICKED_SUN:
    case A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN: return "sun->sun";
    default: return null;
  }
}

/** The automation counterpart of `queryLaunchKind`. */
export function queryRelayKind(q: Query): LaunchKind | null {
  switch (getAction(q.action)?.op) {
    case A_RELAY_NEAREST_SUN: return "planet->sun";
    case A_RELAY_PICKED_TARGET: return q.targetIsSun ? "planet->sun" : "planet->planet";
    case A_RELAY_BLACK_HOLE: return "sun->blackhole";
    case A_RELAY_PICKED_SUN: return "sun->sun";
    default: return null;
  }
}

/** Where this action aims from this body: the id picked on the map for the picked-target
 *  actions, the body's own resolved candidate otherwise. */
function actionTargetFor(q: Query, b: BodyFacts): bigint {
  return getAction(q.action)?.target ? q.targetId : b.nearestTarget;
}

/**
 * What Apply would do to this body. Mirrors the server's `action_outcome`.
 *
 * Holds no floor, no unit cost and no tier flag of its own: every number arrives on
 * `BodyFacts` from the same `launchSpec` calls the server's reducers gate on, and every
 * tier question is asked of `LaunchKind`. What is left is shape.
 */
export function actionOutcome(q: Query, b: BodyFacts): Outcome {
  const def = getAction(q.action);
  if (!def) return "noop";
  const change = (cond: boolean): Outcome => (cond ? "change" : "noop");
  switch (def.op) {
    // Automation on a maxed planet is dropped as stale server-side.
    case A_SET_UPGRADE_AUTO: return change(!b.hasUpgradeAuto && b.level < MAX_LEVEL);
    case A_CLEAR_UPGRADE_AUTO: return change(b.hasUpgradeAuto);
    case A_UPGRADE_ONCE:
    case A_UPGRADE_MAX: return change(b.level < MAX_LEVEL && b.probes >= b.upgradeCost);
    case A_CLEAR_ATTACK_AUTO:
    case A_CLEAR_RELAY: return change(b.hasAttackAuto);
    // Unlike every other action, the base subject lists bodies the caller does not own,
    // so this is the one outcome that also asks `ownerRel`. Mirrors the server's
    // `action_outcome`.
    case A_UPGRADE_BASE_ONCE:
    case A_UPGRADE_BASE_MAX:
      return change(b.ownerRel === "mine" && b.level < MAX_LEVEL && b.probes >= b.upgradeCost);
    // "Select on map" applies to every match by definition.
    case A_SELECT_ON_MAP: return "change";
    // A watch counts every match.
    case A_NOTIFY: return "change";
    // A trigger's send without its event: anything that would launch counts.
    case A_SEND_TRIGGER_TARGET: return change(payloadFor(q.actionValue, b.probes) >= 1);
    default: break;
  }
  const launch = queryLaunchKind(q);
  if (launch) return sendOutcome(q, b, launch);
  const relay = queryRelayKind(q);
  if (relay) return relayOutcome(q, b, relay);
  return "noop";
}

/** A launch: somewhere to go, and a payload clearing the floor the reducer gates on. */
function sendOutcome(q: Query, b: BodyFacts, kind: LaunchKind): Outcome {
  const target = actionTargetFor(q, b);
  // Deliberately unlike the server, which returns a no-op when the body's galaxy has
  // nothing unclaimed left. The client subscribes to no unclaimed bodies, so
  // `nearestTarget` is always 0n for those three actions and that guard would report a
  // confident zero and disable Apply. This is the optimistic estimate the panel shows
  // until `previewCommand` answers, and the fallback if that call fails.
  const serverResolves = getAction(q.action)?.serverPreview ?? false;
  if (target === 0n && !serverResolves) return "noop";
  // Sending at yourself is not a thing the launch reducers allow — but only a same-tier
  // pairing can express it, since the two tiers draw ids from different tables.
  if (sameTier(kind) && target !== 0n && target === b.id) return "noop";
  return b.payloadFloor === FLOOR_UNREACHABLE ||
    payloadFor(q.actionValue, b.probes) < Math.max(b.payloadFloor, 1)
    ? "under-floor"
    : "change";
}

/**
 * `relayTargetsUpperTier` as an `autoTargetTier`, for comparing against
 * `BodyFacts.autoTargetTier`. Never returns "base": no `LaunchKind` describes a relay
 * aimed at a base, since the Command Center cannot issue one — only the per-planet radial
 * menu can. That asymmetry is what makes the comparison correct: an existing automation
 * tagged "base" can never equal a Command-Center-requested tier, so repointing it at any
 * picked planet or sun is always reported as a change, never a false no-op. Mirrors
 * `relay_target_tier` in command.rs.
 */
function relayTargetTier(kind: LaunchKind): "same" | "upper" {
  return relayTargetsUpperTier(kind) ? "upper" : "same";
}

/** An automation: same target questions, then the threshold the setter would actually
 *  write against the range it enforces, then whether the row is already identical. */
function relayOutcome(q: Query, b: BodyFacts, kind: LaunchKind): Outcome {
  const target = actionTargetFor(q, b);
  if (target === 0n) return "noop";
  // A body aimed at itself would relay into its own garrison forever.
  if (sameTier(kind) && target === b.id) return "noop";
  // `thresholdFloor` is this body's `relayThresholdRange(kind, ..)[0]`, the same bound the
  // setter checks the request against before storing it verbatim.
  const stored = q.actionValue;
  if (b.thresholdFloor === FLOOR_UNREACHABLE || stored < b.thresholdFloor) return "under-floor";
  return b.hasAttackAuto &&
    b.autoTargetId === target &&
    b.autoTargetTier === relayTargetTier(kind) &&
    b.autoThreshold === stored
    ? "noop"
    : "change";
}

/**
 * Why this query cannot run, or null when it can. Mirrors the server's
 * `request_valid`, and is what disables Apply rather than letting a doomed batch
 * reach the server.
 */
/**
 * What is wrong with a query, as a catalogue key and its arguments rather than a sentence.
 *
 * Same shape as an event-log payload, and for the same reason: this is a pure function the
 * unit tests drive directly, and giving it a language would mean giving it a `t` and a
 * locale to be pure about. The panel renders it with `commandProblemText`.
 */
export interface CommandProblem {
  key: string;
  args: string[];
}

const problem = (key: string, ...args: (string | number)[]): CommandProblem => ({
  key,
  args: args.map(String),
});

export function validate(q: Query): CommandProblem | null {
  if (q.filters.length > MAX_FILTERS) return problem("cc.error.tooManyFilters", MAX_FILTERS);

  for (let i = 0; i < q.filters.length; i++) {
    const active = q.filters[i];
    const def = getFilter(active.id);
    if (!def) return problem("cc.error.unknownFilter");
    if (!def.subjects.includes(q.subject)) return problem("cc.error.filterWrongSubject");
    if (active.values.length !== def.operands.length) return problem("cc.error.filterMissingValue");
    for (let v = 0; v < def.operands.length; v++) {
      const spec = def.operands[v];
      const value = active.values[v];
      if (!Number.isFinite(value)) {
        return problem("cc.error.filterNeedsNumber", filterLabelKey(def, q.subject));
      }
      if (value < spec.min || value > spec.max) {
        return problem(
          "cc.error.operandRange",
          filterOperandKey(active.id, v),
          spec.min,
          spec.max,
        );
      }
    }
    for (let j = i + 1; j < q.filters.length; j++) {
      const other = q.filters[j];
      if (other.id === active.id) return problem("cc.error.duplicateFilter");
      const otherDef = getFilter(other.id);
      if (def.conflicts?.includes(other.id) || otherDef?.conflicts?.includes(active.id)) {
        return problem("cc.error.contradictoryFilters");
      }
    }
    if (def.requires && !q.filters.some((f) => f.id === def.requires)) {
      const req = getFilter(def.requires);
      return problem(
        "cc.error.requiresFilter",
        req ? filterLabelKey(req, q.subject) : def.requires,
      );
    }
  }

  // A range with no integer inside it can never match, so say so rather than
  // reporting a confident zero.
  for (const [gt, lt] of RANGE_PAIRS) {
    const lo = q.filters.find((f) => f.id === gt)?.values[0];
    const hi = q.filters.find((f) => f.id === lt)?.values[0];
    if (lo !== undefined && hi !== undefined && lo + 1 >= hi) {
      return problem("cc.error.emptyRange");
    }
  }

  const action = getAction(q.action);
  if (!action) return problem("cc.error.unknownAction");
  if (!action.subjects.includes(q.subject)) return problem("cc.error.actionWrongSubject");
  if (action.operand) {
    if (q.actionValue < action.operand.min || q.actionValue > action.operand.max) {
      return problem(
        "cc.error.operandRange",
        actionOperandKey(action.id),
        action.operand.min,
        action.operand.max,
      );
    }
  }
  if (action.target && q.targetId === 0n) {
    return problem(action.target === "sun" ? "cc.error.pickSun" : "cc.error.pickTarget");
  }
  if (action.target === "sun" && !q.targetIsSun) return problem("cc.error.pickSun");
  if (action.targetPlayer && targetPlayerFor(q) === "") return problem("cc.error.pickPlayer");
  return null;
}

/**
 * Render a problem. Arguments that name a catalogue key are resolved first, so a message
 * about an operand shows the operand's translated name rather than its id.
 */
export function commandProblemText(p: CommandProblem, t: TFunc): string {
  const args = p.args.map((a) => (hasKey(a) ? t(a as Key) : a));
  return (t as (key: Key, ...rest: string[]) => string)(p.key as Key, ...args);
}

/** Encode for the wire. Only call on a query `validate` has accepted. */
/**
 * The player this query actually aims at: "" unless the action asks for one. Reading it
 * through here rather than off `Query` means a hex left over from a previous action
 * cannot ride along on a request that would reject it.
 */
export function targetPlayerFor(q: Query): string {
  return getAction(q.action)?.targetPlayer ? q.targetPlayerHex : "";
}

export function encode(q: Query): CommandRequest {
  const subject = SUBJECTS.find((s) => s.id === q.subject);
  const action = getAction(q.action);
  return {
    subject: subject ? subject.wire : 0,
    filters: q.filters.map((f) => ({
      op: getFilter(f.id)?.op ?? 0,
      values: f.values.map((v) => BigInt(Math.trunc(v))),
    })),
    action: action ? action.op : 0,
    actionValue: q.actionValue,
    targetId: q.targetId,
    targetIsSun: q.targetIsSun,
  };
}

/**
 * Rebuild a query from a stored request. The inverse of `encode`, and what turns a saved
 * preset back into something the panel can edit.
 *
 * Null when any op is unknown to this build. A client older than the preset that was
 * saved should leave the row out of the list rather than load half a query and let the
 * missing half be silently dropped.
 */
export function decode(req: CommandRequest, targetPlayerHex: string): Query | null {
  const subject = SUBJECTS.find((s) => s.wire === req.subject);
  const action = ACTIONS.find((a) => a.op === req.action);
  if (!subject || !action) return null;

  const filters: ActiveFilter[] = [];
  for (const f of req.filters) {
    const def = FILTERS.find((d) => d.op === f.op);
    if (!def) return null;
    filters.push({ id: def.id, values: f.values.map(Number) });
  }

  return {
    subject: subject.id,
    filters,
    action: action.id,
    actionValue: req.actionValue,
    targetId: req.targetId,
    targetIsSun: req.targetIsSun,
    // Read through the action rather than stored blindly, the same rule `targetPlayerFor`
    // applies on the way out.
    targetPlayerHex: action.targetPlayer ? targetPlayerHex : "",
  };
}

/**
 * Which costly facts a query actually reads. Mirrors the server's `request_needs_*`
 * so neither side pays for a spatial query nobody asked about. Friendly-sun
 * proximity is absent on purpose: it feeds the production interval, so planets
 * always compute it.
 */
export interface FactNeeds {
  nearestTarget: boolean;
  underAttack: boolean;
  nearbyPlanets: boolean;
  sunControl: boolean;
}

export function factNeeds(q: Query): FactNeeds {
  const has = (id: string) => q.filters.some((f) => f.id === id);
  const op = getAction(q.action)?.op;
  return {
    // The unclaimed-target actions are absent: their candidates are bodies the
    // client never subscribes to, so there is nothing local to compute and
    // `serverPreview` sends the question to the server instead.
    nearestTarget:
      op === A_RELAY_NEAREST_SUN ||
      op === A_SEND_NEAREST_SUN ||
      op === A_RELAY_BLACK_HOLE ||
      op === A_SEND_BLACK_HOLE,
    underAttack: has("under_attack"),
    nearbyPlanets: has("planets_in_radius_gt"),
    // Both black-hole facts come from the same galaxy-wide sun count.
    sunControl: has("sun_control_gte") || has("collapse_ready") || q.subject === "blackhole",
  };
}

export interface Tally extends CpuTally {
  matched: number;
  skipped: number;
}

/** Run a query over a set of bodies for the panel's preview counts. */
export function tally(q: Query, bodies: BodyFacts[]): { tally: Tally; matches: BodyFacts[] } {
  const matches: BodyFacts[] = [];
  const counts: Tally = { matched: 0, changed: 0, skipped: 0, cpu: 0, firstCost: 0 };
  const priced: { id: bigint; cost: number }[] = [];
  for (const b of bodies) {
    if (!allFiltersMatch(q.filters, b)) continue;
    counts.matched++;
    matches.push(b);
    const outcome = actionOutcome(q, b);
    if (outcome === "change") {
      counts.changed++;
      priced.push({ id: b.id, cost: bodyCpuCost(q.action, b.targetHostile) });
    } else if (outcome === "under-floor") counts.skipped++;
  }
  // The server walks bodies in id order; the cache hands them over in its own.
  priced.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  counts.costs = priced.map((p) => p.cost);
  counts.cpu = counts.costs.reduce((a, c) => a + c, 0);
  counts.firstCost = counts.costs[0] ?? 0;
  return { tally: counts, matches };
}

// ── Match ordering ──────────────────────────────────────────────────────────────
//
// `tally` returns matches in the order the bodies arrived, which is the SpacetimeDB client
// cache's iteration order: arbitrary, and not stable across the in-place mutations that
// keep it up to date. The panel's list picks its own order instead.

/** The columns the match list can be ordered by. */
export type MatchSortKey = "id" | "level" | "probes";

/** An order for a list of rows by one of their columns. */
export interface RowSort<K extends string> {
  key: K;
  dir: "asc" | "desc";
}

export type MatchSort = RowSort<MatchSortKey>;

/** Biggest garrison first: the one order that answers a question on its own. */
export const DEFAULT_MATCH_SORT: MatchSort = { key: "probes", dir: "desc" };

/**
 * Rows in a chosen order: the Command Center's matches, and the Focus panel's bodies, which
 * share the id, level and probe columns. Returns a new array; the input is untouched,
 * so the tally's own order stays what the evaluator produced.
 *
 * Ties always break on ascending id. Levels and probe counts tie constantly, and without
 * the tie-break the rows under one would fall back to cache order, which reshuffles under
 * the player as the cache is written.
 */
export function sortMatches<K extends string, T extends { id: bigint } & Record<Exclude<K, "id">, number>>(
  matches: readonly T[],
  sort: RowSort<K>,
): T[] {
  // ids are bigint, so they are compared rather than subtracted: the result of a
  // subtraction is a bigint, which is not the number a comparator has to return.
  const byId = (a: T, b: T) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const flip = sort.dir === "desc" ? -1 : 1;
  return [...matches].sort((a, b) => {
    const key = sort.key as Exclude<K, "id">;
    const primary = sort.key === "id" ? byId(a, b) : a[key] - b[key];
    return primary !== 0 ? primary * flip : byId(a, b);
  });
}
