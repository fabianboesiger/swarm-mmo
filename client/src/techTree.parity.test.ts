// Pins the client's copy of the tech tree against the server's.
//
// The tree's edges are structure rather than a balance scalar, so `balance.json` cannot hold
// them and they exist twice: `tech_prerequisites` in server/spacetimedb/src/lib.rs and
// techTree.ts here. shared/fixtures/tech-tree.json is generated from the server's copy by
// `tech_tree_fixture_is_current`, so grafting a branch on one side fails this suite until
// the other follows.
import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";
import { TECH_BRANCHES, TECH_COUNT, TECH_KEYS, refundBlocker, techKind, techPrerequisites, unmetPrerequisite } from "./techTree";
import { techCostMult, techCumulativeCost, techStepCost } from "./constants";

interface TreeRow {
  type: number;
  name: string;
  kind: "probe" | "base" | "field";
  requires: { type: number; level: number }[];
  costMult: number;
  stepCostFrom0_1_9_99: number[];
  cumulativeAt1_10_50_100: number[];
}

const rows: TreeRow[] = JSON.parse(
  readFileSync(new URL("../../shared/fixtures/tech-tree.json", import.meta.url), "utf-8")
);

describe("tech tree parity with the server", () => {
  it("requires exactly what the server requires, for every upgrade", () => {
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(techPrerequisites(row.type), `prerequisites for ${row.name}`).toEqual(row.requires);
    }
  });

  it("blocks a refund on exactly the server's dependents", () => {
    // Same sweep as the server's `every_dependent_refund_blocker_finds_is_a_child_in_the_tree`,
    // read against the fixture's edges rather than the client's own.
    for (const parent of rows) {
      for (const child of rows) {
        const only = (t: number) => (t === child.type ? 1 : 0);
        const isChild = child.requires.some((r) => r.type === parent.type);
        expect(refundBlocker(parent.type, only), `${parent.name} under ${child.name}`).toBe(isChild ? child.type : null);
      }
    }
    // A level-0 child holds nothing open.
    expect(refundBlocker(rows[0].type, () => 0)).toBeNull();
  });

  it("has every tech the server has, under the same id", () => {
    expect(TECH_COUNT).toBe(rows.length);
    for (const row of rows) {
      expect(TECH_KEYS[row.type], `name of ${row.type}`).toBe(row.name.toLowerCase());
    }
  });

  it("gives every tech the server's kind", () => {
    for (const row of rows) expect(techKind(row.type), row.name).toBe(row.kind);
    expect(techKind(TECH_COUNT)).toBeNull();
  });

  it("prices every step and refunds every total as the server does", () => {
    // `tech_cumulative` takes the type, so every refund is at the tech's own multiplier.
    for (const row of rows) {
      expect(techCostMult(row.type), `multiplier ${row.name}`).toBe(row.costMult);
      expect([0, 1, 9, 99].map((l) => techStepCost(row.type, l)), `step ${row.name}`)
        .toEqual(row.stepCostFrom0_1_9_99);
      expect([1, 10, 50, 100].map((l) => techCumulativeCost(row.type, l)), `cumulative ${row.name}`)
        .toEqual(row.cumulativeAt1_10_50_100);
    }
  });

  it("groups every upgrade into exactly one branch", () => {
    // A tech missing from the branch table would simply not be drawn, which is a worse
    // failure than a wrong one: the panel would look complete.
    const grouped = TECH_BRANCHES.flatMap((b) => b.types).sort((a, b) => a - b);
    expect(grouped).toEqual(rows.map((r) => r.type).sort((a, b) => a - b));
    expect(new Set(grouped).size, "an upgrade appears in two branches").toBe(grouped.length);
  });

  it("never blocks an upgrade the player already has levels in", () => {
    // The rule that makes the tree safe to ship over live accounts, mirrored from
    // `unmet_tech_prerequisite`. Asserted at zero levels of everything, which is the state
    // that would block every gated tech if the level check were dropped.
    for (const row of rows) {
      expect(unmetPrerequisite(row.type, 1, () => 0), `${row.name} at level 1`).toBeNull();
      const expected = row.requires.length > 0 ? row.requires[0] : null;
      expect(unmetPrerequisite(row.type, 0, () => 0), `${row.name} at level 0`).toEqual(expected);
    }
  });
});
