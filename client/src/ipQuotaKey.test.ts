import { describe, it, expect } from "vitest";
import { ipQuotaKey, quotaAddress } from "./ipQuotaKey";

describe("quotaAddress", () => {
  it("counts an IPv4 address on its own, not its /24", () => {
    expect(quotaAddress("203.0.113.7")).toBe("203.0.113.7");
  });

  it("reduces an IPv4-mapped IPv6 peer to the bare address", () => {
    expect(quotaAddress("::ffff:203.0.113.7")).toBe("203.0.113.7");
  });

  it("counts IPv6 by its /64", () => {
    expect(quotaAddress("2001:db8:1:2:aaaa::1")).toBe(quotaAddress("2001:db8:1:2:bbbb::9"));
    expect(quotaAddress("2001:db8:1:2::1")).not.toBe(quotaAddress("2001:db8:1:3::1"));
  });
});

describe("ipQuotaKey", () => {
  it("is stable for one address and secret", () => {
    expect(ipQuotaKey("203.0.113.7", "s")).toBe(ipQuotaKey("203.0.113.7", "s"));
    expect(ipQuotaKey("203.0.113.7", "s")).toMatch(/^[0-9a-f]{32}$/);
  });

  it("separates neighbouring addresses and different secrets", () => {
    expect(ipQuotaKey("203.0.113.7", "s")).not.toBe(ipQuotaKey("203.0.113.8", "s"));
    expect(ipQuotaKey("203.0.113.7", "s")).not.toBe(ipQuotaKey("203.0.113.7", "t"));
  });

  it("gives a mapped and a bare IPv4 peer the same key", () => {
    expect(ipQuotaKey("::ffff:203.0.113.7", "s")).toBe(ipQuotaKey("203.0.113.7", "s"));
  });

  it("refuses to run without a secret", () => {
    expect(() => ipQuotaKey("203.0.113.7", "")).toThrow();
  });
});
