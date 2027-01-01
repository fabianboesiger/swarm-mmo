import { spawn, type ChildProcess } from "child_process";
import { createServer, connect } from "net";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";

/** Shared by the tests in this directory: they all drive a real `server.ts` process. */

const CLIENT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const TSX = resolve(CLIENT_DIR, "node_modules/tsx/dist/cli.mjs");

/** A port nothing is listening on, by binding zero and letting go. */
export async function freePort(): Promise<number> {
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

/**
 * A spawned server, plus its captured output.
 *
 * The log is part of the interface because some of what these tests have to assert is only
 * visible there: `EGRESS_ENFORCE=0` deliberately changes nothing about the socket, so the
 * only evidence the decision was made at all is the line it prints.
 */
export interface TestServer {
  child: ChildProcess;
  /** Everything the server has written so far. Chunks are not line-aligned, so this is
   *  always the joined string rather than a per-line array. */
  log(): string;
  /** Resolve once `pattern` appears, or reject at the deadline with what was there instead. */
  waitFor(pattern: RegExp, timeoutMs?: number): Promise<void>;
}

/** Start the Express server and wait until it accepts connections. */
export async function startServer(port: number, env: Record<string, string>): Promise<TestServer> {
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
