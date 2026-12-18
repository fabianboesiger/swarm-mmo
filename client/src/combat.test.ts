import { describe, expect, it } from "vitest";

import {
  arrivingToCapture,
  arrivingToCaptureAt,
  arrivingToCaptureBase,
  arrivingToCaptureBombard,
  assaultMultiplier,
  defenceMultiplier,
  effectiveDefence,
} from "./combat";
import { TECH_MULT_CAP_HI, TECH_MULT_CAP_LO } from "./balance.generated";

describe("effectiveDefence", () => {
  it("leaves the garrison alone at level 0", () => {
    expect(effectiveDefence(1000, 0)).toBe(1000);
  });

  it("counts it x1.25 at level 100, the figure the tech table shows", () => {
    expect(effectiveDefence(1000, 100)).toBe(1250);
  });

  it("rounds half away from zero, matching Rust's f64::round", () => {
    // 20 · 1.025 = 20.5. Rust rounds to 21; Math.round agrees for positive values, and a
    // garrison is never negative.
    expect(effectiveDefence(20, 10)).toBe(21);
  });

  it("keeps the multiplier in step with the Defense tech's own wording", () => {
    // TechPanel prints (1 + 0.0025·level).toFixed(3) as the player-facing number.
    expect(defenceMultiplier(37)).toBeCloseTo(1.0925, 10);
  });

  it("caps tech times field effect at TECH_MULT_CAP_HI and TECH_MULT_CAP_LO", () => {
    // Defense 100 (x1.25) under a x2 Bunker stack would be x2.5; the cap holds it at 2.
    expect(defenceMultiplier(100, 2)).toBe(TECH_MULT_CAP_HI);
    expect(assaultMultiplier(0, 0.1)).toBe(TECH_MULT_CAP_LO);
    // Inside the band the two simply multiply.
    expect(assaultMultiplier(100, 1.2)).toBeCloseTo(1.5, 10);
  });
});

describe("arrivingToCapture", () => {
  // The server captures on `arriving > effective_def`, so the requirement is one more.
  // These mirror the Rust unit tests around resolve_combat / resolve_planet_combat.
  it("needs one probe against an empty garrison", () => {
    expect(arrivingToCapture(0, 0)).toBe(1);
  });

  it("needs one more than an undefended garrison", () => {
    expect(arrivingToCapture(5, 0)).toBe(6);
  });

  it("beats a tie, which the server gives to the defender", () => {
    // 5 v 5 holds with 0 left, so 5 is not enough.
    expect(arrivingToCapture(5, 0)).toBeGreaterThan(5);
  });

  it("accounts for the defender's Defense", () => {
    expect(arrivingToCapture(100, 100)).toBe(126);
    // 100 · 1.0025 rounds back to 100, so one level of Defense changes nothing here.
    expect(arrivingToCapture(100, 1)).toBe(101);
  });

  it("accounts for the attacker's Assault", () => {
    // 100 defenders, Assault 100 (x1.25): 81 arriving weigh 101, which clears; 80 weigh
    // exactly 100, which ties and so holds.
    expect(arrivingToCapture(100, 0, 100)).toBe(81);
    // Both maxed cancels back to the undefended requirement.
    expect(arrivingToCapture(100, 100, 100)).toBe(101);
  });

  it("accounts for the field effects around the fight", () => {
    // A x2 Bunker over the garrison doubles what has to land; a x2 Staging behind the
    // attacker halves it; the two together cancel.
    expect(arrivingToCapture(100, 0, 0, { attack: 1, defence: 2 })).toBe(201);
    expect(arrivingToCapture(100, 0, 0, { attack: 2, defence: 1 })).toBe(51);
    expect(arrivingToCapture(100, 0, 0, { attack: 2, defence: 2 })).toBe(101);
  });

  it("applies field effects at a planet only, not at a comet", () => {
    const fields = { attack: 1, defence: 2 };
    expect(arrivingToCaptureAt("planet", 100, 0, 0, fields)).toBe(201);
    expect(arrivingToCaptureAt("comet", 100, 0, 0, fields)).toBe(101);
    expect(arrivingToCaptureAt("sun", 100, 100, 100, fields)).toBe(101);
  });

  it("names a send that really does capture, at every level", () => {
    // The whole promise of the dial. Both sides round, so the closed form can land a probe
    // either side of the boundary: this asserts the answer wins and the one below it does
    // not, which is the property the walk in `arrivingToCapture` exists to guarantee.
    for (const garrison of [0, 1, 7, 99, 100, 101, 1000]) {
      for (const assault of [0, 1, 2, 33, 99, 100]) {
        const need = arrivingToCapture(garrison, 0, assault);
        const weigh = (n: number) => Math.round(n * assaultMultiplier(assault));
        expect(weigh(need), `garrison ${garrison}, assault ${assault}`).toBeGreaterThan(garrison);
        if (need > 1) {
          expect(weigh(need - 1), `garrison ${garrison}, assault ${assault}`).toBeLessThanOrEqual(
            garrison,
          );
        }
      }
    }
  });
});

describe("base and Bombard captures", () => {
  it("scales a base garrison by its defence step and its owner's Ramparts", () => {
    expect(arrivingToCaptureBase(100, 100)).toBe(101);
    expect(arrivingToCaptureBase(100, 300)).toBe(301);
    // Ramparts 100 is x1.25 on top of the Fortress.
    expect(arrivingToCaptureBase(100, 300, 100)).toBe(376);
  });

  it("lets a base's Bombard cut what a sun takes", () => {
    expect(arrivingToCaptureBombard(100, 0)).toBe(101);
    // x1.25: 81 weigh 101.
    expect(arrivingToCaptureBombard(100, 100)).toBe(81);
  });
});
