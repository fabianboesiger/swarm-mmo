import { describe, expect, it } from "vitest";
import {
  LAYOUT,
  ROOT_KEY,
  TECH_TREE,
  bulkLevels,
  costBetween,
  edgeMet,
  fieldFacts,
  layoutTree,
  lockOf,
  minutesUntil,
  opensLater,
  stackedFieldMult,
  stepNodeKey,
  techNodeKey,
  techValue,
  treeNode,
} from "./techTreeModel";
import { TECH_COUNT, TECH_TYPE, NO_TECH, type TechLevels, TECH_KEYS } from "./techTree";
import { techStepCost } from "./constants";

const levels = (over: Partial<TechLevels>) => {
  const l: TechLevels = { ...NO_TECH, ...over };
  return (type: number) => l[TECH_KEYS[type]];
};

describe("the tree", () => {
  it("holds every tech and the twelve line steps under one root", () => {
    expect(TECH_TREE.size).toBe(TECH_COUNT + 12);
    const seen = new Set<string>();
    const walk = (k: string) => {
      seen.add(k);
      treeNode(k).children.forEach(walk);
    };
    walk(ROOT_KEY);
    expect(seen.size).toBe(TECH_TREE.size);
  });

  it("orders a chain's children as the mockup draws them", () => {
    const names = (k: string) => treeNode(k).children;
    expect(names(ROOT_KEY)).toEqual([
      techNodeKey(TECH_TYPE.conversion),
      techNodeKey(TECH_TYPE.assault),
      techNodeKey(TECH_TYPE.defense),
      techNodeKey(TECH_TYPE.velocity),
    ]);
    expect(names(techNodeKey(TECH_TYPE.conversion))).toEqual([
      stepNodeKey("energy", 1),
      techNodeKey(TECH_TYPE.terraforming),
    ]);
    expect(names(techNodeKey(TECH_TYPE.terraforming))).toEqual([
      stepNodeKey("energy", 2),
      techNodeKey(TECH_TYPE.habitat),
      techNodeKey(TECH_TYPE.refining),
    ]);
    expect(names(techNodeKey(TECH_TYPE.refining))).toEqual([
      stepNodeKey("energy", 3),
      techNodeKey(TECH_TYPE.siphon),
    ]);
  });

  it("gives line steps their gate levels", () => {
    expect(treeNode(stepNodeKey("defence", 1)).need).toBe(10);
    expect(treeNode(stepNodeKey("defence", 2)).need).toBe(20);
    expect(treeNode(stepNodeKey("defence", 3)).need).toBe(30);
    expect(treeNode(stepNodeKey("defence", 3)).parent).toBe(techNodeKey(TECH_TYPE.ramparts));
  });
});

describe("layoutTree", () => {
  const layout = layoutTree();

  it("places every node, each child one column right of its parent", () => {
    expect(layout.pos.size).toBe(TECH_TREE.size);
    for (const n of TECH_TREE.values()) {
      if (!n.parent) continue;
      expect(layout.pos.get(n.key)!.x - layout.pos.get(n.parent)!.x).toBe(LAYOUT.colW);
    }
  });

  it("never puts two nodes on the same spot", () => {
    const spots = new Set([...layout.pos.values()].map((p) => `${p.x},${p.y}`));
    expect(spots.size).toBe(layout.pos.size);
  });

  it("puts a parent between its first and last child", () => {
    for (const n of TECH_TREE.values()) {
      if (n.children.length === 0) continue;
      const ys = n.children.map((c) => layout.pos.get(c)!.y);
      const y = layout.pos.get(n.key)!.y;
      expect(y).toBeGreaterThanOrEqual(Math.min(...ys));
      expect(y).toBeLessThanOrEqual(Math.max(...ys));
    }
  });

  it("is big enough to hold every node", () => {
    for (const p of layout.pos.values()) {
      expect(p.x + LAYOUT.nodeW).toBeLessThanOrEqual(layout.width);
      expect(p.y + LAYOUT.nodeH).toBeLessThanOrEqual(layout.height);
    }
  });
});

describe("values", () => {
  it("prints multipliers, shares and hinderers", () => {
    expect(techValue(TECH_TYPE.construction, 100)).toBe("1.250x");
    expect(techValue(TECH_TYPE.salvage, 100)).toBe("25.0%");
    expect(techValue(TECH_TYPE.habitat, 100)).toBe("1.500x");
    expect(techValue(TECH_TYPE.siphon, 100)).toBe("0.667x");
  });

  it("stacks a helper to just under twice one base and a hinderer to its inverse", () => {
    expect(stackedFieldMult("habitat", 100, 1)).toBeCloseTo(1.5, 9);
    expect(stackedFieldMult("habitat", 100, 2)).toBeCloseTo(1.75, 9);
    expect(stackedFieldMult("habitat", 100, 3)).toBeCloseTo(1.875, 9);
    expect(stackedFieldMult("siphon", 100, 2)).toBeCloseTo(1 / 1.75, 9);
  });

  it("caps a helper with its probe tech at the combined cap", () => {
    const f = fieldFacts(TECH_TYPE.habitat, levels({ habitat: 100, construction: 100 }))!;
    expect(f.slots).toBe(2);
    expect(f.pair!.tech).toBe(TECH_TYPE.construction);
    expect(f.pair!.value).toBe(2);
    expect(f.pair!.capped).toBe(true);
    const low = fieldFacts(TECH_TYPE.habitat, levels({ habitat: 1 }))!;
    expect(low.pair!.capped).toBe(false);
  });

  it("quotes an unbought field effect at level 1, and a hinderer without a pair", () => {
    const f = fieldFacts(TECH_TYPE.shield, levels({}))!;
    expect(f.slots).toBe(3);
    expect(f.pair).toBeNull();
    expect(f.two).toBeCloseTo(stackedFieldMult("shield", 1, 2), 9);
  });
});

describe("the rail", () => {
  it("sums the step costs between two levels", () => {
    expect(costBetween(TECH_TYPE.construction, 0, 3)).toBe(
      techStepCost(TECH_TYPE.construction, 0) + techStepCost(TECH_TYPE.construction, 1) + techStepCost(TECH_TYPE.construction, 2),
    );
    expect(costBetween(TECH_TYPE.construction, 5, 5)).toBe(0);
  });

  it("buys five levels at a time, fewer near the maximum", () => {
    expect(bulkLevels(0)).toBe(5);
    expect(bulkLevels(97)).toBe(3);
    expect(bulkLevels(100)).toBe(0);
  });

  it("counts the minutes to an affordable level", () => {
    expect(minutesUntil(100, 30)).toBe(4);
    expect(minutesUntil(0, 0)).toBe(0);
    expect(minutesUntil(10, 0)).toBeNull();
  });

  it("names what a locked tech needs and what it costs to get there", () => {
    const salvage = treeNode(techNodeKey(TECH_TYPE.salvage));
    const lock = lockOf(salvage, levels({ assault: 15 }));
    expect(lock).toEqual({ tech: TECH_TYPE.assault, level: 20, energy: costBetween(TECH_TYPE.assault, 15, 20) });
    expect(lockOf(salvage, levels({ assault: 20 }))).toBeNull();
    // A tech already holding levels is never locked.
    expect(lockOf(salvage, levels({ salvage: 3 }))).toBeNull();
  });

  it("locks a line step until its gate tech reaches the level", () => {
    const step = treeNode(stepNodeKey("radius", 2));
    expect(lockOf(step, levels({ salvage: 19 }))?.level).toBe(20);
    expect(lockOf(step, levels({ salvage: 20 }))).toBeNull();
    expect(edgeMet(step, levels({ salvage: 20 }))).toBe(true);
  });

  it("lists the children a level does not open yet", () => {
    const later = opensLater(treeNode(techNodeKey(TECH_TYPE.terraforming)), levels({ terraforming: 25 }));
    expect(later.map((c) => c.key)).toEqual([techNodeKey(TECH_TYPE.habitat)]);
  });
});
