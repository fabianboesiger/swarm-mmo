import { safeLocal } from "./storage";
import { DbConnection } from "./generated";
import { GALAXY_DISK_ZOOM, GALAXY_VIEW_ZOOM, SUN_RADIUS } from "./constants";
import {
  CLUSTER_CHUNK_SIZE,
  boundsCoverViewport,
  computeChunkBounds,
  tileGridBounds,
  tilesForViewport,
} from "./gameLogic";
import FingerprintJS from "@fingerprintjs/fingerprintjs";
import { startAttestation, stopAttestation } from "./attestation";

// Whether the `window.__*` test hooks in this module are installed and honoured.
//
// Those hooks are a scripting API, not diagnostics. `__spacetimeDbConn` is an
// authenticated reducer handle for the logged-in account, and `__testFingerprint`
// overrides the value the one-guest-per-device cap keys on (`sanitize_fingerprint` in
// the module), so shipping either to players means a bot is a line pasted into DevTools
// and the guest cap is bypassable from the same place.
//
// Vite replaces `import.meta.env.DEV` with a literal, so a production build folds every
// branch below away and no player's page carries them. Playwright serves the app from
// the vite dev server (see playwright.config.ts), where DEV is true, so the e2e suite
// keeps its hooks without opting in. VITE_E2E is the escape hatch for a future test run
// against a production build; nothing needs it today.
const TEST_HOOKS = import.meta.env.DEV || import.meta.env.VITE_E2E === "1";

// Browser fingerprint used to cap guest accounts at one per device (see the
// `play_as_guest` reducer). Derived from device characteristics, so it survives
// clearing storage / incognito — the main way duplicate guests are spawned.
// Cached in-memory per session; recomputing always yields the same visitorId.
//
// Returns "" when fingerprinting fails or stalls. That means "no guest", not "no cap":
// without a fingerprint the server cannot apply the cap, so it refuses the guest and the
// player is asked for an email instead (see `guest_entry` in the module, and the
// blocked-entry path in App.tsx).
//
// The timeout is load-bearing rather than tidy: `load()` has no deadline of its own, and
// `spawnAsGuest` awaits this before it calls anything, so a load that never settles used to
// leave the entry screen spinning with no error and no way out.
const FINGERPRINT_TIMEOUT_MS = 5000;
let fingerprintPromise: Promise<string> | null = null;
export function getFingerprint(): Promise<string> {
  // E2E tests inject a unique fingerprint per browser context so distinct test
  // players aren't rejected by the one-guest-per-fingerprint cap (every context
  // on one machine otherwise computes the same visitorId). An empty string is honoured
  // as an override, which is how a spec stands in for a browser that blocks the check.
  if (TEST_HOOKS && typeof window !== "undefined") {
    const override = (window as unknown as { __testFingerprint?: string }).__testFingerprint;
    if (typeof override === "string") return Promise.resolve(override);
  }
  if (!fingerprintPromise) {
    fingerprintPromise = (async () => {
      const compute = (async () => {
        try {
          // `monitoring: false` suppresses the library's own usage beacon to
          // m1.openfpcdn.io. That host is not in the CSP `connect-src` (see server.ts),
          // so the request is blocked and logged as a violation on every session — it
          // has never delivered anything, it only costs a failed request.
          const agent = await FingerprintJS.load({ monitoring: false });
          const result = await agent.get();
          return result.visitorId;
        } catch {
          return "";
        }
      })();
      const timeout = new Promise<string>((resolve) =>
        setTimeout(() => resolve(""), FINGERPRINT_TIMEOUT_MS),
      );
      return Promise.race([compute, timeout]);
    })();
  }
  return fingerprintPromise;
}

const HEX_RE = /^[0-9a-f]+$/i;
function assertHex(value: string): string {
  if (!HEX_RE.test(value)) throw new Error("Invalid hex identity");
  return value;
}
function assertInt(value: number): number {
  if (!Number.isFinite(value)) throw new Error("Invalid numeric value for SQL");
  return Math.floor(value);
}

// In production with the proxy, connect to the same host the page was served from
const SPACETIMEDB_URL = import.meta.env.VITE_SPACETIMEDB_URL ||
  (typeof window !== "undefined" && window.location.protocol === "https:"
    ? `wss://${window.location.host}`
    : "ws://localhost:3000");
const MODULE_NAME = import.meta.env.VITE_MODULE_NAME || "swarm-mmo";

// The SDK's browser decompressor reads every compressed frame through
// `ReadableStream`'s async iterator and hands the result to `Blob.bytes()`. Both are
// missing in Safari 18 and older (all of iOS before iOS 26, since every iOS browser is
// WebKit) — the SDK throws inside the socket's async `onmessage` handler, whose
// rejection nothing observes, so the frame is silently dropped instead of erroring.
// The handshake and the small phase-1 subscription happen to arrive uncompressed and
// still work, so the connection looks alive right up until the phase-2 world
// subscription (large enough to cross the server's compression threshold) never
// arrives, the 15s connect watchdog fires, and the player sees "connection lost" on
// every retry with no way out. Requesting no compression on these runtimes sidesteps
// the broken code path entirely, at the cost of more bytes over the wire for them.
//
// A function rather than a module-load-time constant so a test can call it after
// deleting the APIs off their prototypes, the same way an old-Safari runtime lacks them.
export function canGunzip(): boolean {
  return (
    typeof DecompressionStream !== "undefined" &&
    typeof ReadableStream !== "undefined" &&
    typeof ReadableStream.prototype[Symbol.asyncIterator] === "function" &&
    typeof Blob !== "undefined" &&
    typeof Blob.prototype.bytes === "function"
  );
}

/**
 * Whether the runtime can read brotli frames. Brotli is ~15-20% smaller than gzip on row
 * data, and subscription snapshots are the bulk of what this client receives.
 *
 * Probed rather than assumed because `withCompression("brotli")` throws synchronously when
 * the runtime's `DecompressionStream` rejects the format, which would take the whole connect
 * path down with it. No browser accepts it today (only gzip, deflate and deflate-raw), so
 * this is a no-op that starts paying the moment one does.
 */
export function canBrotli(): boolean {
  // The SDK decompresses brotli through the same async-iterator and `Blob.bytes()` path as
  // gzip, so every requirement above applies here too.
  if (!canGunzip()) return false;
  try {
    new DecompressionStream("brotli" as CompressionFormat);
    return true;
  } catch {
    return false;
  }
}
const TOKEN_KEY = "spacetimedb_token";

let conn: DbConnection | null = null;
let isReconnect = false;
let subscriptionReady = false;
let onConnectedCb: ((c: DbConnection, reconnect: boolean) => void) | null = null;
let onConnectFailedCb: (() => void) | null = null;
let onTokenInvalidCb: (() => void) | null = null;

/**
 * How far along the current connect is. Purely observational — the entry screen names the
 * step it is waiting on instead of saying "connecting" for all of it. Nothing here gates
 * or times anything except the in-game connection notice (see `connectionNotice.ts`), which
 * treats anything other than `ready` as "not usable" after its own hysteresis.
 *
 *  - `connecting`   socket handshake
 *  - `identity`     handshake done, resolving which account this device acts as (phase 1)
 *  - `loading`      subscribing the world and the player's own rows (phase 2)
 *  - `ready`        usable; `onConnected` has fired
 *  - `offline`      no socket; a reconnect is scheduled but not yet underway. Deliberately
 *                   NOT set while a hidden tab is paused (`pauseForHiddenTab`) — that pause
 *                   is intentional, not a fault, and the in-game notice must not be pre-armed
 *                   by it (see the comment there).
 */
export type ConnectPhase = "connecting" | "identity" | "loading" | "ready" | "offline";
let connectPhase: ConnectPhase = "connecting";
let onConnectPhaseCb: ((p: ConnectPhase) => void) | null = null;
const INVALID_BOUNDS = { minCX: 0, maxCX: 0, minCY: 0, maxCY: 0, valid: false, sunOnly: false };
let currentBounds = INVALID_BOUNDS;
// Tile size the planet-scale subscription currently holds, or null when it holds none.
// Fed back into `tilesForViewport` so a zoom sitting on a size boundary keeps the grid it
// already has instead of renumbering (and therefore re-sending) every tile on each crossing.
let currentTileChunks: number | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let connectTimeoutTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectDelay = 1000; // start at 1s, exponential backoff
const MAX_RECONNECT_DELAY = 30000;
/**
 * Connects that did not turn into a lasting session, since the last one that did.
 *
 * A socket that opens and then dies is the expensive kind of failure: the server has already
 * begun streaming a world snapshot each time. Counting them separately from the backoff means
 * a client stuck in that state stops paying for it, while a single dropped connection after
 * hours of play still reconnects immediately.
 */
let failedConnects = 0;
/** Consecutive failures before the retry delay is floored at `FAILED_CONNECT_DELAY`. */
const FAILED_CONNECTS_BEFORE_COOLDOWN = 5;
const FAILED_CONNECT_DELAY = 60_000;
/**
 * When the live connection reached `ready`, or 0 if it never did.
 *
 * Reaching `ready` used to reset the backoff by itself, which quietly assumed the only way to
 * die was before that point. A socket the server closes for spending too much dies well after
 * it, so the reset fired every time and the client sat in a one-second loop re-streaming the
 * snapshot that got it closed. What the counters want to know is not whether this connection
 * worked but whether it LASTED, which is what `reconnectPlan` reads this for.
 */
let readyAt = 0;
/**
 * How long a session has to survive past `ready` before it counts as a real one.
 *
 * Matches the server's own egress cooldown. Anything shorter than this and a reconnect is
 * almost certainly going to end the same way, so it is worth waiting before trying again.
 */
const HEALTHY_SESSION_MS = 60_000;
// Budget for the ENTIRE initial connect, not just the socket handshake: the UI only
// leaves "connecting..." once the first two subscriptions have applied (see the phase-2
// onApplied below), so the watchdog has to stay armed until then. A socket that connects
// but whose subscriptions never apply is exactly the "stuck at connecting" hang.
const CONNECT_TIMEOUT = 15000;
/**
 * Ceiling on the escalated watchdog below. Two minutes is long enough to pull a ~2 MB
 * snapshot through a link doing ~20 KB/s, and short enough that a socket which really has
 * died still gives up in a time a person will wait through.
 */
const MAX_CONNECT_TIMEOUT = 120_000;
/**
 * Consecutive connects that ran out of time before reaching `ready`, kept across reloads.
 *
 * A fixed deadline over the whole initial load treats a slow link exactly like a dead one:
 * a player whose connection needs 20s to deliver the snapshot is cut off at 15s on every
 * attempt, and each retry starts the download again from nothing, so it can never succeed
 * however long they wait. Players reaching the game from far away (through a VPN, or across
 * a congested international link) were stuck like this for hours, getting in only on the
 * rare attempt that happened to be fast enough. Doubling the deadline after each timeout
 * lets a slow link through on a later attempt while a dead socket on a healthy network
 * still fails at the first 15s.
 *
 * Stored rather than held in memory because the player's response to a stuck screen is to
 * reload, which would otherwise reset the deadline to 15s and repeat the same failure.
 */
const SLOW_CONNECT_KEY = "spacetimedb_slow_connects";

/** The watchdog deadline after `slowConnects` consecutive timeouts. */
export function connectTimeoutFor(slowConnects: number): number {
  const n = Number.isFinite(slowConnects) ? Math.max(0, Math.floor(slowConnects)) : 0;
  // Capped exponent so a corrupt stored value cannot overflow into Infinity.
  return Math.min(CONNECT_TIMEOUT * 2 ** Math.min(n, 10), MAX_CONNECT_TIMEOUT);
}

function readSlowConnects(): number {
  const n = Number(safeLocal.getItem(SLOW_CONNECT_KEY) ?? "0");
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}
// A hidden tab draws nothing but goes on streaming, so a tab left in the background is pure
// traffic for rows nobody looks at. It is given up in two stages, because the two cost very
// different amounts to get back.
//
// Stage two: drop the socket, and pick it up again when the player comes back. Five minutes,
// because reconnecting re-snapshots every global and panel-scoped subscription as well, so
// this wants to be sure the tab really has been abandoned. Client behaviour rather than a
// balance figure, so both live here and not in balance.json.
const HIDDEN_DISCONNECT_MS = 5 * 60_000;
let hiddenTimer: ReturnType<typeof setTimeout> | null = null;
// Stage one: release the viewport, which is the churniest thing a client holds — every swarm
// launched or arriving on screen is an insert and a delete, every planet in view is rewritten
// as it changes hands. Coming back costs only a tile snapshot, which the render loop asks for
// by itself, so this can happen long before the socket goes.
//
// Not zero, because that snapshot is not free and a glance at another tab must stay free too
// (`keeps the viewport through a glance at another tab` pins it). Fifteen seconds is past
// every accidental switch and far short of the streaming a real tab-away would run up.
const HIDDEN_VIEWPORT_RELEASE_MS = 15_000;
let hiddenViewportTimer: ReturnType<typeof setTimeout> | null = null;
// True between the pause below and the next time the tab is looked at. Distinguishes "no
// connection because we let it go" from "no connection because something broke".
let hiddenPaused = false;
let tokenRetryCount = 0;
const MAX_TOKEN_RETRIES = 3;
// True while the token probe below is outstanding, so a burst of failed connects asks the
// question once rather than opening one request per retry.
let tokenProbePending = false;
// Incremented for every connection we build (and whenever we deliberately tear one
// down). A socket's close/error events arrive asynchronously — after we may have
// already replaced it — so every callback checks its generation against this and
// bails if it belongs to a superseded connection. Without the guard, the close
// event of an intentionally-disconnected socket nulls out the *new* connection,
// flips `isReconnect` back to true, and schedules a duplicate reconnect.
let connectGeneration = 0;

export function hasToken(): boolean {
  return !!safeLocal.getItem(TOKEN_KEY);
}

export function onConnected(cb: (c: DbConnection, reconnect: boolean) => void) {
  onConnectedCb = cb;
  if (conn && subscriptionReady) cb(conn, false);
}

export function onConnectFailed(cb: () => void) {
  onConnectFailedCb = cb;
}

export function onTokenInvalid(cb: () => void) {
  onTokenInvalidCb = cb;
}

/** Replays the current phase on registration, as `onConnected` does: a connect may already
 *  be underway by the time the screen that shows it mounts. */
export function onConnectPhase(cb: (p: ConnectPhase) => void) {
  onConnectPhaseCb = cb;
  cb(connectPhase);
}

function setConnectPhase(p: ConnectPhase) {
  connectPhase = p;
  if (onConnectPhaseCb) onConnectPhaseCb(p);
}

/** Whether a reducer call made right now has a socket to go out on. Used to guard the
 *  handlers that assert success to the player (see `connectionNotice.ts` and its callers) —
 *  everything else relies on the in-game notice rather than being blocked individually. */
export function isConnectionLive(): boolean {
  return !!conn && subscriptionReady;
}

// The raw identity assigned to this device/connection by SpacetimeDB.
let rawIdentity: string = "";
// The canonical "primary" identity this device acts as. For unlinked devices
// this equals rawIdentity; for aliased devices it is the linked account's
// identity (resolved from the identity_link table on connect).
let primaryIdentity: string = "";

// Returns the identity the player effectively acts as (the primary identity).
// All "is this mine?" checks and owner-scoped subscriptions use this so that a
// linked secondary device sees and controls the same account as the primary.
export function getConnectedIdentity(): string {
  return primaryIdentity || rawIdentity;
}

// Mirror the resolved identities (and the live connection) onto window so e2e
// tests can assert which account a device is acting as and inspect/seed table
// state. Nothing outside the test suite reads these.
//
// `__spacetimeDbConn` is the reason TEST_HOOKS exists: it is a reducer handle
// authenticated as the player, so in a production build this function does nothing.
function exposeIdentitiesForTests() {
  if (!TEST_HOOKS || typeof window === "undefined") return;
  const w = window as unknown as {
    __testIdentity?: string;
    __testRawIdentity?: string;
    __spacetimeDbConn?: DbConnection | null;
  };
  w.__testRawIdentity = rawIdentity;
  w.__testIdentity = primaryIdentity || rawIdentity;
  w.__spacetimeDbConn = conn;
}

export function connect() {
  hiddenPaused = false;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (connectTimeoutTimer) {
    clearTimeout(connectTimeoutTimer);
    connectTimeoutTimer = null;
  }
  subscriptionReady = false;
  // Belongs to the connection being replaced, and the paths that rebuild deliberately
  // (`reconnectWithToken`, `reconnectToResolveIdentity`) come straight here without going
  // through `scheduleReconnect`, so this is the only place they would otherwise leave it set.
  readyAt = 0;
  setConnectPhase("connecting");
  const generation = ++connectGeneration;
  const isStale = () => generation !== connectGeneration;
  // Retire the socket we are replacing. The generation bump above already silences
  // its callbacks, but without an explicit close it stays open forever — the
  // connect-timeout path and every re-entry through doConnect land here with a live
  // (or still-connecting) connection.
  if (conn) {
    try { conn.disconnect(); } catch { /* already closed */ }
    conn = null;
  }

  // Watchdog for the whole "get to ready" path: the socket handshake AND the two initial
  // subscriptions applying. Cleared only once phase 2 has applied (or an initial
  // subscription errors); if neither happens in time we treat it as a failed connect and
  // retry, rather than sitting on "connecting..." forever with no error and no timer left.
  const slowConnects = readSlowConnects();
  const connectTimeout = connectTimeoutFor(slowConnects);
  connectTimeoutTimer = setTimeout(() => {
    if (isStale()) return;
    connectTimeoutTimer = null;
    safeLocal.setItem(SLOW_CONNECT_KEY, String(slowConnects + 1));
    console.warn(`Connection timed out after ${connectTimeout} ms, retrying with a longer deadline...`);
    setConnectPhase("offline");
    if (onConnectFailedCb) onConnectFailedCb();
    scheduleReconnect();
  }, connectTimeout);

  // An initial (phase 1 / phase 2) subscription failed to apply. The socket may still be
  // open, but without these rows the client can never leave "connecting", so surface it as
  // a connect failure and rebuild the connection from scratch. Without this the SDK
  // swallows the error and the UI hangs indefinitely.
  const failInitialSubscription = (label: string) => {
    if (isStale()) return;
    if (connectTimeoutTimer) {
      clearTimeout(connectTimeoutTimer);
      connectTimeoutTimer = null;
    }
    console.error(`${label} subscription failed to apply, retrying connection...`);
    subscriptionReady = false;
    setConnectPhase("offline");
    if (onConnectFailedCb) onConnectFailedCb();
    scheduleReconnect();
  };

  const token = safeLocal.getItem(TOKEN_KEY) || undefined;

  conn = DbConnection.builder()
    .withUri(SPACETIMEDB_URL)
    .withDatabaseName(MODULE_NAME)
    .withToken(token)
    .withCompression(canBrotli() ? "brotli" : canGunzip() ? "gzip" : "none")
    // Skip the reducer metadata the server would otherwise attach to every transaction
    // caused by another player. Nothing here reads it: no reducer event callbacks are
    // registered, this client's own calls carry their result on the call itself, and the two
    // row callbacks that look at `ctx.event` (the swarm deletes behind `isArrivalDelete`)
    // read only its tag, which the SDK fills in locally.
    .withLightMode(true)
    .onConnect((_conn, identity, newToken) => {
      if (isStale()) return;
      // Deliberately do NOT clear the watchdog here: the socket is up, but the client is
      // not usable until the subscriptions below apply. The timer is cleared in phase 2's
      // onApplied (success) or in failInitialSubscription (error).
      rawIdentity = identity.toHexString();
      primaryIdentity = rawIdentity; // default until identity_link resolves below
      exposeIdentitiesForTests();
      safeLocal.setItem(TOKEN_KEY, newToken);
      setConnectPhase("identity");
      // NOT the place to reset the backoff: an open socket is not a working one. A
      // connection that dies before its subscriptions apply would reset the delay on every
      // attempt and retry forever at the floor, which is exactly what one client did for
      // 7.5 minutes — 207 connections, each paying for a fresh world snapshot. The reset
      // lives in the phase-2 `onApplied` below, the first point at which the client is
      // usable.
      tokenRetryCount = 0; // reset token retry counter
      // Every subscription belonged to the old connection and is already gone, so forget
      // them rather than unsubscribing: the viewport re-subscribes on its next update, and
      // the pinned/galaxy slots re-arm on their next render. The panel-owned slots (Command
      // Center, Focus) re-arm because their effects depend on `conn`, which App replaces
      // once this connection's phase 2 has applied.
      for (const slot of allSubscriptionSlots) slot.reset();
      currentBounds = INVALID_BOUNDS;
      currentTileChunks = null;
      // The latch is per-connection too: a fresh socket holds nothing yet, whatever this
      // session had armed before. The next selection or drag re-arms it.
      ownBodiesArmed = false;
      const selfHex = assertHex(identity.toHexString());
      const wasReconnect = isReconnect;
      // Phase 1: resolve this device's primary identity from identity_link
      // before subscribing to any owner/player-scoped data. A linked secondary
      // device must read/write the primary account's rows, not its own.
      _conn.subscriptionBuilder()
        .onApplied(() => {
          if (isStale()) return;
          let primaryHex = selfHex;
          for (const link of _conn.db.identity_link.iter()) {
            if (link.identity.toHexString() === selfHex) {
              primaryHex = assertHex(link.primaryIdentity.toHexString());
              break;
            }
          }
          primaryIdentity = primaryHex;
          exposeIdentitiesForTests();
          setConnectPhase("loading");
          // Phase 2: subscribe to global + owner-scoped data using the
          // resolved primary identity.
          _conn.subscriptionBuilder()
            .onApplied(() => {
              if (isStale()) return;
              // The client is finally usable: stop the watchdog now, not at handshake.
              if (connectTimeoutTimer) {
                clearTimeout(connectTimeoutTimer);
                connectTimeoutTimer = null;
              }
              // The watchdog may already have given up on this attempt and booked the next
              // one. The data made it after all, so that retry would only tear down a
              // connection that works.
              if (reconnectTimer) {
                clearTimeout(reconnectTimer);
                reconnectTimer = null;
              }
              subscriptionReady = true;
              // This link is fast enough after all: the next connect starts at 15s again.
              safeLocal.removeItem(SLOW_CONNECT_KEY);
              // Reaching here is what "connected" means, but it is no longer what forgives
              // the backoff: a connection that gets this far and then dies seconds later is
              // the expensive case, not a recovery. `reconnectPlan` decides, on how long the
              // session went on to last, and this is the timestamp it decides from.
              readyAt = Date.now();
              setConnectPhase("ready");
              // Start solving in the background now that we know which account this device
              // acts as. Spawning waits on the first solve (see `spawnAsGuest`); by the time
              // a returning player touches anything it has long since finished.
              startAttestation(primaryIdentity || rawIdentity, newToken);
              if (onConnectedCb) onConnectedCb(_conn, wasReconnect);
            })
            .onError(() => failInitialSubscription("Initial data"))
            .subscribe([
              "SELECT * FROM player WHERE eliminated = false",
              // This device's own capture counts (planet_count, sun_count). They used to
              // live on `player` itself, but capture is the core game loop over hundreds of
              // thousands of planets, so rewriting them there broadcast a full row to every
              // connected client on every capture. Scoped to self for the same churn reason
              // `player_private` is: the leaderboard panel holds the whole table for anyone
              // else's number (see `setLeaderboardSubscription`), and the player card holds
              // one more row for whichever other player it is looking at.
              `SELECT * FROM player_score WHERE identity = x'${primaryHex}'`,
              // Owner-only companion row (energy, credits, unread markers, ...).
              // Scoped to self so its churn never fans out to other clients.
              `SELECT * FROM player_private WHERE identity = x'${primaryHex}'`,
              // The burst-rate meter, so the UI can say why an action stopped landing.
              // Owner-scoped for the same reason: nobody else's rate is any of our business.
              `SELECT * FROM player_action_meter WHERE identity = x'${primaryHex}'`,
              // The per-kind rate buckets (small sends), for the same reason.
              `SELECT * FROM player_rate_meter WHERE identity = x'${primaryHex}'`,
              `SELECT * FROM attack_automation WHERE owner_id = x'${primaryHex}'`,
              `SELECT * FROM upgrade_automation WHERE owner_id = x'${primaryHex}'`,
              `SELECT * FROM sun_attack_automation WHERE owner_id = x'${primaryHex}'`,
              // Base relays. Every base is already subscribed, so no endpoint join is needed.
              `SELECT * FROM base_relay_automation WHERE owner_id = x'${primaryHex}'`,
              // A link to an automation's target is drawn on the map whenever either
              // endpoint is on screen (see GameCanvas's automation-link pass), which
              // means the endpoint bodies have to outlive the viewport's own tiling.
              // These semijoins keep exactly the bodies my own automations point at —
              // and, for attack_automation, point from — cached at every zoom, without
              // widening the tile subscription itself. `target_sun_id = 0` and
              // `target_planet_id = 0` are the "unused" sentinels the two mutually
              // exclusive target columns are zeroed to, so they join nothing.
              `SELECT planet.* FROM planet JOIN attack_automation ON planet.planet_id = attack_automation.source_planet_id WHERE attack_automation.owner_id = x'${primaryHex}'`,
              `SELECT planet.* FROM planet JOIN attack_automation ON planet.planet_id = attack_automation.target_planet_id WHERE attack_automation.owner_id = x'${primaryHex}'`,
              `SELECT sun2.* FROM sun2 JOIN attack_automation ON sun2.sun_id = attack_automation.target_sun_id WHERE attack_automation.owner_id = x'${primaryHex}'`,
              `SELECT sun2.* FROM sun2 JOIN sun_attack_automation ON sun2.sun_id = sun_attack_automation.source_sun_id WHERE sun_attack_automation.owner_id = x'${primaryHex}'`,
              // Excludes black-hole relays: their `target_sun_id` holds a galaxy id, not
              // a sun id, and `black_hole` is already subscribed globally.
              `SELECT sun2.* FROM sun2 JOIN sun_attack_automation ON sun2.sun_id = sun_attack_automation.target_sun_id WHERE sun_attack_automation.owner_id = x'${primaryHex}' AND sun_attack_automation.target_black_hole = false`,
              `SELECT * FROM game_log2 WHERE player_id = x'${primaryHex}'`,
              `SELECT * FROM log_preference WHERE identity = x'${primaryHex}'`,
              "SELECT * FROM clan2",
              "SELECT * FROM clan_member2",
              // Non-aggression pacts are public diplomacy, and the map needs every pact and
              // every recent clan change to know which targets a pact puts off limits.
              "SELECT * FROM clan_nap",
              "SELECT * FROM clan_nap_hold",
              // Invites addressed to me, plus every invite my clan has sent. The join is
              // re-evaluated as `clan_member` changes, so creating or joining a clan mid-session
              // pulls in that clan's outgoing invites — a `clan_id = ...` literal baked in here
              // would be frozen at whatever clan I was in when this subscription was built,
              // which for a new account is none at all.
              `SELECT * FROM clan_invite2 WHERE to_player = x'${primaryHex}'`,
              `SELECT clan_invite2.* FROM clan_invite2 JOIN clan_member2 ON clan_invite2.clan_id = clan_member2.clan_id WHERE clan_member2.player_id = x'${primaryHex}'`,
              // Clan members who haven't spawned into the current world are
              // `eliminated = true`, so the player subscription above excludes
              // them. Pull in their player rows (username/color) so they still
              // show up in the clan overview before they re-join the world.
              "SELECT player.* FROM player JOIN clan_member2 ON player.identity = clan_member2.player_id",
              // Everyone's tech levels, because a combat or travel preview against another
              // player has to know their Defense and Velocity. `player_tech` is the narrow
              // mirror of `player_upgrade`: one row per player instead of five, which is
              // what makes holding the whole table for the whole world affordable.
              "SELECT * FROM player_tech",
              `SELECT * FROM player_unlock WHERE player_id = x'${primaryHex}'`,
              // Completed tutorial quests. Deliberately here and not derived from the planet
              // cache: that cache is a viewport window, so a client-side check would report a
              // quest as undone the moment the camera leaves the player's own planets.
              `SELECT * FROM player_quest2 WHERE player_id = x'${primaryHex}'`,
              // Rented features. One tiny row, but it gates panel UI and shows the
              // days remaining, so it is worth having before any panel is opened.
              `SELECT * FROM feature_subscription WHERE player_id = x'${primaryHex}'`,
              // Bought boosts, one row per kind. The panel mirrors the boosted CPU regen
              // from it, so it has to be here before the panel is opened, like the rent.
              `SELECT * FROM player_boost WHERE player_id = x'${primaryHex}'`,
              // Saved Command Center queries. At most ten tiny rows, and holding them here
              // rather than in the panel's own slot means the preset list is already there
              // the first time the panel opens.
              `SELECT * FROM command_preset WHERE owner_id = x'${primaryHex}'`,
              // The research queue: one row of at most RESEARCH_QUEUE_MAX bytes, shown in
              // the Tech panel the moment it opens.
              `SELECT * FROM research_queue WHERE player_id = x'${primaryHex}'`,
              // Starred bodies, for the Focus panel's Starred filter. Bounded by the
              // bodies the player holds.
              `SELECT * FROM body_star WHERE owner_id = x'${primaryHex}'`,
              // Galaxies and their black holes are global (the win objective is always
              // visible, even zoomed out).
              "SELECT * FROM galaxy",
              "SELECT * FROM black_hole",
              // One row per pair of places with a fleet moving between them, anyone's.
              // Rewritten only when a line appears or disappears, so it stays a few dozen
              // rows however busy the world is. Drawn in the galaxy-disk view.
              "SELECT * FROM galaxy_route",
              // Meteorites are global and unfiltered on purpose. Planets stream one
              // viewport chunk at a time and are dropped entirely below galaxy zoom, so a
              // meteorite would be invisible until you happened to pan over it — and it
              // is only there for an hour. A few rows per galaxy is a cheap price for
              // being able to mark every one of them on the map from anywhere.
              "SELECT * FROM meteorite2",
              // Small enough to hold whole, which is simpler than the per-tile planet
              // subscription and means a base stays visible on the map at any zoom. A
              // neutral one is the most contested thing in the world; nobody should have to
              // pan onto it to find out it is there.
              "SELECT * FROM base",
              // Emotes are short-lived and the server caps how many each player has
              // showing, so the whole table is small. Held whole for the reason bases are:
              // the body under an emote may be anywhere on the map.
              "SELECT * FROM emote",
              // Held whole for the same reason: a named body may be anywhere, and the
              // galaxy view labels every galaxy with its black hole's name.
              "SELECT * FROM body_name",
              // Two scalars naming the newest global message, which is all the unread dot
              // needs. The backlog itself streams only while the chat panel is open
              // (`setChatSubscription`).
              "SELECT * FROM chat_head",
              // Moderators (for the badge and the tools) and every active ban or mute. Both
              // are small: the owner appoints a handful of moderators, and a sanction row
              // exists only while one is in effect or until the next lift.
              "SELECT * FROM moderator",
              "SELECT * FROM sanction",
              // Warnings a moderator sent me, until I dismiss them.
              `SELECT * FROM mod_warning WHERE target = x'${primaryHex}'`,
              // Reports I filed, and, for a moderator, their copy of every open report.
              `SELECT * FROM mod_report WHERE reporter = x'${primaryHex}'`,
              `SELECT * FROM mod_report_inbox WHERE moderator = x'${primaryHex}'`,
              `SELECT clan_chat_message.* FROM clan_chat_message JOIN clan_member2 ON clan_chat_message.clan_id = clan_member2.clan_id WHERE clan_member2.player_id = x'${primaryHex}'`,
              // The caller's own clan's markers only, scoped the way clan chat is. Small:
              // each member can have CLAN_MARKER_MAX_ACTIVE_PER_PLAYER up, for an hour.
              `SELECT clan_marker.* FROM clan_marker JOIN clan_member2 ON clan_marker.clan_id = clan_member2.clan_id WHERE clan_member2.player_id = x'${primaryHex}'`,
            ]);
        })
        .onError(() => failInitialSubscription("Identity-link"))
        .subscribe([
          `SELECT * FROM identity_link WHERE identity = x'${selfHex}'`,
        ]);
    })
    .onDisconnect(() => {
      // A socket we already replaced (deliberate reconnect) closing late — its
      // close event must not touch the live connection's state.
      if (isStale()) return;
      console.warn("Disconnected from SpacetimeDB, reconnecting...");
      conn = null;
      subscriptionReady = false;
      isReconnect = true;
      setConnectPhase("offline");
      scheduleReconnect();
    })
    .onConnectError((_conn, err) => {
      if (isStale()) return;
      if (connectTimeoutTimer) {
        clearTimeout(connectTimeoutTimer);
        connectTimeoutTimer = null;
      }
      console.error("Connection error:", err);
      setConnectPhase("offline");
      if (onConnectFailedCb) onConnectFailedCb();
      // The token exchange did not hand back a socket ticket. This error names no cause:
      // the SDK raises the same "Failed to verify token" for every non-OK answer from
      // `/v1/identity/websocket-token`, so the 502 our own proxy returns while SpacetimeDB
      // restarts is indistinguishable here from a 401 for a credential that is really gone.
      // It is a reason to ASK whether the token is bad, never the answer itself.
      //
      // Retry a few times first, in case the server is only coming back up, then put the
      // question to the exchange directly (see `checkTokenRejected`).
      if (err.toString().includes("Failed to verify token")) {
        tokenRetryCount++;
        if (tokenRetryCount >= MAX_TOKEN_RETRIES) checkTokenRejected();
      }
      scheduleReconnect();
    })
    .build();
}

// Drop the stored token and tell the app to fall back to a fresh identity. Reserved for the
// one caller below that has an authentication status from the token exchange behind it. A
// timeout, a proxy 502, a failed WebSocket upgrade or any other ambiguous connection failure
// must retain the credential: none proves the token invalid, and it is the device's only way
// back into a linked account.
//
// The account behind the token is not lost by this, but the only credential for it is, so
// only an authoritative authentication rejection is entitled to revoke it.
function abandonToken() {
  safeLocal.removeItem(TOKEN_KEY);
  tokenRetryCount = 0;
  if (onTokenInvalidCb) onTokenInvalidCb();
}

// The URL the SDK exchanges a stored token at, derived the way the SDK derives it: the
// path resolved against the connection URI, with the socket scheme swapped for its HTTP
// equivalent. Same origin as the socket, so it is covered by the CSP that already has to
// allow it.
function tokenExchangeUrl(): string {
  const url = new URL("v1/identity/websocket-token", SPACETIMEDB_URL);
  url.protocol = url.protocol === "wss:" ? "https:" : "http:";
  return url.toString();
}

// Whether the exchange says this credential is finished, asked of the exchange itself.
//
// Only an authentication status counts. SpacetimeDB answers a token it cannot verify with
// 401 (a malformed one included), so that is the whole of the evidence needed to revoke;
// everything else is the infrastructure between us and it having a bad moment. A 502 from
// our own proxy while the database restarts, a 503, a redirect into a captive portal, a
// request that never completes: none of them has looked at the token, and reading any of
// them as a verdict on it costs the player their account.
//
// A successful exchange mints a short-lived socket ticket that nothing then uses. That is
// the cost of the question, and it is only asked after MAX_TOKEN_RETRIES failed connects.
async function tokenRejected(token: string): Promise<boolean> {
  try {
    const res = await fetch(tokenExchangeUrl(), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    return res.status === 401 || res.status === 403;
  } catch {
    // No answer at all is the least informative outcome there is: keep the token.
    return false;
  }
}

// Put the question to the exchange, and drop the token only if it says the credential is
// bad. Single-flight, because the failures that trigger it arrive in bursts.
//
// A "no" resets the counter rather than latching, so the client keeps retrying with the
// credential it has and asks again after the next MAX_TOKEN_RETRIES failures — for as long
// as the outage lasts, however long that is. There is no failure count at which an
// unanswered question becomes a yes.
function checkTokenRejected() {
  if (tokenProbePending) return;
  const token = safeLocal.getItem(TOKEN_KEY);
  if (!token) return;
  tokenProbePending = true;
  void tokenRejected(token).then((rejected) => {
    tokenProbePending = false;
    tokenRetryCount = 0;
    if (!rejected) return;
    // The verdict is on the token that was asked about. A login or a fresh connect may have
    // stored another one while the request was out, and that one is not in question.
    if (safeLocal.getItem(TOKEN_KEY) !== token) return;
    console.warn("Token exchange rejected the stored token; dropping it.");
    abandonToken(); // reconnect with cleared token so the user gets a fresh identity
  });
}

/** What `reconnectPlan` is given: the counters, and how the connection that just died went. */
export interface ReconnectState {
  /** When the dead connection reached `ready`, or 0 if it never did. */
  readyAt: number;
  nowMs: number;
  reconnectDelay: number;
  failedConnects: number;
}

/** The next delay, and the counters to carry into the attempt after this one. */
export interface ReconnectPlan {
  delay: number;
  reconnectDelay: number;
  failedConnects: number;
}

/**
 * How long to wait before the next attempt, and what the counters become.
 *
 * A session only forgives the backoff if it LASTED. Reaching `ready` used to be enough by
 * itself, which silently assumed a connection could only die before that point; a socket the
 * server closes for spending too much dies long after it, so the forgiveness fired on every
 * cycle and the client sat in a one-second loop re-streaming the snapshot that got it closed.
 *
 * Pure, and returning the whole next state rather than just a delay, because the sharp edge
 * here is that `readyAt` has to be CONSUMED. Left in place it latches: one healthy session
 * makes every later failure, however long afterwards, read as healthy too, and the backoff
 * never engages again. The caller clears it; this signature is what makes that testable.
 *
 * Never worse than resetting on `ready` did: a connection that never got there is counted
 * exactly as before, and one that lasted resets exactly as before. Only the short session
 * that used to reset for free now costs a step.
 */
export function reconnectPlan(state: ReconnectState): ReconnectPlan {
  const lasted = state.readyAt > 0 && state.nowMs - state.readyAt >= HEALTHY_SESSION_MS;
  const failedConnects = lasted ? 0 : state.failedConnects + 1;
  const reconnectDelay = lasted ? 1000 : state.reconnectDelay;
  const delay = failedConnects >= FAILED_CONNECTS_BEFORE_COOLDOWN
    ? Math.max(reconnectDelay, FAILED_CONNECT_DELAY)
    : reconnectDelay;
  return { delay, reconnectDelay, failedConnects };
}

function scheduleReconnect() {
  // First, before anything is consumed: several paths report the same failure (the connect
  // timeout and then `onConnectError`, or `onConnectError` and then `onDisconnect`), and
  // past this point the plan below would charge for it twice.
  if (reconnectTimer) return;
  const plan = reconnectPlan({ readyAt, nowMs: Date.now(), reconnectDelay, failedConnects });
  // Consumed, not merely read. See `reconnectPlan`.
  readyAt = 0;
  failedConnects = plan.failedConnects;
  reconnectDelay = plan.reconnectDelay;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY);
    connect();
  }, plan.delay);
}

// True when the server has created an identity_link aliasing this device to
// another (primary) account, but the current connection hasn't resolved it yet
// — i.e. the link arrived after connect (e.g. play_as_guest aliasing this device
// to an existing guest). The fix is to reconnect so the fresh connection resolves
// the primary identity in phase 1. Returns false once resolution has happened
// (primaryIdentity already points at the link target), so it can't loop.
export function needsIdentityResolve(): boolean {
  if (!conn) return false;
  const raw = rawIdentity;
  if (!raw) return false;
  // Already resolved to a non-raw primary on this connection → nothing to do.
  if (primaryIdentity && primaryIdentity !== raw) return false;
  for (const link of conn.db.identity_link.iter()) {
    if (link.identity.toHexString() === raw && link.primaryIdentity.toHexString() !== raw) {
      return true;
    }
  }
  return false;
}

// Reconnect using the currently stored token. Used after the server aliases
// this device to an existing account (guest resume / multi-device login) so the
// fresh connection re-resolves the primary identity from the identity_link table
// and re-subscribes owner-scoped data under it.
export function reconnectToResolveIdentity() {
  reconnectWithToken(safeLocal.getItem(TOKEN_KEY) || "");
}

export function reconnectWithToken(token: string) {
  safeLocal.setItem(TOKEN_KEY, token);
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  // connect() retires the current socket (bumping the generation so its late close
  // event can't touch the new connection) before building the replacement.
  isReconnect = false;
  connect();
}

// Drop the pending backoff and retry now. Not while a connection is live or still being
// built: racing a second connect against it would retire the socket we are waiting on. A
// booked retry means the attempt behind `conn` was already given up, though: a failed token
// exchange, the watchdog and a failed subscription all leave it set.
function reconnectNow() {
  if (conn && !reconnectTimer) return;
  // A tab paused for being hidden stays paused until someone looks at it. Without this a
  // network flap, which fires `online` regardless of visibility, would wake every background
  // tab and re-subscribe the world behind it.
  if (hiddenPaused && typeof document !== "undefined" && document.hidden) return;
  // Same reasoning as `pauseForHiddenTab`: the network coming back, or the player looking at
  // the tab again, is a fresh start rather than the next step of a retry ladder.
  reconnectDelay = 1000;
  failedConnects = 0;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  connect();
}

/** How long a tab may stay hidden before its socket is dropped. */
function hiddenDisconnectDelay(): number {
  // A spec cannot sit through five minutes of real time, so it shortens the wait rather
  // than faking a clock.
  if (TEST_HOOKS && typeof window !== "undefined") {
    const ms = (window as unknown as { __hiddenDisconnectMs?: number }).__hiddenDisconnectMs;
    if (typeof ms === "number") return ms;
  }
  return HIDDEN_DISCONNECT_MS;
}

/** How long a tab may stay hidden before its viewport subscriptions are released. */
function hiddenViewportReleaseDelay(): number {
  // Same reason as `hiddenDisconnectDelay`: a spec shortens the wait rather than faking a
  // clock. Read when the timer is armed, so a spec can set it after the game is up.
  if (TEST_HOOKS && typeof window !== "undefined") {
    const ms = (window as unknown as { __hiddenViewportReleaseMs?: number })
      .__hiddenViewportReleaseMs;
    if (typeof ms === "number") return ms;
  }
  return HIDDEN_VIEWPORT_RELEASE_MS;
}

/** How long the phase must stay off `ready` before `useConnectionNotice` shows anything.
 *  Past the first reconnect attempt (`reconnectDelay` starts at 1s) plus a healthy
 *  handshake and two subscription applies, so a flap that fixes itself never flashes a
 *  banner; far short of `CONNECT_TIMEOUT`, so a real outage is announced quickly. */
const CONNECTION_NOTICE_DELAY_MS = 2000;

/** Same reason and same pattern as `hiddenViewportReleaseDelay`: read when the caller's
 *  timer is armed, so a spec can shorten it after the game is up. */
export function connectionNoticeDelay(): number {
  if (TEST_HOOKS && typeof window !== "undefined") {
    const ms = (window as unknown as { __connectionNoticeMs?: number }).__connectionNoticeMs;
    if (typeof ms === "number") return ms;
  }
  return CONNECTION_NOTICE_DELAY_MS;
}

/**
 * Release the camera-driven subscriptions of a tab that has been hidden a while. Stage one of
 * the two `HIDDEN_VIEWPORT_RELEASE_MS` describes.
 *
 * These two slots and no others, because the render loop is what rebuilds them: it recomputes
 * the tile set every 500ms and `hold` diffs it, and `clusterSubscription`'s clear hook
 * invalidates `currentBounds` so the cluster path re-subscribes rather than trusting its
 * hysteresis. The panel-scoped slots are driven by a panel being open, not by the camera, so
 * releasing one here would leave it dead until the player toggled that panel.
 *
 * `currentTileChunks` is deliberately kept: it is the tile SIZE, not the tile set, so holding
 * it means coming back re-subscribes the grid that was already there instead of renumbering.
 */
function releaseViewportForHiddenTab() {
  hiddenViewportTimer = null;
  tileSubscription.clear();
  clusterSubscription.clear();
}

/**
 * Let the connection go because the tab has been hidden long enough.
 *
 * Deliberate, so unlike a dropped socket it must not schedule a reconnect: the generation
 * bump is what makes that so, exactly as in `connect()`. It retires the socket closing below
 * and any connect still in flight, so both recognise themselves as superseded and leave the
 * paused state alone. Resuming goes through the ordinary reconnect path when the tab comes
 * back, which the game screen already handles without saying anything to the player.
 */
function pauseForHiddenTab() {
  hiddenTimer = null;
  // Normally already fired, since its delay is the shorter of the two. Cleared anyway so a
  // spec that overrides only one of them cannot leave a timer running past the disconnect.
  if (hiddenViewportTimer) {
    clearTimeout(hiddenViewportTimer);
    hiddenViewportTimer = null;
  }
  if (!conn && !reconnectTimer) return;
  connectGeneration++;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  if (connectTimeoutTimer) {
    clearTimeout(connectTimeoutTimer);
    connectTimeoutTimer = null;
  }
  // Coming back is not a retry, so it starts from a clean delay rather than inheriting the
  // backoff of whatever outage happened to be underway when the tab was hidden. The failure
  // count goes with it for the same reason: it is no longer zeroed on every `ready`, so
  // without this a tab hidden during a bad patch carries that patch back with it.
  reconnectDelay = 1000;
  failedConnects = 0;
  readyAt = 0;
  try {
    conn?.disconnect();
  } catch {
    // Already closed; nothing to release.
  }
  conn = null;
  subscriptionReady = false;
  isReconnect = true;
  hiddenPaused = true;
  exposeIdentitiesForTests();
  // Attestation deliberately keeps running: it does not use the socket, it re-solves on
  // visibility itself, and tearing the widget down here would only make coming back slower.
}

// Reconnect the moment the tab is looked at again — on mobile the OS has usually killed the
// socket by then, and after a long hide we dropped it ourselves.
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      // Nothing to release on a page that has never connected, and nothing to do if the
      // countdown is already running from an earlier hide.
      if ((conn || reconnectTimer) && !hiddenTimer) {
        // Two stages, because they cost different things to undo. The viewport goes first
        // and cheaply: the render loop rebuilds it on the way back. The socket goes much
        // later, because reconnecting re-snapshots everything else as well.
        hiddenViewportTimer = setTimeout(
          releaseViewportForHiddenTab, hiddenViewportReleaseDelay(),
        );
        hiddenTimer = setTimeout(pauseForHiddenTab, hiddenDisconnectDelay());
      }
      return;
    }
    if (hiddenTimer) {
      clearTimeout(hiddenTimer);
      hiddenTimer = null;
    }
    if (hiddenViewportTimer) {
      clearTimeout(hiddenViewportTimer);
      hiddenViewportTimer = null;
    }
    hiddenPaused = false;
    reconnectNow();
  });
}

// A lost network is the usual reason the socket died, and the backoff doubles
// on every failed retry while it is down — after a two-minute outage the next
// attempt is up to 30s away. The browser knows the moment the network is back,
// so retry then instead of waiting out a delay that was set while offline.
if (typeof window !== "undefined") {
  window.addEventListener("online", reconnectNow);
}

/** The slice of a connection `SubscriptionSlot` uses; narrow so a test can supply a fake. */
export interface SubscriptionSource {
  subscriptionBuilder(): SubscriptionSourceBuilder;
}
interface SubscriptionSourceBuilder {
  onApplied(cb: () => void): SubscriptionSourceBuilder;
  onError(cb: (ctx: { event?: unknown }) => void): SubscriptionSourceBuilder;
  subscribe(queries: string[]): unknown;
}

/**
 * One independently swappable subscription: a live handle plus the memo of what shape it
 * holds, so a caller can ask for the same rows repeatedly without paying for a snapshot.
 *
 * The swap keeps the old subscription alive until the replacement has applied, which is
 * what stops the world flickering empty for a frame mid-pan.
 *
 * The handle and the memo are one object on purpose. They were separate variables per
 * call site, and three of the four error paths dropped the handle while keeping the memo:
 * the next call for the same shape then matched the memo, returned early, and never
 * re-subscribed, leaving that slot dead for the rest of the session. Selected attack
 * sources silently stopped being launchable and the black-hole collapse gate counted a
 * partial sun cache. Losing the subscription and forgetting the memo now happen in the
 * same place and cannot drift apart.
 */
export class SubscriptionSlot {
  private handle: { unsubscribe(): void } | null = null;
  /** The query shape currently held; "" when nothing is subscribed. */
  private signature = "";

  private readonly label: string;
  /** Clears any caller-side state derived from these rows (see the chunk slot, whose
   *  viewport-coverage hysteresis would otherwise keep vouching for rows that are no
   *  longer streaming). */
  private readonly onLost?: () => void;

  /** The live connection, or null when there is none. The module's own `conn` unless a
   *  test substitutes one. */
  private readonly source: () => SubscriptionSource | null;

  constructor(label: string, onLost?: () => void, source: () => SubscriptionSource | null = () => conn) {
    this.label = label;
    this.onLost = onLost;
    this.source = source;
  }

  /** Forget everything without unsubscribing. For reconnects, where the old connection
   *  (and every subscription on it) is already gone. */
  reset() {
    this.handle = null;
    this.signature = "";
  }

  /** Release the subscription without opening a replacement. The rows go with it, so the
   *  caller-side state derived from them does too. */
  clear() {
    if (this.handle) {
      try { this.handle.unsubscribe(); } catch { /* ignore */ }
      this.handle = null;
      this.onLost?.();
    }
    this.signature = "";
  }

  /**
   * Hold exactly `queries`, or nothing if the list is empty. `signature` identifies the
   * shape: an unchanged one is a no-op, so callers can call this every frame.
   *
   * An empty list clears rather than subscribing — an empty subscription is still a
   * subscription, just one that matches no rows.
   */
  swap(signature: string, queries: string[]) {
    const conn = this.source();
    if (!conn) return;
    if (queries.length === 0) {
      this.clear();
      return;
    }
    if (signature === this.signature) return;
    this.signature = signature;

    const old = this.handle;
    const releaseOld = () => {
      if (old) {
        try { old.unsubscribe(); } catch { /* ignore */ }
      }
    };
    // Only the subscription the slot still holds may reset it. A superseded one erroring
    // late must not clear the bookkeeping of its replacement, or the next swap would open
    // a third subscription and leave the live one unreleased.
    const handle: { unsubscribe(): void } = conn.subscriptionBuilder()
      .onApplied(releaseOld)
      .onError((ctx) => {
        console.warn(`${this.label} subscription error:`, ctx.event);
        releaseOld();
        if (this.handle !== handle) return;
        this.handle = null;
        this.signature = "";
        this.onLost?.();
      })
      .subscribe(queries) as { unsubscribe(): void };
    this.handle = handle;
  }
}

/**
 * A set of independently-held subscriptions, keyed by name.
 *
 * Where `SubscriptionSlot` replaces its whole subscription whenever the shape changes,
 * this diffs: a key already held keeps the subscription it has, a new key gets one, and a
 * key that has gone away loses its. That is the entire point for the viewport, where
 * "the shape changed" used to mean the server resent every planet in the region even
 * though the camera had moved by one tile.
 *
 * Eviction safety rests on two things. Additions are issued before removals, so a row on a
 * boundary is covered by its new key before its old one goes; and the SpacetimeDB cache is
 * reference-counted across subscriptions, so a row two live keys both match survives one of
 * them being dropped.
 */
export class TiledSubscription {
  private readonly handles = new Map<string, { unsubscribe(): void }>();
  private readonly label: string;
  /** As in `SubscriptionSlot`. */
  private readonly source: () => SubscriptionSource | null;

  constructor(label: string, source: () => SubscriptionSource | null = () => conn) {
    this.label = label;
    this.source = source;
  }

  /** Forget everything without unsubscribing. For reconnects; see `SubscriptionSlot.reset`. */
  reset() {
    this.handles.clear();
  }

  /** Release every subscription. */
  clear() {
    for (const handle of this.handles.values()) {
      try { handle.unsubscribe(); } catch { /* ignore */ }
    }
    this.handles.clear();
    this.publishForTests();
  }

  /**
   * Hold exactly the given keys, each with its own subscription over `queriesFor(key)`.
   *
   * Idempotent, so callers can call it every frame: a key set that has not changed issues
   * no traffic at all. This is what replaces the old coverage-hysteresis check — the diff
   * being empty IS the hysteresis, and it needs no separate record of what the camera was
   * doing last time.
   */
  hold(keys: string[], queriesFor: (key: string) => string[]) {
    const conn = this.source();
    if (!conn) return;
    const wanted = new Set(keys);

    // Additions first, so nothing is briefly uncovered on a boundary.
    for (const key of wanted) {
      if (this.handles.has(key)) continue;
      const handle: { unsubscribe(): void } = conn.subscriptionBuilder()
        .onError((ctx) => {
          console.warn(`${this.label} subscription error (${key}):`, ctx.event);
          // Drop it so the next update re-subscribes. Leaving a dead handle in the map
          // would make this tile permanently absent while the map claimed to cover it. Only
          // if the key still holds this one: a tile panned away from and back to has a new
          // subscription, which the old one's late error must not orphan.
          if (this.handles.get(key) === handle) this.handles.delete(key);
        })
        .subscribe(queriesFor(key)) as { unsubscribe(): void };
      this.handles.set(key, handle);
    }

    for (const [key, handle] of [...this.handles]) {
      if (wanted.has(key)) continue;
      try { handle.unsubscribe(); } catch { /* ignore */ }
      this.handles.delete(key);
    }
    this.publishForTests();
  }

  /**
   * Expose the live key set, so a spec can watch a pan reuse tiles rather than infer it
   * from bytes on the wire. Same TEST_HOOKS gate as `__spacetimeDbConn`.
   */
  private publishForTests() {
    if (!TEST_HOOKS || typeof window === "undefined") return;
    (window as unknown as Record<string, string[]>)[`__${this.label.toLowerCase()}Keys`] =
      [...this.handles.keys()];
  }
}

// The slots. Each is independent so it survives the others' churn — in particular the
// viewport's, which the others must outlive.
//
// The planet-streaming viewport, one subscription per tile (see `updateChunkSubscriptions`).
const tileSubscription = new TiledSubscription("Tile");
// The galaxy-cluster viewport, which stays a single box: it streams only suns and
// sun-swarms, ~150 rows per galaxy, so there is nothing to gain by splitting it. Losing it
// also invalidates the coverage hysteresis: `currentBounds` would otherwise keep reporting
// that the viewport is covered by rows that stopped streaming.
const clusterSubscription = new SubscriptionSlot("Cluster", () => { currentBounds = INVALID_BOUNDS; });
// The player's own planets and suns, kept in cache regardless of the viewport once a
// selection or drag first arms it (see `updatePinnedSubscriptions`), so an off-screen
// attack source stays launchable. Split from the alliance/dial-target queries below
// because it is the big, stable one: every selection and drag toggle used to re-swap it
// along with them, which cost the player's whole empire on every toggle even though the
// shape never actually changed. Latched instead — see `ownBodiesArmed`.
const ownBodiesSubscription = new SubscriptionSlot("Own bodies");
// The OTHER alliance members' suns a tech bonus can be granted by (self is already covered
// by `ownBodiesSubscription`). Re-keyed only when clan membership changes, so this also
// stops re-swapping on a selection toggle.
const allianceSunSubscription = new SubscriptionSlot("Alliance sun");
// The attack dial's current target: one position box of suns friendly to whoever owns it.
// Genuinely volatile — it changes with the dial, not with the (latched) selection — so
// unlike the two above this one keeps swapping freely; it is cheap enough to.
const dialTargetSubscription = new SubscriptionSlot("Dial target");
// Whether `ownBodiesSubscription` (and `allianceSunSubscription`) have ever been armed
// this connection. Latched rather than tracked live off "is anything selected right now":
// that is the entire point of the split (see `updatePinnedSubscriptions`) — a selection
// that empties and refills must not re-subscribe the player's whole empire each time. Reset
// to false alongside the other subscription state on reconnect.
let ownBodiesArmed = false;
// Every sun of one galaxy, while its black-hole menu is open (see
// `updateGalaxySunSubscription`), so the collapse gate counts the galaxy and not the
// viewport.
const galaxySunSubscription = new SubscriptionSlot("Galaxy sun");
// The player's whole empire plus anything inbound at it, while the Command Center panel
// is open (see `setCommandCenterSubscription`).
const commandCenterSubscription = new SubscriptionSlot("Command Center");
// The player's whole empire, their outgoing swarms and anything inbound at them (plus the
// owners of every one of those targets, to classify each), while the Focus panel is open
// (see `setFocusSubscription`).
const focusSubscription = new SubscriptionSlot("Focus");
// Every player's lifetime energy, while the leaderboard panel is open (see
// `setLeaderboardSubscription`).
const leaderboardSubscription = new SubscriptionSlot("Leaderboard");
// The global chat backlog, while the chat panel is open (see `setChatSubscription`).
const chatSubscription = new SubscriptionSlot("Chat");
// The moderation log and open proposals, while the moderation panel is open (see
// `setModerationSubscription`).
const moderationSubscription = new SubscriptionSlot("Moderation");
// Clanmates' automation rows and their endpoint bodies, so their links draw at every
// zoom too (see `updateClanAutomationSubscription`). My own rows and endpoints come
// from the always-on phase-2 queries; this is the clan-scoped remainder.
const clanAutomationSubscription = new SubscriptionSlot("Clan automation");
// The one other player's capture counts the player card is currently showing (see
// `updateViewedPlayerScoreSubscription`). The always-on phase-2 query already covers this
// device's own row; this is only ever the remainder for somebody else's.
const viewedPlayerScoreSubscription = new SubscriptionSlot("Viewed player score");

const allSubscriptionSlots = [
  tileSubscription,
  clusterSubscription,
  ownBodiesSubscription,
  allianceSunSubscription,
  dialTargetSubscription,
  galaxySunSubscription,
  commandCenterSubscription,
  focusSubscription,
  leaderboardSubscription,
  chatSubscription,
  moderationSubscription,
  clanAutomationSubscription,
  viewedPlayerScoreSubscription,
];

/**
 * The queries that pin the player's own planets and suns, once armed (see
 * `updatePinnedSubscriptions`), and the constant signature identifying that shape.
 *
 * Owner-scoped rather than per-id, and that is the whole point. This used to name every
 * selected planet (`planet_id = a OR planet_id = b OR ...`), which grew with the
 * selection and past roughly 800 bodies crossed SpacetimeDB's maximum query length: the
 * server refused the whole subscription, and the next time the camera moved every selected
 * body left the cache and was pruned from the selection. A player who selected 967 planets
 * sent from 121.
 *
 * One query per owner covers any number of bodies in constant text, which is what makes the
 * signature constant too — it says nothing about WHICH bodies are selected, only that
 * something is (see `updatePinnedSubscriptions` for why "is" is itself latched rather than
 * live).
 *
 * Pure and exported for `db.pinned.test.ts`.
 */
export function buildOwnBodiesQueries(myHex: string): { signature: string; queries: string[] } {
  if (myHex === "") return { signature: "", queries: [] };
  return {
    signature: "self",
    queries: [
      `SELECT * FROM planet WHERE owner_key = x'${myHex}'`,
      `SELECT * FROM sun2 WHERE owner_key = x'${myHex}'`,
    ],
  };
}

/**
 * The queries that pin the OTHER members of the player's alliance's suns, and the
 * signature identifying that shape.
 *
 * Self is deliberately excluded: `buildOwnBodiesQueries` already covers the player's own
 * suns permanently once armed, and including self here too would hold the same rows
 * twice for no reason. A tech bonus is granted by any sun OR BASE the player's clan holds
 * (`friendlyInfluenceForOwner`), and `MAX_CLAN_MEMBERS` bounds this at ten other owners. A
 * base needs no equivalent pin: `base` is subscribed whole and unconditionally at connect
 * time, so an ally's base is never missed the way an off-screen ally sun would be without
 * this.
 *
 * The signature is the sorted, de-duplicated, self-excluded owner set, so this only
 * re-subscribes when clan membership actually changes — never on a selection or drag
 * toggle, which is the point of splitting it out of the old combined pin.
 *
 * Pure and exported for `db.pinned.test.ts`.
 */
export function buildAllianceSunQuery(
  myHex: string,
  allianceHexes: string[],
): { signature: string; queries: string[] } {
  const others = [...new Set(allianceHexes)].filter((hex) => hex !== "" && hex !== myHex).sort();
  if (others.length === 0) return { signature: "", queries: [] };
  return {
    signature: others.join(","),
    queries: [`SELECT * FROM sun2 WHERE ${others.map((hex) => `owner_key = x'${hex}'`).join(" OR ")}`],
  };
}

/**
 * The query that pins the attack dial's current target — one position box of suns
 * friendly to whoever owns it — and the signature identifying that shape.
 *
 * The target can belong to anybody, and what its defended garrison quotes is the suns
 * friendly to ITS owner, so no owner-scoped query would find them; a position box is the
 * only shape that works. The bounding box of the radius, not the circle: `nearFriendlySun`
 * still applies the circular test, so the corners cost a few extra rows and change no
 * answer.
 *
 * Unlike the two queries above, this one is genuinely volatile — it moves with the dial,
 * not with the (latched) selection — so it is left free to swap on every change; a single
 * small box is cheap enough to re-subscribe often.
 *
 * Pure and exported for `db.pinned.test.ts`.
 */
export function buildDialTargetQuery(
  targetArea: { x: number; y: number } | null,
): { signature: string; queries: string[] } {
  if (!targetArea) return { signature: "", queries: [] };
  const { x, y } = targetArea;
  return {
    signature: `${x},${y}`,
    queries: [
      `SELECT * FROM sun2 WHERE position_x >= ${x - SUN_RADIUS} AND position_x <= ${x + SUN_RADIUS}`
      + ` AND position_y >= ${y - SUN_RADIUS} AND position_y <= ${y + SUN_RADIUS}`,
    ],
  };
}

/** The pin's current query shape, for the e2e suite. Same TEST_HOOKS gate as
 *  `__spacetimeDbConn`; a spec reads it to tell "the pin holds this" from "the pin is dead".
 *  Fed by `ownBodiesSubscription`'s signature alone: once armed it is a constant non-empty
 *  string for the rest of the connection (see `updatePinnedSubscriptions`), which is
 *  exactly "is a selection pin active" — the alliance and dial-target signatures answer
 *  narrower questions nothing outside this module needs to ask. */
function publishPinnedSignatureForTests(signature: string) {
  if (!TEST_HOOKS || typeof window === "undefined") return;
  (window as unknown as Record<string, string>).__pinnedSignature = signature;
}

/**
 * Keep the player's own planets and suns, their alliance's suns, and the attack dial's
 * target subscribed regardless of the viewport, so a selected attack source stays in the
 * local cache after the camera pans away from it. Without this, an out-of-view source
 * planet is evicted, its selection entry is pruned as "stale", and no attack can be
 * launched from it.
 *
 * Three independent slots, not one. They used to be a single combined subscription, and
 * every toggle of `active` — a selection or drag starting or ending — re-signed and
 * re-swapped the WHOLE thing, because `SubscriptionSlot.swap` replaces its entire query
 * list on any signature change. That cost the player's whole empire (and their alliance's
 * suns) on every toggle, even though the shape never actually changed: `active` only ever
 * chose between "nothing" and the one constant shape `buildOwnBodiesQueries` always
 * builds.
 *
 * So `active` now only decides whether to ARM `ownBodiesSubscription` and
 * `allianceSunSubscription` for the first time this connection (`ownBodiesArmed`); once
 * armed, both stay subscribed for the rest of the session regardless of later selection
 * changes — the rows are the player's own (or their allies'), and are wanted again within
 * seconds. `dialTargetSubscription` is the one genuinely volatile piece, so it alone keeps
 * swapping freely with `targetArea`.
 *
 * Call whenever the selection, the alliance or the dial target changes. Every slot no-ops
 * on an unchanged shape, so calling this on every render is fine.
 */
export function updatePinnedSubscriptions(
  active: boolean,
  allianceHexes: string[],
  targetArea: { x: number; y: number } | null = null,
) {
  // Every query is owner-scoped, and the identity resolves only after phase 1. Bail rather
  // than subscribe to somebody else's empire; the next selection change calls this again.
  // Same guard, for the same reason, as `setCommandCenterSubscription`.
  if (!primaryIdentity) {
    ownBodiesSubscription.swap("", []);
    allianceSunSubscription.swap("", []);
    dialTargetSubscription.swap("", []);
    publishPinnedSignatureForTests("");
    return;
  }
  const myHex = assertHex(primaryIdentity);

  if (active && !ownBodiesArmed) ownBodiesArmed = true;

  if (ownBodiesArmed) {
    const own = buildOwnBodiesQueries(myHex);
    ownBodiesSubscription.swap(own.signature, own.queries);
    const alliance = buildAllianceSunQuery(myHex, allianceHexes);
    allianceSunSubscription.swap(alliance.signature, alliance.queries);
    publishPinnedSignatureForTests(own.signature);
  } else {
    publishPinnedSignatureForTests("");
  }

  const dial = buildDialTargetQuery(targetArea);
  dialTargetSubscription.swap(dial.signature, dial.queries);
}

/**
 * Keep every sun of one galaxy subscribed, or pass null to release.
 *
 * Needed by the black-hole collapse gate. Suns are normally only cached for the current
 * viewport (see the chunk query in `updateChunkSubscriptions`), so a player zoomed in on
 * the galaxy core has just the nearby handful — counting those would badly under-report
 * how many suns the galaxy has and let the collapse button light up when the server
 * would reject it. Subscribing the whole galaxy while the menu is open fixes the count.
 *
 * Cheap: suns are rare (server SUN_DENSITY_FACTOR = 0.04), so a galaxy is on the order
 * of 150 rows.
 */
export function updateGalaxySunSubscription(galaxyId: bigint | null) {
  galaxySunSubscription.swap(
    galaxyId === null ? "" : `g:${galaxyId}`,
    galaxyId === null ? [] : [`SELECT * FROM sun2 WHERE galaxy_id = ${galaxyId}`],
  );
}

/**
 * Keep the currently-viewed player's `player_score` row subscribed, so the player card can
 * show their planet and sun counts. Pass null to release.
 *
 * Never subscribes for this device's own identity: the always-on phase-2 query already
 * holds that row for the whole session, and a second subscription over the same row would
 * pay for a snapshot the client already has.
 */
export function updateViewedPlayerScoreSubscription(identityHex: string | null) {
  const self = getConnectedIdentity();
  const target = identityHex && identityHex !== self ? identityHex : null;
  viewedPlayerScoreSubscription.swap(
    target === null ? "" : `p:${target}`,
    target === null ? [] : [`SELECT * FROM player_score WHERE identity = x'${target}'`],
  );
}

/**
 * Keep clanmates' attack automations, and every body they point at, subscribed
 * regardless of the viewport — the same reasoning as the endpoint semijoins on the
 * player's own automations in the phase-2 set, just clan-scoped instead of self-scoped
 * because a two-hop "automation -> owner -> my clan" join cannot be expressed without
 * the clan id as a literal.
 *
 * Pass every OTHER member of the player's clan (self excluded: the player's own rows
 * are already covered), or an empty list to release. `MAX_CLAN_MEMBERS` is small (10),
 * so this is at most a handful of `owner_id = ... OR ...` queries. `upgrade_automation`
 * is deliberately not mirrored here: its ring is drawn on the automating body itself,
 * and nobody needs to see a clanmate's.
 */
export function updateClanAutomationSubscription(memberHexes: string[]) {
  const keys = [...new Set(memberHexes)].sort();
  if (keys.length === 0) {
    clanAutomationSubscription.clear();
    return;
  }
  const ownerIn = (column: string) => keys.map((hex) => `${column} = x'${hex}'`).join(" OR ");
  clanAutomationSubscription.swap(`clan:${keys.join(",")}`, [
    `SELECT * FROM attack_automation WHERE ${ownerIn("owner_id")}`,
    `SELECT * FROM sun_attack_automation WHERE ${ownerIn("owner_id")}`,
    `SELECT * FROM base_relay_automation WHERE ${ownerIn("owner_id")}`,
    `SELECT planet.* FROM planet JOIN attack_automation ON planet.planet_id = attack_automation.source_planet_id WHERE ${ownerIn("attack_automation.owner_id")}`,
    `SELECT planet.* FROM planet JOIN attack_automation ON planet.planet_id = attack_automation.target_planet_id WHERE ${ownerIn("attack_automation.owner_id")}`,
    `SELECT sun2.* FROM sun2 JOIN attack_automation ON sun2.sun_id = attack_automation.target_sun_id WHERE ${ownerIn("attack_automation.owner_id")}`,
    `SELECT sun2.* FROM sun2 JOIN sun_attack_automation ON sun2.sun_id = sun_attack_automation.source_sun_id WHERE ${ownerIn("sun_attack_automation.owner_id")}`,
    `SELECT sun2.* FROM sun2 JOIN sun_attack_automation ON sun2.sun_id = sun_attack_automation.target_sun_id WHERE (${ownerIn("sun_attack_automation.owner_id")}) AND sun_attack_automation.target_black_hole = false`,
  ]);
}

/**
 * Subscribe to everything the Command Center needs, for as long as its panel is open.
 *
 * The panel counts matches across the player's WHOLE empire, but planets and suns are
 * normally streamed per viewport (see `updateChunkSubscriptions`), so off-screen bodies
 * are simply not in the cache. These owner-scoped queries fill that gap. They are opened
 * on panel open and dropped on close, so only a player actually using the feature pays
 * for the rows.
 *
 * The two swarm queries are semi-joins in the same shape as the clan-chat subscription,
 * and are what makes the "under attack" filter possible without a denormalised column.
 */
export function setCommandCenterSubscription(enabled: boolean, allSuns = false) {
  // The panel can render before phase 1 has resolved the primary identity, and every
  // query below is scoped to it. Bail rather than let `assertHex` throw; the panel calls
  // this again on its next render, by which point the identity is in place.
  if (!enabled || !primaryIdentity) {
    commandCenterSubscription.swap("", []);
    return;
  }

  const hex = assertHex(primaryIdentity);
  commandCenterSubscription.swap(allSuns ? "empire+suns" : "empire", [
    `SELECT * FROM planet WHERE owner_key = x'${hex}'`,
    // The black-hole subject needs every sun, not just the player's: the
    // collapse gate is a percentage of a galaxy's TOTAL suns. Suns are rare
    // (~150 per galaxy), and the cluster-zoom path already subscribes the whole
    // table, so this is a cost the client is known to bear.
    allSuns ? "SELECT * FROM sun2" : `SELECT * FROM sun2 WHERE owner_key = x'${hex}'`,
    `SELECT swarm.* FROM swarm JOIN planet ON swarm.target_planet_id = planet.planet_id WHERE planet.owner_key = x'${hex}'`,
    `SELECT sun_swarm2.* FROM sun_swarm2 JOIN sun2 ON sun_swarm2.target_sun_id = sun2.sun_id WHERE sun2.owner_key = x'${hex}'`,
  ]);
}

/**
 * Subscribe to everything the Focus panel needs, for as long as it is open.
 *
 * Swarms are otherwise only streamed per viewport (see `bodyQueriesForBox`), so a swarm
 * whose source and target are both off-screen is simply not in the cache. This fills that
 * gap the same way `setCommandCenterSubscription` does for bodies, and adds the swarm
 * rows themselves plus, for the player's own planet- and sun-bound launches, the target
 * body's row — needed to read who owns it and so tell an attack from a reinforcement
 * (`classifyMovement`). A base or a comet needs no matching query: both tables are already
 * subscribed whole (see the phase-2 subscription list), so the target row is always cached.
 *
 * `target_sun_id` on `sun_swarm2` carries a galaxy id instead of a sun id when
 * `target_black_hole` is set (see the field's comment on the table), so every join against
 * `sun2` on that column excludes it — a black hole's owner comes from the `black_hole`
 * table instead, which is already subscribed unconditionally.
 */
export function setFocusSubscription(enabled: boolean) {
  if (!enabled || !primaryIdentity) {
    focusSubscription.swap("", []);
    return;
  }

  const hex = assertHex(primaryIdentity);
  focusSubscription.swap("focus", [
    `SELECT * FROM planet WHERE owner_key = x'${hex}'`,
    `SELECT * FROM sun2 WHERE owner_key = x'${hex}'`,
    // The player's own launches, whichever tier.
    `SELECT * FROM swarm WHERE owner_id = x'${hex}'`,
    `SELECT * FROM sun_swarm2 WHERE owner_id = x'${hex}'`,
    // Anything landing on a body the player owns.
    `SELECT swarm.* FROM swarm JOIN planet ON swarm.target_planet_id = planet.planet_id WHERE planet.owner_key = x'${hex}'`,
    `SELECT swarm.* FROM swarm JOIN sun2 ON swarm.target_sun_id = sun2.sun_id WHERE sun2.owner_key = x'${hex}'`,
    `SELECT sun_swarm2.* FROM sun_swarm2 JOIN sun2 ON sun_swarm2.target_sun_id = sun2.sun_id WHERE sun2.owner_key = x'${hex}' AND sun_swarm2.target_black_hole = false`,
    // Same, for a base or a comet: unlike `planet` and `sun2`, both tables are already
    // subscribed whole elsewhere, so no matching "target body's row" query is needed below.
    `SELECT swarm.* FROM swarm JOIN base ON swarm.target_base_id = base.base_id WHERE base.owner_key = x'${hex}'`,
    `SELECT swarm.* FROM swarm JOIN meteorite2 ON swarm.target_meteorite_id = meteorite2.meteorite_id WHERE meteorite2.owner_key = x'${hex}'`,
    // The target body's row for each of the player's own launches, so its owner can be
    // read back to classify the launch.
    `SELECT planet.* FROM planet JOIN swarm ON planet.planet_id = swarm.target_planet_id WHERE swarm.owner_id = x'${hex}'`,
    `SELECT sun2.* FROM sun2 JOIN swarm ON sun2.sun_id = swarm.target_sun_id WHERE swarm.owner_id = x'${hex}'`,
    `SELECT sun2.* FROM sun2 JOIN sun_swarm2 ON sun2.sun_id = sun_swarm2.target_sun_id WHERE sun_swarm2.owner_id = x'${hex}' AND sun_swarm2.target_black_hole = false`,
  ]);
}

/**
 * Subscribe to every player's lifetime energy, for as long as the leaderboard panel is
 * open.
 *
 * `player_score` is the one table a client subscribes to in full without a viewport or
 * owner scope, because ranking is inherently a question about everybody. It is also the
 * table the sun payout writes every 60 s per sun owner, which is exactly why the rows
 * were moved off `player`: holding them all the time would put that churn back on every
 * client, and nothing outside this panel reads the number.
 *
 * Unsubscribing does evict: the server answers an unsubscribe with the rows the client no
 * longer covers and the SDK applies them as deletes, against a reference-counted cache, so
 * a row another live subscription still holds survives and one held only here goes away.
 * Nothing read here can go stale behind the panel's back, and nothing outside it reads
 * these rows anyway.
 */
export function setLeaderboardSubscription(enabled: boolean) {
  leaderboardSubscription.swap(
    enabled ? "scores" : "",
    enabled ? ["SELECT * FROM player_score"] : [],
  );
}

/**
 * Subscribe to the global chat backlog, for as long as the chat panel is open.
 *
 * A hundred messages of two strings each is not much, but it was held for the whole
 * session by every client to answer one question when the panel was shut: is there
 * anything unread? `chat_head` answers that in two scalars and stays subscribed always
 * (see the phase-2 set), so the backlog itself only needs to be here.
 *
 * Clan chat is deliberately NOT moved: its semijoin already scopes it to one clan, so it
 * is a handful of rows rather than the whole world's.
 *
 * Unsubscribing evicts, so the panel renders empty for the moment before the rows land —
 * the same behaviour the leaderboard panel already has.
 */
export function setChatSubscription(enabled: boolean) {
  chatSubscription.swap(
    enabled ? "chat" : "",
    enabled ? ["SELECT * FROM chat_message"] : [],
  );
}

/**
 * Subscribe to the moderation log and the open proposals while the moderation panel is
 * open. The log only grows, so nobody holds it for the whole session.
 */
export function setModerationSubscription(enabled: boolean) {
  moderationSubscription.swap(
    enabled ? "moderation" : "",
    enabled ? ["SELECT * FROM mod_action", "SELECT * FROM mod_proposal"] : [],
  );
}

/**
 * The queries that stream one grid-unit box of the planet-scale world: always planets and
 * sun-swarms, and `swarm` only when `includeSwarms` says the renderer will actually draw
 * them at the current zoom/map mode.
 *
 * `swarm` is the highest-churn table in the module — a row is inserted on launch and
 * deleted on arrival — and the default map does not draw planet swarms at all below
 * `ZOOMED_OUT_GRID_THRESHOLD` (see `GameCanvas`'s `isZoomedOut`); the strategic and
 * logistics maps draw them at every zoom instead, for the attack/supply lines and the
 * under-attack blink. Between the cluster threshold and that grid threshold, in the
 * default map, every launch and arrival in a tile used to stream to a client drawing none
 * of it. `sun_swarm2` is left unconditional: it is drawn at every zoom regardless of map
 * mode, and it is two orders of magnitude smaller than `swarm` besides.
 */
function bodyQueriesForBox(
  minX: number, maxX: number, minY: number, maxY: number, includeSwarms: boolean,
): string[] {
  const queries = [
    `SELECT * FROM planet WHERE position_x >= ${minX} AND position_x < ${maxX} AND position_y >= ${minY} AND position_y < ${maxY}`,
  ];
  if (includeSwarms) {
    // Both endpoints of a swarm, because it is drawn as a line: it has to arrive whether
    // its source or its target is the part that is on screen.
    queries.push(
      `SELECT * FROM swarm WHERE source_x >= ${minX} AND source_x < ${maxX} AND source_y >= ${minY} AND source_y < ${maxY}`,
      `SELECT * FROM swarm WHERE target_x >= ${minX} AND target_x < ${maxX} AND target_y >= ${minY} AND target_y < ${maxY}`,
    );
  }
  queries.push(
    `SELECT * FROM sun2 WHERE position_x >= ${minX} AND position_x < ${maxX} AND position_y >= ${minY} AND position_y < ${maxY}`,
    `SELECT * FROM sun_swarm2 WHERE source_x >= ${minX} AND source_x < ${maxX} AND source_y >= ${minY} AND source_y < ${maxY}`,
    `SELECT * FROM sun_swarm2 WHERE target_x >= ${minX} AND target_x < ${maxX} AND target_y >= ${minY} AND target_y < ${maxY}`,
  );
  return queries;
}

/**
 * Update viewport subscriptions from the current camera.
 * Call this from the render loop when the camera changes.
 *
 * `includeSwarms` is whether the renderer will actually draw planet swarms at the current
 * zoom/map mode — see `bodyQueriesForBox`. It is baked into every tile's key, not just
 * checked when a tile is first subscribed: `TiledSubscription.hold` only calls
 * `queriesFor` for a NEWLY held key, so a tile already subscribed under the old value
 * would otherwise keep its stale query shape forever after a map-mode switch that left the
 * tile set itself unchanged. Baking it into the key makes that switch a key change too, so
 * every held tile re-subscribes under the new shape exactly once.
 */
export function updateChunkSubscriptions(
  camX: number,
  camY: number,
  viewWidth: number,
  viewHeight: number,
  zoom: number,
  includeSwarms: boolean,
) {
  // `subscriptionReady` as well as a live connection: the viewport is by far the largest
  // thing a client asks for, and asking for it on a socket whose own bootstrap has not
  // applied yet means paying for a region on a connection that may never become usable.
  // Safe to skip rather than defer because the render loop calls this every 500ms, so the
  // first call after the connection is ready puts the tiles up.
  if (!conn || !subscriptionReady) return;

  // Galaxy-disk view: every galaxy is one filled disk, drawn from `galaxy` and `black_hole`,
  // which are globally subscribed. Nothing else is on screen, so nothing else needs to be
  // streamed. Invalidating the bounds is what makes zooming back in re-subscribe rather
  // than reuse a region that no longer has any rows behind it.
  if (zoom < GALAXY_DISK_ZOOM) {
    tileSubscription.clear();
    clusterSubscription.clear();
    currentBounds = INVALID_BOUNDS;
    currentTileChunks = null;
    return;
  }

  // Galaxy-cluster view: the player is looking at whole galaxies at once. Planets are far
  // too numerous (and sub-pixel) to be worth streaming here, so we subscribe only to suns
  // and sun-swarms. Galaxies and black holes are already globally subscribed.
  //
  // Bounded by viewport at CLUSTER_CHUNK_SIZE rather than fetching the whole table: a world
  // holds ~137 suns per galaxy and grows a galaxy at a time, so `SELECT * FROM sun2` streams
  // steadily more of what is off-screen as the world fills. The cluster chunk is ~one galaxy
  // of empty space, and the buffer scales with the viewport, so panning still rarely
  // re-subscribes.
  //
  // This must never become what the black-hole collapse gate counts. `countGalaxySunControl`
  // sees only cached rows, so a clipped galaxy under-reports its sun total and opens the gate
  // early. Both callers pin their own full-galaxy subscription — `PlanetMenus` through
  // `updateGalaxySunSubscription`, the Command Center through its `allSuns` handle — and
  // "a partial sun cache can open the collapse gate early" in gameLogic.test.ts pins why.
  if (zoom < GALAXY_VIEW_ZOOM) {
    const cluster = computeChunkBounds(camX, camY, viewWidth, viewHeight, zoom, CLUSTER_CHUNK_SIZE);
    if (currentBounds.valid && currentBounds.sunOnly &&
        boundsCoverViewport(currentBounds, camX, camY, viewWidth, viewHeight, zoom, CLUSTER_CHUNK_SIZE)) {
      return;
    }
    const cMinX = assertInt(cluster.minCX * CLUSTER_CHUNK_SIZE);
    const cMaxX = assertInt((cluster.maxCX + 1) * CLUSTER_CHUNK_SIZE);
    const cMinY = assertInt(cluster.minCY * CLUSTER_CHUNK_SIZE);
    const cMaxY = assertInt((cluster.maxCY + 1) * CLUSTER_CHUNK_SIZE);
    clusterSubscription.swap(`cluster:${cMinX},${cMinY},${cMaxX},${cMaxY}`, [
      `SELECT * FROM sun2 WHERE position_x >= ${cMinX} AND position_x < ${cMaxX} AND position_y >= ${cMinY} AND position_y < ${cMaxY}`,
      // Both endpoints, mirroring the planet-scale path: a swarm is drawn as a line, so it
      // has to arrive whether its source or its target is the part that is on screen.
      `SELECT * FROM sun_swarm2 WHERE source_x >= ${cMinX} AND source_x < ${cMaxX} AND source_y >= ${cMinY} AND source_y < ${cMaxY}`,
      `SELECT * FROM sun_swarm2 WHERE target_x >= ${cMinX} AND target_x < ${cMaxX} AND target_y >= ${cMinY} AND target_y < ${cMaxY}`,
    ]);
    // Only now drop the planet-scale tiles, so the sun rows both views want are covered
    // by the new subscription before the old one is released. Left up, they would be the
    // entire planet stream held for a screen that draws no planets.
    tileSubscription.clear();
    currentTileChunks = null;
    currentBounds = { ...cluster, valid: true, sunOnly: true };
    return;
  }

  // Planet-scale view: one subscription per world-aligned tile, so a pan pays only for the
  // tiles it brings into range and keeps everything else it already holds. There is no
  // coverage-hysteresis check here on purpose — the tile set is recomputed every call and
  // `hold` diffs it, so an unchanged set issues no traffic. That IS the hysteresis for
  // panning, and it cannot fall out of step with what is actually subscribed the way a
  // remembered bounding box could.
  //
  // Zoom is the one thing that cannot be handled by diffing, because a change of tile size
  // renumbers the grid and shares no key with the tiling it replaces. Hence the size held is
  // passed back in: `tilesForViewport` keeps it where it still works, so a zoom resting on a
  // size boundary stops re-sending every tile each time it crosses.
  const leavingCluster = currentBounds.valid && currentBounds.sunOnly;
  currentBounds = INVALID_BOUNDS;
  const { tileChunks, tiles } = tilesForViewport(
    camX, camY, viewWidth, viewHeight, zoom, currentTileChunks,
  );
  currentTileChunks = tileChunks;
  // `includeSwarms` rides along in the key (see this function's doc comment for why): a
  // tile subscribed under one tiling, or one `includeSwarms` value, can then never be
  // reused under another — both are a different key.
  const swarmFlag = includeSwarms ? "1" : "0";
  tileSubscription.hold(
    tiles.map((t) => `${tileChunks}:${t.tx},${t.ty}:${swarmFlag}`),
    (key) => {
      // Parsed back from the key rather than captured, so the queries a tile holds are a
      // function of the key alone.
      const [chunks, coords, swarms] = key.split(":");
      const [tx, ty] = coords.split(",").map(Number);
      const box = tileGridBounds({ tx, ty }, Number(chunks));
      return bodyQueriesForBox(
        assertInt(box.minX), assertInt(box.maxX), assertInt(box.minY), assertInt(box.maxY),
        swarms === "1",
      );
    },
  );
  // Released after the tiles are up, for the same reason the cluster branch releases them
  // after its swap: both views want the suns in view, and dropping the old subscription
  // first would evict them before the new one has covered them.
  if (leavingCluster) clusterSubscription.clear();
}

// Expose disconnect for test cleanup (prevents WebSocket connection accumulation)
if (TEST_HOOKS && typeof window !== "undefined") {
  (window as unknown as { __cleanupSpacetimeDb?: () => void }).__cleanupSpacetimeDb = () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (hiddenTimer) {
      clearTimeout(hiddenTimer);
      hiddenTimer = null;
    }
    if (conn) {
      conn.disconnect();
      conn = null;
    }
    // The widget and its refresh timer outlive the connection, so a spec that reloads
    // without this leaves both behind and the next one renders a second widget.
    stopAttestation();
  };
}
