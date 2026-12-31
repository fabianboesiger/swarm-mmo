import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connect } from "net";
import { createServer as createHttpServer, type Server } from "http";
import { freePort, startServer, type TestServer } from "./harness";

/**
 * A client that resets its connection while an upgrade is still being answered.
 *
 * Any visitor can send this, and an `error` event with no listener ends a Node process, so
 * one packet used to take the game down for everyone connected through it.
 */
describe("an upgrade reset by the client", () => {
  let upstream: Server;
  let server: TestServer;
  let port: number;

  beforeAll(async () => {
    const upstreamPort = await freePort();
    // Answers a little late, and refuses: `/v1/identity` is no WebSocket, so SpacetimeDB
    // replies with an ordinary response, which the proxy then writes to the gone socket.
    upstream = createHttpServer((_req, res) => {
      setTimeout(() => res.writeHead(404).end("no"), 20);
    });
    upstream.on("upgrade", (_req, socket) => {
      setTimeout(() => socket.end("HTTP/1.1 404 Not Found\r\nContent-Length: 2\r\n\r\nno"), 20);
    });
    upstream.listen(upstreamPort, "127.0.0.1");
    port = await freePort();
    server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
    });
  });

  afterAll(async () => {
    server?.child.kill("SIGKILL");
    upstream.closeAllConnections();
    await new Promise<void>((done) => upstream.close(() => done()));
  });

  /** Open an upgrade on `path` and reset it `afterMs` later. */
  function resetUpgrade(path: string, afterMs: number): Promise<void> {
    return new Promise((done) => {
      const socket = connect(port, "127.0.0.1", () => {
        socket.write(
          `GET ${path} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n`
          + "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n",
        );
        setTimeout(() => socket.resetAndDestroy(), afterMs);
      });
      socket.on("error", () => {});
      socket.on("close", () => done());
    });
  }

  it.each(["/v1/identity", "/v1/database/test/subscribe", "/nothing"])("does not end the server: %s", async (path) => {
    // Spread around the upstream's 20 ms so some resets land before its answer, some with it.
    await Promise.all(Array.from({ length: 40 }, (_, i) => resetUpgrade(path, i)));
    await new Promise((r) => setTimeout(r, 300));
    expect(server.child.exitCode, server.log()).toBeNull();
    expect((await fetch(`http://127.0.0.1:${port}/health`)).status).toBe(200);
  });
});
