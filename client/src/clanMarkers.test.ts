import { describe, it, expect } from "vitest";
import { canClearMarker, canPlaceMarker, markerKindOf, markerPicker } from "./clanMarkers";

describe("clan marker rules", () => {
  it("caps a player at five, except when replacing their own", () => {
    expect(canPlaceMarker(4, false)).toBe(true);
    expect(canPlaceMarker(5, false)).toBe(false);
    expect(canPlaceMarker(5, true)).toBe(true);
  });
  it("lets the setter or the leader clear", () => {
    expect(canClearMarker(true, false)).toBe(true);
    expect(canClearMarker(false, true)).toBe(true);
    expect(canClearMarker(false, false)).toBe(false);
  });
  it("names the kinds in wire order", () => {
    expect([0, 1, 2].map(markerKindOf)).toEqual(["attack", "defend", "supply"]);
  });
});

describe("markerPicker", () => {
  it("offers all three and no Clear on an unmarked body", () => {
    const p = markerPicker({ existing: null, activeMine: 0, isLeader: false });
    expect(p.kinds.every((k) => k.enabled && !k.current)).toBe(true);
    expect(p.canClear).toBe(false);
  });
  it("marks the current kind and offers Clear on your own marker", () => {
    const p = markerPicker({ existing: { kind: 1, setByMe: true }, activeMine: 5, isLeader: false });
    expect(p.kinds.map((k) => k.current)).toEqual([false, true, false]);
    expect(p.kinds.every((k) => k.enabled)).toBe(true);
    expect(p.canClear).toBe(true);
  });
  it("refuses a sixth marker and someone else's Clear for a member", () => {
    const p = markerPicker({ existing: { kind: 0, setByMe: false }, activeMine: 5, isLeader: false });
    expect(p.kinds.some((k) => k.enabled)).toBe(false);
    expect(p.canClear).toBe(false);
  });
});
