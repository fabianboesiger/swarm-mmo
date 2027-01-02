import { expect, type Page } from "@playwright/test";
import { execSync, spawn } from "child_process";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import net from "net";
import os from "os";
import fs from "fs";
import { commandOf, OWN_PROCESS, reclaimPort } from "./port-owner";
import { E2E_RESEND_API_KEY, E2E_RESEND_FROM, MAIL_CATCHER_URL } from "./mail";
import {
  CREDIT_PACK_CREDITS,
  QUEST_CONQUER_PLANET,
  QUEST_CONQUER_SUN,
  QUEST_EXPAND,
  QUEST_GATHER,
  QUEST_UPGRADE_PLANET,
} from "../../src/balance.generated";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Exported so a spec that needs to talk to the test SpacetimeDB instance directly (e.g. the
// `/v1/identity/websocket-token` exchange) does not have to redeclare this port itself.
export const TEST_SPACETIMEDB_PORT = 3001;
const TEST_EXPRESS_PORT = 8081;
const TEST_DB_NAME = "swarm-mmo-test";

const SPACETIME_BIN = resolve(os.homedir(), ".local/bin/spacetime");
const WASM_PATH = resolve(__dirname, "../../../server/spacetimedb/target/wasm32-unknown-unknown/release/server.wasm");
const PID_FILE = resolve(__dirname, "../.e2e-pids.json");
const SERVICE_TOKEN_FILE = resolve(__dirname, "../.e2e-service-token");
const TEST_DATA_DIR = resolve(os.tmpdir(), "spacetimedb-e2e-test");
const SPACETIMEDB_LOG = resolve(__dirname, "../.e2e-spacetimedb.log");

/**
 * Stripe credentials for the test server, fixed rather than read from the environment.
 *
 * Both endpoints refuse everything with "Stripe not configured" when these are unset, so the
 * purchase path needs *some* value to be reachable at all. They must not come from
 * `process.env`: the repo's .env holds live credentials, dotenv loads it before the test
 * server is spawned, and inheriting from it would point the suite at a real Stripe account
 * and leave the webhook verifying against a secret the tests cannot sign with.
 *
 * Neither value ever reaches Stripe. The SDK constructor does not validate a key, and
 * webhook verification is local HMAC, which is what lets stripe-purchase.spec.ts sign its own
 * deliveries with `E2E_STRIPE_WEBHOOK_SECRET` and drive the grant offline.
 */
export const E2E_STRIPE_SECRET_KEY = "sk_test_e2e_placeholder";
export const E2E_STRIPE_WEBHOOK_SECRET = "whsec_e2e_placeholder";

/**
 * VAPID keypair for the test server, fixed for the same reasons as the Stripe values above:
 * every push endpoint answers 503 while `VAPID_PUBLIC_KEY` is unset, so the whole push path
 * is unreachable without one, and inheriting the repo's .env would both point the suite at
 * live credentials and make coverage depend on whether the machine happens to have them.
 *
 * A real pair, generated once with `webpush.generateVAPIDKeys()`, because
 * `webpush.setVapidDetails` validates the encoding at boot and Express exits if it fails.
 * Nothing is ever sent: the tests register and unregister subscriptions and assert the rows,
 * they never ask the server to deliver a notification.
 */
export const E2E_VAPID_PUBLIC_KEY =
  "BLFDAG5FGNwYIQtPq5MYsLnMT0Dg4lP3t6K59-1BBL_wpWgFLriOifv4gBv9gLtqOEZVEYuncUv6J1hMc5QrsLk";
export const E2E_VAPID_PRIVATE_KEY = "bdHJB5oohIGsTuOGBZT8zcPnYMR1KFTDXeMkwGmOwqk";

/**
 * stdio for a long-lived process spawned from inside a Playwright worker: the log file
 * itself, by file descriptor, never a pipe.
 *
 * A pipe here is a lifetime trap. `resetModuleState` runs in a worker, and Playwright
 * recycles workers between spec files. Piping means the read end lives in the worker, so
 * when that worker exits the pipe breaks, and the next line the (detached, still-running)
 * child logs kills it with EPIPE — silently, because the thing that broke IS its output
 * channel. For Express that death is invisible twice over: `tsx` is a wrapper whose child
 * binds the port and inherits the same pipes, so the wrapper survives, no 'exit' event
 * fires, and nothing is written anywhere. It surfaces minutes later as ECONNREFUSED on
 * every proxied /api call, and only in longer runs — whether it happens at all depends on
 * whether the child happens to log again after its spawning worker is gone.
 *
 * Writing to a file descriptor removes the worker from the path entirely.
 */
function logFileStdio(): ["ignore", number, number] {
  const fd = fs.openSync(SPACETIMEDB_LOG, "a");
  return ["ignore", fd, fd];
}

function waitForPort(port: number, timeout = 30000): Promise<void> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tryConnect = () => {
      if (Date.now() - start > timeout) {
        reject(new Error(`Timeout waiting for port ${port}`));
        return;
      }
      const socket = net.createConnection({ port, host: "127.0.0.1" });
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

/**
 * Resets the test database to a fresh, empty state.
 *
 * The fast path republishes onto the SAME running SpacetimeDB process
 * (`resetInPlace` below), which is all any spec actually needs: none of them assert
 * anything about the server *process*, only about empty tables. Keeping the process alive
 * keeps its signing key, so the CLI login, the owner token in `.e2e-service-token`, and
 * Express's `SPACETIMEDB_TOKEN` all stay valid — no re-login, no token recapture, no Express
 * restart. Express's own service connection (`connectServiceAccount` in `server.ts`)
 * reconnects and re-registers on its own once the republish drops its socket.
 *
 * Falls back to `resetModuleStateFullRestart` (kill the process, wipe the data dir, start a
 * new instance, restart Express) if the in-place path fails or times out, so a CLI hiccup
 * costs one slow reset instead of a failed spec.
 */
export async function resetModuleState() {
  try {
    await resetInPlace();
  } catch (err) {
    console.warn(
      `[resetModuleState] in-place reset failed (${err instanceof Error ? err.message : err}), ` +
      "falling back to a full SpacetimeDB restart",
    );
    await resetModuleStateFullRestart();
  }
}

/**
 * Publish an empty module onto the SpacetimeDB process already listening on
 * `TEST_SPACETIMEDB_PORT`, destroying and recreating the database under its current signing
 * key.
 *
 * `--delete-data=always` is what makes this in-place: nothing downstream of the signing key
 * needs redoing. Measured reliably fast (under a second, with or without concurrent SQL
 * traffic) against the 2.8.3 CLI.
 *
 * Shared by two callers that both need exactly this and nothing more: `resetInPlace` below
 * (mid-run resets, where the caller also waits for Express to reconnect), and `globalSetup`'s
 * startup reuse path (where there is no Express yet to reconnect).
 */
export function publishDeleteData(): void {
  execSync(
    `${SPACETIME_BIN} publish ${TEST_DB_NAME} --server http://127.0.0.1:${TEST_SPACETIMEDB_PORT} ` +
    `--bin-path "${WASM_PATH}" --delete-data=always -y`,
    { stdio: "pipe", timeout: 15000 }
  );
}

/**
 * Mint a fresh server-issued identity against the SpacetimeDB instance already listening on
 * `TEST_SPACETIMEDB_PORT`.
 *
 * Needed whenever the CLI's cached login token does not verify against that instance: a
 * freshly spawned instance mints a new signing key (see `resetModuleStateFullRestart`), and a
 * reused instance from outside this run may be signed by an identity the CLI never logged
 * into at all (see `globalSetup`'s reuse path).
 */
export function loginToTestInstance(): void {
  execSync(
    `${SPACETIME_BIN} login --server-issued-login http://127.0.0.1:${TEST_SPACETIMEDB_PORT}`,
    { stdio: "pipe", timeout: 30000 }
  );
}

/**
 * Republish an empty module onto the SpacetimeDB process that is already running, and wait
 * for Express to reconnect and for the galaxy to regenerate.
 */
async function resetInPlace(): Promise<void> {
  publishDeleteData();

  // Independent conditions racing the same clock: the galaxy starts generating in bands the
  // moment the publish above creates it, at the same time Express's socket is dropping and
  // reconnecting. Waiting for them one after the other would add their times; waiting for
  // both at once costs only the slower of the two (in practice `waitForSpawnableWorld`, at
  // ~1.7s versus a few hundred ms for the reconnect).
  await Promise.all([waitForServiceReconnect(), waitForSpawnableWorld()]);
}

/**
 * Block until Express's service connection has reconnected to the freshly republished
 * database and re-run `registerService`.
 *
 * Replaces the old reset's fixed `setTimeout(2000)` (see `restartExpress`, which still
 * needs one because it waits on a brand-new process) with a poll against the actual
 * condition: a `service_config` row exists. `service_config` is PRIVATE, so this reads it
 * with the owner token via a local fetch rather than importing `querySqlAsOwner` from
 * `./db` — `db.ts` imports `getServiceToken` from this file, and importing back would be a
 * cycle for no reason, since the query itself is one line.
 */
async function waitForServiceReconnect(timeout = 10000): Promise<void> {
  const url = `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/sql`;
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain", Authorization: `Bearer ${getServiceToken()}` },
      body: "SELECT key FROM service_config WHERE key = 'service'",
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0 && Array.isArray(data[0].rows) && data[0].rows.length > 0) {
        return;
      }
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Timeout waiting for Express to reconnect and register the service identity");
}

/**
 * Kills the SpacetimeDB process and starts a fresh one, then restarts Express with a
 * newly-minted owner token.
 *
 * The fallback path for `resetModuleState` above. Slower and with more moving parts than
 * the in-place reset, because a new process mints a new signing key, invalidating every
 * cached token — but that also makes it the more defensive option when something about the
 * in-place path is misbehaving.
 *
 * Refuses outright if `globalSetup` reused an instance it did not start
 * (`spacetimedbOwned: false`, see its reuse path): killing and wiping the data dir of a
 * SpacetimeDB nobody here started is exactly the hazard this whole module exists to avoid,
 * same as never SIGKILLing a foreign process holding a test port.
 */
export async function resetModuleStateFullRestart() {
  // Read current PIDs
  const pids = JSON.parse(fs.readFileSync(PID_FILE, "utf-8"));

  if (pids.spacetimedbOwned === false) {
    throw new Error(
      "resetModuleState's in-place reset failed, and the SpacetimeDB instance on " +
      `${TEST_SPACETIMEDB_PORT} was reused from outside this run rather than started by it ` +
      "(see globalSetup's reuse path). The full-restart fallback only knows how to replace " +
      "an instance it started itself, so it refuses rather than kill or wipe someone else's " +
      "server. Restart the suite; if this keeps happening, stop the external instance first."
    );
  }

  // Kill SpacetimeDB process
  killIfStillOurs(pids.spacetimedb, OWN_PROCESS.spacetimedb);

  // Wait for port to be free
  await new Promise((r) => setTimeout(r, 500));

  // Clean data dir
  if (fs.existsSync(TEST_DATA_DIR)) {
    fs.rmSync(TEST_DATA_DIR, { recursive: true });
  }
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });

  // Start fresh SpacetimeDB
  const spacetimeProcess = spawn(
    SPACETIME_BIN,
    ["start", "--listen-addr", `127.0.0.1:${TEST_SPACETIMEDB_PORT}`, "--in-memory", "--data-dir", TEST_DATA_DIR],
    { stdio: logFileStdio(), detached: true }
  );
  spacetimeProcess.unref();

  // Update PID file. Always owned: this branch only ever runs after spawning a fresh
  // instance itself.
  pids.spacetimedb = spacetimeProcess.pid;
  pids.spacetimedbOwned = true;
  fs.writeFileSync(PID_FILE, JSON.stringify(pids));

  // Wait for SpacetimeDB to be ready
  await waitForPort(TEST_SPACETIMEDB_PORT);

  // A fresh in-memory instance mints a new signing key, so the token the CLI
  // cached for the killed instance no longer verifies ("401 Unauthorized:
  // TokenError(InvalidSignature)" on the pre-publish check). Mint a new
  // server-issued identity against this instance before publishing.
  loginToTestInstance();

  // Publish module fresh (no -c needed since it's a new instance)
  execSync(
    `${SPACETIME_BIN} publish ${TEST_DB_NAME} --server http://127.0.0.1:${TEST_SPACETIMEDB_PORT} --bin-path "${WASM_PATH}"`,
    { stdio: "pipe", timeout: 30000 }
  );

  // The publisher identity changed with the re-login, so it now owns the fresh
  // database. Re-capture its token and restart Express with it, preserving the
  // "service identity == module owner" invariant global-setup establishes (only
  // the owner may read private tables / call service-only reducers).
  const ownerToken = captureOwnerToken();
  await restartExpress(pids, ownerToken);

  // Don't hand back a world that cannot be joined yet — see `waitForSpawnableWorld`.
  await waitForSpawnableWorld();
}

/**
 * Read the CLI's current login token and publish it to the shared token file.
 *
 * Exported so `globalSetup` can capture the token the same way regardless of whether it
 * spawned a fresh SpacetimeDB instance or reused one already running.
 */
export function captureOwnerToken(): string {
  const loginOut = execSync(`${SPACETIME_BIN} login show --token`, { encoding: "utf-8" });
  const match = loginOut.match(/is\s+(ey[A-Za-z0-9_\-.]+)/);
  const token = match ? match[1] : (process.env.SPACETIMEDB_TOKEN || "test-service-token");
  fs.writeFileSync(SERVICE_TOKEN_FILE, token);
  return token;
}

/** Resolves once nothing is listening on `port`. */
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

/**
 * Replace the Express test server with one holding `ownerToken`. Runs the same bundle
 * global-setup runs, for the same reason it gives: it is what the runtime image runs, and
 * nothing else exercises it. It used to respawn `server.ts` through tsx instead, which
 * quietly ran a DIFFERENT server — tsx with no `--tsconfig` compiles JSX to the classic
 * `React.createElement` runtime, and the SSR components import no React, so every wiki,
 * landing and genre route answered 500 from the first `resetModuleState` onward. The
 * spec that reset was fine; every SSR assertion after it in the run was not.
 *
 * The old process is killed first so the port frees up. Clearing the port is load-bearing,
 * not politeness: if the old server is still listening, the new one dies on EADDRINUSE
 * while `waitForPort` below is satisfied by the OLD one — which still holds a token issued
 * by the SpacetimeDB instance `resetModuleState` just killed. That token no longer
 * verifies, so its connection registers some other identity as the service identity, and
 * every service-gated reducer called with the owner token fails "Not authorized" for the
 * rest of the run. Hence the port sweep, the same one global-setup uses to clear leftovers
 * from a previous run.
 */
async function restartExpress(pids: { express?: number; [k: string]: unknown }, ownerToken: string) {
  killIfStillOurs(pids.express as number | undefined, OWN_PROCESS.express);
  // `-sTCP:LISTEN` is load-bearing: without it the sweep also lists every process holding an
  // ESTABLISHED socket on this port, which includes the Playwright worker itself —
  // `apiCall`/`querySql` use `fetch`, and Node keeps those connections alive between specs.
  // Killing the worker surfaces as "worker process exited unexpectedly (code=null,
  // signal=SIGKILL)" with no failed assertion; that was the real cause of the flaky
  // first-test-after-reset failures. `reclaimPort` also refuses to kill anything that is not
  // recognizably ours — see its doc comment for why that matters on this exact port.
  reclaimPort(TEST_EXPRESS_PORT, OWN_PROCESS.express, "express");
  await waitForPortFree(TEST_EXPRESS_PORT);

  const clientDir = resolve(__dirname, "../..");
  const expressProcess = spawn("node", ["dist-server/server.js"], {
    cwd: clientDir,
    stdio: logFileStdio(),
    detached: true,
    env: {
      ...process.env,
      PORT: String(TEST_EXPRESS_PORT),
      VITE_SPACETIMEDB_URL: `ws://127.0.0.1:${TEST_SPACETIMEDB_PORT}`,
      VITE_MODULE_NAME: TEST_DB_NAME,
      SPACETIMEDB_INTERNAL_URL: `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}`,
      SPACETIMEDB_TOKEN: ownerToken,
      UNSUBSCRIBE_SECRET: process.env.UNSUBSCRIBE_SECRET || "test-unsubscribe-secret",
      // Mirrors global-setup: every mail goes to the catcher, never to Resend.
      RESEND_API_KEY: E2E_RESEND_API_KEY,
      RESEND_FROM_EMAIL: E2E_RESEND_FROM,
      RESEND_BASE_URL: MAIL_CATCHER_URL,
      MAIL_ENVIRONMENT_LABEL: "",
      // Mirrors global-setup: Express exits at boot without a price id per credit pack.
      STRIPE_PRICE_ID_100: process.env.STRIPE_PRICE_ID_100 || "price_test_100",
      STRIPE_PRICE_ID_200: process.env.STRIPE_PRICE_ID_200 || "price_test_200",
      STRIPE_PRICE_ID_500: process.env.STRIPE_PRICE_ID_500 || "price_test_500",
      // Also mirrors global-setup, and for the same reason must not read the environment:
      // a spec that resets module state gets a new Express, and it has to come back holding
      // the same webhook secret the signature tests sign with.
      STRIPE_SECRET_KEY: E2E_STRIPE_SECRET_KEY,
      STRIPE_WEBHOOK_SECRET: E2E_STRIPE_WEBHOOK_SECRET,
      // Fixed like the Stripe values above, and for the same two reasons: every push endpoint
      // is a 503 without a public key, and the repo's .env holds live ones.
      VAPID_PUBLIC_KEY: E2E_VAPID_PUBLIC_KEY,
      VAPID_PRIVATE_KEY: E2E_VAPID_PRIVATE_KEY,
      VAPID_SUBJECT: "mailto:e2e@test.swarm.game",
      // Must match global-setup.ts; see the note there for why the suite needs it raised.
      API_RATE_LIMIT_PER_MIN: "1000",
    },
  });
  expressProcess.unref();

  pids.express = expressProcess.pid;
  fs.writeFileSync(PID_FILE, JSON.stringify(pids));

  await waitForPort(TEST_EXPRESS_PORT);
  // Give the Express -> SpacetimeDB connection time to establish and register
  // itself as the service identity.
  await new Promise((r) => setTimeout(r, 2000));
}

/**
 * Turns the load-time tip off for this page, before any app code runs.
 *
 * TipsPanel puts a full-viewport backdrop over the game on every load, which would sit in
 * front of the first click of most specs in this suite. Two of the three ways that fails are
 * silent: `page.mouse.*` and `page.touchscreen.tap` do not hit-test, so their events land on
 * the backdrop and vanish without an error, and i18n-pseudo.spec.ts opens its panels with
 * `.click().catch(() => {})`, which would swallow every interception and pass having looked
 * at nothing.
 *
 * Seeds the real production key rather than adding a test-only hook, so this exercises the
 * shipping code path — the same argument the pseudo-locale spec makes for seeding
 * `swarm_lang` instead of passing `?lang=`. An init script also survives the `freshIdentity`
 * `localStorage.clear()`, because it re-runs on the second navigation. A query param would
 * not work at all: enterGame navigates to "/" itself and drops it.
 *
 * Kept exported for the three specs that enter the game without enterGame.
 */
export async function suppressTips(page: Page) {
  // The literal, not an import of TIPS_HIDDEN_KEY: addInitScript serialises its argument
  // into the page, and pulling in src/constants.ts here would drag the client bundle's
  // imports into the Playwright process.
  await page.addInitScript(() => localStorage.setItem("swarm_tips_hidden", "1"));
}

/**
 * Mark the HUD tour as seen, so finishing the first quest does not lay its scrim over the
 * game. Same reason and same mechanism as `suppressTips`: the production key, set before
 * the app reads it. A spec about the tour itself passes `showTour` to enterGame.
 */
export async function suppressHudTour(page: Page) {
  await page.addInitScript(() => localStorage.setItem("swarm_hud_tour_done", "1"));
}

/**
 * The HUD button that opens each panel's group, and the tab inside the group panel that
 * shows the panel. Mirrors NAV_GROUPS and ACCOUNT_GROUP in src/TopBar.tsx: Clan sits in
 * Social, Tech and Command Center in Empire, Customize behind Account.
 */
const PANEL_ROUTE: Record<string, { group: string; tab?: string }> = {
  focus: { group: "btn-focus", tab: "tab-focus" },
  command: { group: "btn-focus", tab: "btn-command" },
  tech: { group: "btn-focus", tab: "btn-tech" },
  logs: { group: "btn-logs" },
  chat: { group: "btn-chat", tab: "tab-chat" },
  clan: { group: "btn-chat", tab: "btn-clan" },
  ranks: { group: "btn-ranks" },
  help: { group: "btn-help" },
  account: { group: "btn-account", tab: "tab-account" },
  skins: { group: "btn-account", tab: "btn-skins" },
};

/**
 * Open a panel the way a player does: its group from the HUD, then its tab. Opening the
 * group shows whichever tab it showed last, so the tab is always clicked; a group already
 * open is not toggled shut.
 */
export async function openPanel(page: Page, panel: keyof typeof PANEL_ROUTE): Promise<void> {
  const route = PANEL_ROUTE[panel];
  const group = page.getByTestId(route.group);
  if ((await group.getAttribute("aria-pressed")) !== "true") await group.click();
  if (!route.tab) return;
  // A group's first tab is only drawn when the group has a second one to switch to (the
  // others are gated behind the tutorial), so its absence means the group shows it already.
  const tab = page.getByTestId(route.tab);
  const optional = route.tab.startsWith("tab-");
  if (optional && (await tab.count()) === 0) return;
  await tab.click();
}

/**
 * Mark every patch note as already seen, so the login modal does not open.
 *
 * Same problem TipsPanel has and the same fix: the modal lays a backdrop over the game and
 * silently eats `page.mouse.*` and top-bar clicks. Unlike tips it is not a fixed piece of
 * content — a note added by any change makes it open again, so a spec that clicks the top
 * bar starts failing for a reason nothing in its own diff explains.
 *
 * The marker is a date no real note can be newer than, and it is the production key rather
 * than a test-only hook, for the reason `suppressTips` gives.
 */
export async function suppressPatchNotes(page: Page) {
  await page.addInitScript(() =>
    localStorage.setItem("swarm_patch_notes_seen", "2999-01-01T00:00:00.000Z")
  );
}

/**
 * Turn off the load-time install popup, the same way suppressTips turns off the tip.
 *
 * In practice the popup already stays out of the way of every other spec on its own — it
 * only shows on a phone-width viewport with an install route available, and the default
 * test viewport is neither — but seeding this keeps a future spec that happens to combine a
 * phone viewport with a synthetic `beforeinstallprompt` from getting an unrelated modal in
 * front of the canvas, same failure mode `suppressTips`'s doc comment describes.
 */
export async function suppressInstallPrompt(page: Page) {
  await page.addInitScript(() => localStorage.setItem("swarm_install_prompt_hidden", "1"));
}

/**
 * Answer /api/credit-packs with "no sale running", so the session-start sale popup stays shut.
 *
 * A sale is a function of the real date (shared/balance.json, group creditPacks), and the
 * Express server answers from its own clock, so without this a run that happens to fall
 * inside a sale gets a modal over the canvas for every verified player, the failure
 * `suppressTips` describes. Stubbing the endpoint rather than adding a production switch
 * keeps the popup's own rule exactly as players see it. The shape is the endpoint's own
 * no-prices answer (`creditPackOffer` with no price table).
 */
export async function suppressSale(page: Page) {
  // On the context, so every page the test opens in it is covered.
  await page.context().route("**/api/credit-packs**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        currency: null,
        bestValue: null,
        sale: null,
        packs: CREDIT_PACK_CREDITS.map((credits) => ({ credits, unitAmount: null, bonusCredits: 0 })),
      }),
    }),
  );
}

/**
 * Centre the camera on the player's largest holding — a black hole before a sun, a sun
 * before a planet, and otherwise whichever has the most probes — the way a spec used to do
 * with one click on the top bar's Focus button before that button started opening the Focus
 * panel instead of jumping the camera directly.
 *
 * Closes the panel again where it does not close itself: on a phone-width viewport quick
 * focus already closes it (the drawer would otherwise cover the map it just centred), so
 * there is nothing left to close there.
 */
export async function focusPlayer(page: Page): Promise<void> {
  await openPanel(page, "focus");
  await page.getByRole("button", { name: "Quick focus" }).click();
  const panel = page.locator(".side-panel");
  if (await panel.isVisible().catch(() => false)) {
    await panel.locator("button[aria-label='Close']").click();
  }
}

/**
 * Enters the game as a guest player.
 * If freshIdentity is true, clears localStorage to get a new identity.
 * By default, reuses the existing token if available (fewer connections to SpacetimeDB).
 * Set showTips to let the load-time tip through; see suppressTips below. Set showPatchNotes
 * to let the login modal through, which only the spec that tests the modal itself wants.
 * Set showInstallPrompt to let the install popup through, for the same reason. Set showSale
 * to let the real /api/credit-packs answer through; see suppressSale. Set freshPlayer to
 * keep the tutorial running; see completeTutorial.
 */
/**
 * Fires a fake `beforeinstallprompt`, which headless Chromium never does on its own. Its
 * `prompt()` sets `window.__promptCalled`, so a test can assert the native prompt was asked for.
 */
export async function dispatchBeforeInstallPrompt(page: Page) {
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: string }>;
    };
    e.prompt = async () => {
      (window as unknown as { __promptCalled?: boolean }).__promptCalled = true;
    };
    e.userChoice = Promise.resolve({ outcome: "accepted" });
    window.dispatchEvent(e);
  });
}

export async function enterGame(
  page: Page,
  {
    freshIdentity = false,
    showTips = false,
    showPatchNotes = false,
    showInstallPrompt = false,
    showSale = false,
    showTour = false,
    freshPlayer = false,
  } = {}
) {
  await enterGameUntilCanvas(page, { freshIdentity, showTips, showPatchNotes, showInstallPrompt, showSale, showTour });
  // Tips and the install popup both latch "tutorial done" at mount, so a spec that wants
  // either one re-enters after the quests are recorded.
  if (!freshPlayer) await completeTutorial(page, { reload: showTips || showInstallPrompt });
}

/**
 * Pages whose tutorial `completeTutorial` just seeded while the game was running. The client
 * takes those rows for a live completion and, like for a real player, shows the quest toast
 * and then, SUCCESS_TOAST_MS (4.5 s) later, "Unlocked: Clan, Tech, ...". That last toast is
 * also read out through the polite live region, where it replaces whatever a spec is waiting
 * to hear. See settleTutorialToasts.
 */
const tutorialToastPending = new WeakSet<Page>();

/**
 * For a spec that asserts on the polite live region: wait until the toasts of a tutorial
 * `enterGame` just seeded have been announced, so a later announcement is the spec's own.
 * Does nothing when no tutorial was seeded (a reused account that had finished it already, or
 * a reload, after which the rows arrive with the subscription and no toast is shown).
 */
export async function settleTutorialToasts(page: Page): Promise<void> {
  if (!tutorialToastPending.has(page)) return;
  await expect(page.getByTestId("announcer-polite")).toContainText("Unlocked:", { timeout: 15000 });
  tutorialToastPending.delete(page);
}

/** Every tutorial quest kind, mirroring QUESTS in src/quests.ts. */
const TUTORIAL_QUEST_KINDS = [
  QUEST_CONQUER_PLANET, QUEST_EXPAND, QUEST_GATHER, QUEST_UPGRADE_PLANET, QUEST_CONQUER_SUN,
];

/**
 * Record every tutorial quest as done for the page's player, the state a spec written before
 * the tutorial gated the top bar expects: Clan, Tech, Command Center and Customize only
 * render once all quests are done (see TopBar), so a spec that clicks one of them on a new
 * guest would otherwise wait for a button that never appears.
 *
 * Seeded as rows rather than played through, and without the credits a real completion
 * pays, so no spec's credit balance moves. A spec about the tutorial itself passes
 * `freshPlayer` to enterGame and skips this. `reload` re-enters the game afterwards, for a
 * spec that needs a load-time panel (the tip) to see the finished tutorial at mount.
 */
export async function completeTutorial(page: Page, { reload = false } = {}): Promise<void> {
  const identity = await page.waitForFunction(
    () => (window as unknown as { __testIdentity?: string }).__testIdentity || "",
    undefined,
    { timeout: 20000 },
  ).then((h) => h.jsonValue() as Promise<string>);
  const url = `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/sql`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain", Authorization: `Bearer ${getServiceToken()}` },
    body: `SELECT quest_kind FROM player_quest2 WHERE player_id = x'${identity}'`,
  });
  if (!res.ok) throw new Error(`quest read failed (${res.status}): ${await res.text()}`);
  const json = (await res.json()) as { rows: unknown[][] }[];
  const have = new Set(json.flatMap((r) => r.rows ?? []).map((row) => Number(row[0])));
  let seeded = 0;
  for (const kind of TUTORIAL_QUEST_KINDS) {
    if (have.has(kind)) continue;
    seeded++;
    const ok = await execSql(
      `INSERT INTO player_quest2 (quest_row_id, player_id, quest_kind) VALUES (0, x'${identity}', ${kind})`,
    );
    if (!ok) throw new Error(`could not seed quest ${kind} for ${identity}`);
  }
  if (reload) {
    await page.reload();
    await page.locator("canvas").waitFor({ state: "visible", timeout: 20000 });
  } else if (seeded > 0) {
    tutorialToastPending.add(page);
  }
  // The rows reach the client through its subscription. The goal chip renders with the
  // resource bar and goes once every quest is done, so the bar showing without the chip is
  // the HUD having seen the finished tutorial (the gated panels' tabs are only in the DOM
  // while their group is open, so there is no button to wait for any more).
  await page.getByTestId("resource-bar").waitFor({ state: "visible", timeout: 15000 });
  await expect(page.getByTestId("quest-panel")).toHaveCount(0, { timeout: 15000 });
  // The spawn may have framed the first quest's pair before the rows above arrived, which
  // leaves the home planet off the centre of the screen every other spec clicks.
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __focusHome?: () => boolean }).__focusHome?.() ?? false), { timeout: 15000 })
    .toBe(true);
}

async function enterGameUntilCanvas(
  page: Page,
  {
    freshIdentity,
    showTips,
    showPatchNotes,
    showInstallPrompt,
    showSale,
    showTour,
  }: { freshIdentity: boolean; showTips: boolean; showPatchNotes: boolean; showInstallPrompt: boolean; showSale: boolean; showTour: boolean },
) {
  // Give each browser context a unique fingerprint. Without this, every context
  // on the same machine computes the same FingerprintJS visitorId, and the
  // server's one-guest-per-fingerprint cap would reject all but the first guest.
  const fp = "test" + Array.from({ length: 28 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
  await page.addInitScript((value) => {
    (window as unknown as { __testFingerprint?: string }).__testFingerprint = value;
  }, fp);
  if (!showTips) await suppressTips(page);
  if (!showPatchNotes) await suppressPatchNotes(page);
  if (!showInstallPrompt) await suppressInstallPrompt(page);
  if (!showSale) await suppressSale(page);
  if (!showTour) await suppressHudTour(page);
  // Before touching the UI, wait until the world can actually take a spawn. A new player
  // only ever lands in a galaxy whose shield still holds, so a spec that has aged the
  // shielded galaxy past its grace period leaves nothing accepting spawns until the next
  // maintenance tick provisions a replacement. Clicking PLAY into that window spends the
  // retry budget below on a join the server is bound to refuse, and the test then times out
  // with a screenshot of the landing page. Polling the condition the server gates on costs
  // one SQL query when the world is already ready, which is the usual case.
  await waitForSpawnableWorld();
  await page.goto("/");
  if (freshIdentity) {
    await page.evaluate(() => localStorage.clear());
    await page.goto("/");
  }

  // The app only auto-connects when a token is already stored (see App.tsx);
  // without one it parks on the landing screen, so waiting for a canvas that
  // cannot appear would burn 10s of the test's 60s budget for nothing.
  const autoConnects = await page.evaluate(() => !!localStorage.getItem("spacetimedb_token"));
  if (autoConnects) {
    try {
      await page.locator("canvas").waitFor({ state: "visible", timeout: 10000 });
      return;
    } catch {
      // Auto-connect stalled, fall through to the PLAY button.
    }
  }

  // By testid, not by label: the entry helper runs under the pseudo-locale too, where
  // every label is accented and padded.
  const playBtn = page.getByTestId("play");
  if (await playBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await playBtn.click();
  }

  // Wait for canvas with reasonable timeout
  try {
    await page.locator("canvas").waitFor({ state: "visible", timeout: 20000 });
  } catch {
    // Connection may have stalled — reload and retry once
    await page.reload();
    await page.waitForTimeout(1000);
    try {
      await page.locator("canvas").waitFor({ state: "visible", timeout: 10000 });
      return;
    } catch {
      // Still no canvas, click PLAY again
    }
    const retryBtn = page.getByTestId("play");
    if (await retryBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await retryBtn.click();
    }
    await page.locator("canvas").waitFor({ state: "visible", timeout: 20000 });
  }
}

/**
 * Enters the game as a guest with a fresh identity, then immediately links a unique email
 * so the account is verified rather than a guest one — several features (clans among them,
 * see CLAUDE.md's guest-account rules) refuse a guest outright.
 *
 * Drives the same UI path a player takes (User panel > Link Email > the verification form)
 * rather than the API, so the account ends up in the state a spec that goes on to open
 * other panels expects. Promoted out of `user-account.spec.ts`'s local `enterVerified`,
 * which callers needing the same thing had started copying.
 *
 * `email` defaults to a value unique to this call so concurrent contexts never collide on
 * the server's email uniqueness constraint. Returns the identity hex.
 *
 * Closes the User panel before returning, leaving the page in the same "nothing open"
 * state `enterGame` does. The side panel is a 400px-wide overlay docked to the right edge
 * (`SidePanel`'s `position: absolute; right: 0`, above the top bar's `zIndex`), which
 * covers several of the top bar's own buttons while it is open — leaving it open self-
 * defeats a caller's very next `[title='...']` click on a different button. A caller that
 * needs to read something from this panel (a username, say) reopens it itself afterwards.
 */
export async function enterGameVerified(
  page: Page,
  email = `test-${Date.now()}-${Math.random().toString(36).slice(2)}@swarm-mmo.com`,
): Promise<string> {
  await enterGame(page, { freshIdentity: true });
  await mockSendCode(page);
  await page.locator("[title='Account']").click();
  await page.getByRole("button", { name: "Link email" }).click();
  await verifyEmailViaUi(page, email);
  // The panel title flips from "Guest" to the account title once the email lands.
  await page.getByRole("button", { name: "Change email" }).waitFor({ state: "visible", timeout: 15000 });
  const identity = await readIdentities(page).then((ids) => ids.primary);
  await page.locator(".side-panel button[aria-label='Close']").click();
  return identity;
}

/**
 * Gets the SpacetimeDB auth token stored in the browser.
 */
export async function getToken(page: Page): Promise<string> {
  return (await page.evaluate(() => localStorage.getItem("spacetimedb_token"))) || "";
}

/**
 * Call a reducer AS THE PLAYER, using the token the browser holds. Resolves to "" when the
 * reducer committed, otherwise to its error message.
 *
 * An empty string therefore means "the module accepted these arguments and ran", which is
 * what makes it usable for authorization tests: a reducer that refuses a caller and returns
 * early still commits, so "" plus unchanged state is a guard holding, while a non-empty
 * result is a malformed payload that never reached the guard at all.
 */
export async function callAsPlayer(page: Page, reducer: string, args: unknown[]): Promise<string> {
  const token = await getToken(page);
  const res = await fetch(
    `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/call/${reducer}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(args),
    }
  );
  return res.ok ? "" : await res.text();
}

/**
 * Reads the SpacetimeDB service token used by the Express test server. The
 * same token is injected into the Express process by global-setup, so calling
 * service reducers with it resolves to the registered service identity.
 */
export function getServiceToken(): string {
  // Prefer the owner token captured by global-setup (publisher identity, which
  // can read private tables and is registered as the service identity).
  try {
    const tokenPath = resolve(__dirname, "../.e2e-service-token");
    const token = fs.readFileSync(tokenPath, "utf-8").trim();
    if (token) return token;
  } catch {
    // fall through
  }
  if (process.env.SPACETIMEDB_TOKEN) return process.env.SPACETIMEDB_TOKEN;
  try {
    const envPath = resolve(__dirname, "../../../.env");
    const contents = fs.readFileSync(envPath, "utf-8");
    const match = contents.match(/^\s*SPACETIMEDB_TOKEN\s*=\s*(.+)\s*$/m);
    if (match) return match[1].replace(/^["']|["']$/g, "").trim();
  } catch {
    // fall through
  }
  return "test-service-token";
}

/**
 * Call a reducer AS THE SERVICE, using the module owner's token. That identity is registered
 * as the service identity, so this is what reaches the `require_service` reducers —
 * `grant_sun`, `grant_planets`, `age_galaxy`, `spawn_meteorite`.
 *
 * Same contract as `callAsPlayer`: "" means the module accepted the arguments and ran.
 *
 * Several older specs carry their own copy of this. They are left alone deliberately, for
 * the reason helpers/db.ts states at the top of the file: consolidating them is a change of
 * its own. New specs use this one.
 */
export async function callAsOwner(reducer: string, args: unknown[]): Promise<string> {
  const res = await fetch(
    `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/call/${reducer}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${getServiceToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify(args),
    }
  );
  return res.ok ? "" : await res.text();
}

/**
 * Seeds a pending verification code directly via the service-only
 * store_pending_code reducer over the SpacetimeDB HTTP API. This bypasses the
 * Resend email dependency so the verification flow can be tested end-to-end.
 * Returns true on success.
 *
 * `expiresInMs` is relative to now, and may be negative: that is how the expired-code
 * branch of /api/verify-code is reached without waiting ten minutes.
 */
export async function seedPendingCode(
  identityHex: string,
  email: string,
  code: string,
  expiresInMs = 10 * 60 * 1000,
): Promise<boolean> {
  const url = `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/call/store_pending_code`;
  const expiresAtUs = (Date.now() + expiresInMs) * 1000;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${getServiceToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([identityHex, email, code, expiresAtUs]),
  });
  const text = await res.text();
  // An empty 200 means the reducer committed successfully. A non-empty body or
  // a non-2xx status indicates an authorization or argument error.
  return res.ok && text.trim() === "";
}

/**
 * Forces a meteorite into `galaxyId` via the service-only `spawn_meteorite` reducer,
 * so a test does not have to wait out the 15-minute spawn cadence. `lifetimeMs` of 0
 * uses the standard one-hour lifetime. Returns true on success.
 */
export async function spawnMeteorite(galaxyId: number | string, lifetimeMs = 0): Promise<boolean> {
  const url = `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/call/spawn_meteorite`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${getServiceToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([Number(galaxyId), lifetimeMs]),
  });
  const text = await res.text();
  const ok = res.ok && text.trim() === "";
  // The reducer's own errors ("No such galaxy", "Could not place a meteorite") come back
  // in the body. Surfacing them beats debugging a bare `false` in the spec.
  if (!ok) console.warn(`[spawn_meteorite] ${res.status}: ${text}`);
  return ok;
}

/**
 * The galaxies that will accept a spawn: ready, and still refusing everything from outside.
 * Mirror of the server's `accepts_spawns`, and the right way for a spec to get hold of "the
 * galaxy the player is in" when it has no player to read a home planet off.
 */
export const SPAWNABLE_GALAXY_SQL =
  "SELECT galaxy_id FROM galaxy WHERE ready = true AND cross_loss_pct = 100";

/**
 * The counterpart: a ready galaxy an outsider can reach. The world keeps at least one free,
 * and it never accepts spawns.
 */
export const OPEN_GALAXY_SQL =
  "SELECT galaxy_id, cross_loss_pct, created_at FROM galaxy WHERE ready = true AND cross_loss_pct < 100";

/**
 * Backdates `galaxyId` so it reads as `ageMs` old, via the service-only `age_galaxy`
 * reducer. Same purpose as `spawnMeteorite`'s lifetime override: a galaxy's clock runs in
 * days (three to the end of grace, thirteen to a zero border toll, fourteen to an unstable
 * black hole) and none of that is reachable inside a test's minute. The reducer refreshes
 * the galaxy's toll as it writes, so the row is consistent the moment this returns.
 *
 * Ageing never changes which kind of galaxy this is: the toll goes through the server's
 * `next_border_toll`, which only ever lowers it, so a galaxy created with no shield stays
 * open however young this makes it read.
 */
export async function ageGalaxy(galaxyId: number | string, ageMs: number): Promise<boolean> {
  const url = `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/call/age_galaxy`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${getServiceToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([Number(galaxyId), ageMs]),
  });
  const text = await res.text();
  const ok = res.ok && text.trim() === "";
  if (!ok) console.warn(`[age_galaxy] ${res.status}: ${text}`);
  return ok;
}

/**
 * Runs `migration_update`, the deploy-time data migration hook. `global-setup.ts` publishes
 * and runs `init` but never calls this, so a spec that asserts on a migration's effect has
 * to trigger it itself. Deliberately ungated server-side (see the reducer's doc comment), so
 * no token is required; one is sent anyway to match every other write here.
 */
export async function runMigrations(): Promise<boolean> {
  const url = `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/call/migration_update`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${getServiceToken()}`,
      "Content-Type": "application/json",
    },
    body: "[]",
  });
  const text = await res.text();
  const ok = res.ok && text.trim() === "";
  if (!ok) console.warn(`[migration_update] ${res.status}: ${text}`);
  return ok;
}

/**
 * SIGKILL `pid`, but only once it is confirmed to still be the process we started.
 *
 * `.e2e-pids.json` outlives the processes it names and the OS recycles pids, so a blind
 * `process.kill` on a stale entry lands on whatever holds that pid now. `resetModuleState`
 * runs inside the Playwright worker, so "whatever" can be the worker itself — which shows up
 * as `worker process exited unexpectedly (code=null, signal=SIGKILL)` on the first test of
 * whichever spec reset the module, with no assertion failure anywhere. That was the flake.
 *
 * Matching on the command line (via `commandOf`, shared with the port sweeps in
 * `port-owner.ts`) keeps the kill to processes that really are ours, and the self/parent
 * check makes the harness incapable of taking itself down.
 *
 * Exported for `globalTeardown`, which needs the exact same "only if it's still ours" check
 * on the pids it read from `.e2e-pids.json`, including the SpacetimeDB pid it must NOT touch
 * when that instance was reused rather than started (`spacetimedbOwned: false`).
 */
export function killIfStillOurs(
  pid: number | undefined,
  expected: RegExp,
  signal: NodeJS.Signals = "SIGKILL",
): void {
  if (!pid || pid === process.pid || pid === process.ppid) return;
  const command = commandOf(pid);
  if (command === null) return; // No such process — it already exited.
  if (!expected.test(command)) return; // pid was recycled; this is somebody else's process.
  try {
    process.kill(pid, signal);
  } catch { /* raced with its own exit */ }
}

/**
 * Block until the module has a galaxy players can actually spawn into.
 *
 * `init` creates the first galaxy, but `process_galaxy_gen` fills it in bands
 * (GALAXY_GEN_BAND_ROWS rows every GALAXY_GEN_TICK_MS), so for roughly 1.7 s after a publish
 * no galaxy is `ready` and `resolve_spawn` rejects every join with "The world is being
 * generated — try again in a moment". A test that clicks PLAY inside that window stays on
 * the landing screen and `enterGame` spends its retry budget reloading.
 *
 * That race is what made the first test in each spec that calls `resetModuleState` flaky.
 * Waiting for the condition the server actually gates on removes it.
 *
 * `ready` alone is not that condition. The world also keeps one galaxy created with no
 * shield so there is always somewhere to attack, and that one never accepts a spawn, so the
 * query has to mirror the server's `accepts_spawns`. The timeout is a minute rather than
 * thirty seconds for the same reason: a spec that ages the shielded galaxy past its grace
 * period leaves the world with nothing accepting spawns until the next
 * GALAXY_MAINTENANCE_INTERVAL_MS tick provisions a replacement and it finishes generating.
 */
export async function waitForSpawnableWorld(timeout = 60000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    // `querySql` resolves to [] while the database is still coming up, which is exactly the
    // keep-waiting case, so no error handling is needed here.
    const ready = await querySql(SPAWNABLE_GALAXY_SQL);
    if (ready.length > 0) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Timeout waiting for a ready galaxy — the world never became spawnable");
}

/**
 * Tables an unauthenticated query can no longer answer honestly.
 *
 * Eleven of them carry a row-level security rule (see `server/spacetimedb/src/rls.rs`):
 * unauthenticated SQL runs as some random per-request identity, so a query against one of
 * these returns `[]` regardless of its own WHERE clause — not because the row is absent, but
 * because the caller is nobody's owner. `player_upgrade` and the rest are plain `private`
 * tables, which SpacetimeDB refuses outright (a 400, caught by the `!res.ok` branch below,
 * so those were never silently empty — only the RLS-scoped ones are the new failure mode).
 *
 * Before this list existed, a test asserting zero rows against one of the RLS-scoped tables
 * passed whether or not the assertion was true. `querySqlAsOwner` in `./db.ts` is the fix:
 * the owner token bypasses every rule here, the same way the game's own service account
 * does for the push-notification fan-out and the SSR leaderboard.
 */
const OWNER_ONLY_TABLES = [
  "player_private", "player_action_meter", "player_rate_meter", "game_log2", "log_preference", "player_unlock",
  "player_quest2", "feature_subscription", "player_boost", "command_preset", "research_queue", "body_star", "upgrade_automation",
  "identity_link", "clan_chat_message", "clan_invite2", "attack_automation",
  "sun_attack_automation", "player_upgrade", "human_attestation2", "referral2",
  "referral_code2", "push_subscription", "player_email2", "guest_fingerprint",
  "pending_verification", "service_config", "processed_purchase", "attestation_config",
];
const OWNER_ONLY_RE = new RegExp(`\\b(${OWNER_ONLY_TABLES.join("|")})\\b`);

/**
 * Run SQL against the test database over SpacetimeDB's HTTP endpoint.
 *
 * Note it resolves to `[]` rather than throwing when the query is rejected, which is what
 * the specs that grew this helper have always relied on. A caller asserting something about
 * every returned row should therefore check the row count first, or a rejected query makes
 * the assertion vacuously true.
 *
 * Refuses `OWNER_ONLY_TABLES` outright rather than letting them through to that same silent
 * `[]`: `querySqlAsOwner` in `./db.ts` is what those tables need, and a loud failure here is
 * what makes a spec that forgets that fact fail instead of passing for the wrong reason.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SQL rows are dynamically shaped
export async function querySql(sql: string): Promise<any[]> {
  if (OWNER_ONLY_RE.test(sql)) {
    throw new Error(
      `querySql cannot read this table unauthenticated: ${sql}\n`
      + "Use querySqlAsOwner from ./db instead.",
    );
  }
  const url = `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/sql`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain" },
    body: sql,
  });
  if (!res.ok) return [];
  const data = await res.json();
  if (Array.isArray(data) && data.length > 0 && Array.isArray(data[0].rows)) {
    return data[0].rows;
  }
  return [];
}

/**
 * Run a statement that writes, as the service identity, and report whether it was accepted.
 *
 * `querySql` above is unauthenticated and so can only read. Setting up a board state by hand
 * (a garrison, a level) is far cheaper than playing the game into it, which is what the specs
 * that need this are really testing around.
 */
export async function execSql(sql: string): Promise<boolean> {
  const url = `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/sql`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain", Authorization: `Bearer ${getServiceToken()}` },
    body: sql,
  });
  return res.ok;
}

/**
 * Makes a direct API call to the Express test server.
 */
export async function apiCall(path: string, body: object): Promise<Response> {
  return fetch(`http://127.0.0.1:${TEST_EXPRESS_PORT}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/**
 * The identities a device is acting as: `raw` is the one SpacetimeDB assigned this
 * browser, `primary` the account it acts as (they differ once an identity_link aliases
 * the device, which is what both email login and guest-token recovery create).
 */
export async function readIdentities(page: Page): Promise<{ primary: string; raw: string }> {
  return page.evaluate(() => {
    const w = window as unknown as { __testIdentity?: string; __testRawIdentity?: string };
    return { primary: w.__testIdentity || "", raw: w.__testRawIdentity || "" };
  });
}

/**
 * Answers /api/send-verification-email with a success, without sending anything.
 *
 * Two reasons, both hard requirements for driving the email flow through the UI: Resend is
 * not configured in e2e, so the real endpoint fails; and its rate limit is five per fifteen
 * minutes per IP, shared by the whole suite, so tests that really called it would starve
 * each other. The code the server will accept is seeded separately with `seedPendingCode`.
 */
export async function mockSendCode(page: Page) {
  await page.route("**/api/send-verification-email", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ success: true }),
    }),
  );
}

/**
 * Drives the verification form the way a player does — type the address, press Send Code,
 * type the code, press Verify — with the code seeded for this device's raw identity first.
 *
 * The form must already be open (User panel > Link Email, or the login screen). Call
 * `mockSendCode` before this. `verifyEmailForDevice` in auth-session.spec.ts is the same
 * flow driven through the API instead; this one exercises the UI on top of it.
 */
export async function verifyEmailViaUi(
  page: Page,
  email: string,
  { code = "123456", expiresInMs = 10 * 60 * 1000 } = {},
) {
  const { raw } = await readIdentities(page);
  if (!raw) throw new Error("no raw identity on the page; is the client connected?");
  const seeded = await seedPendingCode(raw, email, code, expiresInMs);
  if (!seeded) throw new Error("could not seed a pending code (service reducer unavailable)");

  // Retried as a unit: a reconnect the suite causes (another spec republishing or dropping
  // its connection) can remount the entry screen between the fill and the click, which
  // leaves the address step up with an empty field and nothing to wait for.
  const codeInput = page.getByPlaceholder("000000");
  await expect(async () => {
    if (await codeInput.isVisible()) return;
    await page.getByPlaceholder("email@example.com").fill(email);
    await page.getByRole("button", { name: /Send Code/i }).click();
    await codeInput.waitFor({ state: "visible", timeout: 7000 });
  }).toPass({ timeout: 25000 });
  await codeInput.fill(code);
  await page.getByRole("button", { name: /^Verify$/i }).click();
}

/**
 * Gets the identity hex from the SpacetimeDB token by connecting temporarily.
 */
export async function getIdentityFromPage(page: Page): Promise<string> {
  return page.evaluate(() => {
    // The app stores identity in the connection
    const token = localStorage.getItem("spacetimedb_token");
    if (!token) return "";
    // Read it from the app's state if available
    return (window as unknown as { __testIdentity?: string }).__testIdentity || "";
  });
}
