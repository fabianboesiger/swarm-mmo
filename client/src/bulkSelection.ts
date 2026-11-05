/** The four selectable body kinds, each with its own set of selected ids. */
export type SelectableSets = {
  planet: Set<bigint>;
  sun: Set<bigint>;
  blackhole: Set<bigint>;
  base: Set<bigint>;
};

/**
 * Add many bodies of one kind to the selection, or take them out, in one pass. Adding
 * follows the single-toggle rule that the kinds are mutually exclusive: the other kinds'
 * selections are dropped. Removing touches only the given ids.
 */
export function applyBulkSelection(
  sets: SelectableSets,
  kind: "planet" | "sun" | "base",
  ids: Iterable<bigint>,
  on: boolean,
): void {
  const target = sets[kind];
  if (on) {
    for (const id of ids) target.add(id);
    for (const other of ["planet", "sun", "blackhole", "base"] as const) {
      if (other !== kind) sets[other].clear();
    }
  } else {
    for (const id of ids) target.delete(id);
  }
}
