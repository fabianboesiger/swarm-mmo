// A value computed from the connection's cache, shared by every component that reads it
// and recomputed on a fixed timer instead of once per reader and per row event.

export interface LiveStore<T> {
  /** The latest value. Stable between recomputes, as `useSyncExternalStore` requires. */
  get(): T;
  /** Start listening. The timer and the row listeners run only while someone listens. */
  subscribe(listener: () => void): () => void;
}

export interface StoreVisibility {
  isVisible(): boolean;
  watch(onChange: () => void): () => void;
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
  /** Defaults to document visibility in the browser; injectable for tests. */
  visibility?: StoreVisibility;
}

/**
 * Row changes do not trigger a recompute on their own (beyond the empty case): a large
 * empire with automations changes rows every second, and the fixed timer already bounds how
 * stale the value can get to `refreshMs`.
 */
export function createLiveStore<T>(opts: LiveStoreOptions<T>): LiveStore<T> {
  const now = opts.now ?? (() => Date.now());
  const visibility = opts.visibility ?? (typeof document === "undefined" ? undefined : {
    isVisible: () => !document.hidden,
    watch: (onChange: () => void) => {
      document.addEventListener("visibilitychange", onChange);
      return () => document.removeEventListener("visibilitychange", onChange);
    },
  });
  const isVisible = () => visibility?.isVisible() ?? true;
  const listeners = new Set<() => void>();
  let value: T | undefined;
  let lastRunMs = -Infinity;
  let interval: ReturnType<typeof setInterval> | null = null;
  let quick: ReturnType<typeof setTimeout> | null = null;
  let unwatch: (() => void) | null = null;
  let unwatchVisibility: (() => void) | null = null;

  const run = () => {
    if (!isVisible()) return;
    value = opts.compute();
    lastRunMs = now();
    for (const l of listeners) l();
  };
  const onChange = () => {
    if (!isVisible() || quick || value === undefined || !opts.isEmpty(value)) return;
    quick = setTimeout(() => { quick = null; run(); }, opts.quickMs);
  };
  const stopTimers = () => {
    if (interval) clearInterval(interval);
    if (quick) clearTimeout(quick);
    interval = quick = null;
  };
  const onVisibility = () => {
    stopTimers();
    if (!isVisible() || listeners.size === 0) return;
    run();
    interval = setInterval(run, opts.refreshMs);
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
        if (isVisible()) {
          if (now() - lastRunMs >= opts.refreshMs) run();
          interval = setInterval(run, opts.refreshMs);
        }
        unwatch = opts.watch(onChange);
        unwatchVisibility = visibility?.watch(onVisibility) ?? null;
      }
      return () => {
        listeners.delete(listener);
        if (listeners.size > 0) return;
        stopTimers();
        unwatch?.();
        unwatch = null;
        unwatchVisibility?.();
        unwatchVisibility = null;
      };
    },
  };
}
