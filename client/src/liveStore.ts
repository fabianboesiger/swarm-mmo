// A value computed from the connection's cache, shared by every component that reads it
// and recomputed on a fixed timer instead of once per reader and per row event.

export interface LiveStore<T> {
  /** The latest value. Stable between recomputes, as `useSyncExternalStore` requires. */
  get(): T;
  /** Start listening. The timer and the row listeners run only while someone listens. */
  subscribe(listener: () => void): () => void;
}

export interface LiveStoreOptions<T> {
  compute: () => T;
  /** Register `onChange` for the source rows; returns the unregister function. */
  watch: (onChange: () => void) => () => void;
  /** Recompute interval while subscribed. */
  refreshMs: number;
  /** Whether the value holds nothing yet. A row change then recomputes after `quickMs`
   *  instead of at the next tick, so the first rows of a session show at once. */
  isEmpty: (value: T) => boolean;
  quickMs: number;
  now?: () => number;
}

/**
 * Row changes do not trigger a recompute on their own (beyond the empty case): a large
 * empire with automations changes rows every second, and the fixed timer already bounds how
 * stale the value can get to `refreshMs`.
 */
export function createLiveStore<T>(opts: LiveStoreOptions<T>): LiveStore<T> {
  const now = opts.now ?? (() => Date.now());
  const listeners = new Set<() => void>();
  let value: T | undefined;
  let lastRunMs = -Infinity;
  let interval: ReturnType<typeof setInterval> | null = null;
  let quick: ReturnType<typeof setTimeout> | null = null;
  let unwatch: (() => void) | null = null;

  const run = () => {
    value = opts.compute();
    lastRunMs = now();
    for (const l of listeners) l();
  };
  const onChange = () => {
    if (quick || value === undefined || !opts.isEmpty(value)) return;
    quick = setTimeout(() => { quick = null; run(); }, opts.quickMs);
  };

  return {
    get() {
      if (value === undefined) {
        value = opts.compute();
        lastRunMs = now();
      }
      return value;
    },
    subscribe(listener) {
      listeners.add(listener);
      if (listeners.size === 1) {
        // Back after nobody listened: the value may be old.
        if (now() - lastRunMs >= opts.refreshMs) run();
        interval = setInterval(run, opts.refreshMs);
        unwatch = opts.watch(onChange);
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        if (interval) clearInterval(interval);
        if (quick) clearTimeout(quick);
        interval = quick = null;
        unwatch?.();
        unwatch = null;
      };
    },
  };
}
