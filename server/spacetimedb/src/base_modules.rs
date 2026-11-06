//! Base modules: what a base has built, and every rule that follows from it.
//!
//! A base has one slot per level and four lines (energy, radius, launch, defence). Each line
//! is a short ladder of steps; a step replaces the one before it and keeps everything it
//! did, and nothing can ever be removed or downgraded. The whole fit is stored in one
//! `Base.modules` column as four 2-bit step indices, 0 meaning nothing built on that line.
//!
//! Bases raised before modules existed read `LEGACY_MODULES` (the column's default) and
//! keep the old per-level rules until their owner builds a first module, which switches
//! them to an empty fit. `BaseFit::Legacy` is that state.
//!
//! Everything here is pure: no `ReducerContext`, no tables. Mirrored client-side in
//! client/src/baseModules.ts and pinned by shared/fixtures/base-modules.json.

use crate::balance;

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
            (BaseLine::Launch, _) => "warpGate",
            (BaseLine::Defence, 1) => "bastion",
            (BaseLine::Defence, _) => "citadel",
        }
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

/// The fit after building the next step of `line` on a base of `level`.
///
/// From `Legacy` it starts from an empty fit: the first build switches a legacy base to
/// the module rules with every slot free. Refuses a line that is already complete, and a
/// step whose ADDITIONAL slots do not fit in the free ones (Refinery to Generator is one
/// more slot, not two).
pub(crate) fn next_step(fit: BaseFit, line: BaseLine, level: u32) -> Result<Fit, String> {
    let current = match fit {
        BaseFit::Legacy => Fit::default(),
        BaseFit::Built(f) => f,
    };
    let step = current.step(line);
    if step >= line.steps() {
        return Err("That line is already complete".to_string());
    }
    let next = current.with_step(line, step + 1);
    let needed = slots_used(next);
    let have = base_slots(level);
    if needed > have {
        return Err(format!(
            "Needs {} more slot(s). Upgrade the base first",
            needed - have,
        ));
    }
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

/// Whether the base is a Warp Gate (the launch line's last step).
pub(crate) fn fit_is_warp_gate(fit: BaseFit) -> bool {
    fit.step(BaseLine::Launch) >= 2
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

/// What survives a jump through a Warp Gate: WARP_GATE_LOSS_PCT is lost first, then the
/// border toll `toll_pct` from the source gate's galaxy into the exit gate's is taken from
/// what is left, as at any crossing. A toll of 100 lets nothing through.
pub(crate) fn after_jump(count: u64, toll_pct: u32) -> u64 {
    let kept = 100 - u64::from(balance::WARP_GATE_LOSS_PCT.min(100));
    crate::apply_cross_galaxy_loss((u128::from(count) * u128::from(kept) / 100) as u64, toll_pct)
}

/// The smallest count that leaves at least `needed` after a jump at `toll_pct`. `None` when
/// nothing survives the jump at any count.
pub(crate) fn before_jump(needed: u64, toll_pct: u32) -> Option<u64> {
    let kept = 100 - u64::from(balance::WARP_GATE_LOSS_PCT.min(100));
    if kept == 0 || toll_pct >= 100 {
        return None;
    }
    let survive = u128::from(kept) * u128::from(100 - toll_pct);
    let after = |c: u64| after_jump(c, toll_pct);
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
