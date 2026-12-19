import { describe, it, expect } from "vitest";
import { Identity } from "spacetimedb";
import { automationTargetPos, isFriendly, strategicRelation, swarmTier, type TargetIndex } from "./mapRelations";
import { sunSwarmTargetOwner, swarmTargetOwner } from "./movements";

const ME = new Identity("0".repeat(63) + "1");
const ALLY = new Identity("0".repeat(63) + "2");
const me = ME.toHexString();
const ally = ALLY.toHexString();
const enemy = new Identity("0".repeat(63) + "3").toHexString();

describe("strategicRelation", () => {
  const group = new Set([me, ally]);

  it("classifies self, clan-mate and anyone else", () => {
    expect(strategicRelation(me, me, group)).toBe("self");
    expect(strategicRelation(ally, me, group)).toBe("ally");
    expect(strategicRelation(enemy, me, group)).toBe("enemy");
  });

  it("treats no owner as enemy, never self or ally", () => {
    expect(strategicRelation(null, me, group)).toBe("enemy");
    expect(strategicRelation(undefined, me, group)).toBe("enemy");
  });

  it("isFriendly covers self and ally only", () => {
    expect(isFriendly("self")).toBe(true);
    expect(isFriendly("ally")).toBe(true);
    expect(isFriendly("enemy")).toBe(false);
  });
});

describe("map targets", () => {
  // Every kind uses id 5, so a lookup against the wrong table would return the wrong owner.
  const idx: TargetIndex = {
    planetById: new Map([[5n, { x: 1, y: 1, ownerHex: enemy }]]),
    sunById: new Map([[5n, { x: 2, y: 2, ownerHex: me }]]),
    baseById: new Map([
      [5n, { ownerId: ALLY, positionX: 3, positionY: 3 }],
      [6n, { ownerId: undefined, positionX: 4, positionY: 4 }],
    ]),
    meteoriteById: new Map([[5n, { ownerId: ME }]]),
    blackHoleById: new Map([[5n, { ownerId: ALLY }]]),
  };
  const none = { targetPlanetId: 0n, targetSunId: 0n, targetBaseId: 0n, targetMeteoriteId: 0n };

  it("resolves a swarm's target owner by kind, not by planet id", () => {
    expect(swarmTargetOwner({ ...none, targetPlanetId: 5n }, idx)).toBe(enemy);
    expect(swarmTargetOwner({ ...none, targetSunId: 5n }, idx)).toBe(me);
    expect(swarmTargetOwner({ ...none, targetBaseId: 5n }, idx)).toBe(ally);
    expect(swarmTargetOwner({ ...none, targetMeteoriteId: 5n }, idx)).toBe(me);
  });

  it("returns null for a neutral target and undefined for an uncached one", () => {
    expect(swarmTargetOwner({ ...none, targetBaseId: 6n }, idx)).toBeNull();
    expect(swarmTargetOwner({ ...none, targetBaseId: 99n }, idx)).toBeUndefined();
  });

  it("resolves a sun swarm at a sun or a black hole", () => {
    expect(sunSwarmTargetOwner({ targetSunId: 5n, targetBlackHole: false }, idx)).toBe(me);
    expect(sunSwarmTargetOwner({ targetSunId: 5n, targetBlackHole: true }, idx)).toBe(ally);
  });

  it("places an automation at its planet, sun or base target", () => {
    const a = { targetPlanetId: 0n, targetSunId: 0n, targetBaseId: 0n };
    expect(automationTargetPos({ ...a, targetPlanetId: 5n }, idx)).toMatchObject({ x: 1, y: 1 });
    expect(automationTargetPos({ ...a, targetSunId: 5n }, idx)).toMatchObject({ x: 2, y: 2 });
    expect(automationTargetPos({ ...a, targetBaseId: 5n }, idx)).toEqual({ x: 3, y: 3 });
  });
});

describe("swarmTier", () => {
  it("is an attack on you when a stranger aims at a friendly body", () => {
    expect(swarmTier(false, true)).toBe("incoming");
  });
  it("is your attack when you or an ally aim at anything not friendly, neutral included", () => {
    expect(swarmTier(true, false)).toBe("outgoing");
  });
  it("is supply between friends", () => {
    expect(swarmTier(true, true)).toBe("supply");
  });
  it("is someone else's fight when neither side is friendly", () => {
    expect(swarmTier(false, false)).toBe("others");
  });
});
