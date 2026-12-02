import { describe, expect, it } from "vitest";
import { lateFunnelEvents } from "./funnelBackfill";
import { QUEST_CONQUER_PLANET, QUEST_CONQUER_SUN, QUEST_EXPAND, QUEST_GATHER, QUEST_UPGRADE_PLANET } from "./constants";

const none = () => false;

describe("lateFunnelEvents", () => {
  it("reports the capture and every quest that arrived as history, in funnel order", () => {
    expect(lateFunnelEvents([QUEST_EXPAND, QUEST_CONQUER_PLANET], true, none)).toEqual([
      "first_capture",
      "quest_conquerPlanet",
      "quest_expand",
    ]);
  });

  it("skips what this browser already sent live", () => {
    const sent = new Set(["first_capture", "quest_conquerPlanet"]);
    expect(lateFunnelEvents([QUEST_CONQUER_PLANET, QUEST_EXPAND], true, (e) => sent.has(e))).toEqual([
      "quest_expand",
    ]);
  });

  it("adds tutorial_complete once every quest is done", () => {
    const all = [QUEST_CONQUER_PLANET, QUEST_EXPAND, QUEST_GATHER, QUEST_UPGRADE_PLANET, QUEST_CONQUER_SUN];
    expect(lateFunnelEvents(all, true, none).at(-1)).toBe("tutorial_complete");
  });

  it("reports nothing for a browser that did not start the tutorial", () => {
    expect(lateFunnelEvents([QUEST_CONQUER_PLANET], false, none)).toEqual([]);
  });

  it("reports nothing after a skip, which records quests nobody played", () => {
    expect(lateFunnelEvents([QUEST_CONQUER_PLANET, QUEST_EXPAND], true, (e) => e === "tutorial_skipped")).toEqual([]);
  });
});
