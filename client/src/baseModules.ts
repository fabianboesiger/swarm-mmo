// Base modules: what a base has built, and every rule that follows from it.
//
// Hand-written mirror of server/spacetimedb/src/base_modules.rs (and of `base_energy_for`,
// `base_reach`, `base_projection`, `base_effective_fit` in lib.rs), pinned by
// shared/fixtures/base-modules.json in baseModules.parity.test.ts.
//
// A base has one slot per level and four lines. Each line is a ladder of three steps; a step
// replaces the one before it and keeps everything it did, and nothing can be removed. The
// fit is one `Base.modules` column holding four 2-bit step indices (0 = nothing built).
// `LEGACY_MODULES` marks a base raised before modules, which keeps the per-level rules until
// its owner's first build.
//
// A step is built, and works, only while its owner holds the tech that opens it: the fit a
// base RUNS on is the built one capped at the owner's open steps (`effectiveModules`). A
// neutral base runs on nothing. Field effects are one bit each in `Base.extra_modules`.
import {
  ANCHOR_JUMP_LOSS_PCT,
  DEFENCE_STEP_PCT,
  DEFENCE_STEP_SLOTS,
  ENERGY_STEP_PER_MIN,
  ENERGY_STEP_SLOTS,
  FIELD_EFFECT_PER_LEVEL,
  FIELD_EFFECT_STACK_DECAY,
  LAUNCH_STEP_SLOTS,
  MAX_UPGRADE_LEVEL,
  RADIUS_STEP_RADIUS,
  RADIUS_STEP_SLOTS,
  WARP_GATE_LOSS_PCT,
} from "./balance.generated";
import { baseEnergyPerTick, baseRadius } from "./constants";
import { applyCrossGalaxyLoss } from "./gameLogic";
import { superprobesOf } from "./units";
import {
  FIELD_EFFECTS,
  fieldEffectBit,
  fieldEffectSlotCost,
  fieldEffectTech,
  isHinderer,
  lineGateTechs,
  stepNeedLevel,
  type FieldEffect,
} from "./techTree";
import type { Key } from "./i18n/types";

export const LEGACY_MODULES = 0xffff;

/** The four lines, in wire order: index = the `line` argument of `buildBaseModule`. */
export const BASE_LINES = ["energy", "radius", "launch", "defence"] as const;
export type BaseLine = (typeof BASE_LINES)[number];

/** Step ids per line, in order. Used for i18n keys (`module.<id>`, `log.built.<id>`). */
export const LINE_STEPS: Record<BaseLine, readonly string[]> = {
  energy: ["refinery", "generator", "reactor"],
  radius: ["beacon", "array", "projector"],
  launch: ["shipyard", "warpGate", "anchor"],
  defence: ["bastion", "citadel", "fortress"],
};

const STEP_SLOTS: Record<BaseLine, readonly number[]> = {
  energy: ENERGY_STEP_SLOTS,
  radius: RADIUS_STEP_SLOTS,
  launch: LAUNCH_STEP_SLOTS,
  defence: DEFENCE_STEP_SLOTS,
};

export type Fit = Record<BaseLine, number>;

export function lineIndex(line: BaseLine): number {
  return BASE_LINES.indexOf(line);
}

export function lineSteps(line: BaseLine): number {
  return STEP_SLOTS[line].length;
}

/** Decode a `modules` column: `null` for a legacy base. Out-of-range steps clamp. */
export function decodeFit(modules: number): Fit | null {
  if (modules === LEGACY_MODULES) return null;
  const field = (i: number, line: BaseLine) => Math.min((modules >> (2 * i)) & 0b11, lineSteps(line));
  return {
    energy: field(0, "energy"),
    radius: field(1, "radius"),
    launch: field(2, "launch"),
    defence: field(3, "defence"),
  };
}

export function packFit(fit: Fit): number {
  return fit.energy | (fit.radius << 2) | (fit.launch << 4) | (fit.defence << 6);
}

export const EMPTY_FIT: Fit = { energy: 0, radius: 0, launch: 0, defence: 0 };

/** Every line at its last step: nothing capped. */
export const FULL_FIT: Fit = {
  energy: lineSteps("energy"),
  radius: lineSteps("radius"),
  launch: lineSteps("launch"),
  defence: lineSteps("defence"),
};

/** The step built on `line`, 0 for a legacy base. */
export function stepOf(modules: number, line: BaseLine): number {
  return decodeFit(modules)?.[line] ?? 0;
}

// ─── Tech gates ────────────────────────────────────────────────────────────────

/** How many steps of `line` are open for a player whose level of tech `t` is `levelOf(t)`.
 *  Steps open in order: step 2 needs step 1's gate as well as its own. Mirror of
 *  `open_step`. */
export function openStep(line: BaseLine, levelOf: (type: number) => number): number {
  let open = 0;
  const gates = lineGateTechs(line);
  for (let i = 0; i < gates.length; i++) {
    const step = i + 1;
    if (levelOf(gates[i]) < stepNeedLevel(step)) break;
    open = step;
  }
  return open;
}

/** Every line's open step for one player: the most that player's bases run on. Mirror of
 *  `open_fit`. */
export function openFit(levelOf: (type: number) => number): Fit {
  return {
    energy: openStep("energy", levelOf),
    radius: openStep("radius", levelOf),
    launch: openStep("launch", levelOf),
    defence: openStep("defence", levelOf),
  };
}

/** `fit` with every line capped at `open`'s step. Mirror of `Fit::capped`. */
export function cappedFit(fit: Fit, open: Fit): Fit {
  return {
    energy: Math.min(fit.energy, open.energy),
    radius: Math.min(fit.radius, open.radius),
    launch: Math.min(fit.launch, open.launch),
    defence: Math.min(fit.defence, open.defence),
  };
}

/**
 * The `modules` value a base built as `modules` actually RUNS on, for an owner whose open
 * steps are `open` (`null` for a neutral base, which runs on nothing). Built steps above the
 * cap stay built and come back when the owner reopens them. A legacy base keeps its legacy
 * rules, which no tech gates. Mirror of `BaseFit::effective`.
 *
 * Every helper below that reads a step's EFFECT (`baseEnergyFor`, `baseReach`,
 * `baseDefencePct`, `hasShipyard`, `isWarpGate`, `jumpLossPct`) takes a `modules` value;
 * pass this one wherever the effect is what matters, and the stored column wherever what is
 * BUILT is (slots, the next step).
 */
export function effectiveModules(modules: number, open: Fit | null): number {
  const fit = decodeFit(modules);
  if (fit === null) return LEGACY_MODULES;
  return packFit(open === null ? EMPTY_FIT : cappedFit(fit, open));
}

// ─── Slots ─────────────────────────────────────────────────────────────────────

/** Slots a base of `level` has. */
export function baseSlots(level: number): number {
  return level;
}

/** Slots a line occupies at `step`: the step's total. */
export function lineSlots(line: BaseLine, step: number): number {
  return step === 0 ? 0 : STEP_SLOTS[line][step - 1];
}

export function slotsUsed(fit: Fit): number {
  return BASE_LINES.reduce((sum, l) => sum + lineSlots(l, fit[l]), 0);
}

/** Whether `extra` (a `Base.extra_modules` value) carries `fx`. */
export function hasFieldEffect(extra: number, fx: FieldEffect): boolean {
  return (extra & fieldEffectBit(fx)) !== 0;
}

/** The field effects `extra` carries, in tech-id order. */
export function fieldEffectsOf(extra: number): FieldEffect[] {
  return FIELD_EFFECTS.filter((fx) => hasFieldEffect(extra, fx));
}

/** Slots the field effects in `extra` occupy. Mirror of `field_effect_slots`. */
export function fieldEffectSlots(extra: number): number {
  return fieldEffectsOf(extra).reduce((sum, fx) => sum + fieldEffectSlotCost(fx), 0);
}

/** Slots in use on a base: its line steps plus its field effects. Mirror of
 *  `total_slots_used`. */
export function totalSlotsUsed(fit: Fit, extra: number): number {
  return slotsUsed(fit) + fieldEffectSlots(extra);
}

/** Why a build is refused. `gate`: the owner has not opened the step (`tech` must reach
 *  `level`). `slots`: the base needs `missing` more slots. */
export type BuildRefusal =
  | { reason: "complete" }
  | { reason: "gate"; tech: number; level: number }
  | { reason: "slots"; missing: number };

export type NextStep = { ok: true; fit: Fit; modules: number } | ({ ok: false } & BuildRefusal);

function slotCheck(needed: number, level: number): { ok: false; reason: "slots"; missing: number } | null {
  const have = baseSlots(level);
  return needed > have ? { ok: false, reason: "slots", missing: needed - have } : null;
}

/**
 * Mirror of `next_step`: the fit after building the next step of `line` on a base of `level`
 * built as `modules` and carrying the field effects `extra`, for an owner whose open steps
 * are `open`. Refuses a complete line, a step the owner has not opened, and a step whose
 * additional slots do not fit.
 */
export function nextStep(modules: number, extra: number, line: BaseLine, level: number, open: Fit): NextStep {
  const current = decodeFit(modules) ?? EMPTY_FIT;
  const step = current[line];
  if (step >= lineSteps(line)) return { ok: false, reason: "complete" };
  const want = step + 1;
  if (want > open[line]) {
    return { ok: false, reason: "gate", tech: lineGateTechs(line)[want - 1], level: stepNeedLevel(want) };
  }
  const fit = { ...current, [line]: want };
  return slotCheck(totalSlotsUsed(fit, extra), level) ?? { ok: true, fit, modules: packFit(fit) };
}

export type AddFieldEffect =
  | { ok: true; extra: number }
  | { ok: false; reason: "built" }
  | { ok: false; reason: "level"; tech: number }
  | { ok: false; reason: "radius" }
  | { ok: false; reason: "slots"; missing: number };

/**
 * Mirror of `add_field_effect`: the `extra_modules` after building `fx` on a base of `level`
 * built as `modules` with `extra`, for an owner holding `ownerLevel` of `fx` and whose open
 * steps are `open`. Needs level 1 of the effect, a radius step the owner has open, and the
 * effect's slots free. A legacy base has no radius step, so it can never take one.
 */
export function addFieldEffect(
  modules: number,
  extra: number,
  fx: FieldEffect,
  level: number,
  ownerLevel: number,
  open: Fit,
): AddFieldEffect {
  const current = decodeFit(modules) ?? EMPTY_FIT;
  if (hasFieldEffect(extra, fx)) return { ok: false, reason: "built" };
  if (ownerLevel === 0) return { ok: false, reason: "level", tech: fieldEffectTech(fx) };
  if (cappedFit(current, open).radius === 0) return { ok: false, reason: "radius" };
  const next = extra | fieldEffectBit(fx);
  return slotCheck(totalSlotsUsed(current, next), level) ?? { ok: true, extra: next };
}

// ─── What a fit does ───────────────────────────────────────────────────────────

type BaseLike = { level: number; modules: number };
type OwnedBaseLike = BaseLike & { ownerId?: unknown; superprobes: number; superprobesHi: number };

/** Energy per minute a supplied base pays under `base.modules`. Mirror of `base_energy_for`
 *  (before Refining, which `refinedEnergy` adds). Pass the effective modules for what the
 *  base really pays. */
export function baseEnergyFor(base: BaseLike): number {
  const fit = decodeFit(base.modules);
  if (fit === null) return baseEnergyPerTick(base.level);
  return fit.energy === 0 ? 0 : ENERGY_STEP_PER_MIN[fit.energy - 1];
}

/** How far a base reaches when it projects, under `base.modules`. Mirror of `base_reach`. */
export function baseReach(base: BaseLike): number {
  const fit = decodeFit(base.modules);
  if (fit === null) return baseRadius(base.level);
  return fit.radius === 0 ? 0 : RADIUS_STEP_RADIUS[fit.radius - 1];
}

/**
 * The radius a base projects over, or `null` when it projects nothing: neutral, dormant, or
 * nothing (open) on the radius line. `open` is the owner's open steps; the reach is read off
 * the effective fit. Mirror of `base_projection` over `base_effective_fit`.
 */
export function baseProjection(base: OwnedBaseLike, open: Fit | null): number | null {
  if (base.ownerId == null || superprobesOf(base) === 0) return null;
  const r = baseReach({ level: base.level, modules: effectiveModules(base.modules, open) });
  return r > 0 ? r : null;
}

/** Percent the garrison counts for against an attacker. Mirror of `fit_defence_pct`. */
export function baseDefencePct(modules: number): number {
  const step = stepOf(modules, "defence");
  return step === 0 ? 100 : DEFENCE_STEP_PCT[step - 1];
}

export function hasShipyard(modules: number): boolean {
  return stepOf(modules, "launch") >= 1;
}

/** A Warp Gate: the launch line's second step, or the Anchor above it. */
export function isWarpGate(modules: number): boolean {
  return stepOf(modules, "launch") >= 2;
}

/** Percent a jump EXITING at a gate running on `exitModules` loses: ANCHOR_JUMP_LOSS_PCT at
 *  an Anchor, WARP_GATE_LOSS_PCT otherwise. Mirror of `jump_loss_pct`. */
export function jumpLossPct(exitModules: number): number {
  return stepOf(exitModules, "launch") >= 3 ? ANCHOR_JUMP_LOSS_PCT : WARP_GATE_LOSS_PCT;
}

/**
 * What survives a jump: `lossPct` (`jumpLossPct` of the exit gate) first, then the border
 * toll `tollPct` into the exit gate's galaxy. Mirror of `after_jump`.
 */
export function afterJump(count: number, tollPct: number, lossPct: number = WARP_GATE_LOSS_PCT): number {
  const kept = 100 - Math.min(100, lossPct);
  return applyCrossGalaxyLoss(Math.floor((count * kept) / 100), tollPct);
}

/** The smallest count that leaves at least `needed` after a jump at `tollPct` losing
 *  `lossPct`, or null when nothing survives at any count. Mirror of `before_jump`. */
export function beforeJump(needed: number, tollPct: number, lossPct: number = WARP_GATE_LOSS_PCT): number | null {
  const kept = 100 - Math.min(100, lossPct);
  if (kept === 0 || tollPct >= 100) return null;
  let count = Math.ceil((needed * 10_000) / (kept * (100 - tollPct)));
  while (count > 0 && afterJump(count - 1, tollPct, lossPct) >= needed) count--;
  while (afterJump(count, tollPct, lossPct) < needed) count++;
  return count;
}

/** The i18n key of a step's or a field effect's name. */
export function stepNameKey(stepId: string): Key {
  return `module.${stepId}` as Key;
}

// ─── Field effects ─────────────────────────────────────────────────────────────

/** One base's bonus from a field effect at the owner's `level`. A helper multiplies by
 *  `1 + bonus`, a hinderer divides by it. Mirror of `field_bonus`. */
export function fieldBonus(level: number): number {
  return FIELD_EFFECT_PER_LEVEL * Math.min(Math.max(level, 0), MAX_UPGRADE_LEVEL);
}

/** Several overlapping bases' bonuses of one kind, stacked: sorted largest first, the i-th
 *  counts FIELD_EFFECT_STACK_DECAY^i, and the total is `1 +` their sum. Mirror of
 *  `stack_field_bonuses`. */
export function stackFieldBonuses(bonuses: readonly number[]): number {
  const sorted = [...bonuses].sort((a, b) => b - a);
  let weight = 1;
  let total = 1;
  for (const b of sorted) {
    total += b * weight;
    weight *= FIELD_EFFECT_STACK_DECAY;
  }
  return total;
}

/**
 * Whether a base of `baseOwner` carrying `fx` acts on `subject`'s body or swarm (`null`: a
 * neutral body, never affected). A helper acts on the owner's own only; a hinderer on anyone
 * neither the owner nor allied with them. Breach additionally needs the attack (`actor`) to
 * come from the owner or an ally. Mirror of `field_effect_applies`.
 */
export function fieldEffectApplies(
  fx: FieldEffect,
  baseOwner: string,
  subject: string | null,
  actor: string | null,
  allied: (a: string, b: string) => boolean,
): boolean {
  if (subject === null) return false;
  if (!isHinderer(fx)) return subject === baseOwner;
  if (subject === baseOwner || allied(subject, baseOwner)) return false;
  if (fx === "breach") return actor !== null && (actor === baseOwner || allied(actor, baseOwner));
  return true;
}

/** A quantity's field multiplier from the helper and hinderer totals acting on it. Mirror of
 *  `field_mult`. */
export function fieldMult(helperTotal: number, hindererTotal: number): number {
  return helperTotal / hindererTotal;
}

/** A base as the field-effect scan reads it: owned, supplied and carrying at least one
 *  effect, with its effective reach and its owner's levels already resolved. */
export interface FieldBase {
  x: number;
  y: number;
  ownerHex: string;
  extra: number;
  /** The effective radius (the owner's open radius step); 0 projects nothing. */
  reach: number;
  /** The owner's level of a field effect. */
  level: (fx: FieldEffect) => number;
}

/**
 * The stacked totals (`stackFieldBonuses`, 1 with nothing in range) of each of `effects`
 * acting on `subject` at (x, y), from every base in `bases` whose reach covers the point.
 * Mirror of `field_totals_at`; `bases` should already exclude neutral and dormant bases
 * (see `fieldBasesOf`).
 */
export function fieldTotalsAt(
  bases: readonly FieldBase[],
  x: number,
  y: number,
  effects: readonly FieldEffect[],
  subject: string | null,
  actor: string | null,
  allied: (a: string, b: string) => boolean,
): number[] {
  if (subject === null) return effects.map(() => 1);
  const bonuses: number[][] = effects.map(() => []);
  for (const b of bases) {
    if (b.reach <= 0) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    if (dx * dx + dy * dy > b.reach * b.reach) continue;
    effects.forEach((fx, i) => {
      if (!hasFieldEffect(b.extra, fx)) return;
      if (!fieldEffectApplies(fx, b.ownerHex, subject, actor, allied)) return;
      const level = b.level(fx);
      if (level === 0) return;
      bonuses[i].push(fieldBonus(level));
    });
  }
  return bonuses.map(stackFieldBonuses);
}

/**
 * The `FieldBase` list from base rows: owned, holding super-probes (the stored count, as the
 * server reads it) and carrying a field effect. `levelsOf` answers an owner's tech level by
 * id, from which both the open radius step and the effect levels are read.
 */
export function fieldBasesOf(
  bases: Iterable<OwnedBaseLike & { positionX: number; positionY: number; extraModules: number }>,
  ownerHexOf: (b: { ownerId?: unknown }) => string | null,
  levelsOf: (ownerHex: string) => (type: number) => number,
): FieldBase[] {
  const out: FieldBase[] = [];
  for (const b of bases) {
    if (!b.extraModules || superprobesOf(b) === 0) continue;
    const ownerHex = ownerHexOf(b);
    if (ownerHex === null) continue;
    const level = levelsOf(ownerHex);
    const reach = baseReach({ level: b.level, modules: effectiveModules(b.modules, openFit(level)) });
    out.push({
      x: b.positionX,
      y: b.positionY,
      ownerHex,
      extra: b.extraModules,
      reach,
      level: (fx) => level(fieldEffectTech(fx)),
    });
  }
  return out;
}

