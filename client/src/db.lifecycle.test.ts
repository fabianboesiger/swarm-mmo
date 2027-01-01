import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The connect/reconnect state machine in db.ts, driven through a fake SDK connection: which
 * attempt a late answer, a booked retry or a token verdict belongs to.
 */

const TOKEN_KEY = "spacetimedb_token";

interface FakeConn {
  connected(token: string): void;
  connectError(message: string): void;
  /** Subscriptions in the order they were opened; call one to apply it. */
  applied: Array<() => void>;
  disconnected: number;
}

const conns: FakeConn[] = [];

vi.mock("./attestation", () => ({ startAttestation: vi.fn(), stopAttestation: vi.fn() }));
vi.mock("./generated", () => ({
  DbConnection: {
    builder() {
      let onConnect: (c: unknown, identity: unknown, token: string) => void = () => {};
      let onConnectError: (c: unknown, err: Error) => void = () => {};
      const builder = {
        withUri: () => builder,
        withDatabaseName: () => builder,
        withToken: () => builder,
        withCompression: () => builder,
        withLightMode: () => builder,
        onConnect(cb: typeof onConnect) { onConnect = cb; return builder; },
        onDisconnect: () => builder,
        onConnectError(cb: typeof onConnectError) { onConnectError = cb; return builder; },
        build() {
          const fake: FakeConn = {
            applied: [],
            disconnected: 0,
            connected: (token) => onConnect(sdk, { toHexString: () => "ab" }, token),
            connectError: (message) => onConnectError(sdk, new Error(message)),
          };
          const sdk = {
            db: { identity_link: { iter: () => [] } },
            disconnect: () => { fake.disconnected++; },
            subscriptionBuilder() {
              const sub = {
                onApplied(cb: () => void) { fake.applied.push(cb); return sub; },
                onError: () => sub,
                subscribe: () => ({ unsubscribe: () => {} }),
              };
              return sub;
            },
          };
          conns.push(fake);
          return sdk;
        },
      };
      return builder;
    },
  },
}));

let storage: Map<string, string>;
let win: EventTarget;

beforeEach(() => {
  vi.useFakeTimers();
  vi.resetModules();
  conns.length = 0;
  storage = new Map();
  win = Object.assign(new EventTarget(), {
    location: { protocol: "http:", host: "localhost" },
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => { storage.set(k, v); },
      removeItem: (k: string) => { storage.delete(k); },
    },
  });
  vi.stubGlobal("window", win);
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

/** Let both initial subscriptions of `c` apply. */
function finish(c: FakeConn) {
  c.applied[0]();
  c.applied[1]();
}

describe("connection lifecycle", () => {
  it("keeps a connection whose data arrives just after the watchdog gave up on it", async () => {
    const db = await import("./db");
    db.connect();
    conns[0].connected("t");
    vi.advanceTimersByTime(15_000); // the watchdog fires and books a retry
    finish(conns[0]);
    expect(db.isConnectionLive()).toBe(true);

    vi.advanceTimersByTime(120_000);
    expect(conns).toHaveLength(1);
    expect(conns[0].disconnected).toBe(0);
    expect(db.isConnectionLive()).toBe(true);
  });

  it("retries at once when the network returns after a failed attempt", async () => {
    const db = await import("./db");
    db.connect();
    conns[0].connectError("Failed to verify token");
    expect(conns).toHaveLength(1);

    win.dispatchEvent(new Event("online"));
    expect(conns).toHaveLength(2);
  });

  it("leaves an attempt still being built alone when the network returns", async () => {
    const db = await import("./db");
    db.connect();
    win.dispatchEvent(new Event("online"));
    expect(conns).toHaveLength(1);
  });

  it("does not drop a token stored while the old one was being checked", async () => {
    storage.set(TOKEN_KEY, "old");
    let answer: (res: { status: number }) => void = () => {};
    vi.stubGlobal("fetch", () => new Promise((resolve) => { answer = resolve; }));
    const db = await import("./db");
    const invalid = vi.fn();
    db.onTokenInvalid(invalid);

    db.connect();
    for (let i = 0; i < 3; i++) {
      conns[conns.length - 1].connectError("Failed to verify token");
      if (i < 2) vi.advanceTimersByTime(5_000);
    }
    db.reconnectWithToken("new"); // the player logs in meanwhile
    answer({ status: 401 });
    await vi.advanceTimersByTimeAsync(0);

    expect(storage.get(TOKEN_KEY)).toBe("new");
    expect(invalid).not.toHaveBeenCalled();
  });

  it("drops a token the exchange rejects", async () => {
    storage.set(TOKEN_KEY, "old");
    vi.stubGlobal("fetch", () => Promise.resolve({ status: 401 }));
    const db = await import("./db");
    const invalid = vi.fn();
    db.onTokenInvalid(invalid);

    db.connect();
    for (let i = 0; i < 3; i++) {
      conns[conns.length - 1].connectError("Failed to verify token");
      if (i < 2) vi.advanceTimersByTime(5_000);
    }
    await vi.advanceTimersByTimeAsync(0);

    expect(storage.has(TOKEN_KEY)).toBe(false);
    expect(invalid).toHaveBeenCalledTimes(1);
  });
});
