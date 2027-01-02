/**
 * Which SpacetimeDB identity a proxied game socket belongs to, and whether that identity
 * currently holds a fresh browser-check attestation — the two facts the egress proxy needs
 * to give an unproven socket a smaller budget than an attested one.
 *
 * Its own module, and pure, for the same reason `socketCap.ts` and `egressBudget.ts` are:
 * `server.ts` starts a listener at import time and cannot be unit-tested, and the e2e suite
 * never traverses the proxy at all.
 *
 * ## What the proxy can see, and what it cannot
 *
 * The SDK's token exchange (`index.browser.mjs`, `openWebSocket`) POSTs the caller's
 * long-lived token to `/v1/identity/websocket-token` and puts the short-lived ticket it gets
 * back on the subscribe URL as `?token=`. That query parameter is the ONLY credential the
 * upgrade handler ever sees — no `Authorization` header on a WebSocket upgrade, no identity
 * in `Sec-WebSocket-Protocol`, and `connection_id` never reaches the URL in this SDK version
 * (the SDK sets it on a base URL that `new URL(".../subscribe", base)` then discards).
 *
 * A brand-new browser's FIRST socket carries no token at all: with `localStorage` empty the
 * SDK skips the exchange entirely (`client/src/db.ts`'s `connect()`), so that socket cannot
 * be identified for the session it opens in. `socketsToPromote`'s `address` matching exists
 * for exactly that case.
 */

import { decodeRows, identityCell, timestampCellMs } from "./sqlRows.js";

/**
 * The identity claimed by a SpacetimeDB websocket-token (the short-lived JWT exchanged at
 * `/v1/identity/websocket-token`), or `null` for a token that does not parse, a payload
 * with no `hex_identity` claim, or a claim that is not a well-formed identity hex string.
 *
 * SpacetimeDB's short-lived token is a JWT whose payload carries the identity directly —
 * confirmed by decoding a real one, not assumed: `{"hex_identity": "...", "sub": "...",
 * "iss": "...", ...}`. That means no hashing is needed here at all: the identity in
 * SpacetimeDB proper is `blake3("iss|sub")` with a version prefix
 * (`spacetimedb-lib-2.8.3/src/identity.rs`), but the token already carries the answer to
 * that computation as a claim, so reading it is a plain base64url decode.
 *
 * Deliberately NOT signature-checked. Read from the egress proxy's upgrade handler, the
 * claim is trusted only to pick a budget tier; a forged token still fails the handshake
 * against SpacetimeDB itself and gets no bytes either way, so verifying the signature there
 * would buy nothing but the cost of doing it on every connect. Read from `server.ts`'s
 * `getIdentityFromToken` (the caller that resolves a *long-lived* auth token to an
 * identity), the claim is what `conn.identity` would report anyway — the server derives the
 * connection's identity from this very short-lived token (see `openWebSocket` in the SDK) —
 * so there is nothing left to verify by opening a socket.
 *
 * The hex check matters here in a way it did not when this only picked a budget tier: the
 * result is interpolated straight into SQL as `x'...'` by several callers in `server.ts`.
 * Anything that is not `/^[0-9a-f]{1,64}$/i` is refused rather than lowercased and trusted.
 */
export function identityFromWebsocketToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (typeof payload !== "object" || payload === null) return null;
  const claim = (payload as Record<string, unknown>).hex_identity;
  if (typeof claim !== "string" || !/^[0-9a-f]{1,64}$/i.test(claim)) return null;
  return claim.toLowerCase();
}

/** The identity claimed by a SpacetimeDB websocket-token found on an upgrade URL's `?token=`
 *  query parameter, or `null` for no token, a malformed URL, or anything
 *  `identityFromWebsocketToken` itself rejects. */
export function identityFromUpgradeUrl(url: string): string | null {
  let token: string | null;
  try {
    token = new URL(url, "http://upgrade").searchParams.get("token");
  } catch {
    return null;
  }
  if (!token) return null;
  return identityFromWebsocketToken(token);
}

/**
 * The URL of SpacetimeDB's short-lived-token exchange, from an http(s) base.
 *
 * `new URL("v1/identity/websocket-token", base)` — a relative resolve — drops the last path
 * segment of a base that has one and no trailing slash (e.g. `.../v1` would resolve against
 * `.../` and lose `v1`). `SPACETIMEDB_INTERNAL_URL` has no path today, but the base is
 * operator-supplied, so the trailing slash is added rather than assumed.
 */
export function websocketTokenUrl(httpBase: string): string {
  const withSlash = httpBase.endsWith("/") ? httpBase : `${httpBase}/`;
  return new URL("v1/identity/websocket-token", withSlash).toString();
}

/** One row of `human_attestation2`, as the service reads it over SQL. Keyed on the PRIMARY
 *  identity — see `record_attestation` in `server/spacetimedb/src/auth.rs`. */
export interface AttestationRow {
  identityHex: string;
  expiresAtMs: number;
}

/** One row of `identity_link`: a device identity and the primary it resolves to. */
export interface LinkRow {
  deviceHex: string;
  primaryHex: string;
}

/** The rows of `SELECT * FROM human_attestation2`. A row that does not parse is left out. */
export function parseAttestationRows(data: unknown): AttestationRow[] {
  return decodeRows(data).flatMap((row) => {
    const identityHex = identityCell(row.identity);
    const expiresAtMs = timestampCellMs(row.expires_at);
    return identityHex !== null && expiresAtMs !== null ? [{ identityHex, expiresAtMs }] : [];
  });
}

/** The rows of `SELECT * FROM identity_link`. A row that does not parse is left out. */
export function parseLinkRows(data: unknown): LinkRow[] {
  return decodeRows(data).flatMap((row) => {
    const deviceHex = identityCell(row.identity);
    const primaryHex = identityCell(row.primary_identity);
    return deviceHex !== null && primaryHex !== null ? [{ deviceHex, primaryHex }] : [];
  });
}

/**
 * The proxy's copy of `human_attestation2` and `identity_link`, kept in memory.
 *
 * Both tables are read over SQL with the service token (`human_attestation2` is `private`
 * and has no client binding at all; `identity_link` is public but this avoids a round trip
 * per socket), the same reason `pushSubsByIdentity` exists in `server.ts`. `replace` is the
 * periodic reload; `mark` is the write-through from a successful `/api/attest`, so a solve
 * takes effect immediately rather than waiting for the next reload.
 */
export class AttestationCache {
  private attestedUntil = new Map<string, number>();
  private markedAt = new Map<string, number>();
  private primaryOf = new Map<string, string>();

  /** The primary identity `identityHex` acts as — itself, if it is not a linked device. */
  primary(identityHex: string): string {
    return this.primaryOf.get(identityHex) ?? identityHex;
  }

  /** Whether `identityHex` (device or primary) currently holds a fresh attestation. */
  isAttested(identityHex: string, nowMs: number): boolean {
    const until = this.attestedUntil.get(this.primary(identityHex));
    return until !== undefined && until > nowMs;
  }

  /**
   * Whether `identityHex`'s account has EVER passed a browser check, fresh or lapsed.
   *
   * `human_attestation2` rows are upserted on every solve and never pruned on expiry, so a
   * row here means a person solved Turnstile for this account at some point. That is what
   * the proxy's full egress tier is for: a returning player reconnects BEFORE the client has
   * re-solved (it can only attest once the connection says who it is), and on the low tier's
   * 6 MB burst a large empire's snapshot was cut within one sweep, every reconnect, until the
   * solve landed — production showed `7.9 MiB in 6s` closes in exactly that pattern. A
   * revoked row is deleted, so it drops out here on the next reload.
   */
  everAttested(identityHex: string): boolean {
    return this.attestedUntil.has(this.primary(identityHex));
  }

  /**
   * Record a fresh attestation, resolved to `identityHex`'s primary.
   *
   * `record_attestation` on the module side does the same resolution before writing the
   * row, so this has to match it: the identity `/api/attest` was told about is not
   * necessarily the one the row ends up keyed on.
   */
  mark(identityHex: string, expiresAtMs: number, nowMs: number): void {
    const primaryHex = this.primary(identityHex);
    this.attestedUntil.set(primaryHex, expiresAtMs);
    this.markedAt.set(primaryHex, nowMs);
  }

  /**
   * Reload both tables from a fresh SQL snapshot.
   *
   * `queryStartedAtMs` is when the SQL that produced `attestations` was issued, not when
   * this call runs. A `mark` stamped at or after that moment happened too late for the
   * snapshot to have seen it — the common case is a player opening a second tab or
   * reloading moments after their first solve — so it is kept rather than being overwritten
   * back to "not attested" for the length of one refresh interval. This is the same problem
   * `pushWritesDuringRefresh` solves for the push-subscription cache in `server.ts`, solved
   * here by timestamp instead of a replay queue because a `mark` only ever advances an
   * expiry and there is nothing to replay in order.
   */
  replace(attestations: AttestationRow[], links: LinkRow[], queryStartedAtMs: number): void {
    const nextAttested = new Map<string, number>();
    for (const { identityHex, expiresAtMs } of attestations) {
      nextAttested.set(identityHex, expiresAtMs);
    }
    // Marks older than this snapshot's query are already reflected in `attestations` (or
    // correctly dropped, if the row expired or was revoked) — carrying them forward would
    // only ever re-add a stale expiry. Rebuilding `markedAt` down to the survivors is what
    // keeps it from growing by one entry for every solve this replica has ever seen; without
    // it there was nothing pruning a Map that otherwise lives for the process lifetime.
    const nextMarkedAt = new Map<string, number>();
    for (const [primaryHex, at] of this.markedAt) {
      if (at >= queryStartedAtMs) {
        nextAttested.set(primaryHex, this.attestedUntil.get(primaryHex) as number);
        nextMarkedAt.set(primaryHex, at);
      }
    }
    this.attestedUntil = nextAttested;
    this.markedAt = nextMarkedAt;

    const nextPrimaryOf = new Map<string, string>();
    for (const { deviceHex, primaryHex } of links) {
      nextPrimaryOf.set(deviceHex, primaryHex);
    }
    this.primaryOf = nextPrimaryOf;
  }

  /** Entry counts for the periodic memory report. */
  stats(): { attested: number; marked: number; links: number } {
    return {
      attested: this.attestedUntil.size,
      marked: this.markedAt.size,
      links: this.primaryOf.size,
    };
  }
}

/** The shape `socketsToPromote` needs from a live socket. A subset of `LiveSocket`. */
export interface PromotableSocket {
  readonly primaryHex: string | null;
  readonly deviceHex: string | null;
  readonly address: string;
  readonly startedAtMs: number;
}

/** How long an anonymous socket may still be promoted by a solve from its own address. The
 *  solve follows the bootstrap by seconds, so this only ever reaches a session still mid
 *  connect, never one that has been sitting idle. */
const ANON_PROMOTE_WINDOW_MS = 3 * 60_000;

/**
 * Which of `sockets` a successful attestation for `primaryHex` should promote to the full
 * tier.
 *
 * Two groups, and only two: every live socket that IS `primaryHex` (its own reconnects, and
 * any linked device already connected as it), and — only when `address` is given, as
 * `/api/attest` does — the single MOST RECENT
 * anonymous socket from that address within `ANON_PROMOTE_WINDOW_MS`. That is what a
 * brand-new browser's first, tokenless socket needs: it cannot be identified by the upgrade
 * handler, but the browser that just solved is at this address, and the newest anonymous
 * socket there is almost certainly the one that solved.
 *
 * Deliberately at most one anonymous socket, not every anonymous socket at the address.
 * Without that bound, an attacker holding several anonymous sockets behind one address gets
 * all of them promoted by a single solve, and a NAT neighbour's unrelated anonymous socket
 * is promoted on every re-solve the neighbour's own client happens to run. One solve buys
 * one promotion.
 */
// Generic over `T`, rather than fixed to `PromotableSocket`, so a caller can pass its own
// live-socket records (carrying whatever else it needs, e.g. a handle back to the real
// object) and get the SAME objects back rather than a copy stripped to this interface.
export function socketsToPromote<T extends PromotableSocket>(
  sockets: readonly T[],
  primaryHex: string,
  nowMs: number,
  address?: string,
): readonly T[] {
  const own = sockets.filter((s) => s.primaryHex === primaryHex);
  if (address === undefined) return own;

  let newestAnon: T | null = null;
  for (const s of sockets) {
    if (s.deviceHex !== null || s.address !== address) continue;
    if (nowMs - s.startedAtMs > ANON_PROMOTE_WINDOW_MS) continue;
    if (!newestAnon || s.startedAtMs > newestAnon.startedAtMs) newestAnon = s;
  }
  return newestAnon ? [...own, newestAnon] : own;
}

/**
 * Whether a caller whose SpacetimeDB token resolves to `deviceHex` may attest `claimedHex`.
 *
 * The browser attests the identity it acts as, which is the account's primary: a linked
 * second device names the account it logged into, not its own device identity. So the claim
 * is allowed when it is the token's own identity or that identity's primary, and nothing
 * else. `primaryHex` is `deviceHex` when the device is not linked. All three are lowercase hex.
 */
export function attestClaimAllowed(deviceHex: string, primaryHex: string, claimedHex: string): boolean {
  return claimedHex === deviceHex || claimedHex === primaryHex;
}
