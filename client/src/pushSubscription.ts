/**
 * The one place an untrusted push subscription becomes a value this process will store.
 *
 * Its own module, and pure, because `server.ts` starts a listener at import time and so
 * cannot be unit-tested. What it guards is a memory bound: `pushSubsByIdentity` is a
 * process-lifetime mirror of the `push_subscription` table, and the endpoint and keys go
 * into it verbatim from a request body. Before this existed the handler checked only that
 * the three fields were truthy, so any string up to the 100 kB JSON body limit was stored
 * forever, in RAM and in the database, with no cap on how many an account could hold.
 *
 * RFC 8291 fixes both key sizes: `p256dh` is an uncompressed P-256 point, 65 bytes, which
 * is 87 base64url characters; `auth` is a 16-byte secret, 22 characters. Those are protocol
 * facts rather than tunables, so they live here as named constants instead of in
 * `shared/balance.json`. The endpoint length and the per-account cap are tunable and do
 * live there, because the reducer enforces the same two numbers.
 */

import {
  MAX_PUSH_ENDPOINT_LENGTH,
  MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER,
} from "./balance.generated";

/** Base64url length of an uncompressed P-256 point (65 bytes). RFC 8291. */
const P256DH_B64_LENGTH = 87;
/** Base64url length of the 16-byte auth secret. RFC 8291. */
const AUTH_B64_LENGTH = 22;

/** A push subscription that has been through `parsePushSubscription`, and only that way. */
export interface PushSubscriptionData {
  readonly endpoint: string;
  readonly keys: { readonly p256dh: string; readonly auth: string };
}

/** Why a subscription was refused. Logged server-side; never sent to the caller. */
export type PushSubscriptionRejection =
  | "shape"
  | "endpoint-scheme"
  | "endpoint-host"
  | "endpoint-length"
  | "p256dh"
  | "auth";

export type ParsedPushSubscription =
  | { ok: true; value: PushSubscriptionData }
  | { ok: false; reason: PushSubscriptionRejection };

// Built from the lengths above rather than written out, so the two cannot drift. Base64url
// needs no padding, but a browser that emits it is still sending the same key.
const P256DH_RE = new RegExp(`^[A-Za-z0-9_-]{${P256DH_B64_LENGTH}}={0,1}$`);
const AUTH_RE = new RegExp(`^[A-Za-z0-9_-]{${AUTH_B64_LENGTH}}={0,2}$`);
/** Printable ASCII. See `parsePushSubscription` for why non-ASCII is refused outright. */
const ASCII_RE = /^[\x21-\x7e]+$/;

/** An IPv4 dotted quad, as `URL` reports it in `hostname`. */
const IPV4_RE = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * Would sending to this host make the SSR process talk to its own network?
 *
 * Every real push service is a public name, so this costs nothing against a legitimate
 * browser. Without it a fabricated endpoint is not merely stored, it is POSTed to by
 * `webpush.sendNotification`, which turns the server into a probe against the private
 * network it is deployed in. Deliberately not a vendor allowlist: the set of push hosts
 * moves (regional Mozilla autopush, `wns2-*.notify.windows.com`, Chromium forks), and a
 * miss there fails closed and silently on a whole browser's users.
 */
function isPrivateHost(hostname: string): boolean {
  // The root dot is legal and changes nothing about where the name leads.
  const host = hostname.toLowerCase().replace(/\.$/, "");
  // A bare address literal is never a push service, so there is no range to pick apart:
  // every one of them is refused, IPv6 ones (which arrive bracketed) included. That covers
  // the private ranges, and IPv4 addresses mapped into IPv6, without enumerating them.
  if (host.startsWith("[") || IPV4_RE.test(host)) return true;
  // One label is `localhost`, or a name only this network's resolver knows.
  if (!host.includes(".")) return true;
  return /\.(localhost|local|internal)$/.test(host);
}

function ownString(obj: Record<string, unknown>, key: string): string | null {
  const value = obj[key];
  return typeof value === "string" ? value : null;
}

/**
 * Convert a request body's `subscription` into a storable value, or say why not.
 *
 * Type-checks rather than truth-checks: `endpoint` arriving as a number, an array or an
 * object all passed the old check and were stored.
 *
 * The endpoint is returned byte-for-byte, never normalised. `unregister_push_subscription`
 * and `uncachePushSubscription` both match on exact string equality against whatever the
 * browser sends back later, so round-tripping through `url.href` could add a trailing
 * slash or re-encode a character and strand a row nobody can ever delete. `URL` is used
 * here as a validator, not as a transform.
 *
 * Non-ASCII is refused rather than counted: Rust's `String::len` counts bytes where
 * TypeScript's `.length` counts UTF-16 units, so without this rule an endpoint that passes
 * the length check here is rejected by the reducer, turning a 400 into a 500. Every real
 * endpoint is an opaque token in a URL, so nothing legitimate is lost, and control
 * characters and newlines are excluded along the way.
 */
export function parsePushSubscription(input: unknown): ParsedPushSubscription {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return { ok: false, reason: "shape" };
  }
  const obj = input as Record<string, unknown>;
  const endpoint = ownString(obj, "endpoint");
  const rawKeys = obj["keys"];
  if (endpoint === null || typeof rawKeys !== "object" || rawKeys === null || Array.isArray(rawKeys)) {
    return { ok: false, reason: "shape" };
  }
  const keys = rawKeys as Record<string, unknown>;
  const p256dh = ownString(keys, "p256dh");
  const auth = ownString(keys, "auth");
  if (p256dh === null || auth === null) return { ok: false, reason: "shape" };

  if (endpoint.length > MAX_PUSH_ENDPOINT_LENGTH) return { ok: false, reason: "endpoint-length" };
  // Reported as a scheme failure: a string with a character no URL may carry is not a
  // usable endpoint, and the caller learns nothing from the distinction either way.
  if (!ASCII_RE.test(endpoint)) return { ok: false, reason: "endpoint-scheme" };

  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return { ok: false, reason: "endpoint-scheme" };
  }
  if (url.protocol !== "https:") return { ok: false, reason: "endpoint-scheme" };
  // Credentials in the endpoint would be sent on every notification and stored in plain
  // text in the table; no push service uses them.
  if (url.username !== "" || url.password !== "") return { ok: false, reason: "endpoint-scheme" };
  if (url.hostname === "" || isPrivateHost(url.hostname)) return { ok: false, reason: "endpoint-host" };

  if (!P256DH_RE.test(p256dh)) return { ok: false, reason: "p256dh" };
  if (!AUTH_RE.test(auth)) return { ok: false, reason: "auth" };

  // A fresh object, so nothing else that rode along on the request body is stored.
  return { ok: true, value: { endpoint, keys: { p256dh, auth } } };
}

/**
 * Keep at most `max` subscriptions, dropping from the front.
 *
 * Mirrors the eviction the reducer applies to the table, so the optimistic write the
 * subscribe handler makes cannot exceed the cap during the up-to-five-minute window before
 * the next reconcile. Oldest first, because an evicted device re-registers itself on its
 * next page load while the one just registered is the one the player is looking at.
 */
export function capSubscriptionList(
  list: readonly PushSubscriptionData[],
  max: number = MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER,
): PushSubscriptionData[] {
  return list.length <= max ? [...list] : list.slice(list.length - max);
}
