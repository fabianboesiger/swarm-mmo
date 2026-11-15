import { describe, it, expect } from "vitest";
import { admissionKey, clientAddress, isIdentityKey, SocketCap } from "./socketCap";

describe("clientAddress", () => {
  it("takes the right-most forwarded entry, which is the one the caller cannot forge", () => {
    // The regression this exists for. A client that sends its own X-Forwarded-For gets the
    // real peer appended by the proxy, so the left-most entry is attacker-chosen. Trusting
    // it would let one host present a fresh address per connection and ignore the cap.
    expect(clientAddress("1.2.3.4, 20.105.75.240", "10.0.0.1")).toBe("20.105.75.240");
    expect(clientAddress("evil, also-evil, 203.0.113.9", undefined)).toBe("203.0.113.9");
  });

  it("uses the single entry when there is only one proxy hop", () => {
    expect(clientAddress("203.0.113.9", "10.0.0.1")).toBe("203.0.113.9");
  });

  it("joins a repeated header the same way a comma-separated one reads", () => {
    // Node hands back an array when the header appears more than once.
    expect(clientAddress(["1.2.3.4", "203.0.113.9"], undefined)).toBe("203.0.113.9");
  });

  it("falls back to the socket address with no header, and never returns empty", () => {
    expect(clientAddress(undefined, "10.0.0.1")).toBe("10.0.0.1");
    expect(clientAddress("", "10.0.0.1")).toBe("10.0.0.1");
    expect(clientAddress("  ,  ", "10.0.0.1")).toBe("10.0.0.1");
    expect(clientAddress(undefined, undefined)).toBe("unknown");
  });
});

describe("SocketCap", () => {
  it("admits up to the cap and refuses past it, per address", () => {
    const cap = new SocketCap(2);
    expect(cap.take("a")).not.toBeNull();
    expect(cap.take("a")).not.toBeNull();
    expect(cap.take("a"), "a third socket from one address was admitted").toBeNull();
    // A different address is unaffected: the cap is per address, not global.
    expect(cap.take("b")).not.toBeNull();
    expect(cap.count("a")).toBe(2);
    expect(cap.count("b")).toBe(1);
  });

  it("frees the slot when a socket closes", () => {
    const cap = new SocketCap(1);
    const release = cap.take("a");
    expect(cap.take("a")).toBeNull();
    release?.();
    expect(cap.count("a")).toBe(0);
    expect(cap.take("a"), "the slot was not handed back").not.toBeNull();
  });

  it("releases once even when a socket reports both error and close", () => {
    // Both events fire for the same socket. Decrementing twice would leave the count below
    // what is really open, and after enough churn the address would be effectively uncapped
    // while still holding its sockets — the failure mode that makes the cap useless rather
    // than merely wrong.
    const cap = new SocketCap(2);
    const releaseFirst = cap.take("a");
    cap.take("a");
    releaseFirst?.();
    releaseFirst?.();
    expect(cap.count("a"), "a double release dropped a slot that is still open").toBe(1);
    expect(cap.take("a")).not.toBeNull();
    expect(cap.take("a"), "the cap stopped holding after a double release").toBeNull();
  });

  it("forgets an address once its last socket goes, rather than keeping a zero", () => {
    const cap = new SocketCap(4);
    const release = cap.take("a");
    release?.();
    expect(cap.summary().addresses, "an idle address is still being tracked").toBe(0);
  });

  it("summarises usage without naming anybody", () => {
    const cap = new SocketCap(2);
    cap.take("a");
    cap.take("a");
    cap.take("b");
    expect(cap.summary()).toEqual({ total: 3, addresses: 2, busiest: 2, atCap: 1 });
  });
});

describe("admissionKey", () => {
  it("counts an attested account as itself, so players behind one edge address do not share a slot", () => {
    const edge = "79.127.178.81";
    const a = admissionKey("c200c362aa", true, edge);
    const b = admissionKey("c2000defbb", true, edge);
    expect(a).not.toBe(b);
    expect(isIdentityKey(a)).toBe(true);

    // The production failure: four sockets on one edge address refused a fifth, unrelated
    // player. Keyed by account, each player's cap is their own.
    const cap = new SocketCap(4);
    for (let i = 0; i < 4; i++) expect(cap.take(a)).not.toBeNull();
    expect(cap.take(a), "a fifth socket for one account was admitted").toBeNull();
    expect(cap.take(b), "another account behind the same edge was refused").not.toBeNull();
  });

  it("keeps unattested and tokenless sockets on the address, so a fresh identity buys no new slot", () => {
    expect(admissionKey("c200c362aa", false, "1.2.3.4")).toBe("ip:1.2.3.4");
    expect(admissionKey(null, true, "1.2.3.4")).toBe("ip:1.2.3.4");
    expect(isIdentityKey(admissionKey(null, false, "1.2.3.4"))).toBe(false);
  });

  it("never lets an address collide with an identity of the same text", () => {
    expect(admissionKey("abc", true, "x")).not.toBe(admissionKey(null, false, "abc"));
  });
});
