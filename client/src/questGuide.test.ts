import { describe, expect, it } from "vitest";

import {
  QUEST_CONQUER_PLANET,
  QUEST_CONQUER_RIM,
  QUEST_CONQUER_SUN,
  QUEST_EXPAND,
  QUEST_GATHER,
  QUEST_MULTI_SEND,
  QUEST_RESEARCH,
  QUEST_TAKE_RIM,
  QUEST_UPGRADE_PLANET,
} from "./constants.js";
import { edgeArrow, fitView, questTarget, type GuideBody } from "./questGuide.js";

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

  it.each([QUEST_CONQUER_PLANET, QUEST_TAKE_RIM, QUEST_EXPAND, QUEST_CONQUER_RIM])("marks the nearest neutral planet for quest %i", (kind) => {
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

  it("sends from the player's planet nearest the target, so the first quest shows which is theirs", () => {
    const outpost = body("planet", "mine", 10, 0);
    const byOutpost = body("planet", "neutral", 11, 0);
    expect(questTarget(QUEST_CONQUER_PLANET, [home, outpost, byOutpost])?.source).toBe(outpost);
    expect(questTarget(QUEST_CONQUER_PLANET, [home, body("planet", "neutral", 2, 0)])?.source).toBe(home);
  });

  it("breaks a distance tie towards the weaker neutral", () => {
    const strong = body("planet", "neutral", 2, 0, 5);
    const weak = body("planet", "neutral", -2, 0, 1);
    expect(questTarget(QUEST_CONQUER_PLANET, [home, strong, weak])?.target).toBe(weak);
  });

  it("supplies a small frontier garrison from the interior instead of feeding the largest garrison", () => {
    const frontier = body("planet", "mine", 3, 0, 1);
    const neutral = body("planet", "neutral", 4, 0, 2);
    expect(questTarget(QUEST_GATHER, [home, frontier, neutral])).toEqual({ target: frontier, source: home });
  });

  it("does not mark an empty source or invent a frontier when no neutral is visible", () => {
    const empty = body("planet", "mine", 0, 0, 0);
    const frontier = body("planet", "mine", 3, 0, 1);
    const neutral = body("planet", "neutral", 4, 0, 2);
    expect(questTarget(QUEST_GATHER, [empty, frontier, neutral])).toBeNull();
    expect(questTarget(QUEST_GATHER, [home, frontier])).toBeNull();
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

  it("leaves the quests with no body to aim at, and a finished tutorial, unmarked", () => {
    const bodies = [home, body("planet", "neutral", 1, 0)];
    for (const kind of [QUEST_MULTI_SEND, QUEST_RESEARCH, QUEST_UPGRADE_PLANET]) {
      expect(questTarget(kind, bodies)).toBeNull();
    }
    expect(questTarget(undefined, bodies)).toBeNull();
  });
});

describe("edgeArrow", () => {
  const view = { left: -200, right: 200, top: -400, bottom: 400 };
  const inset = { side: 20, bottom: 100 };

  it("draws nothing for a target already on screen", () => {
    expect(edgeArrow(view, { x: 150, y: -300 }, inset)).toBeNull();
  });

  it("pins a target off to the right to the right edge, pointing right", () => {
    const a = edgeArrow(view, { x: 600, y: 0 }, inset)!;
    expect(a.x).toBeCloseTo(180);
    expect(a.y).toBeCloseTo(0);
    expect(a.angle).toBeCloseTo(0);
  });

  it("keeps clear of the bottom, where the quest card sits", () => {
    const a = edgeArrow(view, { x: 0, y: 2000 }, inset)!;
    expect(a.y).toBeCloseTo(300);
    expect(a.angle).toBeCloseTo(Math.PI / 2);
  });

  it("follows the diagonal to whichever side it meets first", () => {
    const a = edgeArrow(view, { x: 1000, y: -1000 }, inset)!;
    expect(a.x).toBeCloseTo(180);
    expect(a.y).toBeCloseTo(-180);
  });
});

describe("fitView", () => {
  const phone = { width: 390, height: 844, bottomReserve: 300 };

  it("keeps the default zoom when both bodies already fit", () => {
    const v = fitView({ x: 0, y: 0 }, { x: 120, y: 0 }, phone, 60, 0.15, 1);
    expect(v.zoom).toBe(1);
    expect(v.x).toBe(60);
  });

  it("zooms out until a target five cells sideways is on screen", () => {
    const v = fitView({ x: 0, y: 0 }, { x: 600, y: 0 }, phone, 60, 0.15, 1);
    expect(v.zoom).toBeCloseTo((390 - 120) / 600);
    expect(600 * v.zoom).toBeLessThanOrEqual(390 - 120);
  });

  it("never zooms out past the point where a drag stops launching", () => {
    expect(fitView({ x: 0, y: 0 }, { x: 99999, y: 0 }, phone, 60, 0.15, 1).zoom).toBe(0.15);
  });

  it("lifts the pair above the covered bottom of the screen", () => {
    const v = fitView({ x: 0, y: 0 }, { x: 0, y: 0 }, phone, 60, 0.15, 1);
    // Centre of the uncovered area is 150 px above the screen centre at zoom 1.
    expect(v.y).toBeCloseTo(150);
  });
});

describe("fitView with a HUD at the top", () => {
  it("centres the pair in the band between the top and bottom reserves", () => {
    const view = fitView({ x: 0, y: 0 }, { x: 0, y: 100 }, { width: 400, height: 800, topReserve: 120, bottomReserve: 200 }, 40, 0.1, 1);
    // Usable band 120..600, centre 360; the screen centre is 400, so the pair sits 40 px
    // above it, which at zoom 1 is the pair's midpoint (50) plus 40.
    expect(view.zoom).toBe(1);
    expect(view.y).toBeCloseTo(90);
  });
});
