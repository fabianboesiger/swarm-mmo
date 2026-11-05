// Garrison and payload counts as they arrive from the server.
//
// Every count is a u64 on the server but is stored as two u32 columns, the low word in
// `probeCount` (`superprobes` on a base) and the high word in `probeCountHi`
// (`superprobesHi`); see `join_units` in server/spacetimedb/src/lib.rs. Read a row's count
// only through these, never from the low-word column directly, or anything past
// 4'294'967'295 wraps.

/** Largest count a JS number holds exactly. 2^53, about 9e15, far past any garrison. */
const MAX_EXACT = Number.MAX_SAFE_INTEGER;

/** Join a low and high u32 word into one count. Throws past 2^53, where a number stops
 *  being exact, rather than show a garrison that is silently off. */
export function unitsOf(lo: number, hi: number): number {
  const value = hi * 2 ** 32 + lo;
  if (!Number.isSafeInteger(value) || value > MAX_EXACT) {
    throw new RangeError(`garrison ${hi}:${lo} exceeds 2^53`);
  }
  return value;
}

/** The probes on a planet, comet, swarm, sun, sun swarm or black hole row. */
export function probesOf(row: { probeCount: number; probeCountHi: number }): number {
  return unitsOf(row.probeCount, row.probeCountHi);
}

/** The super-probes on a base row, as last settled by the server. */
export function superprobesOf(base: { superprobes: number; superprobesHi: number }): number {
  return unitsOf(base.superprobes, base.superprobesHi);
}
