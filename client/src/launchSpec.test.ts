import { describe, expect, it } from "vitest";

import {
  LAUNCH_KINDS,
  arrivingUnits,
  lossFreePayload,
  payloadToDeliver,
  unitCost,
} from "./launchSpec";
import { SUPERPROBE_COST } from "./constants";
import { applyCrossGalaxyLoss } from "./gameLogic";

// The rules the fixture pins against the server live in launchSpec.parity.test.ts. These
// are the two that take a payload rather than describe one, so they are exercised over
// their rounding boundaries here as well as at the fixture's sample points.

describe("payloadToDeliver", () => {
  it("is the identity for a same-galaxy, same-tier launch", () => {
    // planet→planet inside one galaxy converts nothing and pays no toll.
    expect(payloadToDeliver(250, 1, 0, 10_000)).toBe(250);
  });

  it("charges the conversion cost for a tier-up launch", () => {
    expect(payloadToDeliver(3, 100, 0, 10_000)).toBe(300);
  });

  it("charges the border toll on top", () => {
    expect(payloadToDeliver(250, 1, 90, 10_000)).toBe(2500);
    expect(payloadToDeliver(250, 1, 50, 10_000)).toBe(500);
  });

  it("returns null for an unreachable galaxy, at any budget", () => {
    // No payload arrives, so there is no payload to quote. The dial's capture detent
    // reads this as "cannot be taken" rather than drawing a mark nothing satisfies.
    expect(payloadToDeliver(1, 1, 100, Number.MAX_SAFE_INTEGER)).toBeNull();
  });

  it("returns null when the source cannot afford it", () => {
    expect(payloadToDeliver(250, 1, 0, 249)).toBeNull();
    expect(payloadToDeliver(1, 100, 90, 999)).toBeNull();
  });

  it("returns null for a requirement of nothing", () => {
    expect(payloadToDeliver(0, 1, 0, 10_000)).toBeNull();
  });

  // The point of the correction loops: the inverse has to agree with the forward function
  // that the launch-spec fixture pins against the server, at every rounding boundary
  // rather than at the round numbers above.
  it("is the exact inverse of arrivingUnits", () => {
    for (const kind of LAUNCH_KINDS) {
      for (const toll of [0, 50, 90, 99]) {
        for (const conversion of [0, 50, 100]) {
          const cost = unitCost(kind, conversion);
          for (const required of [1, 2, 3, 7, 99, 100, 101, 1234]) {
            // The cap has to clear the steepest case in the loop: 1234 units at a cost of
            // 100 across a 99% border is 12.34M probes, so a 10M cap would report the
            // inverse as unaffordable rather than exercise it.
            const probes = payloadToDeliver(required, cost, toll, 1_000_000_000);
            expect(probes).not.toBeNull();
            const arriving = (p: number) => arrivingUnits(kind, conversion, toll, p);
            // Delivers what was asked...
            expect(arriving(probes!)).toBeGreaterThanOrEqual(required);
            // ...and is the smallest payload that does.
            expect(arriving(probes! - 1)).toBeLessThan(required);
          }
        }
      }
    }
  });

  it("quotes a payload that is already loss-free, which is what lets the capture mark stand", () => {
    for (const toll of [0, 25, 90, 99]) {
      for (const cost of [1, 7, 75, SUPERPROBE_COST]) {
        for (const required of [1, 3, 19]) {
          const probes = payloadToDeliver(required, cost, toll, 1_000_000_000)!;
          expect(lossFreePayload(probes, cost, toll)).toBe(probes);
        }
      }
    }
  });
});

describe("lossFreePayload", () => {
  it("is the whole conversions inside a galaxy", () => {
    // The case the rule is named for: no toll, so the payloads that waste nothing are the
    // multiples of the conversion cost.
    expect(lossFreePayload(1999, SUPERPROBE_COST, 0)).toBe(1900);
    expect(lossFreePayload(543, SUPERPROBE_COST, 0)).toBe(500);
    expect(lossFreePayload(500, SUPERPROBE_COST, 0)).toBe(500);
    // A discounted conversion trims to ITS cost, not to a flat hundred.
    expect(lossFreePayload(543, 75, 0)).toBe(525);
    // Same tier, no toll: nothing converts, so nothing is trimmed.
    expect(lossFreePayload(543, 1, 0)).toBe(543);
  });

  it("returns null when nothing would arrive", () => {
    expect(lossFreePayload(99, SUPERPROBE_COST, 0)).toBeNull();
    expect(lossFreePayload(999, SUPERPROBE_COST, 90)).toBeNull();
    expect(lossFreePayload(1_000_000, SUPERPROBE_COST, 100)).toBeNull();
  });

  it("costs nothing that would have arrived", () => {
    for (const toll of [0, 25, 90, 97, 99]) {
      for (const cost of [1, 7, 75, SUPERPROBE_COST]) {
        for (const probes of [1, 99, 100, 101, 1234, 40_000]) {
          const arriving = (p: number) => Math.floor(applyCrossGalaxyLoss(p, toll) / cost);
          const trimmed = lossFreePayload(probes, cost, toll);
          if (trimmed === null) {
            expect(arriving(probes)).toBe(0);
            continue;
          }
          expect(trimmed).toBeLessThanOrEqual(probes);
          expect(arriving(trimmed)).toBe(arriving(probes));
          // Nothing smaller delivers it, which is what makes it the trim.
          expect(trimmed === 1 || arriving(trimmed - 1) < arriving(probes)).toBe(true);
          // Trimming what is already trimmed is a no-op, so the dial mark and the launch
          // reducer cannot disagree by one round trip.
          expect(lossFreePayload(trimmed, cost, toll)).toBe(trimmed);
        }
      }
    }
  });
});
