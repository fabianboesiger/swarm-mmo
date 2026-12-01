//! The four attack pairings, and every rule that differs between them.
//!
//! A launch has a source tier and a target tier, and almost everything about it follows
//! from that pair: what one arriving unit costs, the smallest payload worth sending, the
//! threshold range an automation may be set to, whether a body could aim at itself.
//! Those rules used to be written out once per consumer — the launch reducer, the
//! Command Center's preview, the client's mirror of that preview, the client's radial
//! menu and its drag-to-launch quick send — which is five hand-written restatements of
//! one rule, and they drifted: the preview kept charging the undiscounted
//! `SUPERPROBE_COST` after `launch_swarm_at_sun` started honouring the Conversion tech,
//! so the Command Center reported sends as "skipped" that the drag path performed.
//!
//! Everything here is pure and takes no `ReducerContext`. That is what lets the Command
//! Center's `action_outcome` — which must stay pure so the TypeScript client can mirror
//! it for a live count — reach the same numbers the reducers gate on: the caller resolves
//! the two context-dependent inputs (friendly-sun proximity and the owner's Conversion
//! level) and passes them in.
//!
//! Mirrored client-side as client/src/launchSpec.ts, and pinned against it by the
//! generated fixture in shared/fixtures/launch-spec.json.

use crate::{
    apply_cross_galaxy_loss, min_payload_for, superprobe_cost_at_conversion,
    tiered_threshold_floor, ATTACK_AUTOMATION_THRESHOLD_MAX, ATTACK_AUTOMATION_THRESHOLD_MIN,
    MEGAPROBE_COST, SUN_ATTACK_AUTO_THRESHOLD, SUN_MULTI_SEND_MIN, SUPERPROBE_COST,
    TIERED_ATTACK_AUTOMATION_THRESHOLD_MAX,
};

/// Which (source, target) pairing a launch or automation belongs to.
///
/// The server twin of `AttackDescriptor` in client/src/attackControls.ts — its four `key`
/// strings are exactly these variants. Every rule below matches exhaustively on it, so a
/// fifth pairing is a compile error in each rule rather than a wildcard arm that quietly
/// returns a plausible number.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum LaunchKind {
    PlanetPlanet,
    PlanetSun,
    SunSun,
    SunBlackHole,
    /// A Shipyard base at a sun. Same rung, converts nothing, like `SunSun`.
    BaseSun,
    /// A Shipyard base at a black hole. Converts 100:1, like `SunBlackHole`.
    BaseBlackHole,
}

impl LaunchKind {
    /// The wire/fixture name, matching `AttackDescriptor.key` client-side.
    pub(crate) fn name(self) -> &'static str {
        match self {
            LaunchKind::PlanetPlanet => "planet->planet",
            LaunchKind::PlanetSun => "planet->sun",
            LaunchKind::SunSun => "sun->sun",
            LaunchKind::SunBlackHole => "sun->blackhole",
            LaunchKind::BaseSun => "base->sun",
            LaunchKind::BaseBlackHole => "base->blackhole",
        }
    }

    /// Every variant, for the fixture generator and the coverage tests.
    pub(crate) const ALL: [LaunchKind; 6] = [
        LaunchKind::PlanetPlanet,
        LaunchKind::PlanetSun,
        LaunchKind::SunSun,
        LaunchKind::SunBlackHole,
        LaunchKind::BaseSun,
        LaunchKind::BaseBlackHole,
    ];
}

/// Units one ARRIVING unit costs before any discount. Same-tier pairings convert nothing,
/// so one unit costs one; the two tier-up pairings convert 100:1.
pub(crate) fn base_unit_cost(kind: LaunchKind) -> u32 {
    match kind {
        LaunchKind::PlanetPlanet | LaunchKind::SunSun | LaunchKind::BaseSun => 1,
        LaunchKind::PlanetSun => SUPERPROBE_COST,
        LaunchKind::SunBlackHole | LaunchKind::BaseBlackHole => MEGAPROBE_COST,
    }
}

/// What one arriving unit costs a source with this friendly-sun proximity and Conversion
/// level. Only `PlanetSun` is discountable — the Conversion tech (0.5% per level, and
/// only inside a friendly sun's radius) prices super-probes and nothing else — so every
/// other pairing ignores both inputs.
///
/// Read by `superprobe_conversion_cost` (and so by `launch_swarm_at_sun` and the arrival
/// conversion) and by `planet_facts` when it prices the Command Center's preview floor,
/// which is what keeps the launcher and the preview on one number.
pub(crate) fn unit_cost(kind: LaunchKind, near_friendly_sun: bool, conversion_level: u32) -> u32 {
    match kind {
        LaunchKind::PlanetSun if near_friendly_sun => {
            superprobe_cost_at_conversion(conversion_level)
        }
        _ => base_unit_cost(kind),
    }
}

/// The smallest payload a launch of `kind` is accepted at: enough that one unit survives
/// the border toll and then converts. THE floor — every launch path gates on this, and
/// `BodyFacts.payload_floor` carries the result to the preview.
///
/// `loss_pct` is the target galaxy's border toll, 0 for a launch that stays inside one
/// galaxy (see `border_toll`). `None` at 100: nothing arrives from that launch at any
/// payload, so there is no floor and the launch is refused outright.
pub(crate) fn payload_floor(
    kind: LaunchKind,
    near_friendly_sun: bool,
    conversion_level: u32,
    loss_pct: u32,
) -> Option<u32> {
    min_payload_for(unit_cost(kind, near_friendly_sun, conversion_level), loss_pct)
}

/// The inclusive threshold range the automation setter for `kind` accepts.
///
/// Deliberately UNDISCOUNTED, unlike `payload_floor`: a relay fires for as long as it is
/// set, so a floor priced at today's Conversion discount would keep firing after the sun
/// that granted it changed hands, burning the source's whole output on a timer. That
/// asymmetry is the reason this is a separate function and not a wrapper over
/// `payload_floor`.
///
/// A planet→planet relay converts nothing, so it keeps the non-tiered range.
///
/// `None` for a target galaxy at 100% toll. A relay is a standing order, so the range has
/// to be able to say "there is no threshold that would work here" rather than name one:
/// the setters refuse it, and the firing paths hold their garrison instead of burning it
/// against a border nothing crosses.
pub(crate) fn relay_threshold_range(kind: LaunchKind, loss_pct: u32) -> Option<(u32, u32)> {
    Some(match kind {
        // A planet→planet relay converts nothing, but it still has to cross the border, so
        // an unreachable target rules it out like any other pairing.
        LaunchKind::PlanetPlanet => {
            payload_floor(kind, false, 0, loss_pct)?;
            (
                ATTACK_AUTOMATION_THRESHOLD_MIN,
                ATTACK_AUTOMATION_THRESHOLD_MAX,
            )
        }
        // A Shipyard has no automation; the base pairings answer what the sun ones do so
        // the range stays total over `LaunchKind`.
        LaunchKind::SunSun | LaunchKind::BaseSun => (
            // A relay converts nothing, so the lowest threshold worth allowing is a garrison
            // worth sending at all: one super-probe within a galaxy, and whatever survives
            // the border across one. Picking the floor gives the relay the behaviour it had
            // when the pairing took no threshold — fire as soon as there is anything to
            // fire — and everything above it makes the sun bank first.
            SUN_ATTACK_AUTO_THRESHOLD.max(payload_floor(kind, false, 0, loss_pct)?),
            TIERED_ATTACK_AUTOMATION_THRESHOLD_MAX,
        ),
        LaunchKind::PlanetSun | LaunchKind::SunBlackHole | LaunchKind::BaseBlackHole => (
            tiered_threshold_floor(base_unit_cost(kind), loss_pct)?,
            TIERED_ATTACK_AUTOMATION_THRESHOLD_MAX,
        ),
    })
}

/// The smallest payload a send of `kind` is accepted at when it is one of several fired in
/// the same gesture: a multi-source bulk send, or a Command Center send action. The same
/// floor an attack automation of that pairing is held to, read at no border toll; the
/// launch itself still applies the toll on top through `payload_floor`.
///
/// It exists because one bulk call fires up to `BULK_MAX_BODIES` launches for a single
/// rate token, and one-probe launches from thousands of planets were the cheapest way to
/// load the server with swarm rows. A single manual send is not held to it.
pub(crate) fn multi_send_floor(kind: LaunchKind) -> u32 {
    let relay = relay_threshold_range(kind, 0).map_or(1, |(lo, _)| lo);
    match kind {
        // A sun relay fires at a single super-probe, but only once a minute; a manual send
        // has no such gap, so it gets a floor of its own.
        LaunchKind::SunSun | LaunchKind::BaseSun => relay.max(SUN_MULTI_SEND_MIN),
        _ => relay,
    }
}

/// The garrison a relay of `kind` actually fires at: the threshold stored on its row, raised
/// to the smallest payload the border currently leaves something of.
///
/// The floor is re-derived from the CURRENT toll rather than trusted from the row, because
/// the toll moves as the target galaxy fills up or empties out. A relay set when the border
/// was cheaper would otherwise keep sending a payload the toll now destroys outright.
///
/// `None` when the target galaxy is unreachable: nothing crosses that border at any payload,
/// so there is no garrison the relay could be said to be waiting for, and the firing paths
/// hold what they have instead of burning it.
///
/// All four pairings go through this, so what a relay waits for is decided in one place
/// rather than once per firing path.
pub(crate) fn relay_firing_threshold(kind: LaunchKind, stored: u32, loss_pct: u32) -> Option<u32> {
    Some(stored.max(relay_threshold_range(kind, loss_pct)?.0))
}

/// The additional floor a PLANET-sourced automation's threshold is held to, given its
/// source planet's level.
///
/// A level-L planet produces `L` probes per production tick (`production_per_tick`), so a
/// flat floor makes a maxed planet fire ten times as often as a level-1 one for the same
/// standing order — the interval between firings at the floor is `floor / L` ticks.
/// Scaling the floor by level keeps that interval level-invariant instead: exactly
/// `ATTACK_AUTOMATION_THRESHOLD_MIN` ticks at any level.
///
/// `level.max(1)` rather than trusting the caller: a level-0 (freshly neutral) planet
/// would otherwise floor to 0 and lose its 100-probe minimum entirely.
pub(crate) fn source_level_floor(level: u32) -> u32 {
    ATTACK_AUTOMATION_THRESHOLD_MIN * level.max(1)
}

/// `relay_threshold_range`, additionally raised to `source_level_floor(level)`.
///
/// For PLANET-sourced automations only (`PlanetPlanet`, `PlanetSun`) — a sun has no level,
/// so this is deliberately a composition ON TOP of `relay_threshold_range` rather than a
/// change to it: the Command Center's per-query range (which has no single body's level to
/// name), the fixture generator, and the sun-automation path all keep asking the
/// body-independent question `relay_threshold_range` already answers.
///
/// The raised floor is clamped to the ceiling `relay_threshold_range` already returned, so
/// a very high level can never make the range empty.
pub(crate) fn planet_relay_threshold_range(
    kind: LaunchKind,
    loss_pct: u32,
    level: u32,
) -> Option<(u32, u32)> {
    debug_assert!(
        matches!(kind, LaunchKind::PlanetPlanet | LaunchKind::PlanetSun),
        "planet_relay_threshold_range is for planet-sourced automations only, got {}",
        kind.name(),
    );
    let (floor, ceiling) = relay_threshold_range(kind, loss_pct)?;
    Some((floor.max(source_level_floor(level)).min(ceiling), ceiling))
}

/// `relay_firing_threshold`, with the level floor from `planet_relay_threshold_range`
/// applied. See `effective_planet_attack_threshold`, its one caller.
pub(crate) fn planet_relay_firing_threshold(
    kind: LaunchKind,
    stored: u32,
    loss_pct: u32,
    level: u32,
) -> Option<u32> {
    Some(stored.max(planet_relay_threshold_range(kind, loss_pct, level)?.0))
}

/// Whether an automation of `kind` aims at the tier above its source — a planet at a sun,
/// or a sun at a black hole. Mirrors how the automation row is written: a planet relay
/// sets `target_sun_id`, a sun relay sets `target_black_hole`.
pub(crate) fn relay_targets_upper_tier(kind: LaunchKind) -> bool {
    match kind {
        LaunchKind::PlanetPlanet | LaunchKind::SunSun | LaunchKind::BaseSun => false,
        LaunchKind::PlanetSun | LaunchKind::SunBlackHole | LaunchKind::BaseBlackHole => true,
    }
}

/// Whether source and target are the same tier, so the two ids come from one table and a
/// body could aim at itself. The tier-up pairings draw from disjoint id spaces, where an
/// equal id means two different bodies.
pub(crate) fn same_tier(kind: LaunchKind) -> bool {
    match kind {
        LaunchKind::PlanetPlanet | LaunchKind::SunSun => true,
        // A base and a sun share a rung but not a table, so equal ids are two bodies.
        LaunchKind::PlanetSun
        | LaunchKind::SunBlackHole
        | LaunchKind::BaseSun
        | LaunchKind::BaseBlackHole => false,
    }
}

/// The units that actually arrive from a payload of `probes`, for a preview. The border
/// toll first, then the conversion, in that order — the same order the server applies
/// them at launch and on arrival.
pub(crate) fn arriving_units(
    kind: LaunchKind,
    near_friendly_sun: bool,
    conversion_level: u32,
    loss_pct: u32,
    probes: u64,
) -> u64 {
    let cost = unit_cost(kind, near_friendly_sun, conversion_level).max(1);
    apply_cross_galaxy_loss(probes, loss_pct) / u64::from(cost)
}

/// The payload one source must pay for `required` units to arrive: the inverse of
/// `arriving_units`, which takes the border toll first and then converts.
///
/// Both steps floor, so the closed form can land a unit short at the rounding boundary.
/// The candidate is therefore corrected by walking, which keeps this honest without
/// restating the toll arithmetic. `unit_cost` is the source's own discounted cost.
///
/// `None` when no payload up to `max` gets there, and at a 100% toll, where nothing does.
///
/// Mirrored client-side as `payloadToDeliver` in client/src/launchSpec.ts.
pub(crate) fn payload_to_deliver(
    required: u64,
    unit_cost: u32,
    loss_pct: u32,
    max: u64,
) -> Option<u64> {
    if required == 0 || loss_pct >= crate::balance::UNREACHABLE_LOSS_PCT {
        return None;
    }
    let cost = u64::from(unit_cost.max(1));
    let arriving = |probes: u64| apply_cross_galaxy_loss(probes, loss_pct) / cost;
    // Closed-form start, then correct: the toll is an integer division, so `required ·
    // cost` scaled by the surviving fraction can sit one probe below the boundary.
    // u128: `required * cost * 100` overflows u64 for a payload past ~1.8e15.
    let surviving = u128::from(100 - loss_pct);
    let start = (u128::from(required) * u128::from(cost) * 100).div_ceil(surviving).max(1);
    if start > u128::from(max) {
        return None;
    }
    let mut probes = start as u64;
    while arriving(probes) < required {
        if probes >= max {
            return None;
        }
        probes += 1;
    }
    // The closed form can also overshoot, for the same reason. Walk back to the smallest
    // payload that still delivers, so nothing is paid that does not have to be.
    while probes > 1 && arriving(probes - 1) >= required {
        probes -= 1;
    }
    Some(probes)
}

/// `probes` trimmed to what actually converts: the smallest payload that still delivers
/// everything `probes` would have delivered. The difference is the part that would have
/// been destroyed on arrival, and it stays at the source instead.
///
/// At a 0% toll this is `probes / unit_cost * unit_cost`, the whole multiples of the
/// conversion. Across a border the toll is taken first and is a percentage, so the
/// loss-free payloads are not evenly spaced and the inverse above is what finds them.
///
/// `None` when nothing arrives at all, which is the case every launch path already
/// refuses at `payload_floor`.
///
/// Mirrored client-side as `lossFreePayload` in client/src/launchSpec.ts.
pub(crate) fn loss_free_payload(probes: u64, unit_cost: u32, loss_pct: u32) -> Option<u64> {
    let cost = unit_cost.max(1);
    let arriving = apply_cross_galaxy_loss(probes, loss_pct) / u64::from(cost);
    if arriving == 0 {
        return None;
    }
    payload_to_deliver(arriving, cost, loss_pct, probes)
}

// ─── The tier ladder ────────────────────────────────────────────────────────────────
//
// Everything above is written in terms of a source tier and a target tier; the four
// `LaunchKind` variants are named after bodies only for historical reasons. These two
// types make the ladder itself explicit, so a rule can be stated once for a rung instead
// of once per body that sits on it.

/// Which unit a body holds, as a rung on the 100:1 ladder. Mirrored client-side as `TIER`
/// in client/src/targeting.ts.
#[derive(Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Debug)]
pub(crate) enum Tier {
    /// Probes: a planet, a comet.
    Probe = 0,
    /// Super-probes: a sun, a base.
    Super = 1,
    /// Megaprobes: a black hole.
    Mega = 2,
}

/// The five bodies a launch can leave from or land on.
///
/// Deliberately a SEPARATE axis from `Tier`, not a synonym for it. A base and a sun share
/// a rung, but a base takes no tech in either direction; collapsing the two axes would
/// leave that exception nowhere to live.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum BodyKind {
    Planet,
    Comet,
    Sun,
    Base,
    BlackHole,
}

impl BodyKind {
    pub(crate) const ALL: [BodyKind; 5] = [
        BodyKind::Planet,
        BodyKind::Comet,
        BodyKind::Sun,
        BodyKind::Base,
        BodyKind::BlackHole,
    ];

    pub(crate) fn tier(self) -> Tier {
        match self {
            BodyKind::Planet | BodyKind::Comet => Tier::Probe,
            BodyKind::Sun | BodyKind::Base => Tier::Super,
            BodyKind::BlackHole => Tier::Mega,
        }
    }

    /// Whether the owner's tech reaches a launch aimed at this body. Only a sun prices its
    /// arrival with Conversion; a base is deliberately outside the tech tree in both
    /// directions, and the same-tier targets convert nothing to discount.
    pub(crate) fn takes_conversion_tech(self) -> bool {
        matches!(self, BodyKind::Sun)
    }
}

/// Whether a launch from `source` may aim at `target`: the same rung, or exactly one up.
///
/// Sending down a rung would have to un-convert and skipping one would have to convert
/// twice in flight, so neither exists. Mirrored client-side as `pairAllowed`.
pub(crate) fn pair_allowed(source: BodyKind, target: BodyKind) -> bool {
    let step = target.tier() as i8 - source.tier() as i8;
    step == 0 || step == 1
}

/// What one unit arriving at `target` costs a source on `source_tier`, before the border
/// toll. The pure twin of the conversion each arrival path applies.
///
/// Same rung, nothing converts. One rung up, 100:1, discounted by Conversion only where
/// `takes_conversion_tech` says so.
pub(crate) fn arrival_unit_cost(
    source_tier: Tier,
    target: BodyKind,
    near_friendly_sun: bool,
    conversion_level: u32,
) -> u32 {
    if source_tier == target.tier() {
        return 1;
    }
    match target.tier() {
        Tier::Super if target.takes_conversion_tech() && near_friendly_sun => {
            superprobe_cost_at_conversion(conversion_level)
        }
        Tier::Super => SUPERPROBE_COST,
        Tier::Mega => MEGAPROBE_COST,
        // Unreachable for an allowed pairing: nothing converts down to probes.
        Tier::Probe => 1,
    }
}

/// The units that actually land, for a payload leaving `source_tier` and arriving at
/// `target`. Toll first, then conversion, the order every path applies them in.
pub(crate) fn arriving_units_at(
    source_tier: Tier,
    target: BodyKind,
    payload: u64,
    near_friendly_sun: bool,
    conversion_level: u32,
    loss_pct: u32,
) -> u64 {
    let cost = arrival_unit_cost(source_tier, target, near_friendly_sun, conversion_level).max(1);
    apply_cross_galaxy_loss(payload, loss_pct) / u64::from(cost)
}

/// Which combat resolver an arrival at `target` reaches.
///
/// It depends on the TARGET alone, not on the pairing: a planet and a comet fight through
/// the tech-scaled comparison, while a sun, a base and a black hole use the plain one and
/// read no tech at all. Stated here so the 5x5 table can be tested rather than inferred
/// from five separate arrival functions.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum ArrivalResolver {
    /// `resolve_planet_combat`: Defence and Toughness for the defender inside a friendly
    /// sun's radius, Assault and Salvage for the attacker from the launch point.
    TechScaled,
    /// `resolve_combat`: no tech on either side.
    Plain,
    /// `resolve_base_combat`: no tech on either side, but the base's own defence line
    /// (Bastion, Citadel) scales its garrison against an attacker.
    Fortified,
}

pub(crate) fn arrival_resolver(target: BodyKind) -> ArrivalResolver {
    match target {
        BodyKind::Base => ArrivalResolver::Fortified,
        _ => match target.tier() {
            Tier::Probe => ArrivalResolver::TechScaled,
            Tier::Super | Tier::Mega => ArrivalResolver::Plain,
        },
    }
}

/// Whether a launch has to resolve friendly-sun proximity at all.
///
/// A spatial query is not free and the common case does not need one: a same-galaxy
/// planet-to-planet send converts nothing and pays no toll, so neither tech that reads
/// proximity can change its answer. Conversion applies only where the target prices its
/// arrival with it; Navigation applies only where there is a toll to discount.
///
/// Named and tested rather than inlined, because getting it wrong is silent in both
/// directions: too eager costs a spatial query on the hottest path, too lazy drops
/// Navigation from a cross-border send.
pub(crate) fn launch_needs_near(target: BodyKind, source_tier: Tier, loss_pct: u32) -> bool {
    loss_pct > 0 || (source_tier != target.tier() && target.takes_conversion_tech())
}

// ─── The launch plan ────────────────────────────────────────────────────────────────

/// What a launch actually moves, once the toll and the conversion have been priced.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) struct LaunchPlan {
    /// Debited from the source. Trimmed down from the request to the last whole
    /// conversion, so nothing is spent that would be destroyed on arrival.
    pub payload: u64,
    /// What survives the border and flies. Always at least 1.
    pub launched: u64,
    /// The source's garrison afterwards.
    pub remaining: u64,
}

/// Why a launch does not happen. Each maps to one of the error strings the reducers
/// already return, so the wording stays where the player-facing text lives.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum LaunchRefusal {
    /// A payload of zero.
    Empty,
    /// More than the source holds.
    NotEnough,
    /// The target galaxy's border destroys everything at any payload.
    Unreachable,
    /// Under the smallest payload that lands one unit. Carries that floor for the message.
    BelowFloor(u32),
}

/// Every arithmetic decision a launch makes, with no `ReducerContext` and no table.
///
/// The launch write paths differ only in I/O once this is factored out, which is what lets
/// them share one implementation instead of four.
///
/// **Check order is load-bearing** and pinned by tests: empty, then short, then
/// unreachable, then under the floor. It says "you do not have that many" before "the
/// border would eat it", which is the more actionable of the two.
///
/// The floor is checked against the REQUESTED payload and the trim happens afterwards.
/// The opposite order gives the same answer, because a request at or above the floor
/// always trims to something at or above the floor, and that is pinned as its own test.
pub(crate) fn plan_launch(
    kind: LaunchKind,
    available: u64,
    requested: u64,
    near_friendly_sun: bool,
    conversion_level: u32,
    loss_pct: u32,
) -> Result<LaunchPlan, LaunchRefusal> {
    if requested < 1 {
        return Err(LaunchRefusal::Empty);
    }
    if requested > available {
        return Err(LaunchRefusal::NotEnough);
    }
    let cost = unit_cost(kind, near_friendly_sun, conversion_level);
    let floor = payload_floor(kind, near_friendly_sun, conversion_level, loss_pct)
        .ok_or(LaunchRefusal::Unreachable)?;
    if requested < u64::from(floor) {
        return Err(LaunchRefusal::BelowFloor(floor));
    }
    // At or above the floor, so something converts; `unwrap_or` is the same defensive
    // fallback the write paths already carry rather than a real branch.
    let payload = loss_free_payload(requested, cost, loss_pct).unwrap_or(requested);
    let launched = apply_cross_galaxy_loss(payload, loss_pct) / u64::from(cost.max(1));
    if launched < 1 {
        return Err(LaunchRefusal::BelowFloor(floor));
    }
    Ok(LaunchPlan {
        payload,
        // What flies is the payload the border left, in SOURCE units; the arrival divides
        // it. Keeping the swarm in source units is what lets one column carry both tiers.
        launched: apply_cross_galaxy_loss(payload, loss_pct),
        remaining: available - payload,
    })
}
