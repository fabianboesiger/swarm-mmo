/**
 * Points bucketed on a square grid, for asking "what lies within `cell` of (x, y)" without
 * walking every point: the 3x3 block of cells around a position always covers that radius.
 *
 * Cells are keyed by their integer column and row in two nested maps rather than by a
 * "cx,cy" string. A lookup runs once per owned planet per rebuild, so with tens of thousands
 * of planets a string key per neighbouring cell (nine per lookup) was most of the cost of
 * the Command Center's refresh. Coordinates may be negative or fractional.
 */
export class CellGrid<T> {
  private readonly columns = new Map<number, Map<number, T[]>>();
  private readonly cell: number;

  constructor(cell: number) {
    if (!(cell > 0)) throw new Error(`CellGrid cell size must be positive, got ${cell}`);
    this.cell = cell;
  }

  add(x: number, y: number, item: T): void {
    const cx = Math.floor(x / this.cell);
    const cy = Math.floor(y / this.cell);
    let column = this.columns.get(cx);
    if (!column) this.columns.set(cx, (column = new Map()));
    const bucket = column.get(cy);
    if (bucket) bucket.push(item);
    else column.set(cy, [item]);
  }

  /**
   * Call `visit` on every item in the 3x3 block of cells around (x, y), stopping as soon as
   * it returns true. Returns whether it did. Items further than `cell` away are visited
   * too; the caller does the exact distance test.
   */
  someNear(x: number, y: number, visit: (item: T) => boolean): boolean {
    const cx = Math.floor(x / this.cell);
    const cy = Math.floor(y / this.cell);
    for (let dx = -1; dx <= 1; dx++) {
      const column = this.columns.get(cx + dx);
      if (!column) continue;
      for (let dy = -1; dy <= 1; dy++) {
        const bucket = column.get(cy + dy);
        if (!bucket) continue;
        for (const item of bucket) if (visit(item)) return true;
      }
    }
    return false;
  }
}
