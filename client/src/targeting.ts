// Which drops and clicks actually do something. The canvas decides this twice — once
// when it draws the preview under the cursor, once when the pointer is released — so
// both paths read the rules from here. A preview that disagrees with the release is
// worse than no preview at all.
import {
  BASE_LINES,
  EMPTY_FIT,
  LINE_STEPS,
  addFieldEffect,
  baseSlots,
  decodeFit,
  hasFieldEffect,
  lineSlots,
  nextStep,
  totalSlotsUsed,
  type BaseLine,
  type Fit,
} from "./baseModules";
import { FIELD_EFFECTS, fieldEffectSlotCost, fieldEffectTech, lineGateTechs, stepNeedLevel, type FieldEffect } from "./techTree";
import { ATTACK, type AttackDescriptor, type SourceKind } from "./attackControls";
import { MAX_LEVEL } from "./constants";

export type BodyKind = "planet" | "sun" | "blackhole" | "base" | "comet";

/** Every body kind, for the table-driven rules below and their tests. */
export const BODY_KINDS: readonly BodyKind[] = [
  "planet", "comet", "sun", "base", "blackhole",
];

/**
 * Which unit a body holds, as a rung on the 100:1 ladder: probes, then super-probes, then
 * megaprobes. Two bodies share each of the lower rungs, and that is the point — a comet
 * holds what a planet holds, a base holds what a sun holds, so a launch between them
 * converts nothing.
 *
 * Nearly every rule about a launch follows from the source's rung and the target's, which
 * is why this is a table rather than a chain of body-name comparisons. The server twin is
 * `Tier` in launch_spec.rs.
 */
export const TIER: Record<BodyKind, 0 | 1 | 2> = {
  planet: 0,
  comet: 0,
  sun: 1,
  base: 1,
  blackhole: 2,
};

/** The unit noun for a tier, for a count-aware `t(...)` call. Indexed by `TIER[kind]`. */
export const UNIT_KEY = ["noun.probe", "noun.superProbe", "noun.megaprobe"] as const;

/**
 * Whether a launch from `source` may aim at `target`: the same rung, or exactly one up.
 *
 * Sending down a rung would have to un-convert, and skipping one would have to convert
 * twice in flight; neither exists. Every allowed pairing in the game falls out of this,
 * so the drop preview, the release and the group send all read it here rather than each
 * keeping their own copy of the matrix.
 */
export function pairAllowed(source: BodyKind, target: BodyKind): boolean {
  const step = TIER[target] - TIER[source];
  return step === 0 || step === 1;
}

export interface DropVerdict {
  /** Whether releasing here launches (or opens the attack menu). */
  ok: boolean;
  /** What releasing here does, when it does something. "launch" opens the send dial;
   *  "raise" opens the confirmation that puts a dormant base on an empty cell. */
  action?: "launch" | "raise";
  /** Why nothing happens, as a catalogue key for the notice drawn at the release point.
   *  Empty when the drop is fine, and empty for a release over empty space or back onto
   *  the source: those are how a player cancels, and a cancel needs no explanation. */
  reason: DropRefusal | "";
}

/** The catalogue keys a refused drop explains itself with. */
export type DropRefusal =
  | "drop.cometFromSun"
  | "drop.blackHoleFromPlanet"
  | "drop.baseFromSun"
  | "drop.planetFromSun"
  | "drop.planetFromBase"
  | "drop.needsShipyard";

const OK: DropVerdict = { ok: true, reason: "", action: "launch" };
const CANCEL: DropVerdict = { ok: false, reason: "" };
const RAISE: DropVerdict = { ok: true, reason: "", action: "raise" };

/**
 * The outcome of dropping a drag-launch from one body onto another, or onto empty space.
 * `isSource` marks a release back on the body the drag started from.
 *
 * `emptyCell` says the release landed on a grid cell holding nothing. A planet drag that
 * ends there raises a dormant base, which is the one drop that does something without a
 * target. Passing `false` (the default) keeps the old behaviour of treating empty space as
 * a cancel, which is still what a sun drag does.
 */
export function dropVerdict(
  sourceKind: SourceKind,
  target: { kind: BodyKind; isSource: boolean } | null,
  emptyCell = false,
  /** For a base source: whether it has a Shipyard its owner has open. Without one it can
   *  only relay to another base. */
  shipyard = true,
): DropVerdict {
  if (!target) {
    // Only a planet raises. A sun holds super-probes it cannot spend on construction, and
    // silently cancelling is what a sun drag has always done out here.
    return sourceKind === "planet" && emptyCell ? RAISE : CANCEL;
  }
  if (target.isSource) return CANCEL;
  if (sourceKind === "base") {
    // Any supplied base reaches another base: a relay, or a Warp Gate jump between gates
    // (the server refuses one that is not friendly, with its own reason). A Shipyard also
    // reaches what a sun reaches.
    if (target.kind === "base") return OK;
    if (target.kind === "sun" || target.kind === "blackhole") {
      return shipyard ? OK : { ok: false, reason: "drop.needsShipyard" };
    }
    return { ok: false, reason: "drop.planetFromBase" };
  }
  if (target.kind === "comet") {
    // A comet's garrison is in probes, like a planet's, so a planet send works and a sun
    // send does not: a sun swarm carries super-probes and there is no conversion back.
    return sourceKind === "planet"
      ? OK
      : { ok: false, reason: "drop.cometFromSun" };
  }
  if (sourceKind === "planet") {
    if (target.kind === "blackhole") {
      return { ok: false, reason: "drop.blackHoleFromPlanet" };
    }
    return OK;
  }
  if (target.kind === "base") {
    // A base's garrison is super-probes, but so is a sun swarm's payload, and sun-to-base
    // is not built yet: it needs its own target column and arrival path. Refuse in words
    // rather than silently, since the drop looks like it should work.
    return { ok: false, reason: "drop.baseFromSun" };
  }
  if (target.kind === "planet") {
    return { ok: false, reason: "drop.planetFromSun" };
  }
  return OK;
}

/**
 * Whether clicking a body sends the whole multi-selection at it.
 *
 * The rules mirror `dropVerdict`: a planet selection reaches any planet or sun (never a
 * black hole), a sun selection reaches any sun or a black hole (never a planet). This
 * includes your own bodies and neutral suns — the same click that opens a lone sun's or
 * planet's radial menu becomes its reinforce target once a selection is live. When the
 * clicked body is the only thing selected there is nothing left to send once it is excluded
 * as its own target, so `openAttackMenu` opens no dial and the click falls through to that
 * body's own radial menu instead — the click handler does not need a separate check for it.
 */
export function groupTargetAllowed(selectionKind: SourceKind, target: { kind: BodyKind }): boolean {
  if (selectionKind === "sun") {
    return target.kind === "sun" || target.kind === "blackhole";
  }
  if (selectionKind === "base") {
    return target.kind === "sun" || target.kind === "blackhole" || target.kind === "base";
  }
  return target.kind === "planet" || target.kind === "sun" || target.kind === "base"
    || target.kind === "comet";
}

/** The selected bodies a click would send, and their kind. The sets are mutually exclusive,
 *  so at most one holds anything; a black hole launches nothing and is not asked about. */
export function liveSourcesOf(
  planets: ReadonlySet<bigint>,
  suns: ReadonlySet<bigint>,
  bases: ReadonlySet<bigint>,
): { kind: SourceKind; ids: ReadonlySet<bigint> } | null {
  if (planets.size > 0) return { kind: "planet", ids: planets };
  if (suns.size > 0) return { kind: "sun", ids: suns };
  if (bases.size > 0) return { kind: "base", ids: bases };
  return null;
}

/** The attack descriptor for a source/target pair, or null when there is no such attack. */
export function attackDescriptorFor(
  sourceKind: SourceKind,
  targetKind: BodyKind,
): AttackDescriptor | null {
  if (sourceKind === "planet") {
    if (targetKind === "planet") return ATTACK.planetPlanet;
    if (targetKind === "sun") return ATTACK.planetSun;
    if (targetKind === "base") return ATTACK.planetBase;
    if (targetKind === "comet") return ATTACK.planetComet;
    return null;
  }
  if (sourceKind === "base") {
    if (targetKind === "sun") return ATTACK.baseSun;
    if (targetKind === "blackhole") return ATTACK.baseBlackHole;
    if (targetKind === "base") return ATTACK.baseGate;
    return null;
  }
  if (targetKind === "sun") return ATTACK.sunSun;
  if (targetKind === "blackhole") return ATTACK.sunBlackHole;
  return null;
}

/** Threshold a SPACE-drag gives the automation it sets up, where the pairing allows it.
 *  The send dial's Repeat mode is how a different one is picked. */
export const QUICK_AUTOMATION_THRESHOLD = 1000;

/**
 * The threshold a SPACE-drag release sets for `descriptor`, given the range that pairing
 * accepts across this border (`relayThresholdRange`). Null when the pairing cannot be
 * reached, or when SPACE sets no automation for it (the release opens the radial menu).
 * The drag readout quotes this and the release sends it, so the two cannot disagree.
 *
 * A sun-to-sun relay is a supply line, so it is set at the floor: banking a thousand
 * super-probes before forwarding any is the opposite of what the gesture is for. The other
 * pairings bank QUICK_AUTOMATION_THRESHOLD, kept inside the range.
 */
export function quickAutomationThreshold(
  descriptor: AttackDescriptor,
  range: [number, number] | null,
): number | null {
  if (range === null) return null;
  const [lo, hi] = range;
  if (descriptor === ATTACK.sunSun) return lo;
  if (descriptor === ATTACK.planetPlanet || descriptor === ATTACK.planetSun || descriptor === ATTACK.sunBlackHole) {
    return Math.min(hi, Math.max(lo, QUICK_AUTOMATION_THRESHOLD));
  }
  return null;
}

/** What a held-digit drop says when its percentage is below the pairing's launch floor: what
 *  one arriving unit costs where the payload converts, else what survives the border. */
export function belowFloorKey(descriptor: AttackDescriptor) {
  if (descriptor.targetKind === "blackhole") return "flash.belowMegaprobeFloor";
  if (TIER[descriptor.sourceKind] !== TIER[descriptor.targetKind]) return "flash.belowSuperProbeFloor";
  return TIER[descriptor.sourceKind] === 0 ? "flash.belowBorderProbes" : "flash.belowBorderSuperProbes";
}

/**
 * Which upgrade controls a click on your own planet offers, and whether Upgrade is live.
 *
 * Every planet gets both, with Upgrade dead at max level or while the probes are short.
 * A comet used to be the exception here; it is its own body now and has no ring at all.
 */
export function planetMenuControls(opts: {
  level: number;
  probes: number;
  /** What the next level costs on THIS planet, Terraforming included. */
  upgradeCost: number;
}): { showUpgrade: boolean; canUpgrade: boolean } {
  const isMax = opts.level >= MAX_LEVEL;
  return {
    showUpgrade: true,
    canUpgrade: !isMax && opts.probes >= opts.upgradeCost,
  };
}

/**
 * What the selection toolbar's Auto button does to a set of planets, and which of them it
 * acts on.
 *
 * A planet at `MAX_LEVEL` can never hold an `upgrade_automation` row: the server deletes it
 * as stale the moment it is set (`reschedule_planet_automation` in lib.rs treats a maxed
 * planet's automation the same way it treats a meteorite's, since neither can ever act on
 * it again). So an all-or-nothing toggle over the raw selection can get stuck: one maxed
 * planet in the mix means "every selected planet is automated" is never true, the button
 * never shows as active, and it can only ever try to set, never clear.
 *
 * Eligible planets are those that can actually carry the row: below max level, or already
 * carrying one (a stale row from before this rule, say, stays clearable). Ineligible planets
 * are left out of both the on/off read and the ids returned, the same way
 * `handleRemoveAutoAttacks` only acts on bodies that actually carry an automation.
 *
 * `null` means there is nothing eligible to toggle (every selected planet is maxed and none
 * carries a stale row) — the caller should show the control as disabled rather than acting.
 */
export function autoUpgradeToggle(
  planets: { id: bigint; level: number; hasAuto: boolean }[],
): { ids: bigint[]; enable: boolean } | null {
  const eligible = planets.filter((p) => p.hasAuto || p.level < MAX_LEVEL);
  if (eligible.length === 0) return null;
  const allAuto = eligible.every((p) => p.hasAuto);
  return allAuto
    ? { ids: eligible.map((p) => p.id), enable: false }
    : { ids: eligible.filter((p) => !p.hasAuto).map((p) => p.id), enable: true };
}

/**
 * Which controls a click on your own base offers.
 *
 * A base has no automation of its own, so unlike a planet's ring there is no Auto entry to
 * grey out: the ring simply closes up around what is left. Upgrade is live when the base's
 * own super-probe garrison covers the next level.
 */
export function baseMenuControls(opts: {
  level: number;
  superprobes: number;
  /** What the next level costs on this base, in super-probes. */
  upgradeCost: number;
}): { canUpgrade: boolean } {
  return {
    canUpgrade: opts.level < MAX_LEVEL && opts.superprobes >= opts.upgradeCost,
  };
}

/** What a Build panel row offers: build the first step, upgrade to the next, or nothing. */
export type BuildAction = "build" | "upgrade" | "complete";

/** Why a Build panel action is disabled. */
export type BuildReason =
  /** Not enough free slots; upgrading the base to `targetLevel` would make room. */
  | { kind: "slots"; missing: number; targetLevel: number }
  /** Not enough free slots, and no level would make room. */
  | { kind: "full"; missing: number }
  /** The launch line builds only on a supplied base. */
  | { kind: "supply" }
  /** The owner has not opened the step: `tech` must reach `level`. */
  | { kind: "gate"; tech: number; level: number };

/** A base as the Build panel reads it. `open` is the owner's open steps (`ownerOpenFit`). */
export interface BuildBase {
  level: number;
  modules: number;
  extraModules: number;
  supplied: boolean;
  open: Fit;
}

export interface BuildRow {
  line: BaseLine;
  /** Step ids of the whole line, in order. */
  steps: readonly string[];
  /** The step built, 0 for nothing. */
  current: number;
  /** The step id the action builds, or null at the end of the line. */
  next: string | null;
  action: BuildAction;
  /** Slots the action adds: the next step's total minus the current one's. */
  slotDelta: number;
  /** The next step's total slots. */
  nextSlots: number;
  enabled: boolean;
  reason: BuildReason | null;
}

/**
 * The Build panel, one row per line in the order energy, radius, launch, defence. Pure, so
 * the component only renders it. The rules are `next_step` on the server: a step's slot
 * count is its total, so moving up a line costs only the difference; a step must be open
 * for the owner; field effects take slots too; a complete line has no action; the launch
 * line additionally needs a supplied base.
 */
export function buildMenuRows(base: BuildBase): BuildRow[] {
  const fit = decodeFit(base.modules) ?? EMPTY_FIT;
  return BASE_LINES.map((line) => {
    const steps = LINE_STEPS[line];
    const current = fit[line];
    if (current >= steps.length) {
      return {
        line, steps, current, next: null, action: "complete" as const,
        slotDelta: 0, nextSlots: lineSlots(line, current), enabled: false, reason: null,
      };
    }
    const nextSlots = lineSlots(line, current + 1);
    const slotDelta = nextSlots - lineSlots(line, current);
    const result = nextStep(base.modules, base.extraModules, line, base.level, base.open);
    let reason: BuildReason | null = null;
    if (!result.ok && result.reason === "gate") {
      reason = { kind: "gate", tech: result.tech, level: result.level };
    } else if (!result.ok && result.reason === "slots") {
      const targetLevel = base.level + result.missing;
      reason = targetLevel <= MAX_LEVEL
        ? { kind: "slots", missing: result.missing, targetLevel }
        : { kind: "full", missing: result.missing };
    } else if (line === "launch" && !base.supplied) {
      reason = { kind: "supply" };
    }
    return {
      line, steps, current, next: steps[current],
      action: current === 0 ? ("build" as const) : ("upgrade" as const),
      slotDelta, nextSlots, enabled: reason === null, reason,
    };
  });
}

/**
 * The gate a built step sits above, or null when it works: a step stays built when its
 * owner's tree falls below it (a re-spec, a capture, a gift), but does nothing until the
 * owner opens it again. `tech` must reach `level`.
 */
export function inactiveStep(row: BuildRow, open: Fit): { tech: number; level: number } | null {
  if (row.current === 0 || row.current <= open[row.line]) return null;
  const first = open[row.line] + 1;
  return { tech: lineGateTechs(row.line)[first - 1], level: stepNeedLevel(first) };
}

/** Why a field effect cannot be built right now. */
export type FieldEffectReason =
  | { kind: "built" }
  /** The owner holds no level of it: it is bought in the tech tree. */
  | { kind: "unlock" }
  /** The base has no Radius step its owner has open, so the effect would reach nothing. */
  | { kind: "radius" }
  | { kind: "supply" }
  | { kind: "slots"; missing: number; targetLevel: number }
  | { kind: "full"; missing: number };

export interface FieldEffectRow {
  fx: FieldEffect;
  tech: number;
  slots: number;
  built: boolean;
  /** The owner's level of it, which sets its strength on every base they own. */
  level: number;
  enabled: boolean;
  reason: FieldEffectReason | null;
}

/**
 * The Build panel's field-effect section: all eight, in tech order, each with whether it is
 * built and why it cannot be built now. The rules are `add_field_effect` on the server
 * (`addFieldEffect`), plus the supplied base every build needs.
 */
export function fieldEffectRows(base: BuildBase, levelOf: (type: number) => number): FieldEffectRow[] {
  return FIELD_EFFECTS.map((fx) => {
    const tech = fieldEffectTech(fx);
    const level = levelOf(tech);
    const built = hasFieldEffect(base.extraModules, fx);
    const r = addFieldEffect(base.modules, base.extraModules, fx, base.level, level, base.open);
    let reason: FieldEffectReason | null = null;
    if (!r.ok) {
      if (r.reason === "built") reason = { kind: "built" };
      else if (r.reason === "level") reason = { kind: "unlock" };
      else if (r.reason === "radius") reason = { kind: "radius" };
      else {
        const targetLevel = base.level + r.missing;
        reason = targetLevel <= MAX_LEVEL
          ? { kind: "slots", missing: r.missing, targetLevel }
          : { kind: "full", missing: r.missing };
      }
    } else if (!base.supplied) {
      reason = { kind: "supply" };
    }
    return { fx, tech, slots: fieldEffectSlotCost(fx), built, level, enabled: reason === null, reason };
  });
}

/** The Build ring item is live while a step or field effect can be built right now, or
 *  while a step waits only on the owner's tech tree, which the panel then names. Dim when
 *  only slots or supply stand in the way. `levelOf` is the owner's tech levels. */
export function canBuildAny(base: BuildBase, levelOf: (type: number) => number = () => 0): boolean {
  return buildMenuRows(base).some((r) => r.enabled || r.reason?.kind === "gate")
    || fieldEffectRows(base, levelOf).some((r) => r.enabled);
}

/** The slot bar: `MAX_LEVEL` cells, used ones first, then free, then locked. */
export function slotBar(base: { level: number; modules: number; extraModules: number }): ("used" | "free" | "locked")[] {
  const used = totalSlotsUsed(decodeFit(base.modules) ?? EMPTY_FIT, base.extraModules);
  return Array.from({ length: MAX_LEVEL }, (_, i) =>
    i < used ? "used" : i < baseSlots(base.level) ? "free" : "locked",
  );
}

/** The drag fields `groupPreviewAnchor` needs. A structural subset of GameCanvas's
 *  internal `DragState`, kept local so this file stays free of a React-side import. */
export interface PreviewDrag {
  type: "pan" | "launch" | "selectRect";
  /** Undefined while the gesture could still turn out to be a click/tap — see DragState. */
  movedAt?: number;
  currentScreenX: number;
  currentScreenY: number;
}

/**
 * Where the group-launch preview should aim, or null to draw nothing.
 *
 * A mouse hovers a point with no drag live, so the hover position anchors it. A touch has
 * no hover — `endTouchGesture` nulls it on lift — so while a press is still a tap
 * candidate (`movedAt` undefined: the gesture has not yet crossed the click/tap slop) the
 * press point stands in for it, which is also how the preview disappears the instant a
 * touch turns into a real drag or a marquee: neither case reaches this branch.
 */
export function groupPreviewAnchor(
  hover: { x: number; y: number } | null,
  drag: PreviewDrag | null,
): { x: number; y: number } | null {
  if (!drag) return hover;
  if (drag.type !== "selectRect" && drag.movedAt === undefined) {
    return { x: drag.currentScreenX, y: drag.currentScreenY };
  }
  return null;
}

/**
 * What a tap on one of your own bodies does while a selection is live.
 *
 * With a mouse it sends the selection there, the reinforce the desktop has always had; a
 * Ctrl-click is how a mouse edits the selection. A finger has no Ctrl, so on touch a tap on
 * a body of the selected kind toggles it in or out of the selection instead, and sending
 * the group to your own body moves to that body's ring (long-press it, then Reinforce).
 * A body of a different kind is never part of the selection, so a tap there still sends.
 */
export function tapOnOwnBodyWhileSelected(p: {
  touch: boolean;
  kind: BodyKind;
  selectedKind: BodyKind;
}): "toggle" | "send" {
  return p.touch && p.kind === p.selectedKind ? "toggle" : "send";
}

/** Longest gap between two clicks on empty space that still counts as a double click. */
export const DOUBLE_CLICK_MS = 400;
/** Furthest apart, in screen px, the two clicks of a double click may land. */
export const DOUBLE_CLICK_SLOP_PX = 24;
/** The same for the two taps of a double tap: a finger lands less precisely than a mouse. */
export const DOUBLE_TAP_SLOP_PX = 48;

export interface EmptyClick { t: number; x: number; y: number }

/**
 * Whether `now`, a click on empty space, completes a double click with `prev`, the empty
 * click just before it (null when anything else came in between). Clearing a selection
 * takes a double click so one stray click does not lose it. `touch` gives a finger the
 * wider slop.
 */
export function isEmptyDoubleClick(
  prev: EmptyClick | null,
  now: EmptyClick,
  touch: boolean,
): boolean {
  const slopPx = touch ? DOUBLE_TAP_SLOP_PX : DOUBLE_CLICK_SLOP_PX;
  return (
    prev !== null &&
    now.t - prev.t >= 0 &&
    now.t - prev.t <= DOUBLE_CLICK_MS &&
    Math.hypot(now.x - prev.x, now.y - prev.y) <= slopPx
  );
}

/** The smallest on-screen tap target a touch hit test aims for, as a radius. Half the
 *  44-point minimum touch target. */
export const TOUCH_TARGET_RADIUS_PX = 22;
/** The least slop a touch ever gets, however large a body is drawn. */
export const TOUCH_MIN_SLOP_PX = 12;

/**
 * Screen-space grace a touch gets around a body of `bodyRadiusWorld` at `zoom`: enough
 * that the body plus its grace spans a 44 px target, and never less than the old flat 12 px.
 * Zoomed out, a planet is drawn a few pixels across, which a fingertip covers entirely.
 */
export function touchSlopPx(bodyRadiusWorld: number, zoom: number): number {
  return Math.max(TOUCH_MIN_SLOP_PX, TOUCH_TARGET_RADIUS_PX - bodyRadiusWorld * zoom);
}

/** The least slop a touch DROP gets: a finger lifting off a target hides it, and the
 *  release point lands well off-centre. Larger than the press slop, which must stay tight
 *  so a pan that starts near one of your planets is not taken for a launch. */
export const TOUCH_DROP_MIN_SLOP_PX = 36;

/**
 * Screen-space grace for where a launch drag is released on a touchscreen. With planets one
 * grid cell apart, the hit test still picks the closest body, so the extra reach only turns
 * a near miss into the planet the player was aiming at, instead of an empty-space drop
 * (which offers to raise a base).
 */
export function touchDropSlopPx(bodyRadiusWorld: number, zoom: number): number {
  return Math.max(TOUCH_DROP_MIN_SLOP_PX, touchSlopPx(bodyRadiusWorld, zoom));
}

/** How long a finger has to rest on a body before the press becomes a long-press. */
export const LONG_PRESS_MS = 450;
