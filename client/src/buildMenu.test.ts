import { describe, it, expect } from "vitest";
import { buildMenuRows, canBuildAny, slotBar } from "./targeting";
import { LEGACY_MODULES, packFit, EMPTY_FIT } from "./baseModules";

const row = (rows: ReturnType<typeof buildMenuRows>, line: string) => rows.find((r) => r.line === line)!;

describe("buildMenuRows", () => {
  it("lists the four lines in order", () => {
    const rows = buildMenuRows({ level: 1, modules: 0, supplied: true });
    expect(rows.map((r) => r.line)).toEqual(["energy", "radius", "launch", "defence"]);
  });

  it("offers Build on an empty line and Upgrade further up", () => {
    const rows = buildMenuRows({ level: 4, modules: packFit({ ...EMPTY_FIT, energy: 1 }), supplied: true });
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

  it("marks a line Complete at its end", () => {
    const rows = buildMenuRows({ level: 10, modules: packFit({ ...EMPTY_FIT, energy: 3 }), supplied: true });
    const energy = row(rows, "energy");
    expect(energy.action).toBe("complete");
    expect(energy.next).toBeNull();
    expect(energy.enabled).toBe(false);
    expect(energy.reason).toBeNull();
  });

  it("names the level that would make room", () => {
    // Level 4 with a Generator (2) and an Array (2) is full; a Reactor needs 2 more.
    const rows = buildMenuRows({
      level: 4,
      modules: packFit({ ...EMPTY_FIT, energy: 2, radius: 2 }),
      supplied: true,
    });
    expect(row(rows, "energy").reason).toEqual({ kind: "slots", missing: 2, targetLevel: 6 });
    expect(row(rows, "launch").reason).toEqual({ kind: "slots", missing: 3, targetLevel: 7 });
  });

  it("says when no level could make room", () => {
    const rows = buildMenuRows({
      level: 10,
      modules: packFit({ energy: 3, radius: 3, launch: 1, defence: 0 }),
      supplied: true,
    });
    expect(row(rows, "defence").reason).toEqual({ kind: "full", missing: 2 });
    expect(canBuildAny({ level: 10, modules: packFit({ energy: 3, radius: 3, launch: 1, defence: 0 }), supplied: true })).toBe(false);
  });

  it("asks for supply only on the launch line", () => {
    const rows = buildMenuRows({ level: 5, modules: 0, supplied: false });
    expect(row(rows, "launch").reason).toEqual({ kind: "supply" });
    expect(row(rows, "energy").enabled).toBe(true);
  });

  it("treats a legacy base as empty", () => {
    const rows = buildMenuRows({ level: 3, modules: LEGACY_MODULES, supplied: true });
    for (const r of rows) expect(r.current).toBe(0);
    expect(row(rows, "launch").enabled).toBe(true);
  });
});

describe("slotBar", () => {
  it("shows used, free and locked cells", () => {
    const bar = slotBar({ level: 4, modules: packFit({ ...EMPTY_FIT, energy: 2 }) });
    expect(bar).toEqual(["used", "used", "free", "free", "locked", "locked", "locked", "locked", "locked", "locked"]);
  });
});
