import { afterEach, describe, expect, it } from "vitest";
import { createServer, type Server } from "http";
import { connect, type AddressInfo, type Socket } from "net";
import httpProxy from "http-proxy";
import { bindUpgradeToClient, tieSocketLifetimes } from "./proxySockets";
import { PassThrough } from "stream";

/**
 * A real upstream, a real `http-proxy` in front of it and a raw TCP client, so the test
 * exercises the library's own pipe wiring rather than a model of it. The leak only shows up
 * there: the proxy destroying its browser-side socket (what `closeForEgress` does) leaves
 * the upstream connection open unless `bindUpgradeToClient` is wired in.
 */

const closers: Array<() => void> = [];
afterEach(() => {
  while (closers.length) closers.pop()!();
});

function listen(server: Server): Promise<number> {
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done((server.address() as AddressInfo).port)));
}

/** Upstream that accepts any upgrade and then streams a little data forever, like a live
 *  subscription. Resolves each accepted socket through `accepted`. */
async function startUpstream() {
  const sockets: Socket[] = [];
  let onAccept: ((s: Socket) => void) | null = null;
  const server = createServer();
  server.on("upgrade", (_req, socket: Socket) => {
    socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n");
    const timer = setInterval(() => socket.write("x"), 10);
    socket.on("close", () => clearInterval(timer));
    socket.on("error", () => {});
    sockets.push(socket);
    onAccept?.(socket);
  });
  const port = await listen(server);
  closers.push(() => {
    sockets.forEach((s) => s.destroy());
    server.close();
  });
  const accepted = () =>
    new Promise<Socket>((done) => {
      if (sockets.length) done(sockets[sockets.length - 1]);
      else onAccept = done;
    });
  return { port, accepted };
}

async function startProxy(upstreamPort: number, bind: boolean) {
  const proxy = httpProxy.createProxyServer({ ws: true });
  proxy.on("error", () => {});
  if (bind) {
    proxy.on("proxyReqWs", (proxyReq, _req, socket) => bindUpgradeToClient(proxyReq, socket));
  }
  let browserSide: Socket | null = null;
  const server = createServer();
  server.on("upgrade", (req, socket: Socket, head) => {
    browserSide = socket;
    proxy.ws(req, socket, head, { target: `http://127.0.0.1:${upstreamPort}` });
  });
  const port = await listen(server);
  closers.push(() => {
    browserSide?.destroy();
    server.close();
    proxy.close();
  });
  return { port, browserSide: () => browserSide! };
}

/** Open a WebSocket-shaped connection through the proxy and wait for the 101. */
function openClient(port: number): Promise<Socket> {
  return new Promise((done, fail) => {
    const client = connect(port, "127.0.0.1", () => {
      client.write(
        "GET /v1/database/x/subscribe HTTP/1.1\r\nHost: localhost\r\n"
        + "Upgrade: websocket\r\nConnection: Upgrade\r\n"
        + "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n",
      );
    });
    client.on("error", () => {});
    client.once("data", (chunk) => {
      if (chunk.toString().startsWith("HTTP/1.1 101")) done(client);
      else fail(new Error(`no upgrade: ${chunk.toString()}`));
    });
    closers.push(() => client.destroy());
  });
}

function closedWithin(socket: Socket, ms: number): Promise<boolean> {
  if (socket.destroyed) return Promise.resolve(true);
  return new Promise((done) => {
    const timer = setTimeout(() => done(false), ms);
    socket.once("close", () => {
      clearTimeout(timer);
      done(true);
    });
  });
}

describe("proxied WebSocket lifetimes", () => {
  it("leaks the upstream when the proxy destroys the browser side, without the binding", async () => {
    // The production bug, reproduced. If http-proxy ever fixes this upstream, this test
    // fails and the binding can be reconsidered.
    const upstream = await startUpstream();
    const proxy = await startProxy(upstream.port, false);
    await openClient(proxy.port);
    const upstreamSide = await upstream.accepted();

    proxy.browserSide().destroy();

    expect(await closedWithin(upstreamSide, 300)).toBe(false);
  });

  it("closes the upstream when the proxy destroys the browser side", async () => {
    const upstream = await startUpstream();
    const proxy = await startProxy(upstream.port, true);
    await openClient(proxy.port);
    const upstreamSide = await upstream.accepted();

    proxy.browserSide().destroy();

    expect(await closedWithin(upstreamSide, 1000)).toBe(true);
  });

  it("closes the browser side when the upstream goes away", async () => {
    const upstream = await startUpstream();
    const proxy = await startProxy(upstream.port, true);
    const client = await openClient(proxy.port);
    const upstreamSide = await upstream.accepted();

    upstreamSide.destroy();

    expect(await closedWithin(client, 1000)).toBe(true);
  });

  it.each([false, true])("closes the browser side of a refused upgrade the client keeps open (bound: %s)", async (bind) => {
    const refusing = createServer();
    refusing.on("upgrade", (_req, socket: Socket) =>
      socket.end("HTTP/1.1 401 Unauthorized\r\nContent-Length: 2\r\nConnection: close\r\n\r\nno"));
    const port = await listen(refusing);
    closers.push(() => refusing.close());
    const proxy = await startProxy(port, bind);

    // Half-open on purpose: the client reads the refusal and never sends its own FIN.
    const client = connect({ port: proxy.port, host: "127.0.0.1", allowHalfOpen: true });
    closers.push(() => client.destroy());
    client.on("error", () => {});
    client.write(
      "GET /v1/database/x/subscribe HTTP/1.1\r\nHost: localhost\r\n"
      + "Upgrade: websocket\r\nConnection: Upgrade\r\n"
      + "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n\r\n",
    );
    let answer = "";
    client.on("data", (chunk) => { answer += chunk.toString(); });
    await new Promise((done) => client.once("end", done));

    expect(answer).toContain("401");
    expect(await closedWithin(proxy.browserSide(), 500)).toBe(bind);
  });
});

describe("tieSocketLifetimes", () => {
  it("destroys the partner of a side that is already gone", () => {
    const a = new PassThrough();
    const b = new PassThrough();
    a.destroy();
    tieSocketLifetimes(a, b);
    expect(b.destroyed).toBe(true);
  });

  it("destroys the partner of a side that errors", async () => {
    const a = new PassThrough();
    const b = new PassThrough();
    tieSocketLifetimes(a, b);
    a.emit("error", new Error("boom"));
    expect(b.destroyed).toBe(true);
  });
});
