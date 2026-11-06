// Base modules: what a base has built, and every rule that follows from it.
//
// Hand-written mirror of server/spacetimedb/src/base_modules.rs (and of `base_energy_for`,
// `base_reach`, `base_projection` in lib.rs), pinned by shared/fixtures/base-modules.json in
// baseModules.parity.test.ts.
//
// A base has one slot per level and four lines. Each line is a short ladder of steps; a step
// replaces the one before it and keeps everything it did, and nothing can be removed. The
// fit is one `Base.modules` column holding four 2-bit step indices (0 = nothing built).
// `LEGACY_MODULES` marks a base raised before modules, which keeps the per-level rules until
// its owner's first build.
import {
  DEFENCE_STEP_PCT,
  DEFENCE_STEP_SLOTS,
  ENERGY_STEP_PER_MIN,
  ENERGY_STEP_SLOTS,
  LAUNCH_STEP_SLOTS,
  RADIUS_STEP_RADIUS,
  RADIUS_STEP_SLOTS,
  WARP_GATE_LOSS_PCT,
} from "./balance.generated";
import { baseEnergyPerTick, baseRadius } from "./constants";
import { superprobesOf } from "./units";
import type { Key } from "./i18n/types";

export const LEGACY_MODULES = 0xffff;

/** The four lines, in wire order: index = the `line` argument of `buildBaseModule`. */
export const BASE_LINES = ["energy", "radius", "launch", "defence"] as const;
export type BaseLine = (typeof BASE_LINES)[number];

/** Step ids per line, in order. Used for i18n keys (`module.<id>`). */
export const LINE_STEPS: Record<BaseLine, readonly string[]> = {
  energy: ["refinery", "generator", "reactor"],
  radius: ["beacon", "array", "projector"],
  launch: ["shipyard", "warpGate"],
  defence: ["bastion", "citadel"],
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

/** The step built on `line`, 0 for a legacy base. */
export function stepOf(modules: number, line: BaseLine): number {
  return decodeFit(modules)?.[line] ?? 0;
}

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

export type NextStep =
  | { ok: true; fit: Fit; modules: number }
  | { ok: false; reason: "complete" }
  | { ok: false; reason: "slots"; missing: number };

/** Mirror of `next_step`: the fit after building the next step of `line`. */
export function nextStep(modules: number, line: BaseLine, level: number): NextStep {
  const current = decodeFit(modules) ?? EMPTY_FIT;
  const step = current[line];
  if (step >= lineSteps(line)) return { ok: false, reason: "complete" };
  const fit = { ...current, [line]: step + 1 };
  const needed = slotsUsed(fit);
  const have = baseSlots(level);
  if (needed > have) return { ok: false, reason: "slots", missing: needed - have };
  return { ok: true, fit, modules: packFit(fit) };
}

type BaseLike = { level: number; modules: number };
type OwnedBaseLike = BaseLike & { ownerId?: unknown; superprobes: number; superprobesHi: number };

/** Energy per minute a supplied base pays. Mirror of `base_energy_for`. */
export function baseEnergyFor(base: BaseLike): number {
  const fit = decodeFit(base.modules);
  if (fit === null) return baseEnergyPerTick(base.level);
  return fit.energy === 0 ? 0 : ENERGY_STEP_PER_MIN[fit.energy - 1];
}

/** How far a base reaches when it projects. Mirror of `base_reach`. */
export function baseReach(base: BaseLike): number {
  const fit = decodeFit(base.modules);
  if (fit === null) return baseRadius(base.level);
  return fit.radius === 0 ? 0 : RADIUS_STEP_RADIUS[fit.radius - 1];
}

/**
 * The radius a base projects its owner's tech gate over, or `null` when it projects
 * nothing: neutral, dormant, or nothing on the radius line. Mirror of `base_projection`.
 */
export function baseProjection(base: OwnedBaseLike): number | null {
  if (base.ownerId == null || superprobesOf(base) === 0) return null;
  const r = baseReach(base);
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

export function isWarpGate(modules: number): boolean {
  return stepOf(modules, "launch") >= 2;
}

/** What survives a jump. Mirror of `after_jump`. */
export function afterJump(count: number): number {
  const kept = 100 - Math.min(100, WARP_GATE_LOSS_PCT);
  return Math.floor((count * kept) / 100);
}

/** The smallest count that leaves at least `needed` after a jump. */
export function beforeJump(needed: number): number | null {
  const kept = 100 - Math.min(100, WARP_GATE_LOSS_PCT);
  if (kept === 0) return null;
  let count = Math.ceil((needed * 100) / kept);
  while (count > 0 && afterJump(count - 1) >= needed) count--;
  while (afterJump(count) < needed) count++;
  return count;
}

/** Short initials of the built steps, for the map label ("Re Sh"). Empty for legacy. */
export function fitInitials(modules: number, names: (stepId: string) => string): string {
  const fit = decodeFit(modules);
  if (fit === null) return "";
  return BASE_LINES.filter((l) => fit[l] > 0)
    .map((l) => names(LINE_STEPS[l][fit[l] - 1]).slice(0, 2))
    .join(" ");
}

/** The i18n key of a step's name. */
export function stepNameKey(stepId: string): Key {
  return `module.${stepId}` as Key;
}
