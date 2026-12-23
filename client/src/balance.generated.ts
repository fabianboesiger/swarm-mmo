// @generated from shared/balance.json — do not edit by hand.
//
// Run `npm run generate:balance` after editing that file. balance.generated.test.ts
// fails while this file is stale, and the same JSON generates the Rust mirror in
// server/spacetimedb/src/balance.rs, so the two cannot drift.
//
// Values are re-exported from constants.ts / commandCenter.ts where the client already
// had a name for them; import from there rather than from here.

// ── galaxy ─────────────────────────────────────────────────────────────────────

/**
 * Galaxy geometry, the spawn ring, the border-toll decay, and the age at which a galaxy's
 * black hole turns unstable.
 */

export const GALAXY_RADIUS: number = 256;

/**
 * Empty gap in grid units between two galaxy disks, one galaxy diameter of void.
 * GALAXY_MIN_SEPARATION = 2 * GALAXY_RADIUS + this, derived in code on both sides.
 */
export const GALAXY_MARGIN: number = 512;

/** 1/sqrt(2) makes the spawn ring exactly half the disk area. */
export const GALAXY_SPAWN_MIN_RADIUS_FRAC: number = Math.SQRT1_2;

/** The _MS value both sides use is this times a day, derived in code. */
export const GALAXY_GRACE_PERIOD_DAYS: number = 3;

export const SUN_RADIUS: number = 8;

/**
 * How fast the border toll falls once grace ends: 100% at the moment grace lifts, down by this
 * many points per day, floored at 0 (GALAXY_GRACE_PERIOD_DAYS + 100/this many days after
 * creation).
 */
export const BORDER_TOLL_DECAY_PCT_PER_DAY: number = 10;

export const UNREACHABLE_LOSS_PCT: number = 100;

export const PLANET_CLAIM_WEIGHT: number = 1;

export const SUN_CLAIM_WEIGHT: number = 100;

/**
 * How much each body counts toward a galaxy's claimed share, which sets spawn occupancy.
 * Independent of SUPERPROBE_COST/MEGAPROBE_COST: chaining those would put a black hole at
 * 10000.
 */
export const BLACK_HOLE_CLAIM_WEIGHT: number = 100000;

/**
 * Galaxy ages (days) the wiki's toll table has a row for. The loss column is an output of the
 * decay, not a leaf: see shared/fixtures/border-toll.json.
 */
export const BORDER_TOLL_WIKI_DAYS: readonly number[] = [3, 4, 6, 8, 11, 13];

/**
 * Galaxy age at which its black hole turns unstable and starts eating its own megaprobe
 * garrison. Must stay above GALAXY_GRACE_PERIOD_DAYS + 100/BORDER_TOLL_DECAY_PCT_PER_DAY: the
 * countdown only shows once the toll has bottomed out. The _MS value both sides use is this
 * times a day, derived in code.
 */
export const BLACK_HOLE_INSTABILITY_DAYS: number = 14;

/** Megaprobes an unstable black hole eats per day at the moment instability begins. */
export const BLACK_HOLE_CONSUMPTION_START_PER_DAY: number = 1;

/**
 * How often that rate doubles. The one dial on how long a galaxy lives: at 24 hours a galaxy
 * nobody garrisons dies at BLACK_HOLE_INSTABILITY_DAYS and one held by an active player dies
 * around day 26-31, whatever they produce. 18 pulls the average to 25 days, 30 pushes it to
 * 32, 48 to 44.
 */
export const BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS: number = 24;

/**
 * Planets a galaxy's disk holds, near enough. An expectation over the generation density field
 * (galaxy_density and the constants it reads), not a target anyone set, so nothing derives
 * from it at runtime: it exists so `full_disk_lifetime_days` can answer how long a galaxy
 * lasts when it is played perfectly, which is the one figure that says whether
 * BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS is tuned.
 */
export const GALAXY_DISK_PLANET_ESTIMATE: number = 7400;

/**
 * Days-unstable the wiki's consumption table has a row for. The rate and total columns are
 * outputs of the curve, not leaves: see shared/fixtures/black-hole-instability.json.
 */
export const BLACK_HOLE_INSTABILITY_WIKI_DAYS: readonly number[] = [0, 1, 3, 5, 7, 10, 13];

export const NEUTRAL_PROBE_RIM_MIN: number = 1;

export const NEUTRAL_PROBE_RIM_MAX: number = 5;

export const NEUTRAL_PROBE_CORE_MIN: number = 200;

export const NEUTRAL_PROBE_CORE_MAX: number = 1000;

// ── progression ─────────────────────────────────────────────────────────────────────

/** Planet levels, production, and the coefficients of the upgrade and tech curves. */

export const MAX_LEVEL: number = 10;

export const PRODUCTION_INTERVAL_MS: number = 60000;

/**
 * Probes to upgrade a planet are this times the level squared. Separate leaf from the tech
 * curve's coefficient below: same number today, different currency.
 */
export const PLANET_UPGRADE_COST_PER_LEVEL: number = 100;

export const MAX_UPGRADE_LEVEL: number = 100;

export const UPGRADE_COST_PER_LEVEL: number = 100;

/**
 * Level a parent tech must reach before a child's first level can be bought, by kind of edge:
 * [0] a chain start off Construction, [1] the next step along a chain, [2] the third base-line
 * step, [3] a field effect. The tree's edges are structure and live in code on both sides;
 * only these numbers are tuned.
 */
export const TECH_NEED_LEVELS: readonly number[] = [10, 20, 30, 40];

export const TECH_VELOCITY_PER_LEVEL: number = 0.0025;

export const TECH_CONSTRUCTION_PER_LEVEL: number = 0.0025;

export const TECH_DEFENCE_PER_LEVEL: number = 0.0025;

/**
 * Deliberately the same as TECH_DEFENCE_PER_LEVEL, not derived from it: Assault multiplies the
 * attacker where Defence multiplies the defender, so a maxed attacker and a maxed defender
 * cancel exactly. Two leaves because retuning one side is the whole point of having both.
 */
export const TECH_ASSAULT_PER_LEVEL: number = 0.0025;

export const TECH_TOUGHNESS_PER_LEVEL: number = 0.0025;

/**
 * Salvage is Toughness on the attacking side: the share of what the winner lost that comes
 * back to the garrison. Same value, but a separate leaf because the two are not equally strong
 * at it: Toughness pays out only when you are attacked and hold, Salvage on every capture,
 * which is the main loop.
 */
export const TECH_SALVAGE_PER_LEVEL: number = 0.0025;

export const TECH_CONVERSION_PER_LEVEL: number = 0.0025;

/**
 * Share off a planet level's price in probes, per level, so at level 100 a level costs three
 * quarters. Distinct from PLANET_UPGRADE_COST_PER_LEVEL, which sets the curve this discounts.
 */
export const TECH_TERRAFORMING_PER_LEVEL: number = 0.0025;

/**
 * Share of a galaxy's border toll a launch stops paying, per level, so at level 100 a crossing
 * costs three quarters of what it did. Never applies to a toll of UNREACHABLE_LOSS_PCT: that
 * value means closed, not expensive.
 */
export const TECH_NAVIGATION_PER_LEVEL: number = 0.0025;

/** Base tech. Share added to the energy the owner's bases pay, per level. */
export const TECH_REFINING_PER_LEVEL: number = 0.0025;

/** Base tech. Swarms launched from the owner's bases count 1 + this times the level in combat. */
export const TECH_BOMBARD_PER_LEVEL: number = 0.0025;

/**
 * Base tech. The owner's base garrisons count 1 + this times the level when defending, on top
 * of the defence line.
 */
export const TECH_RAMPARTS_PER_LEVEL: number = 0.0025;

/** Base tech. Swarms launched from the owner's bases fly 1 + this times the level faster. */
export const TECH_EXPRESS_PER_LEVEL: number = 0.0025;

/**
 * A field effect's value at one base is 1 + this times the owner's level (a hinderer uses the
 * inverse).
 */
export const FIELD_EFFECT_PER_LEVEL: number = 0.005;

/**
 * A tech step costs the quadratic step at its level times this, by where the tech sits in the
 * tree: [0] Construction, the root; [1] the first tech of a chain; [2] the second; [3] the
 * chain's base tech. Each must be a multiple of 0.25, so every price stays a whole number.
 */
export const TECH_COST_MULT_BY_DEPTH: readonly number[] = [0.25, 0.5, 1, 4];

/**
 * A helper field effect's step costs this many times the quadratic step at its level. A
 * multiple of 0.25.
 */
export const FIELD_HELPER_COST_MULT: number = 20;

/**
 * A hinderer field effect's step costs this many times the quadratic step at its level. A
 * multiple of 0.25.
 */
export const FIELD_HINDERER_COST_MULT: number = 40;

/**
 * Floor on the product of tech and field-effect multipliers for each of production rate,
 * attack, defense and swarm speed. Base lines apply outside it.
 */
export const TECH_MULT_CAP_LO: number = 0.5;

/** Ceiling on the same product; see TECH_MULT_CAP_LO. */
export const TECH_MULT_CAP_HI: number = 2;

/**
 * Superprobes to upgrade a base are this times the level squared. A separate leaf from
 * PLANET_UPGRADE_COST_PER_LEVEL: same number today, different currency, which is what makes it
 * a hundred times the real cost. Raising a base is free, so this ladder is the whole price of
 * a base's better yield.
 */
export const BASE_UPGRADE_COST_PER_LEVEL: number = 100;

/**
 * LEGACY BASES ONLY: a base raised before modules, until its owner builds its first module.
 * Energy it pays per minute per level, before the level bonus. Upkeep is the level, so on its
 * own this is one superprobe burned for one energy paid; BASE_ENERGY_LEVEL_DIVISOR is what
 * makes higher levels pay more per superprobe.
 */
export const BASE_ENERGY_PER_LEVEL: number = 1;

/**
 * LEGACY BASES ONLY. A legacy base pays level * BASE_ENERGY_PER_LEVEL * (DIVISOR + level) /
 * DIVISOR energy per minute, floored, against an upkeep of its level: at 10 a level-10 base
 * pays 20 for the 10 it burns, and levels 1 to 3 still pay 1:1. Lower is a steeper reward for
 * upgrading. Must be nonzero.
 */
export const BASE_ENERGY_LEVEL_DIVISOR: number = 10;

/**
 * Hours an owned base may sit empty (raised and never supplied, or run dry) before it is
 * removed. Resupplying restarts the clock. This is what frees the one-empty-base slot when the
 * base is too far away to supply.
 */
export const BASE_DORMANT_EXPIRY_HOURS: number = 24;

/**
 * LEGACY BASES ONLY. Grid units a legacy base's tech gate reaches, per level: at 1 a level-10
 * base reaches 10. Inside it a base does exactly what a sun does. MAX_BASE_RADIUS is the
 * larger of this times MAX_LEVEL and the last RADIUS_STEP_RADIUS, and it is the width of the
 * index band every bases_in_radius scan opens on pos_near_friendly_sun, the module's hottest
 * predicate. Raising either widens that scan on every launch, arrival and reschedule in the
 * game, not just the radius a player sees.
 */
export const BASE_RADIUS_PER_LEVEL: number = 1;

/**
 * Base module slots each step of the energy line (Refinery, Generator, Reactor) occupies in
 * total. A step replaces the one before it, so going up a step costs only the difference.
 */
export const ENERGY_STEP_SLOTS: readonly number[] = [1, 2, 3];

/**
 * Energy per minute a supplied base pays at each energy-line step. Paid only on minutes where
 * its upkeep (its level in superprobes) burned.
 */
export const ENERGY_STEP_PER_MIN: readonly number[] = [3, 7, 15];

/** Slots for each radius-line step: Beacon, Array, Projector. */
export const RADIUS_STEP_SLOTS: readonly number[] = [1, 2, 3];

/**
 * Tech-gate radius in grid units at each radius-line step. The last entry is MAX_BASE_RADIUS,
 * 12 against the old 10: that widens the bases_in_radius band in pos_near_friendly_sun by 20%,
 * acceptable because bases are rare.
 */
export const RADIUS_STEP_RADIUS: readonly number[] = [4, 8, 12];

/**
 * Slots for each launch-line step: Shipyard (launches superprobes at suns and black holes),
 * Warp Gate (launches can jump through any friendly gate), Anchor (jumps exiting here lose
 * ANCHOR_JUMP_LOSS_PCT instead of WARP_GATE_LOSS_PCT).
 */
export const LAUNCH_STEP_SLOTS: readonly number[] = [1, 2, 3];

/** Slots for each defence-line step: Bastion, Citadel, Fortress. */
export const DEFENCE_STEP_SLOTS: readonly number[] = [1, 2, 3];

/**
 * Percent the garrison counts for against attackers at each defence-line step. 100 is no
 * bonus.
 */
export const DEFENCE_STEP_PCT: readonly number[] = [150, 200, 300];

/**
 * Percent of a payload lost when it jumps from one Warp Gate to another. The rest leaves the
 * exit gate at once.
 */
export const WARP_GATE_LOSS_PCT: number = 50;

/**
 * Percent lost instead of WARP_GATE_LOSS_PCT on a jump whose exit gate has an Anchor (the
 * launch line's third step).
 */
export const ANCHOR_JUMP_LOSS_PCT: number = 25;

/**
 * Base slots a field effect occupies: [0] a helper (Habitat, Staging, Bunker, Accelerator),
 * [1] a hinderer (Siphon, Breach, Shield, Interdictor).
 */
export const FIELD_EFFECT_SLOTS: readonly number[] = [2, 3];

/**
 * Where several bases' field effects of one kind overlap, the bonuses are sorted largest first
 * and the i-th (from 0) counts this to the power i.
 */
export const FIELD_EFFECT_STACK_DECAY: number = 0.5;

export const SWARM_SPEED_RIM: number = 4;

/** Speed at the core is RIM - RANGE, so it is not authored separately. */
export const SWARM_SPEED_RANGE: number = 3.75;

// ── combat ─────────────────────────────────────────────────────────────────────

/** Tier conversion costs, the automation threshold bands, and the collapse gate. */

export const SUPERPROBE_COST: number = 100;

export const MEGAPROBE_COST: number = 100;

export const SUN_ATTACK_AUTO_THRESHOLD: number = 1;

/**
 * A sun-to-sun send below this many super-probes counts as small. Higher than a sun relay's
 * floor because a manual send has no firing gap.
 */
export const SUN_SMALL_SEND_THRESHOLD: number = 10;

/**
 * Small swarms one account may create from manual sends of any kind (single, multi-body,
 * Command Center) before more are held back. Running out only holds sends back; it never
 * pauses the account.
 */
export const SMALL_SWARM_ALLOWANCE: number = 300;

/** Milliseconds per small swarm regained in that allowance: 2 per second. */
export const SMALL_SWARM_REGEN_MS: number = 500;

/**
 * Seconds containing a manual send held back by the small-swarm allowance that an account may
 * build up before the burst-rate lockout applies. Several calls in the same second count once,
 * so one selection split into 200-body calls counts once. Command Center sends do not count.
 */
export const HELD_SEND_BURST: number = 90;

/**
 * Milliseconds per held-send second regained: someone who waits four seconds between sends
 * that get held never runs this dry. The two scripts seen in production held sends in 1877 and
 * 2511 seconds of one hour; the busiest other account in 379.
 */
export const HELD_SEND_REGEN_MS: number = 4000;

/**
 * Points the held-send count holds again right after a lockout, so an account that resumes
 * sending into a held allowance is locked out again sooner than the first time.
 */
export const HELD_SEND_REFILL_AFTER_TRIP: number = 30;

/**
 * How long all actions pause after the 1st, 2nd, 3rd, ... held-send lockout within
 * HELD_SEND_TRIP_DECAY_MS; the last step repeats. Of the 34 accounts in the production replay
 * that were not scripts, one tripped once and none twice.
 */
export const HELD_SEND_LOCKOUT_SECS: readonly number[] = [30, 600, 3600, 14400];

/**
 * Held-send lockouts within HELD_SEND_TRIP_DECAY_MS after which the account gets an automatic
 * moderator report and has to pass the browser check again.
 */
export const HELD_SEND_REPORT_TRIPS: number = 3;

/**
 * A day. A held-send lockout older than this no longer counts towards the ladder or
 * HELD_SEND_REPORT_TRIPS.
 */
export const HELD_SEND_TRIP_DECAY_MS: number = 86400000;

export const ATTACK_THRESHOLD_MIN: number = 100;

export const ATTACK_THRESHOLD_MAX: number = 10000;

export const TIERED_THRESHOLD_MIN: number = 100;

export const TIERED_THRESHOLD_MAX: number = 10000;

export const BLACK_HOLE_COLLAPSE_THRESHOLD: number = 1000;

export const COLLAPSE_SUN_CONTROL_PCT: number = 100;

/**
 * The shortest gap allowed between two firings of the same attack automation (a planet relay
 * or a sun relay). Bounds a burst of arrivals from chain-firing an automation faster than its
 * own threshold implies; upgrade automation has no such gap, since its cost already grows
 * faster than production does.
 */
export const AUTOMATION_MIN_FIRE_INTERVAL_MS: number = 60000;

// ── credits ─────────────────────────────────────────────────────────────────────

/** What things cost in credits, and what the in-world sources pay. */

export const UPGRADE_RESET_COST_CREDITS: number = 500;

export const TECH_REFUND_COST_CREDITS: number = 100;

export const SET_COLOR_COST_CREDITS: number = 50;

export const COMMAND_CENTER_COST_CREDITS: number = 200;

export const COMMAND_CENTER_PERIOD_DAYS: number = 30;

export const COMMAND_CENTER_DAY_COST_CREDITS: number = 10;

export const COMMAND_CENTER_DAY_PERIOD_DAYS: number = 1;

export const FEATURE_COMMAND_CENTER: number = 1;

/**
 * Keyed by animation id; id 0 is free. An unknown id falls back to `default` so a new skin
 * cannot sell cheap by omission.
 */
export const SKIN_PRICE_CREDITS: Readonly<Record<number, number>> = {
  1: 150,
  2: 200,
  3: 100,
  4: 400,
  5: 600,
  6: 1000,
};
export const SKIN_PRICE_CREDITS_DEFAULT: number = 400;

export const ANIMATION_COUNT: number = 7;

/**
 * Keyed by particle effect id; id 0 (None) is free. An unknown id falls back to `default` so a
 * new effect cannot sell cheap by omission. May collide with a SKIN_PRICE_CREDITS value (both
 * registries render Buy buttons in the same Cosmetics panel): cosmetics.spec.ts locates a Buy
 * button within its own row, not by price text alone, so a shared price is not a conflict.
 */
export const PARTICLE_EFFECT_PRICE_CREDITS: Readonly<Record<number, number>> = {
  1: 200,
  2: 300,
};
export const PARTICLE_EFFECT_PRICE_CREDITS_DEFAULT: number = 400;

export const PARTICLE_EFFECT_COUNT: number = 3;

/**
 * Keyed by emote id. 0 means free, and every emote is listed here explicitly, free ones
 * included: an id missing from the map falls back to `default`, so a new emote cannot become
 * free (or sell cheap) by omission. emotes.test.ts fails if an id has no entry.
 */
export const EMOTE_PRICE_CREDITS: Readonly<Record<number, number>> = {
  0: 0,
  1: 0,
  2: 0,
  3: 0,
  4: 0,
  5: 0,
  6: 50,
  7: 50,
  8: 50,
};
export const EMOTE_PRICE_CREDITS_DEFAULT: number = 400;

export const EMOTE_COUNT: number = 9;

export const QUEST_REWARD_CREDITS: number = 10;

/** Planets owned to complete the conquer-planet quest: the home planet plus one taken. */
export const QUEST_CONQUER_PLANET_COUNT: number = 2;

/**
 * Planets owned to complete the expand quest. The starter cluster guarantees enough neutrals
 * within reach for this.
 */
export const QUEST_EXPAND_PLANET_COUNT: number = 5;

export const QUEST_UPGRADE_PLANET_LEVEL: number = 2;

export const REFERRAL_REWARD_CREDITS: number = 100;

export const REFERRAL_QUALIFY_TOTAL_ENERGY: number = 1000;

/**
 * Times REFERRAL_REWARD_CREDITS an invite pays when the invitee joined through the link during
 * a REFERRAL_CAMPAIGNS window. Stored on the referral when it is recorded, so retuning it
 * never changes invites already made.
 */
export const REFERRAL_CAMPAIGN_MULTIPLIER: number = 2;

/**
 * Double-invite campaigns on fixed dates: an invitee who joins through a link while one runs
 * pays the referrer REFERRAL_CAMPAIGN_MULTIPLIER times the reward once they qualify, even if
 * that is after it ends. Same shape as FIXED_SALES, without bonus_pct: exactly one of `yearly`
 * (MM-DDTHH:mm) or `at` (ISO UTC), duration_hours at most 720, id a lowercase slug.
 */
export const REFERRAL_FIXED_CAMPAIGNS = [
  {
    "id": "valentines",
    "yearly": "02-14T00:00",
    "duration_hours": 72
  },
  {
    "id": "friendship-day",
    "yearly": "07-30T00:00",
    "duration_hours": 72
  }
] as const;

/**
 * Random double-invite events, one candidate per cycle like IRREGULAR_SALE. It keeps
 * min_gap_days from every pack sale and every fixed campaign: when the hashed start would not,
 * the next of `attempts` starts is tried, and only if none fits is the cycle skipped. `salt`
 * makes it pick different starts than the sale on the same cycle.
 */
export const REFERRAL_IRREGULAR_CAMPAIGN = {
  "enabled": true,
  "anchor": "2026-10-05T00:00Z",
  "cycle_days": 28,
  "duration_hours": 48,
  "min_gap_days": 3,
  "salt": 1,
  "attempts": 8
} as const;

export const REFERRAL_CODE_LEN: number = 6;

/** No I, O, 0 or 1: a code gets read aloud and retyped. */
export const REFERRAL_CODE_ALPHABET: string = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const METEORITE_REWARD_CREDITS: number = 1;

export const METEORITE_LIFETIME_MINUTES: number = 60;

export const METEORITE_SPAWN_INTERVAL_MINUTES: number = 20;

// ── creditPacks ─────────────────────────────────────────────────────────────────────

/**
 * Credit packs sold for real money through Stripe, and the bonus-credit sales on them. The
 * Express server sells the packs and writes the credits to grant into the Checkout session,
 * and grant_credits never needs to know why the number is what it is. The sale windows are
 * also read by server/spacetimedb/src/promo.rs, because random invite campaigns keep their
 * distance from sales; CREDIT_PACK_CREDITS and bonus_pct are TypeScript only. All times are
 * UTC. At most one sale is active at a time; a fixed sale takes precedence, and an irregular
 * sale that would overlap one, or come within min_gap_days of one, is dropped.
 * client/src/packSale.ts parses and validates all of this once at load and throws on anything
 * inconsistent, including two fixed sales that overlap.
 */

/**
 * One pack per amount. Each needs a STRIPE_PRICE_ID_<amount> env var on the server, and every
 * sale's bonus_pct must name every pack.
 */
export const CREDIT_PACK_CREDITS: readonly number[] = [100, 200, 500];

/**
 * One candidate sale per cycle of cycle_days, starting from anchor. Its start inside the cycle
 * is a hash of the cycle number, so the gaps between sales vary. duration_hours is the share
 * of each cycle on sale. bonus_pct is extra credits per pack, in percent of the pack.
 */
export const IRREGULAR_SALE = {
  "enabled": true,
  "anchor": "2026-10-05T00:00Z",
  "cycle_days": 28,
  "duration_hours": 48,
  "min_gap_days": 3,
  "bonus_pct": {
    "100": 10,
    "200": 15,
    "500": 25
  }
} as const;

/**
 * Each entry has exactly one of `yearly` (MM-DDTHH:mm, every year) or `at` (one ISO UTC
 * start). A yearly window may cross New Year. `id` is a stable slug: it names the sale in the
 * Stripe metadata, and every id needs a sale.name.<id> entry in each i18n catalogue.
 */
export const FIXED_SALES = [
  {
    "id": "christmas",
    "yearly": "12-24T00:00",
    "duration_hours": 72,
    "bonus_pct": {
      "100": 20,
      "200": 30,
      "500": 50
    }
  },
  {
    "id": "black-friday-2026",
    "at": "2026-11-27T00:00Z",
    "duration_hours": 96,
    "bonus_pct": {
      "100": 15,
      "200": 25,
      "500": 40
    }
  }
] as const;

// ── commandCenter ─────────────────────────────────────────────────────────────────────

/** The CPU pool, the query limits, and the per-transaction batch sizes. */

export const CPU_MAX: number = 30000;

/**
 * CPU per changed body whose target another player owns (not the caller, not a clan ally): a
 * picked enemy planet or sun, the nearest planet of a named player, or a black hole held by
 * someone else. Replaces the action's own price when higher. Sized so a full pool reaches as
 * many enemy bodies as it did before the pool was tripled.
 */
export const CPU_HOSTILE_TARGET_COST: number = 180;

/** CPU_REGEN_INTERVAL_MS is a minute divided by this, derived in code on both sides. */
export const CPU_REGEN_PER_MIN: number = 120;

export const MAX_FILTERS: number = 8;

export const MAX_PRESETS: number = 10;

export const MAX_PRESET_NAME: number = 24;

/**
 * Tech levels one player may have lined up in the research queue, a Command Center perk. Each
 * entry is one level; the same tech may appear more than once.
 */
export const RESEARCH_QUEUE_MAX: number = 10;

export const COMMAND_PERCENT_MIN: number = 1;

export const COMMAND_PERCENT_MAX: number = 100;

export const PREVIEW_SCAN_LIMIT: number = 20000;

export const COMMAND_BATCH_SIZE: number = 200;

/**
 * Gap before the next Command Center slice, measured from the start of the current one. A
 * slice runs ~50 ms on the single reducer thread, so 50 ms meant back-to-back slices that held
 * it ~95% busy.
 */
export const COMMAND_CONTINUATION_DELAY_MS: number = 200;

/**
 * Bodies one bulk reducer call may carry. Matches COMMAND_BATCH_SIZE, the write budget a
 * Command Center slice already runs at.
 */
export const BULK_MAX_BODIES: number = 200;

/**
 * Shortest interval a preset may run on. Every fire walks the owner's bodies to price the
 * command, so this bounds how often a large empire is scanned.
 */
export const SCHEDULE_MIN_MINUTES: number = 15;

/** One day. */
export const SCHEDULE_MAX_MINUTES: number = 1440;

/**
 * CPU one check of a watch (a preset whose action is `notify`) costs, whatever it matches. A
 * check writes nothing to the bodies it counts, so it is priced per run rather than per body.
 */
export const WATCH_CPU_COST: number = 10;

/**
 * After a watch alerts it stays silent for this long. It alerts only when its condition goes
 * from false to true, and only outside this window; a rise inside the window is swallowed, not
 * delayed.
 */
export const WATCH_DEDUP_MINUTES: number = 360;

/**
 * Gap between the first event that arms a trigger and its run. Gathers a burst of arrivals
 * into one run, and keeps the bulk command out of the combat reducer that wrote the event.
 */
export const TRIGGER_DELAY_MS: number = 3000;

/** After a trigger fires it ignores its events for this long, whatever the run did. */
export const TRIGGER_COOLDOWN_MINUTES: number = 15;

/**
 * Watch emails one player may be sent per UTC day, across all their watches. Past it the alert
 * still writes its log line; only the mail is dropped.
 */
export const WATCH_EMAIL_MAX_PER_DAY: number = 4;

/**
 * Largest match count a watch may wait for. Well under COMMAND_PREVIEW_SCAN_LIMIT, so a check
 * that stops counting at the threshold never has to report a lower bound.
 */
export const WATCH_THRESHOLD_MAX: number = 1000;

// ── social ─────────────────────────────────────────────────────────────────────

/**
 * Log retention, chat, clan name, username and body name length, clan size, push device caps,
 * how long emotes last, and the per-address cap on new guest accounts.
 */

export const MAX_LOGS_PER_PLAYER: number = 50;

/**
 * A repeated attack, support or incoming swarm from the same player on the same body merges
 * into the existing unread log entry if that entry's latest event is younger than this. 15
 * minutes.
 */
export const LOG_GROUP_WINDOW_MS: number = 900000;

export const MAX_CHAT_MESSAGE_LENGTH: number = 200;

/**
 * Chat messages one account may send back to back, global and clan chat combined, before the
 * chat cooldown applies.
 */
export const CHAT_BURST_MAX: number = 5;

/** Milliseconds per chat message regained after the burst is spent. */
export const CHAT_REGEN_MS: number = 3000;

/**
 * A message identical to the sender's previous one is refused within this many milliseconds of
 * it.
 */
export const CHAT_DUPLICATE_WINDOW_MS: number = 30000;

export const MAX_CLAN_NAME_LENGTH: number = 20;

export const MAX_USERNAME_LENGTH: number = 24;

/** Characters in the name an owner gives a planet, sun, base or black hole. */
export const MAX_BODY_NAME_LENGTH: number = 24;

export const MAX_CLAN_MEMBERS: number = 10;

/**
 * How long a cancelled non-aggression pact keeps binding both clans. A player who leaves a
 * clan stays bound by its pacts this long. Joining gives immediate protection after checking
 * for swarms in flight.
 */
export const CLAN_NAP_NOTICE_HOURS: number = 24;

/**
 * Offer and withdrawal log entries allowed per recipient before repeated notifications are
 * suppressed.
 */
export const CLAN_NAP_NOTIFICATION_BURST: number = 2;

/**
 * Milliseconds per unsolicited pact notification regained. Does not restrict pact actions or
 * logs for accepted and cancelled pacts.
 */
export const CLAN_NAP_NOTIFICATION_REGEN_MS: number = 300000;

export const EMOTE_LIFETIME_MINUTES: number = 5;

/** How long a clan marker (Attack, Defend, Supply) stays on a body before it expires. */
export const CLAN_MARKER_LIFETIME_MINUTES: number = 60;

/**
 * Clan markers one player may have up at once. Replacing their own marker on a body does not
 * count.
 */
export const CLAN_MARKER_MAX_ACTIVE_PER_PLAYER: number = 5;

/**
 * Emotes one player may have showing at once. Replacing the emote on a body that already
 * carries one does not count. Bounds the emote table, which every client subscribes to in
 * full.
 */
export const EMOTE_MAX_ACTIVE_PER_PLAYER: number = 10;

/**
 * Devices one account may have registered for push at once. Registering past this evicts the
 * account's oldest. Enforced in register_push_subscription, because the Express cache is
 * rebuilt from the table and a cap held only there would be erased by the next refresh.
 */
export const MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER: number = 10;

/**
 * Longest push-service endpoint accepted, in ASCII characters. The longest real ones are WNS
 * channel URIs at roughly 500; FCM is ~200, Mozilla ~260, Apple ~380. Double the worst
 * observed, and a hundredth of the 100 kB JSON body limit.
 */
export const MAX_PUSH_ENDPOINT_LENGTH: number = 1024;

/**
 * New guest accounts one client address (an IPv4 address or an IPv6 /64) may create per
 * 24-hour window (opened by its first creation) while the browser check is enforced. Verified
 * accounts are exempt, like the one-guest-per-device cap. Enforced in play_as_guest from the
 * address key Express attaches to the attestation.
 */
export const GUEST_CREATIONS_PER_IP_PER_DAY: number = 3;

// ── moderation ─────────────────────────────────────────────────────────────────────

/**
 * Moderator limits. One moderator may act alone up to the solo limits; anything past them
 * needs a second moderator to approve a proposal.
 */

/** Longest ban or mute one moderator may issue alone. Longer ones need a second moderator. */
export const MOD_SOLO_BAN_MAX_HOURS: number = 24;

/**
 * Longest timed ban or mute, even with a second moderator. Past this the only option is
 * removal.
 */
export const MOD_BAN_MAX_DAYS: number = 30;

/**
 * Warnings, name resets, deleted messages, mutes and bans one moderator may issue alone in any
 * rolling 24 hours. Past it, each one needs a second moderator.
 */
export const MOD_SOLO_SANCTIONS_PER_DAY: number = 20;

/** Automation resets one moderator may issue alone in any rolling 24 hours. */
export const MOD_SOLO_RESETS_PER_DAY: number = 10;

/** How long a proposal waits for a second moderator before it is dropped. */
export const MOD_PROPOSAL_EXPIRY_HOURS: number = 48;

/** Characters in a moderation reason, a warning or the text of a report. */
export const MOD_REASON_MAX_LENGTH: number = 300;

/** Reports one player may file in 24 hours, counted from their first report in the window. */
export const MOD_REPORTS_PER_DAY: number = 5;

/** A report no moderator has acted on or dismissed is dropped after this many days. */
export const MOD_REPORT_EXPIRY_DAYS: number = 7;

// ── modAction ─────────────────────────────────────────────────────────────────────

/**
 * What a moderator action does. Stored on the moderation log and on proposals. Wire format:
 * never renumber, only append.
 */

export const MOD_WARN: number = 0;
export const MOD_DELETE_CHAT: number = 1;
export const MOD_RESET_NAME: number = 2;
export const MOD_MUTE: number = 3;
export const MOD_UNMUTE: number = 4;
export const MOD_BAN: number = 5;
export const MOD_LIFT_BAN: number = 6;
export const MOD_RESET_AUTOMATIONS: number = 7;
export const MOD_REMOVE: number = 8;
export const MOD_GRANT: number = 9;
export const MOD_REVOKE: number = 10;
export const MOD_DISMISS_REPORTS: number = 11;

// ── rateBucket ─────────────────────────────────────────────────────────────────────

/**
 * Which per-account rate bucket a player_rate_meter row is. Wire format: never renumber, only
 * append.
 */

export const RATE_BUCKET_SMALL_SEND: number = 0;
export const RATE_BUCKET_SMALL_SWARM: number = 1;
export const RATE_BUCKET_NAP_NOTIFICATION: number = 2;
export const RATE_BUCKET_HELD_SEND: number = 3;

// ── reportCategory ─────────────────────────────────────────────────────────────────────

/**
 * Why a player reported another. Stored on the report. Wire format: never renumber, only
 * append.
 */

export const REPORT_CHEATING: number = 0;
export const REPORT_CHAT: number = 1;
export const REPORT_NAME: number = 2;
export const REPORT_GRIEFING: number = 3;
export const REPORT_OTHER: number = 4;
export const REPORT_AUTOMATIC: number = 5;

// ── boost ─────────────────────────────────────────────────────────────────────

/**
 * Temporary boosts bought with credits. One row per (player, kind) in `player_boost`; buying
 * again while one is active extends it by another period and never raises the multiplier. A
 * new kind is one more member here plus the code that applies its multiplier and states its
 * prerequisite in `buy_boost`. Wire format: never renumber, only append.
 */

export const BOOST_CPU_REGEN: number = 0;

/**
 * Every boost kind for sale, mirroring `BOOSTS` in balance.rs. `multiplierPct` is in percent
 * of the unboosted rate.
 */
export const BOOSTS: ReadonlyArray<{ kind: number; priceCredits: number; hours: number; multiplierPct: number }> = [
  { kind: 0, priceCredits: 20, hours: 24, multiplierPct: 200 },
];

// ── scheduleStatus ─────────────────────────────────────────────────────────────────────

/**
 * What the last fire of a scheduled Command Center preset did. Written by the server onto the
 * preset row and read back by the panel. Wire format: never renumber, only append.
 */

export const SCHEDULE_STATUS_NEVER: number = 0;
export const SCHEDULE_STATUS_RAN: number = 1;
export const SCHEDULE_STATUS_NO_CPU: number = 2;
export const SCHEDULE_STATUS_RENT_LAPSED: number = 3;
export const SCHEDULE_STATUS_BUSY: number = 4;
export const SCHEDULE_STATUS_INVALID: number = 5;
export const SCHEDULE_STATUS_PARTIAL: number = 6;
export const SCHEDULE_STATUS_NO_TARGET: number = 7;

// ── commandTrigger ─────────────────────────────────────────────────────────────────────

/**
 * The event a Command Center preset can run on instead of a timer. Mapped from the log type
 * that records the event in `trigger_kind_for_log`. Wire format: never renumber, only append.
 */

export const TRIGGER_NONE: number = 0;
export const TRIGGER_PLANET_INCOMING: number = 1;
export const TRIGGER_PLANET_ATTACKED: number = 2;
export const TRIGGER_PLANET_LOST: number = 3;
export const TRIGGER_SUN_INCOMING: number = 4;
export const TRIGGER_SUN_ATTACKED: number = 5;

// ── subject ─────────────────────────────────────────────────────────────────────

/** What a Command Center query runs over. */

export const SUBJECT_PLANET: number = 0;
export const SUBJECT_SUN: number = 1;
export const SUBJECT_BLACK_HOLE: number = 2;
export const SUBJECT_BASE: number = 3;

// ── filter ─────────────────────────────────────────────────────────────────────

/** Command Center filter ops. Wire format: never renumber, only append. */

export const F_PROBES_GT: number = 0;
export const F_PROBES_LT: number = 1;
export const F_IN_GALAXY: number = 2;
export const F_WITHIN_RADIUS: number = 3;
export const F_LEVEL_GT: number = 10;
export const F_LEVEL_LT: number = 11;
export const F_LEVEL_EQ: number = 12;
export const F_MAX_LEVEL: number = 13;
export const F_NOT_MAX_LEVEL: number = 14;
export const F_CAN_UPGRADE: number = 15;
export const F_HAS_UPGRADE_AUTO: number = 16;
export const F_NO_UPGRADE_AUTO: number = 17;
export const F_NEAR_FRIENDLY_SUN: number = 18;
export const F_NOT_NEAR_FRIENDLY_SUN: number = 19;
export const F_HAS_ATTACK_AUTO: number = 20;
export const F_NO_ATTACK_AUTO: number = 21;
export const F_AUTO_TARGETS_SAME_TIER: number = 22;
export const F_AUTO_TARGETS_UPPER_TIER: number = 23;
export const F_AUTO_THRESHOLD_GT: number = 24;
export const F_AUTO_THRESHOLD_LT: number = 25;
export const F_NO_AUTOMATION: number = 26;
export const F_UNDER_ATTACK: number = 27;
export const F_PLANETS_IN_RADIUS_GT: number = 28;
export const F_OWNER_MINE: number = 40;
export const F_OWNER_NEUTRAL: number = 41;
export const F_OWNER_HOSTILE: number = 42;
export const F_COLLAPSE_READY: number = 43;
export const F_SUN_CONTROL_GTE: number = 44;
export const F_NEAR_TRIGGER: number = 45;

// ── action ─────────────────────────────────────────────────────────────────────

/**
 * Command Center action ops and their CPU price per changed body. Wire format: never renumber,
 * only append. Upkeep and moving probes between your own bodies cost 1, resolving an unclaimed
 * target is expansion (20 for a planet, 30 for a sun), and any change aimed at a body another
 * player owns costs CPU_HOSTILE_TARGET_COST instead, whatever the action, so the Command
 * Center never makes attacking cheaper than it is by hand. `notify` is priced per check by
 * WATCH_CPU_COST instead, so its per-body price is 0. An action with no `cpu` is one the
 * server never runs; it still needs an op, because a saved preset puts every action on the
 * wire.
 */

export const A_SET_UPGRADE_AUTO: number = 0;
export const A_CLEAR_UPGRADE_AUTO: number = 1;
export const A_UPGRADE_ONCE: number = 2;
export const A_UPGRADE_MAX: number = 3;
export const A_CLEAR_ATTACK_AUTO: number = 4;
export const A_RELAY_NEAREST_SUN: number = 5;
export const A_RELAY_PICKED_TARGET: number = 6;
export const A_SEND_NEAREST_SUN: number = 7;
export const A_SEND_PICKED_TARGET: number = 8;
export const A_SEND_NEAREST_NEUTRAL_PLANET: number = 9;
export const A_SEND_NEAREST_NEUTRAL_SUN: number = 10;
export const A_SEND_NEAREST_PLAYER_PLANET: number = 11;
export const A_RELAY_BLACK_HOLE: number = 20;
export const A_RELAY_PICKED_SUN: number = 21;
export const A_CLEAR_RELAY: number = 22;
export const A_SEND_BLACK_HOLE: number = 23;
export const A_SEND_PICKED_SUN: number = 24;
export const A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN: number = 25;
export const A_UPGRADE_BASE_ONCE: number = 30;
export const A_UPGRADE_BASE_MAX: number = 31;
export const A_SEND_TRIGGER_TARGET: number = 12;
export const A_NOTIFY: number = 40;
export const A_SELECT_ON_MAP: number = 60;

/**
 * CPU one body costs, keyed by the action id the registry uses. Absent means the action never
 * reaches the server.
 */
export const ACTION_CPU_COST: Readonly<Record<string, number>> = {
  set_upgrade_auto: 1,
  clear_upgrade_auto: 1,
  upgrade_once: 1,
  upgrade_max: 1,
  clear_attack_auto: 1,
  relay_nearest_sun: 1,
  relay_picked_target: 1,
  send_nearest_sun: 1,
  send_picked_target: 1,
  send_nearest_neutral_planet: 20,
  send_nearest_neutral_sun: 30,
  send_nearest_player_planet: 180,
  relay_black_hole: 1,
  relay_picked_sun: 1,
  clear_relay: 1,
  send_black_hole: 1,
  send_picked_sun: 1,
  send_nearest_neutral_sun_from_sun: 30,
  upgrade_base_once: 1,
  upgrade_base_max: 1,
  send_trigger_target: 1,
  notify: 0,
};

// ── bulkKind ─────────────────────────────────────────────────────────────────────

/**
 * The six (source, target) pairings a bulk reducer takes on the wire. Wire format: never
 * renumber, only append.
 */

export const BULK_KIND_PLANET_PLANET: number = 0;
export const BULK_KIND_PLANET_SUN: number = 1;
export const BULK_KIND_SUN_SUN: number = 2;
export const BULK_KIND_SUN_BLACK_HOLE: number = 3;
export const BULK_KIND_PLANET_BASE: number = 4;
export const BULK_KIND_PLANET_COMET: number = 5;

// ── giftKind ─────────────────────────────────────────────────────────────────────

/** The body kinds `give_bodies` takes on the wire. */

export const GIFT_KIND_PLANET: number = 0;
export const GIFT_KIND_SUN: number = 1;
export const GIFT_KIND_BLACK_HOLE: number = 2;
export const GIFT_KIND_BASE: number = 3;

// ── quest ─────────────────────────────────────────────────────────────────────

/** Tutorial quest kinds, stored on `player_quest.quest_kind`. */

export const QUEST_CONQUER_PLANET: number = 0;
export const QUEST_UPGRADE_PLANET: number = 1;
export const QUEST_CONQUER_SUN: number = 2;
export const QUEST_EXPAND: number = 3;
export const QUEST_GATHER: number = 4;

// ── clanRole ─────────────────────────────────────────────────────────────────────

/** Clan member roles. The owner is identified by `Clan.leader`, not by a role. */

export const CLAN_ROLE_MEMBER: number = 0;
export const CLAN_ROLE_LEADER: number = 1;

// ── logType ─────────────────────────────────────────────────────────────────────

/** Log row types. Stored as strings, so a rename is a silent blank row on one side. */

export const LOG_TYPE_ATTACKED: string = "attacked";
export const LOG_TYPE_CONQUERED: string = "conquered";
export const LOG_TYPE_LOST: string = "lost";
export const LOG_TYPE_SUPPORTED: string = "supported";
export const LOG_TYPE_INCOMING: string = "incoming";
export const LOG_TYPE_SUN_ATTACKED: string = "sun_attacked";
export const LOG_TYPE_SUN_CONQUERED: string = "sun_conquered";
export const LOG_TYPE_SUN_LOST: string = "sun_lost";
export const LOG_TYPE_SUN_SUPPORTED: string = "sun_supported";
export const LOG_TYPE_SUN_INCOMING: string = "sun_incoming";
export const LOG_TYPE_BH_ATTACKED: string = "bh_attacked";
export const LOG_TYPE_BH_CONQUERED: string = "bh_conquered";
export const LOG_TYPE_BH_LOST: string = "bh_lost";
export const LOG_TYPE_BH_SUPPORTED: string = "bh_supported";
export const LOG_TYPE_BH_INCOMING: string = "bh_incoming";
export const LOG_TYPE_BH_UNSTABLE: string = "bh_unstable";
export const LOG_TYPE_BH_COLLAPSED: string = "bh_collapsed";
export const LOG_TYPE_CLAN_INVITE: string = "clan_invite";
export const LOG_TYPE_CLAN_JOINED: string = "clan_joined";
export const LOG_TYPE_CLAN_KICKED: string = "clan_kicked";
export const LOG_TYPE_COMMAND: string = "command";
export const LOG_TYPE_METEORITE: string = "meteorite";
export const LOG_TYPE_REFERRAL: string = "referral";
export const LOG_TYPE_GAVE: string = "gave";
export const LOG_TYPE_RECEIVED: string = "received";
export const LOG_TYPE_BASE_RAISED: string = "base_raised";
export const LOG_TYPE_BASE_LOST: string = "base_lost";
export const LOG_TYPE_BASE_EXPIRED: string = "base_expired";
export const LOG_TYPE_BASE_MODULE: string = "base_module";
export const LOG_TYPE_CLAN_MARKER: string = "clan_marker";
export const LOG_TYPE_CLAN_NAP: string = "clan_nap";
export const LOG_TYPE_TECH_REFUND: string = "tech_refund";
export const LOG_TYPE_WATCH: string = "watch";
