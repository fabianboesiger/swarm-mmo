import { execSync, spawn, type ChildProcess } from "child_process";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import net from "net";
import os from "os";
import fs from "fs";
import { config } from "dotenv";
import {
  waitForSpawnableWorld,
  publishDeleteData,
  loginToTestInstance,
  captureOwnerToken,
  E2E_STRIPE_SECRET_KEY,
  E2E_STRIPE_WEBHOOK_SECRET,
  E2E_VAPID_PUBLIC_KEY,
  E2E_VAPID_PRIVATE_KEY,
} from "./helpers/test-utils";
import { OWN_CHECKOUT, OWN_PROCESS, checkPortHolders, reclaimPort, commandOf } from "./helpers/port-owner";
import { acquireRunLock, releaseRunLock } from "./helpers/run-lock";
import { E2E_RESEND_API_KEY, E2E_RESEND_FROM, MAIL_CATCHER_URL, TEST_MAIL_PORT } from "./helpers/mail";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env from project root for RESEND_API_KEY etc.
config({ path: resolve(__dirname, "../../.env") });

const TEST_SPACETIMEDB_PORT = 3001;
const TEST_EXPRESS_PORT = 8081;
const TEST_VITE_PORT = 5174;
const TEST_DB_NAME = "swarm-mmo-test";
const ROOT = resolve(__dirname, "../..");
const SERVER_DIR = resolve(ROOT, "server/spacetimedb");
const SPACETIME_BIN = resolve(os.homedir(), ".local/bin/spacetime");
const TEST_DATA_DIR = resolve(os.tmpdir(), "spacetimedb-e2e-test");
const SPACETIMEDB_LOG = resolve(__dirname, ".e2e-spacetimedb.log");

let spacetimeProcess: ChildProcess | null = null;
let viteProcess: ChildProcess | null = null;
let expressProcess: ChildProcess | null = null;

/**
 * Send a piped child's output to a log file.
 *
 * A pipe nobody reads is not a pipe to nowhere: it holds 64KB, and the next
 * write after that blocks. SpacetimeDB logs steadily, so leaving its stdio
 * undrained wedges the server partway through a run — it stops answering, and
 * every test from that point on fails on connection timeouts. Express and Vite
 * are drained by the console forwarders further down; SpacetimeDB is too chatty
 * to mix into the test output, so it gets a file.
 */
function drainToLog(child: ChildProcess) {
  const log = fs.createWriteStream(SPACETIMEDB_LOG, { flags: "a" });
  child.stdout?.pipe(log);
  child.stderr?.pipe(log);
}

function waitForPort(port: number, timeout = 30000): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tryConnect = () => {
      if (Date.now() - start > timeout) {
        reject(new Error(`Timeout waiting for port ${port}`));
        return;
      }
      const socket = net.createConnection({ port, host: "localhost" });
      socket.on("connect", () => {
        socket.destroy();
        resolve();
      });
      socket.on("error", () => {
        socket.destroy();
        setTimeout(tryConnect, 200);
      });
    };
    tryConnect();
  });
}

/** Resolves once nothing is listening on `port`. Mirrors the one in test-utils. */
function waitForPortFree(port: number, timeout = 15000): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const probe = () => {
      const socket = net.createConnection({ port, host: "127.0.0.1" });
      socket.on("connect", () => {
        socket.destroy();
        if (Date.now() - start > timeout) {
          reject(new Error(`Timeout waiting for port ${port} to free up`));
          return;
        }
        setTimeout(probe, 200);
      });
      socket.on("error", () => {
        socket.destroy();
        resolve();
      });
    };
    probe();
  });
}

/** Wipe `TEST_DATA_DIR` and spawn a brand new SpacetimeDB instance owned by this run. */
async function spawnFreshSpacetimeDb(): Promise<void> {
  if (fs.existsSync(TEST_DATA_DIR)) {
    fs.rmSync(TEST_DATA_DIR, { recursive: true });
  }
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });

  console.log("[e2e] Starting SpacetimeDB standalone on port", TEST_SPACETIMEDB_PORT);
  spacetimeProcess = spawn(
    SPACETIME_BIN,
    ["start", "--listen-addr", `127.0.0.1:${TEST_SPACETIMEDB_PORT}`, "--in-memory", "--data-dir", TEST_DATA_DIR],
    { stdio: "pipe", detached: false }
  );
  drainToLog(spacetimeProcess);
  process.env.TEST_SPACETIMEDB_PID = String(spacetimeProcess.pid);

  await waitForPort(TEST_SPACETIMEDB_PORT);
  console.log("[e2e] SpacetimeDB is up");

  console.log("[e2e] Generating identity for test server...");
  loginToTestInstance();

  console.log("[e2e] Publishing module...");
  execSync(
    `${SPACETIME_BIN} publish ${TEST_DB_NAME} --server http://127.0.0.1:${TEST_SPACETIMEDB_PORT} --module-path "${SERVER_DIR}"`,
    { stdio: "pipe" }
  );
  console.log("[e2e] Module published");
}

/**
 * Publish onto a SpacetimeDB instance this run did not start, and decide whether it is
 * reusable at all.
 *
 * Returns `"reused"` once the publish succeeds under some identity — the instance is now
 * running our (empty) module and is safe to treat exactly like one we spawned ourselves,
 * minus owning its lifecycle. Returns `"stale"` when the instance cannot be published to
 * under any identity but its command line shows it is our own leftover from an earlier,
 * improperly torn-down run (started with `--data-dir TEST_DATA_DIR`): the caller kills it and
 * falls back to `spawnFreshSpacetimeDb`. Throws for anything else — an instance neither
 * publishable nor recognizably ours must not be touched; see `port-owner.ts` for why.
 */
async function reuseSpacetimeDb(existingPid: number): Promise<"reused" | "stale"> {
  console.log("[e2e] Reusing SpacetimeDB already listening on port", TEST_SPACETIMEDB_PORT);
  try {
    publishDeleteData();
    return "reused";
  } catch {
    // The cached CLI identity may not own this instance's database (a fresh instance mints a
    // new signing key, and a reused one may have been started by a different login
    // altogether). Mint an identity against this instance and retry once before giving up.
    try {
      loginToTestInstance();
      publishDeleteData();
      return "reused";
    } catch (err) {
      const command = commandOf(existingPid);
      if (command && command.includes(TEST_DATA_DIR)) {
        console.warn(
          `[e2e] Could not publish to the SpacetimeDB instance already on port ${TEST_SPACETIMEDB_PORT}; ` +
          "it looks like a leftover from a previous run (same data dir). Replacing it."
        );
        return "stale";
      }
      throw new Error(
        `A SpacetimeDB instance is already listening on ${TEST_SPACETIMEDB_PORT} (pid ${existingPid}) ` +
        "and this suite could not publish to it:\n" +
        `  ${command ?? "(process no longer exists)"}\n` +
        `  ${err instanceof Error ? err.message : err}\n` +
        "It was not started by this suite, so it will not be replaced automatically. " +
        "Stop it, or free the port, and run again.",
        { cause: err }
      );
    }
  }
}

async function globalSetup() {
  // Before anything touches a port or the shared data dir: another checkout's run may be
  // using them right now. See `run-lock.ts`. Released by globalTeardown, or below if setup
  // itself fails, so a broken setup does not leave the lock to the stale-pid takeover.
  acquireRunLock(OWN_CHECKOUT);
  try {
    await startServers();
  } catch (err) {
    releaseRunLock();
    throw err;
  }
}

async function startServers() {
  fs.writeFileSync(SPACETIMEDB_LOG, "");

  console.log("[e2e] Building SpacetimeDB module...");
  execSync(`${SPACETIME_BIN} build`, { cwd: SERVER_DIR, stdio: "pipe" });

  // Clear leftover Vite/Express processes from a previous, improperly torn-down run. Guarded:
  // a port held by something this suite did not start — Docker Desktop's backend has been
  // seen squatting on these same ports — is never killed, only reported. See `port-owner.ts`.
  reclaimPort(TEST_VITE_PORT, OWN_PROCESS.vite, "vite");
  reclaimPort(TEST_EXPRESS_PORT, OWN_PROCESS.express, "express");

  // SpacetimeDB gets different treatment: a leftover instance of ours is reused in place
  // rather than killed and respawned, since none of the specs care about the server
  // *process*, only about empty tables (see `resetModuleState` in test-utils.ts for the same
  // reasoning applied mid-run). A foreign holder is still refused, never killed.
  const spacetimeVerdict = checkPortHolders(TEST_SPACETIMEDB_PORT, OWN_PROCESS.spacetimedb, "spacetimedb");
  let spacetimedbOwned: boolean;
  let spacetimedbPid: number;

  if (spacetimeVerdict.kill.length === 0) {
    await spawnFreshSpacetimeDb();
    spacetimedbOwned = true;
    spacetimedbPid = spacetimeProcess!.pid!;
  } else if (spacetimeVerdict.kill.length === 1) {
    const existingPid = spacetimeVerdict.kill[0];
    const outcome = await reuseSpacetimeDb(existingPid);
    if (outcome === "reused") {
      spacetimedbOwned = false;
      spacetimedbPid = existingPid;
    } else {
      try { process.kill(existingPid, "SIGKILL"); } catch { /* raced with its own exit */ }
      await waitForPortFree(TEST_SPACETIMEDB_PORT);
      await spawnFreshSpacetimeDb();
      spacetimedbOwned = true;
      spacetimedbPid = spacetimeProcess!.pid!;
    }
  } else {
    throw new Error(
      `Port ${TEST_SPACETIMEDB_PORT} (spacetimedb) has more than one matching listener; ` +
      "cannot decide which to reuse. Free the port manually and run again."
    );
  }

  // Capture the CLI owner token. The publisher identity owns the database and
  // is the only identity that can read PRIVATE tables (e.g. pending_verification)
  // via the SQL endpoint. Express and the tests must use this same token so the
  // service identity == owner, mirroring production where the service token
  // publishes the module. Works the same whether the identity above was just minted
  // (fresh instance) or reused from the CLI's existing login (reused instance).
  const ownerToken = captureOwnerToken();
  console.log("[e2e] Captured owner token for service operations");

  // Build and run the same bundle the runtime image runs, rather than server.ts through
  // tsx. Production ships one bundled file (client/vite.config.server.ts) and nothing else
  // would exercise it: a bundling problem — an import a bundler resolves differently, or a
  // dependency that does not survive externalization — would pass every test here and fail
  // at boot in the container. The build is a couple of hundred milliseconds.
  // Every mail the server sends goes here instead of to Resend. Started before Express so the
  // first mail of the run (a new galaxy, a verification code) already has somewhere to land.
  console.log("[e2e] Starting the mail catcher on port", TEST_MAIL_PORT);
  reclaimPort(TEST_MAIL_PORT, OWN_PROCESS.mailCatcher, "mail catcher");
  await waitForPortFree(TEST_MAIL_PORT);
  const mailCatcherProcess = spawn("node", ["tests/helpers/mail-catcher.mjs", String(TEST_MAIL_PORT)], {
    cwd: resolve(ROOT, "client"),
    stdio: ["ignore", "inherit", "inherit"],
    detached: true,
  });
  mailCatcherProcess.unref();
  await waitForPort(TEST_MAIL_PORT);

  console.log("[e2e] Bundling the server");
  execSync("npm run build:server", { cwd: resolve(ROOT, "client"), stdio: "inherit" });
  // And the client bundle beside it, where the image puts it (`dist/` next to server.js):
  // without it Express answered /play with a 404 here, so nothing ever checked the shell
  // as production serves it, CSP nonce included.
  console.log("[e2e] Building the client shell");
  execSync("npx vite build", { cwd: resolve(ROOT, "client"), stdio: "pipe" });
  const servedDist = resolve(ROOT, "client", "dist-server", "dist");
  fs.rmSync(servedDist, { recursive: true, force: true });
  fs.symlinkSync(resolve(ROOT, "client", "dist"), servedDist, "junction");

  console.log("[e2e] Starting Express API server on port", TEST_EXPRESS_PORT);
  expressProcess = spawn("node", ["dist-server/server.js"], {
    cwd: resolve(ROOT, "client"),
    stdio: ["pipe", "pipe", "pipe"],
    env: {
      ...process.env,
      PORT: String(TEST_EXPRESS_PORT),
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${TEST_SPACETIMEDB_PORT}`,
      VITE_MODULE_NAME: TEST_DB_NAME,
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}`,
      // Use the owner token so the service connection can read private tables.
      SPACETIMEDB_TOKEN: ownerToken,
      UNSUBSCRIBE_SECRET: process.env.UNSUBSCRIBE_SECRET || "test-unsubscribe-secret",
      // Fixed, never from the environment: the repo's .env holds a live Resend key, and the
      // catcher is where every mail of the run is read back from. See helpers/mail.ts.
      RESEND_API_KEY: E2E_RESEND_API_KEY,
      RESEND_FROM_EMAIL: E2E_RESEND_FROM,
      RESEND_BASE_URL: MAIL_CATCHER_URL,
      // 127.0.0.1 only, so no other local server can take the tests' traffic mid-run by
      // binding that address on the same port. See LISTEN_HOST in server.ts.
      LISTEN_HOST: "127.0.0.1",
      MAIL_ENVIRONMENT_LABEL: "",
      // Express refuses to boot without a price id for every credit pack. No test drives a
      // real checkout, so placeholders are enough to get the server up — and they keep the
      // suite runnable on a machine that has no Stripe credentials.
      STRIPE_PRICE_ID_100: process.env.STRIPE_PRICE_ID_100 || "price_test_100",
      STRIPE_PRICE_ID_200: process.env.STRIPE_PRICE_ID_200 || "price_test_200",
      STRIPE_PRICE_ID_500: process.env.STRIPE_PRICE_ID_500 || "price_test_500",
      // Placeholders, but load-bearing ones: both endpoints bail out with "Stripe not
      // configured" before any of their own logic when these are unset, so without them the
      // purchase path — the one that mints premium currency — has no reachable code at all.
      //
      // Neither value reaches Stripe. The SDK constructor does not validate the key, and
      // `constructEvent` is local HMAC verification, so stripe-purchase.spec.ts signs its own
      // payloads with the webhook secret below and drives the grant end to end offline. A
      // real checkout still cannot be tested here, because creating a session is a network
      // call; the tests cover validation, signature handling and the grant.
      //
      // These deliberately do NOT fall back to `process.env`, unlike every other entry here.
      // The repo's .env holds live Stripe credentials and dotenv has already loaded it by
      // this point, so deferring to it would (a) hand the test server a real secret key and
      // (b) leave the webhook verifying against a secret the tests cannot know, which is
      // exactly how the signature tests failed when this was first written. See the matching
      // block in helpers/test-utils.ts `restartExpress`; the two must agree.
      STRIPE_SECRET_KEY: E2E_STRIPE_SECRET_KEY,
      STRIPE_WEBHOOK_SECRET: E2E_STRIPE_WEBHOOK_SECRET,
      // Fixed like the Stripe values above, and for the same two reasons: every push endpoint
      // is a 503 without a public key, and the repo's .env holds live ones.
      VAPID_PUBLIC_KEY: E2E_VAPID_PUBLIC_KEY,
      VAPID_PRIVATE_KEY: E2E_VAPID_PRIVATE_KEY,
      VAPID_SUBJECT: "mailto:e2e@test.swarm.game",
      // Every spec in the suite calls /api from 127.0.0.1, so they all share one bucket
      // that no real player shares. At the production 30/min the specs starve each other
      // and fail as 429s that look like logic bugs. Raised only here; production is
      // unchanged, and the limiter is still in the path so a route cannot lose it.
      API_RATE_LIMIT_PER_MIN: "1000",
    },
  });
  expressProcess.stdout?.on("data", (d) => process.stdout.write(`[express] ${d}`));
  expressProcess.stderr?.on("data", (d) => process.stderr.write(`[express:err] ${d}`));
  // A silent Express death shows up much later as ECONNREFUSED on every proxied /api call,
  // with nothing to say whether it crashed (exit code) or was killed (signal). Say so here.
  // (This process spawns from the main Playwright process, which outlives every worker, so
  // its pipes are safe — see `logFileStdio` in test-utils for the ones that were not.)
  expressProcess.on("exit", (code, signal) =>
    process.stderr.write(`[express:exit] code=${code} signal=${signal}\n`));

  await waitForPort(TEST_EXPRESS_PORT);
  console.log("[e2e] Express API server is up");

  // The first galaxy generates in bands after publish, so the world is not joinable for the
  // first ~1.7s. Wait it out here as well as in `resetModuleState`, or the very first spec of
  // a run races it. See `waitForSpawnableWorld`.
  await waitForSpawnableWorld();
  console.log("[e2e] World is spawnable");

  console.log("[e2e] Starting Vite dev server on port", TEST_VITE_PORT);
  // Windows has no runnable `.bin/vite` (only a `.cmd` shim), so it runs Vite's entry
  // script through node instead.
  const viteArgs = ["--port", String(TEST_VITE_PORT), "--strictPort"];
  const [viteCmd, viteCmdArgs] = process.platform === "win32"
    ? [process.execPath, [resolve(ROOT, "client/node_modules/vite/bin/vite.js"), ...viteArgs]]
    : [resolve(ROOT, "client/node_modules/.bin/vite"), viteArgs];
  viteProcess = spawn(viteCmd, viteCmdArgs, {
    cwd: resolve(ROOT, "client"),
    stdio: ["pipe", "pipe", "pipe"],
    env: {
      ...process.env,
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${TEST_SPACETIMEDB_PORT}`,
      VITE_MODULE_NAME: TEST_DB_NAME,
      VITE_TEST_EXPRESS_PORT: String(TEST_EXPRESS_PORT),
    },
  });

  // Log vite output for debugging
  viteProcess.stdout?.on("data", (d) => process.stdout.write(`[vite] ${d}`));
  viteProcess.stderr?.on("data", (d) => process.stderr.write(`[vite:err] ${d}`));

  process.env.TEST_VITE_PID = String(viteProcess.pid);

  await waitForPort(TEST_VITE_PORT);
  console.log("[e2e] Vite dev server is up");

  // Write PIDs to a temp file for teardown (globalTeardown runs in a separate process).
  // `spacetimedbOwned: false` tells globalTeardown (and a later resetModuleStateFullRestart)
  // that the SpacetimeDB instance belongs to whoever started it before this run, and must be
  // left running exactly like any other process this suite did not start.
  fs.writeFileSync(
    resolve(__dirname, ".e2e-pids.json"),
    JSON.stringify({
      spacetimedb: spacetimedbPid,
      spacetimedbOwned,
      vite: viteProcess.pid,
      express: expressProcess.pid,
      mailCatcher: mailCatcherProcess.pid,
    })
  );
}

export default globalSetup;
