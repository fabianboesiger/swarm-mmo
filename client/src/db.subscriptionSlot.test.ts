import { describe, expect, it, vi } from "vitest";
import { SubscriptionSlot, TiledSubscription, type SubscriptionSource } from "./db";

/**
 * A fake connection that records every subscription it opens and lets the test fire its
 * applied/error callbacks by hand, in whatever order a real server might.
 */
function fakeSource() {
  const subs: Array<{
    queries: string[];
    unsubscribed: number;
    applied: () => void;
    error: () => void;
  }> = [];
  const source: SubscriptionSource = {
    subscriptionBuilder() {
      let applied = () => {};
      let error = () => {};
      const builder = {
        onApplied(cb: () => void) { applied = cb; return builder; },
        onError(cb: (ctx: { event?: unknown }) => void) { error = () => cb({ event: "test" }); return builder; },
        subscribe(queries: string[]) {
          const sub = { queries, unsubscribed: 0, applied: () => applied(), error: () => error() };
          subs.push(sub);
          return { unsubscribe: () => { sub.unsubscribed++; } };
        },
      };
      return builder;
    },
  };
  return { source, subs };
}

describe("SubscriptionSlot", () => {
  it("a superseded subscription erroring late does not reset its replacement", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { source, subs } = fakeSource();
    const onLost = vi.fn();
    const slot = new SubscriptionSlot("Test", onLost, () => source);

    slot.swap("a", ["A"]);
    slot.swap("b", ["B"]);
    subs[1].applied(); // B is live and releases A
    expect(subs[0].unsubscribed).toBe(1);

    subs[0].error(); // A's error arrives after it was replaced
    expect(onLost).not.toHaveBeenCalled();

    // Still holding B's shape, so the same shape is a no-op, not a third subscription.
    slot.swap("b", ["B"]);
    expect(subs).toHaveLength(2);

    // And the next real change releases B, which a clobbered slot would have leaked.
    slot.swap("c", ["C"]);
    subs[2].applied();
    expect(subs[1].unsubscribed).toBe(1);
  });

  it("the current subscription erroring forgets the shape so the next swap resubscribes", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { source, subs } = fakeSource();
    const onLost = vi.fn();
    const slot = new SubscriptionSlot("Test", onLost, () => source);

    slot.swap("a", ["A"]);
    subs[0].error();
    expect(onLost).toHaveBeenCalledTimes(1);

    slot.swap("a", ["A"]);
    expect(subs).toHaveLength(2);
  });

  it("clearing a held subscription tells the caller its rows are gone", () => {
    // Releasing a hidden tab's viewport goes through `clear`. The galaxy-cluster view kept
    // its coverage record otherwise, and never asked for its suns again on return.
    const { source, subs } = fakeSource();
    const onLost = vi.fn();
    const slot = new SubscriptionSlot("Test", onLost, () => source);

    slot.clear();
    expect(onLost).not.toHaveBeenCalled();

    slot.swap("a", ["A"]);
    slot.clear();
    expect(subs[0].unsubscribed).toBe(1);
    expect(onLost).toHaveBeenCalledTimes(1);
  });
});

describe("TiledSubscription", () => {
  it("a dropped tile erroring late does not orphan the subscription that replaced it", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { source, subs } = fakeSource();
    const tiles = new TiledSubscription("Test", () => source);
    const queries = (key: string) => [key];

    tiles.hold(["a"], queries);
    tiles.hold([], queries); // panned away
    tiles.hold(["a"], queries); // and back
    subs[0].error();

    tiles.hold(["a"], queries);
    expect(subs).toHaveLength(2);
    tiles.hold([], queries);
    expect(subs[1].unsubscribed).toBe(1);
  });

  it("re-subscribes a tile whose own subscription failed", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { source, subs } = fakeSource();
    const tiles = new TiledSubscription("Test", () => source);

    tiles.hold(["a"], (key) => [key]);
    subs[0].error();
    tiles.hold(["a"], (key) => [key]);
    expect(subs).toHaveLength(2);
  });
});
