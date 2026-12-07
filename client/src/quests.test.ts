import { describe, expect, it } from "vitest";
import { QUESTS, questMeter, questProgress } from "./quests";
import { QUEST_EXPAND_PLANET_COUNT, upgradeCost } from "./constants";

const byKey = (key: string) => QUESTS.find((q) => q.key === key)!;

describe("questMeter", () => {
  it("counts planets for Expand, capped at the goal", () => {
    expect(questMeter(byKey("expand"), { planets: 3, maxGarrison: 0 })).toEqual({ have: 3, need: QUEST_EXPAND_PLANET_COUNT });
    expect(questMeter(byKey("expand"), { planets: 99, maxGarrison: 0 })!.have).toBe(QUEST_EXPAND_PLANET_COUNT);
  });

  it("counts the best garrison against the first upgrade for Upgrade a Planet", () => {
    expect(questMeter(byKey("upgradePlanet"), { planets: 4, maxGarrison: 19 })).toEqual({ have: 19, need: upgradeCost(1) });
  });

  it("has nothing to count for single-action quests", () => {
    for (const key of ["conquerPlanet", "gather", "conquerSun"]) {
      expect(questMeter(byKey(key), { planets: 1, maxGarrison: 10 })).toBeNull();
    }
  });
});

describe("questProgress", () => {
  it("starts at the first quest and ends with the tutorial done", () => {
    expect(questProgress([]).current?.key).toBe("conquerPlanet");
    expect(questProgress(QUESTS.map((q) => q.kind)).tutorialDone).toBe(true);
  });
});
