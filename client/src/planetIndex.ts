import type { Identity } from "spacetimedb";
import { hexOfOrNull } from "./identityHex";

/** What the map needs to know about one subscribed planet, without the SDK's row. */
export interface PlanetEntry {
  readonly id: bigint;
  /** Grid position, not world pixels. */
  readonly x: number;
  readonly y: number;
  readonly level: number;
  readonly galaxyId: bigint;
  readonly ownerHex: string | null;
}

/** The planet row fields the index reads. A subset of the generated `Planet`. */
export interface PlanetRowLike {
  planetId: bigint;
  positionX: number;
  positionY: number;
  level: number;
  galaxyId: bigint;
  ownerId?: Identity | null;
}

export function posKey(x: number, y: number): string {
  return `${x},${y}`;
}

function entryOf(p: PlanetRowLike): PlanetEntry {
  return {
    id: p.planetId,
    x: p.positionX,
    y: p.positionY,
    level: p.level,
    galaxyId: p.galaxyId,
    ownerHex: hexOfOrNull(p.ownerId),
  };
}

/**
 * Every subscribed planet by id and by grid cell, kept current from the table's own
 * insert/update/delete callbacks.
 *
 * Replaces two structures that each held the whole subscription: the canvas's spatial
 * grid, and `buildBodyData`'s `planetById`, which was rebuilt from scratch on EVERY planet
 * change. With tens of thousands of planets in view and captures landing several times a
 * second, that rebuild ran up to once per frame and churned the heap hard enough to take a
 * low-memory tab down. One entry object is shared by both maps, so the planets are held
 * once beyond the SDK's own cache.
 *
 * Mutable on purpose: the maps are handed out by reference (`byId` becomes
 * `DerivedData.planetById`) and stay live as callbacks arrive, which is the whole point.
 * Only `apply*` writes to them.
 */
export class PlanetIndex {
  readonly byId = new Map<bigint, PlanetEntry>();
  readonly byPos = new Map<string, PlanetEntry>();

  static of(rows: Iterable<PlanetRowLike>): PlanetIndex {
    const index = new PlanetIndex();
    for (const p of rows) index.applyInsert(p);
    return index;
  }

  applyInsert(p: PlanetRowLike): void {
    const entry = entryOf(p);
    // A row re-inserted at a new cell (a resubscribe can deliver one before the delete of
    // the old) must not leave its old cell pointing at it.
    const prev = this.byId.get(entry.id);
    if (prev && this.byPos.get(posKey(prev.x, prev.y)) === prev) {
      this.byPos.delete(posKey(prev.x, prev.y));
    }
    this.byId.set(entry.id, entry);
    this.byPos.set(posKey(entry.x, entry.y), entry);
  }

  applyUpdate(old: PlanetRowLike, p: PlanetRowLike): void {
    if (old.planetId !== p.planetId) this.applyDelete(old);
    this.applyInsert(p);
  }

  applyDelete(p: PlanetRowLike): void {
    const entry = this.byId.get(p.planetId);
    if (!entry) return;
    this.byId.delete(p.planetId);
    const key = posKey(entry.x, entry.y);
    // Only if the cell still holds THIS planet: overlapping tile subscriptions can deliver a
    // delete for a row whose cell has since been taken by a fresh insert.
    if (this.byPos.get(key) === entry) this.byPos.delete(key);
  }
}
