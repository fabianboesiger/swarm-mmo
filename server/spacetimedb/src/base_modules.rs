//! Base modules: what a base has built, and every rule that follows from it.
//!
//! A base has one slot per level and four lines (energy, radius, launch, defence). Each line
//! is a ladder of three steps; a step replaces the one before it and keeps everything it
//! did, and nothing can ever be removed or downgraded. The whole fit is stored in one
//! `Base.modules` column as four 2-bit step indices, 0 meaning nothing built on that line.
//!
//! A step is built, and works, only while its owner holds the tech that opens it
//! (`BaseLine::gate_techs`): the fit a base RUNS on is the built one capped at the owner's
//! open steps (`BaseFit::effective`). A neutral base runs on nothing.
//!
//! Field effects (Habitat, Siphon, ...) are built onto a base as well, one bit each in
//! `Base.extra_modules`, and act on bodies and swarms inside the base's radius; the pure
//! half of that (who is affected, how overlapping bases stack) lives here too.
//!
//! Bases raised before modules existed read `LEGACY_MODULES` (the column's default) and
//! keep the old per-level rules until their owner builds a first module, which switches
//! them to an empty fit. `BaseFit::Legacy` is that state.
//!
//! Everything here is pure: no `ReducerContext`, no tables. Mirrored client-side in
//! client/src/baseModules.ts and pinned by shared/fixtures/base-modules.json.

use crate::balance;
use spacetimedb::Identity;

/// The `Base.modules` value of a base raised before modules: it keeps the old per-level
/// energy and radius. Unreachable by building, since a built fit only ever sets the low 8
/// bits, so a row reads this only if it never left the legacy rules.
pub(crate) const LEGACY_MODULES: u16 = 0xFFFF;

/// The four module lines, in their wire order (the `line` argument of `build_base_module`).
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum BaseLine {
    Energy = 0,
    Radius = 1,
    Launch = 2,
    Defence = 3,
}

impl BaseLine {
    pub(crate) const ALL: [BaseLine; 4] =
        [BaseLine::Energy, BaseLine::Radius, BaseLine::Launch, BaseLine::Defence];

    pub(crate) fn from_u8(line: u8) -> Option<BaseLine> {
        BaseLine::ALL.get(line as usize).copied()
    }

    /// Total slots each step of this line occupies, indexed by step - 1.
    pub(crate) fn step_slots(self) -> &'static [u32] {
        match self {
            BaseLine::Energy => &balance::ENERGY_STEP_SLOTS,
            BaseLine::Radius => &balance::RADIUS_STEP_SLOTS,
            BaseLine::Launch => &balance::LAUNCH_STEP_SLOTS,
            BaseLine::Defence => &balance::DEFENCE_STEP_SLOTS,
        }
    }

    /// How many steps the line has. A step index ranges over `0..=steps()`.
    pub(crate) fn steps(self) -> u8 {
        self.step_slots().len() as u8
    }

    /// The wire / fixture / i18n name of the line.
    pub(crate) fn name(self) -> &'static str {
        match self {
            BaseLine::Energy => "energy",
            BaseLine::Radius => "radius",
            BaseLine::Launch => "launch",
            BaseLine::Defence => "defence",
        }
    }

    /// The id of a step, as the client names it (and its log key, `log.built.<id>`).
    /// `step` is 1-based.
    pub(crate) fn step_id(self, step: u8) -> &'static str {
        match (self, step) {
            (BaseLine::Energy, 1) => "refinery",
            (BaseLine::Energy, 2) => "generator",
            (BaseLine::Energy, _) => "reactor",
            (BaseLine::Radius, 1) => "beacon",
            (BaseLine::Radius, 2) => "array",
            (BaseLine::Radius, _) => "projector",
            (BaseLine::Launch, 1) => "shipyard",
            (BaseLine::Launch, 2) => "warpGate",
            (BaseLine::Launch, _) => "anchor",
            (BaseLine::Defence, 1) => "bastion",
            (BaseLine::Defence, 2) => "citadel",
            (BaseLine::Defence, _) => "fortress",
        }
    }

    /// The techs whose levels open steps 1, 2 and 3 of this line, each at
    /// `step_need_level` of that step.
    pub(crate) fn gate_techs(self) -> [u8; 3] {
        match self {
            BaseLine::Energy => [crate::TECH_CONVERSION, crate::TECH_TERRAFORMING, crate::TECH_REFINING],
            BaseLine::Radius => [crate::TECH_ASSAULT, crate::TECH_SALVAGE, crate::TECH_BOMBARD],
            BaseLine::Launch => [crate::TECH_VELOCITY, crate::TECH_NAVIGATION, crate::TECH_EXPRESS],
            BaseLine::Defence => [crate::TECH_DEFENSE, crate::TECH_TOUGHNESS, crate::TECH_RAMPARTS],
        }
    }
}

/// Level the gate tech of 1-based `step` must reach for that step to be open:
/// TECH_NEED_LEVELS[step - 1] (10, 20, 30).
pub(crate) fn step_need_level(step: u8) -> u32 {
    assert!((1..=3).contains(&step), "line step {step} out of range");
    balance::TECH_NEED_LEVELS[step as usize - 1]
}

/// How many steps of `line` are open for a player whose level of tech `t` is `level_of(t)`.
/// Steps open in order: step 2 needs step 1's gate as well as its own.
pub(crate) fn open_step(line: BaseLine, level_of: &impl Fn(u8) -> u32) -> u8 {
    let mut open = 0;
    for (i, &tech) in line.gate_techs().iter().enumerate() {
        let step = i as u8 + 1;
        if level_of(tech) < step_need_level(step) {
            break;
        }
        open = step;
    }
    open
}

/// Every line's open step for one player, as a `Fit` (the most that player's bases run on).
pub(crate) fn open_fit(level_of: impl Fn(u8) -> u32) -> Fit {
    Fit {
        energy: open_step(BaseLine::Energy, &level_of),
        radius: open_step(BaseLine::Radius, &level_of),
        launch: open_step(BaseLine::Launch, &level_of),
        defence: open_step(BaseLine::Defence, &level_of),
    }
}

/// The step built on each line, 0 for nothing. Every field is at most its line's `steps()`.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Default)]
pub(crate) struct Fit {
    pub energy: u8,
    pub radius: u8,
    pub launch: u8,
    pub defence: u8,
}

impl Fit {
    pub(crate) fn step(self, line: BaseLine) -> u8 {
        match line {
            BaseLine::Energy => self.energy,
            BaseLine::Radius => self.radius,
            BaseLine::Launch => self.launch,
            BaseLine::Defence => self.defence,
        }
    }

    pub(crate) fn with_step(self, line: BaseLine, step: u8) -> Fit {
        assert!(step <= line.steps(), "step {step} past the end of the {} line", line.name());
        match line {
            BaseLine::Energy => Fit { energy: step, ..self },
            BaseLine::Radius => Fit { radius: step, ..self },
            BaseLine::Launch => Fit { launch: step, ..self },
            BaseLine::Defence => Fit { defence: step, ..self },
        }
    }

    /// This fit with every line capped at `open`'s step: what a base built like this runs on
    /// for an owner whose open steps are `open`.
    pub(crate) fn capped(self, open: Fit) -> Fit {
        Fit {
            energy: self.energy.min(open.energy),
            radius: self.radius.min(open.radius),
            launch: self.launch.min(open.launch),
            defence: self.defence.min(open.defence),
        }
    }

    /// Every line at its last step: nothing capped.
    #[cfg(test)]
    pub(crate) fn full() -> Fit {
        Fit {
            energy: BaseLine::Energy.steps(),
            radius: BaseLine::Radius.steps(),
            launch: BaseLine::Launch.steps(),
            defence: BaseLine::Defence.steps(),
        }
    }

    /// The packed column value: two bits per line, energy lowest.
    pub(crate) fn pack(self) -> u16 {
        let v = u16::from(self.energy)
            | u16::from(self.radius) << 2
            | u16::from(self.launch) << 4
            | u16::from(self.defence) << 6;
        debug_assert_ne!(v, LEGACY_MODULES);
        v
    }
}

/// What a base runs on.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum BaseFit {
    /// Raised before modules, still on the per-level rules.
    Legacy,
    Built(Fit),
}

impl BaseFit {
    /// Decode a `Base.modules` column. A step index past its line's end cannot be written
    /// by `next_step`; one read anyway is clamped to the line's last step rather than
    /// trusted, so a corrupt row is a smaller base and never an index out of bounds.
    pub(crate) fn from_modules(modules: u16) -> BaseFit {
        if modules == LEGACY_MODULES {
            return BaseFit::Legacy;
        }
        let field = |shift: u16, line: BaseLine| (((modules >> shift) & 0b11) as u8).min(line.steps());
        BaseFit::Built(Fit {
            energy: field(0, BaseLine::Energy),
            radius: field(2, BaseLine::Radius),
            launch: field(4, BaseLine::Launch),
            defence: field(6, BaseLine::Defence),
        })
    }

    /// The step built on `line`, 0 for a legacy base, which has built nothing.
    pub(crate) fn step(self, line: BaseLine) -> u8 {
        match self {
            BaseFit::Legacy => 0,
            BaseFit::Built(fit) => fit.step(line),
        }
    }

    /// What a base built like this actually runs on: every line capped at its owner's open
    /// step, `open` (`None` for a neutral base, which runs on nothing). Built steps above the
    /// cap stay built and come back when the owner reopens them. A legacy base keeps its
    /// legacy rules, which no tech gates.
    pub(crate) fn effective(self, open: Option<Fit>) -> BaseFit {
        match self {
            BaseFit::Legacy => BaseFit::Legacy,
            BaseFit::Built(fit) => BaseFit::Built(open.map_or(Fit::default(), |o| fit.capped(o))),
        }
    }
}

/// Slots a base of `level` has: one per level.
pub(crate) fn base_slots(level: u32) -> u32 {
    level
}

/// Slots a line occupies at `step`: the step's total, not a sum of the steps below it.
pub(crate) fn line_slots(line: BaseLine, step: u8) -> u32 {
    if step == 0 { 0 } else { line.step_slots()[step as usize - 1] }
}

/// Slots in use: each line's current step, summed.
pub(crate) fn slots_used(fit: Fit) -> u32 {
    BaseLine::ALL.iter().map(|&l| line_slots(l, fit.step(l))).sum()
}

/// Slots in use on a base: its line steps plus its field effects.
pub(crate) fn total_slots_used(fit: Fit, extra: u16) -> u32 {
    slots_used(fit) + field_effect_slots(extra)
}

fn slot_check(needed: u32, level: u32) -> Result<(), String> {
    let have = base_slots(level);
    if needed > have {
        return Err(format!(
            "Needs {} more slot(s). Upgrade the base first",
            needed - have,
        ));
    }
    Ok(())
}

/// The fit after building the next step of `line` on a base of `level` carrying the field
/// effects `extra`, for an owner whose open steps are `open`.
///
/// From `Legacy` it starts from an empty fit: the first build switches a legacy base to
/// the module rules with every slot free. Refuses a line that is already complete, a step
/// the owner has not opened, and a step whose ADDITIONAL slots do not fit in the free ones
/// (Refinery to Generator is one more slot, not two).
pub(crate) fn next_step(fit: BaseFit, extra: u16, line: BaseLine, level: u32, open: Fit) -> Result<Fit, String> {
    let current = match fit {
        BaseFit::Legacy => Fit::default(),
        BaseFit::Built(f) => f,
    };
    let step = current.step(line);
    if step >= line.steps() {
        return Err("That line is already complete".to_string());
    }
    let want = step + 1;
    if want > open.step(line) {
        let tech = line.gate_techs()[want as usize - 1];
        return Err(format!("Needs {} level {}", crate::tech_name(tech), step_need_level(want)));
    }
    let next = current.with_step(line, want);
    slot_check(total_slots_used(next, extra), level)?;
    Ok(next)
}

/// Energy a supplied base pays per upkeep tick under `fit`. A legacy base keeps the old
/// per-level curve (`legacy`, passed in so this module stays free of it).
pub(crate) fn fit_energy_per_tick(fit: BaseFit, legacy: u64) -> u64 {
    match fit {
        BaseFit::Legacy => legacy,
        BaseFit::Built(f) if f.energy == 0 => 0,
        BaseFit::Built(f) => u64::from(balance::ENERGY_STEP_PER_MIN[f.energy as usize - 1]),
    }
}

/// Tech-gate radius under `fit`. 0 means it projects nothing. A legacy base keeps its
/// level as its radius (`legacy`).
pub(crate) fn fit_radius(fit: BaseFit, legacy: i32) -> i32 {
    match fit {
        BaseFit::Legacy => legacy,
        BaseFit::Built(f) if f.radius == 0 => 0,
        BaseFit::Built(f) => balance::RADIUS_STEP_RADIUS[f.radius as usize - 1] as i32,
    }
}

/// Percent the garrison counts for against an attacker. 100 with nothing on the line.
pub(crate) fn fit_defence_pct(fit: BaseFit) -> u32 {
    match fit.step(BaseLine::Defence) {
        0 => 100,
        s => balance::DEFENCE_STEP_PCT[s as usize - 1],
    }
}

/// Whether the base can launch at suns and black holes (Shipyard or better).
pub(crate) fn fit_has_shipyard(fit: BaseFit) -> bool {
    fit.step(BaseLine::Launch) >= 1
}

/// Whether the base is a Warp Gate (the launch line's second step, or the Anchor above it).
pub(crate) fn fit_is_warp_gate(fit: BaseFit) -> bool {
    fit.step(BaseLine::Launch) >= 2
}

/// Percent a jump EXITING at a gate of this fit loses: ANCHOR_JUMP_LOSS_PCT at an Anchor
/// (the launch line's third step), WARP_GATE_LOSS_PCT otherwise.
pub(crate) fn jump_loss_pct(exit: BaseFit) -> u32 {
    if exit.step(BaseLine::Launch) >= 3 {
        balance::ANCHOR_JUMP_LOSS_PCT
    } else {
        balance::WARP_GATE_LOSS_PCT
    }
}

/// The largest radius any built fit can reach.
pub(crate) const fn max_module_radius() -> i32 {
    let r = &balance::RADIUS_STEP_RADIUS;
    let mut i = 0;
    let mut max = 0;
    while i < r.len() {
        if r[i] as i32 > max {
            max = r[i] as i32;
        }
        i += 1;
    }
    max
}

/// What survives a jump through a Warp Gate: `loss_pct` (`jump_loss_pct` of the exit gate)
/// is lost first, then the border toll `toll_pct` from the source gate's galaxy into the exit
/// gate's is taken from what is left, as at any crossing. A toll of 100 lets nothing through.
pub(crate) fn after_jump(count: u64, toll_pct: u32, loss_pct: u32) -> u64 {
    let kept = 100 - u64::from(loss_pct.min(100));
    crate::apply_cross_galaxy_loss((u128::from(count) * u128::from(kept) / 100) as u64, toll_pct)
}

/// The smallest count that leaves at least `needed` after a jump at `toll_pct` losing
/// `loss_pct`. `None` when nothing survives the jump at any count.
pub(crate) fn before_jump(needed: u64, toll_pct: u32, loss_pct: u32) -> Option<u64> {
    let kept = 100 - u64::from(loss_pct.min(100));
    if kept == 0 || toll_pct >= 100 {
        return None;
    }
    let survive = u128::from(kept) * u128::from(100 - toll_pct);
    let after = |c: u64| after_jump(c, toll_pct, loss_pct);
    let mut count = (u128::from(needed) * 10_000).div_ceil(survive).min(u128::from(u64::MAX)) as u64;
    while count > 0 && after(count - 1) >= needed {
        count -= 1;
    }
    while after(count) < needed {
        count += 1;
    }
    Some(count)
}

/// The facts about one gate that `jump_check` reads, so it needs no table.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) struct GateFacts {
    pub base_id: u64,
    /// The base's owner is the sender.
    pub owned_by_sender: bool,
    /// The base's owner is in the sender's clan (and not the sender).
    pub allied: bool,
    pub supplied: bool,
    pub fit: BaseFit,
}

/// Whether a jump from `source` through `via` is allowed: the source is the sender's own,
/// supplied Warp Gate, and `via` is a different supplied Warp Gate owned by the sender or a
/// clan ally.
pub(crate) fn jump_check(source: GateFacts, via: GateFacts) -> Result<(), String> {
    if !source.owned_by_sender {
        return Err("You don't own the source gate".to_string());
    }
    if !fit_is_warp_gate(source.fit) {
        return Err("The source base has no Warp Gate".to_string());
    }
    if !source.supplied {
        return Err("Supply the base first".to_string());
    }
    if via.base_id == source.base_id {
        return Err("Pick a different gate to jump through".to_string());
    }
    if !fit_is_warp_gate(via.fit) {
        return Err("That base has no Warp Gate".to_string());
    }
    if !(via.owned_by_sender || via.allied) {
        return Err("That gate belongs to neither you nor an ally".to_string());
    }
    if !via.supplied {
        return Err("That gate is not supplied".to_string());
    }
    Ok(())
}

// ─── Field effects ─────────────────────────────────────────────────────────────

/// The eight field effects, in tech-id order (`TECH_HABITAT` + discriminant). Each is one
/// bit of `Base.extra_modules`, bit = discriminant.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum FieldEffect {
    Habitat = 0,
    Siphon = 1,
    Staging = 2,
    Breach = 3,
    Bunker = 4,
    Shield = 5,
    Accelerator = 6,
    Interdictor = 7,
}

/// The bits of `Base.extra_modules` a field effect can occupy.
#[cfg(test)]
pub(crate) const FIELD_EFFECT_MASK: u16 = 0xFF;

impl FieldEffect {
    pub(crate) const ALL: [FieldEffect; 8] = [
        FieldEffect::Habitat,
        FieldEffect::Siphon,
        FieldEffect::Staging,
        FieldEffect::Breach,
        FieldEffect::Bunker,
        FieldEffect::Shield,
        FieldEffect::Accelerator,
        FieldEffect::Interdictor,
    ];

    /// The field effect a tech id names, `None` for any other tech.
    pub(crate) fn from_tech(tech: u8) -> Option<FieldEffect> {
        tech.checked_sub(crate::TECH_HABITAT)
            .and_then(|i| FieldEffect::ALL.get(i as usize).copied())
    }

    /// The tech id (`PlayerUpgrade.upgrade_type`) whose level sets this effect's strength.
    pub(crate) fn tech(self) -> u8 {
        crate::TECH_HABITAT + self as u8
    }

    /// Its bit in `Base.extra_modules`.
    pub(crate) fn bit(self) -> u16 {
        1 << (self as u16)
    }

    /// A hinderer weakens the base owner's enemies; a helper strengthens the owner.
    pub(crate) fn is_hinderer(self) -> bool {
        matches!(
            self,
            FieldEffect::Siphon | FieldEffect::Breach | FieldEffect::Shield | FieldEffect::Interdictor
        )
    }

    /// Slots it occupies on a base: FIELD_EFFECT_SLOTS[0] for a helper, [1] for a hinderer.
    pub(crate) fn slots(self) -> u32 {
        balance::FIELD_EFFECT_SLOTS[usize::from(self.is_hinderer())]
    }

    /// The wire / i18n id, as in `log.built.<id>`.
    pub(crate) fn id(self) -> &'static str {
        match self {
            FieldEffect::Habitat => "habitat",
            FieldEffect::Siphon => "siphon",
            FieldEffect::Staging => "staging",
            FieldEffect::Breach => "breach",
            FieldEffect::Bunker => "bunker",
            FieldEffect::Shield => "shield",
            FieldEffect::Accelerator => "accelerator",
            FieldEffect::Interdictor => "interdictor",
        }
    }
}

/// Whether `extra` (a `Base.extra_modules` value) carries `fx`.
pub(crate) fn has_field_effect(extra: u16, fx: FieldEffect) -> bool {
    extra & fx.bit() != 0
}

/// Slots the field effects in `extra` occupy. Bits outside `FIELD_EFFECT_MASK` name no
/// effect and occupy nothing.
pub(crate) fn field_effect_slots(extra: u16) -> u32 {
    FieldEffect::ALL.iter().filter(|&&fx| has_field_effect(extra, fx)).map(|fx| fx.slots()).sum()
}

/// The `(modules fit, extra_modules)` after building `fx` on a base of `level`, built as
/// `fit` with `extra`, for an owner holding `owner_level` of `fx` and whose open steps are
/// `open`.
///
/// Needs level 1 of the effect, a radius step the owner has open (an effect with no radius
/// acts nowhere), and the effect's slots free. Permanent, like a line step. A legacy base
/// has no radius step, so it can never take one; the returned fit is only ever the base's own.
pub(crate) fn add_field_effect(
    fit: BaseFit,
    extra: u16,
    fx: FieldEffect,
    level: u32,
    owner_level: u32,
    open: Fit,
) -> Result<(Fit, u16), String> {
    let current = match fit {
        BaseFit::Legacy => Fit::default(),
        BaseFit::Built(f) => f,
    };
    if has_field_effect(extra, fx) {
        return Err("Already built on this base".to_string());
    }
    if owner_level == 0 {
        return Err(format!("Needs {} level 1", crate::tech_name(fx.tech())));
    }
    if current.capped(open).radius == 0 {
        return Err("Needs a radius module first".to_string());
    }
    let next_extra = extra | fx.bit();
    slot_check(total_slots_used(current, next_extra), level)?;
    Ok((current, next_extra))
}

/// One base's bonus from a field effect at the owner's `level`: FIELD_EFFECT_PER_LEVEL per
/// level, clamped at MAX_UPGRADE_LEVEL. A helper multiplies by `1 + bonus`, a hinderer
/// divides by it.
pub(crate) fn field_bonus(level: u32) -> f64 {
    balance::FIELD_EFFECT_PER_LEVEL * level.min(balance::MAX_UPGRADE_LEVEL) as f64
}

/// Several overlapping bases' bonuses of one kind, stacked: sorted largest first, the i-th
/// counts FIELD_EFFECT_STACK_DECAY^i, and the total is `1 +` their sum. An empty list is 1.
/// Helpers multiply by the total, hinderers divide by it, so equal stacks cancel exactly.
pub(crate) fn stack_field_bonuses(mut bonuses: Vec<f64>) -> f64 {
    bonuses.sort_by(|a, b| b.total_cmp(a));
    let mut weight = 1.0;
    let mut total = 1.0;
    for b in bonuses {
        total += b * weight;
        weight *= balance::FIELD_EFFECT_STACK_DECAY;
    }
    total
}

/// Whether a base of `base_owner` carrying `fx` acts on `subject`'s body or swarm.
///
/// A helper acts on the owner's own only. A hinderer acts on anyone neither the owner nor
/// allied with them (`allied(a, b)`), and never on a neutral body (`subject` `None`).
/// Breach additionally needs the attack it weakens a garrison against (`actor`) to come
/// from the owner or an ally.
pub(crate) fn field_effect_applies(
    fx: FieldEffect,
    base_owner: Identity,
    subject: Option<Identity>,
    actor: Option<Identity>,
    allied: impl Fn(Identity, Identity) -> bool,
) -> bool {
    let Some(subject) = subject else { return false };
    if !fx.is_hinderer() {
        return subject == base_owner;
    }
    if subject == base_owner || allied(subject, base_owner) {
        return false;
    }
    if fx == FieldEffect::Breach {
        return actor.is_some_and(|a| a == base_owner || allied(a, base_owner));
    }
    true
}

/// A quantity's field multiplier from the helper and hinderer totals acting on it
/// (`stack_field_bonuses` of each): helpers multiply, hinderers divide. Goes into the
/// combined tech cap together with the tech multiplier.
pub(crate) fn field_mult(helper_total: f64, hinderer_total: f64) -> f64 {
    helper_total / hinderer_total
}
