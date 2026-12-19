import { describe, it, expect } from "vitest";
import { Identity, Timestamp } from "spacetimedb";
import { arrivingAfterJump, defaultJumpGate, jumpedFloor } from "./launchSpec";
import { friendlyGates, type PlayerData } from "./derivedData";
import { packFit, EMPTY_FIT } from "./baseModules";
import { NO_TECH, type TechLevels } from "./techTree";
import { ANCHOR_JUMP_LOSS_PCT, WARP_GATE_LOSS_PCT } from "./balance.generated";

describe("defaultJumpGate", () => {
  const source = { id: 1n, x: 0, y: 0 };
  it("picks the gate nearest the target", () => {
    const gates = [source, { id: 2n, x: 100, y: 0 }, { id: 3n, x: 50, y: 0 }];
    expect(defaultJumpGate(source, { x: 110, y: 0 }, gates)).toBe(2n);
  });
  it("flies direct when the source gate is closer", () => {
    const gates = [source, { id: 2n, x: 100, y: 0 }];
    expect(defaultJumpGate(source, { x: 10, y: 0 }, gates)).toBeNull();
  });
  it("never picks the source itself", () => {
    expect(defaultJumpGate(source, { x: 0, y: 0 }, [source])).toBeNull();
  });
});

describe("jump pricing", () => {
  it("halves first, then takes the toll, then converts", () => {
    expect(arrivingAfterJump(100, 0, 0, 1)).toBe(50);
    expect(arrivingAfterJump(100, 0, 50, 1)).toBe(25);
    expect(arrivingAfterJump(1000, 0, 0, 100)).toBe(5);
  });
  it("pays the toll into the exit gate's galaxy and then the one to the target", () => {
    // 1000 halves to 500, a 30% border into the exit galaxy keeps 350, a 50% one on to
    // the target keeps 175.
    expect(arrivingAfterJump(1000, 30, 0, 1)).toBe(350);
    expect(arrivingAfterJump(1000, 30, 50, 1)).toBe(175);
    expect(arrivingAfterJump(1_000_000, 100, 0, 1)).toBe(0);
  });
  it("doubles the floor inside one galaxy", () => {
    expect(jumpedFloor(1, 0)).toBe(2);
    expect(jumpedFloor(100, 0)).toBe(200);
    expect(jumpedFloor(Infinity, 0)).toBe(Infinity);
  });
  it("raises the floor by the toll, and closes at 100%", () => {
    expect(jumpedFloor(100, 50)).toBe(400);
    expect(jumpedFloor(1, 100)).toBe(Infinity);
  });
  it("loses less through an Anchor", () => {
    expect(arrivingAfterJump(100, 0, 0, 1, ANCHOR_JUMP_LOSS_PCT)).toBe(100 - ANCHOR_JUMP_LOSS_PCT);
    expect(jumpedFloor(75, 0, ANCHOR_JUMP_LOSS_PCT)).toBe(100);
  });
});

describe("friendlyGates", () => {
  const me = Identity.fromString("11".repeat(32));
  const ally = Identity.fromString("22".repeat(32));
  const enemy = Identity.fromString("33".repeat(32));
  const gate = packFit({ ...EMPTY_FIT, launch: 2 });
  const yard = packFit({ ...EMPTY_FIT, launch: 1 });
  const now = Date.now();
  const base = (id: bigint, ownerId: Identity, modules: number, superprobes: number) => ({
    baseId: id, ownerId, modules, superprobes, superprobesHi: 0, level: 5,
    positionX: Number(id), positionY: 0, lastUpdateTick: Timestamp.fromDate(new Date(now)),
    raisedAt: Timestamp.fromDate(new Date(now)),
  });
  // Velocity 10 and Navigation 20 open the Warp Gate step; Express 30 the Anchor.
  const gateTech: TechLevels = { ...NO_TECH, velocity: 10, navigation: 20 };
  const players = (levels: Record<string, TechLevels>): PlayerData => ({
    playerClanMap: new Map(),
    playerUpgrades: new Map(Object.entries(levels)),
    clanMemberSets: new Map(),
    myGroup: new Set(),
  });
  const everyone = players({
    [me.toHexString()]: gateTech,
    [ally.toHexString()]: gateTech,
    [enemy.toHexString()]: gateTech,
  });
  it("keeps supplied gates of the group only", () => {
    const group = new Set([me.toHexString(), ally.toHexString()]);
    const got = friendlyGates(
      [
        base(1n, me, gate, 10),
        base(2n, ally, gate, 10),
        base(3n, enemy, gate, 10),
        base(4n, me, yard, 10),
        base(5n, ally, gate, 0),
      ],
      group,
      now,
      everyone,
    );
    expect(got.map((g) => g.id)).toEqual([1n, 2n]);
    expect(got.map((g) => g.jumpLoss)).toEqual([WARP_GATE_LOSS_PCT, WARP_GATE_LOSS_PCT]);
  });
  it("drops a gate whose owner no longer has the Warp Gate step open", () => {
    const group = new Set([me.toHexString()]);
    const unopened = players({ [me.toHexString()]: { ...gateTech, navigation: 19 } });
    expect(friendlyGates([base(1n, me, gate, 10)], group, now, unopened)).toEqual([]);
  });
  it("prices a jump exiting at an Anchor at the Anchor's loss, once its step is open", () => {
    const group = new Set([me.toHexString()]);
    const anchor = packFit({ ...EMPTY_FIT, launch: 3 });
    const open = players({ [me.toHexString()]: { ...gateTech, express: 30 } });
    expect(friendlyGates([base(1n, me, anchor, 10)], group, now, open)[0].jumpLoss).toBe(ANCHOR_JUMP_LOSS_PCT);
    // Without Express the Anchor runs as a plain Warp Gate.
    expect(friendlyGates([base(1n, me, anchor, 10)], group, now, everyone)[0].jumpLoss).toBe(WARP_GATE_LOSS_PCT);
  });
});
