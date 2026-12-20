import { describe, expect, it } from "vitest";
import { QUESTS, questMeter, questProgress, questReward, sumRewards } from "./quests";
import {
  QUEST_CONQUER_RIM_PLANET_COUNT,
  QUEST_CONQUER_SUN,
  QUEST_EXPAND_PLANET_COUNT,
  QUEST_TAKE_RIM_PLANET_COUNT,
  techStepCost,
  upgradeCost,
} from "./constants";
import { TECH_TYPE } from "./techTree";

const byKey = (key: string) => QUESTS.find((q) => q.key === key)!;

describe("questMeter", () => {
  it("counts planets for the planet-count quests, capped at the goal", () => {
    for (const [key, need] of [
      ["takeRim", QUEST_TAKE_RIM_PLANET_COUNT],
      ["expand", QUEST_EXPAND_PLANET_COUNT],
      ["conquerRim", QUEST_CONQUER_RIM_PLANET_COUNT],
    ] as const) {
      expect(questMeter(byKey(key), { planets: 3, maxGarrison: 0 })).toEqual({ have: 3, need });
      expect(questMeter(byKey(key), { planets: 100_000, maxGarrison: 0 })!.have).toBe(need);
    }
  });

  it("counts the best garrison against the first upgrade for Upgrade a Planet", () => {
    expect(questMeter(byKey("upgradePlanet"), { planets: 4, maxGarrison: 19 })).toEqual({ have: 19, need: upgradeCost(1) });
  });

  it("has nothing to count for single-action quests", () => {
    for (const key of ["conquerPlanet", "gather", "multiSend", "conquerSun", "research"]) {
      expect(questMeter(byKey(key), { planets: 1, maxGarrison: 10 })).toBeNull();
    }
  });
});

describe("questProgress", () => {
  it("starts at the first quest and ends with the tutorial done", () => {
    expect(questProgress([]).current?.key).toBe("conquerPlanet");
    expect(questProgress(QUESTS.map((q) => q.kind)).tutorialDone).toBe(true);
  });

  it("follows the expert's order: the rim before the sun, the upgrade last", () => {
    expect(QUESTS.map((q) => q.key)).toEqual([
      "conquerPlanet", "takeRim", "gather", "multiSend", "expand", "conquerSun", "research", "conquerRim", "upgradePlanet",
    ]);
  });
});

describe("questReward", () => {
  // Credits are a paid currency: the tutorial pays the same 50 in total as the five-quest one.
  it("pays fifty credits across the whole tutorial", () => {
    expect(sumRewards(QUESTS.map((q) => q.kind)).credits).toBe(50);
  });

  it("pays the sun quest the energy for Construction's first level", () => {
    expect(questReward(QUEST_CONQUER_SUN).energy).toBe(techStepCost(TECH_TYPE.construction, 0));
    for (const q of QUESTS) if (q.kind !== QUEST_CONQUER_SUN) expect(questReward(q.kind).energy).toBe(0);
  });

  it("pays nothing for a kind it does not know", () => {
    expect(questReward(99)).toEqual({ credits: 0, probes: 0, energy: 0 });
  });
});
