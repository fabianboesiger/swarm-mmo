// The research queue, as the Tech panel sees it: tech levels lined up front first and bought
// by the server as soon as the front one is affordable. Mirror of `research_queue_problem` in
// server/spacetimedb/src/research_queue.rs, so the panel only offers entries the server will
// take. React-free so it can be unit tested.
import { MAX_UPGRADE_LEVEL, RESEARCH_QUEUE_MAX } from "./balance.generated";
import { TECH_COUNT, unmetPrerequisite } from "./techTree";

/** The levels each tech will have once every entry of `items` is bought. */
export function levelsAfter(items: readonly number[], levelOf: (type: number) => number): (type: number) => number {
  const added = new Map<number, number>();
  for (const t of items) added.set(t, (added.get(t) ?? 0) + 1);
  return (type) => levelOf(type) + (added.get(type) ?? 0);
}

/** One row of the queue: the tech and the level that entry buys it to. */
export interface QueueEntry {
  type: number;
  toLevel: number;
}

export function queueEntries(items: readonly number[], levelOf: (type: number) => number): QueueEntry[] {
  const seen = new Map<number, number>();
  return items.map((type) => {
    const n = (seen.get(type) ?? 0) + 1;
    seen.set(type, n);
    return { type, toLevel: levelOf(type) + n };
  });
}

/** Why `items` is not a queue the server will store, or null if it is. */
export type QueueProblem = "full" | "max" | "locked" | "unknown";

export function queueProblem(items: readonly number[], levelOf: (type: number) => number): QueueProblem | null {
  if (items.length > RESEARCH_QUEUE_MAX) return "full";
  const added = new Map<number, number>();
  const now = (type: number) => levelOf(type) + (added.get(type) ?? 0);
  for (const type of items) {
    if (!Number.isInteger(type) || type < 0 || type >= TECH_COUNT) return "unknown";
    const level = now(type);
    if (level >= MAX_UPGRADE_LEVEL) return "max";
    if (unmetPrerequisite(type, level, now) !== null) return "locked";
    added.set(type, (added.get(type) ?? 0) + 1);
  }
  return null;
}

/** `items` with the entry at `index` moved by `delta` places, or unchanged at an edge. */
export function moveEntry(items: readonly number[], index: number, delta: -1 | 1): number[] {
  const to = index + delta;
  if (index < 0 || index >= items.length || to < 0 || to >= items.length) return [...items];
  const out = [...items];
  [out[index], out[to]] = [out[to], out[index]];
  return out;
}

/** `items` without the entry at `index`. Removing an entry can strand a later one whose
 *  tech it was unlocking, so every entry from there on that no longer validates goes too. */
export function removeEntry(items: readonly number[], index: number, levelOf: (type: number) => number): number[] {
  const out: number[] = [];
  items.forEach((t, i) => {
    if (i === index) return;
    if (i > index && queueProblem([...out, t], levelOf) !== null) return;
    out.push(t);
  });
  return out;
}
