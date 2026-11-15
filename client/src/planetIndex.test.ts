import { describe, it, expect } from "vitest";
import { Identity } from "spacetimedb";
import { PlanetIndex, posKey, type PlanetRowLike } from "./planetIndex";

const A = new Identity("c200c362".padEnd(64, "0"));
const B = new Identity("c2000def".padEnd(64, "0"));

function row(id: bigint, x: number, y: number, owner: Identity | null = null, level = 1): PlanetRowLike {
  return { planetId: id, positionX: x, positionY: y, level, galaxyId: 1n, ownerId: owner };
}

describe("PlanetIndex", () => {
  it("holds one shared entry per planet, reachable by id and by cell", () => {
    const index = PlanetIndex.of([row(1n, 3, 4, A), row(2n, 5, 6)]);
    expect(index.byId.size).toBe(2);
    expect(index.byPos.get(posKey(3, 4))).toBe(index.byId.get(1n));
    expect(index.byId.get(1n)!.ownerHex).toBe(A.toHexString());
    expect(index.byId.get(2n)!.ownerHex).toBeNull();
  });

  it("follows a capture and an upgrade in place, without touching other planets", () => {
    const index = PlanetIndex.of([row(1n, 3, 4, A), row(2n, 5, 6, A)]);
    const untouched = index.byId.get(2n);
    index.applyUpdate(row(1n, 3, 4, A), row(1n, 3, 4, B, 7));
    const e = index.byId.get(1n)!;
    expect(e.ownerHex).toBe(B.toHexString());
    expect(e.level).toBe(7);
    expect(index.byPos.get(posKey(3, 4))).toBe(e);
    expect(index.byId.get(2n)).toBe(untouched);
  });

  it("drops a deleted planet from both maps", () => {
    const index = PlanetIndex.of([row(1n, 3, 4)]);
    index.applyDelete(row(1n, 3, 4));
    expect(index.byId.size).toBe(0);
    expect(index.byPos.size).toBe(0);
  });

  it("does not let a late delete evict a newer planet in the same cell", () => {
    // Overlapping tile subscriptions can deliver the insert of a cell's new occupant before
    // the delete of its old one.
    const index = PlanetIndex.of([row(1n, 3, 4)]);
    index.applyInsert(row(2n, 3, 4));
    index.applyDelete(row(1n, 3, 4));
    expect(index.byPos.get(posKey(3, 4))?.id).toBe(2n);
    expect(index.byId.has(1n)).toBe(false);
  });

  it("moves a re-inserted planet's cell instead of leaving the old one behind", () => {
    const index = PlanetIndex.of([row(1n, 3, 4)]);
    index.applyInsert(row(1n, 8, 9));
    expect(index.byPos.has(posKey(3, 4))).toBe(false);
    expect(index.byPos.get(posKey(8, 9))?.id).toBe(1n);
    expect(index.byId.size).toBe(1);
  });

  it("ignores a delete for a planet it never held", () => {
    const index = PlanetIndex.of([row(1n, 3, 4)]);
    index.applyDelete(row(9n, 3, 4));
    expect(index.byId.size).toBe(1);
    expect(index.byPos.size).toBe(1);
  });
});
