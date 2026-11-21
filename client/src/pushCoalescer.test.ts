import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PushCoalescer } from "./pushCoalescer";

describe("PushCoalescer", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("sends the first update at once and collapses a burst into one trailing send", () => {
    const sent: number[] = [];
    const c = new PushCoalescer<number>(30_000, (v) => sent.push(v));

    for (let i = 1; i <= 100; i++) c.offer("log-1", i);
    expect(sent).toEqual([1]);

    vi.advanceTimersByTime(30_000);
    expect(sent).toEqual([1, 100]);
  });

  it("keeps sending at most once per interval while updates continue", () => {
    const sent: number[] = [];
    const c = new PushCoalescer<number>(1_000, (v) => sent.push(v));
    for (let t = 0; t < 5_000; t += 100) {
      c.offer("k", t);
      vi.advanceTimersByTime(100);
    }
    vi.advanceTimersByTime(2_000);
    // One immediate send plus one per elapsed interval, never one per update.
    expect(sent.length).toBeLessThanOrEqual(6);
    expect(sent[sent.length - 1]).toBe(4_900);
  });

  it("forgets a key once it goes quiet", () => {
    const c = new PushCoalescer<number>(1_000, () => {});
    c.offer("a", 1);
    expect(c.size).toBe(1);
    vi.advanceTimersByTime(1_000);
    expect(c.size).toBe(0);
  });

  it("does not delay independent keys", () => {
    const sent: string[] = [];
    const c = new PushCoalescer<string>(1_000, (v) => sent.push(v));
    c.offer("a", "a1");
    c.offer("b", "b1");
    expect(sent).toEqual(["a1", "b1"]);
  });
});
