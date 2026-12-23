// Every number the prose quotes, formatted for the locale, derived from the constants the
// client compiles.
//
// CLAUDE.md makes it a rule that a changed balance constant is grepped for and replaced
// across the wiki in the same change. Grepping fourteen pages was already easy to get
// wrong; with N locales it is fourteen times N. Prose reaches numbers only through this
// object, so retuning a constant moves every locale at once.
//
// Formatted here rather than at the call site because grouping is locale-dependent:
// 1,000 in English, 1'000 in Swiss German. A page that interpolated a bare number would
// read wrong in half the languages it shipped in.
//
// JSX-free: the content modules import this, and the Playwright specs import those.
import {
  ATTACK_THRESHOLD_MIN,
  AUTOMATION_MIN_FIRE_INTERVAL_MS,
  BLACK_HOLE_COLLAPSE_THRESHOLD,
  BLACK_HOLE_CONSUMPTION_ROWS,
  BLACK_HOLE_CONSUMPTION_START_PER_DAY,
  BLACK_HOLE_INSTABILITY_DAYS,
  BORDER_TOLL_DECAY_PCT_PER_DAY,
  BORDER_TOLL_OPEN_DAYS,
  BORDER_TOLL_ROWS,
  COMMAND_BATCH_SIZE,
  COLLAPSE_SUN_CONTROL_PCT,
  COMMAND_CENTER_COST_CREDITS,
  COMMAND_CENTER_PERIOD_DAYS,
  COMMAND_CENTER_DAY_COST_CREDITS,
  COMMAND_CENTER_DAY_PERIOD_DAYS,
  GALAXY_GRACE_PERIOD_MS,
  minPayloadFor,
  tieredThresholdFloor,
  MAX_LEVEL,
  MAX_LOGS_PER_PLAYER,
  LOG_GROUP_WINDOW_MS,
  MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER,
  MAX_UPGRADE_LEVEL,
  fullDiskLifetimeDays,
  MEGAPROBE_COST,
  METEORITE_REWARD_CREDITS,
  msUntilBlackHoleCollapse,
  METEORITE_SPAWN_INTERVAL_MS,
  NEUTRAL_PROBE_CORE_MAX,
  NEUTRAL_PROBE_CORE_MIN,
  NEUTRAL_PROBE_RIM_MAX,
  NEUTRAL_PROBE_RIM_MIN,
  PLANET_UPGRADE_COST_PER_LEVEL,
  productionPerTick,
  QUEST_EXPAND_PLANET_COUNT,
  QUEST_REWARD_CREDITS,
  REFERRAL_CAMPAIGN_MULTIPLIER,
  REFERRAL_QUALIFY_TOTAL_ENERGY,
  REFERRAL_REWARD_CREDITS,
  SET_COLOR_COST_CREDITS,
  TECH_ASSAULT_PER_LEVEL,
  TECH_CONSTRUCTION_PER_LEVEL,
  TECH_NEED_LEVELS,
  TECH_NAVIGATION_PER_LEVEL,
  TECH_SALVAGE_PER_LEVEL,
  TECH_TERRAFORMING_PER_LEVEL,
  TECH_CONVERSION_PER_LEVEL,
  TECH_DEFENCE_PER_LEVEL,
  TECH_TOUGHNESS_PER_LEVEL,
  TECH_VELOCITY_PER_LEVEL,
  SUN_ATTACK_AUTO_THRESHOLD,
  SUN_RADIUS,
  sunEnergyPerTick,
  SUPERPROBE_COST,
  superProbeCostAtConversion,
  baseUpgradeCost,
  baseUpkeepPerTick,
  TIERED_THRESHOLD_MAX,
  TIERED_THRESHOLD_MIN,
  upgradeCost,
  upgradeCostAtTerraforming,
  UPGRADE_COST_PER_LEVEL,
  UPGRADE_RESET_COST_CREDITS,
  TECH_REFUND_COST_CREDITS,
  techCostMult,
  techCumulativeCost,
  techRefund,
  techStepCost,
} from "../../constants.js";
import { TECH_COUNT, TECH_TYPE } from "../../techTree.js";
import {
  ACTION_CPU_COST,
  BOOST_CPU_REGEN,
  CPU_HOSTILE_TARGET_COST,
  CPU_MAX,
  CPU_REGEN_PER_MIN,
  MAX_PRESETS,
  boostSpec,
  SCHEDULE_MAX_MINUTES,
  SCHEDULE_MIN_MINUTES,
} from "../../commandCenter.js";
import {
  ANCHOR_JUMP_LOSS_PCT,
  FIELD_EFFECT_PER_LEVEL,
  FIELD_EFFECT_SLOTS,
  FIELD_EFFECT_STACK_DECAY,
  TECH_BOMBARD_PER_LEVEL,
  TECH_EXPRESS_PER_LEVEL,
  TECH_MULT_CAP_HI,
  TECH_MULT_CAP_LO,
  TECH_RAMPARTS_PER_LEVEL,
  TECH_REFINING_PER_LEVEL,
  DEFENCE_STEP_PCT,
  DEFENCE_STEP_SLOTS,
  ENERGY_STEP_PER_MIN,
  ENERGY_STEP_SLOTS,
  LAUNCH_STEP_SLOTS,
  RADIUS_STEP_RADIUS,
  RADIUS_STEP_SLOTS,
  WARP_GATE_LOSS_PCT,
  SUN_SMALL_SEND_THRESHOLD,
  SMALL_SWARM_ALLOWANCE,
  SMALL_SWARM_REGEN_MS,
  HELD_SEND_BURST,
  HELD_SEND_REGEN_MS,
  HELD_SEND_REPORT_TRIPS,
  HELD_SEND_LOCKOUT_SECS,
  HELD_SEND_TRIP_DECAY_MS,
} from "../../balance.generated.js";
import { sourceLevelFloor } from "../../launchSpec.js";
import {
  BASE_DORMANT_EXPIRY_HOURS,
  CHAT_BURST_MAX,
  CLAN_MARKER_LIFETIME_MINUTES,
  CLAN_MARKER_MAX_ACTIVE_PER_PLAYER,
  CLAN_NAP_NOTICE_HOURS,
  MAX_CLAN_MEMBERS,
  MAX_CLAN_NAME_LENGTH,
  CHAT_DUPLICATE_WINDOW_MS,
  CHAT_REGEN_MS,
  EMOTE_LIFETIME_MINUTES,
  EMOTE_MAX_ACTIVE_PER_PLAYER,
  GUEST_CREATIONS_PER_IP_PER_DAY,
  MAX_BODY_NAME_LENGTH,
  MOD_BAN_MAX_DAYS,
  MOD_PROPOSAL_EXPIRY_HOURS,
  MOD_REPORT_EXPIRY_DAYS,
  MOD_REPORTS_PER_DAY,
  MOD_SOLO_BAN_MAX_HOURS,
  MOD_SOLO_RESETS_PER_DAY,
  MOD_SOLO_SANCTIONS_PER_DAY,
  WATCH_CPU_COST,
  TRIGGER_DELAY_MS,
  TRIGGER_COOLDOWN_MINUTES,
  WATCH_DEDUP_MINUTES,
  WATCH_EMAIL_MAX_PER_DAY,
  WATCH_THRESHOLD_MAX,
  RESEARCH_QUEUE_MAX,
} from "../../balance.generated.js";
import { bcp47, type Locale } from "../i18n/locales.js";
import { CAMPAIGNS } from "../../referralCampaign.js";

/** Day of the month a yearly invite event starts on. The month is prose in each locale, so
 *  moving an event to another month means editing the sentence; this throws if the event is
 *  gone or no longer yearly, which fails the wiki build instead of printing a stale date. */
function inviteEventDay(id: string): number {
  const p = CAMPAIGNS.fixed.find((f) => f.id === id);
  if (!p || !("yearly" in p.start)) throw new Error(`invite event ${id} is not a yearly event`);
  return p.start.yearly.day;
}

/** The send the trimming example walks through. Not a constant: an illustrative number,
 *  picked so the trim leaves an awkward remainder. What it trims to comes from the
 *  conversion cost, so retuning that moves the whole example. */
const TRIM_EXAMPLE_SEND = 543;

/** Suns the prestige-income table quotes an income for. Illustrative, like the send above. */
const PRESTIGE_SAMPLE_SUNS = 20;

/** Prestige levels the table has a row for. */
const PRESTIGE_ROWS = [0, 1, 2, 5, 10];

/** Super-probes to take a base from level 1 to MAX_LEVEL. */
function baseUpgradeLadderTotal(): number {
  let total = 0;
  for (let level = 1; level < MAX_LEVEL; level++) total += baseUpgradeCost(level);
  return total;
}

/** A tech's multiplier at MAX_UPGRADE_LEVEL, rounded so 1 + 0.0025 * 100 reads 1.25. */
function maxMult(perLevel: number): number {
  return Math.round((1 + perLevel * MAX_UPGRADE_LEVEL) * 1e6) / 1e6;
}

/** A tech's share at MAX_UPGRADE_LEVEL, as a percentage. */
function maxPct(perLevel: number): number {
  return Math.round(perLevel * MAX_UPGRADE_LEVEL * 100 * 1e6) / 1e6;
}

export function balance(locale: Locale) {
  const n = (value: number) => value.toLocaleString(bcp47(locale));
  const cpuBoost = boostSpec(BOOST_CPU_REGEN);
  if (!cpuBoost) throw new Error("the CPU regen boost is missing from the catalogue");
  return {
    /** Megaprobes that have to sit on a black hole before it can be collapsed. */
    collapseThreshold: n(BLACK_HOLE_COLLAPSE_THRESHOLD),
    /** Share of a galaxy's suns that you or your clan allies must hold before its black hole can be collapsed. */
    collapseSunControlPct: n(COLLAPSE_SUN_CONTROL_PCT),
    /** The collapse garrison expressed in super-probes (a megaprobe is MEGAPROBE_COST of them). */
    collapseThresholdSuperProbes: n(BLACK_HOLE_COLLAPSE_THRESHOLD * MEGAPROBE_COST),
    /** The collapse garrison expressed in plain probes. */
    collapseThresholdProbes: n(BLACK_HOLE_COLLAPSE_THRESHOLD * SUPERPROBE_COST * MEGAPROBE_COST),
    /** Members a clan can hold, the founder included. */
    clanMaxMembers: n(MAX_CLAN_MEMBERS),
    /** Longest clan name, in characters. */
    clanNameMax: n(MAX_CLAN_NAME_LENGTH),
    /**
     * The border toll, as a table of galaxy age (days) → lost%.
     *
     * Mirrors the server's `galaxy_border_toll` exactly (see `borderTollAtAgeDays`), so
     * unlike the old claim-based curve this one IS a client formula, not an opaque
     * per-galaxy value. `borderToll.parity.test.ts` still pins BORDER_TOLL_ROWS against
     * shared/fixtures/border-toll.json, which the server generates from the same formula.
     */
    borderToll: BORDER_TOLL_ROWS.map(({ ageDays, lossPct }) => ({
      age: n(ageDays),
      loss: n(lossPct),
    })),
    /** How long a new galaxy is unreachable from outside, before the toll starts falling. */
    gracePeriodDays: n(GALAXY_GRACE_PERIOD_MS / (24 * 60 * 60 * 1000)),
    /** How many points the toll falls per day once grace ends. */
    borderTollDecayPctPerDay: n(BORDER_TOLL_DECAY_PCT_PER_DAY),
    /** The age (days after creation) at which the toll bottoms out at 0. */
    borderTollOpenDays: n(BORDER_TOLL_OPEN_DAYS),

    /**
     * Black-hole instability: when it starts, what it eats, and how fast that grows.
     *
     * `blackHoleConsumption` is the days-unstable table, in megaprobes and in probes,
     * because whether a player can keep up is a question about probe production and one
     * megaprobe is two conversions deep. Both columns are outputs of the same curve the
     * server evaluates; `blackHoleInstability.parity.test.ts` pins them against
     * shared/fixtures/black-hole-instability.json.
     */
    instabilityDays: n(BLACK_HOLE_INSTABILITY_DAYS),
    consumptionStartPerDay: n(BLACK_HOLE_CONSUMPTION_START_PER_DAY),
    probesPerMegaprobe: n(SUPERPROBE_COST * MEGAPROBE_COST),
    blackHoleConsumption: BLACK_HOLE_CONSUMPTION_ROWS.map((row) => ({
      days: n(row.daysUnstable),
      ratePerDay: n(row.ratePerDay),
      rateProbes: n(row.ratePerDay * SUPERPROBE_COST * MEGAPROBE_COST),
      total: n(row.consumedTotal),
    })),
    /** The day a galaxy falls when every planet in its disk is held at max level: the upper
     *  bound on a galaxy's life, however well it is played. */
    fullDiskLifetimeDays: n(fullDiskLifetimeDays()),
    /** Days a collapse-ready stockpile buys with nothing feeding it. */
    collapseThresholdDaysAtOnset: n(
      Math.floor(
        msUntilBlackHoleCollapse(0, BLACK_HOLE_COLLAPSE_THRESHOLD, 0) / (24 * 60 * 60 * 1000),
      ),
    ),

    /** The upgrade curve's coefficient: probes to upgrade a planet are this times L². */
    upgradeCostPerLevel: n(PLANET_UPGRADE_COST_PER_LEVEL),
    /** The tech curve's coefficient, in energy. Same number today, different currency. */
    techCostPerLevel: n(UPGRADE_COST_PER_LEVEL),
    /** What a level-10 planet produces per minute. */
    maxPlanetOutput: n(productionPerTick(MAX_LEVEL)),

    /** The upgrade curve, spelled out term by term the way the prose reads it. */
    upgradeToLevel2: n(upgradeCost(1)),
    upgradeToLevel3: n(upgradeCost(2)),
    upgradeToLevel4: n(upgradeCost(3)),
    maxPlanetLevel: n(MAX_LEVEL),
    maxTechLevel: n(MAX_UPGRADE_LEVEL),

    /** Bases. Every figure here is in super-probes unless it says probes. */
    /** Super-probes to climb the whole upgrade curve, and the same in probes. */
    baseUpgradeTotal: n(baseUpgradeLadderTotal()),
    baseUpgradeFirstStep: n(baseUpgradeCost(1)),
    baseUpgradeLastStep: n(baseUpgradeCost(MAX_LEVEL - 1)),
    /** All-in cost of a finished base in probes. Raising is free, so it is the ladder alone. */
    baseFinishedProbes: n(baseUpgradeLadderTotal() * SUPERPROBE_COST),
    baseMaxUpkeep: n(baseUpkeepPerTick(MAX_LEVEL)),

    /**
     * Base modules, one array per line, indexed by step (step 1 first). Slot counts are each
     * step's total, not an increment. Slots a base has equal its level, so the top of the
     * range is `maxPlanetLevel`.
     */
    energyStepSlots: ENERGY_STEP_SLOTS.map(n),
    energyStepPerMin: ENERGY_STEP_PER_MIN.map(n),
    radiusStepSlots: RADIUS_STEP_SLOTS.map(n),
    radiusStepRadius: RADIUS_STEP_RADIUS.map(n),
    launchStepSlots: LAUNCH_STEP_SLOTS.map(n),
    defenceStepSlots: DEFENCE_STEP_SLOTS.map(n),
    /** Garrison multiplier of each defence step, 1.5, 2 and 3 for 150, 200 and 300 percent. */
    defenceStepMult: DEFENCE_STEP_PCT.map((pct) => n(pct / 100)),
    /** Share of a payload a Warp Gate jump destroys, and the share that comes out. */
    warpGateLossPct: n(WARP_GATE_LOSS_PCT),
    warpGateKeptPct: n(100 - WARP_GATE_LOSS_PCT),

    /** Probes per super-probe, and super-probes per megaprobe. */
    superProbeCost: n(SUPERPROBE_COST),
    megaProbeCost: n(MEGAPROBE_COST),
    /** What a cross-galaxy attack needs to land one, on the first day the border is open
     *  (toll 90%). Every floor scales with the toll, so this is that day's figure and not
     *  a fixed one. */
    superProbeCostFirstDayOpen: n(minPayloadFor(SUPERPROBE_COST, 90)!),
    megaProbeCostFirstDayOpen: n(minPayloadFor(MEGAPROBE_COST, 90)!),

    /** What a super-probe costs at full Conversion, launched from near a friendly sun. */
    superProbeCostAtMaxConversion: n(superProbeCostAtConversion(MAX_UPGRADE_LEVEL)),
    /** The trimming example: what is sent, what arrives, and what stays behind. */
    trimExampleSend: n(TRIM_EXAMPLE_SEND),
    trimExampleDelivered: n(
      Math.floor(TRIM_EXAMPLE_SEND / SUPERPROBE_COST) * SUPERPROBE_COST,
    ),
    trimExampleKept: n(TRIM_EXAMPLE_SEND % SUPERPROBE_COST),

    /** The neutral garrison a planet starts with, at the rim and at the core. */
    neutralProbeRimMin: n(NEUTRAL_PROBE_RIM_MIN),
    neutralProbeRimMax: n(NEUTRAL_PROBE_RIM_MAX),
    neutralProbeCoreMin: n(NEUTRAL_PROBE_CORE_MIN),
    neutralProbeCoreMax: n(NEUTRAL_PROBE_CORE_MAX),

    /**
     * Prestige income: what a fixed holding of suns earns at each prestige level. The suns
     * are illustrative, the rate is the constant.
     */
    prestigeSampleSuns: n(PRESTIGE_SAMPLE_SUNS),
    prestigeIncome: PRESTIGE_ROWS.map((level) => ({
      level: n(level),
      perSun: n(sunEnergyPerTick(level)),
      income: n(sunEnergyPerTick(level) * PRESTIGE_SAMPLE_SUNS),
    })),

    /** How far a sun's bonus reaches, in grid units. */
    sunRadius: n(SUN_RADIUS),
    /** How far the widest radius step (Projector) reaches, in grid units, against a sun's
     *  fixed `sunRadius`. */
    baseRadiusMax: n(Math.max(...RADIUS_STEP_RADIUS)),
    /** Hours an empty base stands before it is removed. */
    baseDormantExpiryHours: n(BASE_DORMANT_EXPIRY_HOURS),

    /** Automation threshold slider bounds, and the raised floor across a border. */
    thresholdMin: n(TIERED_THRESHOLD_MIN),
    /** Fewest probes each planet must send in a multi-select send or a Command Center send. */
    attackThresholdMin: n(ATTACK_THRESHOLD_MIN),
    thresholdMax: n(TIERED_THRESHOLD_MAX),
    thresholdMinFirstDayOpen: n(tieredThresholdFloor(SUPERPROBE_COST, 90)!),
    /** A PLANET's attack-automation floor also rises with its own level, so a level-10
     *  planet cannot be set below this — ten times `thresholdMin`, one for each level. */
    thresholdMinAtMaxLevel: n(sourceLevelFloor(MAX_LEVEL)),
    /** The bottom of a sun→sun relay's dial. Nothing converts on that hop, so the lowest
     *  useful threshold is a single super-probe rather than a full conversion. */
    sunRelayThresholdMin: n(SUN_ATTACK_AUTO_THRESHOLD),
    /** A sun-to-sun swarm of fewer super-probes than this counts as a small swarm. */
    sunSmallSendThreshold: n(SUN_SMALL_SEND_THRESHOLD),
    /** Small swarms an account's manual sends may create before the rest are held back. */
    smallSwarmAllowance: n(SMALL_SWARM_ALLOWANCE),
    /** Small swarms regained per second. */
    smallSwarmRegenPerSec: n(1000 / SMALL_SWARM_REGEN_MS),
    /** Seconds with a held manual send an account may accumulate before its actions pause. */
    heldSendBurst: n(HELD_SEND_BURST),
    /** Seconds between regained points of that allowance. */
    heldSendRegenSec: n(HELD_SEND_REGEN_MS / 1000),
    /** Held-send pauses within the decay window that file an automatic moderator report. */
    heldSendReportTrips: n(HELD_SEND_REPORT_TRIPS),
    /** The held-send lockout ladder: seconds, minutes, hours, then the hours that repeat. */
    heldSendLockout1Secs: n(HELD_SEND_LOCKOUT_SECS[0]),
    heldSendLockout2Minutes: n(HELD_SEND_LOCKOUT_SECS[1] / 60),
    heldSendLockout3Hours: n(HELD_SEND_LOCKOUT_SECS[2] / 3600),
    heldSendLockout4Hours: n(HELD_SEND_LOCKOUT_SECS[3] / 3600),
    /** Hours a held-send lockout counts towards the ladder and the moderator report. */
    heldSendDecayHours: n(HELD_SEND_TRIP_DECAY_MS / 3_600_000),
    /** Shortest gap between two firings of the same relay, whatever triggers the check. */
    automationMinFireIntervalSeconds: n(AUTOMATION_MIN_FIRE_INTERVAL_MS / 1000),

    /*
     * The tech curve. Same shape as the planet upgrade curve, quoted term by term because
     * the prose walks a reader along it, and once at its total because that total is the
     * argument for why the last levels are a long-term goal.
     */
    techCostLevel1: n(upgradeCost(1)),
    techCostLevel2: n(upgradeCost(2)),
    techCostLevel3: n(upgradeCost(3)),
    techCostLevel5: n(upgradeCost(5)),
    techCostMaxLevel: n(upgradeCost(MAX_UPGRADE_LEVEL)),
    techRunTotal: n(
      Array.from({ length: MAX_UPGRADE_LEVEL }, (_, i) => upgradeCost(i + 1)).reduce(
        (sum, cost) => sum + cost,
        0,
      ),
    ),
    /**
     * The curve above is the price at multiplier 1. Each tech pays it times a multiplier by
     * its place in the tree, quoted here per tier with the first level it buys: the root,
     * a chain's first tech, its second, its base tech, a helper and a hinderer field effect.
     */
    techTierCost: [
      TECH_TYPE.construction,
      TECH_TYPE.conversion,
      TECH_TYPE.terraforming,
      TECH_TYPE.refining,
      TECH_TYPE.habitat,
      TECH_TYPE.siphon,
    ].map((type) => ({ mult: n(techCostMult(type)), level1: n(techStepCost(type, 0)) })),
    /** Construction to the level that opens the chains, alone and with Conversion to the
     *  same level, which opens the Refinery. */
    techCostConstructionToStart: n(techCumulativeCost(TECH_TYPE.construction, TECH_NEED_LEVELS[0])),
    techCostRefineryPath: n(
      techCumulativeCost(TECH_TYPE.construction, TECH_NEED_LEVELS[0]) +
        techCumulativeCost(TECH_TYPE.conversion, TECH_NEED_LEVELS[0]),
    ),
    /** Every tech in the tree to MAX_UPGRADE_LEVEL. */
    techTreeTotal: n(techRefund(() => MAX_UPGRADE_LEVEL, TECH_COUNT)),

    /**
     * What each tech buys per level, as the percentage the prose states it as. The
     * coefficients used to be typed out at each call site, and three of them said 1% where
     * the server said 0.5%.
     */
    techVelocityPct: n(TECH_VELOCITY_PER_LEVEL * 100),
    techConstructionPct: n(TECH_CONSTRUCTION_PER_LEVEL * 100),
    techDefencePct: n(TECH_DEFENCE_PER_LEVEL * 100),
    techToughnessPct: n(TECH_TOUGHNESS_PER_LEVEL * 100),
    techConversionPct: n(TECH_CONVERSION_PER_LEVEL * 100),
    techAssaultPct: n(TECH_ASSAULT_PER_LEVEL * 100),
    techSalvagePct: n(TECH_SALVAGE_PER_LEVEL * 100),
    techNavigationPct: n(TECH_NAVIGATION_PER_LEVEL * 100),
    techTerraformingPct: n(TECH_TERRAFORMING_PER_LEVEL * 100),
    /** Level a parent tech must reach before the next one opens: a chain start off
     *  Construction, the next step along a chain, the third base-line step, a field effect. */
    techNeedStart: n(TECH_NEED_LEVELS[0]),
    techNeedStep: n(TECH_NEED_LEVELS[1]),
    techNeedThird: n(TECH_NEED_LEVELS[2]),
    techNeedField: n(TECH_NEED_LEVELS[3]),
    /** What each tech gives at MAX_UPGRADE_LEVEL: a multiplier for the ones the prose states
     *  as "x1.25", a percentage for the ones it states as "25%". */
    techMaxMult: {
      velocity: n(maxMult(TECH_VELOCITY_PER_LEVEL)),
      construction: n(maxMult(TECH_CONSTRUCTION_PER_LEVEL)),
      defence: n(maxMult(TECH_DEFENCE_PER_LEVEL)),
      assault: n(maxMult(TECH_ASSAULT_PER_LEVEL)),
      refining: n(maxMult(TECH_REFINING_PER_LEVEL)),
      bombard: n(maxMult(TECH_BOMBARD_PER_LEVEL)),
      ramparts: n(maxMult(TECH_RAMPARTS_PER_LEVEL)),
      express: n(maxMult(TECH_EXPRESS_PER_LEVEL)),
    },
    techMaxPct: {
      toughness: n(maxPct(TECH_TOUGHNESS_PER_LEVEL)),
      salvage: n(maxPct(TECH_SALVAGE_PER_LEVEL)),
      conversion: n(maxPct(TECH_CONVERSION_PER_LEVEL)),
      navigation: n(maxPct(TECH_NAVIGATION_PER_LEVEL)),
      terraforming: n(maxPct(TECH_TERRAFORMING_PER_LEVEL)),
    },
    /** Base techs, per level, as a percentage. */
    techRefiningPct: n(TECH_REFINING_PER_LEVEL * 100),
    techBombardPct: n(TECH_BOMBARD_PER_LEVEL * 100),
    techRampartsPct: n(TECH_RAMPARTS_PER_LEVEL * 100),
    techExpressPct: n(TECH_EXPRESS_PER_LEVEL * 100),
    /** Field effects: value per level in percent, the value at MAX_UPGRADE_LEVEL, and the
     *  slots a helper and a hinderer take. */
    fieldEffectPct: n(FIELD_EFFECT_PER_LEVEL * 100),
    fieldEffectMax: n(maxMult(FIELD_EFFECT_PER_LEVEL)),
    fieldEffectMaxInverse: n(Math.round(100 / maxMult(FIELD_EFFECT_PER_LEVEL)) / 100),
    fieldHelperSlots: n(FIELD_EFFECT_SLOTS[0]),
    fieldHinderSlots: n(FIELD_EFFECT_SLOTS[1]),
    /** Overlapping bases: each further base adds this share of its bonus than the one
     *  before it, the third base adds the square of it, and a stack never reaches the sum. */
    fieldStackNextPct: n(FIELD_EFFECT_STACK_DECAY * 100),
    fieldStackThirdPct: n(FIELD_EFFECT_STACK_DECAY ** 2 * 100),
    fieldStackLimit: n(1 / (1 - FIELD_EFFECT_STACK_DECAY)),
    /** The combined floor and ceiling on production, attack, defense and speed. */
    techCapLo: n(TECH_MULT_CAP_LO),
    techCapHi: n(TECH_MULT_CAP_HI),
    /** Anchor: the share of a payload a jump exiting at one loses, and keeps. */
    anchorLossPct: n(ANCHOR_JUMP_LOSS_PCT),
    anchorKeptPct: n(100 - ANCHOR_JUMP_LOSS_PCT),
    upgradeToLevel2AtMaxTerraforming: n(
      upgradeCostAtTerraforming(upgradeCost(1), MAX_UPGRADE_LEVEL),
    ),

    clanMarkerMinutes: n(CLAN_MARKER_LIFETIME_MINUTES),
    clanMarkerMax: n(CLAN_MARKER_MAX_ACTIVE_PER_PLAYER),
    clanNapNoticeHours: n(CLAN_NAP_NOTICE_HOURS),

    /** Credits: what things cost and what the free sources pay. */
    commandCentreCredits: n(COMMAND_CENTER_COST_CREDITS),
    commandCentreDays: n(COMMAND_CENTER_PERIOD_DAYS),
    commandCentreDayCredits: n(COMMAND_CENTER_DAY_COST_CREDITS),
    commandCentreDayDays: n(COMMAND_CENTER_DAY_PERIOD_DAYS),
    researchQueueMax: n(RESEARCH_QUEUE_MAX),
    setColourCredits: n(SET_COLOR_COST_CREDITS),
    upgradeResetCredits: n(UPGRADE_RESET_COST_CREDITS),
    techRefundCredits: n(TECH_REFUND_COST_CREDITS),

    /** Bodies one Command Center slice touches before it continues. */
    commandBatchSize: n(COMMAND_BATCH_SIZE),

    /** Saved Command Center queries one player may keep. */
    commandPresets: n(MAX_PRESETS),

    /** How often a scheduled preset may run: the shortest gap in minutes, the longest in hours. */
    commandScheduleMinMinutes: n(SCHEDULE_MIN_MINUTES),
    commandScheduleMaxMinutes: n(SCHEDULE_MAX_MINUTES),
    commandScheduleMaxHours: n(SCHEDULE_MAX_MINUTES / 60),

    /** Command Center watches: the flat price of one check, the quiet period after an
     *  alert in hours, and the highest match count a watch can wait for. */
    watchCpuCost: n(WATCH_CPU_COST),
    watchEmailsPerDay: n(WATCH_EMAIL_MAX_PER_DAY),
    watchDedupHours: n(WATCH_DEDUP_MINUTES / 60),
    watchThresholdMax: n(WATCH_THRESHOLD_MAX),

    /** Command Center triggers: seconds from the first event to the run, and minutes the
     *  trigger ignores events after it fires. */
    triggerDelaySeconds: n(TRIGGER_DELAY_MS / 1000),
    triggerCooldownMinutes: n(TRIGGER_COOLDOWN_MINUTES),

    /** Command Center CPU: the pool, how fast it refills, and what actions cost. */
    cpuMax: n(CPU_MAX),
    cpuRegenPerMin: n(CPU_REGEN_PER_MIN),
    /** Minutes from an empty pool to a full one. Floored: the pool does not divide
     *  evenly by the regen rate for every balance value. */
    cpuFullMinutes: n(Math.floor(CPU_MAX / CPU_REGEN_PER_MIN)),
    /** The CPU regen boost: its price, how long it lasts, and what it does to the regen. */
    cpuBoostCredits: n(cpuBoost.priceCredits),
    cpuBoostHours: n(cpuBoost.periodMs / 3_600_000),
    cpuBoostMultiplier: n(cpuBoost.multiplierPct / 100),
    cpuBoostRegenPerMin: n((CPU_REGEN_PER_MIN * cpuBoost.multiplierPct) / 100),
    /** Minutes from an empty pool to a full one while boosted. Floored, as above. */
    cpuBoostFullMinutes: n(Math.floor(CPU_MAX / ((CPU_REGEN_PER_MIN * cpuBoost.multiplierPct) / 100))),
    /** Upkeep and moving probes between your own bodies: every such action costs this. */
    cpuCostOwn: n(ACTION_CPU_COST.set_upgrade_auto),
    cpuCostNeutralPlanet: n(ACTION_CPU_COST.send_nearest_neutral_planet),
    cpuCostNeutralSun: n(ACTION_CPU_COST.send_nearest_neutral_sun),
    /** Any change aimed at a body another player (not a clan ally) owns. */
    cpuCostHostile: n(CPU_HOSTILE_TARGET_COST),
    /** Unclaimed planets one full pool takes. Floored: one more would cost more than a
     *  full pool holds. */
    cpuNeutralPlanetsPerPool: n(
      Math.floor(CPU_MAX / ACTION_CPU_COST.send_nearest_neutral_planet)
    ),
    /** Changes aimed at other players one full pool pays for. Floored, same reason. */
    cpuHostilePerPool: n(Math.floor(CPU_MAX / CPU_HOSTILE_TARGET_COST)),
    referralReward: n(REFERRAL_REWARD_CREDITS),
    /** What an invite pays when the invitee joined during a social media campaign. */
    referralCampaignReward: n(REFERRAL_REWARD_CREDITS * REFERRAL_CAMPAIGN_MULTIPLIER),
    /** Start days of the yearly invite events, in February and July. */
    inviteValentinesDay: n(inviteEventDay("valentines")),
    inviteFriendshipDay: n(inviteEventDay("friendship-day")),
    referralQualifyEnergy: n(REFERRAL_QUALIFY_TOTAL_ENERGY),
    /** Hours of holding one sun at prestige 0 that the bar above works out to. */
    referralQualifyHours: n(Math.round(REFERRAL_QUALIFY_TOTAL_ENERGY / sunEnergyPerTick(0) / 60)),
    questReward: n(QUEST_REWARD_CREDITS),
    questExpandPlanets: n(QUEST_EXPAND_PLANET_COUNT),
    meteoriteReward: n(METEORITE_REWARD_CREDITS),
    /** Minutes between meteorite landings in one galaxy. */
    meteoriteSpawnMinutes: n(METEORITE_SPAWN_INTERVAL_MS / 60_000),

    /** Messages that can be sent back to back in chat before the cooldown bites. */
    chatBurstMax: n(CHAT_BURST_MAX),
    /** Seconds per message once the burst is spent. */
    chatRegenSeconds: n(CHAT_REGEN_MS / 1000),
    /** Seconds during which repeating your previous chat message is refused. */
    chatDuplicateSeconds: n(CHAT_DUPLICATE_WINDOW_MS / 1000),

    /** Minutes an emote stays pinned on a body before it disappears. */
    emoteLifetimeMinutes: n(EMOTE_LIFETIME_MINUTES),
    /** Emotes one player may have showing across the map at once. */
    emoteMaxActive: n(EMOTE_MAX_ACTIVE_PER_PLAYER),

    /** Characters allowed in a name an owner gives a planet, sun, base or black hole. */
    maxBodyNameLength: n(MAX_BODY_NAME_LENGTH),

    /** Log rows kept per player before the oldest are pruned. */
    logsKept: n(MAX_LOGS_PER_PLAYER),
    /** Minutes after its latest event during which an unread log entry absorbs a repeat. */
    logGroupMinutes: n(LOG_GROUP_WINDOW_MS / 60_000),
    /** Devices one account may have registered for push notifications at once. */
    pushDevices: n(MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER),
    /** New guest accounts one network address may create per 24 hours. */
    guestCreationsPerIpPerDay: n(GUEST_CREATIONS_PER_IP_PER_DAY),

    /** Longest ban or mute, in hours, one moderator may issue alone. */
    modSoloBanHours: n(MOD_SOLO_BAN_MAX_HOURS),
    /** Longest ban or mute, in days, with a second moderator's approval. */
    modBanDays: n(MOD_BAN_MAX_DAYS),
    /** Hours after which an unapproved moderation proposal is dropped. */
    modProposalExpiryHours: n(MOD_PROPOSAL_EXPIRY_HOURS),
    /** Reports one player may file per 24 hours. */
    modReportsPerDay: n(MOD_REPORTS_PER_DAY),
    /** Days after which an unhandled player report closes. */
    modReportExpiryDays: n(MOD_REPORT_EXPIRY_DAYS),
    /** Warnings, deleted messages, name resets, mutes and bans one moderator may do alone per 24 hours. */
    modSoloSanctionsPerDay: n(MOD_SOLO_SANCTIONS_PER_DAY),
    /** Automation resets one moderator may do alone per 24 hours. */
    modSoloResetsPerDay: n(MOD_SOLO_RESETS_PER_DAY),
  };
}

export type Balance = ReturnType<typeof balance>;
