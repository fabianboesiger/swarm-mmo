import { describe, it, expect } from "vitest";
import {
  identityFromUpgradeUrl,
  identityFromWebsocketToken,
  websocketTokenUrl,
  AttestationCache,
  socketsToPromote,
  attestClaimAllowed,
  type PromotableSocket,
} from "./socketIdentity";

/** A real-shaped JWT with the given payload, unsigned — `identityFromUpgradeUrl` never
 *  checks the signature, so the third segment can be anything. */
function jwt(payload: unknown): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ typ: "JWT", alg: "ES256" })}.${b64(payload)}.sig`;
}

describe("identityFromUpgradeUrl", () => {
  it("reads hex_identity off a real-shaped token", () => {
    const token = jwt({ hex_identity: "C200ABCDEF", sub: "x", iss: "y" });
    expect(identityFromUpgradeUrl(`/v1/database/m/subscribe?token=${token}`))
      .toBe("c200abcdef");
  });

  it("returns null for no token at all", () => {
    // The case a brand-new browser's first socket always is.
    expect(identityFromUpgradeUrl("/v1/database/m/subscribe?compression=None")).toBeNull();
  });

  it("returns null for a token that is not a JWT", () => {
    expect(identityFromUpgradeUrl("/v1/database/m/subscribe?token=not-a-jwt")).toBeNull();
  });

  it("returns null for a payload with no hex_identity claim", () => {
    const token = jwt({ sub: "x", iss: "y" });
    expect(identityFromUpgradeUrl(`/v1/database/m/subscribe?token=${token}`)).toBeNull();
  });

  it("returns null for a payload segment that is not JSON", () => {
    const token = `${Buffer.from("{}").toString("base64url")}.not-json.sig`;
    expect(identityFromUpgradeUrl(`/v1/database/m/subscribe?token=${token}`)).toBeNull();
  });

  it("returns null for a malformed url rather than throwing", () => {
    expect(identityFromUpgradeUrl("://not a url")).toBeNull();
  });

  it("returns null for a claim that is not valid identity hex", () => {
    // Interpolated straight into SQL as x'...' by server.ts callers, so anything that is
    // not hex must never come back trusted.
    const token = jwt({ hex_identity: "not-hex; DROP TABLE player", sub: "x", iss: "y" });
    expect(identityFromUpgradeUrl(`/v1/database/m/subscribe?token=${token}`)).toBeNull();
  });
});

describe("identityFromWebsocketToken", () => {
  it("reads hex_identity directly off the token, lowercased", () => {
    const token = jwt({ hex_identity: "C200ABCDEF", sub: "x", iss: "y" });
    expect(identityFromWebsocketToken(token)).toBe("c200abcdef");
  });

  it("returns null for a non-hex claim", () => {
    const token = jwt({ hex_identity: "zz", sub: "x", iss: "y" });
    expect(identityFromWebsocketToken(token)).toBeNull();
  });

  it("returns null for an empty claim", () => {
    const token = jwt({ hex_identity: "", sub: "x", iss: "y" });
    expect(identityFromWebsocketToken(token)).toBeNull();
  });

  it("returns null for a payload with no hex_identity claim", () => {
    const token = jwt({ sub: "x", iss: "y" });
    expect(identityFromWebsocketToken(token)).toBeNull();
  });

  it("returns null for a token that is not three dot-separated parts", () => {
    expect(identityFromWebsocketToken("not-a-jwt")).toBeNull();
  });
});

describe("websocketTokenUrl", () => {
  it("resolves against a base with no trailing slash", () => {
    expect(websocketTokenUrl("http://spacetimedb.internal:3000"))
      .toBe("http://spacetimedb.internal:3000/v1/identity/websocket-token");
  });

  it("resolves against a base that already has a trailing slash", () => {
    expect(websocketTokenUrl("http://spacetimedb.internal:3000/"))
      .toBe("http://spacetimedb.internal:3000/v1/identity/websocket-token");
  });
});

describe("AttestationCache", () => {
  it("is not attested with an empty cache", () => {
    const cache = new AttestationCache();
    expect(cache.isAttested("abc", 0)).toBe(false);
  });

  it("marks a direct identity attested", () => {
    const cache = new AttestationCache();
    cache.mark("abc", 1000, 0);
    expect(cache.isAttested("abc", 999)).toBe(true);
    expect(cache.isAttested("abc", 1000), "expiry is exclusive").toBe(false);
  });

  it("still knows an account whose attestation has lapsed, and forgets one whose row is gone", () => {
    // A returning player reconnects before re-solving; the lapsed row is what earns the full
    // tier instead of a 6 MB burst their own snapshot overruns. Through the device link too.
    const cache = new AttestationCache();
    cache.replace(
      [{ identityHex: "primary", expiresAtMs: 1000 }],
      [{ deviceHex: "device", primaryHex: "primary" }],
      0,
    );
    expect(cache.isAttested("device", 5000)).toBe(false);
    expect(cache.everAttested("device")).toBe(true);
    expect(cache.everAttested("stranger")).toBe(false);
    // A revoked row is deleted, so the next reload drops it.
    cache.replace([], [], 10_000);
    expect(cache.everAttested("primary")).toBe(false);
  });

  it("resolves a linked device to its primary before marking or checking", () => {
    const cache = new AttestationCache();
    cache.replace([], [{ deviceHex: "device", primaryHex: "primary" }], 0);
    cache.mark("device", 1000, 0);
    // The row lands on the primary, same as record_attestation resolves it server-side.
    expect(cache.isAttested("device", 500)).toBe(true);
    expect(cache.isAttested("primary", 500), "the primary itself was not credited").toBe(true);
  });

  it("mark keys on the resolved primary even when it is the caller's own device", () => {
    const cache = new AttestationCache();
    cache.mark("solo", 1000, 0);
    expect(cache.primary("solo")).toBe("solo");
    expect(cache.isAttested("solo", 500)).toBe(true);
  });

  it("replace loads a fresh snapshot", () => {
    const cache = new AttestationCache();
    cache.replace(
      [{ identityHex: "a", expiresAtMs: 1000 }, { identityHex: "b", expiresAtMs: 2000 }],
      [{ deviceHex: "device-of-a", primaryHex: "a" }],
      0,
    );
    expect(cache.isAttested("a", 500)).toBe(true);
    expect(cache.isAttested("device-of-a", 500), "the link was not loaded").toBe(true);
    expect(cache.isAttested("b", 1500)).toBe(true);
    expect(cache.isAttested("b", 2000)).toBe(false);
  });

  it("replace drops an identity the new snapshot no longer carries", () => {
    const cache = new AttestationCache();
    cache.replace([{ identityHex: "a", expiresAtMs: 1000 }], [], 0);
    cache.replace([], [], 100);
    expect(cache.isAttested("a", 500), "a stale attestation survived a refresh").toBe(false);
  });

  it("a mark stamped after the refresh's query started survives the replace", () => {
    // The race this exists for: `/api/attest` succeeds and marks the identity while a
    // periodic refresh is mid-flight, on a snapshot taken before the reducer committed.
    // Without this, the just-attested identity would read as unattested for up to one
    // refresh interval.
    const cache = new AttestationCache();
    const queryStartedAtMs = 1000;
    cache.mark("fresh", 90_000, 1500); // lands strictly after the query started
    cache.replace([], [], queryStartedAtMs); // the stale snapshot never saw "fresh"
    expect(cache.isAttested("fresh", 2000), "the race dropped a just-attested identity").toBe(true);
  });

  it("a mark stamped before the refresh's query started does not survive it", () => {
    // The ordinary case: the snapshot is newer than the mark, so the snapshot wins — this
    // is what lets an expired or revoked attestation actually clear from the cache.
    const cache = new AttestationCache();
    cache.mark("old", 90_000, 0);
    cache.replace([], [], 1000); // the query ran after the mark and saw nothing
    expect(cache.isAttested("old", 500)).toBe(false);
  });

  it("a mark older than the snapshot is forgotten, not just superseded", () => {
    // Without pruning, `markedAt` grows by one entry for every solve this replica has ever
    // seen, for the life of the process — this is the leak `stats()` exists to make visible.
    const cache = new AttestationCache();
    cache.mark("old", 90_000, 0);
    cache.replace([], [], 1000);
    expect(cache.stats().marked).toBe(0);
  });

  it("a mark newer than the snapshot survives one refresh, then is dropped by the next", () => {
    const cache = new AttestationCache();
    cache.mark("fresh", 90_000, 1500);
    cache.replace([], [], 1000); // query predates the mark: carried forward
    expect(cache.stats().marked).toBe(1);
    cache.replace([{ identityHex: "fresh", expiresAtMs: 90_000 }], [], 2000); // now it does not
    expect(cache.stats().marked).toBe(0);
  });
});

describe("socketsToPromote", () => {
  function socket(over: Partial<PromotableSocket>): PromotableSocket {
    return { primaryHex: null, deviceHex: null, address: "1.2.3.4", startedAtMs: 0, ...over };
  }

  it("promotes every live socket for the attested identity", () => {
    const a = socket({ primaryHex: "p", deviceHex: "p" });
    const b = socket({ primaryHex: "p", deviceHex: "linked-device" });
    const other = socket({ primaryHex: "someone-else", deviceHex: "someone-else" });
    expect(socketsToPromote([a, b, other], "p", 0)).toEqual([a, b]);
  });

  it("promotes at most one anonymous socket, and only when an address is given", () => {
    const anon = socket({ deviceHex: null, address: "9.9.9.9", startedAtMs: 100 });
    expect(socketsToPromote([anon], "p", 200), "no address means no anonymous promotion")
      .toEqual([]);
    expect(socketsToPromote([anon], "p", 200, "9.9.9.9")).toEqual([anon]);
  });

  it("promotes the MOST RECENT anonymous socket, not every one, at that address", () => {
    const older = socket({ deviceHex: null, address: "9.9.9.9", startedAtMs: 100 });
    const newer = socket({ deviceHex: null, address: "9.9.9.9", startedAtMs: 200 });
    // One solve buys one promotion. Without this bound, four anonymous sockets behind one
    // address would all be promoted by a single attest.
    expect(socketsToPromote([older, newer], "p", 300, "9.9.9.9")).toEqual([newer]);
  });

  it("never promotes an anonymous socket from a different address", () => {
    const neighbour = socket({ deviceHex: null, address: "8.8.8.8", startedAtMs: 100 });
    expect(socketsToPromote([neighbour], "p", 200, "9.9.9.9")).toEqual([]);
  });

  it("never promotes an anonymous socket outside the promotion window", () => {
    const stale = socket({ deviceHex: null, address: "9.9.9.9", startedAtMs: 0 });
    expect(socketsToPromote([stale], "p", 3 * 60_000 + 1, "9.9.9.9")).toEqual([]);
  });

  it("does not double-promote an identified socket by also matching it as anonymous", () => {
    const identified = socket({ primaryHex: "p", deviceHex: "p", address: "9.9.9.9", startedAtMs: 100 });
    expect(socketsToPromote([identified], "p", 200, "9.9.9.9")).toEqual([identified]);
  });
});

describe("attestClaimAllowed", () => {
  it("lets a session attest its own identity", () => {
    expect(attestClaimAllowed("aa", "aa", "aa")).toBe(true);
  });

  it("lets a linked device attest the account it logged into", () => {
    expect(attestClaimAllowed("device", "primary", "primary")).toBe(true);
    expect(attestClaimAllowed("device", "primary", "device")).toBe(true);
  });

  it("refuses an identity the session does not own", () => {
    // The farming pattern: one solver naming identities that play from elsewhere.
    expect(attestClaimAllowed("aa", "aa", "bb")).toBe(false);
    expect(attestClaimAllowed("device", "primary", "someone-else")).toBe(false);
  });
});
