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
 * Proxies between the player and this process that each append to `X-Forwarded-For`, so
 * the number of right-most entries that name a proxy rather than the client.
 *
 * Two on Railway, read off production headers (Nov 2026): the edge appends the player's
 * address, then the internal proxy (the socket peer, 100.64.x) appends the edge's, so a
 * request arrives as `X-Forwarded-For: <player>, <edge>`. Trusting one hop, as this did
 * before, picked the edge: every per-address limit was then shared by everyone behind it.
 * `server.ts` hands the same number to Express's `trust proxy`, so `req.ip` agrees.
 */
export const DEFAULT_TRUSTED_PROXY_HOPS = 2;

/**
 * The client address for a request that reached us through `trustedHops` proxies.
 *
 * Counted from the RIGHT, never the left. A client may send an `X-Forwarded-For` of its own,
 * and each proxy appends the peer it actually saw, so only the right-most `trustedHops`
 * entries were written by someone we trust; the one just left of them is the client, and
 * anything further left is whatever the caller chose to send. Taking the first entry would
 * let anyone spread themselves across unlimited synthetic addresses and ignore every cap.
 *
 * Same answer as Express's `trust proxy: <n>` (proxy-addr): with the socket peer counted as
 * the first trusted hop, it is entry `n` of `[peer, ...forwarded right-to-left]`, clamped to
 * the last one available. So a shorter chain than expected, a direct connection or the local
 * dev server, yields the furthest address there is rather than nothing.
 */
export function clientAddress(
  forwardedFor: string | string[] | undefined,
  remoteAddress: string | undefined,
  trustedHops: number = DEFAULT_TRUSTED_PROXY_HOPS,
): string {
  const chain = Array.isArray(forwardedFor) ? forwardedFor.join(",") : forwardedFor;
  const hops = (chain ?? "").split(",").map((hop) => hop.trim()).filter(Boolean);
  const addrs = [remoteAddress || "unknown", ...hops.reverse()];
  return addrs[Math.min(Math.max(trustedHops, 0), addrs.length - 1)];
}

/**
 * What a proxied game socket's per-client limits (the socket cap and the egress cooldown)
 * are counted against.
 *
 * An attested account is counted as itself. An address is a poor stand-in for a person:
 * households, carriers and campuses share one, and while `clientAddress` still returned the
 * Railway edge (see `DEFAULT_TRUSTED_PROXY_HOPS`) an address-keyed cap of 4 was shared by
 * every player that edge happened to route — production showed ~80 sockets over ~34
 * addresses with a third of them pinned at the cap — and one player's egress cooldown
 * locked out everyone else behind the same edge.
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
