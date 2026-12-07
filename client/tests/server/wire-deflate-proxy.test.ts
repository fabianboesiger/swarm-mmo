import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawn, type ChildProcess } from "child_process";
import { createServer, connect, type AddressInfo } from "net";
import type { Duplex } from "stream";
import { createServer as createHttpServer, type IncomingMessage } from "http";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { gzipSync } from "zlib";
import { WebSocket as WsClient, WebSocketServer } from "ws";
import { browserIsGone, createWireProxy, offersDeflate, parseWireDeflate, upstreamHeaders, type WireProxy } from "../../src/wireProxy";

/**
 * The deflate proxy through the real Express process, on and off, against a stand-in for
 * SpacetimeDB.
 *
 * The Playwright suite cannot cover this: its browsers connect to SpacetimeDB directly and
 * never pass through the proxy.
 */

const CLIENT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const TSX = resolve(CLIENT_DIR, "node_modules/tsx/dist/cli.mjs");
const V3 = "v3.bsatn.spacetimedb";
const V2 = "v2.bsatn.spacetimedb";

async function freePort(): Promise<number> {
  return new Promise((res, rej) => {
    const probe = createServer();
    probe.once("error", rej);
    probe.listen(0, "127.0.0.1", () => {
      const a = probe.address();
      const port = typeof a === "object" && a ? a.port : 0;
      probe.close(() => res(port));
    });
  });
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(cond: () => boolean, what: string, ms = 5000) {
  const stop = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > stop) throw new Error(`timed out waiting for ${what}`);
    await sleep(20);
  }
}

// What the stand-in sends every test connection, in this order: SpacetimeDB frames as they
// arrive, compression tag byte first. A gzip one among them must pass through untouched.
const SCRIPT: Uint8Array[] = [
  new Uint8Array([0, 4, 1, 2, 3]),
  new Uint8Array([0, ...new Uint8Array(2048).fill(9)]),
  new Uint8Array([2, ...gzipSync(Buffer.from("compressed by SpacetimeDB"))]),
  new Uint8Array([0, 4, 3, 2, 1]),
];

type Seen = { url: string; offered: string; protocol: string; headers: IncomingMessage["headers"]; received: Uint8Array[]; closed: boolean; ws: WsClient };

/** A stand-in for SpacetimeDB: negotiates like it (v3 preferred, unknown protocols ignored). */
function startUpstream(port: number) {
  const seen: Seen[] = [];
  const http = createHttpServer((req, res) => {
    // The service account's SQL and token calls: answer emptily so the process boots quietly.
    if (req.method === "POST" && req.url?.endsWith("/sql")) {
      res.writeHead(200, { "Content-Type": "application/json" }).end("[]");
      return;
    }
    res.writeHead(404).end();
  });
  const wss = new WebSocketServer({
    noServer: true,
    perMessageDeflate: false,
    handleProtocols: (offered) => (offered.has(V3) ? V3 : offered.has(V2) ? V2 : false),
  });
  http.on("upgrade", (req: IncomingMessage, socket, head) => {
    if (req.url?.includes("/refused/")) {
      socket.end("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      if (!req.url?.includes("/wiretest/")) return; // the service account's own socket
      const s: Seen = { url: req.url, offered: String(req.headers["sec-websocket-protocol"] ?? ""), protocol: ws.protocol, headers: req.headers, received: [], closed: false, ws };
      seen.push(s);
      ws.on("message", (d) => s.received.push(new Uint8Array(d as Buffer)));
      ws.on("close", () => { s.closed = true; });
      if (req.url.includes("sendtext=1")) ws.send("a text frame", { binary: false });
      for (const p of SCRIPT) ws.send(p, { binary: true });
    });
  });
  http.listen(port, "127.0.0.1");
  return {
    seen,
    close: async () => {
      for (const c of wss.clients) c.terminate();
      http.closeAllConnections();
      await new Promise<void>((r) => http.close(() => r()));
    },
  };
}

async function startServer(port: number, env: Record<string, string>): Promise<{ child: ChildProcess; log: () => string }> {
  const child = spawn(process.execPath, [TSX, "server.ts"], {
    cwd: CLIENT_DIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      PORT: String(port),
      UNSUBSCRIBE_SECRET: "test-unsubscribe-secret",
      SPACETIMEDB_TOKEN: "test-service-token",
      // Empty rather than absent, so dotenv does not fill them from the repo's .env; see
      // egress-proxy.test.ts.
      STRIPE_SECRET_KEY: "",
      STRIPE_WEBHOOK_SECRET: "",
      TURNSTILE_SECRET_KEY: "",
      TURNSTILE_SITE_KEY: "",
      TURNSTILE_HOSTNAMES: "",
      ...env,
    },
  });
  const out: string[] = [];
  child.stdout?.on("data", (d) => out.push(String(d)));
  child.stderr?.on("data", (d) => out.push(String(d)));
  const log = () => out.join("");
  const deadline = Date.now() + 20_000;
  for (;;) {
    if (child.exitCode !== null) throw new Error(`server exited early:\n${log()}`);
    const up = await new Promise<boolean>((done) => {
      const p = connect(port, "127.0.0.1");
      p.once("connect", () => { p.destroy(); done(true); });
      p.once("error", () => { p.destroy(); done(false); });
    });
    if (up) return { child, log };
    if (Date.now() > deadline) throw new Error(`server did not listen:\n${log()}`);
    await sleep(100);
  }
}

const servers = new Map<"on" | "off", { child: ChildProcess; log: () => string; port: number }>();
let upstream: ReturnType<typeof startUpstream>;
let upstreamPort: number;

beforeAll(async () => {
  upstreamPort = await freePort();
  upstream = startUpstream(upstreamPort);
  await Promise.all((["off", "on"] as const).map(async (mode) => {
    const port = await freePort();
    const s = await startServer(port, {
      WIRE_DEFLATE: mode,
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
    });
    servers.set(mode, { ...s, port });
  }));
}, 60_000);

afterAll(async () => {
  for (const s of servers.values()) s.child.kill("SIGKILL");
  await upstream?.close();
});

const latest = () => upstream.seen[upstream.seen.length - 1];
const bytesOf = (xs: Uint8Array[]) => xs.map((x) => Buffer.from(x).toString("hex"));
const subscribeUrl = (port: number, db = "wiretest", query = "?compression=Brotli") =>
  `ws://127.0.0.1:${port}/v1/database/${db}/subscribe${query}`;

/** Open a socket the way a browser does (ws offers permessage-deflate by default). */
async function open(port: number, opts: ConstructorParameters<typeof WsClient>[2] = {}, query?: string) {
  const ws = new WsClient(subscribeUrl(port, "wiretest", query), [V3, V2], opts);
  const frames: Uint8Array[] = [];
  ws.on("message", (d) => frames.push(new Uint8Array(d as Buffer)));
  await new Promise<void>((resolve, reject) => { ws.once("open", resolve); ws.once("error", reject); });
  return { ws, frames };
}

/** Use raw TCP so invalid offers reach the server instead of being rejected by the client. */
async function rawUpgrade(port: number, overrides: Record<string, string>): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, "127.0.0.1");
    let response = "";
    const timer = setTimeout(() => socket.destroy(new Error("upgrade did not close")), 5000);
    socket.on("data", (d) => { response += d.toString(); });
    socket.on("error", reject);
    socket.on("close", () => { clearTimeout(timer); resolve(response.split("\r\n")[0]); });
    socket.on("connect", () => {
      const headers = {
        Host: "localhost", Connection: "Upgrade", Upgrade: "websocket",
        "Sec-WebSocket-Version": "13", "Sec-WebSocket-Key": "dGhlIHNhbXBsZSBub25jZQ==",
        "Sec-WebSocket-Protocol": V3,
        "Sec-WebSocket-Extensions": "permessage-deflate; client_max_window_bits",
        ...overrides,
      };
      socket.write(["GET /v1/database/wiretest/subscribe HTTP/1.1",
        ...Object.entries(headers).map(([k, v]) => `${k}: ${v}`), "", ""].join("\r\n"));
    });
  });
}

describe("deflate through the proxy", () => {
  it.each([`${V3}, ${V3}`, `${V3}, invalid protocol`])(
    "rejects malformed protocols without opening upstream or crashing: %s", async (protocols) => {
    const server = servers.get("on")!;
    const n = upstream.seen.length;
    expect(await rawUpgrade(server.port, { "Sec-WebSocket-Protocol": protocols })).toContain("400");
    expect(upstream.seen.length).toBe(n);
    expect(server.child.exitCode).toBeNull();
  });

  it.each([
    { "Sec-WebSocket-Key": "invalid-key" },
    { "Sec-WebSocket-Version": "99" },
    { "Sec-WebSocket-Extensions": "permessage-deflate; server_max_window_bits=7" },
  ])("closes upstream when the browser handshake is rejected: %j", async (headers) => {
    const n = upstream.seen.length;
    expect(await rawUpgrade(servers.get("on")!.port, headers)).toContain("400");
    await until(() => upstream.seen.length === n + 1 && upstream.seen[n].closed, "rejected handshake upstream close");
  });

  it("on: frames are SpacetimeDB's own, compressed over the connection", async () => {
    const n = upstream.seen.length;
    const { ws, frames } = await open(servers.get("on")!.port);
    expect(ws.extensions).toContain("permessage-deflate");
    expect(ws.protocol).toBe(V3);
    await until(() => frames.length === SCRIPT.length, "all frames");
    expect(bytesOf(frames)).toEqual(bytesOf(SCRIPT));
    // Upstream: SpacetimeDB's own compression off, the browser's protocol offer unchanged.
    expect(upstream.seen.length).toBe(n + 1);
    expect(new URL(latest().url, "http://x").searchParams.get("compression")).toBe("None");
    expect(latest().offered.split(",").map((p) => p.trim())).toEqual([V3, V2]);
    expect(latest().protocol).toBe(V3);
    // A reducer call goes up unchanged.
    const call = new Uint8Array([3, 1, 4, 1, 5, 9, 2, 6]);
    ws.send(call);
    await until(() => latest().received.length === 1, "the call upstream");
    expect(Buffer.from(latest().received[0])).toEqual(Buffer.from(call));
    // Closing the browser closes the upstream.
    ws.close();
    await until(() => latest().closed, "upstream close");
  });

  it("on: closing from the upstream side closes the browser", async () => {
    const { ws } = await open(servers.get("on")!.port);
    const closed = new Promise((r) => ws.once("close", r));
    latest().ws.close(1000);
    await closed;
  });

  it("on: a browser socket destroyed underneath takes the upstream with it", async () => {
    const { ws } = await open(servers.get("on")!.port);
    await until(() => !!latest() && !latest().closed, "upstream open");
    ws.terminate();
    await until(() => latest().closed, "upstream close");
  });

  it("on: a refusal from SpacetimeDB reaches the browser as the same status", async () => {
    const ws = new WsClient(subscribeUrl(servers.get("on")!.port, "refused"), [V3]);
    const status = await new Promise<number>((r) => {
      ws.once("unexpected-response", (_req, res) => r(res.statusCode ?? 0));
      ws.once("error", () => r(-1));
    });
    expect(status).toBe(401);
  });

  it.each([undefined, "x-permessage-deflate", "PerMessage-Deflate", 'other; value="permessage-deflate"'])(
    "on: a browser without a deflate offer keeps the byte pipe (%s)", async (extension) => {
    const { ws, frames } = await open(servers.get("on")!.port, {
      perMessageDeflate: false,
      headers: extension ? { "Sec-WebSocket-Extensions": extension } : {},
    });
    expect(ws.extensions).toBe("");
    await until(() => frames.length === SCRIPT.length, "all frames");
    expect(new URL(latest().url, "http://x").searchParams.get("compression")).toBe("Brotli");
    expect(bytesOf(frames)).toEqual(bytesOf(SCRIPT));
    ws.close();
  });

  it("off: the proxy is the byte pipe it was, even for a deflate offer", async () => {
    const { ws, frames } = await open(servers.get("off")!.port);
    expect(ws.extensions).toBe("");
    await until(() => frames.length === SCRIPT.length, "all frames");
    expect(new URL(latest().url, "http://x").searchParams.get("compression")).toBe("Brotli");
    expect(bytesOf(frames)).toEqual(bytesOf(SCRIPT));
    ws.close();
  });

  it("logs the mode it started in", () => {
    for (const [mode, s] of servers) expect(s.log()).toContain(`Wire deflate: ${mode}`);
  });
});

it("bounds traffic queued toward a stalled upstream and resumes every message in order", async () => {
  const upstreamHttp = createHttpServer();
  const upstreamWs = new WebSocketServer({ server: upstreamHttp });
  let peer: WsClient | undefined;
  let upstreamSocket: Duplex | undefined;
  const received: number[] = [];
  upstreamWs.on("connection", (ws) => {
    peer = ws;
    ws.on("message", (data) => received.push((data as Buffer).readUInt32LE(0)));
    ws.pause();
  });
  await new Promise<void>((r) => upstreamHttp.listen(0, "127.0.0.1", r));
  const proxy = createWireProxy({
    upstreamBase: `http://127.0.0.1:${(upstreamHttp.address() as AddressInfo).port}`,
    onUpstream: (s) => { upstreamSocket = s; },
  });
  const proxyHttp = createHttpServer();
  proxyHttp.on("upgrade", (req, socket, head) => proxy.handle(req, socket, head));
  await new Promise<void>((r) => proxyHttp.listen(0, "127.0.0.1", r));
  const browser = new WsClient(`ws://127.0.0.1:${(proxyHttp.address() as AddressInfo).port}/subscribe`, [V3], { perMessageDeflate: false });
  try {
    await new Promise<void>((resolve, reject) => { browser.once("open", resolve); browser.once("error", reject); });
    for (let i = 0; i < 1024; i++) {
      const message = Buffer.alloc(32 * 1024);
      message.writeUInt32LE(i);
      browser.send(message);
    }
    await until(() => (upstreamSocket?.writableLength ?? 0) > 4 * 1024 * 1024, "upstream backpressure");
    await sleep(100);
    // One receive chunk can already be in flight when pause() is called.
    expect(upstreamSocket!.writableLength).toBeLessThan(5 * 1024 * 1024);
    expect(browser.readyState).toBe(WsClient.OPEN);
    peer!.resume();
    await until(() => received.length === 1024, "queued messages to drain");
    expect(received).toEqual(Array.from({ length: 1024 }, (_, i) => i));
    await until(() => upstreamSocket!.writableLength === 0, "upstream queue to clear");
  } finally {
    browser.terminate();
    peer?.terminate();
    upstreamSocket?.destroy();
    proxy.close();
    upstreamWs.close();
    await Promise.all([upstreamHttp, proxyHttp].map((server) => new Promise<void>((r) => server.close(() => r()))));
  }
});

describe("parseWireDeflate", () => {
  it("reads on and off, and refuses anything else", () => {
    for (const v of [undefined, "", "off", "0", "false", " OFF "]) expect(parseWireDeflate(v)).toBe(false);
    for (const v of ["on", "1", "true", "On"]) expect(parseWireDeflate(v)).toBe(true);
    expect(() => parseWireDeflate("codec")).toThrow(/WIRE_DEFLATE/);
  });
});

describe("offersDeflate", () => {
  const req = (ext?: string) => ({ headers: ext === undefined ? {} : { "sec-websocket-extensions": ext } }) as unknown as IncomingMessage;
  it("finds the offer among others and ignores look-alikes", () => {
    expect(offersDeflate(req("permessage-deflate; client_max_window_bits"))).toBe(true);
    expect(offersDeflate(req("foo, permessage-deflate"))).toBe(true);
    expect(offersDeflate(req())).toBe(false);
    expect(offersDeflate(req("x-permessage-deflate"))).toBe(false);
    expect(offersDeflate(req('other; value="a, permessage-deflate"'))).toBe(false);
  });
});

describe("upstream headers", () => {
  it("passes end-to-end headers and leaves the handshake's own to the upstream socket", () => {
    const h = upstreamHeaders({ headers: {
      host: "game.example", connection: "Upgrade", upgrade: "websocket",
      "sec-websocket-key": "k", "sec-websocket-protocol": "p", "sec-websocket-extensions": "e",
      "x-forwarded-for": "203.0.113.7", "user-agent": "ua", origin: "https://game.example", cookie: "a=1",
    } } as unknown as IncomingMessage);
    expect(h).toEqual({ "x-forwarded-for": "203.0.113.7", "user-agent": "ua", origin: "https://game.example", cookie: "a=1" });
  });
});

describe("browser heartbeat", () => {
  const idle = { heard: false, paused: false, queued: 0, flushed: false };
  it("drops a browser that sent nothing back and has nothing queued", () => {
    expect(browserIsGone(idle)).toBe(true);
  });
  it("drops a browser whose queue stopped draining", () => {
    expect(browserIsGone({ ...idle, queued: 4 << 20 })).toBe(true);
  });
  it("keeps a slow browser whose queue is still draining, pong or not", () => {
    expect(browserIsGone({ ...idle, queued: 4 << 20, flushed: true })).toBe(false);
  });
  it("keeps a browser that answered or sent anything, or that the proxy stopped reading", () => {
    expect(browserIsGone({ ...idle, heard: true })).toBe(false);
    expect(browserIsGone({ ...idle, paused: true })).toBe(false);
  });
});

describe("wire proxy in process", () => {
  let proxy: WireProxy;
  let port: number;
  let server: ReturnType<typeof createHttpServer>;

  beforeAll(async () => {
    proxy = createWireProxy({ upstreamBase: `http://127.0.0.1:${upstreamPort}`, heartbeatMs: 100 });
    server = createHttpServer((_req, res) => res.writeHead(404).end());
    server.on("upgrade", (req, socket, head) => proxy.handle(req, socket, head));
    port = await freePort();
    await new Promise<void>((r) => server.listen(port, "127.0.0.1", r));
  });
  afterAll(async () => {
    proxy.close();
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r()));
  });

  it("passes the browser's headers on to SpacetimeDB", async () => {
    const { ws } = await open(port, { headers: { "X-Forwarded-For": "203.0.113.7", "User-Agent": "test-agent", Origin: "https://example.test" } });
    await until(() => !!latest() && latest().headers["user-agent"] === "test-agent", "upstream headers");
    const h = latest().headers;
    expect(h["x-forwarded-for"]).toBe("203.0.113.7");
    expect(h.origin).toBe("https://example.test");
    expect(h.host).toBe(`127.0.0.1:${upstreamPort}`);
    ws.terminate();
  });

  it("passes a text frame through as text", async () => {
    const ws = new WsClient(subscribeUrl(port, "wiretest", "?sendtext=1"), [V3]);
    const frames: { text: boolean }[] = [];
    ws.on("message", (_d, isBinary) => frames.push({ text: !isBinary }));
    await until(() => frames.length === SCRIPT.length + 1, "frames");
    expect(frames.map((f) => f.text)).toEqual([true, ...SCRIPT.map(() => false)]);
    ws.terminate();
  });

  it("closes a browser that stops answering pings, and its upstream", async () => {
    const { ws } = await open(port, { autoPong: false });
    await until(() => !!latest() && !latest().closed, "upstream open");
    const up = latest();
    await until(() => ws.readyState === WsClient.CLOSED, "browser closed", 3000);
    await until(() => up.closed, "upstream closed");
  });

  it("keeps a browser that sends messages even if its pongs are late", async () => {
    const { ws } = await open(port, { autoPong: false });
    const chatter = setInterval(() => ws.send(new Uint8Array([0])), 30);
    try {
      await sleep(500);
      expect(ws.readyState).toBe(WsClient.OPEN);
    } finally {
      clearInterval(chatter);
      ws.terminate();
    }
  });
});
