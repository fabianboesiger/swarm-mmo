/**
 * A value worked out from a table row, kept between rebuilds so a periodic walk over tens of
 * thousands of rows only recomputes the rows that changed.
 *
 * Keyed on the row object itself. The SDK's cache replaces a row with a freshly decoded
 * object on every insert and update and never mutates one in place, so a row object seen on
 * an earlier pass still has the same fields. Anything else the value depends on goes into the
 * key passed to `begin`: a pass with a different key drops every entry.
 *
 * This is a cache, and so mutable on purpose: `begin` replaces the map when the key moves and
 * `get` fills it. The map is weak, so a row the SDK has dropped goes with it.
 */
export class RowMemo<T> {
  private key: string | null = null;
  private byRow = new WeakMap<object, T>();

  /** Start a pass. `key` names every input other than the row; a new one empties the memo. */
  begin(key: string): void {
    if (key === this.key) return;
    this.key = key;
    this.byRow = new WeakMap();
  }

  get<R extends object>(row: R, compute: (row: R) => T): T {
    if (this.key === null) throw new Error("RowMemo.get called before begin");
    let value = this.byRow.get(row);
    if (value === undefined) {
      value = compute(row);
      this.byRow.set(row, value);
    }
    return value;
  }
}
