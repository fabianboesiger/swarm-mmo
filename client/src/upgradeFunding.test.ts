import { describe, expect, it } from "vitest";

import { MAX_LEVEL, PRODUCTION_INTERVAL_MS, productionPerTick, upgradeCost, upgradeCostAtTerraforming } from "./constants";
import { arrivingToFundNextLevel, projectPlanetGrowth, type PlanetGrowth } from "./upgradeFunding";

const MINUTE = PRODUCTION_INTERVAL_MS;

/** A planet on auto, priced and paced the way an undiscounted one out in the open is. */
function growth(over: Partial<PlanetGrowth> = {}): PlanetGrowth {
  return {
    level: 1,
    probes: 0,
    elapsedMs: 0,
    intervalMs: PRODUCTION_INTERVAL_MS,
    rateAtLevel: productionPerTick,
    costAtLevel: upgradeCost,
    autoUpgrade: true,
    ...over,
  };
}

describe("projectPlanetGrowth", () => {
  it("only produces when nothing is automating the planet", () => {
    // 600 probes is enough for two levels, and without a row nobody spends them.
    const g = growth({ level: 1, probes: 600, autoUpgrade: false, elapsedMs: 10 * MINUTE });
    expect(projectPlanetGrowth(g)).toEqual({ level: 1, probes: 610 });
  });

  it("buys a level the moment production covers it, then produces at the NEW rate", () => {
    // Level 1 costs 100 and makes 1/min, so the level lands at minute 100 with 0 left. From
    // there it is level 2 at 2/min: fifty more minutes is 100 probes, not 50.
    expect(projectPlanetGrowth(growth({ elapsedMs: 100 * MINUTE }))).toEqual({ level: 2, probes: 0 });
    expect(projectPlanetGrowth(growth({ elapsedMs: 150 * MINUTE }))).toEqual({ level: 2, probes: 100 });
  });

  it("does not buy a level that becomes affordable one tick after arrival", () => {
    expect(projectPlanetGrowth(growth({ elapsedMs: 99 * MINUTE }))).toEqual({ level: 1, probes: 99 });
  });

  it("buys a level that becomes affordable exactly at arrival", () => {
    // The server adds an arriving swarm and THEN reschedules, so a level already payable at
    // arrival is spent before our payload is weighed. Pins the `>` in the loop.
    expect(projectPlanetGrowth(growth({ probes: 100, elapsedMs: 0 }))).toEqual({ level: 2, probes: 0 });
  });

  it("carries the sub-interval remainder past a level-up", () => {
    // 100 minutes buys the level; the extra 30 s is neither lost nor promoted to a tick.
    const g = growth({ elapsedMs: 100 * MINUTE + 30_000 });
    expect(projectPlanetGrowth(g)).toEqual({ level: 2, probes: 0 });
    // Half a minute later the same window has completed the tick.
    expect(projectPlanetGrowth(growth({ elapsedMs: 101 * MINUTE }))).toEqual({ level: 2, probes: 2 });
  });

  it("buys several levels at once when the cached row is behind", () => {
    // 600 probes covers level 1 (100) and level 2 (400) and stops: level 3 wants 900.
    expect(projectPlanetGrowth(growth({ probes: 600 }))).toEqual({ level: 3, probes: 100 });
  });

  it("crosses two level-ups on a long enough flight", () => {
    // Level 1 at minute 100, then 400 probes at 2/min is another 200 minutes.
    expect(projectPlanetGrowth(growth({ elapsedMs: 300 * MINUTE }))).toEqual({ level: 3, probes: 0 });
  });

  it("stops at MAX_LEVEL and banks the surplus", () => {
    const g = growth({ level: MAX_LEVEL - 1, probes: upgradeCost(MAX_LEVEL - 1), elapsedMs: 10 * MINUTE });
    expect(projectPlanetGrowth(g)).toEqual({ level: MAX_LEVEL, probes: 10 * MAX_LEVEL });
  });

  it("buys nothing on a body that produces nothing", () => {
    // Nothing in the game produces at rate 0 any more, but the guard is what keeps the
    // loop from spinning if a rate-0 body ever reaches it.
    const g = growth({ probes: 5, rateAtLevel: () => 0, elapsedMs: 10_000 * MINUTE });
    expect(projectPlanetGrowth(g)).toEqual({ level: 1, probes: 5 });
  });

  it("prices each level through the ladder, so a Terraforming discount moves with the level", () => {
    // A discount that is constant in percent is not constant in probes: at 100 levels of
    // Terraforming, level 1 costs 75 rather than 100 and level 2 costs 300 rather than 400.
    const discounted = (level: number) => upgradeCostAtTerraforming(upgradeCost(level), 100);
    expect(discounted(1)).toBe(75);
    expect(discounted(2)).toBe(300);
    const g = growth({ costAtLevel: discounted, elapsedMs: 75 * MINUTE });
    expect(projectPlanetGrowth(g)).toEqual({ level: 2, probes: 0 });
  });

  it("treats a zero-length window as the row it was handed", () => {
    const g = growth({ level: 4, probes: 17, elapsedMs: 0 });
    expect(projectPlanetGrowth(g)).toEqual({ level: 4, probes: 17 });
  });
});

describe("arrivingToFundNextLevel", () => {
  it("is the deficit at the level it is given", () => {
    expect(arrivingToFundNextLevel(3, 800, upgradeCost)).toBe(100);
    expect(arrivingToFundNextLevel(3, 0, upgradeCost)).toBe(900);
  });

  it("is null when the planet already covers the level", () => {
    expect(arrivingToFundNextLevel(3, 900, upgradeCost)).toBeNull();
    expect(arrivingToFundNextLevel(3, 5000, upgradeCost)).toBeNull();
  });

  it("is null at MAX_LEVEL, which has no next level to fund", () => {
    // upgradeCost(MAX_LEVEL) is 10,000 rather than 0, so the level guard is load-bearing.
    expect(upgradeCost(MAX_LEVEL)).toBeGreaterThan(0);
    expect(arrivingToFundNextLevel(MAX_LEVEL, 0, upgradeCost)).toBeNull();
  });

  it("follows the ladder it is given", () => {
    const discounted = (level: number) => upgradeCostAtTerraforming(upgradeCost(level), 100);
    expect(arrivingToFundNextLevel(3, 0, discounted)).toBe(675);
  });
});

describe("the two together", () => {
  // The property the whole quote rests on: a payload of exactly this many arriving probes
  // lands on a planet that then affords its level, and one probe less does not.
  it("funds the next level exactly, at every level, garrison and flight time", () => {
    for (const level of [1, 2, 3, 5, 9]) {
      for (const probes of [0, 1, 37, 99, 400, 899]) {
        for (const minutes of [0, 1, 7, 60, 100, 250]) {
          const g = growth({ level, probes, elapsedMs: minutes * MINUTE });
          const at = projectPlanetGrowth(g);
          const need = arrivingToFundNextLevel(at.level, at.probes, upgradeCost);
          if (need === null) {
            // Only ever because the climb reached the cap: with automation running, the
            // projection spends every level it can afford, so a positive deficit is
            // otherwise structural.
            expect(at.level).toBe(MAX_LEVEL);
            continue;
          }
          expect(need).toBeGreaterThan(0);
          expect(at.probes + need).toBe(upgradeCost(at.level));
          expect(at.probes + need - 1).toBeLessThan(upgradeCost(at.level));
        }
      }
    }
  });
});
