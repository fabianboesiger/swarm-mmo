//! Command Center: a saved query over the caller's own bodies (pick one SUBJECT,
//! stack FILTERS, pick one ACTION) that the client can run once, save as a preset, or
//! run as a scheduled continuation across many bodies in one sitting.
//!
//! Split out of lib.rs, which still owns everything this module calls into: the
//! `launch_*_as` / `set_*_automation_as` / `do_upgrade_planet` functions a query
//! ultimately applies, the shared body tables, and the action-budget gate. Pulled in
//! wholesale via the glob import below, the same convention migrations.rs uses, rather
//! than an enumerated `use` list — this module reaches into most of the crate's
//! reducer-adjacent helpers by design, and naming each one individually would just
//! reproduce the file's cross-reference graph in import form.
#[allow(unused_imports)]
use crate::*;

// ══ Command Center ════════════════════════════════════════════════════════════
//
// A query over the caller's own bodies: pick one SUBJECT, stack FILTERS, pick one
// ACTION. The whole evaluator below is pure so it can be unit tested without a
// `ReducerContext` (same reasoning as `collapse_eligibility`), and so the client can
// mirror it in client/src/commandCenter.ts to show a live match count before Apply.
//
// The client refuses to build an invalid query and `request_valid` refuses to run
// one, so a hand-crafted reducer call gains nothing.

pub(crate) const SUBJECT_PLANET: u8 = balance::SUBJECT_PLANET;
pub(crate) const SUBJECT_SUN: u8 = balance::SUBJECT_SUN;
pub(crate) const SUBJECT_BLACK_HOLE: u8 = balance::SUBJECT_BLACK_HOLE;
/// Every base in the world, not only the caller's, the way the black hole subject already
/// works: an empty base someone else holds falls to any payload, so "show me one" is as
/// much the point as "upgrade mine". `BodyFacts.owner_rel` is what tells the two
/// apart per body.
pub(crate) const SUBJECT_BASE: u8 = balance::SUBJECT_BASE;

// Filter ops. Ids are wire format: never renumber, only append.
pub(crate) const F_PROBES_GT: u8 = balance::F_PROBES_GT;
pub(crate) const F_PROBES_LT: u8 = balance::F_PROBES_LT;
pub(crate) const F_IN_GALAXY: u8 = balance::F_IN_GALAXY;
pub(crate) const F_WITHIN_RADIUS: u8 = balance::F_WITHIN_RADIUS;
pub(crate) const F_LEVEL_GT: u8 = balance::F_LEVEL_GT;
pub(crate) const F_LEVEL_LT: u8 = balance::F_LEVEL_LT;
pub(crate) const F_LEVEL_EQ: u8 = balance::F_LEVEL_EQ;
pub(crate) const F_MAX_LEVEL: u8 = balance::F_MAX_LEVEL;
pub(crate) const F_NOT_MAX_LEVEL: u8 = balance::F_NOT_MAX_LEVEL;
pub(crate) const F_CAN_UPGRADE: u8 = balance::F_CAN_UPGRADE;
pub(crate) const F_HAS_UPGRADE_AUTO: u8 = balance::F_HAS_UPGRADE_AUTO;
pub(crate) const F_NO_UPGRADE_AUTO: u8 = balance::F_NO_UPGRADE_AUTO;
pub(crate) const F_NEAR_FRIENDLY_SUN: u8 = balance::F_NEAR_FRIENDLY_SUN;
pub(crate) const F_NOT_NEAR_FRIENDLY_SUN: u8 = balance::F_NOT_NEAR_FRIENDLY_SUN;
pub(crate) const F_HAS_ATTACK_AUTO: u8 = balance::F_HAS_ATTACK_AUTO;
pub(crate) const F_NO_ATTACK_AUTO: u8 = balance::F_NO_ATTACK_AUTO;
/// Planet: automation aims at another planet. Sun: relay aims at another sun.
pub(crate) const F_AUTO_TARGETS_SAME_TIER: u8 = balance::F_AUTO_TARGETS_SAME_TIER;
/// Planet: automation aims at a sun. Sun: relay aims at the black hole.
pub(crate) const F_AUTO_TARGETS_UPPER_TIER: u8 = balance::F_AUTO_TARGETS_UPPER_TIER;
pub(crate) const F_AUTO_THRESHOLD_GT: u8 = balance::F_AUTO_THRESHOLD_GT;
pub(crate) const F_AUTO_THRESHOLD_LT: u8 = balance::F_AUTO_THRESHOLD_LT;
/// Neither upgrade nor attack automation: the body's output is piling up unused.
pub(crate) const F_NO_AUTOMATION: u8 = balance::F_NO_AUTOMATION;
pub(crate) const F_UNDER_ATTACK: u8 = balance::F_UNDER_ATTACK;
pub(crate) const F_PLANETS_IN_RADIUS_GT: u8 = balance::F_PLANETS_IN_RADIUS_GT;
pub(crate) const F_OWNER_MINE: u8 = balance::F_OWNER_MINE;
pub(crate) const F_OWNER_NEUTRAL: u8 = balance::F_OWNER_NEUTRAL;
pub(crate) const F_OWNER_HOSTILE: u8 = balance::F_OWNER_HOSTILE;
pub(crate) const F_COLLAPSE_READY: u8 = balance::F_COLLAPSE_READY;
pub(crate) const F_SUN_CONTROL_GTE: u8 = balance::F_SUN_CONTROL_GTE;
/// Within a distance of a trigger's event. Rewritten into `F_WITHIN_RADIUS` at fire time.
pub(crate) const F_NEAR_TRIGGER: u8 = balance::F_NEAR_TRIGGER;

// Action ops. Same wire-format rule.
pub(crate) const A_SET_UPGRADE_AUTO: u8 = balance::A_SET_UPGRADE_AUTO;
pub(crate) const A_CLEAR_UPGRADE_AUTO: u8 = balance::A_CLEAR_UPGRADE_AUTO;
pub(crate) const A_UPGRADE_ONCE: u8 = balance::A_UPGRADE_ONCE;
pub(crate) const A_UPGRADE_MAX: u8 = balance::A_UPGRADE_MAX;
pub(crate) const A_CLEAR_ATTACK_AUTO: u8 = balance::A_CLEAR_ATTACK_AUTO;
pub(crate) const A_RELAY_NEAREST_SUN: u8 = balance::A_RELAY_NEAREST_SUN;
pub(crate) const A_RELAY_PICKED_TARGET: u8 = balance::A_RELAY_PICKED_TARGET;
pub(crate) const A_SEND_NEAREST_SUN: u8 = balance::A_SEND_NEAREST_SUN;
pub(crate) const A_SEND_PICKED_TARGET: u8 = balance::A_SEND_PICKED_TARGET;
pub(crate) const A_SEND_NEAREST_NEUTRAL_PLANET: u8 = balance::A_SEND_NEAREST_NEUTRAL_PLANET;
pub(crate) const A_SEND_NEAREST_NEUTRAL_SUN: u8 = balance::A_SEND_NEAREST_NEUTRAL_SUN;
/// Nearest planet owned by a player named in the request. The only action that needs
/// an identity, which is why `run_command` takes one beside the request.
pub(crate) const A_SEND_NEAREST_PLAYER_PLANET: u8 = balance::A_SEND_NEAREST_PLAYER_PLANET;
pub(crate) const A_RELAY_BLACK_HOLE: u8 = balance::A_RELAY_BLACK_HOLE;
pub(crate) const A_RELAY_PICKED_SUN: u8 = balance::A_RELAY_PICKED_SUN;
pub(crate) const A_CLEAR_RELAY: u8 = balance::A_CLEAR_RELAY;
pub(crate) const A_SEND_BLACK_HOLE: u8 = balance::A_SEND_BLACK_HOLE;
pub(crate) const A_SEND_PICKED_SUN: u8 = balance::A_SEND_PICKED_SUN;
pub(crate) const A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN: u8 = balance::A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN;
/// A base cannot launch and carries no automation of its own, so upgrading is the only
/// thing left to offer it: one level, or as far as the garrison affords.
pub(crate) const A_UPGRADE_BASE_ONCE: u8 = balance::A_UPGRADE_BASE_ONCE;
pub(crate) const A_UPGRADE_BASE_MAX: u8 = balance::A_UPGRADE_BASE_MAX;
/// Hands the matched set to the caller's map selection. Nothing to run here, but it needs
/// an op because `save_command_preset` stores the action a player picked, and this is the
/// one action every subject offers.
pub(crate) const A_SELECT_ON_MAP: u8 = balance::A_SELECT_ON_MAP;
/// A watch: counts the matches on the preset's schedule and logs once when the count
/// reaches `action_value`. Every subject takes it, and it only runs from a schedule.
pub(crate) const A_NOTIFY: u8 = balance::A_NOTIFY;
/// Send at the body a trigger's event happened at. Rewritten into `A_SEND_PICKED_TARGET`
/// at fire time.
pub(crate) const A_SEND_TRIGGER_TARGET: u8 = balance::A_SEND_TRIGGER_TARGET;

/// What `BodyFacts.nearest_target` holds for an action. The field is a bare id with
/// no tier tag: only one action runs per request, so the action implies which table
/// the id belongs to. This also names the candidate set the slice has to collect.
pub(crate) const TARGET_KIND_NONE: u8 = 0;
pub(crate) const TARGET_KIND_FRIENDLY_SUN: u8 = 1;
pub(crate) const TARGET_KIND_NEUTRAL_SUN: u8 = 2;
pub(crate) const TARGET_KIND_NEUTRAL_PLANET: u8 = 3;
pub(crate) const TARGET_KIND_BLACK_HOLE: u8 = 4;
/// Planets owned by the request's `target_player`.
pub(crate) const TARGET_KIND_PLAYER_PLANET: u8 = 5;

/// What tier `BodyFacts.auto_target_id` names, for the body's OWN existing automation row.
/// A bool cannot carry this: a planet relay has three legal targets (another planet, a
/// sun, or a base), not two, and the base is neither "same tier" nor "the tier above" in
/// the sense `relay_targets_upper_tier` means it — it is a body with no `LaunchKind` of its
/// own, since the Command Center never issues a relay request aimed at one.
pub(crate) const AUTO_TIER_SAME: u8 = 0;
pub(crate) const AUTO_TIER_UPPER: u8 = 1;
pub(crate) const AUTO_TIER_BASE: u8 = 2;

/// `relay_targets_upper_tier` as an `AUTO_TIER_*`, for comparing against
/// `BodyFacts.auto_target_tier`. Never returns `AUTO_TIER_BASE`: no `LaunchKind` describes
/// a relay aimed at a base, because the Command Center cannot issue one — only the
/// per-planet radial menu can, through `set_planet_base_attack_automation`. That asymmetry
/// is exactly what makes the comparison correct: an existing automation tagged
/// `AUTO_TIER_BASE` can never equal a Command-Center-requested tier, so repointing it at
/// any picked planet or sun is always reported as a change, never a false no-op.
pub(crate) fn relay_target_tier(kind: LaunchKind) -> u8 {
    if relay_targets_upper_tier(kind) { AUTO_TIER_UPPER } else { AUTO_TIER_SAME }
}

/// Per-body outcome of an action, computed before anything is written. The panel
/// reports these as "N will change / M skipped", which is why a no-op and a
/// below-the-floor skip are distinguished rather than both being "no".
pub(crate) const OUTCOME_CHANGE: u8 = 0;
pub(crate) const OUTCOME_NOOP: u8 = 1;
pub(crate) const OUTCOME_UNDER_FLOOR: u8 = 2;

/// Ownership of a body relative to the caller. Only meaningful for the black-hole
/// subject, the one subject that can list bodies the caller does not own.
pub(crate) const OWNER_REL_MINE: u8 = 0;
pub(crate) const OWNER_REL_NEUTRAL: u8 = 1;
pub(crate) const OWNER_REL_HOSTILE: u8 = 2;

pub(crate) const COMMAND_MAX_FILTERS: usize = balance::COMMAND_MAX_FILTERS;
/// Percent operands for the "send N% of the garrison" actions.
pub(crate) const COMMAND_PERCENT_MIN: u32 = balance::COMMAND_PERCENT_MIN;
pub(crate) const COMMAND_PERCENT_MAX: u32 = balance::COMMAND_PERCENT_MAX;

/// Saved queries one player may keep.
pub(crate) const MAX_COMMAND_PRESETS: usize = balance::MAX_COMMAND_PRESETS;
pub(crate) const MAX_PRESET_NAME_LENGTH: usize = balance::MAX_PRESET_NAME_LENGTH;
/// Bounds on how often a scheduled preset may run, in minutes.
pub(crate) const COMMAND_SCHEDULE_MIN_MINUTES: u32 = balance::COMMAND_SCHEDULE_MIN_MINUTES;
pub(crate) const COMMAND_SCHEDULE_MAX_MINUTES: u32 = balance::COMMAND_SCHEDULE_MAX_MINUTES;
/// What the last fire of a schedule did, stored on the preset row for the panel.
pub(crate) const SCHEDULE_STATUS_NEVER: u8 = balance::SCHEDULE_STATUS_NEVER;
pub(crate) const SCHEDULE_STATUS_RAN: u8 = balance::SCHEDULE_STATUS_RAN;
pub(crate) const SCHEDULE_STATUS_NO_CPU: u8 = balance::SCHEDULE_STATUS_NO_CPU;
pub(crate) const SCHEDULE_STATUS_RENT_LAPSED: u8 = balance::SCHEDULE_STATUS_RENT_LAPSED;
pub(crate) const SCHEDULE_STATUS_BUSY: u8 = balance::SCHEDULE_STATUS_BUSY;
pub(crate) const SCHEDULE_STATUS_INVALID: u8 = balance::SCHEDULE_STATUS_INVALID;
pub(crate) const SCHEDULE_STATUS_PARTIAL: u8 = balance::SCHEDULE_STATUS_PARTIAL;
/// CPU one watch check costs, whatever it matches.
pub(crate) const WATCH_CPU_COST: u32 = balance::WATCH_CPU_COST;
/// How long a watch stays silent after it alerts.
pub(crate) const WATCH_DEDUP_MS: u64 = balance::WATCH_DEDUP_MINUTES as u64 * 60_000;
/// Largest match count a watch may wait for.
pub(crate) const WATCH_THRESHOLD_MAX: u32 = balance::WATCH_THRESHOLD_MAX;
/// Gap between the event that arms a trigger and its run.
pub(crate) const TRIGGER_DELAY_MS: u64 = balance::TRIGGER_DELAY_MS;
/// How long a trigger ignores its events after it fires.
pub(crate) const TRIGGER_COOLDOWN_MS: u64 = balance::TRIGGER_COOLDOWN_MINUTES as u64 * 60_000;
pub(crate) const TRIGGER_NONE: u8 = balance::TRIGGER_NONE;
pub(crate) const TRIGGER_PLANET_INCOMING: u8 = balance::TRIGGER_PLANET_INCOMING;
pub(crate) const TRIGGER_PLANET_ATTACKED: u8 = balance::TRIGGER_PLANET_ATTACKED;
pub(crate) const TRIGGER_PLANET_LOST: u8 = balance::TRIGGER_PLANET_LOST;
pub(crate) const TRIGGER_SUN_INCOMING: u8 = balance::TRIGGER_SUN_INCOMING;
pub(crate) const TRIGGER_SUN_ATTACKED: u8 = balance::TRIGGER_SUN_ATTACKED;
pub(crate) const SCHEDULE_STATUS_NO_TARGET: u8 = balance::SCHEDULE_STATUS_NO_TARGET;
/// Watch emails one player may be sent per UTC day.
pub(crate) const WATCH_EMAIL_MAX_PER_DAY: u32 = balance::WATCH_EMAIL_MAX_PER_DAY;

#[derive(SpacetimeType, Clone, Debug, PartialEq)]
pub struct CommandFilter {
    /// One of the `F_*` constants.
    pub op: u8,
    /// Operands. Arity is fixed per op and checked by `request_valid`: 0 for flags,
    /// 1 for comparisons, 3 for `F_WITHIN_RADIUS` (x, y, distance).
    pub values: Vec<i64>,
}

#[derive(SpacetimeType, Clone, Debug, PartialEq)]
pub struct CommandRequest {
    /// One of the `SUBJECT_*` constants.
    pub subject: u8,
    pub filters: Vec<CommandFilter>,
    /// One of the `A_*` constants.
    pub action: u8,
    /// Automation threshold or send percentage, per `action_value_range`.
    pub action_value: u32,
    /// Body picked on the map for the `*_PICKED_*` actions; 0 otherwise.
    pub target_id: u64,
    /// Whether `target_id` names a sun. Ignored when the action needs no target.
    pub target_is_sun: bool,
}

/// Everything the evaluator can ask about one body, flattened so it needs no
/// `ReducerContext`. The expensive fields (`under_attack`, `near_friendly_sun`,
/// `nearby_planets`, `nearest_target`) are only filled in when the request
/// actually asks for them — see `facts_needs_*`.
/// Deliberately NOT `Default`: `payload_floor` defaulting to 0 would collapse every
/// send floor to `max(1)` and make the preview promise a launch the reducer refuses.
/// Without the derive the compiler lists every construction site, tests included.
#[derive(Clone, Debug)]
pub struct BodyFacts {
    pub id: u64,
    pub probes: u64,
    /// 0 for suns and black holes, which have no level.
    pub level: u32,
    pub galaxy_id: u64,
    pub x: i32,
    pub y: i32,
    /// Probes needed for the next level; 0 at max level.
    pub upgrade_cost: u32,
    pub has_upgrade_auto: bool,
    pub has_attack_auto: bool,
    pub auto_target_id: u64,
    /// One of the `AUTO_TIER_*` constants: what `auto_target_id` names. `AUTO_TIER_SAME`
    /// for a planet aiming at a planet or a sun aiming at a sun; `AUTO_TIER_UPPER` for a
    /// planet aiming at a sun or a sun aiming at a black hole; `AUTO_TIER_BASE` for a
    /// planet relaying into a base, which is neither of the other two. Unread when
    /// `has_attack_auto` is false.
    pub auto_target_tier: u8,
    pub auto_threshold: u32,
    pub near_friendly_sun: bool,
    pub under_attack: bool,
    /// One of the `OWNER_REL_*` constants.
    pub owner_rel: u8,
    /// Planets of the caller within `SUN_RADIUS` (sun subject only).
    pub nearby_planets: u32,
    /// Percent of this galaxy's suns held by the caller and their clan.
    pub sun_control_pct: u32,
    /// Whether this body currently satisfies the full collapse gate.
    pub collapse_ready: bool,
    /// Where this body's per-body targeting actions would aim: a planet's nearest
    /// friendly sun, or a sun's own galaxy black hole. 0 when there is none, which
    /// makes those actions a no-op rather than an error.
    pub nearest_target: u64,
    /// Smallest payload this body's send action is accepted at, already folding in the
    /// Conversion discount and the border toll. Produced by `payload_floor` — the same
    /// call `launch_*_as` gates on — so the preview cannot disagree with the launcher.
    /// 0 when the request sends nothing, `FLOOR_UNREACHABLE` when the target galaxy takes
    /// no launch at all.
    ///
    /// The floor arrives here pre-computed rather than as ingredients on purpose: with no
    /// unit cost and no border toll reachable from `BodyFacts`, `action_outcome`
    /// physically cannot re-derive a floor, which is how the two drifted apart before.
    pub payload_floor: u32,
    /// Lowest threshold this body's relay action is accepted at, from
    /// `relay_threshold_range`. 0 when the request sets no automation,
    /// `FLOOR_UNREACHABLE` when the target galaxy takes no relay at all.
    pub threshold_floor: u32,
    /// Whether this body's change would land on a body another player owns: the picked
    /// target, the named player's planets, or this sun's galaxy black hole. What
    /// `body_cpu_cost` prices at `CPU_HOSTILE_TARGET_COST`.
    pub target_hostile: bool,
}

/// The `payload_floor` / `threshold_floor` of a body whose target galaxy is unreachable.
///
/// Tested for by name in `send_outcome` and `relay_outcome` rather than left to the
/// ordinary `payload < floor` comparison: a body sitting on `u32::MAX` probes would
/// compare equal and slip through as a change the reducer then refuses.
pub(crate) const FLOOR_UNREACHABLE: u32 = u32::MAX;

/// Number of operands `op` takes, or `None` if `op` is not a filter.
pub(crate) fn filter_arity(op: u8) -> Option<usize> {
    match op {
        F_WITHIN_RADIUS => Some(3),
        F_PROBES_GT | F_PROBES_LT | F_IN_GALAXY | F_LEVEL_GT | F_LEVEL_LT | F_LEVEL_EQ
        | F_AUTO_THRESHOLD_GT | F_AUTO_THRESHOLD_LT | F_PLANETS_IN_RADIUS_GT
        | F_SUN_CONTROL_GTE | F_NEAR_TRIGGER => Some(1),
        F_MAX_LEVEL | F_NOT_MAX_LEVEL | F_CAN_UPGRADE | F_HAS_UPGRADE_AUTO
        | F_NO_UPGRADE_AUTO | F_NEAR_FRIENDLY_SUN | F_NOT_NEAR_FRIENDLY_SUN
        | F_HAS_ATTACK_AUTO | F_NO_ATTACK_AUTO | F_AUTO_TARGETS_SAME_TIER
        | F_AUTO_TARGETS_UPPER_TIER | F_NO_AUTOMATION | F_UNDER_ATTACK
        | F_OWNER_MINE | F_OWNER_NEUTRAL | F_OWNER_HOSTILE | F_COLLAPSE_READY => Some(0),
        _ => None,
    }
}

pub(crate) fn filter_allows_subject(op: u8, subject: u8) -> bool {
    match op {
        // Every subject has a garrison and a position.
        F_PROBES_GT | F_PROBES_LT | F_WITHIN_RADIUS => true,
        // The one position filter a base cannot answer: `Base` has no `galaxy_id`, by
        // design — a base belongs to no galaxy and outlives the one it stands in. Its
        // `galaxy_id` fact would silently flip to 0 the moment a galaxy it happens to sit
        // inside is destroyed, with no event and no row change, so this is excluded rather
        // than resolved geometrically; `F_WITHIN_RADIUS` already says what a player means
        // by "bases near this galaxy" without pretending a base belongs to one.
        F_IN_GALAXY => subject != SUBJECT_BASE,
        // Levels and the upgrade price: planets and bases both have them.
        F_LEVEL_GT | F_LEVEL_LT | F_LEVEL_EQ | F_MAX_LEVEL | F_NOT_MAX_LEVEL
        | F_CAN_UPGRADE => subject == SUBJECT_PLANET || subject == SUBJECT_BASE,
        // Upgrade automation, sun proximity and "idle" stay planet-only: no tech reaches
        // a base, and the gate a base grants is answered about the planets around it, not
        // about the base, and it carries no automation of its own.
        F_HAS_UPGRADE_AUTO | F_NO_UPGRADE_AUTO
        | F_NEAR_FRIENDLY_SUN | F_NOT_NEAR_FRIENDLY_SUN
        | F_NO_AUTOMATION => subject == SUBJECT_PLANET,
        // Planets and suns both launch from automation and can be attacked.
        F_HAS_ATTACK_AUTO | F_NO_ATTACK_AUTO | F_AUTO_TARGETS_SAME_TIER
        | F_AUTO_TARGETS_UPPER_TIER | F_AUTO_THRESHOLD_GT | F_AUTO_THRESHOLD_LT
        | F_UNDER_ATTACK => subject == SUBJECT_PLANET || subject == SUBJECT_SUN,
        F_PLANETS_IN_RADIUS_GT => subject == SUBJECT_SUN,
        // The black hole and base subjects are the only ones that list bodies the caller
        // may not own.
        F_OWNER_MINE | F_OWNER_NEUTRAL | F_OWNER_HOSTILE =>
            subject == SUBJECT_BLACK_HOLE || subject == SUBJECT_BASE,
        F_COLLAPSE_READY | F_SUN_CONTROL_GTE => subject == SUBJECT_BLACK_HOLE,
        // The bodies a trigger can send from or rearrange around an event.
        F_NEAR_TRIGGER => subject == SUBJECT_PLANET || subject == SUBJECT_SUN,
        _ => false,
    }
}

/// Filters that cannot coexist because no body could satisfy both.
pub(crate) fn filters_conflict(a: u8, b: u8) -> bool {
    let pair = |x: u8, y: u8| (a == x && b == y) || (a == y && b == x);
    pair(F_HAS_UPGRADE_AUTO, F_NO_UPGRADE_AUTO)
        || pair(F_HAS_ATTACK_AUTO, F_NO_ATTACK_AUTO)
        || pair(F_NEAR_FRIENDLY_SUN, F_NOT_NEAR_FRIENDLY_SUN)
        || pair(F_MAX_LEVEL, F_NOT_MAX_LEVEL)
        || pair(F_AUTO_TARGETS_SAME_TIER, F_AUTO_TARGETS_UPPER_TIER)
        // A maxed planet has nothing to upgrade to, and cannot be below a level cap.
        || pair(F_MAX_LEVEL, F_CAN_UPGRADE)
        || pair(F_MAX_LEVEL, F_LEVEL_LT)
        // An exact level pins what the range filters would bound.
        || pair(F_LEVEL_EQ, F_LEVEL_GT)
        || pair(F_LEVEL_EQ, F_LEVEL_LT)
        // "No automation at all" contradicts requiring either kind.
        || pair(F_NO_AUTOMATION, F_HAS_UPGRADE_AUTO)
        || pair(F_NO_AUTOMATION, F_HAS_ATTACK_AUTO)
        // Ownership is exactly one of the three.
        || pair(F_OWNER_MINE, F_OWNER_NEUTRAL)
        || pair(F_OWNER_MINE, F_OWNER_HOSTILE)
        || pair(F_OWNER_NEUTRAL, F_OWNER_HOSTILE)
        // Only a black hole you own can be collapse-ready.
        || pair(F_COLLAPSE_READY, F_OWNER_NEUTRAL)
        || pair(F_COLLAPSE_READY, F_OWNER_HOSTILE)
        // The event's distance filter becomes a `F_WITHIN_RADIUS` at fire time, and a
        // request may carry that filter only once.
        || pair(F_NEAR_TRIGGER, F_WITHIN_RADIUS)
}

/// A filter that only means something alongside another one. Asking about the
/// automation's target or threshold presumes the body has automation at all.
pub(crate) fn filter_requires(op: u8) -> Option<u8> {
    match op {
        F_AUTO_TARGETS_SAME_TIER | F_AUTO_TARGETS_UPPER_TIER
        | F_AUTO_THRESHOLD_GT | F_AUTO_THRESHOLD_LT => Some(F_HAS_ATTACK_AUTO),
        _ => None,
    }
}

/// CPU one body costs for this action when its target is not another player's. The total
/// a command spends is the sum over the bodies it actually changes; `body_cpu_cost` raises
/// a change aimed at another player's body to `CPU_HOSTILE_TARGET_COST`.
///
/// Upkeep and logistics inside your own empire cost 1, so automating chores stays cheap.
/// Resolving an unclaimed target is expansion: 20 for a planet (1,500 to a full pool) and
/// 30 for a sun. Attacking a chosen player's planets is hostile by definition, so it lists
/// the hostile price.
///
/// Must mirror `ACTION_CPU_COST` in client/src/commandCenter.ts; shared/fixtures/cpu-costs.json
/// fails the build if the two drift.
pub(crate) fn action_cpu_cost(action: u8) -> u32 {
    // An unknown op never reaches here: `action_allows_subject` rejects it first. Priced at
    // a full pool rather than free so a new action added without a price is unusable
    // instead of unlimited.
    balance::ACTION_CPU_COSTS
        .iter()
        .find(|(_, op, _)| *op == action)
        .map_or(CPU_MAX, |(_, _, cpu)| *cpu)
}

/// CPU per changed body whose target another player owns. See `body_cpu_cost`.
pub(crate) const CPU_HOSTILE_TARGET_COST: u32 = balance::CPU_HOSTILE_TARGET_COST;

/// CPU one changed body costs: the action's own price, or `CPU_HOSTILE_TARGET_COST` when
/// the body's target belongs to another player, whichever is higher. Upkeep and moving
/// probes between your own bodies stay cheap; attacking costs what it always did per enemy
/// body, so the Command Center buys reach over an empire, not over other players.
///
/// Per body rather than per action: a sun's black hole differs from galaxy to galaxy, so
/// one command can aim at its own black holes and at someone else's at the same time.
pub(crate) fn body_cpu_cost(action: u8, target_hostile: bool) -> u32 {
    let own = action_cpu_cost(action);
    if target_hostile { own.max(CPU_HOSTILE_TARGET_COST) } else { own }
}

/// Whether a body held by `owner` is another player's as far as CPU is concerned: held by
/// someone who is neither the caller nor a clan ally. Unclaimed is expansion, not attack.
pub(crate) fn owner_hostile(ctx: &ReducerContext, caller: Identity, owner: Option<Identity>) -> bool {
    owner.is_some_and(|o| o != caller && !are_allied(ctx, o, caller))
}

pub(crate) fn action_allows_subject(action: u8, subject: u8) -> bool {
    match action {
        A_SET_UPGRADE_AUTO | A_CLEAR_UPGRADE_AUTO | A_UPGRADE_ONCE | A_UPGRADE_MAX
        | A_CLEAR_ATTACK_AUTO | A_RELAY_NEAREST_SUN | A_RELAY_PICKED_TARGET
        | A_SEND_NEAREST_SUN | A_SEND_PICKED_TARGET | A_SEND_NEAREST_NEUTRAL_PLANET
        | A_SEND_NEAREST_NEUTRAL_SUN | A_SEND_NEAREST_PLAYER_PLANET
        | A_SEND_TRIGGER_TARGET => subject == SUBJECT_PLANET,
        A_RELAY_BLACK_HOLE | A_RELAY_PICKED_SUN | A_CLEAR_RELAY | A_SEND_BLACK_HOLE
        | A_SEND_PICKED_SUN | A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN => subject == SUBJECT_SUN,
        A_UPGRADE_BASE_ONCE | A_UPGRADE_BASE_MAX => subject == SUBJECT_BASE,
        // Selecting is not a write, so every subject takes it. Black holes have no
        // bulk action beyond it: you hold a handful, and collapsing a galaxy stays a
        // deliberate per-galaxy click. `run_command` still refuses this op — it is
        // valid to store and to count, not to run.
        A_SELECT_ON_MAP => true,
        // Counting is not a write either. A watch is how a black-hole query gets a
        // server-side action at all: "ready to collapse" is worth being told about.
        A_NOTIFY => true,
        _ => false,
    }
}

/// Inclusive range `action_value` must fall in, or `None` if the action ignores it.
pub(crate) fn action_value_range(action: u8) -> Option<(u32, u32)> {
    // A watch's operand is the match count it waits for, not a launch or a threshold.
    if action == A_NOTIFY {
        return Some((1, WATCH_THRESHOLD_MAX));
    }
    // A percentage, like the send it becomes at fire time.
    if action == A_SEND_TRIGGER_TARGET {
        return Some((COMMAND_PERCENT_MIN, COMMAND_PERCENT_MAX));
    }
    // Derived from the pairing lookups rather than from its own list of actions, so a new
    // send or relay cannot be added without a pairing — it would fall through to `None`
    // and fail its own operand validation immediately instead of silently inheriting a
    // plausible range. `req` is synthesised because the range is per ACTION, not per body:
    // `request_valid` runs before a single row is read and cannot know a body's galaxy, so
    // it states the widest range any body could accept and `relay_outcome` narrows it
    // per body against `BodyFacts.threshold_floor`.
    let probe = CommandRequest {
        subject: SUBJECT_PLANET,
        filters: Vec::new(),
        action,
        action_value: 0,
        target_id: 0,
        // Both variants are consulted below; a picked target's real kind is unknown here.
        target_is_sun: false,
    };
    if request_launch_kind(&probe).is_some() {
        return Some((COMMAND_PERCENT_MIN, COMMAND_PERCENT_MAX));
    }
    // The widest threshold range any body could accept: the lowest floor and the highest
    // ceiling across both target kinds, in-galaxy (a border only ever raises the floor).
    if req_relay_takes_threshold(action) {
        let mut lo = u32::MAX;
        let mut hi = 0;
        for target_is_sun in [false, true] {
            if let Some(kind) = request_relay_kind(&CommandRequest { target_is_sun, ..probe.clone() }) {
                // In-galaxy, so never `None`: a toll of 0 is always crossable.
                if let Some((f, c)) = relay_threshold_range(kind, 0) {
                    lo = lo.min(f);
                    hi = hi.max(c);
                }
            }
        }
        return Some((lo, hi));
    }
    None
}

/// Whether the player picks this relay's threshold. Every relay action does; the send and
/// clear actions carry a percentage or nothing at all.
pub(crate) fn req_relay_takes_threshold(action: u8) -> bool {
    matches!(
        action,
        A_RELAY_NEAREST_SUN | A_RELAY_PICKED_TARGET | A_RELAY_BLACK_HOLE | A_RELAY_PICKED_SUN
    )
}

/// What kind of map-picked target the action needs: 0 none, 1 a planet or a sun,
/// 2 a sun specifically.
pub(crate) fn action_target_requirement(action: u8) -> u8 {
    match action {
        A_RELAY_PICKED_TARGET | A_SEND_PICKED_TARGET => 1,
        A_RELAY_PICKED_SUN | A_SEND_PICKED_SUN => 2,
        _ => 0,
    }
}

/// Probes that would actually leave the body for a "send N%" action. Floors, so a
/// small garrison at a low percentage contributes nothing and is reported as skipped
/// rather than silently launching a zero-probe swarm (which the launch reducers reject).
pub(crate) fn payload_for(percent: u32, probes: u64) -> u64 {
    // u128: `probes * percent` overflows u64 for a garrison past ~1.8e17.
    ((u128::from(probes) * u128::from(percent)) / 100) as u64
}

/// Whether one filter holds for one body. Pure by construction: everything it needs
/// is already in `BodyFacts`.
pub(crate) fn filter_matches(f: &CommandFilter, b: &BodyFacts) -> bool {
    // Missing operands cannot match; `request_valid` rejects them long before here.
    let v0 = f.values.first().copied().unwrap_or(0);
    match f.op {
        F_PROBES_GT => i128::from(b.probes) > i128::from(v0),
        F_PROBES_LT => i128::from(b.probes) < i128::from(v0),
        F_IN_GALAXY => b.galaxy_id == v0 as u64,
        F_WITHIN_RADIUS => {
            let (x, y, d) = (v0, f.values[1], f.values[2]);
            let (dx, dy) = ((b.x as i64) - x, (b.y as i64) - y);
            dx * dx + dy * dy <= d * d
        }
        F_LEVEL_GT => (b.level as i64) > v0,
        F_LEVEL_LT => (b.level as i64) < v0,
        F_LEVEL_EQ => (b.level as i64) == v0,
        F_MAX_LEVEL => b.level >= MAX_LEVEL,
        F_NOT_MAX_LEVEL => b.level < MAX_LEVEL,
        F_CAN_UPGRADE => b.level < MAX_LEVEL && b.probes >= u64::from(b.upgrade_cost),
        F_HAS_UPGRADE_AUTO => b.has_upgrade_auto,
        F_NO_UPGRADE_AUTO => !b.has_upgrade_auto,
        F_NEAR_FRIENDLY_SUN => b.near_friendly_sun,
        F_NOT_NEAR_FRIENDLY_SUN => !b.near_friendly_sun,
        F_HAS_ATTACK_AUTO => b.has_attack_auto,
        F_NO_ATTACK_AUTO => !b.has_attack_auto,
        F_AUTO_TARGETS_SAME_TIER => b.has_attack_auto && b.auto_target_tier == AUTO_TIER_SAME,
        F_AUTO_TARGETS_UPPER_TIER => b.has_attack_auto && b.auto_target_tier == AUTO_TIER_UPPER,
        F_AUTO_THRESHOLD_GT => b.has_attack_auto && (b.auto_threshold as i64) > v0,
        F_AUTO_THRESHOLD_LT => b.has_attack_auto && (b.auto_threshold as i64) < v0,
        F_NO_AUTOMATION => !b.has_upgrade_auto && !b.has_attack_auto,
        F_UNDER_ATTACK => b.under_attack,
        F_PLANETS_IN_RADIUS_GT => (b.nearby_planets as i64) > v0,
        F_OWNER_MINE => b.owner_rel == OWNER_REL_MINE,
        F_OWNER_NEUTRAL => b.owner_rel == OWNER_REL_NEUTRAL,
        F_OWNER_HOSTILE => b.owner_rel == OWNER_REL_HOSTILE,
        F_COLLAPSE_READY => b.collapse_ready,
        F_SUN_CONTROL_GTE => (b.sun_control_pct as i64) >= v0,
        // Only reached by a preview, which has no event: every body might be near the next
        // one. A run never sees it, because `resolve_trigger_request` replaces it.
        F_NEAR_TRIGGER => true,
        _ => false,
    }
}

pub(crate) fn all_filters_match(filters: &[CommandFilter], b: &BodyFacts) -> bool {
    filters.iter().all(|f| filter_matches(f, b))
}

/// What applying `req`'s action to `b` would do, before anything is written.
/// Returns one of the `OUTCOME_*` constants.
/// Which pairing this request launches at, from this body's point of view. The lookup
/// that picks BOTH the floor and the reducer, so an action cannot be priced as one
/// pairing and executed as another. The picked-target actions resolve on `target_is_sun`.
pub(crate) fn request_launch_kind(req: &CommandRequest) -> Option<LaunchKind> {
    match req.action {
        A_SEND_NEAREST_SUN | A_SEND_NEAREST_NEUTRAL_SUN => Some(LaunchKind::PlanetSun),
        A_SEND_NEAREST_NEUTRAL_PLANET | A_SEND_NEAREST_PLAYER_PLANET => Some(LaunchKind::PlanetPlanet),
        A_SEND_PICKED_TARGET => Some(if req.target_is_sun {
            LaunchKind::PlanetSun
        } else {
            LaunchKind::PlanetPlanet
        }),
        A_SEND_BLACK_HOLE => Some(LaunchKind::SunBlackHole),
        A_SEND_PICKED_SUN | A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN => Some(LaunchKind::SunSun),
        _ => None,
    }
}

/// The automation counterpart of `request_launch_kind`.
pub(crate) fn request_relay_kind(req: &CommandRequest) -> Option<LaunchKind> {
    match req.action {
        A_RELAY_NEAREST_SUN => Some(LaunchKind::PlanetSun),
        A_RELAY_PICKED_TARGET => Some(if req.target_is_sun {
            LaunchKind::PlanetSun
        } else {
            LaunchKind::PlanetPlanet
        }),
        A_RELAY_BLACK_HOLE => Some(LaunchKind::SunBlackHole),
        A_RELAY_PICKED_SUN => Some(LaunchKind::SunSun),
        _ => None,
    }
}

/// Where this action aims from this body: the id picked on the map for the picked-target
/// actions, the body's own resolved candidate otherwise. 0 means nothing to aim at, which
/// every caller treats as a no-op rather than an error.
pub(crate) fn action_target_for(req: &CommandRequest, b: &BodyFacts) -> u64 {
    if action_target_requirement(req.action) != 0 {
        req.target_id
    } else {
        b.nearest_target
    }
}

/// What applying `req`'s action to `b` would do, before anything is written.
/// Returns one of the `OUTCOME_*` constants.
///
/// Holds no floor, no unit cost and no tier flag of its own: every number arrives on
/// `BodyFacts` from the same `launch_spec` calls the reducers gate on, and every tier
/// question is asked of `LaunchKind`. What is left is shape — is there a target, is it
/// me, is the row already what we would write.
pub(crate) fn action_outcome(req: &CommandRequest, b: &BodyFacts) -> u8 {
    let noop = |cond: bool| if cond { OUTCOME_CHANGE } else { OUTCOME_NOOP };
    match req.action {
        // Automation on a maxed planet is dropped by `reschedule_planet_automation`
        // as stale, so setting it there changes nothing.
        A_SET_UPGRADE_AUTO => noop(!b.has_upgrade_auto && b.level < MAX_LEVEL),
        A_CLEAR_UPGRADE_AUTO => noop(b.has_upgrade_auto),
        A_UPGRADE_ONCE | A_UPGRADE_MAX => {
            noop(b.level < MAX_LEVEL && b.probes >= u64::from(b.upgrade_cost))
        }
        A_CLEAR_ATTACK_AUTO | A_CLEAR_RELAY => noop(b.has_attack_auto),
        // Unlike every other action, the base subject lists bodies the caller does not
        // own: without the ownership term, a fat enemy base would report `OUTCOME_CHANGE`,
        // `run_command_slice` would call `do_upgrade_base` on it, the reducer would refuse
        // on ownership, and that would land on the `refused > 0` branch there — a warning
        // meant for "the evaluator and the reducer disagree", logged on every single run
        // over somebody else's base instead.
        A_UPGRADE_BASE_ONCE | A_UPGRADE_BASE_MAX => {
            noop(b.owner_rel == OWNER_REL_MINE && b.level < MAX_LEVEL && b.probes >= u64::from(b.upgrade_cost))
        }
        // Every match is selected, or counted, by definition.
        A_SELECT_ON_MAP | A_NOTIFY => OUTCOME_CHANGE,
        // A preview of a trigger's send, which has no event to aim at: a planet that would
        // launch anything at all counts. The run prices the real target.
        A_SEND_TRIGGER_TARGET => noop(payload_for(req.action_value, b.probes) >= 1),
        _ => match (request_launch_kind(req), request_relay_kind(req)) {
            (Some(kind), None) => send_outcome(req, b, kind),
            (None, Some(kind)) => relay_outcome(req, b, kind),
            _ => OUTCOME_NOOP,
        },
    }
}

/// A launch: does it have somewhere to go, and does the payload clear the floor the
/// launch reducer will gate on?
pub(crate) fn send_outcome(req: &CommandRequest, b: &BodyFacts, kind: LaunchKind) -> u8 {
    let target = action_target_for(req, b);
    // A galaxy with nothing left to aim at resolves to 0. That is a no-op, not an error:
    // the body simply has nowhere to expand.
    if target == 0 {
        return OUTCOME_NOOP;
    }
    // Sending at yourself is not a thing the launch reducers allow — but only a same-tier
    // pairing can express it, since the two tiers draw ids from different tables.
    if same_tier(kind) && target == b.id {
        return OUTCOME_NOOP;
    }
    if b.payload_floor == FLOOR_UNREACHABLE
        || payload_for(req.action_value, b.probes) < u64::from(b.payload_floor.max(1))
    {
        OUTCOME_UNDER_FLOOR
    } else {
        OUTCOME_CHANGE
    }
}

/// An automation: same target questions, then the threshold the setter would actually
/// write against the range it enforces, then whether the row is already identical.
pub(crate) fn relay_outcome(req: &CommandRequest, b: &BodyFacts, kind: LaunchKind) -> u8 {
    let target = action_target_for(req, b);
    if target == 0 {
        return OUTCOME_NOOP;
    }
    // A body aimed at itself would relay into its own garrison forever.
    if same_tier(kind) && target == b.id {
        return OUTCOME_NOOP;
    }
    // `threshold_floor` is this body's `relay_threshold_range(kind, ..).0`, the same bound
    // the setter checks the request against before storing it verbatim.
    let stored = req.action_value;
    if b.threshold_floor == FLOOR_UNREACHABLE || stored < b.threshold_floor {
        return OUTCOME_UNDER_FLOOR;
    }
    if b.has_attack_auto
        && b.auto_target_id == target
        && b.auto_target_tier == relay_target_tier(kind)
        && b.auto_threshold == stored
    {
        OUTCOME_NOOP
    } else {
        OUTCOME_CHANGE
    }
}

/// Reject any query the panel would refuse to build. Runs before a single row is
/// read, matching how the threshold reducers validate first.
/// Resolve the `target_player` argument that rides beside a request. An empty string
/// means "no player named", which is what every action but
/// `A_SEND_NEAREST_PLAYER_PLANET` must send.
pub(crate) fn parse_target_player(hex: &str) -> Result<Identity, String> {
    if hex.is_empty() {
        return Ok(Identity::ZERO);
    }
    parse_identity(hex)
}

/// Whether the action aims at a player named in the request rather than at a body.
pub(crate) fn action_needs_target_player(action: u8) -> bool {
    nearest_target_kind(action) == TARGET_KIND_PLAYER_PLANET
}

/// That the named player actually exists. Split out of `request_valid` because it is
/// the one check that needs a row lookup, and `request_valid` is kept pure so the whole
/// evaluator stays unit-testable without a `ReducerContext`.
pub(crate) fn target_player_exists(ctx: &ReducerContext, req: &CommandRequest, target_player: Identity) -> Result<(), String> {
    if action_needs_target_player(req.action)
        && ctx.db.player().identity().find(target_player).is_none()
    {
        return Err("Player not found".to_string());
    }
    Ok(())
}

pub(crate) fn request_valid(req: &CommandRequest, target_player: Identity) -> Result<(), String> {
    // An explicit list rather than a bound check: a bound quietly accepts the next
    // subject id ever appended here before its own arms exist elsewhere
    // (`command_summary`'s `_ => "planet"`, `command_subject_ids`'s `_ => Vec::new()`), so
    // this forces the next subject's author to touch a list instead of a comparison.
    if !matches!(req.subject, SUBJECT_PLANET | SUBJECT_SUN | SUBJECT_BLACK_HOLE | SUBJECT_BASE) {
        return Err("Unknown subject".to_string());
    }
    if req.filters.len() > COMMAND_MAX_FILTERS {
        return Err(format!("At most {} filters", COMMAND_MAX_FILTERS));
    }

    for (i, f) in req.filters.iter().enumerate() {
        let arity = filter_arity(f.op).ok_or("Unknown filter")?;
        if f.values.len() != arity {
            return Err("Wrong number of filter operands".to_string());
        }
        if !filter_allows_subject(f.op, req.subject) {
            return Err("Filter does not apply to this subject".to_string());
        }
        if f.op == F_WITHIN_RADIUS && f.values[2] < 0 {
            return Err("Radius must not be negative".to_string());
        }
        if f.op == F_NEAR_TRIGGER && f.values[0] < 0 {
            return Err("Radius must not be negative".to_string());
        }
        for other in req.filters.iter().skip(i + 1) {
            if other.op == f.op {
                return Err("Duplicate filter".to_string());
            }
            if filters_conflict(f.op, other.op) {
                return Err("Contradictory filters".to_string());
            }
        }
        if let Some(required) = filter_requires(f.op) {
            if !req.filters.iter().any(|o| o.op == required) {
                return Err("Filter needs the automation filter alongside it".to_string());
            }
        }
    }

    // An impossible range is always a mistake: the panel disables Apply on one, so
    // reaching here means the request was hand-built.
    let value_of = |op: u8| req.filters.iter().find(|f| f.op == op).map(|f| f.values[0]);
    for (gt, lt) in [
        (F_PROBES_GT, F_PROBES_LT),
        (F_LEVEL_GT, F_LEVEL_LT),
        (F_AUTO_THRESHOLD_GT, F_AUTO_THRESHOLD_LT),
    ] {
        if let (Some(lo), Some(hi)) = (value_of(gt), value_of(lt)) {
            // `> lo` and `< hi` leaves nothing unless there is an integer between them.
            if lo + 1 >= hi {
                return Err("No body can match that range".to_string());
            }
        }
    }

    if !action_allows_subject(req.action, req.subject) {
        return Err("Action does not apply to this subject".to_string());
    }
    if let Some((min, max)) = action_value_range(req.action) {
        if req.action_value < min || req.action_value > max {
            return Err(format!("Value must be between {} and {}", min, max));
        }
    }
    match action_target_requirement(req.action) {
        0 => {}
        1 => {
            if req.target_id == 0 {
                return Err("Pick a target on the map".to_string());
            }
        }
        _ => {
            if req.target_id == 0 || !req.target_is_sun {
                return Err("Pick a sun on the map".to_string());
            }
        }
    }

    // The target player is checked both ways round: an action that needs one must name
    // a real player, and an action that does not must name nobody, so a stray argument
    // cannot ride along on a request that never reads it.
    if action_needs_target_player(req.action) {
        if target_player == Identity::ZERO {
            return Err("Choose a player".to_string());
        }
    } else if target_player != Identity::ZERO {
        return Err("That action takes no player".to_string());
    }
    Ok(())
}

/// Which candidate set the action resolves `nearest_target` against, and so which
/// one a slice has to collect. `TARGET_KIND_NONE` means the action ignores the field
/// and neither side pays for the scan.
pub(crate) fn nearest_target_kind(action: u8) -> u8 {
    match action {
        A_RELAY_NEAREST_SUN | A_SEND_NEAREST_SUN => TARGET_KIND_FRIENDLY_SUN,
        A_SEND_NEAREST_NEUTRAL_SUN | A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN => TARGET_KIND_NEUTRAL_SUN,
        A_SEND_NEAREST_NEUTRAL_PLANET => TARGET_KIND_NEUTRAL_PLANET,
        A_SEND_NEAREST_PLAYER_PLANET => TARGET_KIND_PLAYER_PLANET,
        A_RELAY_BLACK_HOLE | A_SEND_BLACK_HOLE => TARGET_KIND_BLACK_HOLE,
        _ => TARGET_KIND_NONE,
    }
}

pub(crate) fn request_needs_nearest_target(req: &CommandRequest) -> bool {
    nearest_target_kind(req.action) != TARGET_KIND_NONE
}

pub(crate) fn request_needs_under_attack(req: &CommandRequest) -> bool {
    req.filters.iter().any(|f| f.op == F_UNDER_ATTACK)
}

pub(crate) fn request_needs_near_friendly_sun(req: &CommandRequest) -> bool {
    req.filters.iter().any(|f| f.op == F_NEAR_FRIENDLY_SUN || f.op == F_NOT_NEAR_FRIENDLY_SUN)
}

pub(crate) fn request_needs_nearby_planets(req: &CommandRequest) -> bool {
    req.filters.iter().any(|f| f.op == F_PLANETS_IN_RADIUS_GT)
}

// ── Running a command ─────────────────────────────────────────────────────────
//
// A command over a large empire cannot run in one transaction, so it runs in
// bounded slices: each pass examines at most `COMMAND_SCAN_LIMIT` bodies and
// changes at most `COMMAND_BATCH_SIZE` of them, then schedules a continuation from
// the last id it looked at. Filters are re-evaluated on resume rather than the id
// list being snapshotted, which is the same best-effort-at-processing-time
// behaviour `reschedule_planet_automation` already has.

/// Bodies mutated per transaction.
pub(crate) const COMMAND_BATCH_SIZE: u32 = balance::COMMAND_BATCH_SIZE;
/// Bodies examined per transaction, whether or not they match. Bounds the cost of
/// a very selective filter over a very large empire.
pub(crate) const COMMAND_SCAN_LIMIT: usize = 1000;
/// Delay before a continuation slice runs, counted from the START of the current slice
/// (`ctx.timestamp`), so it has to clear a slice's own run time to leave the reducer thread
/// any room for everyone else. See the balance entry for the measured numbers.
pub(crate) const COMMAND_CONTINUATION_DELAY_MS: u64 = balance::COMMAND_CONTINUATION_DELAY_MS;

#[table(accessor = command_continuation_schedule, scheduled(process_command_continuation))]
pub struct CommandContinuationSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    pub owner_id: Identity,
    pub request: CommandRequest,
    /// Resume strictly above this body id.
    pub cursor: u64,
    pub matched_so_far: u32,
    pub changed_so_far: u32,
    pub skipped_so_far: u32,
    /// The player `A_SEND_NEAREST_PLAYER_PLANET` aims at; `Identity::ZERO` for every
    /// other action.
    ///
    /// A column of its own rather than a field on `CommandRequest`, because `request`
    /// is a column of this table: widening that struct changes an existing column's
    /// type, which SpacetimeDB refuses without a manual migration. A new last column
    /// with a default is the additive shape the automigration does accept, the same
    /// reasoning as `Planet.owner_key`.
    #[default(Identity::ZERO)]
    pub target_player: Identity,
    /// The preset a scheduled run came from, so its final tally can be written back onto
    /// that row when the last slice finishes; zero for a run started from Apply. Another
    /// additive last column, for the reason `target_player` gives.
    #[default(0u64)]
    pub preset_id: u64,
}

/// One Command Center query the player saved under a name, so a sweep they run every
/// session can be rebuilt with one click instead of one filter at a time.
///
/// `target_player` sits beside `request` rather than inside it for the same reason it
/// does on `CommandContinuationSchedule`: `CommandRequest` is a column here too.
#[table(accessor = command_preset, public)]
pub struct CommandPreset {
    #[primary_key]
    #[auto_inc]
    pub preset_id: u64,
    #[index(btree)]
    pub owner_id: Identity,
    pub name: String,
    pub request: CommandRequest,
    /// The player a player-targeting action aims at; `Identity::ZERO` for every other
    /// action.
    pub target_player: Identity,
    /// Minutes between automatic runs; zero when the preset is not scheduled. The timer
    /// itself is the matching `command_schedule` row, this is what the panel reads.
    #[default(0u32)]
    pub interval_minutes: u32,
    /// Millis since the epoch of the next automatic run; zero when not scheduled.
    #[default(0u64)]
    pub next_run_ms: u64,
    /// Millis since the epoch of the last fire; zero before the first.
    #[default(0u64)]
    pub last_run_ms: u64,
    /// What the last fire did, one of the `SCHEDULE_STATUS_*` codes.
    #[default(0u8)]
    pub last_run_status: u8,
    /// Bodies the last automatic run changed. Written when the run's final slice finishes,
    /// so over a large empire it lands a moment after `last_run_status` does.
    #[default(0u32)]
    pub last_run_changed: u32,
    /// Run on as many bodies as the pool pays for instead of refusing the whole command,
    /// on a scheduled fire and on Apply once the panel has loaded the preset. Off for
    /// every preset saved before the option existed, which is how they behaved.
    #[default(false)]
    pub allow_partial: bool,
    /// The body id a partial preset's next scheduled fire starts strictly above: the last
    /// body a run the pool stopped reached, or zero to start from the first. Written when a
    /// run's final slice finishes (`next_resume_cursor`); zero for old rows, which is where
    /// a preset that never ran partially starts.
    #[default(0u64)]
    pub resume_cursor: u64,
    /// For a watch (`A_NOTIFY`): the condition held at the last check. False for every
    /// preset saved before watches existed, none of which is a watch.
    #[default(false)]
    pub watch_active: bool,
    /// For a watch: millis since the epoch of its last alert; zero before the first.
    #[default(0u64)]
    pub watch_last_alert_ms: u64,
    /// For a watch: an alert also queues an email. Off unless the owner turned it on.
    #[default(false)]
    pub watch_email: bool,
    /// The event (`TRIGGER_*`) this preset runs on instead of a timer; `TRIGGER_NONE` for
    /// every preset saved before triggers existed. A preset has a trigger or an interval,
    /// never both.
    #[default(0u8)]
    pub trigger_kind: u8,
    /// An event armed the trigger and its `command_trigger_fire` row is waiting.
    #[default(false)]
    pub trigger_pending: bool,
    /// Millis since the epoch until which the trigger ignores its events; zero when it
    /// has never fired.
    #[default(0u64)]
    pub trigger_quiet_until_ms: u64,
}

/// One armed trigger, fired `TRIGGER_DELAY_MS` after the event that armed it. Carries the
/// event's position, which the near-event filter and the send-to-event action resolve
/// against when it runs.
#[table(accessor = command_trigger_fire, scheduled(process_command_trigger_fire))]
pub struct CommandTriggerFire {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    #[index(btree)]
    pub preset_id: u64,
    pub event_x: i32,
    pub event_y: i32,
}

/// A watch email waiting to be sent. Written by `fire_watch`, read and deleted by the
/// web server (`ack_watch_email`) once Resend has the mail, so the table only ever holds
/// what is still owed. Private: it carries nothing a player should read, and the web
/// server's service identity reads it as the database owner.
///
/// The preset's name and subject are copied in rather than looked up at send time, so a
/// preset renamed or deleted in between still sends the alert that actually fired.
#[table(accessor = watch_email_outbox, private)]
pub struct WatchEmailOutbox {
    #[primary_key]
    #[auto_inc]
    pub id: u64,
    pub player_id: Identity,
    pub preset_id: u64,
    pub preset_name: String,
    pub subject: u8,
    pub count: u32,
    pub created_at: Timestamp,
}

/// How many watch emails a player has been queued on one UTC day, for
/// `WATCH_EMAIL_MAX_PER_DAY`. One row per player, overwritten when the day turns.
#[table(accessor = watch_email_quota, private)]
pub struct WatchEmailQuota {
    #[primary_key]
    pub player_id: Identity,
    /// Days since the Unix epoch, UTC.
    pub day: u32,
    pub sent: u32,
}

/// The timer behind a scheduled preset: one `ScheduleAt::Interval` row per preset that has
/// an interval set. An interval row is re-fired by the scheduler without being rewritten,
/// the same reason the world loops in `lib.rs` use one; deleting the row is the only way
/// to stop it, which `clear_preset_schedule` does on every path that ends a schedule.
///
/// `preset_id` is indexed rather than unique: a unique-violation on insert panics the
/// reducer, and `clear_preset_schedule` before insert keeps the row single anyway.
///
/// Canonical name `command_schedule2`: renamed to drop a dead `owner_id` column
/// (`fire_preset_schedule` re-derives the owner from the preset row); see the note in
/// `migrations.rs`.
#[table(accessor = command_schedule2, name = "command_schedule2", scheduled(process_command_schedule_v2))]
pub struct CommandSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    #[index(btree)]
    pub preset_id: u64,
}

/// Trim a player-chosen name (a command preset, a body) and strip control characters, or `None` when nothing usable is
/// left. Control characters go for the same reason `log_detail` drops them: a name is
/// rendered straight into the panel, and one of them would shift the row around it.
pub(crate) fn sanitize_display_name(name: &str) -> Option<String> {
    let cleaned: String = name.chars().filter(|c| !c.is_control()).collect();
    let trimmed = cleaned.trim();
    if trimmed.is_empty() {
        return None;
    }
    Some(trimmed.to_string())
}

/// Whether `minutes` is an interval a preset may be scheduled at.
pub(crate) fn schedule_interval_valid(minutes: u32) -> Result<(), String> {
    if !(COMMAND_SCHEDULE_MIN_MINUTES..=COMMAND_SCHEDULE_MAX_MINUTES).contains(&minutes) {
        return Err(format!(
            "Interval must be between {} and {} minutes",
            COMMAND_SCHEDULE_MIN_MINUTES, COMMAND_SCHEDULE_MAX_MINUTES
        ));
    }
    Ok(())
}

/// The period of a schedule row for a preset that runs every `minutes`.
pub(crate) fn schedule_interval_ms(minutes: u32) -> u64 {
    minutes as u64 * 60_000
}

/// Whether the server can run `action` at all. The one op `request_valid` accepts that has
/// nothing to run is `A_SELECT_ON_MAP`: the selection lives in the caller's browser. It is
/// accepted there so a preset can hold it, and refused here so nothing pretends to have
/// swept an empire, whether Apply or a schedule asks.
pub(crate) fn action_schedulable(action: u8) -> Result<(), String> {
    if action == A_SELECT_ON_MAP {
        return Err("Selecting on the map happens in your browser".to_string());
    }
    Ok(())
}

/// Whether a timer can run `req`: the server can run its action, and nothing in it needs a
/// trigger's event. Without the second half `F_NEAR_TRIGGER`, which has no event to measure
/// from on a timer, would match every body.
pub(crate) fn request_schedulable(req: &CommandRequest) -> Result<(), String> {
    action_schedulable(req.action)?;
    require_no_trigger_parts(req)
}

/// Whether Apply may run `action` now. Everything a schedule runs, except a watch: a watch
/// alerts on a change between two checks, and a one-off run has nothing to compare with.
pub(crate) fn action_appliable(action: u8) -> Result<(), String> {
    action_schedulable(action)?;
    if action == A_NOTIFY {
        return Err("A watch runs on a schedule".to_string());
    }
    Ok(())
}

/// What a watch remembers between two checks.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub(crate) struct WatchState {
    /// The condition held at the previous check.
    pub(crate) active: bool,
    /// Millis since the epoch of the last alert; zero before the first.
    pub(crate) last_alert_ms: u64,
}

/// One check of a watch: the state to store and whether to alert.
///
/// Alerts only on a rise (the condition held now and not at the previous check), and only
/// once `window_ms` has passed since the last alert. A rise inside the window is swallowed,
/// not delayed: `active` still records it, so the watch cannot alert later for a condition
/// that has merely kept holding. The next alert needs the condition to drop and rise again.
pub(crate) fn watch_step(prev: WatchState, holds: bool, now_ms: u64, window_ms: u64) -> (WatchState, bool) {
    let rising = holds && !prev.active;
    let outside_window =
        prev.last_alert_ms == 0 || now_ms.saturating_sub(prev.last_alert_ms) >= window_ms;
    let alert = rising && outside_window;
    let last_alert_ms = if alert { now_ms } else { prev.last_alert_ms };
    (WatchState { active: holds, last_alert_ms }, alert)
}

/// Whether one more watch email fits today's quota, and the quota to store if it does.
/// `prev` is the stored `(day, sent)`, if any; a new day starts the count over.
pub(crate) fn watch_email_quota_step(prev: Option<(u32, u32)>, today: u32, max: u32) -> Option<(u32, u32)> {
    let sent = match prev {
        Some((day, sent)) if day == today => sent,
        _ => 0,
    };
    (sent < max).then_some((today, sent + 1))
}

/// The trigger a log type records, or `TRIGGER_NONE`. One table, so a new log type cannot
/// become a trigger without being listed here.
pub(crate) fn trigger_kind_for_log(log_type: &str) -> u8 {
    match log_type {
        t if t == balance::LOG_TYPE_INCOMING => TRIGGER_PLANET_INCOMING,
        t if t == balance::LOG_TYPE_ATTACKED => TRIGGER_PLANET_ATTACKED,
        t if t == balance::LOG_TYPE_LOST => TRIGGER_PLANET_LOST,
        t if t == balance::LOG_TYPE_SUN_INCOMING => TRIGGER_SUN_INCOMING,
        t if t == balance::LOG_TYPE_SUN_ATTACKED => TRIGGER_SUN_ATTACKED,
        _ => TRIGGER_NONE,
    }
}

/// Whether `kind` is an event a preset can run on.
pub(crate) fn trigger_kind_valid(kind: u8) -> bool {
    matches!(
        kind,
        TRIGGER_PLANET_INCOMING | TRIGGER_PLANET_ATTACKED | TRIGGER_PLANET_LOST
            | TRIGGER_SUN_INCOMING | TRIGGER_SUN_ATTACKED
    )
}

/// Whether an event arms the trigger: not while a run is already waiting, and not inside
/// the cooldown after the last fire. Everything else an event does is ignored, which is
/// what keeps a stream of arrivals down to one run.
pub(crate) fn trigger_arms(pending: bool, quiet_until_ms: u64, now_ms: u64) -> bool {
    !pending && now_ms >= quiet_until_ms
}

/// Whether the request uses anything that needs a trigger's event to mean something.
pub(crate) fn request_needs_trigger(req: &CommandRequest) -> bool {
    req.action == A_SEND_TRIGGER_TARGET || req.filters.iter().any(|f| f.op == F_NEAR_TRIGGER)
}

/// Refuse a request that only a trigger can run, from Apply or a timer.
pub(crate) fn require_no_trigger_parts(req: &CommandRequest) -> Result<(), String> {
    if request_needs_trigger(req) {
        return Err("This query runs only on a trigger".to_string());
    }
    Ok(())
}

/// The request a trigger actually runs, with its event filled in: `F_NEAR_TRIGGER` becomes
/// `F_WITHIN_RADIUS` around the event, and `A_SEND_TRIGGER_TARGET` becomes
/// `A_SEND_PICKED_TARGET` at the body the event happened at. `None` when the action needs
/// that body and it is gone. The result is an ordinary request, so it slices, prices and
/// logs like Apply.
pub(crate) fn resolve_trigger_request(
    req: &CommandRequest,
    event: (i32, i32),
    event_body: Option<(u64, bool)>,
) -> Option<CommandRequest> {
    let filters = req
        .filters
        .iter()
        .map(|f| {
            if f.op == F_NEAR_TRIGGER {
                CommandFilter {
                    op: F_WITHIN_RADIUS,
                    values: vec![i64::from(event.0), i64::from(event.1), f.values[0]],
                }
            } else {
                f.clone()
            }
        })
        .collect();
    let mut out = CommandRequest { filters, ..req.clone() };
    if req.action == A_SEND_TRIGGER_TARGET {
        let (id, is_sun) = event_body?;
        out.action = A_SEND_PICKED_TARGET;
        out.target_id = id;
        out.target_is_sun = is_sun;
    }
    Some(out)
}

/// Days since the Unix epoch, UTC, of a millisecond timestamp.
pub(crate) fn utc_day(ms: u64) -> u32 {
    (ms / 86_400_000) as u32
}

#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub(crate) struct CommandTally {
    pub(crate) matched: u32,
    pub(crate) changed: u32,
    pub(crate) skipped: u32,
    /// CPU the changed bodies cost, each priced by `body_cpu_cost`.
    pub(crate) cpu: u32,
    /// What the first change in body-id order costs; zero when nothing changes. A partial
    /// run walks the bodies in that order and stops at the first it cannot pay for, so this
    /// is the price of getting started at all.
    pub(crate) first_cost: u32,
}

impl CommandTally {
    pub(crate) fn add(&mut self, other: CommandTally) {
        self.matched += other.matched;
        self.changed += other.changed;
        self.skipped += other.skipped;
        self.cpu = self.cpu.saturating_add(other.cpu);
        if self.first_cost == 0 {
            self.first_cost = other.first_cost;
        }
    }

    /// Record one changed body costing `cost`.
    pub(crate) fn record_change(&mut self, cost: u32) {
        if self.changed == 0 {
            self.first_cost = cost;
        }
        self.changed += 1;
        self.cpu = self.cpu.saturating_add(cost);
    }
}

/// How one slice of a command ended.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) enum SliceEnd {
    /// The slice hit its scan or batch bound; resume strictly above this body id.
    Continue(u64),
    /// Every body of the subject was examined.
    Done,
    /// The pool could not pay for the next change. The id is the last body examined, which
    /// is where a partial preset's next fire resumes.
    OutOfCpu(u64),
}

/// Where a preset's next scheduled fire starts once a run has ended. A run that got
/// through the whole subject starts the next one over from the first body; one the pool
/// stopped continues after the last body it reached. There is no wrap-around inside a run:
/// CPU left over when a resumed run reaches the end stays in the pool for the next fire.
pub(crate) fn next_resume_cursor(end: SliceEnd) -> u64 {
    match end {
        SliceEnd::OutOfCpu(cursor) => cursor,
        SliceEnd::Done | SliceEnd::Continue(_) => 0,
    }
}

/// Suns in `galaxy_id` owned by `owner` or one of their allies, as (id, x, y).
/// Collected once per galaxy per slice — a per-body scan would be quadratic.
pub(crate) fn friendly_suns_in_galaxy(ctx: &ReducerContext, owner: Identity, galaxy_id: u64) -> Vec<(u64, i32, i32)> {
    ctx.db.sun2().galaxy_id().filter(galaxy_id)
        .filter(|s| match s.owner_id {
            Some(o) => o == owner || are_allied(ctx, o, owner),
            None => false,
        })
        .map(|s| (s.sun_id, s.position_x, s.position_y))
        .collect()
}

/// Unclaimed suns in `galaxy_id`, as (id, x, y). Same shape and the same
/// once-per-galaxy-per-slice caching as `friendly_suns_in_galaxy`. A galaxy holds on
/// the order of 150 suns (`SUN_MIN_SEPARATION` thins them), so the linear
/// `nearest_sun_id` over this list is cheap enough to keep.
pub(crate) fn neutral_suns_in_galaxy(ctx: &ReducerContext, galaxy_id: u64) -> Vec<(u64, i32, i32)> {
    ctx.db.sun2().galaxy_id().filter(galaxy_id)
        .filter(|s| s.owner_id.is_none())
        .map(|s| (s.sun_id, s.position_x, s.position_y))
        .collect()
}

/// Cell size for `BodyGrid`, in grid units. A galaxy is 2 * GALAXY_RADIUS across, so
/// this is at most 32 x 32 cells.
pub(crate) const BODY_GRID_CELL: i32 = 16;

/// Bucketed nearest-body lookup over one galaxy's unclaimed planets. Unlike suns,
/// planets number in the tens of thousands per galaxy, so the linear scan
/// `nearest_sun_id` does would be O(bodies x planets) over a slice.
pub(crate) struct BodyGrid {
    cells: HashMap<(i32, i32), Vec<(u64, i32, i32)>>,
    /// Bodies still in the grid. This used to be an `empty` flag set once in `build`,
    /// which `remove` would have left stale: a grid drained mid-slice would still walk
    /// every ring out to `max_ring` on each remaining query, thousands of empty cell
    /// probes per body, and answer 0 the slow way.
    live: usize,
}

impl BodyGrid {
    pub(crate) fn build(items: impl Iterator<Item = (u64, i32, i32)>) -> Self {
        let mut cells: HashMap<(i32, i32), Vec<(u64, i32, i32)>> = HashMap::new();
        let mut live = 0usize;
        for item in items {
            live += 1;
            cells.entry(Self::key(item.1, item.2)).or_default().push(item);
        }
        BodyGrid { cells, live }
    }

    pub(crate) fn key(x: i32, y: i32) -> (i32, i32) {
        (x.div_euclid(BODY_GRID_CELL), y.div_euclid(BODY_GRID_CELL))
    }

    /// Whether anything is left to find.
    pub(crate) fn is_empty(&self) -> bool {
        self.live == 0
    }

    /// Take one body out of the grid, for good. Its coordinates come in with it because
    /// the grid is keyed by cell and an id alone does not say which bucket holds it.
    /// Removing an id that is not there is a no-op, so a double removal cannot corrupt
    /// `live`.
    pub(crate) fn remove(&mut self, id: u64, x: i32, y: i32) {
        let Some(bucket) = self.cells.get_mut(&Self::key(x, y)) else { return };
        let before = bucket.len();
        bucket.retain(|b| b.0 != id);
        self.live -= before - bucket.len();
    }

    /// Id of the body nearest (x, y), or 0 when the grid is empty. Ties go to the lowest
    /// id, as in `nearest_sun_id`, so the answer does not depend on which order the rings
    /// and buckets happened to be walked in.
    pub(crate) fn nearest(&self, x: i32, y: i32) -> u64 {
        self.nearest_excluding(x, y, 0)
    }

    /// `nearest`, skipping one id. Only the player-planet target kind needs it: when the
    /// chosen player is the caller, a planet's closest candidate is itself at distance 0,
    /// which would resolve every body to a target `launch_swarm` then refuses. Every other
    /// kind draws from a set the source body cannot be in.
    pub(crate) fn nearest_excluding(&self, x: i32, y: i32, exclude: u64) -> u64 {
        self.nearest_entry(x, y, exclude).map_or(0, |(id, _, _)| id)
    }

    /// `nearest_excluding`, returning the body's coordinates alongside its id so a caller
    /// that goes on to `remove` it does not have to look them up again.
    ///
    /// Rings expand outward from the query cell. A cell at ring `k` is at least
    /// `(k - 1) * BODY_GRID_CELL` away, so once a candidate at distance `d` is found
    /// the search only has to reach ring `ceil(d / BODY_GRID_CELL)` before it can
    /// stop. That makes this exact, not an approximation — and exact for the tie-break
    /// too: every ring that can hold a body at distance `d` is at most
    /// `floor(d / BODY_GRID_CELL) + 1`, which the stopping condition always passes.
    /// Removing bodies does not weaken either argument: both are about distances, and the
    /// only bodies the walk can see are the ones still in the grid.
    pub(crate) fn nearest_entry(&self, x: i32, y: i32, exclude: u64) -> Option<(u64, i32, i32)> {
        if self.is_empty() { return None; }
        let (cx, cy) = Self::key(x, y);
        // A galaxy spans 2 * GALAXY_RADIUS; past that there is nothing left to find.
        let max_ring = 2 * GALAXY_RADIUS / BODY_GRID_CELL + 2;
        let mut best: Option<((u64, i32, i32), i64)> = None;
        let mut ring = 0;
        loop {
            for (gx, gy) in Self::ring_cells(cx, cy, ring) {
                let Some(bucket) = self.cells.get(&(gx, gy)) else { continue };
                for &(id, bx, by) in bucket {
                    if id == exclude { continue; }
                    let (dx, dy) = ((bx - x) as i64, (by - y) as i64);
                    let d2 = dx * dx + dy * dy;
                    if best.map_or(true, |((bid, _, _), bd)| d2 < bd || (d2 == bd && id < bid)) {
                        best = Some(((id, bx, by), d2));
                    }
                }
            }
            if let Some((_, d2)) = best {
                // Stop once every remaining ring is further away than the best hit.
                let d = (d2 as f64).sqrt();
                let needed = (d / BODY_GRID_CELL as f64).ceil() as i32 + 1;
                if ring >= needed { break; }
            }
            ring += 1;
            if ring > max_ring { break; }
        }
        best.map(|(entry, _)| entry)
    }

    /// The cells exactly `ring` steps from (cx, cy) in Chebyshev distance: the square
    /// shell, not the filled square, so no cell is visited twice.
    pub(crate) fn ring_cells(cx: i32, cy: i32, ring: i32) -> Vec<(i32, i32)> {
        if ring == 0 { return vec![(cx, cy)]; }
        let mut out = Vec::new();
        for d in -ring..=ring {
            out.push((cx + d, cy - ring));
            out.push((cx + d, cy + ring));
        }
        for d in (-ring + 1)..ring {
            out.push((cx - ring, cy + d));
            out.push((cx + ring, cy + d));
        }
        out
    }
}

/// Unclaimed planets in `galaxy_id`, bucketed for nearest lookup.
pub(crate) fn neutral_planet_grid(ctx: &ReducerContext, galaxy_id: u64) -> BodyGrid {
    // Comets used to need excluding here, because they were planet rows and "expand to the
    // nearest neutral planet" would happily walk an empire into one that vanished within the
    // hour. They are their own table now, so this walk cannot see one.
    BodyGrid::build(
        ctx.db.planet().galaxy_id().filter(galaxy_id)
            .filter(|p| p.owner_id.is_none())
            .map(|p| (p.planet_id, p.position_x, p.position_y)),
    )
}

/// Id of the sun nearest (x, y), or 0 for an empty list. Pure so the tie-break and
/// the empty case are testable.
///
/// Ties go to the LOWEST id, compared explicitly rather than left to whichever candidate
/// the loop reached first. `suns` arrives in whatever order its source produced —
/// `friendly_suns_in_galaxy` walks a btree index, the client mirror walks its local row
/// cache — so "first wins" made two equidistant suns resolve differently on the two sides,
/// and the Command Center's preview promised a target that Apply then did not use. It also
/// made a continuation slice free to change its mind mid-batch.
///
/// Mirrored client-side as `nearestSun` in client/src/commandCenterFacts.ts.
pub(crate) fn nearest_sun_id(suns: &[(u64, i32, i32)], x: i32, y: i32) -> u64 {
    nearest_sun_entry(suns, x, y).map_or(0, |(id, _, _)| id)
}

/// `nearest_sun_id`, returning the sun's coordinates alongside its id so the coverage
/// ledger does not have to scan the list a second time to find them. Same tie-break,
/// same everything — kept as one function rather than two so the rule cannot drift
/// between the mirrored path and this one.
pub(crate) fn nearest_sun_entry(suns: &[(u64, i32, i32)], x: i32, y: i32) -> Option<(u64, i32, i32)> {
    let mut best: Option<((u64, i32, i32), i64)> = None;
    for &(id, sx, sy) in suns {
        let (dx, dy) = ((sx - x) as i64, (sy - y) as i64);
        let d2 = dx * dx + dy * dy;
        if best.map_or(true, |((bid, _, _), bd)| d2 < bd || (d2 == bd && id < bid)) {
            best = Some(((id, sx, sy), d2));
        }
    }
    best.map(|(entry, _)| entry)
}

/// Take one body out of a candidate list, in place. The counterpart of `BodyGrid::remove`
/// for the sun kinds, and the reason `nearest_sun_id` needs no exclusion argument: that
/// function is mirrored client-side as `nearestSun`, so its signature stays put.
pub(crate) fn remove_body(bodies: &mut Vec<(u64, i32, i32)>, id: u64) {
    bodies.retain(|b| b.0 != id);
}

/// Arriving units still needed to TAKE an unclaimed body: capture needs strictly more
/// than the garrison, so `garrison + 1`, less whatever is already on its way. 0 means the
/// swarms in flight will take it without help, and a send aimed there would be wasted.
pub(crate) fn units_still_needed(garrison: u64, inbound: u64) -> u64 {
    garrison.saturating_add(1).saturating_sub(inbound)
}

/// How much each unclaimed candidate still needs before it falls, so the three
/// nearest-unclaimed send actions spread across targets instead of piling every planet in
/// a cluster onto the one body nearest all of them.
///
/// An unclaimed body has no owner, so it has no Defence and no Toughness, and no production
/// either (`compute_production_with_interval` grows only owned bodies; suns never
/// auto-produce). This ledger works entirely in RAW arriving amounts, though, so it is
/// deliberately blind to Assault and Salvage too: `resolve_planet_combat` scales a neutral
/// capture by the attacker's own Assault (see its doc comment), which means a real landing
/// can take a body with fewer raw probes than this ledger credits it for, or return more
/// survivors than it spent. Under that simplification every landing reduces the tracked need
/// by exactly the arriving amount, and landings ADD in any order: with garrison G and raw
/// arriving amounts a_1..a_n from ANY owners, the least k with a_1 + .. + a_k > G is no later
/// than the real landing that takes it. `sum(inbound) > garrison` therefore means the body
/// will not still be unclaimed when a later swarm gets there, whoever ends up holding it,
/// and "send at the nearest unclaimed body" has to look past it. A body still short stays a
/// candidate, so probes pile onto it until the tracked total covers it and only then does the
/// next body move outward — which, thanks to Assault, may be after the body has actually
/// already fallen.
///
/// Deliberately order- and tech-blind: it reads no `arrival_time` and does not model who
/// wins or by how much. Doing that precisely would mean restating `resolve_planet_combat`
/// and every attacker's Assault level inside the Command Center. The cost is a false
/// negative — a body a rival will flip that you could have outraced and held, or a body an
/// Assault-boosted swarm already secured while this ledger still marks it short — and those
/// extra probes go to the next-nearest candidate rather than being lost outright.
///
/// Pure: garrisons and inbound totals arrive through a closure, so the whole rule is
/// testable without a `ReducerContext`.
#[derive(Default)]
pub(crate) struct CoverageLedger {
    /// id -> (units still needed, x, y). Coordinates ride along so a candidate that
    /// reaches zero can be dropped out of the grid without a second lookup.
    need: HashMap<u64, (u64, i32, i32)>,
}

impl CoverageLedger {
    /// Units still needed at `id`, seeding from `seed` the first time it is asked and
    /// memoizing after. Seeded at most once per body per slice on purpose: re-reading a
    /// garrison this command has already sent probes against would count those probes
    /// twice. `seed` is a closure so a memoized hit costs no index probe.
    pub(crate) fn need_of(&mut self, id: u64, x: i32, y: i32, seed: impl FnOnce() -> u64) -> u64 {
        self.need.entry(id).or_insert_with(|| (seed(), x, y)).0
    }

    /// Debit `arriving` units from `id`. Returns its coordinates once nothing more is
    /// needed, which is the caller's cue to drop it out of the candidate set. `None` for
    /// a body still short, and for one that was never seeded.
    pub(crate) fn debit(&mut self, id: u64, arriving: u64) -> Option<(i32, i32)> {
        let entry = self.need.get_mut(&id)?;
        entry.0 = entry.0.saturating_sub(arriving);
        (entry.0 == 0).then_some((entry.1, entry.2))
    }
}

/// The garrison of an unclaimed planet, or 0 if the row is gone.
pub(crate) fn neutral_planet_garrison(ctx: &ReducerContext, planet_id: u64) -> u64 {
    ctx.db.planet().planet_id().find(planet_id).map_or(0, |p| p.probes())
}

/// The garrison of an unclaimed sun, in super-probes, or 0 if the row is gone.
pub(crate) fn neutral_sun_garrison(ctx: &ReducerContext, sun_id: u64) -> u64 {
    ctx.db.sun2().sun_id().find(sun_id).map_or(0, |s| s.probes())
}

/// Probes already on their way to this planet, from every owner rather than just the
/// caller: a body an enemy is about to flip becomes an owned planet with Defence and
/// Toughness, which is not what "nearest unclaimed" aims at.
///
/// `probe_count` is read raw because it is already post-toll — `apply_cross_galaxy_loss`
/// runs at launch, so a swarm row always carries the count that will arrive. Charging the
/// toll again here would halve every cross-galaxy swarm twice.
pub(crate) fn inbound_at_planet(ctx: &ReducerContext, planet_id: u64) -> u64 {
    ctx.db.swarm().target_planet_id().filter(planet_id)
        .filter(|s| s.target_sun_id == 0)
        .fold(0u64, |sum, s| sum.saturating_add(s.probes()))
}

/// The sun counterpart, in super-probes, over both tiers that can reach a sun. Probes from
/// a planet convert on arrival, so they count as what they will become, priced at the
/// swarm owner's Conversion the way the arrival prices it. `conv` memoizes that per owner.
pub(crate) fn inbound_at_sun(
    ctx: &ReducerContext,
    sun_id: u64,
    conv: &mut HashMap<Identity, u32>,
) -> u64 {
    let from_planets = ctx.db.swarm().target_sun_id().filter(sun_id)
        .fold(0u64, |sum, s| {
            let cost = *conv.entry(s.owner_id)
                .or_insert_with(|| superprobe_conversion_cost(ctx, s.owner_id));
            sum.saturating_add(s.probes() / u64::from(cost.max(1)))
        });
    // A sun-swarm row with this `target_sun_id` may be a black-hole swarm carrying a
    // GALAXY id, and galaxy ids come from their own sequence, so one can equal a real sun
    // id. The flag has to be checked first, as in `sun_under_attack`.
    ctx.db.sun_swarm2().target_sun_id().filter(sun_id)
        .filter(|s| !s.target_black_hole)
        .fold(from_planets, |sum, s| sum.saturating_add(s.probes()))
}

/// Per-galaxy candidate sets for `nearest_target`, collected at most once per galaxy
/// per slice — a per-body scan would be quadratic. Only one kind is ever needed per
/// request, since the request carries exactly one action.
pub(crate) struct CandidateCache {
    kind: u8,
    owner: Identity,
    /// The player `TARGET_KIND_PLAYER_PLANET` aims at; `Identity::ZERO` otherwise.
    target_player: Identity,
    suns: HashMap<u64, Vec<(u64, i32, i32)>>,
    planets: HashMap<u64, BodyGrid>,
    /// The target player's whole empire has been bucketed. Unlike the other kinds this
    /// is not per galaxy: one pass over their planets fills every galaxy at once, so a
    /// caller spread over three galaxies walks the target's empire once, not three times.
    player_planets_built: bool,
    /// How much each unclaimed candidate still needs, for `TARGET_KIND_NEUTRAL_PLANET`
    /// and `TARGET_KIND_NEUTRAL_SUN` only. Untouched by every other kind.
    coverage: CoverageLedger,
    /// Per-owner super-probe conversion cost, read while pricing a neutral sun's inbound
    /// planet swarms. See `inbound_at_sun`.
    conv: HashMap<Identity, u32>,
}

impl CandidateCache {
    pub(crate) fn new(kind: u8, owner: Identity, target_player: Identity) -> Self {
        CandidateCache {
            kind,
            owner,
            target_player,
            suns: HashMap::new(),
            planets: HashMap::new(),
            player_planets_built: false,
            coverage: CoverageLedger::default(),
            conv: HashMap::new(),
        }
    }

    /// Bucket every planet the target player owns, by galaxy. Enumerated through the
    /// `owner_key` index, so this walks one player's empire rather than a galaxy's tens
    /// of thousands of planets — the opposite trade from `neutral_planet_grid`, which
    /// has no owner to narrow by.
    pub(crate) fn build_player_planets(&mut self, ctx: &ReducerContext) {
        let mut by_galaxy: HashMap<u64, Vec<(u64, i32, i32)>> = HashMap::new();
        for p in ctx.db.planet().owner_key().filter(self.target_player) {
            by_galaxy.entry(p.galaxy_id).or_default().push((p.planet_id, p.position_x, p.position_y));
        }
        for (galaxy_id, items) in by_galaxy {
            self.planets.insert(galaxy_id, BodyGrid::build(items.into_iter()));
        }
        self.player_planets_built = true;
    }

    /// The nearest target for a body at (x, y) in `galaxy_id`, or 0 for none.
    /// `self_id` is the body doing the asking, which no target kind may return.
    /// Candidates never cross a galaxy border: a cross-galaxy launch loses
    /// CROSS_GALAXY_LOSS_PCT, so the nearest body in another galaxy is not the
    /// cheapest target even when it is the closest one.
    pub(crate) fn nearest(&mut self, ctx: &ReducerContext, galaxy_id: u64, x: i32, y: i32, self_id: u64) -> u64 {
        if self.kind == TARGET_KIND_PLAYER_PLANET {
            if !self.player_planets_built {
                self.build_player_planets(ctx);
            }
            // A galaxy the target player holds nothing in has no bucket at all, which is
            // the no-op case rather than an empty-grid one.
            return self.planets.get(&galaxy_id)
                .map_or(0, |grid| grid.nearest_excluding(x, y, self_id));
        }
        match self.kind {
            TARGET_KIND_FRIENDLY_SUN => {
                let owner = self.owner;
                let suns = self.suns.entry(galaxy_id)
                    .or_insert_with(|| friendly_suns_in_galaxy(ctx, owner, galaxy_id));
                nearest_sun_id(suns, x, y)
            }
            TARGET_KIND_NEUTRAL_SUN => {
                if !self.suns.contains_key(&galaxy_id) {
                    self.suns.insert(galaxy_id, neutral_suns_in_galaxy(ctx, galaxy_id));
                }
                // Destructured rather than reached through `self.suns.entry(..)`: the
                // retry loop below mutates `self.coverage`/`self.conv` while the list is
                // borrowed, and the borrow checker only splits distinct FIELDS, not a
                // `self.method()` call, so a plain `self.suns.get_mut` alongside them is
                // what makes this compile.
                let CandidateCache { suns, coverage, conv, .. } = self;
                let suns = suns.get_mut(&galaxy_id).expect("just inserted");
                loop {
                    let Some((id, bx, by)) = nearest_sun_entry(suns, x, y) else { return 0 };
                    let need = coverage.need_of(id, bx, by, || {
                        units_still_needed(neutral_sun_garrison(ctx, id), inbound_at_sun(ctx, id, conv))
                    });
                    if need > 0 { return id; }
                    remove_body(suns, id);
                }
            }
            TARGET_KIND_NEUTRAL_PLANET => {
                if !self.planets.contains_key(&galaxy_id) {
                    self.planets.insert(galaxy_id, neutral_planet_grid(ctx, galaxy_id));
                }
                let CandidateCache { planets, coverage, .. } = self;
                let grid = planets.get_mut(&galaxy_id).expect("just inserted");
                loop {
                    let Some((id, bx, by)) = grid.nearest_entry(x, y, 0) else { return 0 };
                    let need = coverage.need_of(id, bx, by, || {
                        units_still_needed(neutral_planet_garrison(ctx, id), inbound_at_planet(ctx, id))
                    });
                    if need > 0 { return id; }
                    grid.remove(id, bx, by);
                }
            }
            // A sun's black-hole target is its own galaxy, when one exists there.
            TARGET_KIND_BLACK_HOLE => {
                match ctx.db.black_hole().galaxy_id().find(galaxy_id) {
                    Some(b) if !nap::nap_blocks(ctx, self.owner, b.owner_id) => galaxy_id,
                    _ => 0,
                }
            }
            _ => 0,
        }
    }

    /// Record that this command just launched `arriving` units at `target_id`, so the
    /// next body to ask `nearest` sees it. A no-op for every action but the two
    /// nearest-unclaimed kinds: nothing else builds a `coverage` ledger, and a `target_id`
    /// of 0 means the body sent nowhere.
    ///
    /// Debited only for a send that actually happened: `run_command_slice` calls this
    /// after `apply_planet_action`/`apply_sun_action` returns `Ok`, and `count_command`
    /// calls it on `OUTCOME_CHANGE`. A refused body launched nothing, so debiting it
    /// anyway would hide a target still worth taking from the rest of the batch.
    pub(crate) fn record_sent(&mut self, galaxy_id: u64, target_id: u64, arriving: u64) {
        if target_id == 0 || arriving == 0 {
            return;
        }
        match self.kind {
            TARGET_KIND_NEUTRAL_PLANET => {
                if let Some((x, y)) = self.coverage.debit(target_id, arriving) {
                    if let Some(grid) = self.planets.get_mut(&galaxy_id) {
                        grid.remove(target_id, x, y);
                    }
                }
            }
            TARGET_KIND_NEUTRAL_SUN => {
                if self.coverage.debit(target_id, arriving).is_some() {
                    if let Some(suns) = self.suns.get_mut(&galaxy_id) {
                        remove_body(suns, target_id);
                    }
                }
            }
            _ => {}
        }
    }
}

/// Whether a hostile swarm is currently inbound at this planet.
pub(crate) fn planet_under_attack(ctx: &ReducerContext, planet_id: u64, owner: Identity) -> bool {
    ctx.db.swarm().target_planet_id().filter(planet_id)
        .any(|s| s.target_sun_id == 0 && s.owner_id != owner && !are_allied(ctx, s.owner_id, owner))
}

/// Whether a hostile swarm is currently inbound at this sun, from either tier.
pub(crate) fn sun_under_attack(ctx: &ReducerContext, sun_id: u64, owner: Identity) -> bool {
    let hostile = |o: Identity| o != owner && !are_allied(ctx, o, owner);
    ctx.db.swarm().target_sun_id().filter(sun_id).any(|s| hostile(s.owner_id))
        // A sun-swarm row with this `target_sun_id` may be a black-hole swarm
        // carrying a galaxy id, so the flag has to be checked first.
        || ctx.db.sun_swarm2().target_sun_id().filter(sun_id)
            .any(|s| !s.target_black_hole && hostile(s.owner_id))
}

/// A map-picked target, resolved once per slice rather than per body. Exactly one
/// of the two ids is non-zero. Coordinates are not carried: the launch reducers look
/// the target up themselves, so holding a stale copy here would only invite drift.
pub(crate) struct PickedTarget {
    planet_id: u64,
    sun_id: u64,
    /// Which galaxy it sits in, so each body can price the border toll against its own.
    /// Unlike coordinates this cannot drift — a body never changes galaxy.
    galaxy_id: u64,
    /// Who holds it, for pricing the command (`owner_hostile`). Read once per slice; a
    /// target that changes hands mid-run is priced by the next slice.
    owner_id: Option<Identity>,
}

pub(crate) fn resolve_picked_target(ctx: &ReducerContext, req: &CommandRequest) -> Option<PickedTarget> {
    if action_target_requirement(req.action) == 0 {
        return None;
    }
    if req.target_is_sun {
        let s = ctx.db.sun2().sun_id().find(req.target_id)?;
        Some(PickedTarget { planet_id: 0, sun_id: s.sun_id, galaxy_id: s.galaxy_id, owner_id: s.owner_id })
    } else {
        let p = ctx.db.planet().planet_id().find(req.target_id)?;
        Some(PickedTarget { planet_id: p.planet_id, sun_id: 0, galaxy_id: p.galaxy_id, owner_id: p.owner_id })
    }
}

/// Whether a pact puts the one target this request names off limits for every body: the
/// map-picked body, or the named player. Targets chosen per body are filtered as they are
/// chosen, in `CandidateCache::nearest`.
pub(crate) fn command_pact_blocked(
    ctx: &ReducerContext,
    sender: Identity,
    req: &CommandRequest,
    target_player: Identity,
) -> bool {
    if request_launch_kind(req).is_none() && request_relay_kind(req).is_none() {
        return false;
    }
    let owner = if action_needs_target_player(req.action) {
        Some(target_player)
    } else if action_target_requirement(req.action) == 0 {
        None
    } else if req.target_is_sun {
        nap::swarm_target_owner(ctx, 0, req.target_id, 0, 0)
    } else {
        nap::swarm_target_owner(ctx, req.target_id, 0, 0, 0)
    };
    nap::nap_blocks(ctx, sender, owner)
}

/// What a send held back by the small-swarm allowance reports.
pub(crate) const SMALL_SWARMS_HELD_ERR: &str =
    "Small-swarm allowance used up. Send more per swarm or wait a moment.";

/// Whether a Command Center send of `req` from a body holding `probes` creates a small
/// swarm, and so uses the small-swarm allowance. Not for any other action. Charged without
/// the merge check bulk sends make: a preset repeating the same send at the same target
/// inside five seconds is not a pattern worth the lookup.
pub(crate) fn command_send_charged(req: &CommandRequest, probes: u64) -> bool {
    request_launch_kind(req)
        .is_some_and(|k| crate::rate_bucket::is_small_send(k, payload_for(req.action_value, probes)))
}

/// Apply one planet action to one already-matched planet. Reuses the ordinary
/// reducers' bodies wherever they are cheap, so validation and rescheduling stay in
/// exactly one place. The exception is upgrading: `upgrade_planet` ends with
/// `recount_planets`, which walks every planet the owner holds and re-evaluates their
/// quests, which would make a batch quadratic. An upgrade
/// changes no ownership, so the count cannot move and `do_upgrade_planet` is used
/// directly instead; the quest half of `recount_planets` is hoisted to once per slice at
/// the end of `run_command_slice`.
///
/// `owner` is passed in rather than resolved from `ctx.sender()`, and every call below
/// goes to a `*_as` variant for that reason. A continuation slice runs inside
/// `process_command_continuation`, a SCHEDULED reducer, where `ctx.sender()` is the
/// module's own identity — so the reducers' own `acting_identity(ctx)` would resolve to
/// an identity with no `player` row, every action would fail its ownership check, and
/// `run_command_slice` would silently count zero changes for every slice after the first.
pub(crate) fn apply_planet_action(
    ctx: &ReducerContext,
    owner: Identity,
    req: &CommandRequest,
    planet: Planet,
    probes: u64,
    new_tick: Timestamp,
    facts: &BodyFacts,
    picked: &Option<PickedTarget>,
) -> Result<(), String> {
    let planet_id = planet.planet_id;
    let charge = command_send_charged(req, probes);
    if charge && crate::rate_bucket::small_swarms_left(ctx, owner) == 0 {
        return Err(SMALL_SWARMS_HELD_ERR.to_string());
    }
    let result = match req.action {
        A_SET_UPGRADE_AUTO => set_upgrade_automation_as(ctx, owner, planet_id),
        A_CLEAR_UPGRADE_AUTO => clear_upgrade_automation_as(ctx, owner, planet_id),
        A_CLEAR_ATTACK_AUTO => clear_attack_automation_as(ctx, owner, planet_id),
        A_UPGRADE_ONCE => {
            let owner = planet.owner_id;
            do_upgrade_planet(ctx, planet, probes, new_tick, owner)?;
            reschedule_planet_automation(ctx, planet_id);
            Ok(())
        }
        A_UPGRADE_MAX => {
            // Each level costs more than the last, so this terminates at MAX_LEVEL
            // or as soon as the remaining probes fall short.
            let owner = planet.owner_id;
            let mut state = Some((planet, probes, new_tick));
            while let Some((p, have, tick)) = state.take() {
                if p.level >= MAX_LEVEL || have < u64::from(upgrade_cost_for(ctx, p.level, owner)) {
                    break;
                }
                do_upgrade_planet(ctx, p, have, tick, owner)?;
                state = ctx.db.planet().planet_id().find(planet_id)
                    .map(|n| (n.probes(), n.last_update_tick, n))
                    .map(|(pc, lt, n)| (n, pc, lt));
            }
            reschedule_planet_automation(ctx, planet_id);
            Ok(())
        }
        A_RELAY_NEAREST_SUN => {
            set_planet_sun_attack_automation_as(ctx, owner, planet_id, facts.nearest_target, req.action_value)
        }
        A_RELAY_PICKED_TARGET => {
            let t = picked.as_ref().ok_or("Target not found")?;
            if t.sun_id != 0 {
                set_planet_sun_attack_automation_as(ctx, owner, planet_id, t.sun_id, req.action_value)
            } else {
                set_attack_automation_as(ctx, owner, planet_id, t.planet_id, req.action_value)
            }
        }
        A_SEND_NEAREST_SUN => {
            let payload = payload_for(req.action_value, probes);
            launch_swarm_at_sun_as(ctx, owner, planet_id, facts.nearest_target, payload)
        }
        A_SEND_PICKED_TARGET => {
            let t = picked.as_ref().ok_or("Target not found")?;
            let payload = payload_for(req.action_value, probes);
            if t.sun_id != 0 {
                launch_swarm_at_sun_as(ctx, owner, planet_id, t.sun_id, payload)
            } else {
                launch_swarm_as(ctx, owner, planet_id, t.planet_id, payload)
            }
        }
        // Both resolve a planet per body and launch the same way; only the candidate set
        // they were resolved against differs.
        A_SEND_NEAREST_NEUTRAL_PLANET | A_SEND_NEAREST_PLAYER_PLANET => {
            let payload = payload_for(req.action_value, probes);
            launch_swarm_as(ctx, owner, planet_id, facts.nearest_target, payload)
        }
        A_SEND_NEAREST_NEUTRAL_SUN => {
            let payload = payload_for(req.action_value, probes);
            launch_swarm_at_sun_as(ctx, owner, planet_id, facts.nearest_target, payload)
        }
        _ => Err("Action does not apply to planets".to_string()),
    };
    if charge && result.is_ok() {
        crate::rate_bucket::spend_small_swarms(ctx, owner, 1);
    }
    result
}

/// The sun counterpart of `apply_planet_action`; `owner` is threaded for the same
/// reason. See there.
pub(crate) fn apply_sun_action(
    ctx: &ReducerContext,
    owner: Identity,
    req: &CommandRequest,
    sun: &Sun,
    facts: &BodyFacts,
    picked: &Option<PickedTarget>,
) -> Result<(), String> {
    let sun_id = sun.sun_id;
    let charge = command_send_charged(req, sun.probes());
    if charge && crate::rate_bucket::small_swarms_left(ctx, owner) == 0 {
        return Err(SMALL_SWARMS_HELD_ERR.to_string());
    }
    let result = match req.action {
        A_CLEAR_RELAY => clear_sun_attack_automation_as(ctx, owner, sun_id),
        A_RELAY_BLACK_HOLE => {
            set_sun_black_hole_attack_automation_as(ctx, owner, sun_id, facts.nearest_target, req.action_value)
        }
        A_RELAY_PICKED_SUN => {
            let t = picked.as_ref().ok_or("Target not found")?;
            set_sun_attack_automation_as(ctx, owner, sun_id, t.sun_id, req.action_value)
        }
        A_SEND_BLACK_HOLE => {
            let payload = payload_for(req.action_value, sun.probes());
            launch_sun_swarm_at_black_hole_as(ctx, owner, sun_id, facts.nearest_target, payload)
        }
        A_SEND_PICKED_SUN => {
            let t = picked.as_ref().ok_or("Target not found")?;
            let payload = payload_for(req.action_value, sun.probes());
            launch_sun_swarm_as(ctx, owner, sun_id, t.sun_id, payload)
        }
        A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN => {
            let payload = payload_for(req.action_value, sun.probes());
            launch_sun_swarm_as(ctx, owner, sun_id, facts.nearest_target, payload)
        }
        _ => Err("Action does not apply to suns".to_string()),
    };
    if charge && result.is_ok() {
        crate::rate_bucket::spend_small_swarms(ctx, owner, 1);
    }
    result
}

/// The base counterpart of `apply_planet_action` / `apply_sun_action`; `owner` is
/// threaded for the same reason. Unlike the other two, a base needs neither `BodyFacts`
/// nor a picked target: it cannot launch or relay, so upgrading is everything there is.
pub(crate) fn apply_base_action(
    ctx: &ReducerContext,
    owner: Identity,
    req: &CommandRequest,
    base_id: u64,
) -> Result<(), String> {
    match req.action {
        A_UPGRADE_BASE_ONCE => do_upgrade_base(ctx, owner, base_id),
        A_UPGRADE_BASE_MAX => {
            // Mirrors `apply_planet_action`'s `A_UPGRADE_MAX`: each level costs more than
            // the last, so this terminates at MAX_LEVEL or as soon as the remaining
            // super-probes fall short. `do_upgrade_base` settles the base every call, but
            // the second and later calls in the same tick are a no-op there (elapsed time
            // since the first settle is 0, so `ticks_run == 0 && remaining > 0`
            // short-circuits before anything is re-read) — say so here so nobody hoists
            // the settle out of the loop and breaks the level-by-level accounting.
            //
            // The extra settle before the loop is for the first affordability check: the
            // row is an anchor that only moves on an event, so its `superprobes` can be far
            // above the live garrison, and a check against it would let `do_upgrade_base`
            // refuse and fail the whole action instead of stopping cleanly.
            settle_base(ctx, base_id);
            loop {
                let Some(base) = ctx.db.base().base_id().find(base_id) else { break };
                if base.level >= MAX_LEVEL || base.units() < u64::from(base_upgrade_cost(base.level)) {
                    break;
                }
                do_upgrade_base(ctx, owner, base_id)?;
            }
            Ok(())
        }
        _ => Err("Action does not apply to bases".to_string()),
    }
}

/// Everything a slice resolves once, because none of it depends on the body being
/// examined. Threading it keeps `planet_facts` flat: the owner's Conversion level is a
/// per-slice constant, and looking it up per body would put an index scan in the loop.
pub(crate) struct SliceContext {
    needs: FactNeeds,
    /// The caller's Conversion level. The only tech that moves a launch floor.
    conversion_level: u32,
    /// The pairing this request launches at, and the one it automates at. At most one is
    /// ever `Some`; both are `None` for the upgrade and clear actions.
    launch: Option<LaunchKind>,
    relay: Option<LaunchKind>,
    /// Galaxy of the map-picked target, for the border toll. `None` when the action needs
    /// no picked target, or when that target has vanished.
    picked_galaxy: Option<u64>,
    /// The picked target galaxy's border toll, resolved once per slice. Read only for
    /// bodies OUTSIDE `picked_galaxy`; a body already in it pays nothing. The per-body
    /// targeting actions never cross a border (see `nearest_target`), so this is the only
    /// toll a slice can charge.
    picked_galaxy_toll: u32,
    /// The owner's Navigation level, applied to `picked_galaxy_toll` for every body that pays
    /// it.
    navigation_level: u32,
    /// The request names one target for every body (a picked body, or a named player) and
    /// another player holds it. Black holes are the per-body case, priced in `sun_facts`.
    fixed_target_hostile: bool,
}

impl SliceContext {
    pub(crate) fn build(
        ctx: &ReducerContext,
        owner: Identity,
        req: &CommandRequest,
        picked: Option<&PickedTarget>,
        target_player: Identity,
    ) -> Self {
        let picked_galaxy = picked.map(|p| p.galaxy_id);
        SliceContext {
            needs: FactNeeds::of(req),
            conversion_level: get_player_upgrade_level(ctx, owner, TECH_CONVERSION),
            launch: request_launch_kind(req),
            relay: request_relay_kind(req),
            picked_galaxy,
            // 0 stands in when there is no picked target; `floors` never reads it then.
            picked_galaxy_toll: picked_galaxy
                .and_then(|g| ctx.db.galaxy().galaxy_id().find(g))
                .map_or(0, |g| g.cross_loss_pct),
            navigation_level: get_player_upgrade_level(ctx, owner, TECH_NAVIGATION),
            fixed_target_hostile: if req.action == A_SEND_NEAREST_PLAYER_PLANET {
                owner_hostile(ctx, owner, Some(target_player))
            } else {
                picked.is_some_and(|p| owner_hostile(ctx, owner, p.owner_id))
            },
        }
    }

    /// The two floors for a body in `galaxy_id`.
    ///
    /// `level` is the body's own level — 0 for a sun, which has none and whose relay kinds
    /// (`SunSun`, `SunBlackHole`) ignore it. Only a planet-sourced relay (`PlanetPlanet`,
    /// `PlanetSun`) is additionally held to `source_level_floor(level)`.
    pub(crate) fn floors(&self, galaxy_id: u64, level: u32) -> (u32, u32) {
        let toll = match self.picked_galaxy {
            Some(g) if g != galaxy_id => self.picked_galaxy_toll,
            _ => 0,
        };
        body_floors(
            self.launch,
            self.relay,
            self.conversion_level,
            level,
            BorderTolls::of(toll, self.navigation_level),
        )
    }

    /// Arriving units this body's send would deliver, for feeding `CandidateCache`'s
    /// coverage ledger. The same `launch_spec` call `do_launch_swarm` converts a payload
    /// with, at a toll of 0 — the three nearest-unclaimed actions never cross a galaxy
    /// border (see `CandidateCache::nearest`), which is what makes one number right for
    /// both this preview and the launch it previews. 0 when the request launches nothing.
    pub(crate) fn sent_units(&self, req: &CommandRequest, b: &BodyFacts) -> u64 {
        self.launch.map_or(0, |kind| {
            arriving_units(
                kind,
                self.conversion_level,
                0,
                payload_for(req.action_value, b.probes),
            )
        })
    }
}

/// `(payload_floor, threshold_floor)` for a body, from the request's pairings and the
/// body's own circumstances. Both come from `launch_spec`, so they are exactly the
/// numbers the launch reducer and the automation setter gate on.
///
/// An unreachable target galaxy comes back as `FLOOR_UNREACHABLE` rather than a fourth
/// state, because 0 is already taken here for "the request does not do this". The outcome
/// functions test for it by name, so the preview reports those bodies as skipped, which is
/// what the reducer will do with them.
///
/// Pure and free-standing so `mod tests` — which cannot build a `ReducerContext` — can
/// produce the same numbers a real slice would, instead of asserting against hand-written
/// floors the server might never generate.
pub(crate) fn body_floors(
    launch: Option<LaunchKind>,
    relay: Option<LaunchKind>,
    conversion_level: u32,
    level: u32,
    tolls: BorderTolls,
) -> (u32, u32) {
    (
        launch.map_or(0, |k| {
            payload_floor(k, conversion_level, tolls.launch)
                .unwrap_or(FLOOR_UNREACHABLE)
        }),
        relay.map_or(0, |k| {
            // Planet-sourced kinds take the level floor on top; a sun has no level, and
            // its own two kinds (SunSun, SunBlackHole) ignore the parameter entirely.
            match k {
                LaunchKind::PlanetPlanet | LaunchKind::PlanetSun => {
                    planet_relay_threshold_range(k, tolls.relay, level)
                        .map_or(FLOOR_UNREACHABLE, |(lo, _)| lo)
                }
                LaunchKind::SunSun
                | LaunchKind::SunBlackHole
                | LaunchKind::BaseSun
                | LaunchKind::BaseBlackHole => {
                    relay_threshold_range(k, tolls.relay).map_or(FLOOR_UNREACHABLE, |(lo, _)| lo)
                }
            }
        }),
    )
}

/// The two border tolls a body is priced against.
///
/// They differ by the owner's Navigation, and a struct rather than two `u32` parameters
/// because "the toll a launch pays" and "the toll a standing order is held to" are the same
/// type, adjacent, and disastrous to transpose: swapping them would let a relay be set to a
/// threshold the border destroys, unattended, on a timer.
#[derive(Clone, Copy)]
pub(crate) struct BorderTolls {
    /// What a launch from this body actually pays, Navigation included.
    pub(crate) launch: u32,
    /// What a standing relay is held to. Undiscounted, for the reason
    /// `relay_threshold_range` gives: the order outlives the sun that granted the bonus.
    pub(crate) relay: u32,
}

impl BorderTolls {
    pub(crate) fn of(toll: u32, navigation_level: u32) -> Self {
        BorderTolls {
            launch: toll_at_navigation(toll, navigation_level),
            relay: toll,
        }
    }
}

/// The opt-in facts a request actually reads, decided once per request so no body
/// pays for a spatial query nobody asked about. Mirrored by `factNeeds` client-side.
#[derive(Clone, Copy)]
pub(crate) struct FactNeeds {
    under_attack: bool,
    /// Only the two location filters read it, and it is a spatial scan.
    near_friendly_sun: bool,
    nearest_target: bool,
    nearby_planets: bool,
}

impl FactNeeds {
    pub(crate) fn of(req: &CommandRequest) -> Self {
        FactNeeds {
            under_attack: request_needs_under_attack(req),
            near_friendly_sun: request_needs_near_friendly_sun(req),
            nearest_target: request_needs_nearest_target(req),
            nearby_planets: request_needs_nearby_planets(req),
        }
    }
}

/// Flatten one planet into the facts the evaluator reads, alongside the live probe
/// count and tick its action will need. Shared by `run_command_slice` and
/// `preview_command`, so the preview evaluates exactly what Apply would.
pub(crate) fn planet_facts(
    ctx: &ReducerContext,
    planet: &Planet,
    sender: Identity,
    slice: &SliceContext,
    cache: &mut CandidateCache,
) -> (BodyFacts, u64, Timestamp) {
    let id = planet.planet_id;
    let (payload_floor, threshold_floor) = slice.floors(planet.galaxy_id, planet.level);
    let (interval, rate) = effective_interval_and_rate(ctx, planet);
    let (probes, new_tick) = apply_production_with_interval(planet, ctx.timestamp, interval, rate);
    let auto = ctx.db.attack_automation().source_planet_id().find(id);
    let facts = BodyFacts {
        id,
        probes,
        level: planet.level,
        galaxy_id: planet.galaxy_id,
        x: planet.position_x,
        y: planet.position_y,
        upgrade_cost: if planet.level >= MAX_LEVEL {
            0
        } else {
            // The preview has to quote the price Apply will charge, Terraforming included.
            upgrade_cost_for(ctx, planet.level, planet.owner_id)
        },
        has_upgrade_auto: ctx.db.upgrade_automation().planet_id().find(id).is_some(),
        has_attack_auto: auto.is_some(),
        auto_target_id: auto.as_ref().map_or(0, |a| {
            if a.target_sun_id != 0 {
                a.target_sun_id
            } else if a.target_base_id != 0 {
                a.target_base_id
            } else {
                a.target_planet_id
            }
        }),
        auto_target_tier: auto.as_ref().map_or(AUTO_TIER_SAME, |a| {
            if a.target_sun_id != 0 {
                AUTO_TIER_UPPER
            } else if a.target_base_id != 0 {
                AUTO_TIER_BASE
            } else {
                AUTO_TIER_SAME
            }
        }),
        auto_threshold: auto.as_ref().map_or(0, |a| a.threshold),
        near_friendly_sun: slice.needs.near_friendly_sun
            && planet_near_friendly_sun(ctx, planet, Rules::Live).is_some(),
        under_attack: slice.needs.under_attack && planet_under_attack(ctx, id, sender),
        owner_rel: OWNER_REL_MINE,
        nearby_planets: 0,
        sun_control_pct: 0,
        collapse_ready: false,
        nearest_target: if slice.needs.nearest_target {
            cache.nearest(ctx, planet.galaxy_id, planet.position_x, planet.position_y, id)
        } else {
            0
        },
        payload_floor,
        threshold_floor,
        target_hostile: slice.fixed_target_hostile,
    };
    (facts, probes, new_tick)
}

/// The sun counterpart of `planet_facts`. A sun has no level and no upgrade, so those
/// fields are the tier-agnostic zeros `BodyFacts` documents.
pub(crate) fn sun_facts(
    ctx: &ReducerContext,
    sun: &Sun,
    sender: Identity,
    slice: &SliceContext,
    cache: &mut CandidateCache,
) -> BodyFacts {
    let id = sun.sun_id;
    // A sun launches super-probes it already holds, so nothing converts on the way out
    // and no Conversion discount applies — hence `near = false`, `conversion = 0`. A sun
    // has no level either; its own relay kinds ignore the parameter.
    let (payload_floor, threshold_floor) = slice.floors(sun.galaxy_id, 0);
    let auto = ctx.db.sun_attack_automation().source_sun_id().find(id);
    let nearest_target = if slice.needs.nearest_target {
        cache.nearest(ctx, sun.galaxy_id, sun.position_x, sun.position_y, id)
    } else {
        0
    };
    // A sun's per-body target is its galaxy's black hole (keyed by galaxy id), the one
    // target whose holder varies within a single command.
    let target_hostile = slice.fixed_target_hostile
        || (cache.kind == TARGET_KIND_BLACK_HOLE
            && nearest_target != 0
            && ctx.db.black_hole().galaxy_id().find(nearest_target)
                .is_some_and(|b| owner_hostile(ctx, sender, b.owner_id)));
    BodyFacts {
        id,
        probes: sun.probes(),
        level: 0,
        galaxy_id: sun.galaxy_id,
        x: sun.position_x,
        y: sun.position_y,
        upgrade_cost: 0,
        has_upgrade_auto: false,
        has_attack_auto: auto.is_some(),
        auto_target_id: auto.as_ref().map_or(0, |a| a.target_sun_id),
        // A sun's relay has only two shapes, sun-to-sun or sun-to-black-hole; a sun cannot
        // relay into a base.
        auto_target_tier: auto.as_ref().map_or(AUTO_TIER_SAME, |a| {
            if a.target_black_hole { AUTO_TIER_UPPER } else { AUTO_TIER_SAME }
        }),
        auto_threshold: auto.as_ref().map_or(0, |a| a.threshold),
        near_friendly_sun: false,
        under_attack: slice.needs.under_attack && sun_under_attack(ctx, id, sender),
        owner_rel: OWNER_REL_MINE,
        nearby_planets: if slice.needs.nearby_planets {
            planets_in_radius(ctx, sun.position_x, sun.position_y, SUN_RADIUS)
                .iter()
                .filter(|p| p.owner_id == Some(sender))
                .count() as u32
        } else {
            0
        },
        sun_control_pct: 0,
        collapse_ready: false,
        nearest_target,
        payload_floor,
        threshold_floor,
        target_hostile,
    }
}

/// The base counterpart of `planet_facts` / `sun_facts`. Returns a single `BodyFacts`,
/// the shape `sun_facts` has and `planet_facts` does not, because there is no separate
/// materialise-then-act step to hand back: the settle happens inside the action itself,
/// in `do_upgrade_base`.
///
/// Computes the live garrison with the PURE `base_drain` rather than calling
/// `settle_base`. This function is reachable from `preview_command`, a read-only
/// procedure whose own doc comment promises "a read-only count" — if it called
/// `settle_base`, simply having the Command Center open on the Bases tab would pay
/// energy to every base owner in the world and despawn any base whose garrison had run
/// out, on a read-only preview. The real settle happens exactly once, inside the write
/// path, where it belongs.
pub(crate) fn base_facts(ctx: &ReducerContext, base: &Base, sender: Identity) -> BodyFacts {
    let elapsed = timestamp_ms(ctx.timestamp).saturating_sub(timestamp_ms(base.last_update_tick));
    let (live, _, _) = base_drain(
        base.units(),
        base_upkeep_per_tick(base.level),
        elapsed,
        PROBE_PRODUCTION_INTERVAL_MS,
    );
    BodyFacts {
        id: base.base_id,
        probes: live,
        level: base.level,
        // A base has no galaxy: see `Base`'s own doc comment. `F_IN_GALAXY` is excluded
        // for the base subject in `filter_allows_subject`, so this value is never read.
        galaxy_id: 0,
        x: base.position_x,
        y: base.position_y,
        upgrade_cost: if base.level >= MAX_LEVEL { 0 } else { base_upgrade_cost(base.level) },
        // No tech, no relay, no launch reaches a base: everything below but `owner_rel`
        // is the tier-agnostic value `BodyFacts` documents for a field this subject
        // never reads.
        has_upgrade_auto: false,
        has_attack_auto: false,
        auto_target_id: 0,
        auto_target_tier: AUTO_TIER_SAME,
        auto_threshold: 0,
        near_friendly_sun: false,
        under_attack: false,
        owner_rel: match base.owner_id {
            Some(o) if o == sender => OWNER_REL_MINE,
            None => OWNER_REL_NEUTRAL,
            // Alliances are ignored here, matching the black-hole subject's existing
            // rule: a clanmate's body reads `hostile` there too.
            _ => OWNER_REL_HOSTILE,
        },
        nearby_planets: 0,
        sun_control_pct: 0,
        collapse_ready: false,
        nearest_target: 0,
        payload_floor: 0,
        threshold_floor: 0,
        target_hostile: false,
    }
}

/// Facts for one black hole, for the filters a black-hole query can carry: who holds it,
/// its megaprobes, the caller's sun control over its galaxy and whether the caller could
/// collapse it now. Mirrors the client's `blackHoleFacts`; collapse readiness is the
/// reducer's own `collapse_eligibility`, so the two cannot disagree.
pub(crate) fn black_hole_facts(ctx: &ReducerContext, bh: &BlackHole, sender: Identity) -> BodyFacts {
    let control = galaxy_sun_control(ctx, bh.galaxy_id, sender);
    let (owner_rel, sun_control_pct, collapse_ready) =
        black_hole_verdict(bh.owner_id, sender, bh.probes(), control.friendly, control.total);
    BodyFacts {
        id: bh.galaxy_id,
        probes: bh.probes(),
        level: 0,
        galaxy_id: bh.galaxy_id,
        x: bh.position_x,
        y: bh.position_y,
        upgrade_cost: 0,
        has_upgrade_auto: false,
        has_attack_auto: false,
        auto_target_id: 0,
        auto_target_tier: AUTO_TIER_SAME,
        auto_threshold: 0,
        near_friendly_sun: false,
        under_attack: false,
        owner_rel,
        nearby_planets: 0,
        sun_control_pct,
        collapse_ready,
        nearest_target: 0,
        payload_floor: 0,
        threshold_floor: 0,
        target_hostile: false,
    }
}

/// What the black-hole filters read, from the facts `black_hole_facts` looks up: the
/// holder relative to `sender`, `sender`'s sun control over the galaxy in percent (0 for a
/// galaxy with no suns, as on the client), and whether `sender` could collapse it now.
pub(crate) fn black_hole_verdict(
    owner: Option<Identity>,
    sender: Identity,
    megaprobes: u64,
    friendly_suns: u32,
    total_suns: u32,
) -> (u8, u32, bool) {
    let owner_rel = match owner {
        Some(o) if o == sender => OWNER_REL_MINE,
        None => OWNER_REL_NEUTRAL,
        _ => OWNER_REL_HOSTILE,
    };
    let pct = (friendly_suns * 100).checked_div(total_suns).unwrap_or(0);
    let ready = collapse_eligibility(owner == Some(sender), megaprobes, friendly_suns, total_suns).is_ok();
    (owner_rel, pct, ready)
}

/// Ids of the caller's bodies for this subject, above `cursor`, in ascending order.
/// Auto-inc ids are not handed out in order, so sorting is what makes the cursor a real
/// resume point rather than an arbitrary one.
///
/// Goes through `owned_planet_ids` / `owned_sun_ids` rather than probing the `owner_key`
/// mirror directly, for the fallback they carry: `publish` and the `migration_update` call
/// in scripts/publish-*.sh are separate transactions with a live gap between them, and
/// inside that gap every pre-existing row still reads `Identity::ZERO` from the column
/// default. Probing the mirror there reports nobody as owning anything, so the Command
/// Center would find zero bodies for every player until the migration landed.
pub(crate) fn command_subject_ids(ctx: &ReducerContext, sender: Identity, subject: u8, cursor: u64) -> Vec<u64> {
    let mut ids: Vec<u64> = match subject {
        SUBJECT_PLANET => owned_planet_ids(ctx, sender).filter(|id| *id > cursor).collect(),
        SUBJECT_SUN => owned_sun_ids(ctx, sender).filter(|id| *id > cursor).collect(),
        // Every base in the world, not only the caller's — see `SUBJECT_BASE`. No
        // `owned_base_ids` exists and none is needed: ownership is answered per-body by
        // `owner_rel`, and a refused write never fires because of the ownership term
        // `action_outcome` adds for the two base actions. A full scan, licensed by the same
        // "small enough to hold whole" claim the client's unfiltered `SELECT * FROM base`
        // subscription already rests on.
        SUBJECT_BASE => ctx.db.base().iter().map(|b| b.base_id).filter(|id| *id > cursor).collect(),
        // Every black hole in the world, keyed by galaxy. Only counted (by a watch or the
        // preview), never sliced: no action that writes takes this subject.
        SUBJECT_BLACK_HOLE => ctx.db.black_hole().iter().map(|b| b.galaxy_id).filter(|id| *id > cursor).collect(),
        _ => Vec::new(),
    };
    ids.sort_unstable();
    ids
}

/// Run one bounded slice. Returns the slice's tally and how it ended.
pub(crate) fn run_command_slice(
    ctx: &ReducerContext,
    sender: Identity,
    req: &CommandRequest,
    target_player: Identity,
    cursor: u64,
) -> (CommandTally, SliceEnd) {
    let picked = resolve_picked_target(ctx, req);
    // A picked-target action whose target has since vanished changes nothing; stop
    // rather than walking the whole empire to fail on every body.
    if action_target_requirement(req.action) != 0 && picked.is_none() {
        return (CommandTally::default(), SliceEnd::Done);
    }
    // No action that writes takes the black-hole subject (`action_allows_subject`), and the
    // arms below would read its galaxy ids as base ids. Refused here so that stays a rule.
    if req.subject == SUBJECT_BLACK_HOLE {
        return (CommandTally::default(), SliceEnd::Done);
    }
    let slice = SliceContext::build(ctx, sender, req, picked.as_ref(), target_player);
    // A preset or a queued slice can outlive the signing of a pact: nothing to do then.
    if command_pact_blocked(ctx, sender, req, target_player) {
        return (CommandTally::default(), SliceEnd::Done);
    }

    let ids = command_subject_ids(ctx, sender, req.subject, cursor);

    let mut cache = CandidateCache::new(nearest_target_kind(req.action), sender, target_player);
    let mut tally = CommandTally::default();
    // Bodies `action_outcome` said would change that the reducer then refused. Always
    // zero when the preview and the reducers agree, which is the whole point of pricing
    // both from `launch_spec` — so a non-zero count is a bug report, not a game event,
    // and it goes to the server log rather than the player's. Counted per slice and not
    // carried in `CommandTally`: persisting it would mean a column on
    // `command_continuation_schedule`, and the warning has already fired by then.
    let mut refused = 0u32;
    let mut examined = 0usize;
    let mut last = cursor;
    let mut exhausted = true;

    // CPU is charged per body that actually changes, not per body matched: an action that
    // finds a flag already set, or a send under the conversion floor, costs nothing. That
    // is what makes a repeat sweep free and keeps a player from paying for a body some
    // race refused. Accumulated across the slice and written once at the end — one
    // `update_private` per slice, not per body.
    //
    // `budget` running out is how a partial run ends. For an all-or-nothing run
    // `cpu_gate` already priced the whole command, so running out here means the pool
    // moved underneath the batch: a continuation overlapping a second command, or an
    // empire past `COMMAND_PREVIEW_SCAN_LIMIT` whose price was a lower bound. Either way
    // the command stops where it is rather than overdrawing.
    // The cheapest a change can be. Bodies aimed at another player's cost more; each is
    // priced as it is reached, by `body_cpu_cost`.
    let cheapest = action_cpu_cost(req.action);
    let mut budget = player_cpu(ctx, sender);
    let mut spent = 0u32;
    let mut out_of_cpu = false;

    for id in ids {
        if examined >= COMMAND_SCAN_LIMIT || tally.changed >= COMMAND_BATCH_SIZE {
            exhausted = false;
            break;
        }
        if cheapest > budget {
            out_of_cpu = true;
            break;
        }
        // Where to resume if this body turns out to cost more than is left.
        let resume_before = last;
        examined += 1;
        last = id;

        if req.subject == SUBJECT_PLANET {
            let Some(planet) = ctx.db.planet().planet_id().find(id) else { continue };
            // A continuation runs in a later transaction, so ownership may have
            // flipped since the first slice.
            if planet.owner_id != Some(sender) { continue; }

            let (facts, probes, new_tick) = planet_facts(ctx, &planet, sender, &slice, &mut cache);

            if !all_filters_match(&req.filters, &facts) { continue; }
            tally.matched += 1;
            match action_outcome(req, &facts) {
                OUTCOME_CHANGE => {
                    let cost = body_cpu_cost(req.action, facts.target_hostile);
                    if cost > budget {
                        // Unpaid, so not examined: the next run starts with this body.
                        tally.matched -= 1;
                        last = resume_before;
                        out_of_cpu = true;
                        break;
                    }
                    // A body that fails its action (a race with an arriving swarm,
                    // say) is simply not counted as changed. One body must never
                    // abort the batch.
                    let applied = apply_planet_action(ctx, sender, req, planet, probes, new_tick, &facts, &picked);
                    if applied.is_ok() {
                        // The probes are away, so whatever they were aimed at is that
                        // much nearer taken. Recording it here, not just on the launch
                        // reducers, is what makes the next body's `nearest` see it —
                        // a no-op for every action but the two nearest-unclaimed kinds.
                        cache.record_sent(
                            facts.galaxy_id,
                            action_target_for(req, &facts),
                            slice.sent_units(req, &facts),
                        );
                        tally.record_change(cost);
                        budget -= cost;
                        spent += cost;
                    } else if applied.as_ref().is_err_and(|e| e == SMALL_SWARMS_HELD_ERR) {
                        // Held back by the small-swarm allowance: a skip the player can see,
                        // not a refusal.
                        tally.skipped += 1;
                    } else {
                        refused += 1;
                    }
                }
                OUTCOME_UNDER_FLOOR => tally.skipped += 1,
                _ => {}
            }
        } else if req.subject == SUBJECT_SUN {
            let Some(sun) = ctx.db.sun2().sun_id().find(id) else { continue };
            if sun.owner_id != Some(sender) { continue; }

            let facts = sun_facts(ctx, &sun, sender, &slice, &mut cache);

            if !all_filters_match(&req.filters, &facts) { continue; }
            tally.matched += 1;
            match action_outcome(req, &facts) {
                OUTCOME_CHANGE => {
                    let cost = body_cpu_cost(req.action, facts.target_hostile);
                    if cost > budget {
                        // Unpaid, so not examined: the next run starts with this body.
                        tally.matched -= 1;
                        last = resume_before;
                        out_of_cpu = true;
                        break;
                    }
                    let applied = apply_sun_action(ctx, sender, req, &sun, &facts, &picked);
                    if applied.is_ok() {
                        cache.record_sent(
                            facts.galaxy_id,
                            action_target_for(req, &facts),
                            slice.sent_units(req, &facts),
                        );
                        tally.record_change(cost);
                        budget -= cost;
                        spent += cost;
                    } else if applied.as_ref().is_err_and(|e| e == SMALL_SWARMS_HELD_ERR) {
                        // Held back by the small-swarm allowance: a skip the player can see,
                        // not a refusal.
                        tally.skipped += 1;
                    } else {
                        refused += 1;
                    }
                }
                OUTCOME_UNDER_FLOOR => tally.skipped += 1,
                _ => {}
            }
        } else {
            // SUBJECT_BASE: every base in the world, not only the caller's. Deliberately
            // NO ownership recheck here, unlike the planet and sun arms above — the
            // subject is "every base"; a caller who does not own the matched body simply
            // fails `action_outcome`'s ownership term and is never handed to
            // `apply_base_action` in the first place.
            let Some(base) = ctx.db.base().base_id().find(id) else { continue };

            let facts = base_facts(ctx, &base, sender);

            if !all_filters_match(&req.filters, &facts) { continue; }
            tally.matched += 1;
            match action_outcome(req, &facts) {
                OUTCOME_CHANGE => {
                    let cost = body_cpu_cost(req.action, facts.target_hostile);
                    if cost > budget {
                        // Unpaid, so not examined: the next run starts with this body.
                        tally.matched -= 1;
                        last = resume_before;
                        out_of_cpu = true;
                        break;
                    }
                    if apply_base_action(ctx, sender, req, id).is_ok() {
                        cache.record_sent(
                            facts.galaxy_id,
                            action_target_for(req, &facts),
                            slice.sent_units(req, &facts),
                        );
                        tally.record_change(cost);
                        budget -= cost;
                        spent += cost;
                    } else {
                        refused += 1;
                    }
                }
                OUTCOME_UNDER_FLOOR => tally.skipped += 1,
                _ => {}
            }
        }
    }

    // An upgrade can satisfy QUEST_UPGRADE_PLANET, and `apply_planet_action` skips the
    // per-body `recount_planets` that would normally notice — that call is O(planets
    // owned) and paying it once per body would make a batch quadratic. Evaluating once
    // per SLICE credits the quest in the same transaction instead of leaving it for the
    // player's next reconnect. Unconditional rather than gated on the action, so the next
    // action that can satisfy a quest is covered without anyone remembering to add it;
    // `evaluate_quests` early-outs to a single index probe once all three are done.
    //
    // `write_planet_count` is deliberately not called: none of these actions changes
    // ownership, so the cached count cannot have moved.
    evaluate_quests(ctx, sender);

    spend_cpu(ctx, sender, spent);

    if refused > 0 {
        log::warn!(
            "run_command_slice: action {} previewed {} changes but {} were refused by the \
             reducer — action_outcome and the launch/automation gate disagree",
            req.action, tally.changed + refused, refused,
        );
    }

    // Out of CPU ends the command: `finish_or_continue` queues nothing for it, and the
    // summary in the game log says the run stopped for CPU.
    let end = if out_of_cpu {
        SliceEnd::OutOfCpu(last)
    } else if exhausted {
        SliceEnd::Done
    } else {
        SliceEnd::Continue(last)
    };
    (tally, end)
}

/// Summary of a finished command, written to the game log so the player sees what a batch
/// actually did without watching the map.
///
/// The subject is passed through as a name rather than a noun: picking "planet" over
/// "planets" is the catalogue's job, and doing it here meant the module carried English
/// plural rules for one language.
///
/// A run the pool stopped gets its own key, with the skipped count as an optional last
/// argument, so the log says why it changed fewer bodies than the selection holds.
/// The word the client's log catalogue takes for a subject.
pub(crate) fn command_subject_key(subject: u8) -> &'static str {
    match subject {
        SUBJECT_SUN => "sun",
        SUBJECT_BLACK_HOLE => "blackhole",
        SUBJECT_BASE => "base",
        _ => "planet",
    }
}

pub(crate) fn command_summary(req: &CommandRequest, tally: CommandTally, out_of_cpu: bool) -> String {
    let subject = command_subject_key(req.subject);
    let key = if out_of_cpu {
        "log.commandOutOfCpu"
    } else if tally.skipped > 0 {
        "log.commandSkipped"
    } else {
        "log.command"
    };
    let mut args = vec![
        subject.to_string(),
        tally.changed.to_string(),
        tally.matched.to_string(),
    ];
    if tally.skipped > 0 {
        args.push(tally.skipped.to_string());
    }
    let refs: Vec<&str> = args.iter().map(String::as_str).collect();
    log_detail(key, &refs)
}

/// Queue the rest of a command, or log its summary when there is no rest.
pub(crate) fn finish_or_continue(
    ctx: &ReducerContext,
    sender: Identity,
    req: &CommandRequest,
    target_player: Identity,
    tally: CommandTally,
    end: SliceEnd,
    preset_id: u64,
) {
    match end {
        SliceEnd::Continue(cursor) => {
            ctx.db.command_continuation_schedule().insert(CommandContinuationSchedule {
                scheduled_id: 0,
                scheduled_at: ScheduleAt::Time(
                    ctx.timestamp + std::time::Duration::from_millis(COMMAND_CONTINUATION_DELAY_MS),
                ),
                owner_id: sender,
                request: req.clone(),
                cursor,
                matched_so_far: tally.matched,
                changed_so_far: tally.changed,
                skipped_so_far: tally.skipped,
                target_player,
                preset_id,
            });
        }
        SliceEnd::Done | SliceEnd::OutOfCpu(_) => {
            let out_of_cpu = matches!(end, SliceEnd::OutOfCpu(_));
            insert_log(ctx, sender, LOG_TYPE_COMMAND, 0, 0, command_summary(req, tally, out_of_cpu));
            record_scheduled_result(ctx, preset_id, tally.changed, end);
        }
    }
}

/// Write the final count of a scheduled run onto its preset, and where its next fire
/// starts. A run the pool stopped marks the status partial. A no-op for a run Apply
/// started (`preset_id` zero) or a preset deleted while the run was still slicing.
fn record_scheduled_result(ctx: &ReducerContext, preset_id: u64, changed: u32, end: SliceEnd) {
    if preset_id == 0 {
        return;
    }
    if let Some(preset) = ctx.db.command_preset().preset_id().find(preset_id) {
        let last_run_status = if matches!(end, SliceEnd::OutOfCpu(_)) {
            SCHEDULE_STATUS_PARTIAL
        } else {
            preset.last_run_status
        };
        ctx.db.command_preset().preset_id().update(CommandPreset {
            last_run_changed: changed,
            last_run_status,
            resume_cursor: next_resume_cursor(end),
            ..preset
        });
    }
}

/// What a command would cost against what `sender` can spend, when it does not fit:
/// `Some((cost, available))`, or `None` when the pool covers it.
///
/// Priced before any of it runs. By default a command the player cannot pay for runs none
/// of it: a batch that ran until the pool dried up would leave an empire half-swept, and
/// for a send that means probes already in flight from an arbitrary prefix of it. With
/// `allow_partial` the player has asked for exactly that, so the command is refused only
/// when the pool cannot pay for a single change, and `run_command_slice` stops it where
/// the pool runs out.
///
/// `count_command` truncates over `COMMAND_PREVIEW_SCAN_LIMIT` bodies, which makes the
/// price a lower bound for empires past that size. Gating on the lower bound is
/// deliberate: the alternative is refusing the largest empires outright. The running
/// check in `run_command_slice` stops the tail if it outruns the pool.
pub(crate) fn command_cpu_shortfall(
    ctx: &ReducerContext,
    sender: Identity,
    req: &CommandRequest,
    target_player: Identity,
    allow_partial: bool,
) -> Option<(u32, u32)> {
    let available = player_cpu(ctx, sender);
    // One change past what the pool covers is enough to refuse; counting further would
    // only produce a bigger number for the same answer. The action's own price is the
    // cheapest a change can be, so this many changes always cost more than the pool.
    let cap = available / action_cpu_cost(req.action).max(1) + 1;
    let (projected, _truncated) = count_command(ctx, sender, req, target_player, Some(cap));
    cpu_shortfall(projected.cpu, available, projected.first_cost, allow_partial)
}

/// The verdict half of `command_cpu_shortfall`: `Some((needed, available))` when the pool
/// refuses. A command that changes nothing always passes. A partial run needs the price of
/// one change, and reports that price as what it needed.
pub(crate) fn cpu_shortfall(cost: u32, available: u32, unit_cost: u32, allow_partial: bool) -> Option<(u32, u32)> {
    if cost <= available {
        return None;
    }
    if !allow_partial {
        return Some((cost, available));
    }
    (unit_cost > available).then_some((unit_cost, available))
}

/// Run the first slice of a command the caller has already validated and priced, and
/// queue the rest. `preset_id` names the schedule the run came from, zero for Apply.
/// `start_cursor` is the body id the run starts strictly above: zero for the whole
/// subject, a partial preset's `resume_cursor` to continue where its last run stopped.
pub(crate) fn start_command(
    ctx: &ReducerContext,
    sender: Identity,
    req: &CommandRequest,
    target_player: Identity,
    preset_id: u64,
    start_cursor: u64,
) {
    let (tally, end) = run_command_slice(ctx, sender, req, target_player, start_cursor);
    finish_or_continue(ctx, sender, req, target_player, tally, end, preset_id);
}

/// CPU the caller can spend right now, without materializing it.
pub(crate) fn player_cpu(ctx: &ReducerContext, sender: Identity) -> u32 {
    let boost = boost_expires_ms(ctx, sender, BOOST_CPU_REGEN);
    match effective_private(ctx, sender) {
        Some(pp) => cpu_available(pp.cpu, pp.cpu_tick_ms, timestamp_ms(ctx.timestamp), boost),
        None => 0,
    }
}

/// Take `cost` CPU off the caller. Regen is materialized in the same write, so the pool
/// and its tick never disagree. Saturating rather than checked: the callers have already
/// decided the spend is affordable, and a batch must not abort mid-slice over arithmetic.
pub(crate) fn spend_cpu(ctx: &ReducerContext, sender: Identity, cost: u32) {
    if cost == 0 {
        return;
    }
    write_cpu(ctx, sender, cost);
}

/// Write the caller's pool as of now without spending any of it. Called before the regen
/// rate changes (buying the boost), so the time before the change is priced at the rate
/// that applied to it.
pub(crate) fn materialize_cpu(ctx: &ReducerContext, sender: Identity) {
    write_cpu(ctx, sender, 0);
}

fn write_cpu(ctx: &ReducerContext, sender: Identity, cost: u32) {
    let now_ms = timestamp_ms(ctx.timestamp);
    let boost = boost_expires_ms(ctx, sender, BOOST_CPU_REGEN);
    update_private(ctx, sender, |pp| {
        let (pool, tick) = apply_cpu_regen(pp.cpu, pp.cpu_tick_ms, now_ms, boost);
        pp.cpu = pool.saturating_sub(cost);
        pp.cpu_tick_ms = tick;
    });
}

// ── Bulk actions ──────────────────────────────────────────────────────────────
//
// The map's multi-select applies one action to a whole box-selection. It used to do that
// by firing one reducer per body, which made an ordinary gesture indistinguishable from a
// script: a selection is uncapped, and the Command Center's "select the matches on the map"
// action can hand it thousands of bodies. These reducers take the selection in one call
// instead, so `allow_action` charges a gesture one token rather than one per planet.
//
// Every one of them loops over the same `*_as` helper the single-body reducer calls, so
// there is no second copy of any rule: ownership, thresholds, payload floors and the
// cross-galaxy toll are all checked exactly where they always were.
//
// A body that fails is SKIPPED and the loop continues. That is what N separate calls
// already did — one rejection never stopped the others — and it matters in practice
// because a box-select over a patch of map easily includes a planet that has drifted below
// its floor. Swallowing the error is safe because every `*_as` helper
// validates before it writes, so a rejected body leaves nothing half-applied. Propagating
// instead would roll back the whole gesture over one bad planet.

/// The six (source, target) pairings a bulk action can address, on the wire. Mirrors the
/// client's `AttackDescriptor.bulkKind`; `bulk_pairing` is the only place the mapping lives.
///
/// Not `LaunchKind`: a base and a comet borrow the sun and planet payload arithmetic, so
/// they share a `LaunchKind` with those pairings while needing a reducer of their own. A
/// pairing missing here is one a multi-select can only send one call per planet, which is
/// what trips the burst-rate gate.
pub(crate) const BULK_KIND_PLANET_PLANET: u8 = balance::BULK_KIND_PLANET_PLANET;
pub(crate) const BULK_KIND_PLANET_SUN: u8 = balance::BULK_KIND_PLANET_SUN;
pub(crate) const BULK_KIND_SUN_SUN: u8 = balance::BULK_KIND_SUN_SUN;
pub(crate) const BULK_KIND_SUN_BLACK_HOLE: u8 = balance::BULK_KIND_SUN_BLACK_HOLE;
pub(crate) const BULK_KIND_PLANET_BASE: u8 = balance::BULK_KIND_PLANET_BASE;
pub(crate) const BULK_KIND_PLANET_COMET: u8 = balance::BULK_KIND_PLANET_COMET;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum BulkPairing {
    PlanetPlanet,
    PlanetSun,
    PlanetBase,
    PlanetComet,
    SunSun,
    SunBlackHole,
}

/// Resolve a wire pairing.
pub(crate) fn bulk_pairing(kind: u8) -> Result<BulkPairing, String> {
    match kind {
        BULK_KIND_PLANET_PLANET => Ok(BulkPairing::PlanetPlanet),
        BULK_KIND_PLANET_SUN => Ok(BulkPairing::PlanetSun),
        BULK_KIND_SUN_SUN => Ok(BulkPairing::SunSun),
        BULK_KIND_SUN_BLACK_HOLE => Ok(BulkPairing::SunBlackHole),
        BULK_KIND_PLANET_BASE => Ok(BulkPairing::PlanetBase),
        BULK_KIND_PLANET_COMET => Ok(BulkPairing::PlanetComet),
        _ => Err("Unknown launch pairing".to_string()),
    }
}

/// One body of a bulk launch. Carries its own `probe_count` because the client already
/// computes a different payload per source (a percentage of that source's own stockpile,
/// filtered against that source's own floor), and re-deriving it here would be a second
/// implementation of `computeSendCount` to keep in step. It grants no authority a client
/// does not already have by making N single calls.
#[derive(SpacetimeType, Clone, Debug)]
pub struct BulkLaunch {
    pub source_id: u64,
    pub probe_count: u64,
}

/// Refuse a selection too large to apply in one transaction. `BULK_MAX_BODIES` is
/// `COMMAND_BATCH_SIZE`, the per-transaction write budget the Command Center already runs
/// at; the client chunks anything bigger into several calls.
pub(crate) fn bulk_len_valid(len: usize) -> Result<(), String> {
    if len == 0 {
        return Err("No bodies selected".to_string());
    }
    if len > BULK_MAX_BODIES {
        return Err(format!("Too many bodies in one call (max {})", BULK_MAX_BODIES));
    }
    Ok(())
}

/// Refuse a launch list that names the same source twice. No selection does that, and
/// allowing it let one call fire 200 one-probe swarms from a single planet.
pub(crate) fn bulk_sources_distinct(launches: &[BulkLaunch]) -> Result<(), String> {
    let mut seen = std::collections::HashSet::with_capacity(launches.len());
    if launches.iter().all(|l| seen.insert(l.source_id)) {
        Ok(())
    } else {
        Err("Each source can launch only once per call".to_string())
    }
}

/// The spec pairing a bulk pairing is measured as. A base is attacked like a sun (its
/// garrison is in super-probes) and a comet like a planet, which is how their relays and
/// launches are priced too.
pub(crate) fn bulk_launch_kind(kind: BulkPairing) -> LaunchKind {
    match kind {
        BulkPairing::PlanetPlanet | BulkPairing::PlanetComet => LaunchKind::PlanetPlanet,
        BulkPairing::PlanetSun | BulkPairing::PlanetBase => LaunchKind::PlanetSun,
        BulkPairing::SunSun => LaunchKind::SunSun,
        BulkPairing::SunBlackHole => LaunchKind::SunBlackHole,
    }
}

/// Whether this entry would join a swarm already in flight instead of creating one. Sun
/// swarms never merge.
fn bulk_entry_merges(ctx: &ReducerContext, owner: Identity, kind: BulkPairing, source_id: u64, target_id: u64) -> bool {
    let targets = match kind {
        BulkPairing::PlanetPlanet => (target_id, 0, 0, 0),
        BulkPairing::PlanetSun => (0, target_id, 0, 0),
        BulkPairing::PlanetBase => (0, 0, target_id, 0),
        BulkPairing::PlanetComet => (0, 0, 0, target_id),
        BulkPairing::SunSun | BulkPairing::SunBlackHole => return false,
    };
    planet_send_merges(ctx, owner, source_id, targets)
}

/// Whether a send from `source_id` at `targets` (planet, sun, base, comet; one nonzero)
/// would join a swarm already in flight instead of creating one: the same check
/// `do_launch_swarm` makes (`mergeable_swarm`). A merge creates no row, so it uses no
/// small-swarm allowance.
pub(crate) fn planet_send_merges(ctx: &ReducerContext, owner: Identity, source_id: u64, targets: (u64, u64, u64, u64)) -> bool {
    let Some(source) = ctx.db.planet().planet_id().find(source_id) else { return false };
    mergeable_swarm(
        ctx.db.swarm().swarm_source().filter((source.position_x, source.position_y)),
        owner,
        targets,
        timestamp_ms(ctx.timestamp),
        SWARM_MERGE_WINDOW_MS,
    )
    .is_some()
}

/// Which entries of a bulk call use the small-swarm allowance, and how many of those may go
/// out given `left` points. Pure, so the gameplay simulations in `mod tests` can replay
/// whole sessions through it. `small_new[i]` is whether entry `i` is small AND would create
/// a new swarm; the result is, per entry, whether it may launch. Entries that are not small
/// always may; small ones may until `left` runs out, in call order.
pub(crate) fn bulk_allowance_plan(small_new: &[bool], left: u32) -> Vec<bool> {
    let mut left = left;
    small_new
        .iter()
        .map(|&charged| {
            if !charged {
                true
            } else if left > 0 {
                left -= 1;
                true
            } else {
                false
            }
        })
        .collect()
}

/// Log what a bulk call skipped. One line per gesture, not per body: a 200-planet
/// selection where every planet is under its floor would otherwise be 200 log lines.
pub(crate) fn log_bulk_skips(reducer: &str, attempted: usize, skipped: usize, last_error: Option<String>) {
    if skipped == 0 {
        return;
    }
    log::info!(
        "{}: applied {} of {} bodies; last skip: {}",
        reducer,
        attempted - skipped,
        attempted,
        last_error.unwrap_or_default(),
    );
}

/// Launch from many sources at one target in a single call.
#[reducer]
pub fn launch_swarm_bulk(
    ctx: &ReducerContext,
    kind: u8,
    target_id: u64,
    launches: Vec<BulkLaunch>,
) -> Result<(), String> {
    let sender = acting_identity(ctx);
    let kind = bulk_pairing(kind)?;
    bulk_len_valid(launches.len())?;
    bulk_sources_distinct(&launches)?;
    // One token per call however many sources it carries, like every other bulk reducer.
    // Pricing per launch made moving a galaxy's worth of planets by hand cost the whole
    // bucket, while the same move by relay costs nothing. The one-probe-swarm flood this
    // used to price against is closed by `bulk_sources_distinct` above and by the merge of
    // repeat launches (`SWARM_MERGE_WINDOW_MS`).
    if !allow_player_action(ctx, sender)? { return Ok(()); }

    let attempted = launches.len();
    let mut skipped = 0usize;
    let mut last_error = None;
    // Each NEW small swarm uses one point of the small-swarm allowance, as it does from a
    // single send. Small entries past what is left are held back; everything else goes out.
    let spec_kind = bulk_launch_kind(kind);
    let charged: Vec<bool> = launches
        .iter()
        .map(|l| {
            crate::rate_bucket::is_small_send(spec_kind, l.probe_count)
                && !bulk_entry_merges(ctx, sender, kind, l.source_id, target_id)
        })
        .collect();
    let left = if charged.iter().any(|&c| c) {
        crate::rate_bucket::small_swarms_left(ctx, sender)
    } else {
        0
    };
    let allowed = bulk_allowance_plan(&charged, left);
    let mut spent = 0u32;
    let mut held = 0usize;
    for ((l, charge), go) in launches.into_iter().zip(charged).zip(allowed) {
        if !go {
            skipped += 1;
            held += 1;
            continue;
        }
        let result = match kind {
            BulkPairing::PlanetPlanet =>
                launch_swarm_as(ctx, sender, l.source_id, target_id, l.probe_count),
            BulkPairing::PlanetSun =>
                launch_swarm_at_sun_as(ctx, sender, l.source_id, target_id, l.probe_count),
            BulkPairing::PlanetBase =>
                launch_swarm_at_base_as(ctx, sender, l.source_id, target_id, l.probe_count),
            BulkPairing::PlanetComet =>
                launch_swarm_at_meteorite_as(ctx, sender, l.source_id, target_id, l.probe_count),
            BulkPairing::SunSun =>
                launch_sun_swarm_as(ctx, sender, l.source_id, target_id, l.probe_count),
            BulkPairing::SunBlackHole =>
                launch_sun_swarm_at_black_hole_as(ctx, sender, l.source_id, target_id, l.probe_count),
        };
        match result {
            // Spent only for a launch that went out: one refused for any other reason, or
            // that turned out to merge, costs nothing.
            Ok(()) if charge => spent += 1,
            Ok(()) => {}
            Err(e) => {
                skipped += 1;
                last_error = Some(e);
            }
        }
    }
    crate::rate_bucket::spend_small_swarms(ctx, sender, spent);
    if held > 0 {
        log::warn!(
            "launch_swarm_bulk: {} held back {} of {} launches (small-swarm allowance)",
            sender.to_hex().to_string(),
            held,
            attempted,
        );
        last_error = Some(SMALL_SWARMS_HELD_ERR.to_string());
        crate::rate_bucket::record_held_send(ctx, sender);
    }
    log_bulk_skips("launch_swarm_bulk", attempted, skipped, last_error);
    Ok(())
}

/// Point many sources' attack automation at one target in a single call.
#[reducer]
pub fn set_relay_bulk(
    ctx: &ReducerContext,
    kind: u8,
    target_id: u64,
    source_ids: Vec<u64>,
    threshold: u32,
) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    let kind = bulk_pairing(kind)?;
    if kind == BulkPairing::PlanetComet {
        return Err("A comet cannot be a relay target".to_string());
    }
    bulk_len_valid(source_ids.len())?;

    let attempted = source_ids.len();
    let mut skipped = 0usize;
    let mut last_error = None;
    for source_id in source_ids {
        let result = match kind {
            BulkPairing::PlanetPlanet =>
                set_attack_automation_as(ctx, sender, source_id, target_id, threshold),
            BulkPairing::PlanetSun =>
                set_planet_sun_attack_automation_as(ctx, sender, source_id, target_id, threshold),
            BulkPairing::PlanetBase =>
                set_planet_base_attack_automation_as(ctx, sender, source_id, target_id, threshold),
            BulkPairing::PlanetComet => unreachable!("refused above"),
            BulkPairing::SunSun =>
                set_sun_attack_automation_as(ctx, sender, source_id, target_id, threshold),
            BulkPairing::SunBlackHole =>
                set_sun_black_hole_attack_automation_as(ctx, sender, source_id, target_id, threshold),
        };
        if let Err(e) = result {
            skipped += 1;
            last_error = Some(e);
        }
    }
    log_bulk_skips("set_relay_bulk", attempted, skipped, last_error);
    Ok(())
}

/// Clear the attack automation on many sources in a single call. Only the source half of
/// `kind` is read: clearing does not care what the automation used to point at.
#[reducer]
pub fn clear_relay_bulk(
    ctx: &ReducerContext,
    kind: u8,
    source_ids: Vec<u64>,
) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_action(ctx, sender) { return Ok(()); }
    let kind = bulk_pairing(kind)?;
    bulk_len_valid(source_ids.len())?;

    let attempted = source_ids.len();
    let mut skipped = 0usize;
    let mut last_error = None;
    for source_id in source_ids {
        let result = match kind {
            BulkPairing::PlanetPlanet
            | BulkPairing::PlanetSun
            | BulkPairing::PlanetBase
            | BulkPairing::PlanetComet =>
                clear_attack_automation_as(ctx, sender, source_id),
            BulkPairing::SunSun | BulkPairing::SunBlackHole =>
                clear_sun_attack_automation_as(ctx, sender, source_id),
        };
        if let Err(e) = result {
            skipped += 1;
            last_error = Some(e);
        }
    }
    log_bulk_skips("clear_relay_bulk", attempted, skipped, last_error);
    Ok(())
}

/// Upgrade many planets once each, in a single call.
#[reducer]
pub fn upgrade_planets_bulk(ctx: &ReducerContext, planet_ids: Vec<u64>) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    bulk_len_valid(planet_ids.len())?;

    let attempted = planet_ids.len();
    let mut skipped = 0usize;
    let mut last_error = None;
    for planet_id in planet_ids {
        if let Err(e) = upgrade_planet_as(ctx, sender, planet_id) {
            skipped += 1;
            last_error = Some(e);
        }
    }
    log_bulk_skips("upgrade_planets_bulk", attempted, skipped, last_error);
    Ok(())
}

/// Set or clear upgrade automation on many planets in a single call.
#[reducer]
pub fn set_upgrade_automation_bulk(
    ctx: &ReducerContext,
    planet_ids: Vec<u64>,
    enable: bool,
) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    bulk_len_valid(planet_ids.len())?;

    let attempted = planet_ids.len();
    let mut skipped = 0usize;
    let mut last_error = None;
    for planet_id in planet_ids {
        let result = if enable {
            set_upgrade_automation_as(ctx, sender, planet_id)
        } else {
            clear_upgrade_automation_as(ctx, sender, planet_id)
        };
        if let Err(e) = result {
            skipped += 1;
            last_error = Some(e);
        }
    }
    log_bulk_skips("set_upgrade_automation_bulk", attempted, skipped, last_error);
    Ok(())
}

/// The four body kinds `give_bodies` addresses, on the wire. Separate from `BULK_KIND_*`
/// on purpose: those name a (source, target) PAIRING, and a gift has no target body.
pub(crate) const GIFT_KIND_PLANET: u8 = balance::GIFT_KIND_PLANET;
pub(crate) const GIFT_KIND_SUN: u8 = balance::GIFT_KIND_SUN;
pub(crate) const GIFT_KIND_BLACK_HOLE: u8 = balance::GIFT_KIND_BLACK_HOLE;
pub(crate) const GIFT_KIND_BASE: u8 = balance::GIFT_KIND_BASE;

/// Master switch for the whole gifting mechanic. Flip to `true` (together with
/// `GIFTING_ENABLED` in `client/src/gifting.ts`) to bring it back.
const GIFTING_ENABLED: bool = false;

/// Hand many bodies of ONE kind over to one clanmate, in a single call.
///
/// One reducer rather than three because the map's selection is already exclusive by kind
/// (a box-select holds planets or suns, never both), the same reason `clear_relay_bulk`
/// takes a `kind` discriminant instead of splitting.
///
/// Note the asymmetry with its neighbours in this section: a bad RECIPIENT aborts the
/// whole call, where a bad body is skipped. A box-select legitimately contains a planet
/// you cannot upgrade, so skipping is right there; a recipient who is not a clanmate means
/// the whole gesture is wrong, and quietly moving nothing would be the worst answer
/// available. Checking it once up front also keeps `are_allied` — two table probes — out
/// of a 200-body loop.
#[reducer]
pub fn give_bodies(
    ctx: &ReducerContext,
    kind: u8,
    // Hex string, matching `invite_to_clan` and the other player-targeting reducers.
    to_hex: String,
    body_ids: Vec<u64>,
) -> Result<(), String> {
    if !GIFTING_ENABLED {
        return Err("Gifting is currently disabled".to_string());
    }
    let sender = acting_identity(ctx);
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    if !matches!(kind, GIFT_KIND_PLANET | GIFT_KIND_SUN | GIFT_KIND_BLACK_HOLE | GIFT_KIND_BASE) {
        return Err("Unknown body kind".to_string());
    }
    bulk_len_valid(body_ids.len())?;

    // `primary_identity`, not the parsed hex as-is: the recipient may be signed in on a
    // second device, and their world assets hang off the account identity.
    let to = primary_identity(ctx, parse_identity(&to_hex)?);
    let playable = ctx.db.player().identity().find(to).is_some_and(|p| !p.eliminated);
    gift_eligibility(sender, to, playable, are_allied(ctx, sender, to))?;

    let attempted = body_ids.len();
    let mut skipped = 0usize;
    let mut last_error = None;
    // One summary log per side, not one per body: see the note above the helpers. The
    // entry points at the first body that actually moved, so clicking it still pans
    // somewhere real.
    let mut moved = 0u32;
    let mut anchor: Option<(i32, i32)> = None;
    for id in body_ids {
        let result = match kind {
            GIFT_KIND_PLANET => give_planet_as(ctx, sender, to, id),
            GIFT_KIND_SUN => give_sun_as(ctx, sender, to, id),
            GIFT_KIND_BASE => give_base_as(ctx, sender, to, id),
            _ => give_black_hole_as(ctx, sender, to, id),
        };
        match result {
            Ok((x, y)) => {
                moved += 1;
                if anchor.is_none() {
                    anchor = Some((x, y));
                }
            }
            Err(e) => {
                skipped += 1;
                last_error = Some(e);
            }
        }
    }
    log_bulk_skips("give_bodies", attempted, skipped, last_error);

    if let Some((x, y)) = anchor {
        let (gave_key, received_key) = match kind {
            GIFT_KIND_PLANET => ("log.gavePlanet", "log.receivedPlanet"),
            GIFT_KIND_SUN => ("log.gaveSun", "log.receivedSun"),
            GIFT_KIND_BASE => ("log.gaveBase", "log.receivedBase"),
            _ => ("log.gaveBlackHole", "log.receivedBlackHole"),
        };
        let count = moved.to_string();
        insert_log(
            ctx, sender, LOG_TYPE_GAVE, x, y,
            log_detail(gave_key, &[&count, &username_for_identity(ctx, to)]),
        );
        insert_log(
            ctx, to, LOG_TYPE_RECEIVED, x, y,
            log_detail(received_key, &[&count, &username_for_identity(ctx, sender)]),
        );
    }
    // Once per gesture, not once per body: the `_as` helpers deliberately leave this to
    // their caller so a 200-body give is one action, the same shape the gate above takes.
    touch_active(ctx, sender);
    Ok(())
}

/// Apply one Command Center query to every body of the caller's that matches it.
#[reducer]
pub fn run_command(
    ctx: &ReducerContext,
    req: CommandRequest,
    // Beside the request rather than inside it: `CommandRequest` is a column of
    // `command_continuation_schedule`, and widening it would need a manual migration.
    // Empty for every action that does not name a player. Hex string, matching
    // `invite_to_clan` and the other player-targeting reducers.
    target_player_hex: String,
    // Run on as many bodies as the pool pays for instead of refusing the whole command.
    // Beside the request for the reason `target_player_hex` gives.
    allow_partial: bool,
) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    require_feature(ctx, sender, FEATURE_COMMAND_CENTER)?;
    let target_player = parse_target_player(&target_player_hex)?;
    request_valid(&req, target_player)?;
    target_player_exists(ctx, &req, target_player)?;
    action_appliable(req.action)?;
    require_no_trigger_parts(&req)?;
    if command_pact_blocked(ctx, sender, &req, target_player) {
        return Err(nap::NAP_LAUNCH_ERR.to_string());
    }

    if let Some((cost, available)) = command_cpu_shortfall(ctx, sender, &req, target_player, allow_partial) {
        return Err(format!("Not enough CPU: {} needed, {} available", cost, available));
    }

    start_command(ctx, sender, &req, target_player, 0, 0);
    touch_active(ctx, sender);
    Ok(())
}

/// Save the caller's current query under a name, overwriting a preset of the same name.
///
/// The request goes through `request_valid`, the same gate `run_command` uses, so a saved
/// preset is always a query that could be applied. That includes the target checks: an
/// action that picks a target on the map has to have one picked before it can be saved.
/// The one exception is `A_SELECT_ON_MAP`, which is stored but never run.
#[reducer]
pub fn save_command_preset(
    ctx: &ReducerContext,
    name: String,
    req: CommandRequest,
    target_player_hex: String,
    // Whether the preset runs partially when the pool is short, on Apply after loading it
    // and on every scheduled fire. Beside the request for the reason `run_command` gives.
    allow_partial: bool,
) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    require_feature(ctx, sender, FEATURE_COMMAND_CENTER)?;
    let target_player = parse_target_player(&target_player_hex)?;
    request_valid(&req, target_player)?;
    target_player_exists(ctx, &req, target_player)?;

    let name = sanitize_display_name(&name).ok_or("Name cannot be empty")?;
    if name.chars().count() > MAX_PRESET_NAME_LENGTH {
        return Err(format!("Name must be at most {} characters", MAX_PRESET_NAME_LENGTH));
    }

    // Same name, same preset. Overwriting is what a player editing a saved sweep expects,
    // and it keeps the name the handle rather than making them delete before re-saving.
    let name_lower = name.to_lowercase();
    let existing = ctx.db.command_preset().owner_id().filter(sender)
        .find(|p| p.name.to_lowercase() == name_lower);
    if let Some(existing) = existing {
        // The schedule stays with the name: a player retuning a saved sweep expects it to
        // keep running on the new query. Unless the new query is one a timer cannot
        // run, in which case the timer goes with the old one. The last-run columns
        // describe the old query either way, so they reset.
        let keeps_schedule = request_schedulable(&req).is_ok();
        let req_is_watch = req.action == A_NOTIFY;
        if !keeps_schedule {
            clear_preset_schedule(ctx, existing.preset_id);
        }
        ctx.db.command_preset().preset_id().update(CommandPreset {
            name,
            request: req,
            target_player,
            interval_minutes: if keeps_schedule { existing.interval_minutes } else { 0 },
            next_run_ms: if keeps_schedule { existing.next_run_ms } else { 0 },
            last_run_ms: 0,
            last_run_status: SCHEDULE_STATUS_NEVER,
            last_run_changed: 0,
            allow_partial,
            // The cursor points into the old query's walk; the new one starts over.
            resume_cursor: 0,
            // A new query is a new condition: its first check may alert.
            watch_active: false,
            watch_last_alert_ms: 0,
            // The email choice stays with the name, as the schedule does, while the query
            // is still a watch.
            watch_email: existing.watch_email && req_is_watch,
            // The trigger stays with the name too, unless the new query is a watch, which
            // runs only on a timer.
            trigger_kind: if req_is_watch { TRIGGER_NONE } else { existing.trigger_kind },
            ..existing
        });
        return Ok(());
    }

    if ctx.db.command_preset().owner_id().filter(sender).count() >= MAX_COMMAND_PRESETS {
        return Err(format!("At most {} presets", MAX_COMMAND_PRESETS));
    }
    ctx.db.command_preset().insert(CommandPreset {
        preset_id: 0,
        owner_id: sender,
        name,
        request: req,
        target_player,
        interval_minutes: 0,
        next_run_ms: 0,
        last_run_ms: 0,
        last_run_status: SCHEDULE_STATUS_NEVER,
        last_run_changed: 0,
        allow_partial,
        resume_cursor: 0,
        watch_active: false,
        watch_last_alert_ms: 0,
        watch_email: false,
        trigger_kind: TRIGGER_NONE,
        trigger_pending: false,
        trigger_quiet_until_ms: 0,
    });
    Ok(())
}

/// Delete one of the caller's presets.
///
/// No `require_feature`: a player whose rent has lapsed must still be able to clear out
/// what they saved while it ran.
#[reducer]
pub fn delete_command_preset(ctx: &ReducerContext, preset_id: u64) -> Result<(), String> {
    let sender = acting_identity(ctx);
    let preset = ctx.db.command_preset().preset_id().find(preset_id)
        .ok_or("Preset not found")?;
    if preset.owner_id != sender {
        return Err("Not your preset".to_string());
    }
    clear_preset_schedule(ctx, preset_id);
    clear_trigger_fire(ctx, preset_id);
    ctx.db.command_preset().preset_id().delete(preset_id);
    Ok(())
}

// ── Scheduling a preset ───────────────────────────────────────────────────────
//
// A scheduled run is Apply without the click: the same rent check, the same CPU gate and
// price, the same slices and continuation, the same log line. What it does not do is
// count against the burst throttle or mark the player active, both of which are about
// a person at the keyboard.

/// End a preset's schedule: delete its timer rows and zero the columns the panel reads.
/// Safe to call for a preset that was never scheduled, or that no longer exists.
pub(crate) fn clear_preset_schedule(ctx: &ReducerContext, preset_id: u64) {
    let rows: Vec<u64> = ctx.db.command_schedule2().preset_id().filter(preset_id)
        .map(|s| s.scheduled_id)
        .collect();
    for id in rows {
        ctx.db.command_schedule2().scheduled_id().delete(id);
    }
    if let Some(preset) = ctx.db.command_preset().preset_id().find(preset_id) {
        if preset.interval_minutes != 0 || preset.next_run_ms != 0 {
            ctx.db.command_preset().preset_id().update(CommandPreset {
                interval_minutes: 0,
                next_run_ms: 0,
                ..preset
            });
        }
    }
}

/// Stamp a fire onto the preset row. `last_run_changed` resets because it describes the
/// run this fire starts (or did not); `start_command` fills it in when that run ends.
fn record_schedule_fire(ctx: &ReducerContext, preset_id: u64, status: u8, now_ms: u64, next_run_ms: u64) {
    if let Some(preset) = ctx.db.command_preset().preset_id().find(preset_id) {
        ctx.db.command_preset().preset_id().update(CommandPreset {
            last_run_status: status,
            last_run_ms: now_ms,
            next_run_ms,
            last_run_changed: 0,
            ..preset
        });
    }
}

/// Set or clear the timer on one of the caller's presets. Zero minutes clears it, which
/// needs neither the rent nor an action token, for the reason `delete_command_preset`
/// gives; anything else needs both, the same as saving the preset did.
#[reducer]
pub fn schedule_command_preset(ctx: &ReducerContext, preset_id: u64, interval_minutes: u32) -> Result<(), String> {
    let sender = acting_identity(ctx);
    let preset = ctx.db.command_preset().preset_id().find(preset_id)
        .ok_or("Preset not found")?;
    if preset.owner_id != sender {
        return Err("Not your preset".to_string());
    }
    if interval_minutes == 0 {
        clear_preset_schedule(ctx, preset_id);
        return Ok(());
    }
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    require_feature(ctx, sender, FEATURE_COMMAND_CENTER)?;
    request_schedulable(&preset.request)?;
    schedule_interval_valid(interval_minutes)?;

    // Re-arming replaces the old timer rather than adding a second one.
    clear_preset_schedule(ctx, preset_id);
    let interval_ms = schedule_interval_ms(interval_minutes);
    ctx.db.command_schedule2().insert(CommandSchedule {
        scheduled_id: 0,
        scheduled_at: every_ms(interval_ms),
        preset_id,
    });
    // The first run is one interval out: arming the timer is not a run, Apply is.
    ctx.db.command_preset().preset_id().update(CommandPreset {
        interval_minutes,
        next_run_ms: timestamp_ms(ctx.timestamp) + interval_ms,
        last_run_ms: 0,
        last_run_status: SCHEDULE_STATUS_NEVER,
        last_run_changed: 0,
        // A re-armed watch may alert on its first check, but the dedup window from its
        // last alert still holds, so stopping and restarting it is no way around it.
        watch_active: false,
        // A timer replaces a trigger.
        trigger_kind: TRIGGER_NONE,
        ..preset
    });
    clear_trigger_fire(ctx, preset_id);
    Ok(())
}

/// One fire of a preset's timer. Shared by the scheduler and the service hook below.
fn fire_preset_schedule(ctx: &ReducerContext, preset_id: u64) {
    let Some(preset) = ctx.db.command_preset().preset_id().find(preset_id) else {
        // The preset went without its timer; every path that deletes one clears the other,
        // so this is a repair rather than a rule, but a stray row must not fire forever.
        clear_preset_schedule(ctx, preset_id);
        return;
    };
    if preset.interval_minutes == 0 {
        clear_preset_schedule(ctx, preset_id);
        return;
    }
    let owner = preset.owner_id;
    let now_ms = timestamp_ms(ctx.timestamp);
    // The interval row fires again whatever happens below, so every outcome that keeps
    // the schedule writes when that will be.
    let next_run_ms = now_ms + schedule_interval_ms(preset.interval_minutes);

    // A lapsed subscription pauses the schedule rather than ending it: renewing the rent
    // is enough to have it pick up again.
    if require_feature(ctx, owner, FEATURE_COMMAND_CENTER).is_err() {
        record_schedule_fire(ctx, preset_id, SCHEDULE_STATUS_RENT_LAPSED, now_ms, next_run_ms);
        return;
    }
    // A query that can no longer run will not start running again on its own: the
    // catalogue changed under it, or the player it aimed at is gone. The timer ends.
    let runnable = request_schedulable(&preset.request)
        .and_then(|_| request_valid(&preset.request, preset.target_player))
        .and_then(|_| target_player_exists(ctx, &preset.request, preset.target_player));
    if runnable.is_err() {
        clear_preset_schedule(ctx, preset_id);
        record_schedule_fire(ctx, preset_id, SCHEDULE_STATUS_INVALID, now_ms, 0);
        return;
    }
    // The previous run over this empire is still slicing, from this timer or from Apply.
    // Starting another would price the same bodies twice; this fire is skipped instead.
    if preset.request.action == A_NOTIFY {
        fire_watch(ctx, preset, now_ms, next_run_ms);
        return;
    }
    if ctx.db.command_continuation_schedule().iter().any(|j| j.owner_id == owner) {
        record_schedule_fire(ctx, preset_id, SCHEDULE_STATUS_BUSY, now_ms, next_run_ms);
        return;
    }
    if command_cpu_shortfall(ctx, owner, &preset.request, preset.target_player, preset.allow_partial).is_some() {
        record_schedule_fire(ctx, preset_id, SCHEDULE_STATUS_NO_CPU, now_ms, next_run_ms);
        return;
    }
    record_schedule_fire(ctx, preset_id, SCHEDULE_STATUS_RAN, now_ms, next_run_ms);
    // An all-or-nothing preset sweeps the whole subject every time; only a partial one
    // has a place to continue from.
    let start_cursor = if preset.allow_partial { preset.resume_cursor } else { 0 };
    start_command(ctx, owner, &preset.request, preset.target_player, preset_id, start_cursor);
}

/// One check of a watch, after `fire_preset_schedule` has seen the rent and the query.
///
/// Runs whole in this transaction rather than in slices: it writes nothing to the bodies,
/// and `count_command` stops as soon as the threshold is met, so it never walks further
/// than `COMMAND_PREVIEW_SCAN_LIMIT`. It does not wait for a running command either,
/// since it touches nothing that command is pricing.
fn fire_watch(ctx: &ReducerContext, preset: CommandPreset, now_ms: u64, next_run_ms: u64) {
    let owner = preset.owner_id;
    if player_cpu(ctx, owner) < WATCH_CPU_COST {
        // Skipped, not evaluated: the state stays as it was, so the next check that can
        // pay compares against the last one that ran.
        record_schedule_fire(ctx, preset.preset_id, SCHEDULE_STATUS_NO_CPU, now_ms, next_run_ms);
        return;
    }
    spend_cpu(ctx, owner, WATCH_CPU_COST);
    let threshold = preset.request.action_value;
    let (matched, first) = count_watch(ctx, owner, &preset.request, threshold);
    let prev = WatchState { active: preset.watch_active, last_alert_ms: preset.watch_last_alert_ms };
    let (next, alert) = watch_step(prev, matched >= threshold, now_ms, WATCH_DEDUP_MS);
    if alert {
        let (x, y) = first.unwrap_or((0, 0));
        insert_log(
            ctx,
            owner,
            LOG_TYPE_WATCH,
            x,
            y,
            log_detail("log.watch", &[&preset.name, command_subject_key(preset.request.subject), &matched.to_string()]),
        );
        if preset.watch_email {
            queue_watch_email(ctx, &preset, matched);
        }
    }
    ctx.db.command_preset().preset_id().update(CommandPreset {
        last_run_status: SCHEDULE_STATUS_RAN,
        last_run_ms: now_ms,
        next_run_ms,
        last_run_changed: matched,
        watch_active: next.active,
        watch_last_alert_ms: next.last_alert_ms,
        ..preset
    });
}

/// Queue the email for one alert, if the owner still has a verified address and today's
/// quota has room. Either way the log line has already been written.
fn queue_watch_email(ctx: &ReducerContext, preset: &CommandPreset, count: u32) {
    let owner = preset.owner_id;
    if !player_is_verified(ctx, owner) || ctx.db.player_email2().identity().find(owner).is_none() {
        return;
    }
    let today = utc_day(timestamp_ms(ctx.timestamp));
    let prev = ctx.db.watch_email_quota().player_id().find(owner).map(|q| (q.day, q.sent));
    let Some((day, sent)) = watch_email_quota_step(prev, today, WATCH_EMAIL_MAX_PER_DAY) else {
        return;
    };
    let row = WatchEmailQuota { player_id: owner, day, sent };
    if prev.is_some() {
        ctx.db.watch_email_quota().player_id().update(row);
    } else {
        ctx.db.watch_email_quota().insert(row);
    }
    ctx.db.watch_email_outbox().insert(WatchEmailOutbox {
        id: 0,
        player_id: owner,
        preset_id: preset.preset_id,
        preset_name: preset.name.clone(),
        subject: preset.request.subject,
        count,
        created_at: ctx.timestamp,
    });
}

/// Turn the email of one of the caller's watches on or off. Turning it on needs the rent
/// and a verified address, like everything else that sends; off needs neither.
#[reducer]
pub fn set_preset_watch_email(ctx: &ReducerContext, preset_id: u64, on: bool) -> Result<(), String> {
    let sender = acting_identity(ctx);
    let preset = ctx.db.command_preset().preset_id().find(preset_id)
        .ok_or("Preset not found")?;
    if preset.owner_id != sender {
        return Err("Not your preset".to_string());
    }
    if on {
        if !allow_player_action(ctx, sender)? { return Ok(()); }
        require_feature(ctx, sender, FEATURE_COMMAND_CENTER)?;
        if preset.request.action != A_NOTIFY {
            return Err("Only a watch sends email".to_string());
        }
        require_verified_player(ctx, sender)?;
        if ctx.db.player_email2().identity().find(sender).is_none() {
            return Err("Verify your email to use premium features".to_string());
        }
    }
    ctx.db.command_preset().preset_id().update(CommandPreset { watch_email: on, ..preset });
    Ok(())
}

/// Service-only: turn a watch's email off from the link in the email itself. The owner is
/// named as well as the preset, and must match, so a link outlives neither a deleted
/// preset nor a preset id reused by somebody else.
#[reducer]
pub fn disable_watch_email(ctx: &ReducerContext, preset_id: u64, owner_hex: String) -> Result<(), String> {
    require_service(ctx)?;
    let owner = parse_identity(&owner_hex)?;
    let Some(preset) = ctx.db.command_preset().preset_id().find(preset_id) else {
        return Ok(());
    };
    if preset.owner_id != owner {
        return Ok(());
    }
    ctx.db.command_preset().preset_id().update(CommandPreset { watch_email: false, ..preset });
    Ok(())
}

/// Service-only: the web server has handed this email to Resend, or given up on it.
#[reducer]
pub fn ack_watch_email(ctx: &ReducerContext, id: u64) -> Result<(), String> {
    require_service(ctx)?;
    ctx.db.watch_email_outbox().id().delete(id);
    Ok(())
}

/// Matches of a watch's query, counted up to `threshold`, and where the first one is.
fn count_watch(ctx: &ReducerContext, owner: Identity, req: &CommandRequest, threshold: u32) -> (u32, Option<(i32, i32)>) {
    let mut first = None;
    let (tally, _) = count_command_with(
        ctx,
        owner,
        req,
        Identity::ZERO,
        |tally| tally.matched >= threshold,
        |facts| {
            if first.is_none() {
                first = Some((facts.x, facts.y));
            }
        },
    );
    (tally.matched, first)
}

#[reducer]
pub(crate) fn process_command_schedule_v2(ctx: &ReducerContext, job: CommandSchedule) {
    if !is_scheduler(ctx, "process_command_schedule") { return; }
    fire_preset_schedule(ctx, job.preset_id);
}

// ── Triggers ──────────────────────────────────────────────────────────────────
//
// A preset with a trigger runs when an event happens to the owner's bodies instead of on a
// timer. The event is noticed where its log line is written (`insert_log_from`), arms the
// trigger once, and the run happens `TRIGGER_DELAY_MS` later, outside the combat reducer.

/// Drop a trigger's waiting run, if it has one.
pub(crate) fn clear_trigger_fire(ctx: &ReducerContext, preset_id: u64) {
    let ids: Vec<u64> = ctx.db.command_trigger_fire().preset_id().filter(preset_id).map(|r| r.scheduled_id).collect();
    for id in ids {
        ctx.db.command_trigger_fire().scheduled_id().delete(id);
    }
}

/// Take a preset off its trigger and drop any waiting run. Used by moderation's reset.
pub(crate) fn clear_preset_trigger(ctx: &ReducerContext, preset_id: u64) {
    clear_trigger_fire(ctx, preset_id);
    if let Some(preset) = ctx.db.command_preset().preset_id().find(preset_id) {
        if preset.trigger_kind != TRIGGER_NONE || preset.trigger_pending {
            ctx.db.command_preset().preset_id().update(CommandPreset {
                trigger_kind: TRIGGER_NONE,
                trigger_pending: false,
                ..preset
            });
        }
    }
}

/// An event of `log_type` at (`x`, `y`) happened to `owner`. Arms each of their presets
/// that runs on it. At most `MAX_COMMAND_PRESETS` rows to look at, through the owner index.
pub(crate) fn note_trigger_event(ctx: &ReducerContext, owner: Identity, log_type: &str, x: i32, y: i32) {
    let kind = trigger_kind_for_log(log_type);
    if kind == TRIGGER_NONE {
        return;
    }
    let now_ms = timestamp_ms(ctx.timestamp);
    let armed: Vec<CommandPreset> = ctx.db.command_preset().owner_id().filter(owner)
        .filter(|p| p.trigger_kind == kind && trigger_arms(p.trigger_pending, p.trigger_quiet_until_ms, now_ms))
        .collect();
    for preset in armed {
        ctx.db.command_trigger_fire().insert(CommandTriggerFire {
            scheduled_id: 0,
            scheduled_at: ScheduleAt::Time(ctx.timestamp + std::time::Duration::from_millis(TRIGGER_DELAY_MS)),
            preset_id: preset.preset_id,
            event_x: x,
            event_y: y,
        });
        ctx.db.command_preset().preset_id().update(CommandPreset { trigger_pending: true, ..preset });
    }
}

/// The body an event of `kind` happened at, found by its position.
fn trigger_event_body(ctx: &ReducerContext, kind: u8, x: i32, y: i32) -> Option<(u64, bool)> {
    if matches!(kind, TRIGGER_SUN_INCOMING | TRIGGER_SUN_ATTACKED) {
        ctx.db.sun2().sun_pos().filter((x, y)).next().map(|s| (s.sun_id, true))
    } else {
        ctx.db.planet().planet_pos().filter((x, y)).next().map(|p| (p.planet_id, false))
    }
}

/// One run of an armed trigger. The cooldown starts whatever the run does, so a trigger
/// that keeps failing is not re-armed by every arrival either.
fn fire_trigger(ctx: &ReducerContext, job: &CommandTriggerFire) {
    let Some(preset) = ctx.db.command_preset().preset_id().find(job.preset_id) else { return };
    let now_ms = timestamp_ms(ctx.timestamp);
    let owner = preset.owner_id;
    let kind = preset.trigger_kind;
    let preset = CommandPreset {
        trigger_pending: false,
        trigger_quiet_until_ms: now_ms + TRIGGER_COOLDOWN_MS,
        ..preset
    };
    let preset_id = preset.preset_id;
    let allow_partial = preset.allow_partial;
    let target_player = preset.target_player;
    let saved = preset.request.clone();
    ctx.db.command_preset().preset_id().update(preset);
    if kind == TRIGGER_NONE {
        return;
    }
    let record = |status: u8| record_schedule_fire(ctx, preset_id, status, now_ms, 0);
    if require_feature(ctx, owner, FEATURE_COMMAND_CENTER).is_err() {
        record(SCHEDULE_STATUS_RENT_LAPSED);
        return;
    }
    let body = trigger_event_body(ctx, kind, job.event_x, job.event_y);
    let Some(req) = resolve_trigger_request(&saved, (job.event_x, job.event_y), body) else {
        record(SCHEDULE_STATUS_NO_TARGET);
        return;
    };
    let runnable = action_appliable(req.action)
        .and_then(|_| request_valid(&req, target_player))
        .and_then(|_| target_player_exists(ctx, &req, target_player));
    if runnable.is_err() {
        record(SCHEDULE_STATUS_INVALID);
        return;
    }
    if ctx.db.command_continuation_schedule().iter().any(|j| j.owner_id == owner) {
        record(SCHEDULE_STATUS_BUSY);
        return;
    }
    if command_cpu_shortfall(ctx, owner, &req, target_player, allow_partial).is_some() {
        record(SCHEDULE_STATUS_NO_CPU);
        return;
    }
    record(SCHEDULE_STATUS_RAN);
    start_command(ctx, owner, &req, target_player, preset_id, 0);
}

#[reducer]
pub(crate) fn process_command_trigger_fire(ctx: &ReducerContext, job: CommandTriggerFire) {
    if !is_scheduler(ctx, "process_command_trigger_fire") { return; }
    fire_trigger(ctx, &job);
}

/// Put one of the caller's presets on a trigger, or take it off (`TRIGGER_NONE`). A
/// trigger replaces any timer. Setting one needs the rent; clearing needs nothing.
#[reducer]
pub fn set_preset_trigger(ctx: &ReducerContext, preset_id: u64, kind: u8) -> Result<(), String> {
    let sender = acting_identity(ctx);
    let preset = ctx.db.command_preset().preset_id().find(preset_id)
        .ok_or("Preset not found")?;
    if preset.owner_id != sender {
        return Err("Not your preset".to_string());
    }
    if kind == TRIGGER_NONE {
        clear_trigger_fire(ctx, preset_id);
        ctx.db.command_preset().preset_id().update(CommandPreset {
            trigger_kind: TRIGGER_NONE,
            trigger_pending: false,
            ..preset
        });
        return Ok(());
    }
    if !trigger_kind_valid(kind) {
        return Err("Unknown trigger".to_string());
    }
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    require_feature(ctx, sender, FEATURE_COMMAND_CENTER)?;
    action_appliable(preset.request.action)?;
    clear_preset_schedule(ctx, preset_id);
    clear_trigger_fire(ctx, preset_id);
    // `clear_preset_schedule` rewrote the row; read it back before changing it again.
    let preset = ctx.db.command_preset().preset_id().find(preset_id).ok_or("Preset not found")?;
    ctx.db.command_preset().preset_id().update(CommandPreset {
        trigger_kind: kind,
        trigger_pending: false,
        last_run_ms: 0,
        last_run_status: SCHEDULE_STATUS_NEVER,
        last_run_changed: 0,
        ..preset
    });
    Ok(())
}

/// Service-only: run a trigger's waiting fire now instead of `TRIGGER_DELAY_MS` later.
/// Exists for end-to-end tests, like `fire_command_schedule`: it refuses a trigger nothing
/// has armed, so a test goes through a real event.
#[reducer]
pub fn fire_command_trigger(ctx: &ReducerContext, preset_id: u64) -> Result<(), String> {
    require_service(ctx)?;
    let job = ctx.db.command_trigger_fire().preset_id().filter(preset_id).next()
        .ok_or("Trigger is not armed")?;
    ctx.db.command_trigger_fire().scheduled_id().delete(job.scheduled_id);
    fire_trigger(ctx, &job);
    Ok(())
}

/// Service-only: fire a preset's timer now, as if its interval had just elapsed.
///
/// Exists for the same reason `age_galaxy` does. The shortest interval is
/// `COMMAND_SCHEDULE_MIN_MINUTES`, well past what an end-to-end test can wait, and the
/// timer cannot be moved from outside: SQL writes neither a `ScheduleAt` nor a
/// `Timestamp` literal. Refuses a preset with no timer, so a test exercises the real
/// schedule state rather than a bare run.
#[reducer]
pub fn fire_command_schedule(ctx: &ReducerContext, preset_id: u64) -> Result<(), String> {
    require_service(ctx)?;
    if ctx.db.command_schedule2().preset_id().filter(preset_id).next().is_none() {
        return Err("Preset is not scheduled".to_string());
    }
    fire_preset_schedule(ctx, preset_id);
    Ok(())
}

/// What `run_command` would do, without doing it.
#[derive(SpacetimeType, Clone, Debug, PartialEq)]
pub struct CommandPreview {
    pub matched: u32,
    pub changed: u32,
    pub skipped: u32,
    /// The walk stopped at `COMMAND_PREVIEW_SCAN_LIMIT`, so the counts are a lower
    /// bound rather than a total.
    pub truncated: bool,
    /// What the changed bodies cost, each priced by `body_cpu_cost`.
    pub cpu: u32,
    /// What the first change in body-id order costs, the least a partial run needs.
    pub first_cost: u32,
}

/// Bodies a preview examines before it gives up and reports a lower bound. Higher
/// than `COMMAND_SCAN_LIMIT` because a preview writes nothing and wants the whole
/// total, but still bounded: this runs inside one transaction.
pub(crate) const COMMAND_PREVIEW_SCAN_LIMIT: usize = balance::COMMAND_PREVIEW_SCAN_LIMIT;

/// What a Command Center query would do, without doing it, and whether the walk was cut
/// short at `COMMAND_PREVIEW_SCAN_LIMIT` (in which case the counts are a lower bound).
///
/// Two callers: the panel's preview, and the CPU gate in `run_command`, which needs the
/// price of the whole command before it applies any of it. It walks the same bodies
/// through the same `planet_facts` / `sun_facts`, `all_filters_match` and `action_outcome`
/// that `run_command_slice` uses, so both answers are the server's own rather than a
/// second implementation of it. Writes nothing.
///
/// `stop_after_changed` cuts the walk short once that many changes are counted. The gate
/// only needs to know whether the price clears the pool, not what it would have been, and
/// this is what keeps a player hammering Apply on an unaffordable command from paying for
/// a `COMMAND_PREVIEW_SCAN_LIMIT` walk every time. The preview passes `None`.
pub(crate) fn count_command(
    ctx: &ReducerContext,
    sender: Identity,
    req: &CommandRequest,
    target_player: Identity,
    stop_after_changed: Option<u32>,
) -> (CommandTally, bool) {
    count_command_with(
        ctx,
        sender,
        req,
        target_player,
        |tally| stop_after_changed.is_some_and(|cap| tally.changed >= cap),
        |_| {},
    )
}

/// `count_command` with its stopping rule and a look at every match handed in: `stop` is
/// asked before each body is examined, `on_match` sees each body that passes the filters.
/// A watch stops at its threshold and wants the first match's position.
pub(crate) fn count_command_with(
    ctx: &ReducerContext,
    sender: Identity,
    req: &CommandRequest,
    target_player: Identity,
    stop: impl Fn(&CommandTally) -> bool,
    mut on_match: impl FnMut(&BodyFacts),
) -> (CommandTally, bool) {
    // A picked-target action whose target has vanished would change nothing.
    let picked = resolve_picked_target(ctx, req);
    if action_target_requirement(req.action) != 0 && picked.is_none() {
        return (CommandTally::default(), false);
    }
    let slice = SliceContext::build(ctx, sender, req, picked.as_ref(), target_player);

    let mut cache = CandidateCache::new(nearest_target_kind(req.action), sender, target_player);
    let mut tally = CommandTally::default();
    let mut examined = 0usize;
    let mut truncated = false;
    let blocked = command_pact_blocked(ctx, sender, req, target_player);

    for id in command_subject_ids(ctx, sender, req.subject, 0) {
        if examined >= COMMAND_PREVIEW_SCAN_LIMIT {
            truncated = true;
            break;
        }
        if stop(&tally) {
            truncated = true;
            break;
        }
        examined += 1;

        let facts = if req.subject == SUBJECT_PLANET {
            let Some(planet) = ctx.db.planet().planet_id().find(id) else { continue };
            if planet.owner_id != Some(sender) { continue; }
            planet_facts(ctx, &planet, sender, &slice, &mut cache).0
        } else if req.subject == SUBJECT_SUN {
            let Some(sun) = ctx.db.sun2().sun_id().find(id) else { continue };
            if sun.owner_id != Some(sender) { continue; }
            sun_facts(ctx, &sun, sender, &slice, &mut cache)
        } else if req.subject == SUBJECT_BLACK_HOLE {
            // Every black hole in the world, like the base subject below.
            let Some(bh) = ctx.db.black_hole().galaxy_id().find(id) else { continue };
            black_hole_facts(ctx, &bh, sender)
        } else {
            // SUBJECT_BASE: every base in the world, not only the caller's, so no
            // ownership recheck here — see the matching comment in `run_command_slice`.
            let Some(base) = ctx.db.base().base_id().find(id) else { continue };
            base_facts(ctx, &base, sender)
        };

        if !all_filters_match(&req.filters, &facts) { continue; }
        tally.matched += 1;
        on_match(&facts);
        let outcome = if blocked { OUTCOME_NOOP } else { action_outcome(req, &facts) };
        match outcome {
            OUTCOME_CHANGE => {
                // `run_command_slice` debits on a successful launch; this never launches
                // anything, so it debits on the outcome that says a launch would happen.
                // Same cache, same rule, so the preview's "will change" matches Apply's.
                cache.record_sent(
                    facts.galaxy_id,
                    action_target_for(req, &facts),
                    slice.sent_units(req, &facts),
                );
                tally.record_change(body_cpu_cost(req.action, facts.target_hostile));
            }
            OUTCOME_UNDER_FLOOR => tally.skipped += 1,
            _ => {}
        }
    }

    (tally, truncated)
}

/// Count what a Command Center query would do, so the panel can show exact numbers
/// for actions it cannot evaluate itself. A planet's nearest unclaimed neighbour is
/// the case that forces this: the client only subscribes to its own bodies, so it has
/// no unclaimed ones to measure against.
///
/// This is a procedure rather than a reducer because only a procedure can return a
/// value to the caller. It reads and writes nothing, but `with_tx` is how a procedure
/// gets database access at all.
///
/// Deliberately NOT behind `require_feature`: the panel is explorable without renting it,
/// so a player can build a query, read real counts and see what a command would cost
/// before paying for the ability to press Apply. `run_command` is where the rent is
/// enforced. Each call costs one action token (`allow_read_action`), because the walk
/// reaches up to `COMMAND_PREVIEW_SCAN_LIMIT` bodies.
#[spacetimedb::procedure]
pub(crate) fn preview_command(
    ctx: &mut spacetimedb::ProcedureContext,
    req: CommandRequest,
    target_player_hex: String,
) -> CommandPreview {
    let sender = ctx.sender();
    ctx.with_tx(|ctx| {
        // A procedure's panic message goes back to the caller, which is the only way
        // to signal failure from a procedure that returns a plain value.
        // `acting_identity` reads it off a ReducerContext; inside a procedure the
        // sender has to be carried in and resolved the same way.
        let sender = primary_identity(ctx, sender);
        // One action token per preview. The panel debounces its calls and falls back to its
        // own estimate when one is refused, so a player never notices this.
        if !allow_read_action(ctx, sender) {
            panic!("{}", ACTION_SHORT_ERR);
        }
        let target_player = match parse_target_player(&target_player_hex)
            .and_then(|p| request_valid(&req, p).and(target_player_exists(ctx, &req, p)).map(|_| p))
        {
            Ok(p) => p,
            Err(e) => panic!("{}", e),
        };

        let (tally, truncated) = count_command(ctx, sender, &req, target_player, None);
        CommandPreview {
            matched: tally.matched,
            changed: tally.changed,
            skipped: tally.skipped,
            truncated,
            cpu: tally.cpu,
            first_cost: tally.first_cost,
        }
    })
}

#[reducer]
pub(crate) fn process_command_continuation(ctx: &ReducerContext, job: CommandContinuationSchedule) {
    if !is_scheduler(ctx, "process_command_continuation") { return; }
    // The subscription is re-checked on every slice: letting a lapsed subscription
    // finish a queued batch would make the expiry meaningless for large empires.
    if require_feature(ctx, job.owner_id, FEATURE_COMMAND_CENTER).is_err() {
        return;
    }
    let mut tally = CommandTally {
        matched: job.matched_so_far,
        changed: job.changed_so_far,
        skipped: job.skipped_so_far,
        ..CommandTally::default()
    };
    let (slice, end) =
        run_command_slice(ctx, job.owner_id, &job.request, job.target_player, job.cursor);
    tally.add(slice);
    finish_or_continue(ctx, job.owner_id, &job.request, job.target_player, tally, end, job.preset_id);
}
