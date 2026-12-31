import { describe, it, expect } from "vitest";
import { parsePushSubscription, capSubscriptionList, type PushSubscriptionData } from "./pushSubscription";
import { MAX_PUSH_ENDPOINT_LENGTH, MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER } from "./balance.generated";

// The same fixture the e2e suite posts, i.e. what a real PushSubscription.toJSON() gives.
const P256DH = "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM";
const AUTH = "tBHItJI5svbpez7KI4CCXg";
const ENDPOINT = "https://push.test.invalid/e2e-endpoint";

const body = (endpoint = ENDPOINT, keys = { p256dh: P256DH, auth: AUTH }) => ({ endpoint, keys });

/** An endpoint of exactly `length` characters, still a well-formed https URL. */
function endpointOfLength(length: number): string {
  const prefix = "https://push.test.invalid/";
  return prefix + "a".repeat(length - prefix.length);
}

describe("parsePushSubscription", () => {
  it("accepts a subscription shaped as PushSubscription.toJSON() produces", () => {
    expect(parsePushSubscription(body())).toEqual({ ok: true, value: body() });
  });

  it("refuses an endpoint past the cap, and accepts one exactly at it", () => {
    // The regression assertion: before this, any string up to the 100 kB body limit was
    // stored forever in the process-lifetime subscription cache.
    expect(parsePushSubscription(body(endpointOfLength(MAX_PUSH_ENDPOINT_LENGTH))).ok).toBe(true);
    expect(parsePushSubscription(body(endpointOfLength(MAX_PUSH_ENDPOINT_LENGTH + 1)))).toEqual({
      ok: false,
      reason: "endpoint-length",
    });
  });

  it("refuses anything that is not a plain https URL", () => {
    for (const endpoint of [
      "http://push.test.invalid/x",
      "javascript:alert(1)",
      "data:text/plain,x",
      "https://user:pw@push.test.invalid/x",
      "not a url at all",
      "https://push.test.invalid/é",
    ]) {
      expect(parsePushSubscription(body(endpoint)), endpoint).toEqual({
        ok: false,
        reason: "endpoint-scheme",
      });
    }
  });

  it("refuses an endpoint aimed at this host's own network", () => {
    for (const endpoint of [
      "https://localhost/x",
      "https://127.0.0.1/x",
      "https://[::1]/x",
      "https://10.0.0.5/x",
      "https://192.168.1.1/x",
      "https://169.254.169.254/x",
      "https://box.local/x",
      "https://localhost./x",
      "https://app.localhost/x",
      "https://[::ffff:10.0.0.5]/x",
      "https://[fd00::1]/x",
      "https://spacetimedb/x",
      "https://spacetimedb.railway.internal/x",
      "https://metadata.google.internal./x",
    ]) {
      expect(parsePushSubscription(body(endpoint)), endpoint).toEqual({
        ok: false,
        reason: "endpoint-host",
      });
    }
    // Not a vendor allowlist: an ordinary public name stays legal, including the one the
    // e2e suite uses.
    expect(parsePushSubscription(body("https://fcm.googleapis.com/fcm/send/abc")).ok).toBe(true);
    expect(parsePushSubscription(body(ENDPOINT)).ok).toBe(true);
  });

  it("refuses keys that are not a P-256 point and a 16-byte auth secret", () => {
    const bad: Array<[{ p256dh: string; auth: string }, string]> = [
      [{ p256dh: P256DH.slice(1), auth: AUTH }, "p256dh"],
      [{ p256dh: P256DH + "AA", auth: AUTH }, "p256dh"],
      [{ p256dh: "", auth: AUTH }, "p256dh"],
      [{ p256dh: "!".repeat(87), auth: AUTH }, "p256dh"],
      // Standard base64 rather than base64url: web push uses the URL-safe alphabet.
      [{ p256dh: P256DH.replace("_", "+").replace("-", "/"), auth: AUTH }, "p256dh"],
      [{ p256dh: P256DH, auth: AUTH.slice(1) }, "auth"],
      [{ p256dh: P256DH, auth: AUTH + "xx" }, "auth"],
      [{ p256dh: P256DH, auth: "" }, "auth"],
    ];
    for (const [keys, reason] of bad) {
      expect(parsePushSubscription(body(ENDPOINT, keys)), JSON.stringify(keys)).toEqual({
        ok: false,
        reason,
      });
    }
    // The padded forms are the same keys, so they stay legal.
    expect(parsePushSubscription(body(ENDPOINT, { p256dh: P256DH + "=", auth: AUTH + "==" })).ok).toBe(true);
  });

  it("refuses a value that is the wrong type, not merely missing", () => {
    // The gap the old truthiness check left: a number, an array or an object all passed.
    for (const input of [
      null,
      undefined,
      [],
      "string",
      42,
      { endpoint: 42, keys: { p256dh: P256DH, auth: AUTH } },
      { endpoint: [ENDPOINT], keys: { p256dh: P256DH, auth: AUTH } },
      { endpoint: { href: ENDPOINT }, keys: { p256dh: P256DH, auth: AUTH } },
      { endpoint: ENDPOINT, keys: "x" },
      { endpoint: ENDPOINT, keys: null },
      { endpoint: ENDPOINT, keys: [P256DH, AUTH] },
      { endpoint: ENDPOINT, keys: { p256dh: P256DH } },
      { endpoint: ENDPOINT, keys: { p256dh: 1, auth: 2 } },
      { keys: { p256dh: P256DH, auth: AUTH } },
    ]) {
      expect(parsePushSubscription(input), JSON.stringify(input)).toEqual({
        ok: false,
        reason: "shape",
      });
    }
  });

  it("returns the endpoint byte-for-byte, so unsubscribe can still match it", () => {
    // Normalising through url.href would add a trailing slash or re-encode the %2F here,
    // and the stored row would then never match the string the browser sends to unsubscribe.
    const endpoint = "https://a.example/p?x=1&y=%2Fz";
    const parsed = parsePushSubscription(body(endpoint));
    expect(parsed.ok && parsed.value.endpoint).toBe(endpoint);
  });

  it("carries nothing across from the request body but the three fields", () => {
    const parsed = parsePushSubscription({ ...body(), expirationTime: null, junk: "x".repeat(1000) });
    expect(parsed.ok && parsed.value).toEqual(body());
  });
});

describe("capSubscriptionList", () => {
  const sub = (n: number): PushSubscriptionData => ({
    endpoint: `https://push.test.invalid/${n}`,
    keys: { p256dh: P256DH, auth: AUTH },
  });

  it("leaves a list at or under the cap alone", () => {
    const list = [sub(1), sub(2), sub(3)];
    expect(capSubscriptionList(list, 10)).toEqual(list);
    expect(capSubscriptionList(list, 3)).toEqual(list);
  });

  it("keeps the newest and drops from the front", () => {
    const list = Array.from({ length: 12 }, (_, i) => sub(i));
    const capped = capSubscriptionList(list, 10);
    expect(capped).toHaveLength(10);
    expect(capped[0]).toEqual(list[2]);
    expect(capped[9]).toEqual(list[11]);
  });

  it("defaults to the shared per-player cap", () => {
    const list = Array.from({ length: MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER + 5 }, (_, i) => sub(i));
    expect(capSubscriptionList(list)).toHaveLength(MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER);
  });
});
