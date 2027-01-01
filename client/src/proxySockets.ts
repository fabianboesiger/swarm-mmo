import type { ClientRequest, IncomingMessage } from "http";
import type { Duplex } from "stream";

/**
 * Lifetime wiring for the WebSocket proxy in front of SpacetimeDB.
 *
 * `http-proxy` joins the two halves with `upstream.pipe(client).pipe(upstream)` and ends the
 * upstream only when the browser side ends cleanly or emits `error`. A browser socket that is
 * DESTROYED (which is how `closeForEgress` sheds a socket) or that disappears without a FIN
 * does neither: the pipe unpipes, the upstream is left paused, and it stays open for good.
 * SpacetimeDB then still sees a connected, subscribed client and keeps sending it updates into
 * a kernel receive buffer nobody reads. Production had 263 such connections holding 1.8 GB of
 * socket memory when this was written. The helpers below close each half with the other.
 */

/**
 * Destroy each socket when the other one closes or errors. Safe to call when either side is
 * already gone: that side is then treated as closed and the other is destroyed at once.
 */
export function tieSocketLifetimes(a: Duplex, b: Duplex): void {
  const closeBoth = () => {
    if (!a.destroyed) a.destroy();
    if (!b.destroyed) b.destroy();
  };
  if (a.destroyed || b.destroyed) {
    closeBoth();
    return;
  }
  a.once("close", closeBoth);
  b.once("close", closeBoth);
  // `error` is normally followed by `close`, but destroying on the error itself means a side
  // that errors and lingers half-open cannot keep its partner alive in the meantime.
  a.once("error", closeBoth);
  b.once("error", closeBoth);
}

/**
 * Bind one proxied upgrade request to the browser socket it serves. Call from `http-proxy`'s
 * `proxyReqWs` event, which fires before the upstream handshake is sent.
 *
 * Covers both windows: a browser that leaves during the upstream handshake aborts the request
 * (otherwise the upstream would complete the upgrade with nobody on the other end), and once
 * the upgrade completes the two sockets live and die together. A refused upgrade closes the
 * browser side as soon as the answer is written: `http-proxy` only ends its own half, so a
 * client that never closes would otherwise keep the connection, and the slot it counts
 * against, for as long as it liked. `onUpstream` is told about every upstream socket that
 * opens, so the caller can count them.
 */
export function bindUpgradeToClient(
  proxyReq: ClientRequest,
  client: Duplex,
  onUpstream?: (upstream: Duplex) => void,
): void {
  const abort = () => {
    if (!proxyReq.destroyed) proxyReq.destroy();
  };
  if (client.destroyed) {
    abort();
    return;
  }
  const destroyClient = () => client.destroy();
  client.once("close", abort);
  client.once("finish", destroyClient);
  proxyReq.once("upgrade", (_res: IncomingMessage, upstream: Duplex) => {
    client.off("close", abort);
    client.off("finish", destroyClient);
    onUpstream?.(upstream);
    tieSocketLifetimes(client, upstream);
  });
}
