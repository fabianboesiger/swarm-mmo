/**
 * Per-address accounting for the proxied SpacetimeDB WebSockets, and the address the
 * accounting is keyed on.
 *
 * Its own module, and pure, because `server.ts` starts a listener at import time and so
 * cannot be unit-tested: the two pieces of real logic here — which entry of a forwarded
 * chain to trust, and handing a slot back exactly once — are both easy to get subtly wrong
 * and impossible to notice from the outside until a real player is refused. The e2e suite
 * cannot cover them either, since it points the browser straight at SpacetimeDB and never
 * traverses the proxy at all.
 */

/**
 * The client address for a request that reached us through a proxy.
 *
 * The RIGHT-most entry, not the left-most. A client may send an `X-Forwarded-For` of its
 * own and the proxy in front appends the peer it actually saw, so the last entry is the
 * only one the caller could not choose. Taking the first would let anyone spread themselves
 * across unlimited synthetic addresses and ignore the cap entirely. This matches Express's
 * `trust proxy: 1`, which `server.ts` already sets for ordinary requests; the WebSocket
 * upgrade path gets the raw request, so it has to do the same reasoning itself.
 *
 * Falls back to the socket's own address when there is no header, which is what a direct
 * connection and the local dev server look like.
 */
export function clientAddress(
  forwardedFor: string | string[] | undefined,
  remoteAddress: string | undefined,
): string {
  const chain = Array.isArray(forwardedFor) ? forwardedFor.join(",") : forwardedFor;
  const hops = (chain ?? "").split(",").map((hop) => hop.trim()).filter(Boolean);
  return hops[hops.length - 1] || remoteAddress || "unknown";
}

/**
 * What a proxied game socket's per-client limits (the socket cap and the egress cooldown)
 * are counted against.
 *
 * An attested account is counted as itself. Behind Railway's edge, `clientAddress` on an
 * upgrade returns the EDGE's address rather than the player's, so an address-keyed cap of 4
 * was shared by every player that edge happened to route — production showed ~80 sockets
 * over ~34 addresses with a third of them pinned at the cap, refusing whoever came next —
 * and one player's egress cooldown locked out everyone else behind the same edge.
 *
 * Only an attested identity earns its own key: minting a fresh identity is free, solving a
 * browser check for each is not, so the claim (which the proxy does not signature-check, see
 * `identityFromWebsocketToken`) cannot be used to fan a bot out across unlimited buckets.
 * Everything else, a tokenless first connect or an unattested identity, stays on the address.
 * The two key spaces are prefixed so an address can never collide with an identity.
 */
export function admissionKey(
  accountHex: string | null,
  attested: boolean,
  address: string,
): string {
  return accountHex !== null && attested ? `id:${accountHex}` : `ip:${address}`;
}

/** Whether `admissionKey` placed a socket on its own identity rather than an address. */
export function isIdentityKey(key: string): boolean {
  return key.startsWith("id:");
}

/** What `SocketCap.summary` reports, for the periodic aggregate log line. */
export interface SocketUsage {
  total: number;
  addresses: number;
  busiest: number;
  atCap: number;
}

/**
 * Counts live sockets per address and refuses an address that is already at the cap.
 *
 * Addresses that fall to zero are dropped rather than kept at 0, so the map stays the size
 * of the live population rather than growing by one entry for every address ever seen.
 */
export class SocketCap {
  private readonly live = new Map<string, number>();
  private readonly max: number;

  constructor(max: number) {
    this.max = max;
  }

  /** Live sockets currently held by `address`. */
  count(address: string): number {
    return this.live.get(address) ?? 0;
  }

  /**
   * Take a slot for `address`, or return `null` when it already holds `max`.
   *
   * The returned releaser is idempotent: a socket can emit both `error` and `close`, and
   * giving the slot back twice would drift the count below what is really open until the
   * address was effectively uncapped. Guarding here rather than at the call site means the
   * one rule that makes the cap hold is covered by a test.
   */
  take(address: string): (() => void) | null {
    const held = this.count(address);
    if (held >= this.max) return null;
    this.live.set(address, held + 1);
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const remaining = this.count(address) - 1;
      if (remaining > 0) this.live.set(address, remaining);
      else this.live.delete(address);
    };
  }

  /** Aggregate usage. Deliberately carries no addresses: see the log line in `server.ts`. */
  summary(): SocketUsage {
    let total = 0;
    let busiest = 0;
    let atCap = 0;
    for (const n of this.live.values()) {
      total += n;
      if (n > busiest) busiest = n;
      if (n >= this.max) atCap++;
    }
    return { total, addresses: this.live.size, busiest, atCap };
  }
}
