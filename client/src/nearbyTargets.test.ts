import { describe, it, expect } from "vitest";
import { nearbyTargets, type TargetCandidate } from "./nearbyTargets";

const c = (kind: TargetCandidate["kind"], id: number, x: number, y: number, ownerHex: string | null = null): TargetCandidate => ({
  kind, id: BigInt(id), x, y, ownerHex, level: 1, probes: 10,
});

describe("nearbyTargets", () => {
  const source = { kind: "planet" as const, id: 1n, x: 0, y: 0 };

  it("lists the nearest legal targets first, leaving out the source itself", () => {
    const out = nearbyTargets(source, [c("planet", 1, 0, 0, "me"), c("planet", 3, 3, 0), c("planet", 2, 1, 0)], "me", new Set());
    expect(out.map((t) => Number(t.id))).toEqual([2, 3]);
    expect(out[0].distance).toBe(1);
  });

  it("offers only the pairings a drop would accept", () => {
    // A planet cannot reach a black hole; a sun cannot reach a planet.
    const planetOut = nearbyTargets(source, [c("blackhole", 9, 1, 0), c("sun", 5, 2, 0)], "me", new Set());
    expect(planetOut.map((t) => t.kind)).toEqual(["sun"]);
    const sunOut = nearbyTargets({ kind: "sun", id: 5n, x: 0, y: 0 }, [c("planet", 2, 1, 0), c("blackhole", 9, 2, 0)], "me", new Set());
    expect(sunOut.map((t) => t.kind)).toEqual(["blackhole"]);
  });

  it("says who each target belongs to", () => {
    const out = nearbyTargets(
      source,
      [c("planet", 2, 1, 0, "me"), c("planet", 3, 2, 0, "friend"), c("planet", 4, 3, 0, "rival"), c("planet", 5, 4, 0)],
      "me",
      new Set(["me", "friend"]),
    );
    expect(out.map((t) => t.relation)).toEqual(["self", "ally", "enemy", "neutral"]);
  });

  it("stops at the limit, and breaks distance ties on id", () => {
    const many = [c("planet", 7, 1, 0), c("planet", 6, 0, 1), c("planet", 8, 5, 5)];
    expect(nearbyTargets(source, many, "me", new Set(), 2).map((t) => Number(t.id))).toEqual([6, 7]);
  });
});
