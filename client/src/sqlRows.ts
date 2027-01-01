// Reading the answers of SpacetimeDB's `/sql` endpoint.
//
// A result carries its rows as arrays plus a schema naming the columns, and every value of a
// product type arrives as the array of its fields: an `Identity` is `["0x..."]` and a
// `Timestamp` is `[microseconds]`. Everything that queries over HTTP reads them through here.

/** The first statement's rows, keyed by column name. Empty for anything that is not a result. */
export function decodeRows(data: unknown): Record<string, unknown>[] {
  const first = (Array.isArray(data) ? data[0] : undefined) as
    | { schema?: { elements?: Array<{ name: unknown }> }; rows?: unknown }
    | undefined;
  if (!Array.isArray(first?.rows)) return [];

  // A column name is `"col"` or `{ some: "col" }`, depending on the server version.
  const cols = (first.schema?.elements ?? []).map(({ name }) =>
    String(typeof name === "object" && name !== null && "some" in name ? name.some : name));

  const out: Record<string, unknown>[] = [];
  for (const row of first.rows as unknown[]) {
    if (Array.isArray(row)) out.push(Object.fromEntries(cols.map((col, i) => [col, row[i]])));
    else if (row && typeof row === "object") out.push(row as Record<string, unknown>);
  }
  return out;
}

/** The value inside a one-field product (`[x]`), or the value itself when it is bare. */
function unwrap(value: unknown): unknown {
  return Array.isArray(value) && value.length === 1 ? value[0] : value;
}

/** An `Identity` cell as lowercase hex without its `0x`, or null when it is not one. */
export function identityCell(value: unknown): string | null {
  const raw = unwrap(value);
  return typeof raw === "string" ? raw.replace(/^0x/i, "").toLowerCase() : null;
}

/** A `Timestamp` cell (microseconds since the epoch) in milliseconds, or null when it is not one. */
export function timestampCellMs(value: unknown): number | null {
  const raw = unwrap(value);
  if (typeof raw === "number") return Math.round(raw / 1000);
  if (typeof raw === "string" && /^-?\d+$/.test(raw)) return Number(BigInt(raw) / 1000n);
  return null;
}

/** A numeric cell, which may be a string to keep its precision. 0 when it is neither. */
export function numberCell(value: unknown): number {
  const raw = unwrap(value);
  if (typeof raw === "number") return raw;
  return typeof raw === "string" ? Number(raw) || 0 : 0;
}
