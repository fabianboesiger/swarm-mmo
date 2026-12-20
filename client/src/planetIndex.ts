import type { Identity } from "spacetimedb";
import { hexOfOrNull } from "./identityHex";

/** A subscribed planet's map fields and current SDK row. */
export interface PlanetEntry<Row extends PlanetRowLike = PlanetRowLike> {
  /** The current SDK row, retained by reference for constant-time full-row lookups. */
  readonly row: Row;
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

function entryOf<Row extends PlanetRowLike>(p: Row): PlanetEntry<Row> {
  return {
    row: p,
    id: p.planetId,
    x: p.positionX,
    y: p.positionY,
    level: p.level,
    galaxyId: p.galaxyId,
    ownerHex: hexOfOrNull(p.ownerId),
  };
}

// Rendering buckets, in grid coordinates. This is an indexing choice, not a game rule.
const CELL_SIZE = 16;

/** Visit the smaller of the coordinate range and the occupied keys. */
function* inRange<T>(map: ReadonlyMap<number, T>, min: number, max: number): Iterable<T> {
  if (max - min + 1 < map.size) {
    for (let key = min; key <= max; key++) {
      const value = map.get(key);
      if (value !== undefined) yield value;
    }
  } else {
    for (const [key, value] of map) if (key >= min && key <= max) yield value;
  }
}

/**
 * One shared entry per subscribed planet, maintained by row callbacks. Full rows are held
 * by reference, so attack previews can look them up without the SDK's scanning indexes.
 * The rendering buckets let a small viewport skip the rest of a pinned empire.
 *
 * The maps stay live when handed to DerivedData; only apply* writes to them.
 */
export class PlanetIndex<Row extends PlanetRowLike = PlanetRowLike> {
  readonly byId = new Map<bigint, PlanetEntry<Row>>();
  readonly byPos = new Map<string, PlanetEntry<Row>>();
  private readonly columns = new Map<number, Map<number, Set<PlanetEntry<Row>>>>();

  static of<Row extends PlanetRowLike>(rows: Iterable<Row>): PlanetIndex<Row> {
    const index = new PlanetIndex<Row>();
    for (const p of rows) index.applyInsert(p);
    return index;
  }

  applyInsert(p: Row): void {
    const entry = entryOf(p);
    // A row re-inserted at a new cell (a resubscribe can deliver one before the delete of
    // the old) must not leave its old cell pointing at it.
    const prev = this.byId.get(entry.id);
    if (prev) this.removeFromCell(prev);
    if (prev && this.byPos.get(posKey(prev.x, prev.y)) === prev) {
      this.byPos.delete(posKey(prev.x, prev.y));
    }
    this.byId.set(entry.id, entry);
    this.byPos.set(posKey(entry.x, entry.y), entry);
    const cx = Math.floor(entry.x / CELL_SIZE);
    const cy = Math.floor(entry.y / CELL_SIZE);
    let column = this.columns.get(cx);
    if (!column) this.columns.set(cx, (column = new Map()));
    let cell = column.get(cy);
    if (!cell) column.set(cy, (cell = new Set()));
    cell.add(entry);
  }

  applyUpdate(old: Row, p: Row): void {
    if (old.planetId !== p.planetId) this.applyDelete(old);
    this.applyInsert(p);
  }

  applyDelete(p: PlanetRowLike): void {
    const entry = this.byId.get(p.planetId);
    if (!entry) return;
    this.byId.delete(p.planetId);
    this.removeFromCell(entry);
    const key = posKey(entry.x, entry.y);
    // Only if the cell still holds THIS planet: overlapping tile subscriptions can deliver a
    // delete for a row whose cell has since been taken by a fresh insert.
    if (this.byPos.get(key) === entry) this.byPos.delete(key);
  }

  private removeFromCell(entry: PlanetEntry<Row>): void {
    const cx = Math.floor(entry.x / CELL_SIZE);
    const cy = Math.floor(entry.y / CELL_SIZE);
    const column = this.columns.get(cx);
    if (!column) return;
    const cell = column.get(cy);
    if (!cell) return;
    cell.delete(entry);
    if (cell.size === 0) column.delete(cy);
    if (column.size === 0) this.columns.delete(cx);
  }

  /** Rows whose centres lie in these inclusive bounds, in grid coordinates. */
  *inBounds(left: number, top: number, right: number, bottom: number): Iterable<Row> {
    if (![left, top, right, bottom].every(Number.isFinite) || left > right || top > bottom) return;
    const columns = inRange(this.columns, Math.floor(left / CELL_SIZE), Math.floor(right / CELL_SIZE));
    for (const column of columns) {
      for (const cell of inRange(column, Math.floor(top / CELL_SIZE), Math.floor(bottom / CELL_SIZE))) {
        for (const entry of cell) {
          if (entry.x >= left && entry.x <= right && entry.y >= top && entry.y <= bottom) yield entry.row;
        }
      }
    }
  }
}
