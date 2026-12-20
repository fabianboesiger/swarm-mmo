import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createLiveStore, type StoreVisibility } from "./liveStore";

function setup(initial: number, visibility?: StoreVisibility) {
  let source = initial;
  let fire: (() => void) | null = null;
  const compute = vi.fn(() => source);
  const store = createLiveStore({
    compute,
    watch: (onChange) => { fire = onChange; return () => { fire = null; }; },
    refreshMs: 3000,
    isEmpty: (v) => v === 0,
    quickMs: 200,
    visibility,
  });
  return { store, compute, set: (v: number) => { source = v; }, change: () => fire?.(), watching: () => fire !== null };
}

function pageVisibility(initial = true) {
  let visible = initial;
  const listeners = new Set<() => void>();
  const source: StoreVisibility = {
    isVisible: () => visible,
    watch: (fn) => { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
  return {
    source,
    listeners,
    set: (value: boolean) => { visible = value; for (const fn of listeners) fn(); },
  };
}

describe("createLiveStore", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("computes once for any number of readers, then once per refresh", () => {
    const s = setup(5);
    s.store.get();
    s.store.subscribe(() => {});
    s.store.subscribe(() => {});
    expect(s.compute).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(9000);
    expect(s.compute).toHaveBeenCalledTimes(4);
  });

  it("ignores row changes while it has a value, and catches up at the next tick", () => {
    const s = setup(5);
    const seen = vi.fn();
    s.store.subscribe(seen);
    s.set(6);
    for (let i = 0; i < 20; i++) { s.change(); vi.advanceTimersByTime(100); }
    // 2 s of constant changes: no extra recomputes.
    expect(s.compute).toHaveBeenCalledTimes(1);
    expect(s.store.get()).toBe(5);
    vi.advanceTimersByTime(1000);
    expect(s.store.get()).toBe(6);
    expect(seen).toHaveBeenCalled();
  });

  it("recomputes soon after the first rows arrive while it is empty", () => {
    const s = setup(0);
    s.store.subscribe(() => {});
    s.set(1);
    s.change();
    s.change();
    vi.advanceTimersByTime(200);
    expect(s.store.get()).toBe(1);
    expect(s.compute).toHaveBeenCalledTimes(2);
  });

  it("stops its timer and listeners when the last reader leaves, and refreshes on return", () => {
    const s = setup(5);
    const off = s.store.subscribe(() => {});
    expect(s.watching()).toBe(true);
    off();
    expect(s.watching()).toBe(false);
    vi.advanceTimersByTime(10_000);
    expect(s.compute).toHaveBeenCalledTimes(1);
    s.set(9);
    s.store.subscribe(() => {});
    expect(s.store.get()).toBe(9);
  });

  it("stops refreshing while hidden and publishes current totals immediately on return", () => {
    const visibility = pageVisibility();
    const s = setup(5, visibility.source);
    const seen = vi.fn();
    const off = s.store.subscribe(seen);
    visibility.set(false);
    s.set(9);
    s.change();
    vi.advanceTimersByTime(30_000);
    expect(s.compute).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    visibility.set(true);
    expect(s.store.get()).toBe(9);
    expect(s.compute).toHaveBeenCalledTimes(2);
    s.set(10);
    vi.advanceTimersByTime(3000);
    expect(s.store.get()).toBe(10);
    off();
    expect(visibility.listeners.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    visibility.set(false);
    visibility.set(true);
    expect(s.compute).toHaveBeenCalledTimes(3);
  });

  it("cancels a pending empty-store refresh when hidden", () => {
    const visibility = pageVisibility();
    const s = setup(0, visibility.source);
    s.store.subscribe(() => {});
    s.set(1);
    s.change();
    visibility.set(false);
    vi.advanceTimersByTime(500);
    expect(s.compute).toHaveBeenCalledTimes(1);
    visibility.set(true);
    expect(s.store.get()).toBe(1);
  });

  it("does not start timers when subscribed in a hidden page", () => {
    const visibility = pageVisibility(false);
    const s = setup(2, visibility.source);
    expect(s.store.get()).toBe(2);
    const off = s.store.subscribe(() => {});
    s.set(3);
    vi.advanceTimersByTime(10_000);
    expect(s.compute).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
    visibility.set(true);
    expect(s.store.get()).toBe(3);
    off();
  });
});
