import { describe, it, expect, vi } from "vitest";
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

  it("keeps full rows current by reference across production, capture and deletion", () => {
    const before = { ...row(1n, 3, 4, A), probeCount: 50n };
    const after = { ...row(1n, 3, 4, B, 7), probeCount: 123n };
    const index = PlanetIndex.of([before]);
    expect(index.byId.get(1n)?.row).toBe(before);
    index.applyUpdate(before, after);
    expect(index.byId.get(1n)?.row).toBe(after);
    expect([...index.inBounds(3, 4, 3, 4)]).toEqual([after]);
    index.applyDelete(after);
    expect(index.byId.get(1n)).toBeUndefined();
    expect([...index.inBounds(3, 4, 3, 4)]).toEqual([]);
  });

  it("matches inclusive viewport bounds across negative and fractional coordinates", () => {
    const rows = [row(1n, -16, -16), row(2n, -0.5, 0), row(3n, 16, 16), row(4n, 16.1, 16)];
    const index = PlanetIndex.of(rows);
    expect([...index.inBounds(-16, -16, 16, 16)]).toEqual(rows.slice(0, 3));
    expect([...index.inBounds(-0.5, 0, -0.5, 0)]).toEqual([rows[1]]);
    expect([...index.inBounds(0, 1, 0, -1)]).toEqual([]);
    expect([...index.inBounds(NaN, 0, 1, 1)]).toEqual([]);
  });

  it("removes moved and replaced entries from their old rendering cells", () => {
    const old = row(1n, 3, 4);
    const moved = row(1n, 80, 90);
    const replacement = row(2n, 80, 90);
    const index = PlanetIndex.of([old]);
    index.applyUpdate(old, moved);
    expect([...index.inBounds(0, 0, 16, 16)]).toEqual([]);
    expect([...index.inBounds(80, 90, 80, 90)]).toEqual([moved]);
    index.applyUpdate(moved, replacement);
    expect(index.byId.has(1n)).toBe(false);
    expect([...index.inBounds(80, 90, 80, 90)]).toEqual([replacement]);
    index.applyInsert(old);
    index.applyDelete(replacement);
    expect([...index.inBounds(-100, -100, 100, 100)]).toEqual([old]);
  });

  it("queries a small viewport without scanning an 80k-planet empire", () => {
    const rows = Array.from({ length: 80_000 }, (_, i) => row(BigInt(i), i % 400, Math.floor(i / 400)));
    const index = PlanetIndex.of(rows);
    const scan = vi.spyOn(index.byId, Symbol.iterator).mockImplementation(() => {
      throw new Error("viewport queries must not scan the whole empire");
    });
    const query = () => [...index.inBounds(10, 10, 12, 12)];
    expect(query()).toEqual(rows.filter((p) => p.positionX >= 10 && p.positionX <= 12 && p.positionY >= 10 && p.positionY <= 12));
    expect(scan).not.toHaveBeenCalled();
    // A very wide, sparse view must visit occupied cells, not every possible grid cell.
    expect([...index.inBounds(-1e12, -1e12, 1e12, 1e12)]).toHaveLength(rows.length);
  });
});
