// The pure base rules that have no fixture row of their own: tech gates, the effective fit,
// field-effect building and stacking. Each mirrors a Rust unit test in tests.rs.
import { describe, it, expect } from "vitest";
import {
  EMPTY_FIT,
  FULL_FIT,
  LEGACY_MODULES,
  addFieldEffect,
  effectiveModules,
  fieldEffectApplies,
  fieldEffectSlots,
  jumpLossPct,
  nextStep,
  openFit,
  openStep,
  packFit,
  stackFieldBonuses,
} from "./baseModules";
import { ANCHOR_JUMP_LOSS_PCT, WARP_GATE_LOSS_PCT } from "./balance.generated";
import { TECH_TYPE, fieldEffectBit } from "./techTree";

const levels = (over: Partial<Record<keyof typeof TECH_TYPE, number>>) =>
  (type: number) => Object.entries(over).find(([k]) => TECH_TYPE[k as keyof typeof TECH_TYPE] === type)?.[1] ?? 0;

describe("open steps", () => {
  it("opens each step at 10, 20 and 30 of its chain's techs, in order", () => {
    expect(openStep("energy", levels({}))).toBe(0);
    expect(openStep("energy", levels({ conversion: 10 }))).toBe(1);
    expect(openStep("energy", levels({ conversion: 10, terraforming: 20 }))).toBe(2);
    expect(openStep("energy", levels({ conversion: 10, terraforming: 20, refining: 30 }))).toBe(3);
    // Step 3's gate alone opens nothing: steps open in order.
    expect(openStep("energy", levels({ conversion: 9, terraforming: 20, refining: 30 }))).toBe(0);
  });

  it("maps every line to its chain", () => {
    expect(openFit(levels({ assault: 10, defense: 10, toughness: 20, velocity: 10 })))
      .toEqual({ energy: 0, radius: 1, launch: 1, defence: 2 });
  });
});

describe("effectiveModules", () => {
  const built = packFit({ energy: 3, radius: 2, launch: 3, defence: 1 });
  it("caps every line at the owner's open step", () => {
    expect(effectiveModules(built, { energy: 1, radius: 3, launch: 2, defence: 0 }))
      .toBe(packFit({ energy: 1, radius: 2, launch: 2, defence: 0 }));
    expect(effectiveModules(built, FULL_FIT)).toBe(built);
  });
  it("runs a neutral base on nothing and leaves a legacy base alone", () => {
    expect(effectiveModules(built, null)).toBe(packFit(EMPTY_FIT));
    expect(effectiveModules(LEGACY_MODULES, null)).toBe(LEGACY_MODULES);
  });
  it("prices a jump at the Anchor only while the Anchor runs", () => {
    expect(jumpLossPct(built)).toBe(ANCHOR_JUMP_LOSS_PCT);
    expect(jumpLossPct(effectiveModules(built, { ...FULL_FIT, launch: 2 }))).toBe(WARP_GATE_LOSS_PCT);
  });
});

describe("nextStep", () => {
  it("refuses a step the owner has not opened, naming the gate", () => {
    expect(nextStep(0, 0, "defence", 10, EMPTY_FIT))
      .toEqual({ ok: false, reason: "gate", tech: TECH_TYPE.defense, level: 10 });
  });
  it("counts field effects against the slots", () => {
    const habitat = fieldEffectBit("habitat");
    expect(nextStep(0, habitat, "energy", 3, FULL_FIT).ok).toBe(true);
    expect(nextStep(0, habitat, "energy", 2, FULL_FIT)).toEqual({ ok: false, reason: "slots", missing: 1 });
  });
});

describe("addFieldEffect", () => {
  const beacon = packFit({ ...EMPTY_FIT, radius: 1 });
  it("needs a level, an open radius step and the slots", () => {
    expect(addFieldEffect(beacon, 0, "siphon", 4, 1, FULL_FIT)).toEqual({ ok: true, extra: fieldEffectBit("siphon") });
    expect(addFieldEffect(beacon, 0, "siphon", 4, 0, FULL_FIT)).toEqual({ ok: false, reason: "level", tech: TECH_TYPE.siphon });
    expect(addFieldEffect(beacon, 0, "siphon", 4, 1, { ...FULL_FIT, radius: 0 })).toEqual({ ok: false, reason: "radius" });
    expect(addFieldEffect(beacon, 0, "siphon", 3, 1, FULL_FIT)).toEqual({ ok: false, reason: "slots", missing: 1 });
    expect(addFieldEffect(beacon, fieldEffectBit("siphon"), "siphon", 9, 1, FULL_FIT)).toEqual({ ok: false, reason: "built" });
  });
  it("takes 2 slots for a helper and 3 for a hinderer", () => {
    expect(fieldEffectSlots(fieldEffectBit("bunker"))).toBe(2);
    expect(fieldEffectSlots(fieldEffectBit("shield") | fieldEffectBit("bunker"))).toBe(5);
  });
});

describe("field effect stacking and reach", () => {
  it("weights the largest bonus fully and each next one half as much", () => {
    expect(stackFieldBonuses([])).toBe(1);
    expect(stackFieldBonuses([0.25, 0.5])).toBe(1.625);
    expect(stackFieldBonuses([0.5, 0.5, 0.5])).toBe(1.875);
  });

  const allied = (a: string, b: string) => a === b || (a === "a" && b === "b") || (a === "b" && b === "a");
  it("helps only the owner and hinders only non-allies", () => {
    expect(fieldEffectApplies("habitat", "a", "a", null, allied)).toBe(true);
    expect(fieldEffectApplies("habitat", "a", "b", null, allied)).toBe(false);
    expect(fieldEffectApplies("siphon", "a", "c", null, allied)).toBe(true);
    expect(fieldEffectApplies("siphon", "a", "b", null, allied)).toBe(false);
    expect(fieldEffectApplies("siphon", "a", null, null, allied)).toBe(false);
  });
  it("lets a Breach weaken a garrison only against the owner's side", () => {
    expect(fieldEffectApplies("breach", "a", "c", "b", allied)).toBe(true);
    expect(fieldEffectApplies("breach", "a", "c", "d", allied)).toBe(false);
  });
});
