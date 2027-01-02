//! @generated from shared/balance.json — do not edit by hand.
//!
//! Run `UPDATE_FIXTURES=1 cargo test` after editing that file. `balance_rs_is_current`
//! fails while this file is stale, and the same JSON generates the TypeScript mirror in
//! client/src/balance.generated.ts, so the two cannot drift.
//!
//! Most values are consumed through the aliases in lib.rs, which is where their
//! documentation lives.
#![allow(dead_code)]

use crate::promo::{FixedPromo, IrregularPromo, PromoStart};

// ── galaxy ────────────────────────────────────────────────────────────────
//
// Galaxy geometry, the spawn ring, the border-toll decay, and the age at which a galaxy's
// black hole turns unstable.

pub const GALAXY_RADIUS: i32 = 256;
/// Empty gap in grid units between two galaxy disks, one galaxy diameter of void.
/// GALAXY_MIN_SEPARATION = 2 * GALAXY_RADIUS + this, derived in code on both sides.
pub const GALAXY_MARGIN: i32 = 512;
/// 1/sqrt(2) makes the spawn ring exactly half the disk area.
pub const GALAXY_SPAWN_MIN_RADIUS_FRAC: f64 = std::f64::consts::FRAC_1_SQRT_2;
/// The _MS value both sides use is this times a day, derived in code.
pub const GALAXY_GRACE_PERIOD_DAYS: u64 = 3;
pub const SUN_RADIUS: i32 = 8;
/// How fast the border toll falls once grace ends: 100% at the moment grace lifts, down by this
/// many points per day, floored at 0 (GALAXY_GRACE_PERIOD_DAYS + 100/this many days after
/// creation).
pub const BORDER_TOLL_DECAY_PCT_PER_DAY: u32 = 10;
pub const UNREACHABLE_LOSS_PCT: u32 = 100;
pub const PLANET_CLAIM_WEIGHT: u64 = 1;
pub const SUN_CLAIM_WEIGHT: u64 = 100;
/// How much each body counts toward a galaxy's claimed share, which sets spawn occupancy.
/// Independent of SUPERPROBE_COST/MEGAPROBE_COST: chaining those would put a black hole at
/// 10000.
pub const BLACK_HOLE_CLAIM_WEIGHT: u64 = 100000;
/// Galaxy ages (days) the wiki's toll table has a row for. The loss column is an output of the
/// decay, not a leaf: see shared/fixtures/border-toll.json.
pub const BORDER_TOLL_WIKI_DAYS: [u32; 6] = [3, 4, 6, 8, 11, 13];
/// Galaxy age at which its black hole turns unstable and starts eating its own megaprobe
/// garrison. Must stay above GALAXY_GRACE_PERIOD_DAYS + 100/BORDER_TOLL_DECAY_PCT_PER_DAY: the
/// countdown only shows once the toll has bottomed out. The _MS value both sides use is this
/// times a day, derived in code.
pub const BLACK_HOLE_INSTABILITY_DAYS: u64 = 14;
/// Megaprobes an unstable black hole eats per day at the moment instability begins.
pub const BLACK_HOLE_CONSUMPTION_START_PER_DAY: u64 = 1;
/// How often that rate doubles. The one dial on how long a galaxy lives: at 24 hours a galaxy
/// nobody garrisons dies at BLACK_HOLE_INSTABILITY_DAYS and one held by an active player dies
/// around day 26-31, whatever they produce. 18 pulls the average to 25 days, 30 pushes it to
/// 32, 48 to 44.
pub const BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS: u64 = 24;
/// Planets a galaxy's disk holds, near enough. An expectation over the generation density field
/// (galaxy_density and the constants it reads), not a target anyone set, so nothing derives
/// from it at runtime: it exists so `full_disk_lifetime_days` can answer how long a galaxy
/// lasts when it is played perfectly, which is the one figure that says whether
/// BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS is tuned.
pub const GALAXY_DISK_PLANET_ESTIMATE: u32 = 7400;
/// Days-unstable the wiki's consumption table has a row for. The rate and total columns are
/// outputs of the curve, not leaves: see shared/fixtures/black-hole-instability.json.
pub const BLACK_HOLE_INSTABILITY_WIKI_DAYS: [u32; 7] = [0, 1, 3, 5, 7, 10, 13];
pub const NEUTRAL_PROBE_RIM_MIN: u32 = 1;
pub const NEUTRAL_PROBE_RIM_MAX: u32 = 5;
pub const NEUTRAL_PROBE_CORE_MIN: u32 = 200;
pub const NEUTRAL_PROBE_CORE_MAX: u32 = 1000;

// ── progression ───────────────────────────────────────────────────────────
//
// Planet levels, production, and the coefficients of the upgrade and tech curves.

pub const MAX_LEVEL: u32 = 10;
pub const PROBE_PRODUCTION_INTERVAL_MS: u64 = 60000;
/// Probes to upgrade a planet are this times the level squared. Separate leaf from the tech
/// curve's coefficient below: same number today, different currency.
pub const PLANET_UPGRADE_COST_PER_LEVEL: u32 = 100;
pub const MAX_UPGRADE_LEVEL: u32 = 100;
pub const UPGRADE_COST_PER_LEVEL: u64 = 100;
/// Level a parent tech must reach before a child's first level can be bought, by kind of edge:
/// [0] a chain start off Construction, [1] the next step along a chain, [2] the third base-line
/// step, [3] a field effect. The tree's edges are structure and live in code on both sides;
/// only these numbers are tuned.
pub const TECH_NEED_LEVELS: [u32; 4] = [10, 20, 30, 40];
pub const TECH_VELOCITY_PER_LEVEL: f64 = 0.0025;
pub const TECH_CONSTRUCTION_PER_LEVEL: f64 = 0.0025;
pub const TECH_DEFENCE_PER_LEVEL: f64 = 0.0025;
/// Deliberately the same as TECH_DEFENCE_PER_LEVEL, not derived from it: Assault multiplies the
/// attacker where Defence multiplies the defender, so a maxed attacker and a maxed defender
/// cancel exactly. Two leaves because retuning one side is the whole point of having both.
pub const TECH_ASSAULT_PER_LEVEL: f64 = 0.0025;
pub const TECH_TOUGHNESS_PER_LEVEL: f64 = 0.0025;
/// Salvage is Toughness on the attacking side: the share of what the winner lost that comes
/// back to the garrison. Same value, but a separate leaf because the two are not equally strong
/// at it: Toughness pays out only when you are attacked and hold, Salvage on every capture,
/// which is the main loop.
pub const TECH_SALVAGE_PER_LEVEL: f64 = 0.0025;
pub const TECH_CONVERSION_PER_LEVEL: f64 = 0.0025;
/// Share off a planet level's price in probes, per level, so at level 100 a level costs three
/// quarters. Distinct from PLANET_UPGRADE_COST_PER_LEVEL, which sets the curve this discounts.
pub const TECH_TERRAFORMING_PER_LEVEL: f64 = 0.0025;
/// Share of a galaxy's border toll a launch stops paying, per level, so at level 100 a crossing
/// costs three quarters of what it did. Never applies to a toll of UNREACHABLE_LOSS_PCT: that
/// value means closed, not expensive.
pub const TECH_NAVIGATION_PER_LEVEL: f64 = 0.0025;
/// Base tech. Share added to the energy the owner's bases pay, per level.
pub const TECH_REFINING_PER_LEVEL: f64 = 0.0025;
/// Base tech. Swarms launched from the owner's bases count 1 + this times the level in combat.
pub const TECH_BOMBARD_PER_LEVEL: f64 = 0.0025;
/// Base tech. The owner's base garrisons count 1 + this times the level when defending, on top
/// of the defence line.
pub const TECH_RAMPARTS_PER_LEVEL: f64 = 0.0025;
/// Base tech. Swarms launched from the owner's bases fly 1 + this times the level faster.
pub const TECH_EXPRESS_PER_LEVEL: f64 = 0.0025;
/// A field effect's value at one base is 1 + this times the owner's level (a hinderer uses the
/// inverse).
pub const FIELD_EFFECT_PER_LEVEL: f64 = 0.005;
/// A tech step costs the quadratic step at its level times this, by where the tech sits in the
/// tree: [0] Construction, the root; [1] the first tech of a chain; [2] the second; [3] the
/// chain's base tech. Each must be a multiple of 0.25, so every price stays a whole number.
pub const TECH_COST_MULT_BY_DEPTH: [f64; 4] = [0.25, 0.5, 1.0, 4.0];
/// A helper field effect's step costs this many times the quadratic step at its level. A
/// multiple of 0.25.
pub const FIELD_HELPER_COST_MULT: f64 = 20.0;
/// A hinderer field effect's step costs this many times the quadratic step at its level. A
/// multiple of 0.25.
pub const FIELD_HINDERER_COST_MULT: f64 = 40.0;
/// Floor on the product of tech and field-effect multipliers for each of production rate,
/// attack, defense and swarm speed. Base lines apply outside it.
pub const TECH_MULT_CAP_LO: f64 = 0.5;
/// Ceiling on the same product; see TECH_MULT_CAP_LO.
pub const TECH_MULT_CAP_HI: f64 = 2.0;
/// Superprobes to upgrade a base are this times the level squared. A separate leaf from
/// PLANET_UPGRADE_COST_PER_LEVEL: same number today, different currency, which is what makes it
/// a hundred times the real cost. Raising a base is free, so this ladder is the whole price of
/// a base's better yield.
pub const BASE_UPGRADE_COST_PER_LEVEL: u32 = 100;
/// LEGACY BASES ONLY: a base raised before modules, until its owner builds its first module.
/// Energy it pays per minute per level, before the level bonus. Upkeep is the level, so on its
/// own this is one superprobe burned for one energy paid; BASE_ENERGY_LEVEL_DIVISOR is what
/// makes higher levels pay more per superprobe.
pub const BASE_ENERGY_PER_LEVEL: u32 = 1;
/// LEGACY BASES ONLY. A legacy base pays level * BASE_ENERGY_PER_LEVEL * (DIVISOR + level) /
/// DIVISOR energy per minute, floored, against an upkeep of its level: at 10 a level-10 base
/// pays 20 for the 10 it burns, and levels 1 to 3 still pay 1:1. Lower is a steeper reward for
/// upgrading. Must be nonzero.
pub const BASE_ENERGY_LEVEL_DIVISOR: u32 = 10;
/// Hours an owned base may sit empty (raised and never supplied, or run dry) before it is
/// removed. Resupplying restarts the clock. This is what frees the one-empty-base slot when the
/// base is too far away to supply.
pub const BASE_DORMANT_EXPIRY_HOURS: u64 = 24;
/// LEGACY BASES ONLY. Grid units a legacy base's tech gate reaches, per level: at 1 a level-10
/// base reaches 10. Inside it a base does exactly what a sun does. MAX_BASE_RADIUS is the
/// larger of this times MAX_LEVEL and the last RADIUS_STEP_RADIUS, and it is the width of the
/// index band every bases_in_radius scan opens on pos_near_friendly_sun, the module's hottest
/// predicate. Raising either widens that scan on every launch, arrival and reschedule in the
/// game, not just the radius a player sees.
pub const BASE_RADIUS_PER_LEVEL: i32 = 1;
/// Base module slots each step of the energy line (Refinery, Generator, Reactor) occupies in
/// total. A step replaces the one before it, so going up a step costs only the difference.
pub const ENERGY_STEP_SLOTS: [u32; 3] = [1, 2, 3];
/// Energy per minute a supplied base pays at each energy-line step. Paid only on minutes where
/// its upkeep (its level in superprobes) burned.
pub const ENERGY_STEP_PER_MIN: [u32; 3] = [3, 7, 15];
/// Slots for each radius-line step: Beacon, Array, Projector.
pub const RADIUS_STEP_SLOTS: [u32; 3] = [1, 2, 3];
/// Tech-gate radius in grid units at each radius-line step. The last entry is MAX_BASE_RADIUS,
/// 12 against the old 10: that widens the bases_in_radius band in pos_near_friendly_sun by 20%,
/// acceptable because bases are rare.
pub const RADIUS_STEP_RADIUS: [u32; 3] = [4, 8, 12];
/// Slots for each launch-line step: Shipyard (launches superprobes at suns and black holes),
/// Warp Gate (launches can jump through any friendly gate), Anchor (jumps exiting here lose
/// ANCHOR_JUMP_LOSS_PCT instead of WARP_GATE_LOSS_PCT).
pub const LAUNCH_STEP_SLOTS: [u32; 3] = [1, 2, 3];
/// Slots for each defence-line step: Bastion, Citadel, Fortress.
pub const DEFENCE_STEP_SLOTS: [u32; 3] = [1, 2, 3];
/// Percent the garrison counts for against attackers at each defence-line step. 100 is no
/// bonus.
pub const DEFENCE_STEP_PCT: [u32; 3] = [150, 200, 300];
/// Percent of a payload lost when it jumps from one Warp Gate to another. The rest leaves the
/// exit gate at once.
pub const WARP_GATE_LOSS_PCT: u32 = 50;
/// Percent lost instead of WARP_GATE_LOSS_PCT on a jump whose exit gate has an Anchor (the
/// launch line's third step).
pub const ANCHOR_JUMP_LOSS_PCT: u32 = 25;
/// Base slots a field effect occupies: [0] a helper (Habitat, Staging, Bunker, Accelerator),
/// [1] a hinderer (Siphon, Breach, Shield, Interdictor).
pub const FIELD_EFFECT_SLOTS: [u32; 2] = [2, 3];
/// Where several bases' field effects of one kind overlap, the bonuses are sorted largest first
/// and the i-th (from 0) counts this to the power i.
pub const FIELD_EFFECT_STACK_DECAY: f64 = 0.5;
pub const SWARM_SPEED_RIM: f64 = 4.0;
/// Speed at the core is RIM - RANGE, so it is not authored separately.
pub const SWARM_SPEED_RANGE: f64 = 3.75;

// ── combat ────────────────────────────────────────────────────────────────
//
// Tier conversion costs, the automation threshold bands, and the collapse gate.

pub const SUPERPROBE_COST: u32 = 100;
pub const MEGAPROBE_COST: u32 = 100;
pub const SUN_ATTACK_AUTO_THRESHOLD: u32 = 1;
/// A sun-to-sun send below this many super-probes counts as small. Higher than a sun relay's
/// floor because a manual send has no firing gap.
pub const SUN_SMALL_SEND_THRESHOLD: u32 = 10;
/// Small swarms one account may create from manual sends of any kind (single, multi-body,
/// Command Center) before more are held back. Running out only holds sends back; it never
/// pauses the account.
pub const SMALL_SWARM_ALLOWANCE: u32 = 300;
/// Milliseconds per small swarm regained in that allowance: 2 per second.
pub const SMALL_SWARM_REGEN_MS: u64 = 500;
/// Seconds containing a manual send held back by the small-swarm allowance that an account may
/// build up before the burst-rate lockout applies. Several calls in the same second count once,
/// so one selection split into 200-body calls counts once. Command Center sends do not count.
pub const HELD_SEND_BURST: u32 = 90;
/// Milliseconds per held-send second regained: someone who waits four seconds between sends
/// that get held never runs this dry. The two scripts seen in production held sends in 1877 and
/// 2511 seconds of one hour; the busiest other account in 379.
pub const HELD_SEND_REGEN_MS: u64 = 4000;
/// Points the held-send count holds again right after a lockout, so an account that resumes
/// sending into a held allowance is locked out again sooner than the first time.
pub const HELD_SEND_REFILL_AFTER_TRIP: u32 = 30;
/// How long all actions pause after the 1st, 2nd, 3rd, ... held-send lockout within
/// HELD_SEND_TRIP_DECAY_MS; the last step repeats. Of the 34 accounts in the production replay
/// that were not scripts, one tripped once and none twice.
pub const HELD_SEND_LOCKOUT_SECS: [u32; 4] = [30, 600, 3600, 14400];
/// Held-send lockouts within HELD_SEND_TRIP_DECAY_MS after which the account gets an automatic
/// moderator report and has to pass the browser check again.
pub const HELD_SEND_REPORT_TRIPS: u32 = 3;
/// A day. A held-send lockout older than this no longer counts towards the ladder or
/// HELD_SEND_REPORT_TRIPS.
pub const HELD_SEND_TRIP_DECAY_MS: u64 = 86400000;
/// Default only; players set their own within the MIN/MAX band.
pub const ATTACK_AUTOMATION_THRESHOLD: u32 = 1000;
pub const ATTACK_AUTOMATION_THRESHOLD_MIN: u32 = 100;
pub const ATTACK_AUTOMATION_THRESHOLD_MAX: u32 = 10000;
pub const TIERED_ATTACK_AUTOMATION_THRESHOLD_MIN: u32 = 100;
pub const TIERED_ATTACK_AUTOMATION_THRESHOLD_MAX: u32 = 10000;
pub const BLACK_HOLE_COLLAPSE_THRESHOLD: u32 = 1000;
pub const COLLAPSE_SUN_CONTROL_PCT: u32 = 100;
/// The shortest gap allowed between two firings of the same attack automation (a planet relay
/// or a sun relay). Bounds a burst of arrivals from chain-firing an automation faster than its
/// own threshold implies; upgrade automation has no such gap, since its cost already grows
/// faster than production does.
pub const AUTOMATION_MIN_FIRE_INTERVAL_MS: u64 = 60000;

// ── credits ───────────────────────────────────────────────────────────────
//
// What things cost in credits, and what the in-world sources pay.

pub const UPGRADE_RESET_COST_CREDITS: u64 = 500;
pub const TECH_REFUND_COST_CREDITS: u64 = 100;
pub const SET_COLOR_COST_CREDITS: u64 = 50;
pub const COMMAND_CENTER_COST_CREDITS: u64 = 200;
pub const COMMAND_CENTER_PERIOD_DAYS: u64 = 30;
pub const COMMAND_CENTER_DAY_COST_CREDITS: u64 = 10;
pub const COMMAND_CENTER_DAY_PERIOD_DAYS: u64 = 1;
pub const FEATURE_COMMAND_CENTER: u32 = 1;
/// Keyed by animation id; id 0 is free. An unknown id falls back to `default` so a new skin
/// cannot sell cheap by omission.
pub fn skin_price_credits(key: u8) -> u64 {
    match key {
        1 => 150,
        2 => 200,
        3 => 100,
        4 => 400,
        5 => 600,
        6 => 1000,
        _ => 400,
    }
}
pub const ANIMATION_COUNT: u8 = 7;
/// Keyed by particle effect id; id 0 (None) is free. An unknown id falls back to `default` so a
/// new effect cannot sell cheap by omission. May collide with a SKIN_PRICE_CREDITS value (both
/// registries render Buy buttons in the same Cosmetics panel): cosmetics.spec.ts locates a Buy
/// button within its own row, not by price text alone, so a shared price is not a conflict.
pub fn particle_effect_price_credits(key: u8) -> u64 {
    match key {
        1 => 200,
        2 => 300,
        _ => 400,
    }
}
pub const PARTICLE_EFFECT_COUNT: u8 = 3;
/// Keyed by emote id. 0 means free, and every emote is listed here explicitly, free ones
/// included: an id missing from the map falls back to `default`, so a new emote cannot become
/// free (or sell cheap) by omission. emotes.test.ts fails if an id has no entry.
pub fn emote_price_credits(key: u8) -> u64 {
    match key {
        0 => 0,
        1 => 0,
        2 => 0,
        3 => 0,
        4 => 0,
        5 => 0,
        6 => 50,
        7 => 50,
        8 => 50,
        _ => 400,
    }
}
pub const EMOTE_COUNT: u8 = 9;
pub const QUEST_REWARD_CREDITS: u64 = 10;
/// Planets owned to complete the conquer-planet quest: the home planet plus one taken.
pub const QUEST_CONQUER_PLANET_COUNT: u32 = 2;
/// Planets owned to complete the expand quest. The starter cluster guarantees enough neutrals
/// within reach for this.
pub const QUEST_EXPAND_PLANET_COUNT: u32 = 5;
pub const QUEST_UPGRADE_PLANET_LEVEL: u32 = 2;
pub const REFERRAL_REWARD_CREDITS: u64 = 100;
pub const REFERRAL_QUALIFY_TOTAL_ENERGY: u64 = 1000;
/// Times REFERRAL_REWARD_CREDITS an invite pays when the invitee joined through the link during
/// a REFERRAL_CAMPAIGNS window. Stored on the referral when it is recorded, so retuning it
/// never changes invites already made.
pub const REFERRAL_CAMPAIGN_MULTIPLIER: u8 = 2;
/// Double-invite campaigns on fixed dates: an invitee who joins through a link while one runs
/// pays the referrer REFERRAL_CAMPAIGN_MULTIPLIER times the reward once they qualify, even if
/// that is after it ends. Same shape as FIXED_SALES, without bonus_pct: exactly one of `yearly`
/// (MM-DDTHH:mm) or `at` (ISO UTC), duration_hours at most 720, id a lowercase slug.
pub const REFERRAL_FIXED_CAMPAIGNS: [FixedPromo; 2] = [
    FixedPromo { id: "valentines", start: PromoStart::Yearly { month: 2, day: 14, minute_of_day: 0 }, duration_ms: 259200000 },
    FixedPromo { id: "friendship-day", start: PromoStart::Yearly { month: 7, day: 30, minute_of_day: 0 }, duration_ms: 259200000 },
];
/// Random double-invite events, one candidate per cycle like IRREGULAR_SALE. It keeps
/// min_gap_days from every pack sale and every fixed campaign: when the hashed start would not,
/// the next of `attempts` starts is tried, and only if none fits is the cycle skipped. `salt`
/// makes it pick different starts than the sale on the same cycle.
pub const REFERRAL_IRREGULAR_CAMPAIGN: IrregularPromo = IrregularPromo { enabled: true, anchor_ms: 1791158400000, cycle_ms: 2419200000, duration_ms: 172800000, min_gap_ms: 259200000, offset_slots: 553, salt: 1, attempts: 8 };
pub const REFERRAL_CODE_LEN: usize = 6;
/// No I, O, 0 or 1: a code gets read aloud and retyped.
pub const REFERRAL_CODE_ALPHABET: &[u8] = b"ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
pub const METEORITE_REWARD_CREDITS: u64 = 1;
pub const METEORITE_LIFETIME_MINUTES: u64 = 60;
pub const METEORITE_SPAWN_INTERVAL_MINUTES: u64 = 20;

// ── creditPacks ───────────────────────────────────────────────────────────
//
// Credit packs sold for real money through Stripe, and the bonus-credit sales on them. The
// Express server sells the packs and writes the credits to grant into the Checkout session,
// and grant_credits never needs to know why the number is what it is. The sale windows are
// also read by server/spacetimedb/src/promo.rs, because random invite campaigns keep their
// distance from sales; CREDIT_PACK_CREDITS and bonus_pct are TypeScript only. All times are
// UTC. At most one sale is active at a time; a fixed sale takes precedence, and an irregular
// sale that would overlap one, or come within min_gap_days of one, is dropped.
// client/src/packSale.ts parses and validates all of this once at load and throws on anything
// inconsistent, including two fixed sales that overlap.

/// One candidate sale per cycle of cycle_days, starting from anchor. Its start inside the cycle
/// is a hash of the cycle number, so the gaps between sales vary. duration_hours is the share
/// of each cycle on sale. bonus_pct is extra credits per pack, in percent of the pack.
pub const IRREGULAR_SALE: IrregularPromo = IrregularPromo { enabled: true, anchor_ms: 1791158400000, cycle_ms: 2419200000, duration_ms: 172800000, min_gap_ms: 259200000, offset_slots: 553, salt: 0, attempts: 1 };
/// Each entry has exactly one of `yearly` (MM-DDTHH:mm, every year) or `at` (one ISO UTC
/// start). A yearly window may cross New Year. `id` is a stable slug: it names the sale in the
/// Stripe metadata, and every id needs a sale.name.<id> entry in each i18n catalogue.
pub const FIXED_SALES: [FixedPromo; 2] = [
    FixedPromo { id: "christmas", start: PromoStart::Yearly { month: 12, day: 24, minute_of_day: 0 }, duration_ms: 259200000 },
    FixedPromo { id: "black-friday-2026", start: PromoStart::At(1795737600000), duration_ms: 345600000 },
];

// ── commandCenter ─────────────────────────────────────────────────────────
//
// The CPU pool, the query limits, and the per-transaction batch sizes.

pub const CPU_MAX: u32 = 30000;
/// CPU per changed body whose target another player owns (not the caller, not a clan ally): a
/// picked enemy planet or sun, the nearest planet of a named player, or a black hole held by
/// someone else. Replaces the action's own price when higher. Sized so a full pool reaches as
/// many enemy bodies as it did before the pool was tripled.
pub const CPU_HOSTILE_TARGET_COST: u32 = 180;
/// CPU_REGEN_INTERVAL_MS is a minute divided by this, derived in code on both sides.
pub const CPU_REGEN_PER_MIN: u32 = 120;
pub const COMMAND_MAX_FILTERS: usize = 8;
pub const MAX_COMMAND_PRESETS: usize = 10;
pub const MAX_PRESET_NAME_LENGTH: usize = 24;
/// Tech levels one player may have lined up in the research queue, a Command Center perk. Each
/// entry is one level; the same tech may appear more than once.
pub const RESEARCH_QUEUE_MAX: usize = 10;
pub const COMMAND_PERCENT_MIN: u32 = 1;
pub const COMMAND_PERCENT_MAX: u32 = 100;
pub const COMMAND_PREVIEW_SCAN_LIMIT: usize = 20000;
pub const COMMAND_BATCH_SIZE: u32 = 200;
/// Gap before the next Command Center slice, measured from the start of the current one. A
/// slice runs ~50 ms on the single reducer thread, so 50 ms meant back-to-back slices that held
/// it ~95% busy.
pub const COMMAND_CONTINUATION_DELAY_MS: u64 = 200;
/// Bodies one bulk reducer call may carry. Matches COMMAND_BATCH_SIZE, the write budget a
/// Command Center slice already runs at.
pub const BULK_MAX_BODIES: usize = 200;
/// Shortest interval a preset may run on. Every fire walks the owner's bodies to price the
/// command, so this bounds how often a large empire is scanned.
pub const COMMAND_SCHEDULE_MIN_MINUTES: u32 = 15;
/// One day.
pub const COMMAND_SCHEDULE_MAX_MINUTES: u32 = 1440;
/// CPU one check of a watch (a preset whose action is `notify`) costs, whatever it matches. A
/// check writes nothing to the bodies it counts, so it is priced per run rather than per body.
pub const WATCH_CPU_COST: u32 = 10;
/// After a watch alerts it stays silent for this long. It alerts only when its condition goes
/// from false to true, and only outside this window; a rise inside the window is swallowed, not
/// delayed.
pub const WATCH_DEDUP_MINUTES: u32 = 360;
/// Gap between the first event that arms a trigger and its run. Gathers a burst of arrivals
/// into one run, and keeps the bulk command out of the combat reducer that wrote the event.
pub const TRIGGER_DELAY_MS: u64 = 3000;
/// After a trigger fires it ignores its events for this long, whatever the run did.
pub const TRIGGER_COOLDOWN_MINUTES: u32 = 15;
/// Watch emails one player may be sent per UTC day, across all their watches. Past it the alert
/// still writes its log line; only the mail is dropped.
pub const WATCH_EMAIL_MAX_PER_DAY: u32 = 4;
/// Largest match count a watch may wait for. Well under COMMAND_PREVIEW_SCAN_LIMIT, so a check
/// that stops counting at the threshold never has to report a lower bound.
pub const WATCH_THRESHOLD_MAX: u32 = 1000;

// ── social ────────────────────────────────────────────────────────────────
//
// Log retention, chat, clan name, username and body name length, clan size, push device caps,
// how long emotes last, and the per-address cap on new guest accounts.

pub const MAX_LOGS_PER_PLAYER: usize = 50;
/// A repeated attack, support or incoming swarm from the same player on the same body merges
/// into the existing unread log entry if that entry's latest event is younger than this. 15
/// minutes.
pub const LOG_GROUP_WINDOW_MS: u64 = 900000;
pub const MAX_CHAT_MESSAGE_LENGTH: usize = 200;
/// Chat messages one account may send back to back, global and clan chat combined, before the
/// chat cooldown applies.
pub const CHAT_BURST_MAX: u32 = 5;
/// Milliseconds per chat message regained after the burst is spent.
pub const CHAT_REGEN_MS: u64 = 3000;
/// A message identical to the sender's previous one is refused within this many milliseconds of
/// it.
pub const CHAT_DUPLICATE_WINDOW_MS: u64 = 30000;
pub const MAX_CLAN_NAME_LENGTH: usize = 20;
pub const MAX_USERNAME_LENGTH: usize = 24;
/// Characters in the name an owner gives a planet, sun, base or black hole.
pub const MAX_BODY_NAME_LENGTH: usize = 24;
pub const MAX_CLAN_MEMBERS: usize = 10;
/// How long a cancelled non-aggression pact keeps binding both clans. A player who leaves a
/// clan stays bound by its pacts this long. Joining gives immediate protection after checking
/// for swarms in flight.
pub const CLAN_NAP_NOTICE_HOURS: u64 = 24;
/// Offer and withdrawal log entries allowed per recipient before repeated notifications are
/// suppressed.
pub const CLAN_NAP_NOTIFICATION_BURST: u32 = 2;
/// Milliseconds per unsolicited pact notification regained. Does not restrict pact actions or
/// logs for accepted and cancelled pacts.
pub const CLAN_NAP_NOTIFICATION_REGEN_MS: u64 = 300000;
pub const EMOTE_LIFETIME_MINUTES: u64 = 5;
/// How long a clan marker (Attack, Defend, Supply) stays on a body before it expires.
pub const CLAN_MARKER_LIFETIME_MINUTES: u64 = 60;
/// Clan markers one player may have up at once. Replacing their own marker on a body does not
/// count.
pub const CLAN_MARKER_MAX_ACTIVE_PER_PLAYER: u32 = 5;
/// Emotes one player may have showing at once. Replacing the emote on a body that already
/// carries one does not count. Bounds the emote table, which every client subscribes to in
/// full.
pub const EMOTE_MAX_ACTIVE_PER_PLAYER: u32 = 10;
/// Devices one account may have registered for push at once. Registering past this evicts the
/// account's oldest. Enforced in register_push_subscription, because the Express cache is
/// rebuilt from the table and a cap held only there would be erased by the next refresh.
pub const MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER: usize = 10;
/// Longest push-service endpoint accepted, in ASCII characters. The longest real ones are WNS
/// channel URIs at roughly 500; FCM is ~200, Mozilla ~260, Apple ~380. Double the worst
/// observed, and a hundredth of the 100 kB JSON body limit.
pub const MAX_PUSH_ENDPOINT_LENGTH: usize = 1024;
/// New guest accounts one client address (an IPv4 address or an IPv6 /64) may create per
/// 24-hour window (opened by its first creation) while the browser check is enforced. Verified
/// accounts are exempt, like the one-guest-per-device cap. Enforced in play_as_guest from the
/// address key Express attaches to the attestation.
pub const GUEST_CREATIONS_PER_IP_PER_DAY: u32 = 3;

// ── moderation ────────────────────────────────────────────────────────────
//
// Moderator limits. One moderator may act alone up to the solo limits; anything past them
// needs a second moderator to approve a proposal.

/// Longest ban or mute one moderator may issue alone. Longer ones need a second moderator.
pub const MOD_SOLO_BAN_MAX_HOURS: u64 = 24;
/// Longest timed ban or mute, even with a second moderator. Past this the only option is
/// removal.
pub const MOD_BAN_MAX_DAYS: u64 = 30;
/// Warnings, name resets, deleted messages, mutes and bans one moderator may issue alone in any
/// rolling 24 hours. Past it, each one needs a second moderator.
pub const MOD_SOLO_SANCTIONS_PER_DAY: u32 = 20;
/// Automation resets one moderator may issue alone in any rolling 24 hours.
pub const MOD_SOLO_RESETS_PER_DAY: u32 = 10;
/// How long a proposal waits for a second moderator before it is dropped.
pub const MOD_PROPOSAL_EXPIRY_HOURS: u64 = 48;
/// Characters in a moderation reason, a warning or the text of a report.
pub const MOD_REASON_MAX_LENGTH: usize = 300;
/// Reports one player may file in 24 hours, counted from their first report in the window.
pub const MOD_REPORTS_PER_DAY: u32 = 5;
/// A report no moderator has acted on or dismissed is dropped after this many days.
pub const MOD_REPORT_EXPIRY_DAYS: u64 = 7;

// ── modAction ─────────────────────────────────────────────────────────────
//
// What a moderator action does. Stored on the moderation log and on proposals. Wire format:
// never renumber, only append.

pub const MOD_WARN: u8 = 0;
pub const MOD_DELETE_CHAT: u8 = 1;
pub const MOD_RESET_NAME: u8 = 2;
pub const MOD_MUTE: u8 = 3;
pub const MOD_UNMUTE: u8 = 4;
pub const MOD_BAN: u8 = 5;
pub const MOD_LIFT_BAN: u8 = 6;
pub const MOD_RESET_AUTOMATIONS: u8 = 7;
pub const MOD_REMOVE: u8 = 8;
pub const MOD_GRANT: u8 = 9;
pub const MOD_REVOKE: u8 = 10;
pub const MOD_DISMISS_REPORTS: u8 = 11;

// ── rateBucket ────────────────────────────────────────────────────────────
//
// Which per-account rate bucket a player_rate_meter row is. Wire format: never renumber, only
// append.

pub const RATE_BUCKET_SMALL_SEND: u8 = 0;
pub const RATE_BUCKET_SMALL_SWARM: u8 = 1;
pub const RATE_BUCKET_NAP_NOTIFICATION: u8 = 2;
pub const RATE_BUCKET_HELD_SEND: u8 = 3;

// ── reportCategory ────────────────────────────────────────────────────────
//
// Why a player reported another. Stored on the report. Wire format: never renumber, only
// append.

pub const REPORT_CHEATING: u8 = 0;
pub const REPORT_CHAT: u8 = 1;
pub const REPORT_NAME: u8 = 2;
pub const REPORT_GRIEFING: u8 = 3;
pub const REPORT_OTHER: u8 = 4;
pub const REPORT_AUTOMATIC: u8 = 5;

// ── boost ─────────────────────────────────────────────────────────────────
//
// Temporary boosts bought with credits. One row per (player, kind) in `player_boost`; buying
// again while one is active extends it by another period and never raises the multiplier. A
// new kind is one more member here plus the code that applies its multiplier and states its
// prerequisite in `buy_boost`. Wire format: never renumber, only append.

pub const BOOST_CPU_REGEN: u8 = 0;

/// Every boost kind for sale: (kind, price in credits, hours, multiplier in percent).
/// `boost_spec` in lib.rs reads it, and the client's `BOOSTS` is generated from the same rows.
pub const BOOSTS: [(u8, u64, u64, u32); 1] = [
    (0, 20, 24, 200),
];

// ── scheduleStatus ────────────────────────────────────────────────────────
//
// What the last fire of a scheduled Command Center preset did. Written by the server onto the
// preset row and read back by the panel. Wire format: never renumber, only append.

pub const SCHEDULE_STATUS_NEVER: u8 = 0;
pub const SCHEDULE_STATUS_RAN: u8 = 1;
pub const SCHEDULE_STATUS_NO_CPU: u8 = 2;
pub const SCHEDULE_STATUS_RENT_LAPSED: u8 = 3;
pub const SCHEDULE_STATUS_BUSY: u8 = 4;
pub const SCHEDULE_STATUS_INVALID: u8 = 5;
pub const SCHEDULE_STATUS_PARTIAL: u8 = 6;
pub const SCHEDULE_STATUS_NO_TARGET: u8 = 7;

// ── commandTrigger ────────────────────────────────────────────────────────
//
// The event a Command Center preset can run on instead of a timer. Mapped from the log type
// that records the event in `trigger_kind_for_log`. Wire format: never renumber, only append.

pub const TRIGGER_NONE: u8 = 0;
pub const TRIGGER_PLANET_INCOMING: u8 = 1;
pub const TRIGGER_PLANET_ATTACKED: u8 = 2;
pub const TRIGGER_PLANET_LOST: u8 = 3;
pub const TRIGGER_SUN_INCOMING: u8 = 4;
pub const TRIGGER_SUN_ATTACKED: u8 = 5;

// ── subject ───────────────────────────────────────────────────────────────
//
// What a Command Center query runs over.

pub const SUBJECT_PLANET: u8 = 0;
pub const SUBJECT_SUN: u8 = 1;
pub const SUBJECT_BLACK_HOLE: u8 = 2;
pub const SUBJECT_BASE: u8 = 3;

// ── filter ────────────────────────────────────────────────────────────────
//
// Command Center filter ops. Wire format: never renumber, only append.

pub const F_PROBES_GT: u8 = 0;
pub const F_PROBES_LT: u8 = 1;
pub const F_IN_GALAXY: u8 = 2;
pub const F_WITHIN_RADIUS: u8 = 3;
pub const F_LEVEL_GT: u8 = 10;
pub const F_LEVEL_LT: u8 = 11;
pub const F_LEVEL_EQ: u8 = 12;
pub const F_MAX_LEVEL: u8 = 13;
pub const F_NOT_MAX_LEVEL: u8 = 14;
pub const F_CAN_UPGRADE: u8 = 15;
pub const F_HAS_UPGRADE_AUTO: u8 = 16;
pub const F_NO_UPGRADE_AUTO: u8 = 17;
pub const F_NEAR_FRIENDLY_SUN: u8 = 18;
pub const F_NOT_NEAR_FRIENDLY_SUN: u8 = 19;
pub const F_HAS_ATTACK_AUTO: u8 = 20;
pub const F_NO_ATTACK_AUTO: u8 = 21;
pub const F_AUTO_TARGETS_SAME_TIER: u8 = 22;
pub const F_AUTO_TARGETS_UPPER_TIER: u8 = 23;
pub const F_AUTO_THRESHOLD_GT: u8 = 24;
pub const F_AUTO_THRESHOLD_LT: u8 = 25;
pub const F_NO_AUTOMATION: u8 = 26;
pub const F_UNDER_ATTACK: u8 = 27;
pub const F_PLANETS_IN_RADIUS_GT: u8 = 28;
pub const F_OWNER_MINE: u8 = 40;
pub const F_OWNER_NEUTRAL: u8 = 41;
pub const F_OWNER_HOSTILE: u8 = 42;
pub const F_COLLAPSE_READY: u8 = 43;
pub const F_SUN_CONTROL_GTE: u8 = 44;
pub const F_NEAR_TRIGGER: u8 = 45;

// ── action ────────────────────────────────────────────────────────────────
//
// Command Center action ops and their CPU price per changed body. Wire format: never renumber,
// only append. Upkeep and moving probes between your own bodies cost 1, resolving an unclaimed
// target is expansion (20 for a planet, 30 for a sun), and any change aimed at a body another
// player owns costs CPU_HOSTILE_TARGET_COST instead, whatever the action, so the Command
// Center never makes attacking cheaper than it is by hand. `notify` is priced per check by
// WATCH_CPU_COST instead, so its per-body price is 0. An action with no `cpu` is one the
// server never runs; it still needs an op, because a saved preset puts every action on the
// wire.

pub const A_SET_UPGRADE_AUTO: u8 = 0;
pub const A_CLEAR_UPGRADE_AUTO: u8 = 1;
pub const A_UPGRADE_ONCE: u8 = 2;
pub const A_UPGRADE_MAX: u8 = 3;
pub const A_CLEAR_ATTACK_AUTO: u8 = 4;
pub const A_RELAY_NEAREST_SUN: u8 = 5;
pub const A_RELAY_PICKED_TARGET: u8 = 6;
pub const A_SEND_NEAREST_SUN: u8 = 7;
pub const A_SEND_PICKED_TARGET: u8 = 8;
pub const A_SEND_NEAREST_NEUTRAL_PLANET: u8 = 9;
pub const A_SEND_NEAREST_NEUTRAL_SUN: u8 = 10;
pub const A_SEND_NEAREST_PLAYER_PLANET: u8 = 11;
pub const A_RELAY_BLACK_HOLE: u8 = 20;
pub const A_RELAY_PICKED_SUN: u8 = 21;
pub const A_CLEAR_RELAY: u8 = 22;
pub const A_SEND_BLACK_HOLE: u8 = 23;
pub const A_SEND_PICKED_SUN: u8 = 24;
pub const A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN: u8 = 25;
pub const A_UPGRADE_BASE_ONCE: u8 = 30;
pub const A_UPGRADE_BASE_MAX: u8 = 31;
pub const A_SEND_TRIGGER_TARGET: u8 = 12;
pub const A_NOTIFY: u8 = 40;
pub const A_SELECT_ON_MAP: u8 = 60;

/// Every priced action: its id in the client registry, its wire op, and the CPU one body costs.
/// `action_cpu_cost` in lib.rs reads it, and the client's `ACTION_CPU_COST` is generated from
/// the same rows.
pub const ACTION_CPU_COSTS: [(&str, u8, u32); 22] = [
    ("set_upgrade_auto", 0, 1),
    ("clear_upgrade_auto", 1, 1),
    ("upgrade_once", 2, 1),
    ("upgrade_max", 3, 1),
    ("clear_attack_auto", 4, 1),
    ("relay_nearest_sun", 5, 1),
    ("relay_picked_target", 6, 1),
    ("send_nearest_sun", 7, 1),
    ("send_picked_target", 8, 1),
    ("send_nearest_neutral_planet", 9, 20),
    ("send_nearest_neutral_sun", 10, 30),
    ("send_nearest_player_planet", 11, 180),
    ("relay_black_hole", 20, 1),
    ("relay_picked_sun", 21, 1),
    ("clear_relay", 22, 1),
    ("send_black_hole", 23, 1),
    ("send_picked_sun", 24, 1),
    ("send_nearest_neutral_sun_from_sun", 25, 30),
    ("upgrade_base_once", 30, 1),
    ("upgrade_base_max", 31, 1),
    ("send_trigger_target", 12, 1),
    ("notify", 40, 0),
];

// ── bulkKind ──────────────────────────────────────────────────────────────
//
// The six (source, target) pairings a bulk reducer takes on the wire. Wire format: never
// renumber, only append.

pub const BULK_KIND_PLANET_PLANET: u8 = 0;
pub const BULK_KIND_PLANET_SUN: u8 = 1;
pub const BULK_KIND_SUN_SUN: u8 = 2;
pub const BULK_KIND_SUN_BLACK_HOLE: u8 = 3;
pub const BULK_KIND_PLANET_BASE: u8 = 4;
pub const BULK_KIND_PLANET_COMET: u8 = 5;

// ── giftKind ──────────────────────────────────────────────────────────────
//
// The body kinds `give_bodies` takes on the wire.

pub const GIFT_KIND_PLANET: u8 = 0;
pub const GIFT_KIND_SUN: u8 = 1;
pub const GIFT_KIND_BLACK_HOLE: u8 = 2;
pub const GIFT_KIND_BASE: u8 = 3;

// ── quest ─────────────────────────────────────────────────────────────────
//
// Tutorial quest kinds, stored on `player_quest.quest_kind`.

pub const QUEST_CONQUER_PLANET: u8 = 0;
pub const QUEST_UPGRADE_PLANET: u8 = 1;
pub const QUEST_CONQUER_SUN: u8 = 2;
pub const QUEST_EXPAND: u8 = 3;
pub const QUEST_GATHER: u8 = 4;

// ── clanRole ──────────────────────────────────────────────────────────────
//
// Clan member roles. The owner is identified by `Clan.leader`, not by a role.

pub const CLAN_ROLE_MEMBER: u8 = 0;
pub const CLAN_ROLE_LEADER: u8 = 1;

// ── logType ───────────────────────────────────────────────────────────────
//
// Log row types. Stored as strings, so a rename is a silent blank row on one side.

pub const LOG_TYPE_ATTACKED: &str = "attacked";
pub const LOG_TYPE_CONQUERED: &str = "conquered";
pub const LOG_TYPE_LOST: &str = "lost";
pub const LOG_TYPE_SUPPORTED: &str = "supported";
pub const LOG_TYPE_INCOMING: &str = "incoming";
pub const LOG_TYPE_SUN_ATTACKED: &str = "sun_attacked";
pub const LOG_TYPE_SUN_CONQUERED: &str = "sun_conquered";
pub const LOG_TYPE_SUN_LOST: &str = "sun_lost";
pub const LOG_TYPE_SUN_SUPPORTED: &str = "sun_supported";
pub const LOG_TYPE_SUN_INCOMING: &str = "sun_incoming";
pub const LOG_TYPE_BH_ATTACKED: &str = "bh_attacked";
pub const LOG_TYPE_BH_CONQUERED: &str = "bh_conquered";
pub const LOG_TYPE_BH_LOST: &str = "bh_lost";
pub const LOG_TYPE_BH_SUPPORTED: &str = "bh_supported";
pub const LOG_TYPE_BH_INCOMING: &str = "bh_incoming";
pub const LOG_TYPE_BH_UNSTABLE: &str = "bh_unstable";
pub const LOG_TYPE_BH_COLLAPSED: &str = "bh_collapsed";
pub const LOG_TYPE_CLAN_INVITE: &str = "clan_invite";
pub const LOG_TYPE_CLAN_JOINED: &str = "clan_joined";
pub const LOG_TYPE_CLAN_KICKED: &str = "clan_kicked";
pub const LOG_TYPE_COMMAND: &str = "command";
pub const LOG_TYPE_METEORITE: &str = "meteorite";
pub const LOG_TYPE_REFERRAL: &str = "referral";
pub const LOG_TYPE_GAVE: &str = "gave";
pub const LOG_TYPE_RECEIVED: &str = "received";
pub const LOG_TYPE_BASE_RAISED: &str = "base_raised";
pub const LOG_TYPE_BASE_LOST: &str = "base_lost";
pub const LOG_TYPE_BASE_EXPIRED: &str = "base_expired";
pub const LOG_TYPE_BASE_MODULE: &str = "base_module";
pub const LOG_TYPE_CLAN_MARKER: &str = "clan_marker";
pub const LOG_TYPE_CLAN_NAP: &str = "clan_nap";
pub const LOG_TYPE_TECH_REFUND: &str = "tech_refund";
pub const LOG_TYPE_WATCH: &str = "watch";
