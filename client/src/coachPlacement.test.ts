import { describe, expect, it } from "vitest";
import { COACH_GAP, placeCoach } from "./coachPlacement";

const screen = { x: 0, y: 0, w: 400, h: 800 };
const card = { w: 300, h: 120 };

describe("placeCoach", () => {
  it("goes below a target near the top, pointer up", () => {
    const p = placeCoach({ x: 150, y: 50, w: 100, h: 40 }, card, screen);
    expect(p.arrow).toBe("top");
    expect(p.y).toBe(50 + 40 + COACH_GAP);
  });

  it("goes above a target near the bottom, pointer down", () => {
    const p = placeCoach({ x: 150, y: 740, w: 100, h: 40 }, card, screen);
    expect(p.arrow).toBe("bottom");
    expect(p.y + card.h).toBe(740 - COACH_GAP);
  });

  it("stays inside the screen and keeps the pointer on the target", () => {
    const p = placeCoach({ x: 360, y: 100, w: 30, h: 30 }, card, screen);
    expect(p.x + card.w).toBeLessThanOrEqual(screen.w - COACH_GAP);
    expect(p.x + p.arrowX).toBeGreaterThan(330);
  });

  it("moves above when below would hide the planet to avoid", () => {
    const source = { x: 150, y: 400, w: 100, h: 100 };
    const target = { x: 150, y: 520, w: 100, h: 100 };
    const p = placeCoach(source, card, screen, target);
    expect(p.arrow).toBe("bottom");
    expect(p.y + card.h).toBe(400 - COACH_GAP);
  });

  it("stays below when the planet to avoid is elsewhere", () => {
    const p = placeCoach({ x: 150, y: 400, w: 100, h: 100 }, card, screen, { x: 150, y: 200, w: 100, h: 100 });
    expect(p.arrow).toBe("top");
  });
});
