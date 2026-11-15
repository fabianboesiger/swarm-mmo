import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { spawn, type ChildProcess } from "child_process";
import { createServer, connect, type Socket } from "net";
import { createServer as createHttpServer } from "http";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

/**
 * The proxy's egress enforcement, end to end against a real Express process.
 *
 * This path has no other coverage and cannot get any from the Playwright suite, which points
 * the browser straight at SpacetimeDB and never traverses the proxy at all (see the note in
 * `src/socketCap.ts`). The pure accounting is unit-tested in `src/egressBudget.test.ts`; what
 * is only testable here is the wiring: that `socket.bytesWritten` is actually observed, that
 * the sweep closes a socket over its budget, and that it leaves an ordinary one alone.
 *
 * No WebSocket library is involved on either side, because none is needed: the proxy pipes
 * bytes and never parses a frame, so a raw TCP socket and a hand-written upgrade request
 * exercise exactly the same code an SDK client would.
 */

const CLIENT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const TSX = resolve(CLIENT_DIR, "node_modules/tsx/dist/cli.mjs");

/** A port nothing is listening on, by binding zero and letting go. */
async function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => resolvePort(port));
    });
  });
}

/** Canned rows for the fake upstream's `/sql` endpoint, mutable per test so one running
 *  server can be told a different attestation state before each socket connects. */
interface AttestFixture {
  attestations: Array<{ identity: string; expiresAtUs: number }>;
  links: Array<{ identity: string; primaryIdentity: string }>;
  /** When set, every `/sql` request gets this HTTP status and no body — the "cache never
   *  loads" case `attestCacheLoaded` exists for. */
  sqlStatus: number | null;
}

/** A single-element `/sql` response body in the array-row shape `parseAttestationRows` /
 *  `parseLinkRows` in server.ts read, for the given column names and rows. Each identity is
 *  wrapped as `["0x..."]`, matching what SpacetimeDB itself sends for an `Identity` column
 *  (a one-element tuple) — verified against a live server, not assumed. */
function sqlRows(columns: string[], rows: unknown[][]): string {
  return JSON.stringify([{
    schema: { elements: columns.map((name) => ({ name: { some: name } })) },
    rows,
  }]);
}

/**
 * A stand-in for SpacetimeDB that answers an upgrade and then writes as fast as it is asked
 * to, and separately answers `/sql` from `fixture`. Only floods for a request carrying
 * `x-egress-test`, so the server's own service connection — which dials the same address on
 * a loop and cannot be switched off — does not get a firehose of its own.
 */
function startUpstream(port: number, fixture: AttestFixture): { close: () => Promise<void> } {
  const upstream = createHttpServer((req, res) => {
    if (req.method !== "POST" || !req.url?.endsWith("/sql")) {
      res.writeHead(404).end();
      return;
    }
    let body = "";
    req.on("data", (c) => { body += c; });
    req.on("end", () => {
      if (fixture.sqlStatus !== null) {
        res.writeHead(fixture.sqlStatus).end();
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      if (body.includes("human_attestation2")) {
        res.end(sqlRows(
          ["identity", "expires_at"],
          fixture.attestations.map((a) => [[a.identity], String(a.expiresAtUs)]),
        ));
      } else if (body.includes("identity_link")) {
        res.end(sqlRows(
          ["identity", "primary_identity"],
          fixture.links.map((l) => [[l.identity], [l.primaryIdentity]]),
        ));
      } else {
        res.end(sqlRows([], []));
      }
    });
  });
  // Tracked so teardown can end them: `Server.close` waits for every live connection, and
  // the Express process holds one open permanently for its service account, which it
  // reconnects on a loop and which nothing in a test can switch off.
  const open = new Set<Socket>();
  upstream.on("connection", (socket: Socket) => {
    open.add(socket);
    socket.on("close", () => open.delete(socket));
  });
  upstream.on("upgrade", (req, socket: Socket) => {
    socket.write(
      "HTTP/1.1 101 Switching Protocols\r\n"
      + "Upgrade: websocket\r\nConnection: Upgrade\r\n\r\n",
    );
    if (!req.headers["x-egress-test"]) return;
    // Paced rather than flat out: a loopback socket can move a gigabyte between two sweeps,
    // which would make "was it cut off" depend on how fast the machine is.
    const chunk = Buffer.alloc(256 * 1024, 0x61);
    const timer = setInterval(() => {
      if (socket.destroyed) {
        clearInterval(timer);
        return;
      }
      socket.write(chunk);
    }, 10);
    socket.on("close", () => clearInterval(timer));
    socket.on("error", () => clearInterval(timer));
  });
  upstream.listen(port, "127.0.0.1");
  return {
    close: async () => {
      for (const socket of open) socket.destroy();
      await new Promise<void>((done) => upstream.close(() => done()));
    },
  };
}

/**
 * A spawned proxy, plus its captured output.
 *
 * The log is part of the interface because some of what this file has to assert is only
 * visible there: `EGRESS_ENFORCE=0` deliberately changes nothing about the socket, so the
 * only evidence the decision was made at all is the line it prints.
 */
interface TestServer {
  child: ChildProcess;
  /** Everything the server has written so far. Chunks are not line-aligned, so this is
   *  always the joined string rather than a per-line array. */
  log(): string;
  /** Resolve once `pattern` appears, or reject at the deadline with what was there instead. */
  waitFor(pattern: RegExp, timeoutMs?: number): Promise<void>;
}

/** Start the Express server and wait until it accepts connections. */
async function startServer(port: number, env: Record<string, string>): Promise<TestServer> {
  const child = spawn(process.execPath, [TSX, "server.ts"], {
    cwd: CLIENT_DIR,
    stdio: ["ignore", "pipe", "pipe"],
    env: {
      ...process.env,
      PORT: String(port),
      UNSUBSCRIBE_SECRET: "test-unsubscribe-secret",
      SPACETIMEDB_TOKEN: "test-service-token",
      // Empty rather than absent: dotenv loads the repo's .env and would otherwise hand the
      // test process real Stripe and Turnstile credentials, both of which make boot fatal
      // when only half the set is present. An empty value is "already set", so dotenv leaves
      // it alone and both features read as switched off.
      STRIPE_SECRET_KEY: "",
      STRIPE_WEBHOOK_SECRET: "",
      TURNSTILE_SECRET_KEY: "",
      TURNSTILE_SITE_KEY: "",
      TURNSTILE_HOSTNAMES: "",
      ...env,
    },
  });

  const output: string[] = [];
  const keep = (d: unknown) => {
    const text = String(d);
    output.push(text);
    // The server's own reasoning is the only window into why a socket lived or died, and a
    // failure here is otherwise just "it was still open".
    if (process.env.DEBUG_PROXY) process.stdout.write(`[server] ${text}`);
  };
  child.stdout?.on("data", keep);
  child.stderr?.on("data", keep);

  const log = () => output.join("");
  const waitFor = async (pattern: RegExp, timeoutMs = 5_000) => {
    const stop = Date.now() + timeoutMs;
    for (;;) {
      if (pattern.test(log())) return;
      if (Date.now() > stop) {
        throw new Error(`server never logged ${pattern}; it logged:\n${log()}`);
      }
      await new Promise((r) => setTimeout(r, 50));
    }
  };

  const deadline = Date.now() + 20_000;
  for (;;) {
    if (child.exitCode !== null) {
      throw new Error(`server exited early (${child.exitCode}):\n${log()}`);
    }
    const up = await new Promise<boolean>((done) => {
      const probe = connect(port, "127.0.0.1");
      probe.once("connect", () => { probe.destroy(); done(true); });
      probe.once("error", () => { probe.destroy(); done(false); });
    });
    if (up) return { child, log, waitFor };
    if (Date.now() > deadline) {
      throw new Error(`server did not listen on ${port}:\n${log()}`);
    }
    await new Promise((r) => setTimeout(r, 100));
  }
}

/**
 * How a socket ended, or `null` if it was still open after `ms`.
 *
 * "Still connected" is the assertion half of these tests make, and it can only be expressed
 * as the absence of an ending within some window.
 */
function settles<T>(done: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([done, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

/** A real-shaped, unsigned JWT carrying `hex_identity` — `identityFromUpgradeUrl` never
 *  checks the signature (see its own doc comment for why), so the third segment can be
 *  anything. Mirrors `socketIdentity.test.ts`'s `jwt` helper; kept local rather than
 *  imported so this file's only dependency stays on `server.ts` and raw sockets. */
function testToken(hexIdentity: string): string {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ typ: "JWT", alg: "ES256" })}.${b64({ hex_identity: hexIdentity, sub: "s", iss: "i" })}.sig`;
}

/** Open a proxied game socket and report how it ended. */
function openGameSocket(
  port: number,
  opts: {
    flood: boolean;
    // Sets X-Forwarded-For. Everything here dials 127.0.0.1, so without it the address and
    // its /24 are the same key and no test could tell a per-address rule from a per-subnet
    // one — which is the whole design decision behind the cooldown. `clientAddress` trusts
    // the right-most hop, so one value is enough.
    as?: string;
    // The identity this socket's upgrade claims, via `?token=` — see `testToken`. Omitted
    // is the case every test before the attestation-tier suite exercises: a token-less
    // connect, exactly like a brand-new browser's first-ever socket.
    identity?: string;
  },
): { socket: Socket; done: Promise<{ bytes: number; closed: boolean; head: string }> } {
  const socket = connect(port, "127.0.0.1");
  let bytes = 0;
  let head = "";

  const done = new Promise<{ bytes: number; closed: boolean; head: string }>((resolveDone) => {
    socket.on("data", (chunk) => {
      if (head.length < 200) head += chunk.subarray(0, 200).toString("latin1");
      bytes += chunk.length;
    });
    socket.on("close", () => resolveDone({ bytes, closed: true, head }));
    socket.on("error", () => resolveDone({ bytes, closed: true, head }));
  });

  socket.on("connect", () => {
    const path = opts.identity
      ? `/v1/database/test/subscribe?token=${testToken(opts.identity)}`
      : "/v1/database/test/subscribe";
    socket.write(
      `GET ${path} HTTP/1.1\r\n`
      + `Host: 127.0.0.1:${port}\r\n`
      + "Upgrade: websocket\r\nConnection: Upgrade\r\n"
      + "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\n"
      + (opts.flood ? "X-Egress-Test: flood\r\n" : "")
      + (opts.as ? `X-Forwarded-For: ${opts.as}\r\n` : "")
      + "\r\n",
    );
  });

  return { socket, done };
}

describe("egress enforcement at the proxy", () => {
  let upstream: { close: () => Promise<void> };
  let server: TestServer;
  let port: number;

  beforeAll(async () => {
    const upstreamPort = await freePort();
    upstream = startUpstream(upstreamPort, { attestations: [], links: [], sqlStatus: null });
    port = await freePort();
    server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
      EGRESS_BURST_MB: "1",
      EGRESS_RATE_KBPS: "1",
      EGRESS_SWEEP_MS: "100",
    });
  });

  afterAll(async () => {
    server?.child.kill("SIGKILL");
    await upstream?.close();
  });

  it("cuts off a socket that outspends its budget", async () => {
    // Distinct addresses across this describe: closing a socket for spending puts its address
    // in a cooldown, so sharing one would make the next test a cooldown test by accident.
    const { done } = openGameSocket(port, { flood: true, as: "203.0.113.40" });
    const result = await done;

    expect(result.head, "the upgrade was not proxied through").toContain("101");
    expect(result.closed).toBe(true);
    // Far above the 1 MiB burst would mean the sweep never fired; unbounded would mean it
    // fired and did nothing.
    expect(result.bytes).toBeGreaterThan(0);
    expect(result.bytes, "the flood was not actually cut off").toBeLessThan(64 * 1024 * 1024);
  });

  it("leaves a socket that stays inside its budget alone", async () => {
    // The false-positive guard. A quiet connection has to survive several sweeps, or the
    // enforcement is just an outage with extra steps.
    const { socket, done } = openGameSocket(port, { flood: false, as: "203.0.113.41" });
    let ended = false;
    void done.then(() => { ended = true; });

    await new Promise((r) => setTimeout(r, 1500));
    expect(ended, "a socket well under budget was disconnected").toBe(false);
    socket.destroy();
  });
});

describe("shedding when the service is over its ceiling", () => {
  let upstream: { close: () => Promise<void> };
  let server: TestServer;
  let port: number;

  beforeAll(async () => {
    const upstreamPort = await freePort();
    upstream = startUpstream(upstreamPort, { attestations: [], links: [], sqlStatus: null });
    port = await freePort();
    server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
      // The flood is cut off at its own burst, so the burst is what one socket contributes
      // to the hourly total. 4 MiB against a ~2.1 MB ceiling puts the service over it with
      // one socket, and leaves it there after that socket has gone — which is the state
      // this test is about.
      EGRESS_BURST_MB: "4",
      EGRESS_RATE_KBPS: "1",
      EGRESS_GLOBAL_GB_PER_HOUR: "0.002",
      EGRESS_SWEEP_MS: "100",
    });
  });

  afterAll(async () => {
    server?.child.kill("SIGKILL");
    await upstream?.close();
  });

  it("does not disconnect an idle player to pay for traffic that has already ended", async () => {
    // The regression this exists for: shedding picked the highest-ranked live socket, and
    // once departed sockets had blown the hourly total that was whoever happened to be
    // sitting there quietly — once per sweep, for the rest of the hour.
    const quiet = openGameSocket(port, { flood: false });
    let quietEnded = false;
    void quiet.done.then(() => { quietEnded = true; });
    await new Promise((r) => setTimeout(r, 300));
    expect(quietEnded, "the quiet socket never got connected").toBe(false);

    // Blow the ceiling, and let the flood's own socket budget kill it.
    const flood = openGameSocket(port, { flood: true });
    await flood.done;

    await new Promise((r) => setTimeout(r, 1000));
    expect(quietEnded, "an idle socket was shed for somebody else's traffic").toBe(false);
    quiet.socket.destroy();
  });
});

describe("blocked subnets", () => {
  let upstream: { close: () => Promise<void> };
  let server: TestServer;
  let port: number;

  beforeAll(async () => {
    const upstreamPort = await freePort();
    upstream = startUpstream(upstreamPort, { attestations: [], links: [], sqlStatus: null });
    port = await freePort();
    server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
      BLOCKED_SUBNETS: "127.0.0.0/24",
    });
  });

  afterAll(async () => {
    server?.child.kill("SIGKILL");
    await upstream?.close();
  });

  it("refuses an upgrade from a blocked range before it reaches the database", async () => {
    const { done } = openGameSocket(port, { flood: true });
    const result = await done;
    expect(result.head).toContain("403");
    expect(result.closed).toBe(true);
  });
});

describe("the hourly subnet ceiling", () => {
  let upstream: { close: () => Promise<void> };
  let server: TestServer;
  let port: number;

  beforeAll(async () => {
    const upstreamPort = await freePort();
    upstream = startUpstream(upstreamPort, { attestations: [], links: [], sqlStatus: null });
    port = await freePort();
    server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
      EGRESS_BURST_MB: "1",
      EGRESS_RATE_KBPS: "1",
      // ~2.1 MB an hour for a /24: one flood's burst is enough to spend it.
      EGRESS_SUBNET_GB_PER_HOUR: "0.002",
      // Deliberately long. Nothing here waits for a sweep, which is the point of the first
      // test: it is about what happens to a socket that never lives long enough to be swept.
      EGRESS_SWEEP_MS: "10000",
      EGRESS_COOLDOWN_SECONDS: "1",
    });
  });

  afterAll(async () => {
    server?.child.kill("SIGKILL");
    await upstream?.close();
  });

  it("counts a socket that came and went between two sweeps", async () => {
    // The defect this is written against. Only the sweep fed the hourly counters, so a
    // socket that opened and closed inside one sweep interval contributed nothing to them —
    // and a connect/snapshot/disconnect loop, which is what the abusing clients actually
    // ran, was therefore free no matter how much it sent.
    const flood = openGameSocket(port, { flood: true, as: "203.0.113.10" });
    await new Promise((r) => setTimeout(r, 400));
    flood.socket.destroy();
    await flood.done;
    // The server sees `close` on its own tick; the accounting happens there.
    await server.waitFor(/Egress: socket closed 203\.0\.113\.0\/24/);

    // Through `settles`, not a bare await: when this regresses the socket is ADMITTED and
    // stays open, so awaiting it would hang until the suite timeout instead of saying what
    // went wrong.
    const next = openGameSocket(port, { flood: false, as: "203.0.113.11" });
    const result = await settles(next.done, 2_000);
    next.socket.destroy();
    expect(result, "the second socket was admitted, so the ceiling never saw the first")
      .not.toBeNull();
    expect(result?.head).toContain("503");
  });

  it("does not charge one /24 for another's traffic", async () => {
    const other = openGameSocket(port, { flood: false, as: "198.51.100.7" });
    let ended = false;
    void other.done.then(() => { ended = true; });
    await new Promise((r) => setTimeout(r, 300));
    expect(ended, "an unrelated subnet was refused").toBe(false);
    other.socket.destroy();
  });
});

describe("the cooldown on an address we closed ourselves", () => {
  let upstream: { close: () => Promise<void> };
  let server: TestServer;
  let port: number;

  beforeAll(async () => {
    const upstreamPort = await freePort();
    upstream = startUpstream(upstreamPort, { attestations: [], links: [], sqlStatus: null });
    port = await freePort();
    server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
      EGRESS_BURST_MB: "1",
      EGRESS_RATE_KBPS: "1",
      EGRESS_SWEEP_MS: "100",
      EGRESS_COOLDOWN_SECONDS: "2",
    });
  });

  afterAll(async () => {
    server?.child.kill("SIGKILL");
    await upstream?.close();
  });

  it("refuses the reconnect that follows a socket we closed for spending", async () => {
    // Without this the client comes straight back, streams another world snapshot, is closed
    // again, and repeats — running its own /24 through the hourly ceiling in about a minute
    // and taking every other player behind that address down with it.
    const flood = openGameSocket(port, { flood: true, as: "203.0.113.20" });
    await flood.done;
    await server.waitFor(/Egress: closing 203\.0\.113\.20/);

    const again = openGameSocket(port, { flood: false, as: "203.0.113.20" });
    expect((await again.done).head).toContain("503");
  });

  it("cools down the one address, not its neighbours", async () => {
    // The trade this design makes. A subnet-wide cooldown would be the very lockout the
    // cooldown exists to prevent, so the key is the single address — which does mean an
    // address shared by a NAT is refused for its neighbours too, for as long as it lasts.
    const neighbour = openGameSocket(port, { flood: false, as: "203.0.113.21" });
    expect(await settles(neighbour.done, 500), "a neighbour was cooled down too").toBeNull();
    neighbour.socket.destroy();
  });

  it("lets the address back in once the cooldown expires", async () => {
    await new Promise((r) => setTimeout(r, 2_200));
    const back = openGameSocket(port, { flood: false, as: "203.0.113.20" });
    expect(await settles(back.done, 500), "the cooldown outlived its duration").toBeNull();
    back.socket.destroy();
  });
});

describe("dry run", () => {
  let upstream: { close: () => Promise<void> };
  let server: TestServer;
  let port: number;

  beforeAll(async () => {
    const upstreamPort = await freePort();
    upstream = startUpstream(upstreamPort, { attestations: [], links: [], sqlStatus: null });
    port = await freePort();
    server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
      EGRESS_BURST_MB: "1",
      EGRESS_RATE_KBPS: "1",
      EGRESS_SWEEP_MS: "100",
      EGRESS_ENFORCE: "0",
    });
  });

  afterAll(async () => {
    server?.child.kill("SIGKILL");
    await upstream?.close();
  });

  it("reports what it would have closed without closing it", async () => {
    // `EGRESS_ENFORCE=0` is the switch for defusing a threshold that turns out too tight, and
    // its whole value is the log it leaves behind: the decisions it did not act on are the
    // data the threshold gets retuned against.
    const flood = openGameSocket(port, { flood: true, as: "203.0.113.30" });
    let ended = false;
    void flood.done.then(() => { ended = true; });

    await server.waitFor(/Egress: would close 203\.0\.113\.30.*socket budget/);
    await new Promise((r) => setTimeout(r, 600));
    expect(ended, "a dry run disconnected a socket").toBe(false);

    // Nothing was closed, so the socket stays over budget and every later sweep would judge
    // it again. Six sweeps have passed by now; one line is the whole point.
    const lines = server.log().match(/would close 203\.0\.113\.30/g) ?? [];
    expect(lines.length, "dry run repeated itself every sweep").toBe(1);
    flood.socket.destroy();
  });
});

describe("startup validation", () => {
  it("refuses to boot on a limit that does not parse", async () => {
    // These are the knobs someone reaches for mid-incident. `Number(env) || default` read a
    // typo as "unset" and carried on with a LARGER ceiling than was asked for, silently.
    const port = await freePort();
    await expect(startServer(port, { EGRESS_SUBNET_GB_PER_HOUR: "lots" }))
      .rejects.toThrow(/EGRESS_SUBNET_GB_PER_HOUR/);
  });

  it("refuses to boot on an enforcement switch that does not parse", async () => {
    // `EGRESS_ENFORCE=false` used to read as TRUE, so the one control for defusing a
    // too-tight threshold mid-incident silently did the opposite of what was typed.
    const port = await freePort();
    await expect(startServer(port, { EGRESS_ENFORCE: "false-ish" }))
      .rejects.toThrow(/EGRESS_ENFORCE/);
  });

  it("accepts the usual spellings of off", async () => {
    const upstreamPort = await freePort();
    const upstream = startUpstream(upstreamPort, { attestations: [], links: [], sqlStatus: null });
    const port = await freePort();
    const server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
      EGRESS_ENFORCE: "false",
    });
    server.child.kill("SIGKILL");
    await upstream.close();
  });

  it("refuses a blocklist entry that would never match anything", async () => {
    // A bare address is not a subnet key, so it silently blocked nothing — on the control
    // someone reaches for while a range is actively costing money.
    const port = await freePort();
    await expect(startServer(port, { BLOCKED_SUBNETS: "79.127.178.81" }))
      .rejects.toThrow(/79\.127\.178\.0\/24/);
  });

  it("boots normally when a limit is simply unset", async () => {
    const upstreamPort = await freePort();
    const upstream = startUpstream(upstreamPort, { attestations: [], links: [], sqlStatus: null });
    const port = await freePort();
    const server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
    });
    server.child.kill("SIGKILL");
    await upstream.close();
  });
});

describe("attestation tiers", () => {
  let upstream: { close: () => Promise<void> };
  let server: TestServer;
  let port: number;
  let fixture: AttestFixture;

  const ATTESTED = "aabbccdd";
  const NOT_ATTESTED = "eeff0011";
  const DEVICE = "22334455";

  beforeAll(async () => {
    const upstreamPort = await freePort();
    fixture = {
      attestations: [{ identity: ATTESTED, expiresAtUs: (Date.now() + 3_600_000) * 1000 }],
      links: [{ identity: DEVICE, primaryIdentity: ATTESTED }],
      sqlStatus: null,
    };
    upstream = startUpstream(upstreamPort, fixture);
    port = await freePort();
    server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
      EGRESS_LOW_BURST_MB: "1",
      EGRESS_LOW_RATE_KBPS: "1",
      EGRESS_BURST_MB: "4",
      EGRESS_RATE_KBPS: "1",
      EGRESS_SWEEP_MS: "100",
      ATTEST_CACHE_REFRESH_MS: "60000",
      EGRESS_COOLDOWN_SECONDS: "1",
      // Non-empty, non-default: this is what makes TURNSTILE_ENABLED (and so tiering) true.
      // Every OTHER describe in this file leaves these empty precisely to switch tiering
      // off, which is why none of them needed a token to reach the full budget.
      TURNSTILE_SECRET_KEY: "test-secret",
      TURNSTILE_SITE_KEY: "test-site-key",
      TURNSTILE_HOSTNAMES: "example.com",
    });
    // The boot-time load races the server accepting connections; wait for the one-time log
    // line rather than a fixed delay, so this is exact instead of hopeful.
    await server.waitFor(/Attestation cache loaded/, 5_000);
  });

  afterAll(async () => {
    server?.child.kill("SIGKILL");
    await upstream?.close();
  });

  // Distinct addresses per test: a socket killed for spending its (tiny, deliberately tight)
  // budget cools its address down, and these tests would otherwise share 127.0.0.1 and
  // refuse one another at the upgrade handler before a single tier decision was made.
  //
  // The low-tier upper bound below is loose (8 MiB against a 1 MiB burst) for the same
  // reason the flood-cutoff test above allows up to 64 MiB: the flood writes a 256 KiB
  // chunk every 10 ms, faster than the 100 ms sweep checks it, so a socket can be well past
  // its burst before the sweep that kills it runs. What matters is that it lands nowhere
  // near where an unbounded or full-tier socket would.

  it("gives an attested identity the full tier", async () => {
    const flood = openGameSocket(port, { flood: true, identity: ATTESTED, as: "203.0.114.1" });
    const result = await flood.done;
    expect(result.bytes, "an attested socket was cut at the low tier").toBeGreaterThan(1024 * 1024);
    expect(result.bytes, "the flood was not actually cut off").toBeLessThan(64 * 1024 * 1024);
  });

  it("gives an identity the cache has no attestation for the low tier", async () => {
    const flood = openGameSocket(port, { flood: true, identity: NOT_ATTESTED, as: "203.0.114.2" });
    const result = await flood.done;
    expect(result.bytes, "an unattested socket reached the full tier").toBeLessThan(8 * 1024 * 1024);
  });

  it("gives a token-less connect the low tier", async () => {
    // The case a brand-new browser's first-ever socket always is.
    const flood = openGameSocket(port, { flood: true, as: "203.0.114.3" });
    const result = await flood.done;
    expect(result.bytes, "a token-less socket reached the full tier").toBeLessThan(8 * 1024 * 1024);
  });

  it("gives a linked device the full tier through its primary's attestation", async () => {
    // The first test above cut ATTESTED for spending, and an attested account's cooldown is
    // keyed on the account (`admissionKey`), which DEVICE resolves to. Let it lapse.
    await new Promise((r) => setTimeout(r, 1_200));
    const flood = openGameSocket(port, { flood: true, identity: DEVICE, as: "203.0.114.4" });
    const result = await flood.done;
    expect(result.bytes, "a linked device did not inherit its primary's tier")
      .toBeGreaterThan(1024 * 1024);
  });

  it("cools down the account that overspent, not every player behind its address", async () => {
    // Behind Railway's edge many players share one address. The cut account is refused for
    // the cooldown; a different account arriving from the very same address is not.
    await new Promise((r) => setTimeout(r, 1_200));
    const shared = "203.0.114.9";
    const first = await openGameSocket(port, { flood: true, identity: ATTESTED, as: shared }).done;
    expect(first.bytes, "the first flood never reached the full tier").toBeGreaterThan(1024 * 1024);

    const other = await openGameSocket(port, { flood: true, identity: NOT_ATTESTED, as: shared }).done;
    expect(other.head, "a different account was refused by another's cooldown").not.toContain("503");

    const again = await openGameSocket(port, { flood: true, identity: DEVICE, as: "203.0.114.11" }).done;
    expect(again.head, "the cut account got straight back in from a new address").toContain("503");
  });
});

describe("attestation cache never loads", () => {
  let upstream: { close: () => Promise<void> };
  let server: TestServer;
  let port: number;

  beforeAll(async () => {
    const upstreamPort = await freePort();
    // Every /sql call fails, so attestCacheLoaded never becomes true — the boot-time
    // degradation `attestCacheLoaded`'s own doc comment describes.
    upstream = startUpstream(upstreamPort, { attestations: [], links: [], sqlStatus: 500 });
    port = await freePort();
    server = await startServer(port, {
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${upstreamPort}`,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${upstreamPort}`,
      EGRESS_LOW_BURST_MB: "1",
      EGRESS_LOW_RATE_KBPS: "1",
      EGRESS_BURST_MB: "4",
      EGRESS_RATE_KBPS: "1",
      EGRESS_SWEEP_MS: "100",
      ATTEST_CACHE_REFRESH_MS: "1000",
      TURNSTILE_SECRET_KEY: "test-secret",
      TURNSTILE_SITE_KEY: "test-site-key",
      TURNSTILE_HOSTNAMES: "example.com",
    });
    // Give the failing boot-time load a moment to actually fail, rather than racing it.
    await server.waitFor(/Attestation cache refresh failed/, 5_000);
  });

  afterAll(async () => {
    server?.child.kill("SIGKILL");
    await upstream?.close();
  });

  it("admits every socket at the full tier rather than guessing nobody is attested", async () => {
    // The failure mode this whole flag exists to prevent: an unloaded cache read as "empty"
    // would tier every reconnecting real player onto the low budget on a bad SpacetimeDB
    // restart, which is precisely the moment every player is reconnecting at once.
    const flood = openGameSocket(port, { flood: true, identity: "ffffffff" });
    const result = await flood.done;
    expect(result.bytes, "an unloaded cache tiered a socket down").toBeGreaterThan(1024 * 1024);
  });
});
