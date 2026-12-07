import type { IncomingMessage } from "http";
import type { Duplex } from "stream";
import { WebSocket, WebSocketServer, type RawData } from "ws";

/**
 * Connection-wide compression for the game socket, when WIRE_DEFLATE is on. Without it,
 * `server.ts` pipes the socket to SpacetimeDB byte for byte.
 *
 * SpacetimeDB compresses message by message, and only messages above its size threshold, so
 * the many small updates of a running game travel uncompressed. Here the proxy ends the
 * browser's WebSocket itself and opens its own to SpacetimeDB with SpacetimeDB's compression
 * off, and compresses what reaches the browser once, over the whole connection
 * (permessage-deflate with context takeover): small messages compress too, and so do repeats
 * across messages.
 *
 * Nothing changes in the browser. permessage-deflate is undone by the browser's own WebSocket,
 * and the frames that come out are SpacetimeDB's, tagged "uncompressed", which the SDK reads
 * like any other. A browser that does not offer permessage-deflate (or an edge that stripped
 * the offer) keeps the byte pipe.
 *
 * Everything in front of the socket (address and identity caps, egress budgets) stays in
 * `server.ts` and is unchanged: the browser's TCP socket is the same object, and its
 * `bytesWritten` is what reaches the browser after compression.
 */

/** WIRE_DEFLATE: unset, "off", "0" or "false" keep the byte pipe; "on", "1" or "true" deflate. */
export function parseWireDeflate(raw: string | undefined): boolean {
  const v = (raw ?? "").trim().toLowerCase();
  if (v === "" || v === "off" || v === "0" || v === "false") return false;
  if (v === "on" || v === "1" || v === "true") return true;
  throw new Error(`WIRE_DEFLATE must be on or off, not "${raw}"`);
}

/** The subprotocols a request offered, in order. */
export function offeredProtocols(req: IncomingMessage): string[] {
  const h = req.headers["sec-websocket-protocol"];
  return (Array.isArray(h) ? h.join(",") : h ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

/** Whether the browser offered permessage-deflate (an edge proxy may have stripped it). */
export function offersDeflate(req: IncomingMessage): boolean {
  // Extension names are case-sensitive tokens. Ignore quoted parameter values, which
  // may themselves contain commas or the name of an extension we did not offer.
  const header = String(req.headers["sec-websocket-extensions"] ?? "").replace(/"(?:\\.|[^"\\])*"/g, '""');
  return header.split(",").some((offer) => offer.split(";", 1)[0].trim() === "permessage-deflate");
}

/** The upstream URL: same path and query, with SpacetimeDB's own compression off. */
export function upstreamUrl(base: string, reqUrl: string): string {
  const u = new URL(reqUrl, base);
  u.protocol = u.protocol === "https:" || u.protocol === "wss:" ? "wss:" : "ws:";
  u.searchParams.set("compression", "None");
  return u.toString();
}

// Request headers the upstream handshake sets itself, or that only concern the hop between
// the browser and this server. Everything else is passed on, as the byte pipe did, so
// SpacetimeDB still sees the edge's X-Forwarded-For, the User-Agent and the Origin.
const NOT_FORWARDED = new Set([
  "host", "connection", "upgrade", "keep-alive", "te", "trailer", "transfer-encoding",
  "content-length", "proxy-authorization", "proxy-connection", "http2-settings",
]);

/** The browser's request headers to send on with the upstream handshake. */
export function upstreamHeaders(req: IncomingMessage): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || NOT_FORWARDED.has(name) || name.startsWith("sec-websocket-")) continue;
    out[name] = Array.isArray(value) ? value.join(", ") : value;
  }
  return out;
}

// Bound queues in both directions, as the byte pipe did through TCP backpressure.
const HIGH_WATER = 4 * 1024 * 1024;
const LOW_WATER = 1024 * 1024;

// The proxy answers SpacetimeDB's pings itself, so it has to check the browser on its own:
// a browser that vanished without closing would otherwise hold its socket for minutes.
const HEARTBEAT_MS = 30_000;

// What SpacetimeDB may send in one message. With its compression off the initial snapshot
// arrives uncompressed; the byte pipe had no limit, so this only guards against runaway.
const UPSTREAM_MAX_PAYLOAD = 1024 * 1024 * 1024;

/**
 * Whether a browser that has not answered the last ping should be dropped. A slow link can
 * hold a pong behind megabytes of queued frames, so a socket still taking bytes off the
 * queue is alive, and so is one whose pong cannot be read because the proxy paused reading.
 */
export function browserIsGone(s: {
  /** A pong or a message arrived since the last ping. */
  heard: boolean;
  /** The proxy stopped reading from the browser (the upstream is backed up). */
  paused: boolean;
  /** Bytes queued for the browser and not yet handed to the kernel. */
  queued: number;
  /** Whether bytes left that queue for the kernel since the last ping. */
  flushed: boolean;
}): boolean {
  if (s.heard || s.paused) return false;
  return !(s.queued > 0 && s.flushed);
}

export interface WireProxyOptions {
  /** SpacetimeDB's address, http(s) or ws(s). */
  upstreamBase: string;
  /** Told about every upstream socket that opens, so the caller can count them. */
  onUpstream?: (upstream: Duplex) => void;
  /** deflate level for the browser side; 6 is zlib's default. */
  deflateLevel?: number;
  /** How often to ping the browser; one missed pong closes it. Tests shorten it. */
  heartbeatMs?: number;
}

export interface WireProxy {
  /** Take over a game socket upgrade. Only for requests where `offersDeflate` holds. */
  handle(req: IncomingMessage, socket: Duplex, head: Buffer): void;
  close(): void;
}

export function createWireProxy(opts: WireProxyOptions): WireProxy {
  const chosen = new WeakMap<IncomingMessage, string>();
  const wss = new WebSocketServer({
    noServer: true,
    // Each browser gets the protocol its upstream negotiated.
    handleProtocols: (_offered, req) => chosen.get(req) || false,
    perMessageDeflate: {
      zlibDeflateOptions: { level: opts.deflateLevel ?? 6, memLevel: 8 },
      serverMaxWindowBits: 15,
      // Context takeover on the way out is the point: it is what lets message N reuse what
      // message N-1 said. The browser's own messages are small reducer calls, so it need not
      // keep a window for them and the proxy need not keep one to read them.
      serverNoContextTakeover: false,
      clientNoContextTakeover: true,
      threshold: 0,
    },
    // Reducer calls are small; this only bounds what a hostile client can make us buffer.
    maxPayload: 16 * 1024 * 1024,
  });

  function refuse(socket: Duplex, status: number, text: string) {
    if (socket.destroyed) return;
    socket.write(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`);
    socket.destroy();
  }

  function handle(req: IncomingMessage, socket: Duplex, head: Buffer) {
    const protocols = offeredProtocols(req);
    // Validate before constructing the upstream: ws throws synchronously for a bad offer.
    if (new Set(protocols).size !== protocols.length ||
        protocols.some((p) => !/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(p))) {
      refuse(socket, 400, "Bad Request");
      return;
    }
    let upstream: WebSocket;
    try {
      upstream = new WebSocket(upstreamUrl(opts.upstreamBase, req.url ?? "/"), protocols, {
        perMessageDeflate: false,
        headers: upstreamHeaders(req),
        handshakeTimeout: 30_000,
        maxPayload: UPSTREAM_MAX_PAYLOAD,
      });
    } catch {
      refuse(socket, 502, "Bad Gateway");
      return;
    }
    let browser: WebSocket | null = null;

    // A browser that leaves during the upstream handshake must not leave the upstream open.
    const abort = () => upstream.terminate();
    socket.once("close", abort);

    upstream.once("unexpected-response", (_r, res) => {
      // SpacetimeDB refused (a bad token, an unknown database): pass its status on, so the
      // SDK sees the same failed connect it would have seen through the plain proxy.
      socket.off("close", abort);
      refuse(socket, res.statusCode ?? 502, res.statusMessage || "Bad Gateway");
      res.resume();
      upstream.terminate();
    });
    upstream.once("error", () => {
      socket.off("close", abort);
      if (!browser) refuse(socket, 502, "Bad Gateway");
      else browser.terminate();
    });

    upstream.once("upgrade", (res) => {
      const s = res.socket as Duplex & { setKeepAlive?: (on: boolean, ms: number) => void };
      s.setKeepAlive?.(true, 30_000);
      opts.onUpstream?.(s);
    });

    upstream.once("open", () => {
      if (socket.destroyed) { upstream.terminate(); return; }
      chosen.set(req, upstream.protocol);
      wss.handleUpgrade(req, socket, head, (ws) => {
        browser = ws;
        bridge(ws, upstream, socket, opts.heartbeatMs ?? HEARTBEAT_MS);
        // handleUpgrade can reject without calling us. Keep abort installed until the
        // bridge has taken over cleanup, including while a rejected handshake closes.
        socket.off("close", abort);
      });
    });
  }

  return { handle, close: () => wss.close() };
}

/** Stop reading from the source while its destination's outgoing queue is backed up. */
function limitQueue(source: WebSocket, destination: WebSocket): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Polled rather than tied to the socket's `drain`: with compression on, the backlog can sit
  // in the deflate queue instead of the socket, and then `drain` never fires.
  const maybeResume = () => {
    timer = undefined;
    if (source.readyState !== WebSocket.OPEN || destination.readyState !== WebSocket.OPEN) return;
    if (destination.bufferedAmount <= LOW_WATER) source.resume();
    else timer = setTimeout(maybeResume, 50);
  };
  const stop = () => { clearTimeout(timer); timer = undefined; };
  source.once("close", stop);
  destination.once("close", stop);
  return () => {
    if (!timer && destination.bufferedAmount > HIGH_WATER) {
      source.pause();
      timer = setTimeout(maybeResume, 50);
    }
  };
}

/** Forward one socket's messages to the other, frame type kept, under backpressure. */
function relay(source: WebSocket, destination: WebSocket, onMessage: () => void = () => {}) {
  const limit = limitQueue(source, destination);
  source.on("message", (data: RawData, isBinary) => {
    onMessage();
    if (destination.readyState !== WebSocket.OPEN) return;
    destination.send(data, { binary: isBinary });
    limit();
  });
}

/** Join the two sockets, with backpressure and closes in both directions. */
function bridge(browser: WebSocket, upstream: WebSocket, raw: Duplex, heartbeatMs: number) {
  let heard = true;
  relay(upstream, browser);
  relay(browser, upstream, () => { heard = true; });

  browser.on("pong", () => { heard = true; });
  // Bytes handed to the kernel so far: written, minus what still waits in the socket.
  const tcp = raw as Duplex & { bytesWritten?: number };
  const sent = () => (tcp.bytesWritten ?? 0) - raw.writableLength;
  let sentAtPing = sent();
  const heartbeat = setInterval(() => {
    const now = sent();
    if (browserIsGone({ heard, paused: browser.isPaused, queued: browser.bufferedAmount, flushed: now > sentAtPing })) {
      browser.terminate();
      return;
    }
    heard = false;
    sentAtPing = now;
    browser.ping();
  }, heartbeatMs);
  heartbeat.unref();

  // Close codes 1005/1006 cannot be sent; pass the rest through so either side sees why.
  const sendable = (code: number) => (code >= 1000 && code <= 4999 && code !== 1004 && code !== 1005 && code !== 1006 ? code : 1000);
  browser.on("close", (code, reason) => {
    clearInterval(heartbeat);
    if (upstream.readyState === WebSocket.OPEN) upstream.close(sendable(code), reason);
    else upstream.terminate();
  });
  upstream.on("close", (code, reason) => {
    if (browser.readyState === WebSocket.OPEN) browser.close(sendable(code), reason);
    else browser.terminate();
  });
  browser.on("error", () => upstream.terminate());
  upstream.on("error", () => browser.terminate());
  // A browser socket destroyed underneath ws (how `closeForEgress` sheds one) must take the
  // upstream with it, the same as `bindUpgradeToClient` does for the byte pipe.
  raw.once("close", () => upstream.terminate());
}
