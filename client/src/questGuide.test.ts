import { describe, expect, it } from "vitest";

import {
  QUEST_CONQUER_PLANET,
  QUEST_CONQUER_SUN,
  QUEST_EXPAND,
  QUEST_GATHER,
  QUEST_UPGRADE_PLANET,
} from "./constants.js";
import { questTarget, type GuideBody } from "./questGuide.js";

let nextId = 1n;
function body(
  kind: GuideBody["kind"],
  owner: GuideBody["owner"],
  x: number,
  y: number,
  probes = 1,
): GuideBody {
  return { kind, owner, x, y, probes, id: nextId++ };
}

const home = body("planet", "mine", 0, 0, 10);

describe("questTarget", () => {
  it("marks nothing for a player with no planet in view", () => {
    expect(questTarget(QUEST_CONQUER_PLANET, [body("planet", "neutral", 1, 0)])).toBeNull();
  });

  it.each([QUEST_CONQUER_PLANET, QUEST_EXPAND])("marks the nearest neutral planet for quest %i", (kind) => {
    const near = body("planet", "neutral", 2, 0);
    const far = body("planet", "neutral", 5, 0);
    const enemy = body("planet", "other", 1, 0);
    expect(questTarget(kind, [home, far, enemy, near])?.target).toBe(near);
  });

  it("measures from the nearest owned planet, not the home planet alone", () => {
    const outpost = body("planet", "mine", 10, 0);
    const byOutpost = body("planet", "neutral", 11, 0);
    const byHome = body("planet", "neutral", 3, 0);
    expect(questTarget(QUEST_EXPAND, [home, outpost, byHome, byOutpost])?.target).toBe(byOutpost);
  });

  it("breaks a distance tie towards the weaker neutral", () => {
    const strong = body("planet", "neutral", 2, 0, 5);
    const weak = body("planet", "neutral", -2, 0, 1);
    expect(questTarget(QUEST_CONQUER_PLANET, [home, strong, weak])?.target).toBe(weak);
  });

  it("gathers from the second strongest planet onto the strongest", () => {
    const small = body("planet", "mine", 1, 0, 3);
    const mid = body("planet", "mine", 2, 0, 7);
    expect(questTarget(QUEST_GATHER, [small, home, mid])).toEqual({ target: home, source: mid });
  });

  it("has nothing to gather with a single planet", () => {
    expect(questTarget(QUEST_GATHER, [home])).toBeNull();
  });

  it("prefers a neutral sun to a nearer held one", () => {
    const held = body("sun", "other", 1, 0);
    const neutral = body("sun", "neutral", 4, 0);
    expect(questTarget(QUEST_CONQUER_SUN, [home, held, neutral])?.target).toBe(neutral);
    expect(questTarget(QUEST_CONQUER_SUN, [home, held])?.target).toBe(held);
  });

  it("never marks the player's own sun", () => {
    expect(questTarget(QUEST_CONQUER_SUN, [home, body("sun", "mine", 1, 0)])).toBeNull();
  });

  it("leaves the upgrade quest and a finished tutorial unmarked", () => {
    const bodies = [home, body("planet", "neutral", 1, 0)];
    expect(questTarget(QUEST_UPGRADE_PLANET, bodies)).toBeNull();
    expect(questTarget(undefined, bodies)).toBeNull();
  });
});
