import { describe, expect, it } from "vitest";
import {
  ARRIVAL_SLACK_MS,
  IMPACT_MS,
  MAX_IMPACTS,
  addImpact,
  impactKind,
  impactProgress,
  isArrivalDelete,
  pruneImpacts,
  type Impact,
} from "./impacts";

const impact = (start: number, ownerHex = "aa"): Impact => ({
  x: 0, y: 0, r: 20, ownerHex, start, friendly: false, amount: 1, fromAngle: 0,
});

describe("isArrivalDelete", () => {
  const arrival = 10_000;

  it("fires for a swarm the server removed at its arrival time", () => {
    expect(isArrivalDelete("Reducer", arrival, arrival)).toBe(true);
    expect(isArrivalDelete("Transaction", arrival, arrival + 50)).toBe(true);
  });

  it("does not fire when the row only left the subscription window", () => {
    // Panning and zooming re-subscribe, which deletes rows for swarms still in flight.
    // Flashing a landing for each of those is the failure this guards against.
    expect(isArrivalDelete("UnsubscribeApplied", arrival, arrival)).toBe(false);
    expect(isArrivalDelete("SubscribeApplied", arrival, arrival)).toBe(false);
    expect(isArrivalDelete("Error", arrival, arrival)).toBe(false);
  });

  it("does not fire for a swarm removed while still in flight", () => {
    // A galaxy collapse deletes in-flight swarms by reducer. They never landed.
    expect(isArrivalDelete("Reducer", arrival, arrival - 5_000)).toBe(false);
  });

  it("tolerates a client clock behind the server, up to the slack", () => {
    expect(isArrivalDelete("Reducer", arrival, arrival - ARRIVAL_SLACK_MS)).toBe(true);
    expect(isArrivalDelete("Reducer", arrival, arrival - ARRIVAL_SLACK_MS - 1)).toBe(false);
  });
});

describe("the impact list stays bounded", () => {
  it("keeps the newest MAX_IMPACTS when a battle lands more at once", () => {
    const list: Impact[] = [];
    for (let i = 0; i < MAX_IMPACTS + 40; i++) addImpact(list, impact(i, `owner${i}`));
    expect(list.length).toBe(MAX_IMPACTS);
    // The oldest are the ones dropped, so what is on screen is what just landed.
    expect(list[list.length - 1].ownerHex).toBe(`owner${MAX_IMPACTS + 39}`);
    expect(list.some((i) => i.ownerHex === "owner0")).toBe(false);
  });

  it("drops impacts once they have played out", () => {
    const list = [impact(0), impact(500), impact(1_000)];
    pruneImpacts(list, IMPACT_MS);
    expect(list.map((i) => i.start)).toEqual([500, 1_000]);
    pruneImpacts(list, 5_000);
    expect(list).toEqual([]);
  });
});

describe("hit or reinforcement", () => {
  it("reinforces a friendly garrison and hits everything else", () => {
    expect(impactKind(true, false)).toBe("reinforce");
    expect(impactKind(false, false)).toBe("hit");
  });

  it("counts a capture as a hit, even though the body is now the sender's", () => {
    expect(impactKind(true, true)).toBe("hit");
  });

  it("clamps progress to 0..1", () => {
    expect(impactProgress(impact(1000), 0)).toBe(0);
    expect(impactProgress(impact(1000), 1000 + IMPACT_MS * 2)).toBe(1);
  });
});
