import { describe, it, expect } from "vitest";
import { buildMenuRows, canBuildAny, fieldEffectRows, inactiveStep, slotBar, type BuildBase } from "./targeting";
import { LEGACY_MODULES, packFit, EMPTY_FIT, FULL_FIT } from "./baseModules";
import { TECH_TYPE, fieldEffectBit } from "./techTree";

const row = (rows: ReturnType<typeof buildMenuRows>, line: string) => rows.find((r) => r.line === line)!;

/** A base whose owner has every step open and which carries no field effect. */
const base = (over: Partial<BuildBase> & { level: number; modules: number }): BuildBase =>
  ({ extraModules: 0, supplied: true, open: FULL_FIT, ...over });

describe("buildMenuRows", () => {
  it("lists the four lines in order", () => {
    const rows = buildMenuRows(base({ level: 1, modules: 0 }));
    expect(rows.map((r) => r.line)).toEqual(["energy", "radius", "launch", "defence"]);
  });

  it("offers Build on an empty line and Upgrade further up", () => {
    const rows = buildMenuRows(base({ level: 4, modules: packFit({ ...EMPTY_FIT, energy: 1 }) }));
    const energy = row(rows, "energy");
    expect(energy.action).toBe("upgrade");
    expect(energy.next).toBe("generator");
    expect(energy.slotDelta).toBe(1);
    expect(energy.enabled).toBe(true);
    const radius = row(rows, "radius");
    expect(radius.action).toBe("build");
    expect(radius.next).toBe("beacon");
    expect(radius.slotDelta).toBe(1);
  });

  it("names the third step of every line", () => {
    const rows = buildMenuRows(base({ level: 10, modules: 0 }));
    expect(row(rows, "launch").steps).toEqual(["shipyard", "warpGate", "anchor"]);
    expect(row(rows, "defence").steps).toEqual(["bastion", "citadel", "fortress"]);
  });

  it("marks a line Complete at its end", () => {
    const rows = buildMenuRows(base({ level: 10, modules: packFit({ ...EMPTY_FIT, energy: 3 }) }));
    const energy = row(rows, "energy");
    expect(energy.action).toBe("complete");
    expect(energy.next).toBeNull();
    expect(energy.enabled).toBe(false);
    expect(energy.reason).toBeNull();
  });

  it("names the level that would make room", () => {
    // Level 4 with a Generator (2) and an Array (2) is full; a Reactor (3) needs 1 more.
    const rows = buildMenuRows(base({ level: 4, modules: packFit({ ...EMPTY_FIT, energy: 2, radius: 2 }) }));
    expect(row(rows, "energy").reason).toEqual({ kind: "slots", missing: 1, targetLevel: 5 });
    expect(row(rows, "launch").reason).toEqual({ kind: "slots", missing: 1, targetLevel: 5 });
  });

  it("says when no level could make room", () => {
    // Three complete lines are 9 slots and a Bastion the tenth; a Citadel would be eleven.
    const full = base({ level: 10, modules: packFit({ energy: 3, radius: 3, launch: 3, defence: 1 }) });
    expect(row(buildMenuRows(full), "defence").reason).toEqual({ kind: "full", missing: 1 });
    expect(canBuildAny(full)).toBe(false);
  });

  it("counts field effects against the slots", () => {
    // A Generator (2) and a Habitat (2) fill a level-4 base.
    const rows = buildMenuRows(base({
      level: 4,
      modules: packFit({ ...EMPTY_FIT, energy: 2 }),
      extraModules: fieldEffectBit("habitat"),
    }));
    expect(row(rows, "radius").reason).toEqual({ kind: "slots", missing: 1, targetLevel: 5 });
  });

  it("names the tech that opens a step the owner has not opened", () => {
    const open = { ...FULL_FIT, energy: 1, launch: 0 };
    const rows = buildMenuRows(base({ level: 10, modules: packFit({ ...EMPTY_FIT, energy: 1 }), open }));
    expect(row(rows, "energy").reason).toEqual({ kind: "gate", tech: TECH_TYPE.terraforming, level: 20 });
    expect(row(rows, "launch").reason).toEqual({ kind: "gate", tech: TECH_TYPE.velocity, level: 10 });
    expect(row(rows, "radius").enabled).toBe(true);
  });

  it("asks for supply only on the launch line", () => {
    const rows = buildMenuRows(base({ level: 5, modules: 0, supplied: false }));
    expect(row(rows, "launch").reason).toEqual({ kind: "supply" });
    expect(row(rows, "energy").enabled).toBe(true);
  });

  it("treats a legacy base as empty", () => {
    const rows = buildMenuRows(base({ level: 3, modules: LEGACY_MODULES }));
    for (const r of rows) expect(r.current).toBe(0);
    expect(row(rows, "launch").enabled).toBe(true);
  });
});

describe("slotBar", () => {
  it("shows used, free and locked cells", () => {
    const bar = slotBar({ level: 4, modules: packFit({ ...EMPTY_FIT, energy: 2 }), extraModules: 0 });
    expect(bar).toEqual(["used", "used", "free", "free", "locked", "locked", "locked", "locked", "locked", "locked"]);
  });

  it("fills field effects in as used", () => {
    const bar = slotBar({ level: 6, modules: packFit({ ...EMPTY_FIT, radius: 1 }), extraModules: fieldEffectBit("siphon") });
    expect(bar.filter((c) => c === "used").length).toBe(4);
  });
});

describe("fieldEffectRows", () => {
  const radius = packFit({ ...EMPTY_FIT, radius: 1 });
  const lv = (over: Record<number, number>) => (type: number) => over[type] ?? 0;

  it("lists all eight with their slots", () => {
    const rows = fieldEffectRows(base({ level: 10, modules: radius }), lv({}));
    expect(rows.map((r) => r.fx)).toEqual(["habitat", "siphon", "staging", "breach", "bunker", "shield", "accelerator", "interdictor"]);
    expect(rows.find((r) => r.fx === "habitat")!.slots).toBe(2);
    expect(rows.find((r) => r.fx === "siphon")!.slots).toBe(3);
  });

  it("sends an unbought one to the tech tree", () => {
    const r = fieldEffectRows(base({ level: 10, modules: radius }), lv({}))[0];
    expect(r.reason).toEqual({ kind: "unlock" });
    expect(r.enabled).toBe(false);
  });

  it("needs a Radius step", () => {
    const r = fieldEffectRows(base({ level: 10, modules: 0 }), lv({ [TECH_TYPE.habitat]: 1 }))[0];
    expect(r.reason).toEqual({ kind: "radius" });
  });

  it("counts slots, then offers the build, then shows it built", () => {
    const tight = fieldEffectRows(base({ level: 2, modules: radius }), lv({ [TECH_TYPE.habitat]: 1 }))[0];
    expect(tight.reason).toEqual({ kind: "slots", missing: 1, targetLevel: 3 });
    const ok = fieldEffectRows(base({ level: 3, modules: radius }), lv({ [TECH_TYPE.habitat]: 1 }))[0];
    expect(ok.enabled).toBe(true);
    const built = fieldEffectRows(
      base({ level: 3, modules: radius, extraModules: fieldEffectBit("habitat") }),
      lv({ [TECH_TYPE.habitat]: 1 }),
    )[0];
    expect(built.built).toBe(true);
    expect(built.reason).toEqual({ kind: "built" });
  });

  it("needs a supplied base", () => {
    const r = fieldEffectRows(base({ level: 3, modules: radius, supplied: false }), lv({ [TECH_TYPE.habitat]: 1 }))[0];
    expect(r.reason).toEqual({ kind: "supply" });
  });

  it("makes the Build ring live, also when a step waits on the tree", () => {
    expect(canBuildAny(base({ level: 3, modules: 0, open: EMPTY_FIT }))).toBe(true);
    // Everything open, the lines all one step in, and no slot left: dim.
    const full = base({ level: 4, modules: packFit({ energy: 1, radius: 1, launch: 1, defence: 1 }) });
    expect(canBuildAny(full)).toBe(false);
    expect(canBuildAny(full, lv({ [TECH_TYPE.habitat]: 1 }))).toBe(false);
    // Two more slots: a step or the Habitat fits again.
    expect(canBuildAny({ ...full, level: 6 }, lv({ [TECH_TYPE.habitat]: 1 }))).toBe(true);
  });
});

describe("inactiveStep", () => {
  it("names the gate a built step sits above", () => {
    const rows = buildMenuRows(base({ level: 10, modules: packFit({ ...EMPTY_FIT, defence: 2 }), open: { ...EMPTY_FIT, defence: 1 } }));
    expect(inactiveStep(row(rows, "defence"), { ...EMPTY_FIT, defence: 1 })).toEqual({ tech: TECH_TYPE.toughness, level: 20 });
    expect(inactiveStep(row(rows, "defence"), { ...EMPTY_FIT, defence: 2 })).toBeNull();
    expect(inactiveStep(row(rows, "energy"), EMPTY_FIT)).toBeNull();
  });
});
