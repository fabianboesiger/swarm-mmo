import { test, expect } from "@playwright/test";
import { createServer, type Server } from "node:http";
import { gzipSync } from "node:zlib";
import { WebSocketServer } from "ws";
import { createWireProxy, offersDeflate, type WireProxy } from "../../src/wireProxy";

/**
 * A real browser's own WebSocket through the deflate proxy, against a stand-in for
 * SpacetimeDB. Covers what the vitest suite cannot: that Chromium and WebKit negotiate
 * permessage-deflate with the proxy and hand the page SpacetimeDB's frames unchanged.
 */

// SpacetimeDB's framing: a compression tag byte, then the payload. Tag 2 (gzip) is what a
// large message carries when SpacetimeDB compresses it itself; it must pass through as is.
const packets = [
  new Uint8Array([0, 4, 1, 2, 3, 4, 5]),
  new Uint8Array([2, ...gzipSync(Buffer.from("a larger message"))]),
  new Uint8Array([0, ...new Uint8Array(4096).fill(7)]),
];
const expected = packets.map((p) => [...p]);
const servers: Server[] = [];
let proxy: WireProxy;
let origin: string;
const connections: { url: string; received: number[][]; closed: boolean }[] = [];
let upstream: WebSocketServer;

async function listen(server: Server) {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  servers.push(server);
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("missing listen address");
  return `http://127.0.0.1:${address.port}`;
}

test.beforeAll(async () => {
  const upstreamHttp = createServer();
  upstream = new WebSocketServer({ server: upstreamHttp, handleProtocols: (offered) => offered.values().next().value ?? false });
  upstream.on("connection", (ws, req) => {
    const connection = { url: req.url ?? "", received: [] as number[][], closed: false };
    connections.push(connection);
    ws.on("message", (data) => connection.received.push([...data as Buffer]));
    ws.on("close", () => { connection.closed = true; });
    for (const packet of packets) ws.send(packet);
  });
  proxy = createWireProxy({ upstreamBase: await listen(upstreamHttp) });
  const server = createServer((_req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end("<!doctype html><title>Socket test</title>");
  });
  // As server.ts routes it: a browser that offers deflate gets the proxy.
  server.on("upgrade", (req, socket, head) => {
    if (offersDeflate(req)) proxy.handle(req, socket, head);
    else socket.destroy();
  });
  origin = await listen(server);
});

test.afterAll(async () => {
  for (const ws of upstream?.clients ?? []) ws.terminate();
  proxy?.close();
  upstream?.close();
  await Promise.all(servers.map((server) => new Promise<void>((resolve) => server.close(() => resolve()))));
});

test("the browser's own socket negotiates deflate and receives SpacetimeDB's frames unchanged", async ({ page }) => {
  await page.goto(origin);
  const n = connections.length;
  const result = await page.evaluate(async () => {
    const ws = new WebSocket(`${location.origin.replace("http:", "ws:")}/v1/database/test/subscribe?compression=Brotli`, ["v3.bsatn.spacetimedb"]);
    ws.binaryType = "arraybuffer";
    return new Promise<{ received: number[][]; extensions: string; protocol: string }>((resolve, reject) => {
      const received: number[][] = [];
      ws.onerror = () => reject(new Error("socket error"));
      ws.onmessage = (ev) => {
        received.push([...new Uint8Array(ev.data as ArrayBuffer)]);
        if (received.length === 3) {
          const extensions = ws.extensions;
          ws.send(new Uint8Array([3, 5, 7]));
          ws.close();
          resolve({ received, extensions, protocol: ws.protocol });
        }
      };
    });
  });
  expect(result.received).toEqual(expected);
  expect(result.extensions).toContain("permessage-deflate");
  expect(result.protocol).toBe("v3.bsatn.spacetimedb");
  await expect.poll(() => connections[n]?.closed).toBe(true);
  expect(connections[n].received).toEqual([[3, 5, 7]]);
  expect(new URL(connections[n].url, "http://x").searchParams.get("compression")).toBe("None");
});
