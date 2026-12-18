import { describe, it, expect } from "vitest";
import { defendQuote, holdAgainst, holdsWith, type DefendedPlanet, type InboundSwarm } from "./defendSend";
import { TECH_TOUGHNESS_PER_LEVEL } from "./balance.generated";

/** What Toughness 100 refunds of a 600-probe loss. */
const REFUND_600 = Math.round(600 * TECH_TOUGHNESS_PER_LEVEL * 100);

const MIN = 60_000;

/** A level-1-ish planet that makes 10 probes a minute, last ticked at t = 0. */
const planet = (over: Partial<DefendedPlanet> = {}): DefendedPlanet => ({
  probes: 100,
  lastTickMs: 0,
  intervalMs: MIN,
  rate: 10,
  defenseLevel: 0,
  toughnessLevel: 0,
  ...over,
});

const hostile = (arrivalMs: number, arriving: number, assaultLevel = 0): InboundSwarm =>
  ({ arrivalMs, arriving, hostile: true, assaultLevel });
const friendly = (arrivalMs: number, arriving: number): InboundSwarm =>
  ({ arrivalMs, arriving, hostile: false, assaultLevel: 0 });

describe("holdAgainst", () => {
  it("is a plain subtraction without tech, and a tie holds", () => {
    expect(holdAgainst(100, 40, 0, 0, 0)).toBe(60);
    expect(holdAgainst(100, 100, 0, 0, 0)).toBe(0);
    expect(holdAgainst(100, 101, 0, 0, 0)).toBeNull();
  });

  it("refunds part of the loss on a hold with Toughness", () => {
    // Garrison 1000, Toughness 100, against 600: 400 survive and part of the 600 comes back.
    expect(holdAgainst(1000, 600, 0, 100, 0)).toBe(400 + REFUND_600);
  });
  it("applies the field effects of the fight", () => {
    // A Breach halving the defence: 100 counts as 50, so 40 leaves 10 effective, 20 real.
    expect(holdAgainst(100, 40, 0, 0, 0, { attack: 1, defence: 0.5 })).toBe(20);
    expect(holdAgainst(100, 51, 0, 0, 0, { attack: 1, defence: 0.5 })).toBeNull();
    // Staging doubling the attack.
    expect(holdAgainst(100, 51, 0, 0, 0, { attack: 2, defence: 1 })).toBeNull();
  });
});

describe("holdsWith", () => {
  it("counts production up to each landing", () => {
    // 100 + 5 minutes of 10 = 150 at the landing.
    expect(holdsWith(planet(), [hostile(5 * MIN, 150)], 0, 0)).toBe(true);
    expect(holdsWith(planet(), [hostile(5 * MIN, 151)], 0, 0)).toBe(false);
  });

  it("does not count a partial interval", () => {
    expect(holdsWith(planet(), [hostile(5 * MIN - 1, 141)], 0, 0)).toBe(false);
  });

  it("lands the reinforcement only if it arrives first", () => {
    expect(holdsWith(planet(), [hostile(MIN, 200)], 100, MIN - 1)).toBe(true);
    expect(holdsWith(planet(), [hostile(MIN, 200)], 100, MIN + 1)).toBe(false);
  });

  it("puts a hostile landing first when both land in the same millisecond", () => {
    expect(holdsWith(planet(), [hostile(MIN, 200)], 100, MIN)).toBe(false);
  });

  it("counts friendly swarms already in flight", () => {
    expect(holdsWith(planet(), [friendly(10, 100), hostile(MIN, 200)], 0, 0)).toBe(true);
  });
});

describe("defendQuote", () => {
  it("has nothing to say without a hostile swarm", () => {
    expect(defendQuote(planet(), [friendly(MIN, 5)], 0)).toEqual({ kind: "none" });
    expect(defendQuote(planet(), [], 0)).toEqual({ kind: "none" });
  });

  it("says the planet holds when it does", () => {
    expect(defendQuote(planet(), [hostile(MIN, 50)], 0)).toEqual({ kind: "holds" });
  });

  it("asks for exactly the shortfall, a tie being a hold", () => {
    // 110 at the landing against 300: 190 more makes it a tie, which holds.
    expect(defendQuote(planet(), [hostile(MIN, 300)], 0)).toEqual({ kind: "need", arriving: 190, close: false });
  });

  it("is too late when the planet falls before the help lands", () => {
    expect(defendQuote(planet(), [hostile(MIN, 300)], 2 * MIN)).toEqual({ kind: "tooLate" });
  });

  it("can land between two attacks when the first one is held anyway", () => {
    // Holds the first (110 vs 50, 60 left), then needs 60 + 10 + x >= 300 at the second.
    expect(defendQuote(planet(), [hostile(MIN, 50), hostile(3 * MIN, 300)], 2 * MIN))
      .toEqual({ kind: "need", arriving: 220, close: false });
  });

  it("accounts for every landing, not their sum, under Toughness", () => {
    // 700 + x holds the first 600 and gets part of it back, so it meets the second with
    // 100 + x + the refund. A summed view would ask for 500; the refund makes it less.
    const p = planet({ probes: 700, rate: 0, toughnessLevel: 100 });
    const swarms = [hostile(MIN, 600), hostile(2 * MIN, 600)];
    expect(defendQuote(p, swarms, 0)).toEqual({ kind: "need", arriving: 500 - REFUND_600, close: false });
  });

  it("still quotes an attack inside the landing window when the earliest landing beats it", () => {
    // Landing at 20 s beats the attack at 21 s; landing at 23 s would not. That is quoted,
    // and flagged as close, rather than turning the whole quote into a refusal.
    expect(defendQuote(planet(), [hostile(21_000, 300)], 20_000, 23_000)).toEqual({ kind: "need", arriving: 200, close: true });
  });

  it("is too late only when even the earliest landing is", () => {
    expect(defendQuote(planet(), [hostile(19_000, 300)], 20_000, 23_000)).toEqual({ kind: "tooLate" });
  });

  it("holds whichever side of an attack in the window the reinforcement lands on", () => {
    const p = planet({ probes: 1234, defenseLevel: 37, toughnessLevel: 12 });
    const swarms = [hostile(21_000, 400, 50), hostile(3 * MIN, 1700, 100)];
    const q = defendQuote(p, swarms, 20_000, 23_000);
    expect(q.kind).toBe("need");
    if (q.kind !== "need") return;
    for (const at of [20_000, 21_000, 23_000]) expect(holdsWith(p, swarms, q.arriving, at), `landing at ${at}`).toBe(true);
    const short = [20_000, 21_000, 23_000].some((at) => !holdsWith(p, swarms, q.arriving - 1, at));
    expect(short, "one probe fewer holds in every order").toBe(true);
  });

  it("is the smallest send that holds, with Defense and Assault in play", () => {
    const p = planet({ probes: 1234, defenseLevel: 37, toughnessLevel: 12 });
    const swarms = [hostile(MIN, 900, 50), friendly(2 * MIN, 77), hostile(3 * MIN, 1700, 100)];
    const q = defendQuote(p, swarms, 30_000);
    expect(q.kind).toBe("need");
    if (q.kind !== "need") return;
    expect(holdsWith(p, swarms, q.arriving, 30_000)).toBe(true);
    expect(holdsWith(p, swarms, q.arriving - 1, 30_000)).toBe(false);
  });
});

describe("defendQuote with field effects", () => {
  it("prices a Breach on the planet into the amount", () => {
    // No production; 100 against 100 at half defence needs 199 in the garrison, 99 more.
    const p = planet({ rate: 0 });
    const breached: InboundSwarm = { ...hostile(MIN, 100), fields: { attack: 1, defence: 0.5 } };
    expect(defendQuote(p, [breached], 0)).toEqual({ kind: "need", arriving: 99, close: false });
  });
});
