import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  offsetFrom,
  sampleServerTime,
  serverClockOffsetMs,
  serverNow,
  resetServerClock,
  sampleFromEvent,
  SAMPLE_WINDOW_MS,
  type ClockSample,
} from "./serverClock";

describe("offsetFrom", () => {
  it("is zero with no samples", () => {
    expect(offsetFrom([], 10_000)).toBe(0);
  });

  it("matches the one sample it has", () => {
    const samples: ClockSample[] = [{ offsetMs: 5000, atMs: 1000 }];
    expect(offsetFrom(samples, 1000)).toBe(5000);
  });

  it("does not lower the estimate for a later, smaller sample", () => {
    // A later sample with more latency reads a smaller lower bound; the true offset has
    // not shrunk, so the estimate must not either.
    const samples: ClockSample[] = [
      { offsetMs: 5000, atMs: 1000 },
      { offsetMs: 3000, atMs: 2000 },
    ];
    expect(offsetFrom(samples, 2000)).toBe(5000);
  });

  it("does raise the estimate for a later, larger sample", () => {
    const samples: ClockSample[] = [
      { offsetMs: 3000, atMs: 1000 },
      { offsetMs: 5000, atMs: 2000 },
    ];
    expect(offsetFrom(samples, 2000)).toBe(5000);
  });

  it("drops an expired sample even when it was the largest", () => {
    // A stale high offset must not stand forever: once the old sample falls out of the
    // window, a fresh smaller one takes over rather than the max including the expired one.
    const samples: ClockSample[] = [
      { offsetMs: 5000, atMs: 1000 },
      { offsetMs: 2000, atMs: 1000 + SAMPLE_WINDOW_MS },
    ];
    expect(offsetFrom(samples, 1000 + SAMPLE_WINDOW_MS + 1)).toBe(2000);
  });

  it("falls back to the newest sample once every sample has expired", () => {
    // Rather than snapping to zero (which would jump the whole world by the true offset
    // the moment a session goes quiet), the last known offset stands until a fresh sample
    // replaces it.
    const samples: ClockSample[] = [
      { offsetMs: 3000, atMs: 1000 },
      { offsetMs: 5000, atMs: 2000 },
    ];
    expect(offsetFrom(samples, 2000 + SAMPLE_WINDOW_MS + 1)).toBe(5000);
  });
});

describe("sampleServerTime / serverNow", () => {
  beforeEach(() => {
    resetServerClock();
  });

  it("reads Date.now() with no samples", () => {
    vi.useFakeTimers();
    vi.setSystemTime(123_456);
    expect(serverNow()).toBe(123_456);
    vi.useRealTimers();
  });

  it("shifts serverNow() forward by the observed offset", () => {
    // The server's clock is 5 s ahead, observed instantly (no latency).
    sampleServerTime(10_000, 5_000);
    expect(serverClockOffsetMs()).toBe(5_000);
    expect(serverNow()).toBeGreaterThanOrEqual(Date.now() + 5_000 - 5);
  });

  it("never runs behind the server timestamp that produced the offset", () => {
    // The invariant the fix depends on: a swarm's `serverNow() - launch_time` must not go
    // negative for a launch the client has already received, i.e. `serverNow()` must not
    // undershoot the server time a sample was taken at.
    vi.useFakeTimers();
    const localMs = 1_000_000;
    vi.setSystemTime(localMs);
    const serverMs = localMs + 1_000; // 1 s of one-way latency when the sample arrived
    sampleServerTime(serverMs); // localMs defaults to Date.now(), i.e. the mocked clock
    // Read immediately after, on the same (mocked) clock: serverNow() must be at least the
    // server time the sample reported.
    expect(serverNow()).toBeGreaterThanOrEqual(serverMs);
    vi.useRealTimers();
  });

  it("ignores non-finite samples", () => {
    sampleServerTime(Number.NaN, 1_000);
    expect(serverClockOffsetMs()).toBe(0);
  });
});

describe("sampleFromEvent", () => {
  beforeEach(() => {
    resetServerClock();
  });

  it("samples a Reducer event's timestamp", () => {
    const ctx = {
      event: {
        tag: "Reducer",
        value: { timestamp: { toMillis: () => 42_000n } },
      },
    };
    vi.useFakeTimers();
    vi.setSystemTime(40_000);
    sampleFromEvent(ctx);
    vi.useRealTimers();
    expect(serverClockOffsetMs()).toBe(2_000);
  });

  it("ignores a non-Reducer event", () => {
    sampleFromEvent({ event: { tag: "SubscribeApplied" } });
    expect(serverClockOffsetMs()).toBe(0);
  });

  it("ignores a context with no event", () => {
    sampleFromEvent({});
    expect(serverClockOffsetMs()).toBe(0);
  });

  it("takes one sample for a transaction's many row callbacks, the first", () => {
    // Every row of one transaction carries its timestamp; the later rows arrive later, so
    // their offsets are smaller and could never have raised the estimate.
    const ctx = { event: { tag: "Reducer", value: { timestamp: { toMillis: () => 42_000n } } } };
    vi.useFakeTimers();
    vi.setSystemTime(40_000);
    sampleFromEvent(ctx);
    vi.setSystemTime(40_500);
    sampleFromEvent(ctx);
    expect(serverClockOffsetMs()).toBe(2_000);
    vi.useRealTimers();
  });

  it("still samples the next transaction", () => {
    sampleServerTime(42_000, 40_000);
    sampleServerTime(45_000, 40_100);
    expect(serverClockOffsetMs()).toBe(4_900);
  });

  it("stays fast when one transaction rewrites a whole 80k-planet empire", () => {
    // Buying Construction rewrites every planet the player holds. Before repeats were
    // skipped, each of these callbacks walked every sample taken so far: at this size that
    // froze the tab for about a minute.
    const at = Date.now() + 1_000;
    const ctx = { event: { tag: "Reducer", value: { timestamp: { toMillis: () => at } } } };
    const start = performance.now();
    for (let i = 0; i < 80_000; i++) sampleFromEvent(ctx);
    expect(performance.now() - start).toBeLessThan(1_000);
  });
});
