import express from "express";
import compression from "compression";
import { resolve, dirname, join, extname } from "path";
import { readdirSync, type Dirent } from "fs";
import { readFile } from "fs/promises";
import { fileURLToPath } from "url";

import { config } from "dotenv";
import { Resend } from "resend";
import { DbConnection } from "./src/generated/index.js";
import type { GameLog } from "./src/generated/types.js";
import { SenderError } from "spacetimedb";
import { TimeoutError, withTimeout } from "./src/timeout.js";
import { mountSsrRoutes } from "./src/ssr/mount.js";
import { sendHtml } from "./src/ssr/http.js";
import {
  PATCH_NOTES,
  groupedByDay,
  patchNoteLabel,
  patchNotesSince,
} from "./src/ssr/content/patchNotes.js";
import { alternatesFor, sitemapPages, urlFor } from "./src/ssr/routes.js";
import { lastmodFor } from "./src/ssr/lastmod.js";
import { render404 } from "./src/ssr/pages/NotFound.js";
import { logTitle, renderLogRow } from "./src/logDetail.js";
import { makeT } from "./src/i18n/t.js";
import { registerAllCatalogs } from "./src/i18n/catalogsEager.js";
import { DEFAULT_LOCALE, isLocale, type Locale } from "./src/i18n/locale.js";
import { PLAY_PATH, apexRedirect, isIndexableHost } from "./src/ssr/site.js";
import { resetLeaderboardCache } from "./src/ssr/leaderboard.js";
import httpProxy from "http-proxy";
import { createServer } from "http";
import type { Socket } from "net";
import type { Duplex } from "stream";
import { bindUpgradeToClient } from "./src/proxySockets.js";
import { createWireProxy, offersDeflate, parseWireDeflate } from "./src/wireProxy.js";
import { PushCoalescer } from "./src/pushCoalescer.js";
import { SocketCap, admissionKey, clientAddress, isIdentityKey } from "./src/socketCap.js";
import {
  capSubscriptionList,
  parsePushSubscription,
  type PushSubscriptionData,
} from "./src/pushSubscription.js";
import { MAX_PUSH_ENDPOINT_LENGTH } from "./src/balance.generated.js";
import { ByteBudget, Cooldowns, RollingBytes, subnetKey } from "./src/egressBudget.js";
import {
  identityFromUpgradeUrl,
  identityFromWebsocketToken,
  websocketTokenUrl,
  AttestationCache,
  socketsToPromote,
  attestClaimAllowed,
  type AttestationRow,
  type LinkRow,
} from "./src/socketIdentity.js";
import { ipQuotaKey } from "./src/ipQuotaKey.js";
import { ServiceHealth } from "./src/serviceHealth.js";
import { createMailer, newGalaxyMail, parseEmailRecipients, verificationMail, watchAlertMail, type EmailRecipient, type OutgoingMail } from "./src/mail.js";
import {
  WATCH_MAIL_POLL_MS,
  WatchMailQueue,
  columnIndex,
  parseOutboxRows,
  parseWatchEmailPayload,
  signToken,
  verifyToken,
  watchEmailPayload,
} from "./src/watchMail.js";
import { formatMemoryLine, formatHeapLimitLine, type CacheSizes } from "./src/memoryReport.js";
import Stripe from "stripe";
import { SALE_CONFIG } from "./src/packSale.js";
import { checkoutPlan, creditPackOffer, type PackPrices, type PriceTable } from "./src/packOffer.js";
import { FALLBACK_CURRENCY, parseLocales } from "./src/packPricing.js";
import crypto from "crypto";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import helmet from "helmet";
import webpush from "web-push";
import v8 from "v8";

const __dirname = dirname(fileURLToPath(import.meta.url));
config({ path: resolve(__dirname, "..", ".env") });

// The browser pulls one catalogue; this process needs all of them, for any recipient's
// language, at any time. Before anything can call `makeT`. See catalogsEager.ts.
registerAllCatalogs();

const PORT = parseInt(process.env.PORT || "8080", 10);
const SPACETIMEDB_URL = process.env.VITE_SPACETIMEDB_URL || "ws://localhost:3000";
const MODULE_NAME = process.env.VITE_MODULE_NAME || "swarm-mmo";
/** Map a ws(s):// URL to its http(s):// equivalent, preserving TLS. */
function toHttpUrl(url: string): string {
  return url.replace(/^wss:\/\//i, "https://").replace(/^ws:\/\//i, "http://");
}

// Internal URL for proxying/SQL (HTTP, not WS). Defaults to the public
// SpacetimeDB URL with the ws(s) scheme mapped to its http(s) equivalent —
// preserving TLS so it works against SpacetimeDB's hosted cloud (wss ->
// https). Override with SPACETIMEDB_INTERNAL_URL when the DB is reachable on a
// private network address that differs from the public one. That override is
// normalized too: a ws(s):// value there is a natural mistake, and left as-is
// it would silently produce unusable ws://host/v1/... fetch URLs.
const SPACETIMEDB_INTERNAL_URL = toHttpUrl(process.env.SPACETIMEDB_INTERNAL_URL || SPACETIMEDB_URL);
// The SDK requires a ws(s):// URI; SPACETIMEDB_INTERNAL_URL is http(s)://.
const SPACETIMEDB_WS_URI = SPACETIMEDB_INTERNAL_URL
  .replace(/^https:\/\//i, "wss://")
  .replace(/^http:\/\//i, "ws://");
// Where the connection settings came from, so failure logs can point at the
// actual misconfigured variable instead of the resolved value alone.
const CONNECTION_ORIGIN = [
  process.env.SPACETIMEDB_INTERNAL_URL
    ? "SPACETIMEDB_INTERNAL_URL"
    : process.env.VITE_SPACETIMEDB_URL
      ? "derived from VITE_SPACETIMEDB_URL"
      : "built-in default (neither SPACETIMEDB_INTERNAL_URL nor VITE_SPACETIMEDB_URL is set)",
  process.env.VITE_MODULE_NAME ? "VITE_MODULE_NAME" : "built-in module-name default",
].join(", ");

// Deadline for every SpacetimeDB HTTP (`/sql`) request. Without one, a request that
// stalls at the TCP-connect stage holds its socket for the OS timeout, so a burst of
// slow requests compounds into socket exhaustion instead of failing fast.
const SQL_TIMEOUT_MS = 5000;
// Node's fetch opens an unbounded number of sockets per origin, so a burst of queries
// becomes a burst of TCP connections — enough of them and new connects start timing out
// (ETIMEDOUT from the connect stage) because ephemeral ports, file descriptors or the
// DB's accept backlog run out. Queue past this many instead.
const SQL_MAX_CONCURRENCY = 8;
// How many queries may wait for a slot before one is refused outright. A stalled database
// drains the queue at SQL_MAX_CONCURRENCY per SQL_TIMEOUT_MS, roughly two a second, and
// every waiter pins the request that is waiting on it: an unbounded queue turns a slow
// database into a growing pile of Express responses nobody is going to receive. Refusing
// costs nothing the caller does not already handle — each one logs and falls back.
const SQL_MAX_QUEUED = 64;

const SQL_URL = `${SPACETIMEDB_INTERNAL_URL}/v1/database/${MODULE_NAME}/sql`;

let sqlActive = 0;
const sqlQueue: Array<() => void> = [];

function acquireSqlSlot(): Promise<void> {
  if (sqlActive < SQL_MAX_CONCURRENCY) {
    sqlActive++;
    return Promise.resolve();
  }
  if (sqlQueue.length >= SQL_MAX_QUEUED) {
    // Rejected before the slot is taken, so `sqlQuery` never reaches the `finally` that
    // would release one it does not hold.
    return Promise.reject(new Error(`SQL queue full (${SQL_MAX_QUEUED} waiting)`));
  }
  return new Promise((resolve) => {
    sqlQueue.push(() => {
      sqlActive++;
      resolve();
    });
  });
}

function releaseSqlSlot(): void {
  sqlActive--;
  sqlQueue.shift()?.();
}

/**
 * Run one SQL query against SpacetimeDB's HTTP API with the service token, bounded by
 * both a deadline and a concurrency cap. Throws on a non-2xx response (the status is in
 * the message) so callers can pick their own fallback.
 */
async function sqlQuery(sql: string): Promise<unknown> {
  await acquireSqlSlot();
  try {
    const res = await fetch(SQL_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${SERVICE_TOKEN}`,
        "Content-Type": "text/plain",
      },
      body: sql,
      signal: AbortSignal.timeout(SQL_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`SQL ${res.status} ${res.statusText}`);
    return await res.json();
  } finally {
    releaseSqlSlot();
  }
}

/**
 * Numeric settings that failed to parse, drained by `exitOnBadEnv` below.
 *
 * Collected rather than thrown at the first one so a deploy with two bad values is told about
 * both, the same reason the required-secret check builds a list.
 */
const envErrors: string[] = [];

/**
 * A number from the environment, or `fallback` when the variable is unset.
 *
 * `Number(process.env.X) || default` was the idiom here, and it reads a typo, a stray unit
 * ("64kb") and a deliberate `0` as "unset" — silently, and in the case of the egress ceilings
 * by substituting a LARGER limit than the operator asked for. These are the knobs someone
 * reaches for mid-incident, so a value that was meant to be set and did not take effect has to
 * be loud. Absent stays absent; present but unusable is fatal.
 */
function numberFromEnv(name: string, fallback: number, min: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value)) {
    envErrors.push(`${name}="${raw}" is not a number`);
    return fallback;
  }
  if (value < min) {
    envErrors.push(`${name}=${value} is below the minimum of ${min}`);
    return fallback;
  }
  return value;
}

/**
 * A boolean from the environment, or `fallback` when it is unset.
 *
 * Same reasoning as `numberFromEnv`, and the same trap: `(process.env.X ?? "1") !== "0"` reads
 * `false`, `no` and `off` as TRUE. For the one switch that defuses enforcement mid-incident,
 * silently doing the opposite of what was typed is the worst possible behaviour.
 */
function booleanFromEnv(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") return fallback;
  const value = raw.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(value)) return true;
  if (["0", "false", "no", "off"].includes(value)) return false;
  envErrors.push(`${name}="${raw}" is not a yes/no value`);
  return fallback;
}

/** Fail the boot if anything above did not parse. Called once per block of settings. */
function exitOnBadEnv(): void {
  if (envErrors.length === 0) return;
  console.error(`FATAL: ${envErrors.join("; ")}`);
  process.exit(1);
}

// Stripe configuration
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "";
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || "";
const SERVICE_TOKEN = process.env.SPACETIMEDB_TOKEN || "";

// --- Cloudflare Turnstile (browser attestation) ---
//
// The site key is public but is NOT a VITE_ build arg: those are baked in at Docker build
// time (Dockerfile ARGs), so rotating one would mean a rebuild. It is served at runtime by
// GET /api/attest/config instead, the same reason /api/push/vapid-public-key exists.
const TURNSTILE_SITE_KEY = process.env.TURNSTILE_SITE_KEY || "";
const TURNSTILE_SECRET_KEY = process.env.TURNSTILE_SECRET_KEY || "";
// Siteverify reports the hostname the challenge was served on, and Cloudflare's integration
// guide is explicit that it must be checked against an allowlist — a token solved on an
// attacker's copy of the page is otherwise as good as one solved on ours. Production hosts
// only; the same guide says to keep localhost out of a production allowlist.
const TURNSTILE_HOSTNAMES = new Set(
  (process.env.TURNSTILE_HOSTNAMES || "")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean),
);
// Bound the action string the same way, so a token minted for some other widget on the
// same account cannot be replayed at this one.
const TURNSTILE_ACTION = "play";
// Cloudflare caps a token at 2048 characters; anything longer is not one.
const TURNSTILE_MAX_TOKEN_LEN = 2048;

// Diagnostic, off by default: log the raw proxy headers on game-socket upgrades and on
// /api/attest. Production showed the two disagreeing about the client address (the upgrade
// path logged Railway edge addresses, Express's `req.ip` the real client) although both take
// the right-most X-Forwarded-For hop, so the header chain on upgrades has to be read off a
// real deployment before `clientAddress` can be fixed. Remove once that fix has landed.
const LOG_PROXY_HEADERS = booleanFromEnv("LOG_PROXY_HEADERS", false);

function logProxyHeaders(where: string, headers: import("http").IncomingHttpHeaders, remote: string | undefined): void {
  if (!LOG_PROXY_HEADERS) return;
  console.log(
    `Proxy headers (${where}): x-forwarded-for=${JSON.stringify(headers["x-forwarded-for"] ?? null)} `
    + `x-real-ip=${JSON.stringify(headers["x-real-ip"] ?? null)} `
    + `forwarded=${JSON.stringify(headers["forwarded"] ?? null)} remote=${remote ?? "none"}`,
  );
}
// A SpacetimeDB token is a JWT of a few hundred characters (the service token is 386); this
// only stops an oversized body from reaching the identity lookup.
const SESSION_TOKEN_MAX_LEN = 4096;
const TURNSTILE_VERIFY_URL =
  process.env.TURNSTILE_VERIFY_URL || "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TURNSTILE_VERIFY_TIMEOUT_MS = 10_000;
const ATTESTATION_TTL_MS = numberFromEnv("TURNSTILE_TTL_MINUTES", 30, 1) * 60 * 1000;
// The module clamps whatever TTL it is given to [1 minute, 24 hours] before storing a row
// (`clamp_attestation_ttl` in lib.rs) — an operator setting `TURNSTILE_TTL_MINUTES` above a
// day gets a row that expires sooner than this constant implies. The response body already
// reflects the unclamped value (`expiresAt: Date.now() + ATTESTATION_TTL_MS`, matching what
// the client is told), but the proxy's own cache write-through must match what the module
// actually stored, or it stays optimistic about an identity for longer than the row does.
const ATTESTATION_TTL_CLAMPED_MS = Math.min(ATTESTATION_TTL_MS, 24 * 60 * 60 * 1000);
// The whole feature keys off the secret being present. Without it we cannot verify a token,
// so Express refuses to attest anyone and tells the module to stop enforcing — otherwise a
// missing variable would lock every player out rather than degrade. This mirrors how push
// and Stripe already degrade when unconfigured.
const TURNSTILE_ENABLED = Boolean(TURNSTILE_SECRET_KEY && TURNSTILE_SITE_KEY && TURNSTILE_HOSTNAMES.size > 0);

// Premium-currency packs (one-time Stripe Prices). The amounts come from shared/balance.json;
// each pack's env var is named after the number of credits it grants, so the credit amount
// is the pack id.
const CREDIT_PACKS: { credits: number; priceId: string }[] = SALE_CONFIG.packs.map((credits) => ({
  credits,
  priceId: process.env[`STRIPE_PRICE_ID_${credits}`] || "",
}));

const stripe = STRIPE_SECRET_KEY ? new Stripe(STRIPE_SECRET_KEY) : null;

// The packs' prices in every currency their Stripe Price carries (`currency_options`, plus
// the base currency), read once an hour. Shared by every request: prices are public and
// change only when someone edits them in the dashboard.
const PRICE_CACHE_TTL_MS = 60 * 60 * 1000;
// After a failed read, how long to answer without prices before asking Stripe again.
const PRICE_RETRY_MS = 60 * 1000;
let priceCache: { table: PriceTable | null; until: number } = { table: null, until: 0 };
let priceFetch: Promise<PriceTable | null> | null = null;

async function readPriceTable(client: Stripe): Promise<PriceTable> {
  const table = new Map<number, PackPrices>();
  for (const pack of CREDIT_PACKS) {
    const price = await client.prices.retrieve(pack.priceId, { expand: ["currency_options"] });
    const amounts = new Map<string, number>();
    if (price.unit_amount !== null) amounts.set(price.currency, price.unit_amount);
    for (const [currency, option] of Object.entries(price.currency_options ?? {})) {
      if (option.unit_amount !== null) amounts.set(currency, option.unit_amount);
    }
    if (!amounts.has(FALLBACK_CURRENCY)) {
      console.warn(`Stripe price for the ${pack.credits} pack has no ${FALLBACK_CURRENCY} amount; players outside its other currencies see the first shared one.`);
    }
    table.set(pack.credits, amounts);
  }
  return table;
}

/** The cached price table, refreshed when stale. Null while Stripe cannot be read. */
async function packPrices(): Promise<PriceTable | null> {
  if (!stripe) return null;
  if (Date.now() < priceCache.until) return priceCache.table;
  // One read at a time: concurrent requests share the in-flight fetch.
  priceFetch ??= readPriceTable(stripe)
    .then((table) => {
      priceCache = { table, until: Date.now() + PRICE_CACHE_TTL_MS };
      return table;
    })
    .catch((err: unknown) => {
      // The message only: this repeats every PRICE_RETRY_MS while Stripe is unreachable.
      console.error("Reading Stripe pack prices failed:", err instanceof Error ? err.message : err);
      priceCache = { table: priceCache.table, until: Date.now() + PRICE_RETRY_MS };
      return priceCache.table;
    })
    .finally(() => {
      priceFetch = null;
    });
  return priceFetch;
}

// --- Startup environment validation ---
const REQUIRED_SECRETS = ["UNSUBSCRIBE_SECRET", "SPACETIMEDB_TOKEN"] as const;
const missing = REQUIRED_SECRETS.filter((key) => !process.env[key]);
if (STRIPE_SECRET_KEY && !STRIPE_WEBHOOK_SECRET) {
  missing.push("STRIPE_WEBHOOK_SECRET" as never);
}
if (STRIPE_SECRET_KEY) {
  for (const pack of CREDIT_PACKS) {
    if (!pack.priceId) missing.push(`STRIPE_PRICE_ID_${pack.credits}` as never);
  }
}
// Turnstile is all-or-nothing. Half-configured is the dangerous state: a deploy that sets
// the secret but forgets TURNSTILE_HOSTNAMES would look protected while silently telling
// the module to stop enforcing, so partial configuration is fatal here rather than a
// warning nobody reads. Same reasoning as STRIPE_WEBHOOK_SECRET above.
const turnstileVars = {
  TURNSTILE_SITE_KEY,
  TURNSTILE_SECRET_KEY,
  TURNSTILE_HOSTNAMES: process.env.TURNSTILE_HOSTNAMES || "",
};
const turnstileSet = Object.entries(turnstileVars).filter(([, v]) => v);
if (turnstileSet.length > 0 && turnstileSet.length < 3) {
  const absent = Object.entries(turnstileVars).filter(([, v]) => !v).map(([k]) => k);
  missing.push(...(absent as never[]));
}

if (missing.length > 0) {
  console.error(`FATAL: Missing required environment variables: ${missing.join(", ")}`);
  process.exit(1);
}
exitOnBadEnv();

if (!TURNSTILE_ENABLED) {
  console.warn(
    "TURNSTILE_SECRET_KEY not configured — browser check DISABLED. " +
      "Anyone can create accounts and act without solving a challenge.",
  );
}

// --- Email ---
// Built once and refused at startup when half-configured; see `createMailer`. Null means no
// Resend key, which is normal for local runs and the e2e harness.
const mailer = createMailer(process.env, (apiKey) => new Resend(apiKey));
if (!mailer) {
  console.warn("RESEND_API_KEY not configured — no email will be sent");
}

// --- Web Push configuration ---
const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || "";
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || "";
const VAPID_SUBJECT = process.env.VAPID_SUBJECT || "mailto:noreply@swarm-mmo.com";

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
} else {
  console.warn("VAPID keys not configured — push notifications disabled");
}

// --- Push subscription helpers (stored in SpacetimeDB) ---
//
// `PushSubscriptionData` is defined in ./src/pushSubscription.js and can only be built by
// `parsePushSubscription`, so every value below is already length-bounded and well formed.

/**
 * Server-side cache of the whole push_subscription table, keyed by owner identity.
 *
 * `push_subscription` is a `private` table, so it has no client binding and cannot be
 * subscribed to over the WebSocket — the only read path is a SQL query over HTTP. Doing
 * that query per game-log row (the previous approach) meant one TCP connection per log
 * insert *game-wide*, which under load exhausted sockets and made every request fail at
 * the connect stage with ETIMEDOUT. Instead the table is small (one row per push-enabled
 * device) and changes only via the two reducers below, so it is fetched whole on a slow
 * interval and kept in memory. Log fan-out then costs a synchronous Map lookup.
 */
const pushSubsByIdentity = new Map<string, PushSubscriptionData[]>();
let pushSubsLoaded = false;
// Guards a full refresh: it replaces the entire map, so concurrent refreshes are dropped
// and local writes that land mid-query are queued for replay on top of the snapshot.
let pushRefreshInFlight = false;
let pushWritesDuringRefresh: Array<() => void> = [];
// Subscriptions only change when a player registers or unregisters a device (both of
// which update the cache directly), so this interval only needs to reconcile drift
// from other instances or writes made outside this process.
const PUSH_SUBS_REFRESH_MS = 5 * 60 * 1000;

/** Parse a SpacetimeDB `/sql` response body into push subscriptions keyed by identity. */
function parsePushSubscriptionRows(data: unknown): { byIdentity: Map<string, PushSubscriptionData[]>; dropped: number } {
  const byIdentity = new Map<string, PushSubscriptionData[]>();
  let dropped = 0;
  if (!Array.isArray(data) || data.length === 0) return { byIdentity, dropped };
  const result = data[0] as { rows?: unknown[]; schema?: { elements?: Array<{ name: string | { some: string } }> } };
  if (!Array.isArray(result.rows)) return { byIdentity, dropped };

  // The table is the source of truth for the cache, so it is also the other door into it:
  // a row that predates the reducer's own validation, or that some other writer put there,
  // must not be able to refill what the edge now refuses. Parsing here is what bounds RAM
  // on the first refresh after deploy, whatever the table still holds.
  const add = (identity: unknown, endpoint: unknown, p256dh: unknown, auth: unknown) => {
    const hex = parseIdentityHex(identity);
    if (!hex) return;
    const parsed = parsePushSubscription({
      endpoint,
      keys: { p256dh, auth },
    });
    if (!parsed.ok) {
      dropped++;
      return;
    }
    const list = byIdentity.get(hex);
    if (list) list.push(parsed.value);
    else byIdentity.set(hex, [parsed.value]);
  };

  // Handle both array-of-arrays and array-of-objects row formats
  const firstRow = result.rows[0];
  if (firstRow && !Array.isArray(firstRow) && typeof firstRow === "object") {
    // Object row format: each row is { col_name: value }
    for (const row of result.rows as Record<string, unknown>[]) {
      // SpacetimeDB snake_cases "p256dh" to "p_256_dh"
      add(row.identity, row.endpoint, row.p256dh ?? row.p_256_dh, row.auth);
    }
  } else {
    // Array row format: use schema elements for column indices
    const colIdx = columnIndex(result.schema?.elements);
    const p256dhIdx = colIdx["p256dh"] ?? colIdx["p_256_dh"];
    for (const row of result.rows) {
      if (Array.isArray(row)) {
        add(row[colIdx["identity"]], row[colIdx["endpoint"]], row[p256dhIdx], row[colIdx["auth"]]);
      }
    }
  }
  return { byIdentity, dropped };
}

/**
 * Reload the push-subscription cache from SpacetimeDB. On failure the previous contents
 * are kept rather than cleared, so a transient DB blip degrades to slightly stale
 * subscriptions instead of silently dropping every notification.
 */
async function refreshPushSubscriptions(): Promise<void> {
  if (pushRefreshInFlight) return;
  pushRefreshInFlight = true;
  pushWritesDuringRefresh = [];
  try {
    const { byIdentity, dropped } = parsePushSubscriptionRows(await sqlQuery("SELECT * FROM push_subscription"));
    pushSubsByIdentity.clear();
    // Capped here as well as in the reducer: the table is what this map is rebuilt from, so
    // the cap has to survive the rebuild, and a row the module has not trimmed yet must not
    // put the process back over it.
    let overCap = 0;
    for (const [identity, subs] of byIdentity) {
      const capped = capSubscriptionList(subs);
      overCap += subs.length - capped.length;
      pushSubsByIdentity.set(identity, capped);
    }
    // One aggregate line, never one per row: a leaked table is exactly when per-row logging
    // becomes its own problem.
    if (dropped > 0 || overCap > 0) {
      console.warn(`[Push] refresh dropped ${dropped} invalid row(s) and ${overCap} past the per-player cap`);
    }
    // Dropping every row is not a leak being cleaned up, it is this parse disagreeing with
    // the row format, and it would otherwise look exactly like "nobody has push enabled".
    if (dropped > 0 && pushSubsByIdentity.size === 0) {
      console.error(`[Push] every subscription row was rejected (${dropped}) — the cache is empty and no notification will be sent`);
    }
    // The snapshot predates any register/unregister that landed mid-query, so re-apply
    // those on top of it rather than losing them until the next reconcile.
    for (const op of pushWritesDuringRefresh) op();
    // Logged on first load: an empty cache is otherwise indistinguishable from "nobody
    // has push enabled", which would hide a row-format mismatch as silent no-ops.
    if (!pushSubsLoaded) {
      let devices = 0;
      for (const subs of pushSubsByIdentity.values()) devices += subs.length;
      console.log(`[Push] subscription cache loaded: ${devices} device(s) across ${pushSubsByIdentity.size} player(s)`);
    }
    pushSubsLoaded = true;
  } catch (err) {
    console.error(`[Push] subscription refresh failed: ${describeConnectError(err)}`);
  } finally {
    pushRefreshInFlight = false;
    pushWritesDuringRefresh = [];
  }
}

/** Normalize an identity hex string to the cache's key form. */
function pushCacheKey(identityHex: string): string {
  return identityHex.replace(/^0x/i, "").toLowerCase();
}

/**
 * Apply a cache mutation, and queue it for replay if a full refresh is in flight. The ops
 * read the map when they run, so replaying one after the snapshot lands is idempotent.
 */
function applyPushCacheWrite(op: () => void): void {
  op();
  if (pushRefreshInFlight) pushWritesDuringRefresh.push(op);
}

/** Push subscriptions for a player, from the in-memory cache (no I/O). */
function getPushSubscriptions(identityHex: string): PushSubscriptionData[] {
  return pushSubsByIdentity.get(pushCacheKey(identityHex)) ?? [];
}

/** Record a newly registered device so it receives pushes without waiting for a refresh. */
function cachePushSubscription(identityHex: string, sub: PushSubscriptionData): void {
  const key = pushCacheKey(identityHex);
  applyPushCacheWrite(() => {
    const list = pushSubsByIdentity.get(key) ?? [];
    const next = list.filter((s) => s.endpoint !== sub.endpoint);
    next.push(sub);
    // The reducer applies the same cap to the table. Applying it here too keeps the
    // optimistic write inside the bound during the up-to-five-minute window before the
    // next reconcile would otherwise correct it.
    pushSubsByIdentity.set(key, capSubscriptionList(next));
  });
}

/** Drop a device from the cache (unsubscribed, or reported gone by the push service). */
function uncachePushSubscription(identityHex: string, endpoint: string): void {
  const key = pushCacheKey(identityHex);
  applyPushCacheWrite(() => {
    const list = pushSubsByIdentity.get(key);
    if (!list) return;
    const next = list.filter((s) => s.endpoint !== endpoint);
    if (next.length > 0) pushSubsByIdentity.set(key, next);
    else pushSubsByIdentity.delete(key);
  });
}

// --- Game log push notifications (subscription-based) ---
// The cache never loading would make every push silently vanish, so say so once.
let warnedPushCacheUnavailable = false;
// Highest log_id ever delivered to this process. `log_id` is `#[auto_inc]`, so it only
// ever increases: a row at or below the mark is one we have already seen, which makes this
// a clock-free way to tell a genuinely new event from a bulk re-delivery of history.
let maxSeenLogId = 0n;

/**
 * Log stream scoped to players who actually have a push subscription, so the service is
 * not shipped every log for every player (nor the whole table again on each reconnect).
 * Semijoin projection mirrors the pattern the game client already uses in `src/db.ts`, and
 * because subscriptions are reactive to both sides of the join it needs no resubscribing
 * when someone enables or disables notifications.
 */
const SCOPED_LOG_QUERY =
  "SELECT game_log2.* FROM game_log2 JOIN push_subscription ON game_log2.player_id = push_subscription.identity";

/**
 * Subscribe to the logs that can produce a notification.
 *
 * `push_subscription` is a `private` table, and whether the server accepts one inside a
 * subscription join is not something this process can know ahead of time. If it is
 * rejected there is deliberately no fallback: the only unscoped alternative is
 * `SELECT * FROM game_log2`, which streams every player's log into this process for as long
 * as it runs, and keeps doing so after every reconnect. That is an unbounded amount of
 * traffic to keep one optional feature alive, so a rejection disables push notifications
 * loudly instead.
 */
function subscribeToLogs(conn: DbConnection): void {
  conn.subscriptionBuilder()
    .onApplied(() => {
      void confirmPushFanoutIsAlive();
    })
    .onError((ctx) => {
      console.error(
        `[Push] scoped log subscription rejected (${describeConnectError(ctx.event)}) — ` +
        "push notifications are disabled for this process. The join over the private " +
        "push_subscription table is the only bounded way to read these logs.",
      );
    })
    .subscribe([SCOPED_LOG_QUERY]);
}

/**
 * A cross-check that this connection's subscription is really seeing rows, not just
 * applying successfully with none.
 *
 * The service identity is the database owner and bypasses row-level security entirely —
 * verified directly against a live server before `rls.rs` shipped a single rule — but that
 * is exactly the kind of fact a later, unrelated change could quietly invalidate (a
 * mis-issued token, a role change on the account behind `SERVICE_TOKEN`, a future
 * SpacetimeDB version). If that ever happened, `SCOPED_LOG_QUERY`'s join would still apply
 * successfully — no `onError`, nothing to see here — while silently delivering zero rows
 * forever, which is indistinguishable from "nobody has push enabled" until a player asks
 * why their phone never buzzed. This compares what the subscription actually delivered
 * against what `/sql` (the same owner credentials, a different code path) says exists.
 *
 * Run once per connect, a few seconds after the subscription applies rather than the
 * instant it does: `game_log2` rows insert continuously, so a snapshot taken immediately
 * would be comparing two reads of a table that is still being written to. Not exact,
 * because nothing here needs to be — either the two numbers are in the same ballpark or
 * one of them is suspiciously and consistently zero.
 */
async function confirmPushFanoutIsAlive(): Promise<void> {
  await new Promise((r) => setTimeout(r, 5_000));
  if (!serviceConn) return; // reconnected or torn down while we were waiting
  const delivered = pendingLogFanoutCount;
  let expected: number;
  try {
    // The aggregate needs its own column alias, or SpacetimeDB refuses the query outright
    // ("Aggregate expressions must have column aliases") — confirmed against a live server.
    const rows = await sqlQuery(
      "SELECT COUNT(*) AS n FROM game_log2 JOIN push_subscription ON game_log2.player_id = push_subscription.identity",
    );
    const result = rows as Array<{ rows?: unknown[] }>;
    const row = result[0]?.rows?.[0];
    expected = Number(Array.isArray(row) ? row[0] : row);
  } catch (err) {
    console.error("[Push] fan-out cross-check could not run its own comparison query:", err);
    return;
  }
  if (expected > 0 && delivered === 0) {
    console.error(
      `[Push] fan-out is dead: /sql counts ${expected} row(s) a push-enabled player should ` +
      "have received, but this connection's own subscription delivered none. The owner " +
      "bypass this feature depends on (see the doc comment above) may no longer hold.",
    );
  }
}
/** Rows `SCOPED_LOG_QUERY` has delivered since the connection now driving it was built, for
 *  `confirmPushFanoutIsAlive` to compare against. Reset alongside `maxSeenLogId`. */
let pendingLogFanoutCount = 0;

function setupLogNotifications(conn: DbConnection) {
  if (!VAPID_PUBLIC_KEY) {
    console.warn("Push notifications disabled: no VAPID_PUBLIC_KEY");
    return;
  }

  // Reset per connection rather than keeping it for the process lifetime: a republish with
  // --clear-database restarts log_id from zero, and a stale high mark would then suppress
  // every notification indefinitely. Safe to reset because guarding the reconnect snapshot
  // is the event tag's job, not the watermark's — the snapshot re-primes it on arrival.
  maxSeenLogId = 0n;
  pendingLogFanoutCount = 0;

  conn.db.game_log2.onInsert((ctx, log) => {
    // Every delivered row, snapshot or live, is evidence the subscription is actually
    // seeing something — which is all `confirmPushFanoutIsAlive` asks of this counter.
    pendingLogFanoutCount++;
    // Raise the watermark for every row, including ones we won't notify on, so the
    // checks below know what counts as new. Must happen before any early return.
    const isNew = log.logId > maxSeenLogId;
    if (isNew) maxSeenLogId = log.logId;

    // A row we've already seen. This is the reactive-join case: when a player enables
    // notifications, their existing rows start matching SCOPED_LOG_QUERY and arrive as
    // inserts on a live transaction — history, not events, so opting in must not spam.
    if (!isNew) return;

    // Skip the subscription snapshot: on every (re)connect the whole matching set is
    // re-delivered as inserts, and notifying on those would re-push players' backlogs.
    // A boolean set from `onApplied` does NOT work here — the SDK emits `applied` *before*
    // it dispatches the snapshot's row callbacks, so the flag is already true by the time
    // they arrive. The event tag is the reliable discriminator: snapshot rows are tagged
    // "SubscribeApplied", genuinely new ones "Reducer" or "Transaction". (The watermark is
    // now primed from this snapshot, which is why raising it above is unconditional.)
    if (ctx.event.tag === "SubscribeApplied") return;

    pushLogRow(log, true);
  });

  // A repeat merged into an existing row (`insert_log_from` in the module) updates it in
  // place: same log id, so the same notification tag, and the device replaces the
  // notification it is already showing with the new total instead of stacking another.
  // Sent quietly; the first event of the group already alerted. Updates never come from
  // the subscription snapshot, so the watermark above has nothing to guard here.
  conn.db.game_log2.onUpdate((ctx, _old, log) => {
    if (ctx.event.tag === "SubscribeApplied") return;
    pushUpdates.offer(log.logId.toString(), log);
  });
}

/** A quiet update for the same log row at most this often. A stream of small attacks
 *  updates one merged row per hit; the device only needs the running total. */
const PUSH_UPDATE_MIN_INTERVAL_MS = 30_000;
const pushUpdates = new PushCoalescer<GameLog>(PUSH_UPDATE_MIN_INTERVAL_MS, (log) => pushLogRow(log, false));

/** Web push requests allowed in flight at once. Over it, a notification is dropped rather
 *  than queued: a backlog of stale notifications is worth less than the memory it holds. */
const MAX_PUSH_IN_FLIGHT = 32;
let pushInFlight = 0;
let pushDropped = 0;

/**
 * Send one log row to every device its player registered for push. With `alert` false the
 * device swaps the text of the notification carrying the same tag, without sound or
 * vibration.
 */
function pushLogRow(log: GameLog, alert: boolean): void {
  if (!log.playerId) return;
  const playerHex = log.playerId.toHexString();

  if (!pushSubsLoaded) {
    if (!warnedPushCacheUnavailable) {
      warnedPushCacheUnavailable = true;
      console.warn("[Push] subscription cache has never loaded — notifications are being skipped");
    }
    return;
  }

  // Cache lookup, not a query: logs are inserted game-wide at combat rate, and the
  // overwhelming majority belong to players with no push subscription at all.
  const subs = getPushSubscriptions(playerHex);
  if (subs.length === 0) return;

  // No key filter here any more. Both doors into `pushSubsByIdentity` — the subscribe
  // handler and the SQL refresh — go through `parsePushSubscription`, which already
  // enforces the RFC 8291 key sizes, so a bad key cannot be in the map to begin with.
  // This ran per log row game-wide at combat rate and logged the offending value in full,
  // which a fabricated key turned into a second problem of its own.

  // Same catalogue the Logs panel renders from, so the two cannot drift again, and the
  // same renderer, so a structured row becomes a sentence here too. Until a per-player
  // language is stored, that sentence is English.
  const t = makeT(DEFAULT_LOCALE);
  const payload = JSON.stringify({
    title: "SWARM",
    body: `${logTitle(log.logType, t)}: ${renderLogRow(log, t)}`,
    tag: `swarm-log-${log.logId}`,
    renotify: alert,
    silent: !alert,
  });

  for (const sub of subs) {
    if (pushInFlight >= MAX_PUSH_IN_FLIGHT) {
      pushDropped++;
      continue;
    }
    pushInFlight++;
    webpush.sendNotification(sub, payload).finally(() => {
      pushInFlight--;
    }).catch((err: { statusCode?: number; message?: string }) => {
      console.error(`[Push] sendNotification failed: ${err.message || err.statusCode}`);
      if (err.statusCode === 410 || err.statusCode === 404) {
        // Gone for good — drop it locally too, so the next log for this player
        // doesn't retry a dead endpoint until the cache refreshes.
        uncachePushSubscription(playerHex, sub.endpoint);
        if (serviceConn) {
          serviceConn.reducers.unregisterPushSubscription({
            identityHex: playerHex,
            endpoint: sub.endpoint,
          }).catch(() => {});
        }
      }
    });
  }
}


// Allowed host patterns for Stripe redirect URLs (prevents open redirect via Host header)
const ALLOWED_HOST_PATTERNS = [
  /^localhost(:\d+)?$/,
  /\.railway\.app$/,
  /\.swarm-mmo\.com$/,
  /^swarm-mmo\.com$/,
];

function getSafeOrigin(req: express.Request): string {
  const host = req.headers.host;
  if (host && ALLOWED_HOST_PATTERNS.some((p) => p.test(host))) {
    const fwdProto = req.headers["x-forwarded-proto"];
    const proto = (Array.isArray(fwdProto) ? fwdProto[0] : fwdProto?.split(",")[0]?.trim()) || req.protocol || "http";
    return `${proto}://${host}`;
  }
  return `http://localhost:${PORT}`;
}

// --- Verification code store (persisted in SpacetimeDB) ---
const CODE_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const MAX_ATTEMPTS = 5;

interface PendingCode {
  email: string;
  code: string;
  attempts: number;
  expiresAt: number;
}

/**
 * How long a reducer call on the service connection may go unanswered.
 *
 * The SDK settles a reducer promise only when the result message arrives, and never
 * rejects one whose socket has died quietly. A half-open service connection therefore
 * left every request awaiting one of these hanging, and the player at "Verifying…" until
 * the browser gave up. Ten seconds is far beyond any real round trip; when this fires the
 * connection is presumed gone and the caller answers 503 so the player can retry.
 */
const SERVICE_CALL_TIMEOUT_MS = 10_000;

/**
 * Two timeouts inside this window are treated as the service connection being dead rather
 * than merely slow — see `ServiceHealth`'s own doc for why one alone is not enough evidence,
 * and `forceServiceReconnect` for what happens once it trips.
 */
const serviceHealth = new ServiceHealth(60_000);

/**
 * A reducer call on the service connection, bounded. See `SERVICE_CALL_TIMEOUT_MS`.
 *
 * A timeout here is the only signal a half-open service socket ever produces: the SDK
 * settles a reducer promise only on a reply, and never rejects one whose socket has died
 * quietly, so `onDisconnect` (which is what normally drives reconnection) simply never
 * fires. Feeding every timeout to `serviceHealth` is what lets repeated ones do what a
 * missing `close` event cannot.
 */
function serviceCall<T>(label: string, call: Promise<T>): Promise<T> {
  return withTimeout(call, SERVICE_CALL_TIMEOUT_MS, label).then(
    (result) => {
      serviceHealth.recordSuccess();
      return result;
    },
    (err) => {
      if (err instanceof TimeoutError && serviceHealth.recordTimeout(Date.now())) {
        forceServiceReconnect(`two reducer calls (most recently "${label}") timed out within a minute`);
      }
      throw err;
    },
  );
}

/**
 * The status and body for a failed verification request, from what went wrong.
 *
 * Three causes, three answers: a bounded call that never came back is a 503 the player
 * should retry; a refusal the reducer itself returned (`SenderError`) is a 400 in the
 * reducer's own words, since "already in use by another account" is an answer and not a
 * malfunction; everything else is the generic 500 it always was. Before this every one of
 * them was "Verification failed".
 */
function verifyFailureResponse(err: unknown, fallbackCode: string, fallbackText: string): {
  status: number;
  body: { code: string; error: string };
} {
  if (err instanceof TimeoutError) {
    return { status: 503, body: { code: "api.verify.unavailable", error: "Service unavailable. Try again later." } };
  }
  if (err instanceof SenderError) {
    const code = err.message.includes("already in use") ? "api.verify.emailTaken" : fallbackCode;
    return { status: 400, body: { code, error: err.message } };
  }
  return { status: 500, body: { code: fallbackCode, error: fallbackText } };
}

/** Store a verification code in SpacetimeDB via reducer. */
async function storePendingCode(identityHex: string, email: string, code: string): Promise<void> {
  if (!/^[0-9a-f]+$/i.test(identityHex)) throw new Error("Invalid identity hex");
  const expiresAtMs = Date.now() + CODE_EXPIRY_MS;
  // SpacetimeDB Timestamp is microseconds since epoch
  const expiresAtUs = BigInt(expiresAtMs) * BigInt(1000);
  await serviceCall(
    "store_pending_code",
    requireService().reducers.storePendingCode({ identityHex, email, code, expiresAtUs }),
  );
}

/** Fetch a pending verification code from SpacetimeDB. */
async function fetchPendingCode(identityHex: string): Promise<PendingCode | null> {
  if (!/^[0-9a-f]+$/i.test(identityHex)) return null;
  let data: unknown;
  try {
    data = await sqlQuery(`SELECT * FROM pending_verification WHERE identity = x'${identityHex}'`);
  } catch (err) {
    console.error(`[auth] pending-code lookup failed: ${describeConnectError(err)}`);
    return null;
  }
  if (!Array.isArray(data) || data.length === 0 || !Array.isArray(data[0].rows) || data[0].rows.length === 0) {
    return null;
  }
  const colIdx = columnIndex(data[0].schema?.elements);
  const row = data[0].rows[0];
  // Timestamp is serialized as [microseconds] array
  const rawExpiresAt = row[colIdx["expires_at"]];
  const expiresAtUs = BigInt(
    Array.isArray(rawExpiresAt) ? rawExpiresAt[0] : rawExpiresAt ?? 0
  );
  return {
    email: String(row[colIdx["email"]]),
    code: String(row[colIdx["code"]]),
    attempts: Number(row[colIdx["attempts"]]),
    expiresAt: Number(expiresAtUs / 1000n),
  };
}

/** Increment the attempts counter for a pending code. */
async function incrementPendingAttempts(identityHex: string): Promise<void> {
  if (!/^[0-9a-f]+$/i.test(identityHex)) return;
  if (!serviceConn) return;
  await serviceCall(
    "increment_pending_attempts",
    requireService().reducers.incrementPendingAttempts({ identityHex }),
  );
}

/** Delete a pending verification code from SpacetimeDB. */
async function deletePendingCode(identityHex: string): Promise<void> {
  if (!/^[0-9a-f]+$/i.test(identityHex)) return;
  if (!serviceConn) return;
  await serviceCall("delete_pending_code", requireService().reducers.deletePendingCode({ identityHex }));
}

/**
 * Map column name -> index from a SpacetimeDB `/sql` response's schema. Elements arrive as
 * `{name: "col"}` or `{name: {some: "col"}}` depending on the driver, so both are handled.
 */

function parseIdentityHex(value: unknown): string | null {
  if (typeof value === "string") return value.replace(/^0x/i, "").toLowerCase();
  if (Array.isArray(value) && value.length === 1 && typeof value[0] === "string") {
    return String(value[0]).replace(/^0x/i, "").toLowerCase();
  }
  return null;
}

/**
 * Resolve a device identity to the primary identity of the account it belongs to, the way
 * the module's `primary_identity` does. Unlinked identities resolve to themselves.
 *
 * A device that signed into an existing account keeps its own SpacetimeDB identity and is
 * aliased to the account through `identity_link`, so the two differ for anyone playing on
 * a second device. Everything the module writes on a player's behalf — `game_log` rows,
 * `push_subscription` rows — is keyed by the primary, so anything here that has to line up
 * with those has to resolve first.
 *
 * Falls back to the device identity when the lookup fails. That is the pre-existing
 * behaviour and it is self-correcting: the push cache reconciles from the database every
 * PUSH_SUBS_REFRESH_MS regardless.
 */
async function resolvePrimaryIdentity(identityHex: string): Promise<string> {
  const device = identityHex.replace(/^0x/i, "").toLowerCase();
  if (!/^[0-9a-f]+$/.test(device)) return device;
  let data: unknown;
  try {
    data = await sqlQuery(`SELECT primary_identity FROM identity_link WHERE identity = x'${device}'`);
  } catch (err) {
    console.error(`[auth] primary-identity lookup failed: ${describeConnectError(err)}`);
    return device;
  }
  if (!Array.isArray(data) || data.length === 0) return device;
  const result = data[0] as { rows?: unknown[]; schema?: { elements?: Array<{ name: string | { some: string } }> } };
  const row = result.rows?.[0];
  if (row === undefined) return device; // no link row: this identity is its own primary
  const value = Array.isArray(row)
    ? row[columnIndex(result.schema?.elements)["primary_identity"]]
    : (row as Record<string, unknown>).primary_identity;
  return parseIdentityHex(value) ?? device;
}

/**
 * The account identities that hold an email, as lowercase hex. Throws when the lookup
 * fails: an empty answer here means "nobody has this address", and both callers act on
 * that, so a database error must not be mistaken for it.
 */
async function fetchIdentitiesByEmail(email: string): Promise<string[]> {
  const data = await sqlQuery(`SELECT identity FROM player_email2 WHERE email = '${email.replace(/'/g, "''")}'`);
  const result = Array.isArray(data) ? data[0] : undefined;
  if (!Array.isArray(result?.rows)) throw new Error("email-account lookup returned no result set");
  const col = columnIndex(result.schema?.elements)["identity"];
  return (result.rows as unknown[][]).flatMap((row) => parseIdentityHex(row[col]) ?? []);
}

/**
 * Verified, subscribed players, with the language each reads the game in.
 *
 * The locale is projected here rather than taken from a request because this is called by
 * the new-galaxy announcement, which has no request in scope. An unset locale means the
 * player has never told us, which means English.
 */
async function fetchPlayerEmailRecipients(): Promise<EmailRecipient[]> {
  try {
    // email_unsubscribed now lives on player_private (the frozen player-row
    // column is stale after the split), so join it for the unsubscribe check.
    return parseEmailRecipients(await sqlQuery(
      "SELECT pe.email, pp.locale FROM player_email2 pe JOIN player p ON pe.identity = p.identity JOIN player_private pp ON pe.identity = pp.identity WHERE p.verified = true AND pp.email_unsubscribed = false",
    ));
  } catch (err) {
    console.error(`[email] Failed to fetch recipients: ${describeConnectError(err)}`);
    return [];
  }
}

/**
 * Unwrap a SpacetimeDB connect failure into something loggable. The SDK hands
 * back a DOM-style ErrorEvent whose useful fields are non-enumerable, so plain
 * `console.error(err)` prints an object containing little beyond `type: 'error'`.
 */
function describeConnectError(err: unknown): string {
  if (err instanceof Error) return `${err.name}: ${err.message}`;
  if (err && typeof err === "object") {
    const ev = err as { error?: unknown; message?: unknown; code?: unknown; reason?: unknown; type?: unknown };
    if (ev.error instanceof Error) return `${ev.error.name}: ${ev.error.message}`;
    const parts = [ev.message, ev.reason, ev.code]
      .filter((v) => v !== undefined && v !== null && v !== "")
      .map(String);
    if (parts.length > 0) return parts.join(" ");
    if (ev.type) return `${String(ev.type)} event with no detail (the WebSocket upgrade was rejected or the socket closed before the handshake completed)`;
  }
  return String(err);
}

/**
 * Probe the SpacetimeDB HTTP API after a failed WebSocket connect. The upgrade
 * response's status code never reaches the SDK, so an unreachable host, a
 * rejected token and a missing module all surface as the same opaque error.
 * One HTTP request against the same URL/token/module tells them apart.
 */
async function diagnoseConnection(token: string): Promise<string> {
  // Deliberately not via `sqlQuery`: this needs the caller's token and the raw status
  // code, and must not queue behind the very backlog it is diagnosing.
  let res: Response;
  try {
    res = await fetch(SQL_URL, {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}`, "Content-Type": "text/plain" },
      body: "SELECT * FROM galaxy LIMIT 1",
      signal: AbortSignal.timeout(SQL_TIMEOUT_MS),
    });
  } catch (err) {
    return `HTTP API unreachable at ${SPACETIMEDB_INTERNAL_URL} — ${describeConnectError(err)}. Check the URL/port and that the instance is running.`;
  }
  if (res.ok) {
    return "HTTP API reachable and token accepted, so URL, token and module name are all fine — the WebSocket upgrade itself failed. Check for a reverse proxy that drops the Upgrade/Connection headers, or an https:// URL pointing at a plain-HTTP instance.";
  }
  if (res.status === 401 || res.status === 403) {
    return `HTTP API rejected the token (${res.status}). SPACETIMEDB_TOKEN must be issued by this instance — tokens from another server (e.g. maincloud) are not portable.`;
  }
  if (res.status === 404) {
    return `HTTP API reachable, but module "${MODULE_NAME}" does not exist there (404). Publish it, or correct VITE_MODULE_NAME.`;
  }
  return `HTTP API returned ${res.status} ${res.statusText}.`;
}

/** Log a connect failure with the resolved settings, then probe for the real cause. */
function logConnectionFailure(context: string, err: unknown, token: string): void {
  console.error(
    `${context}: ${describeConnectError(err)}\n` +
    `  uri    : ${SPACETIMEDB_WS_URI}\n` +
    `  module : ${MODULE_NAME}\n` +
    `  token  : ${token ? `present (${token.length} chars)` : "MISSING"}\n` +
    `  config : ${CONNECTION_ORIGIN}`,
  );
  diagnoseConnection(token)
    .then((diagnosis) => console.error(`  probe  : ${diagnosis}`))
    .catch(() => { /* diagnosis is best-effort */ });
}


// --- Service connection for admin operations (credit grants, email, push) ---
let serviceConn: DbConnection | null = null;
// Exponential backoff, not a flat delay: the e2e harness resets the database in place on
// the same SpacetimeDB process (rather than restarting one) between spec files, which drops
// this socket and expects it back quickly. A flat multi-second delay would dominate every
// reset. Production still gets the same eventual 5 s ceiling once a real outage runs long.
const SERVICE_RECONNECT_DELAY_MIN_MS = 250;
const SERVICE_RECONNECT_DELAY_MAX_MS = 5000;
let serviceReconnectDelayMs = SERVICE_RECONNECT_DELAY_MIN_MS;
let serviceReconnectTimer: ReturnType<typeof setTimeout> | null = null;
// Incremented for every connection we build, so a superseded socket's late events cannot
// touch the live one. A close arriving after the replacement was built would otherwise
// null out `serviceConn` and queue a second connection alongside the one already running.
let serviceGeneration = 0;

/** The service connection, or a thrown error when it is not there to use.
 *
 * `isActive` catches the same-tick window right after a real close (`onDisconnect` already
 * nulls `serviceConn` there); it does nothing for a half-open socket, which is exactly why
 * `serviceCall` also watches for repeated timeouts via `forceServiceReconnect`. */
function requireService(): DbConnection {
  if (!serviceConn || !serviceConn.isActive) {
    throw new Error("Service connection not ready");
  }
  return serviceConn;
}

/**
 * Treat the service connection as dead and reconnect, for the one failure mode that
 * produces no `close`/`error` event of its own: a half-open socket, where the peer has
 * stopped responding but the TCP connection has not yet been torn down by either side.
 * `onDisconnect` never fires for this, so without this path a half-open service connection
 * would sit in place forever, timing out every reducer call routed through `serviceCall`.
 *
 * Bumps the generation and nulls `serviceConn` itself, reusing the exact guard
 * `onConnect`/`onConnectError`/`onDisconnect` already rely on, so the old socket's events —
 * if it ever does get around to closing — land on a generation nothing acts on any more.
 */
function forceServiceReconnect(reason: string): void {
  console.error(`Service connection: ${reason} — reconnecting`);
  serviceGeneration++;
  const dead = serviceConn;
  serviceConn = null;
  try {
    dead?.disconnect();
  } catch {
    /* already on its way out */
  }
  scheduleServiceReconnect();
}

/**
 * Retry the service connection once, however many failure events describe the same
 * failure.
 *
 * A WebSocket that fails fires `error` and then `close`, and the SDK wires those straight
 * through to `onConnectError` and `onDisconnect` (see `openWebSocket`, which returns
 * before the socket is open, so both handlers are armed for a handshake that never
 * completes). Scheduling from each handler on its own doubled the number of live connect
 * attempts every RECONNECT_DELAY_MS for as long as SpacetimeDB was unreachable, each
 * attempt carrying its own WebSocket, row cache and `game_log` callback. Two that then
 * succeeded left one connection unreferenced but still subscribed, which is both a leak
 * and a duplicate push notification for every log row.
 *
 * `src/db.ts` registers the same pair of handlers and is safe because its
 * `scheduleReconnect` is idempotent. This is that guard.
 *
 * The delay itself backs off: doubling from `SERVICE_RECONNECT_DELAY_MIN_MS` up to
 * `SERVICE_RECONNECT_DELAY_MAX_MS` on each call, reset back to the minimum once `onConnect`
 * actually fires. A single dropped connection reconnects almost immediately; a real outage
 * still settles at the old 5 s ceiling instead of hammering the server.
 */
function scheduleServiceReconnect(): void {
  if (serviceReconnectTimer) return;
  const delay = serviceReconnectDelayMs;
  serviceReconnectDelayMs = Math.min(serviceReconnectDelayMs * 2, SERVICE_RECONNECT_DELAY_MAX_MS);
  serviceReconnectTimer = setTimeout(() => {
    serviceReconnectTimer = null;
    connectServiceAccount();
  }, delay);
}

function connectServiceAccount(): void {
  if (!SERVICE_TOKEN) {
    console.warn("SERVICE_TOKEN not configured — credit grants disabled");
    return;
  }
  console.log(`Service account connecting to ${SPACETIMEDB_WS_URI} (module "${MODULE_NAME}")`);
  const generation = ++serviceGeneration;
  const isStale = () => generation !== serviceGeneration;
  DbConnection.builder()
    .withUri(SPACETIMEDB_WS_URI)
    .withDatabaseName(MODULE_NAME)
    .withToken(SERVICE_TOKEN)
    // Railway's private network, not a browser: there is no per-frame bandwidth to save
    // here worth a native zlib inflate context on every message (see `setupLogNotifications`
    // for the volume — game logs at combat rate). Compression exists to shrink what crosses
    // the public internet to a browser; this socket never does.
    .withCompression("none")
    .onConnect((conn) => {
      // A connection we already gave up on, arriving after its replacement was built.
      // Subscribing it would put a second `game_log` stream on the same logs.
      if (isStale()) {
        conn.disconnect();
        return;
      }
      serviceConn = conn;
      // A fresh connection means whatever database is on the other end just as of now, so
      // any state cached from before it needs to go: the reconnect delay itself (a real
      // outage should not keep the next disconnect waiting at the backed-off ceiling), and
      // the SSR leaderboard's 5-minute cache, which otherwise keeps serving rows from a
      // database this connection no longer points at (e.g. after the e2e harness's in-place
      // reset, or a production --clear-database republish). `maxSeenLogId` gets the same
      // treatment above, for the same reason.
      serviceReconnectDelayMs = SERVICE_RECONNECT_DELAY_MIN_MS;
      resetLeaderboardCache();
      conn.reducers.registerService({}).catch((err: unknown) => {
        console.error("registerService reducer failed (module may be outdated):", err);
      });

      // Enforcement follows deployment configuration rather than the module binary, so
      // turning the browser check off in an incident is a Railway variable change plus a
      // restart instead of a republish. Pushed on every connect because the module's
      // default is "not enforcing" and a freshly published database has no row at all.
      conn.reducers.setAttestationEnforcement({ enforce: TURNSTILE_ENABLED }).catch((err: unknown) => {
        console.error("setAttestationEnforcement reducer failed (module may be outdated):", err);
      });

      // Galaxy rows drive the new-galaxy emails below. Kept in its own subscription so a
      // rejected log query can't take it down with it (a query set fails as a unit).
      conn.subscriptionBuilder().subscribe(["SELECT * FROM galaxy"]);

      // Logs, scoped to push-enabled players. Snapshot rows are filtered inside the row
      // callbacks — see `setupLogNotifications` for why `onApplied` cannot gate them.
      subscribeToLogs(conn);

      // Email all players when a brand-new galaxy opens up: its generation finishes and
      // `ready` flips false → true, which happens once per galaxy. Only an update can carry
      // that transition. A (re)connect delivers its snapshot as inserts on a fresh row
      // cache, so galaxies that were already ready never re-send.
      conn.db.galaxy.onUpdate((_ctx, oldGalaxy, newGalaxy) => {
        if (oldGalaxy.ready || !newGalaxy.ready) return;
        const galaxyId = newGalaxy.galaxyId.toString();
        sendNewGalaxyEmails(galaxyId).catch((err: unknown) => {
          console.error(`[email] galaxy ${galaxyId}: announcement failed:`, err);
        });
      });

      // Push notifications for new game logs. Prime the subscription cache first so
      // the first logs after a (re)connect can still be delivered.
      refreshPushSubscriptions();
      setupLogNotifications(conn);
    })
    .onConnectError((_conn, err) => {
      if (isStale()) return;
      logConnectionFailure("Service account connection failed", err, SERVICE_TOKEN);
      scheduleServiceReconnect();
    })
    .onDisconnect((_conn, err) => {
      if (isStale()) return;
      serviceConn = null;
      console.warn(
        err
          ? `Service account disconnected (${describeConnectError(err)}), reconnecting...`
          : "Service account disconnected, reconnecting...",
      );
      scheduleServiceReconnect();
    })
    .build();
}

async function sendNewGalaxyEmails(galaxyId: string) {
  if (!mailer) return;
  // Every link points back at this deployment: the galaxy only exists in this server's
  // database, and so does the unsubscribe flag the link clears.
  const publicUrl = process.env.PUBLIC_URL || "http://localhost:8080";
  const recipients = await fetchPlayerEmailRecipients();
  const mails: OutgoingMail[] = recipients.map(({ email, locale }) => ({
    ...newGalaxyMail(makeT(locale), publicUrl, `${publicUrl}/api/unsubscribe?token=${createUnsubscribeToken(email)}`),
    to: email,
  }));
  const { sent, failed } = await mailer.sendBatch(mails);
  console.log(`[email] galaxy ${galaxyId} ready: sent ${sent}, failed ${failed} of ${mails.length}`);
}

connectServiceAccount();

// Reconcile the push-subscription cache periodically. Register/unregister keep it current
// on their own, so this only catches drift (another instance, or a direct DB write).
if (VAPID_PUBLIC_KEY && SERVICE_TOKEN) {
  setInterval(refreshPushSubscriptions, PUSH_SUBS_REFRESH_MS).unref();
}

/**
 * The identity hex string for a long-lived auth token.
 *
 * Used to open a whole temporary `DbConnection` — a full SDK connection, with its own
 * `TableCache` per table, every row deserializer, and a WebSocket — for the sole purpose of
 * reading `conn.identity` back off it, once per auth/checkout/push/invite request. That is
 * more than reading the answer needs: the SDK itself gets the identity with one HTTP call,
 * `POST /v1/identity/websocket-token` (the same exchange `openWebSocket` makes before it
 * ever opens a socket), whose returned short-lived JWT already carries the identity as a
 * `hex_identity` claim — the server derives the connection's identity from this very token.
 * See `identityFromWebsocketToken`'s doc comment for the detail. Reading the claim directly
 * needs no socket, no per-connection SDK object, and no addition to the SDK's global
 * type-serializer cache (`SERIALIZERS` in `algebraic_type.ts`), which a temporary connection
 * grows by one entry every time this is called.
 *
 * Bounded by the same concurrency/timeout pattern as `sqlQuery`, since this hits the same
 * SpacetimeDB HTTP API.
 */
async function getIdentityFromToken(token: string): Promise<string> {
  await acquireSqlSlot();
  try {
    const res = await fetch(websocketTokenUrl(SPACETIMEDB_INTERNAL_URL), {
      method: "POST",
      headers: { "Authorization": `Bearer ${token}` },
      signal: AbortSignal.timeout(SQL_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`websocket-token ${res.status} ${res.statusText}`);
    const body = (await res.json()) as { token?: unknown };
    const identity = typeof body.token === "string" ? identityFromWebsocketToken(body.token) : null;
    if (!identity) throw new Error("Could not determine identity");
    return identity;
  } finally {
    releaseSqlSlot();
  }
}

const app = express();
app.set("trust proxy", 1); // Trust first proxy (Railway, etc.)

// Railway's deploy healthcheck (.railway/railway.ts). Registered before every other
// middleware so no redirect, header rule or limiter can answer the probe instead. This
// process only starts once entrypoint.sh has published the module and run the migrations,
// so answering at all is the signal: Railway keeps the previous deployment serving until
// it does, instead of switching traffic to a container that is still publishing.
app.get("/health", (_req, res) => {
  res.status(200).type("text/plain").send("ok");
});

// Compress every response worth compressing. This process serves the SPA bundle, the
// server-rendered pages and the static assets itself: Railway puts no compressing proxy
// in front of it, and Vite emits no pre-compressed files. Without this the main bundle
// goes out at 672 KB where gzip makes it 192 KB, on every first load.
//
// The SpacetimeDB proxy routes are excluded. `proxy.web` writes the upstream response
// straight into `res`, and the only thing served there is a websocket token small enough
// that a round of deflate would cost more than it saves.
app.use(compression({
  filter: (req, res) => !req.path.startsWith("/v1/") && compression.filter(req, res),
}));

// Stripe webhook needs raw body — must be registered BEFORE express.json()
app.post("/api/stripe-webhook", express.raw({ type: "application/json" }), async (req, res) => {
  if (!stripe || !STRIPE_WEBHOOK_SECRET) {
    res.status(500).json({ error: "Stripe not configured" });
    return;
  }

  const sig = req.headers["stripe-signature"];
  if (!sig) {
    res.status(400).json({ error: "Missing stripe-signature header" });
    return;
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, STRIPE_WEBHOOK_SECRET);
  } catch (err: unknown) {
    console.error("Webhook signature verification failed:", err);
    res.status(400).json({ error: "Invalid signature" });
    return;
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const identityHex = session.metadata?.identity_hex;
        const credits = Number(session.metadata?.credits);
        // Only grant on a fully paid one-time purchase.
        if (
          identityHex &&
          Number.isFinite(credits) &&
          credits > 0 &&
          session.payment_status === "paid"
        ) {
          if (!serviceConn) {
            // Can't grant right now — 503 so Stripe redelivers. The grant is
            // idempotent (keyed on the session id), so a redelivery is safe.
            res.status(503).json({ error: "Service unavailable" });
            return;
          }
          // Await so a failed grant throws → 500 → Stripe redelivers, instead of
          // silently 200-ing and losing a paid purchase. Bounded by `serviceCall`, same as
          // every other awaited reducer call on this connection: unwrapped, a half-open
          // socket would leave this webhook request pending until Stripe's own timeout.
          await serviceCall(
            "grant_credits",
            requireService().reducers.grantCredits({
              identityHex,
              amount: BigInt(credits),
              sessionId: session.id,
            }),
          );
        }
        break;
      }
    }
    res.json({ received: true });
  } catch (err) {
    console.error("Webhook handler error:", err);
    res.status(500).json({ error: "Webhook handler failed" });
  }
});

app.use(express.json());

// Origins the browser must reach to talk to SpacetimeDB directly. Before opening
// the WebSocket the SDK does an HTTPS fetch to `<db>/v1/identity/websocket-token`,
// so connect-src has to allow the DB's http(s) origin, not just the wss socket.
// Derived from the public DB URL so it's correct per environment (and empty for
// same-origin proxying, where 'self' already covers it).
const spacetimeConnectSrc = SPACETIMEDB_URL.startsWith("ws")
  ? [SPACETIMEDB_URL, SPACETIMEDB_URL.replace(/^wss:\/\//i, "https://").replace(/^ws:\/\//i, "http://")]
  : [];

// Google Analytics (gtag.js): the loader comes from googletagmanager.com and the
// hits go to the google-analytics.com / analytics.google.com collect endpoints.
// Turnstile serves its loader script, its challenge iframe and its own telemetry from one
// origin, so the same host goes into script-src, frame-src and connect-src.
const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

const analyticsScriptSrc = ["https://www.googletagmanager.com"];
const analyticsConnectSrc = [
  "https://*.google-analytics.com",
  "https://*.analytics.google.com",
  "https://*.googletagmanager.com",
];
const analyticsImgSrc = ["https://*.google-analytics.com", "https://*.googletagmanager.com"];

// Security headers
// Use helmet for defaults but manage the Content-Security-Policy per-request so we can
// include a per-request nonce that matches inline scripts emitted during SSR.
app.use(helmet());

// Per-request CSP nonce generator and header setter. Generates a base64 nonce, makes it
// available as `res.locals.cspNonce` for downstream code, and writes a CSP header that
// includes the nonce in `script-src` and `style-src` so inline scripts/styles are allowed.
app.use((_req, res, next) => {
  try {
    const nonce = crypto.randomBytes(16).toString("base64").replace(/=+$/g, "");
    // Expose for sendHtml to inject into the rendered document
    res.locals.cspNonce = nonce;

    const scriptSrc = ["'self'", `'nonce-${nonce}'`, "'unsafe-eval'", ...analyticsScriptSrc, TURNSTILE_ORIGIN].join(" ");
    // No nonce in style-src, deliberately. A nonce makes browsers ignore 'unsafe-inline'
    // (CSP 2 and later), and inline styles are not optional here: the SSR pages carry their
    // whole stylesheet in one inline <style>, and the app sets several hundred inline style
    // attributes, which cannot carry a nonce at all. Adding one here blanked every SSR page.
    // The nonce that matters is the one in script-src above.
    const styleSrc = ["'self'", "'unsafe-inline'"].join(" ");
    const connectSrc = ["'self'", "wss:", "ws:", ...spacetimeConnectSrc, ...analyticsConnectSrc, TURNSTILE_ORIGIN].join(" ");
    const imgSrc = ["'self'", "data:", ...analyticsImgSrc].join(" ");

    const directives = [
      `default-src 'self'`,
      `script-src ${scriptSrc}`,
      `style-src ${styleSrc}`,
      `connect-src ${connectSrc}`,
      `img-src ${imgSrc}`,
      `font-src 'self'`,
      `object-src 'none'`,
      `frame-src 'self' ${TURNSTILE_ORIGIN}`,
      `frame-ancestors 'none'`,
    ];

    res.setHeader('Content-Security-Policy', directives.join('; '));
  } catch {
    // If nonce generation fails for any reason, fall back to a conservative header.
    res.setHeader('Content-Security-Policy', "default-src 'self'");
  }
  next();
});

// The apex domain serves nothing of its own: every path 301s to the same path on www, so an
// old link or bookmark to swarm-mmo.com/<page> still reaches the page.
app.use((req, res, next) => {
  const target = apexRedirect(req.headers.host, req.originalUrl);
  if (target) return res.redirect(301, target);
  next();
});

// Keep every non-production host out of the index. The staging deploy serves the same
// pages, with the same canonical tags and the same wiki text, so a crawler that reaches
// https://swarm-mmo-staging.up.railway.app/ would find a full duplicate of the live site.
//
// Set as a header rather than in the page markup because it covers what the markup cannot:
// the SPA shell, the sitemap, and static files under dist/. The live hosts are left alone
// and stay indexable. See isIndexableHost() for which those are.
app.use((req, res, next) => {
  if (!isIndexableHost(req.headers.host)) {
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
  }
  next();
});

// Rate limiting: verification emails (most abuse-prone). Two limiters, because they bound
// different things. The per-identity one is the real cap on how often one account may have
// a code sent: five in fifteen minutes is plenty for a mistyped address and a resend. The
// per-IP one is the ceiling on what one address can push at Resend, and it is looser than
// the identity cap so that one household, or one player who cleared their storage and is
// now a new identity, is not locked out by the retries of the last attempt.
const EMAIL_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const emailLimiter = rateLimit({
  windowMs: EMAIL_LIMIT_WINDOW_MS,
  max: 12, // per IP per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Try again later." },
});
const emailIdentityLimiter = rateLimit({
  windowMs: EMAIL_LIMIT_WINDOW_MS,
  max: 5, // per token (device identity) per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Try again later." },
  // Keyed by a digest of the token rather than the token, so the limiter's store never
  // holds a credential. A request with no token falls back to the address; it is refused
  // by the handler anyway.
  keyGenerator: (req) => {
    const token = req.body?.token;
    return typeof token === "string" && token
      ? crypto.createHash("sha256").update(token).digest("hex")
      : ipKeyGenerator(req.ip ?? "");
  },
});

// Rate limiting: general API calls.
//
// The ceiling is env-tunable for one reason: the whole e2e suite drives every /api route
// from a single address, so it shares one bucket that no real player ever shares, and a
// spec that legitimately makes a dozen calls (registering past the push device cap) then
// starves whatever spec runs next. The harness raises it; nothing else sets the variable,
// so every deployment gets 30.
const API_RATE_LIMIT_PER_MIN = Number(process.env.API_RATE_LIMIT_PER_MIN) || 30;
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: API_RATE_LIMIT_PER_MIN, // per IP per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Try again later." },
});

// Rate limiting: browser attestation. A tab solves once on entry and then once per TTL,
// so a couple per hour is the honest ceiling for one player; this leaves room for retries
// and several tabs while still bounding what one IP can push at siteverify.
const attestLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Try again later." },
});

/**
 * Public configuration for the Turnstile widget.
 *
 * Served at runtime rather than baked into the bundle so the site key can be rotated with a
 * Railway variable change.
 *
 * Answers 200 with `enabled: false` when the check is switched off, NOT an error status.
 * Unlike /api/push/vapid-public-key, which is only fetched when a player turns push on,
 * this is fetched on every connect — so a 503 here would put "Failed to load resource" in
 * the console of every page load in any deployment without a secret, including local dev.
 * A disabled feature is a configuration state the endpoint reports successfully.
 */
app.get("/api/attest/config", (_req, res) => {
  if (!TURNSTILE_ENABLED) {
    res.json({ enabled: false });
    return;
  }
  res.json({ enabled: true, siteKey: TURNSTILE_SITE_KEY, ttlMs: ATTESTATION_TTL_MS });
});

/**
 * Verify a Turnstile token and record the resulting attestation against an account.
 *
 * This is the only place the Turnstile secret is used. Verification cannot happen in the
 * SpacetimeDB module (reducers may not make network calls) and must not happen in the
 * browser, so Express verifies and then writes the result to the database through a
 * service-only reducer — the same division of labour as the Stripe webhook.
 *
 * The caller proves it owns the identity it attests by sending its SpacetimeDB token as
 * `sessionToken`. Without that, one machine could solve on behalf of a fleet of identities
 * that play from elsewhere, which is what production saw in October 2026: one address posted
 * thousands of accepted solves while opening almost no game sockets of its own.
 *
 * The attestation also carries a keyed hash of the caller's address (`ipQuotaKey`), which
 * `play_as_guest` charges when the attestation is spent on a new guest account. That is the
 * per-address cap; Turnstile alone prices an account at one solve, which is cheap to buy.
 */
app.post("/api/attest", attestLimiter, async (req, res) => {
  if (!TURNSTILE_ENABLED) {
    res.status(503).json({ code: "api.attest.unavailable", error: "Browser check not configured" });
    return;
  }
  if (!serviceConn) {
    res.status(503).json({ code: "api.attest.unavailable", error: "Service unavailable. Try again later." });
    return;
  }

  logProxyHeaders(`attest req.ip=${req.ip}`, req.headers, req.socket.remoteAddress);
  const { identity, token, sessionToken } = req.body ?? {};
  if (typeof identity !== "string" || !/^[0-9a-f]{1,64}$/i.test(identity)) {
    res.status(400).json({ code: "api.attest.rejected", error: "Invalid identity" });
    return;
  }
  if (typeof token !== "string" || !token || token.length > TURNSTILE_MAX_TOKEN_LEN) {
    res.status(403).json({ code: "api.attest.rejected", error: "Invalid token" });
    return;
  }
  if (typeof sessionToken !== "string" || !sessionToken || sessionToken.length > SESSION_TOKEN_MAX_LEN) {
    res.status(403).json({ code: "api.attest.rejected", error: "Browser check rejected", reason: "session-missing" });
    return;
  }
  const claimed = identity.toLowerCase();

  // Ownership before siteverify, so a request that could never be admitted does not spend
  // the caller's solve. An unreachable SpacetimeDB is a 503, like siteverify being down.
  let deviceHex: string;
  try {
    deviceHex = await getIdentityFromToken(sessionToken);
  } catch (err) {
    // `getIdentityFromToken` puts the HTTP status in its message; a 4xx is SpacetimeDB
    // refusing the token, anything else is SpacetimeDB being unreachable.
    if (err instanceof Error && /^websocket-token 4\d\d\b/.test(err.message)) {
      res.status(403).json({ code: "api.attest.rejected", error: "Browser check rejected", reason: "session-invalid" });
      return;
    }
    console.error("Attest: session token lookup failed:", err);
    res.status(503).json({ code: "api.attest.unavailable", error: "Browser check unavailable" });
    return;
  }
  // The cache answers for every link older than one refresh; only a claim it cannot confirm
  // (a login moments ago) costs the SQL round trip.
  const cachedPrimary = attestCache.primary(deviceHex);
  const primaryHex = attestClaimAllowed(deviceHex, cachedPrimary, claimed)
    ? cachedPrimary
    : await resolvePrimaryIdentity(deviceHex);
  if (!attestClaimAllowed(deviceHex, primaryHex, claimed)) {
    console.warn(`Turnstile rejected — session-mismatch:claimed=${claimed} session=${deviceHex}`);
    res.status(403).json({ code: "api.attest.rejected", error: "Browser check rejected", reason: "session-mismatch" });
    return;
  }

  let result: {
    success?: boolean;
    action?: string;
    hostname?: string;
    cdata?: string;
    "error-codes"?: string[];
  };
  try {
    const verifyRes = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(TURNSTILE_VERIFY_TIMEOUT_MS),
      body: new URLSearchParams({
        secret: TURNSTILE_SECRET_KEY,
        response: token,
        remoteip: req.ip ?? "",
        // Safe to retry: Cloudflare treats a repeat with the same key as the same attempt
        // rather than a replay. `trust proxy` is already set, so req.ip is the real client.
        idempotency_key: crypto.randomUUID(),
      }),
    });
    if (!verifyRes.ok) throw new Error(`siteverify ${verifyRes.status}`);
    result = await verifyRes.json();
  } catch (err) {
    // Cloudflare unreachable or slow. Fail this request without touching enforcement: a
    // player retries in seconds, whereas flipping the global switch on a transient blip
    // would hand the game to a scripter for as long as nobody noticed.
    console.error("Turnstile siteverify unreachable:", err);
    res.status(503).json({ code: "api.attest.unavailable", error: "Browser check unavailable" });
    return;
  }

  // Every one of these is load-bearing. `success` alone would accept a token minted for a
  // different widget, solved on a cloned page, or bound to somebody else's identity.
  //
  // Evaluated one at a time rather than as a single `&&` chain so a refusal can say WHICH
  // check failed. A bare "rejected" is close to undiagnosable in production: the four
  // failure modes have completely different fixes (bad secret, wrong widget, a hostname
  // missing from TURNSTILE_HOSTNAMES, a stale identity binding) and only the operator can
  // tell them apart.
  const reason =
    result.success !== true
      ? `siteverify-failed:${(result["error-codes"] ?? []).join(",") || "no-codes"}`
      : result.action !== TURNSTILE_ACTION
        ? `action-mismatch:got=${result.action} want=${TURNSTILE_ACTION}`
        : typeof result.hostname !== "string" || !TURNSTILE_HOSTNAMES.has(result.hostname)
          ? `hostname-not-allowed:got=${result.hostname} allowed=${[...TURNSTILE_HOSTNAMES].join("|")}`
          : result.cdata !== claimed
            ? `cdata-mismatch:got=${result.cdata} want=${claimed}`
            : null;
  if (reason) {
    console.warn(`Turnstile rejected — ${reason}`);
    // Returned to the caller as well as logged. None of it is sensitive (the client already
    // knows its own identity, the hostname it is on, and the action it sent) and without it
    // this is only debuggable by someone holding the Railway logs.
    res.status(403).json({ code: "api.attest.rejected", error: "Browser check rejected", reason });
    return;
  }

  try {
    await serviceCall(
      "record_attestation_from",
      requireService().reducers.recordAttestationFrom({
        identityHex: deviceHex,
        ttlMs: BigInt(ATTESTATION_TTL_MS),
        ipKey: ipQuotaKey(req.ip ?? "", UNSUBSCRIBE_SECRET),
      }),
    );
  } catch (err) {
    console.error("recordAttestation reducer failed:", err);
    res.status(503).json({ code: "api.attest.unavailable", error: "Browser check unavailable" });
    return;
  }

  // Write-through to the egress proxy's own cache, so this solve takes effect on the next
  // frame this socket sends rather than waiting for the periodic reload. `req.ip` is what
  // hands the low tier off to the browser's tokenless FIRST socket — see `socketsToPromote`
  // for why that promotion is capped to one recent anonymous socket, not every one at this
  // address.
  const nowMs = Date.now();
  attestCache.mark(claimed, nowMs + ATTESTATION_TTL_CLAMPED_MS, nowMs);
  for (const match of socketsToPromote(candidatesFromLiveSockets(), attestCache.primary(claimed), nowMs, req.ip)) {
    match.live.budget.promote(EGRESS_BURST_BYTES, EGRESS_RATE_BYTES_PER_SEC, nowMs);
  }

  res.json({ success: true, expiresAt: Date.now() + ATTESTATION_TTL_MS });
});

// API endpoint
app.post("/api/send-verification-email", emailLimiter, emailIdentityLimiter, async (req, res) => {
  const { email, token } = req.body;

  if (!email || typeof email !== "string" || !email.includes("@")) {
    res.status(400).json({ code: "api.verify.invalidEmail", error: "Invalid email" });
    return;
  }

  if (!token || typeof token !== "string") {
    res.status(400).json({ error: "Authentication token required" });
    return;
  }

  if (!mailer) {
    res.status(500).json({ error: "RESEND_API_KEY not configured" });
    return;
  }
  // The form posts the language the player reads the game in; anything else is English.
  const locale: Locale = isLocale(req.body.locale) ? req.body.locale : DEFAULT_LOCALE;

  const code = String(crypto.randomInt(100000, 1000000));

  try {
    const identity = await getIdentityFromToken(token);

    // Persist the code BEFORE sending the email. Otherwise a failure here (e.g. the
    // service identity isn't registered) would surface as "failed to send" even though
    // the email already went out — the user would receive a code the server can't verify.
    await storePendingCode(identity, email, code);

    try {
      await mailer.send({ ...verificationMail(makeT(locale), code, CODE_EXPIRY_MS / 60_000), to: email });
    } catch (mailErr) {
      // The email never went out — drop the stored code so a retry starts clean and no
      // dangling verification is left that the user never received.
      await deletePendingCode(identity).catch(() => {});
      throw mailErr;
    }

    res.json({ success: true });
  } catch (err: unknown) {
    // Log the cause, don't return it: the underlying message can carry service-identity
    // details and Resend rejections that a caller has no business seeing.
    console.error("Verification email error:", err);
    const { status, body } = verifyFailureResponse(err, "api.verify.sendFailed", "Failed to send verification email");
    res.status(status).json(body);
  }
});

// --- Verify Code ---
app.post("/api/verify-code", apiLimiter, async (req, res) => {
  const { code, token } = req.body;

  if (!code || typeof code !== "string" || code.length !== 6) {
    res.status(400).json({ error: "Invalid code" });
    return;
  }

  if (!token || typeof token !== "string") {
    res.status(400).json({ error: "Authentication token required" });
    return;
  }

  try {
    const identity = await getIdentityFromToken(token);
    const pending = await fetchPendingCode(identity);

    if (!pending) {
      res.status(400).json({ code: "api.verify.noPending", error: "No pending verification. Request a new code." });
      return;
    }

    if (Date.now() > pending.expiresAt) {
      await deletePendingCode(identity);
      res.status(400).json({ code: "api.verify.expired", error: "Code expired. Request a new code." });
      return;
    }

    if (pending.attempts >= MAX_ATTEMPTS) {
      await deletePendingCode(identity);
      res.status(400).json({ code: "api.verify.tooManyAttempts", error: "Too many attempts. Request a new code." });
      return;
    }

    if (pending.code !== code) {
      await incrementPendingAttempts(identity);
      res.status(400).json({ error: "Invalid code" });
      return;
    }

    // Code is valid — call service reducer to verify the email
    if (!serviceConn) {
      res.status(500).json({ code: "api.verify.unavailable", error: "Service unavailable. Try again later." });
      return;
    }

    const currentIdentity = identity.toLowerCase();
    const emailAccounts = await fetchIdentitiesByEmail(pending.email);
    const otherAccounts = emailAccounts.filter((id) => id !== currentIdentity);

    // Verify the email. When the email already belongs to another account,
    // verify_email creates an identity_link aliasing this device to that
    // primary account (instead of swapping or migrating identities). This
    // device keeps its own SpacetimeDB identity but acts as the primary.
    await serviceCall(
      "verify_email",
      requireService().reducers.verifyEmail({ identityHex: identity, email: pending.email }),
    );
    await deletePendingCode(identity);

    // Signal the client to reconnect so it re-resolves its primary identity
    // from the freshly created identity_link.
    res.json({ success: true, linked: otherAccounts.length > 0 });
  } catch (err: unknown) {
    console.error("Verify code error:", err);
    const { status, body } = verifyFailureResponse(err, "api.verify.failed", "Verification failed");
    res.status(status).json(body);
  }
});

// --- Credit packs: prices in the player's currency and the active bonus sale ---
// Public, no token: prices and sales are the same for everyone. Answers without prices when
// Stripe is unconfigured or unreachable, and the sale still shows.
app.get("/api/credit-packs", apiLimiter, async (req, res) => {
  const locales = parseLocales(req.query.locales);
  res.json(creditPackOffer(locales, await packPrices(), Date.now()));
});

// --- Stripe: Create Checkout Session (one-time credit pack purchase) ---
app.post("/api/create-checkout-session", apiLimiter, async (req, res) => {
  if (!stripe) {
    res.status(500).json({ error: "Stripe not configured" });
    return;
  }

  const { token, pack } = req.body;
  if (!token || typeof token !== "string") {
    res.status(400).json({ error: "Authentication token required" });
    return;
  }

  // Resolve the pack server-side from its credit amount — never trust a
  // client-sent price or credit value.
  const selected = CREDIT_PACKS.find((p) => p.credits === Number(pack));
  if (!selected || !selected.priceId) {
    res.status(400).json({ error: "Unknown pack" });
    return;
  }

  try {
    const identityHex = await getIdentityFromToken(token);

    // Search for existing Stripe customer with this identity
    const existingCustomers = await stripe.customers.search({
      query: `metadata["identity_hex"]:"${identityHex}"`,
    });

    let customerId: string;
    if (existingCustomers.data.length > 0) {
      customerId = existingCustomers.data[0].id;
    } else {
      const customer = await stripe.customers.create({
        metadata: { identity_hex: identityHex },
      });
      customerId = customer.id;
    }

    // What this purchase grants (base plus any sale bonus) is fixed now, so a player who
    // pays a little after the sale ends still gets what the panel showed.
    const plan = checkoutPlan(selected.credits, Date.now());
    if (!plan) throw new Error(`no checkout plan for configured pack ${selected.credits}`);

    const origin = getSafeOrigin(req);
    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      mode: "payment",
      line_items: [{ price: selected.priceId, quantity: 1 }],
      // No `currency`: passing one pins it and turns off localisation. Left out, Checkout
      // charges in the payer's local currency by location, using the Price's
      // `currency_options` amount where there is one and Adaptive Pricing's converted amount
      // otherwise (the payer covers that conversion fee). The webhook is unaffected: it
      // grants from metadata, never from the amount paid.
      adaptive_pricing: { enabled: true },
      allow_promotion_codes: true,
      // Back into the game, not the landing page: the SPA is what reads ?purchase
      // and shows the outcome.
      success_url: `${origin}${PLAY_PATH}?purchase=success`,
      cancel_url: `${origin}${PLAY_PATH}?purchase=cancelled`,
      metadata: {
        identity_hex: identityHex,
        credits: String(plan.credits),
        bonus_credits: String(plan.bonusCredits),
        sale_id: plan.saleId ?? "",
      },
    });

    res.json({ url: session.url });
  } catch (err: unknown) {
    console.error("Create checkout session error:", err);
    res.status(500).json({ error: "Failed to create checkout session" });
  }
});

// --- Email Unsubscribe ---
const UNSUBSCRIBE_SECRET = process.env.UNSUBSCRIBE_SECRET!;

function createUnsubscribeToken(email: string): string {
  return signToken(UNSUBSCRIBE_SECRET, email);
}

function verifyUnsubscribeToken(token: string): string | null {
  return verifyToken(UNSUBSCRIBE_SECRET, token);
}

/** The shared shell for the unsubscribe pages. */
function unsubscribePage(body: string): string {
  return `<html><body style="font-family:sans-serif;background:#08080f;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;">
    <div style="text-align:center;">${body}</div>
  </body></html>`;
}

/**
 * Clear the subscription on every account holding this address.
 *
 * `requireService()` is called fresh inside the map, not hoisted above the await in
 * `fetchIdentitiesByEmail`: the service connection can drop while that lookup is in flight,
 * and reading it once beforehand (the previous `serviceConn!`) would carry a stale
 * connection — or `null` — past the point where it was last known good.
 */
async function applyUnsubscribe(email: string): Promise<"ok" | "not-found" | "failed"> {
  let identityHexes: string[];
  try {
    identityHexes = await fetchIdentitiesByEmail(email);
  } catch (err) {
    console.error(`[email] unsubscribe lookup failed: ${describeConnectError(err)}`);
    return "failed";
  }
  if (identityHexes.length === 0) return "not-found";

  const results = await Promise.allSettled(
    identityHexes.map((identityHex) =>
      serviceCall(
        "set_email_unsubscribed",
        requireService().reducers.setEmailUnsubscribed({ identityHex, unsubscribed: true }),
      )
    )
  );
  return results.every((r) => r.status === "rejected") ? "failed" : "ok";
}

// Unsubscribing takes a POST. A GET only renders the confirmation form: mail clients and
// link scanners fetch every URL they are shown, so a GET that wrote would unsubscribe
// people who never clicked. The POST also serves RFC 8058 one-click unsubscribe, which is
// what the List-Unsubscribe-Post header on the new-galaxy mail advertises; its body is
// `List-Unsubscribe=One-Click` and it carries the token in the query string.
app.get("/api/unsubscribe", apiLimiter, (req, res) => {
  const token = typeof req.query.token === "string" ? req.query.token : "";
  const email = token ? verifyUnsubscribeToken(token) : null;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  if (!email) {
    res.status(400).send(unsubscribePage(`<h1 style="color:#00e5ff;">Invalid link</h1>`));
    return;
  }

  // Re-derive the token from the verified email rather than echoing the query string
  // back into the page. The result is base64url plus hex, so it needs no escaping.
  const canonical = createUnsubscribeToken(email);
  res.send(unsubscribePage(`
      <h1 style="color:#00e5ff;">Unsubscribe</h1>
      <p>Stop receiving mail when a new round starts?</p>
      <form method="post" action="/api/unsubscribe">
        <input type="hidden" name="token" value="${canonical}">
        <button type="submit" style="font:inherit;background:#00e5ff;color:#08080f;border:0;border-radius:6px;padding:10px 20px;cursor:pointer;">Unsubscribe</button>
      </form>
      <p style="color:#556;font-size:0.85rem;">You can turn this back on in your in-game settings.</p>`));
});

app.post("/api/unsubscribe", apiLimiter, express.urlencoded({ extended: false }), async (req, res) => {
  const raw = req.body?.token ?? req.query.token;
  const token = typeof raw === "string" ? raw : "";
  const email = token ? verifyUnsubscribeToken(token) : null;
  res.setHeader("Cache-Control", "no-store");
  if (!email) {
    res.status(400).send(unsubscribePage(`<h1 style="color:#00e5ff;">Invalid link</h1>`));
    return;
  }

  if (!serviceConn) {
    res.status(500).send(unsubscribePage(`<h1 style="color:#00e5ff;">Service unavailable, try again later</h1>`));
    return;
  }

  const outcome = await applyUnsubscribe(email);
  if (outcome === "not-found") {
    res.status(400).send(unsubscribePage(`<h1 style="color:#00e5ff;">Account not found</h1>`));
    return;
  }
  if (outcome === "failed") {
    console.error("Failed to unsubscribe all matching identities for email", email);
    res.status(500).send(unsubscribePage(`<h1 style="color:#00e5ff;">Could not process unsubscribe right now</h1>`));
    return;
  }

  res.send(unsubscribePage(`
      <h1 style="color:#00e5ff;">Unsubscribed</h1>
      <p>You will no longer receive mail when a new round starts.</p>
      <p style="color:#556;font-size:0.85rem;">You can re-subscribe from your in-game settings.</p>`));
});

// --- Watch emails ---
//
// The module queues one row per alert of a watch whose owner ticked "email me"; this
// drains the queue on a timer. See src/watchMail.ts for what happens to each row.

/** The link in a watch email that turns email off for that watch only. */
function watchEmailOffUrl(publicUrl: string, presetId: bigint, ownerHex: string): string {
  const token = signToken(UNSUBSCRIBE_SECRET, watchEmailPayload(presetId, ownerHex));
  return `${publicUrl}/api/watch-email-off?token=${token}`;
}

const watchMail = new WatchMailQueue({
  list: async () => parseOutboxRows(await sqlQuery("SELECT * FROM watch_email_outbox")),
  recipient: async (playerHex) => {
    // Interpolated into SQL, so held to exactly what an identity looks like.
    if (!/^[0-9a-f]{64}$/.test(playerHex)) return null;
    const found = parseEmailRecipients(await sqlQuery(
      `SELECT pe.email, pp.locale FROM player_email2 pe JOIN player p ON pe.identity = p.identity JOIN player_private pp ON pe.identity = pp.identity WHERE p.verified = true AND pe.identity = x'${playerHex}'`,
    ));
    return found[0] ?? null;
  },
  send: mailer ? (mail) => mailer.send(mail) : null,
  render: (row, to) => {
    const publicUrl = process.env.PUBLIC_URL || "http://localhost:8080";
    return {
      ...watchAlertMail(makeT(to.locale), publicUrl, row, watchEmailOffUrl(publicUrl, row.presetId, row.playerHex)),
      to: to.email,
    };
  },
  ack: async (id) => {
    await serviceCall("ack_watch_email", requireService().reducers.ackWatchEmail({ id }));
  },
  now: () => Date.now(),
  log: (message) => console.error(message),
});

if (SERVICE_TOKEN) {
  let draining = false;
  setInterval(() => {
    // One pass at a time, and none while the service connection is down: acking needs it.
    if (draining || !serviceConn) return;
    draining = true;
    watchMail.drain()
      .then((outcomes) => {
        if (outcomes.size > 0) console.log(`[email] watch queue: ${[...outcomes.values()].join(", ")}`);
      })
      .catch((err: unknown) => console.error(`[email] watch queue: ${describeConnectError(err)}`))
      .finally(() => { draining = false; });
  }, WATCH_MAIL_POLL_MS).unref();
}

// Same shape as /api/unsubscribe: a GET only shows the form, the POST (also RFC 8058
// one-click) turns the watch's email off.
app.get("/api/watch-email-off", apiLimiter, (req, res) => {
  const token = typeof req.query.token === "string" ? req.query.token : "";
  const payload = token ? verifyToken(UNSUBSCRIBE_SECRET, token) : null;
  const target = payload ? parseWatchEmailPayload(payload) : null;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  if (!target) {
    res.status(400).send(unsubscribePage(`<h1 style="color:#00e5ff;">Invalid link</h1>`));
    return;
  }
  const canonical = signToken(UNSUBSCRIBE_SECRET, watchEmailPayload(target.presetId, target.ownerHex));
  res.send(unsubscribePage(`
      <h1 style="color:#00e5ff;">Stop watch emails</h1>
      <p>Stop email for this watch? It keeps writing to your Logs.</p>
      <form method="post" action="/api/watch-email-off">
        <input type="hidden" name="token" value="${canonical}">
        <button type="submit" style="font:inherit;background:#00e5ff;color:#08080f;border:0;border-radius:6px;padding:10px 20px;cursor:pointer;">Stop emails</button>
      </form>`));
});

app.post("/api/watch-email-off", apiLimiter, express.urlencoded({ extended: false }), async (req, res) => {
  const raw = req.body?.token ?? req.query.token;
  const token = typeof raw === "string" ? raw : "";
  const payload = token ? verifyToken(UNSUBSCRIBE_SECRET, token) : null;
  const target = payload ? parseWatchEmailPayload(payload) : null;
  res.setHeader("Cache-Control", "no-store");
  if (!target) {
    res.status(400).send(unsubscribePage(`<h1 style="color:#00e5ff;">Invalid link</h1>`));
    return;
  }
  if (!serviceConn) {
    res.status(500).send(unsubscribePage(`<h1 style="color:#00e5ff;">Service unavailable, try again later</h1>`));
    return;
  }
  try {
    await serviceCall(
      "disable_watch_email",
      requireService().reducers.disableWatchEmail({ presetId: target.presetId, ownerHex: target.ownerHex }),
    );
  } catch (err) {
    console.error(`[email] disable_watch_email failed: ${describeConnectError(err)}`);
    res.status(500).send(unsubscribePage(`<h1 style="color:#00e5ff;">Could not process this right now</h1>`));
    return;
  }
  res.send(unsubscribePage(`
      <h1 style="color:#00e5ff;">Watch emails stopped</h1>
      <p>This watch no longer sends email. You can turn it back on in the Command Center.</p>`));
});

// --- Push Notification Endpoints ---
app.get("/api/push/vapid-public-key", (_req, res) => {
  if (!VAPID_PUBLIC_KEY) {
    res.status(503).json({ error: "Push notifications not configured" });
    return;
  }
  res.json({ key: VAPID_PUBLIC_KEY });
});

app.post("/api/push/subscribe", apiLimiter, async (req, res) => {
  if (!VAPID_PUBLIC_KEY) {
    res.status(503).json({ error: "Push notifications not configured" });
    return;
  }

  if (!serviceConn) {
    res.status(503).json({ error: "Service unavailable" });
    return;
  }

  const { token, subscription } = req.body;
  if (!token || typeof token !== "string") {
    res.status(400).json({ error: "Authentication token required" });
    return;
  }
  // The one conversion of this body into something storable. Anything that does not come
  // out of here is refused; `subscription` is not referenced again below.
  const parsed = parsePushSubscription(subscription);
  if (!parsed.ok) {
    // The reason goes in the log, not in the reply: it tells an operator which rule fired
    // without telling a caller how to shape the next attempt.
    console.warn(`[Push] rejected subscription (${parsed.reason})`);
    res.status(400).json({ error: "Invalid push subscription" });
    return;
  }
  const sub = parsed.value;

  try {
    const deviceHex = await getIdentityFromToken(token);
    await serviceCall(
      "register_push_subscription",
      requireService().reducers.registerPushSubscription({
        identityHex: deviceHex,
        endpoint: sub.endpoint,
        p256Dh: sub.keys.p256dh,
        auth: sub.keys.auth,
      }),
    );
    // Mirror the write into the cache so this device gets notifications immediately
    // instead of waiting for the next reconcile.
    //
    // Under the ACCOUNT's identity, not the device's: the reducer files the row under
    // the primary, and the fan-out looks subscriptions up by `game_log.player_id`, which
    // is also the primary. Caching under the device identity put the entry somewhere
    // nothing reads, so on a second device this optimistic write bought nothing.
    const accountHex = await resolvePrimaryIdentity(deviceHex);
    cachePushSubscription(accountHex, sub);
    res.json({ success: true });
  } catch (err) {
    console.error("Push subscribe error:", err);
    res.status(500).json({ error: "Failed to subscribe" });
  }
});

app.post("/api/push/unsubscribe", apiLimiter, async (req, res) => {
  if (!serviceConn) {
    res.status(503).json({ error: "Service unavailable" });
    return;
  }

  const { token, endpoint } = req.body;
  if (!token || typeof token !== "string") {
    res.status(400).json({ error: "Authentication token required" });
    return;
  }
  // Bounded even though this path only deletes: there is no reason to carry 100 kB of
  // request body into a reducer argument, and nothing longer than the cap can be stored,
  // so nothing longer than the cap can need removing.
  if (!endpoint || typeof endpoint !== "string" || endpoint.length > MAX_PUSH_ENDPOINT_LENGTH) {
    res.status(400).json({ error: "Endpoint required" });
    return;
  }

  try {
    const deviceHex = await getIdentityFromToken(token);
    await serviceCall(
      "unregister_push_subscription",
      requireService().reducers.unregisterPushSubscription({ identityHex: deviceHex, endpoint }),
    );
    // Same key as the register path, and the more visible of the two if it is wrong:
    // dropping the device's key left the real entry (under the account) in the cache, so
    // a player who turned notifications off on a second device kept receiving them until
    // the next reconcile.
    uncachePushSubscription(await resolvePrimaryIdentity(deviceHex), endpoint);
    res.json({ success: true });
  } catch (err) {
    console.error("Push unsubscribe error:", err);
    res.status(500).json({ error: "Failed to unsubscribe" });
  }
});

// --- Invite code (referral_code2 / referral2 are private tables) ---
//
// A player's invite code and invite counts used to be a live subscription
// (`WHERE identity/referrer = <self>`), which only worked because both tables were
// `public` — a client-side WHERE clause is not something SpacetimeDB enforces, so any
// client could read every row of either table. Both tables are now `private`, and this
// is the one place a player's own code and counts are read back out, the same way
// `fetchPendingCode` already reads the private `pending_verification` table.
interface InviteData {
  code: string | null;
  rows: { paid: boolean; rewardMultiplier: number }[];
}

async function fetchInviteData(primaryHex: string): Promise<InviteData> {
  const [codeResult, referralResult] = await Promise.all([
    sqlQuery(`SELECT code FROM referral_code2 WHERE identity = x'${primaryHex}'`),
    sqlQuery(`SELECT paid, reward_multiplier FROM referral2 WHERE referrer = x'${primaryHex}'`),
  ]);

  let code: string | null = null;
  if (Array.isArray(codeResult) && codeResult.length > 0 && Array.isArray(codeResult[0].rows) && codeResult[0].rows.length > 0) {
    const colIdx = columnIndex(codeResult[0].schema?.elements);
    code = String(codeResult[0].rows[0][colIdx["code"]]);
  }

  let rows: InviteData["rows"] = [];
  if (Array.isArray(referralResult) && referralResult.length > 0 && Array.isArray(referralResult[0].rows)) {
    const colIdx = columnIndex(referralResult[0].schema?.elements);
    rows = referralResult[0].rows.map((row: unknown[]) => ({
      paid: Boolean(row[colIdx["paid"]]),
      rewardMultiplier: Number(row[colIdx["reward_multiplier"]]),
    }));
  }

  return { code, rows };
}

app.post("/api/invite-code", apiLimiter, async (req, res) => {
  const { token } = req.body ?? {};
  if (!token || typeof token !== "string") {
    res.status(400).json({ error: "Authentication token required" });
    return;
  }

  try {
    const device = await getIdentityFromToken(token);
    const primary = await resolvePrimaryIdentity(device);
    res.json(await fetchInviteData(primary));
  } catch (err) {
    console.error("Invite code lookup error:", err);
    res.status(500).json({ error: "Failed to load invite data" });
  }
});

// ── Crawlable server-rendered pages ────────────────────────────────────────────
// Registered before express.static so the dynamic /sitemap.xml wins over any stale
// static file, and before the SPA/404 fallback so these paths resolve to real HTML.

// robots.txt for the hosts that are not the live site: a blanket disallow, so a crawler
// that discovers the staging URL never walks it and never sees the pages behind it. The
// production text is public/robots.txt, which express.static answers once this calls next();
// keeping it a file means the allow-list and the sitemap line have one home.
app.get("/robots.txt", (req, res, next) => {
  if (isIndexableHost(req.headers.host)) return next();
  res.type("text/plain").send("User-agent: *\nDisallow: /\n");
});

// Sitemap: every indexable page, in every published locale, on the canonical www host.
// Each entry carries the full set of hreflang alternates, which is what tells a crawler
// that the locale variants are one page rather than duplicates of each other.
//
// Built once at boot rather than per request. The page set is a compile-time constant —
// `sitemapPages()` walks the route table, not the database — so every request was
// re-rendering the same ~85 KB of XML from the same inputs.
const SITEMAP_XML = (() => {
  const urls = sitemapPages()
    .map(({ locale, id }) => {
      const links = alternatesFor(id)
        .map(
          (a) =>
            `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}"/>`,
        )
        .join("\n");
      const changefreq = id.kind === "leaderboard" ? "hourly" : "weekly";
      const date = lastmodFor(locale, id);
      const lastmod = date ? `\n    <lastmod>${date}</lastmod>` : "";
      return `  <url>\n    <loc>${urlFor(locale, id)}</loc>\n${links}${lastmod}\n    <changefreq>${changefreq}</changefreq>\n  </url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
})();

app.get("/sitemap.xml", (_req, res) => {
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.type("application/xml").send(SITEMAP_XML);
});

/**
 * The patch notes the in-game modal fetches at login.
 *
 * Fetched on every login, like /api/attest/config, so it is deliberately not behind
 * apiLimiter: that limiter's 30-per-minute bucket is shared across every /api route, and a
 * modal that fires on every session would starve it for the routes that actually need it.
 *
 * The payload is a pure function of (since, lang, build), and both vary in the URL, so it is
 * cacheable rather than no-store.
 */
app.get("/api/patch-notes", (req, res) => {
  const lang = req.query.lang;
  const locale: Locale = typeof lang === "string" && isLocale(lang) ? lang : DEFAULT_LOCALE;
  // The moment the reader last saw the notes (or last played, on a browser with no record).
  // A missing or unparseable value yields no notes: a client that cannot say what it has
  // seen is shown nothing rather than everything.
  const since = req.query.since;
  const entries = typeof since === "string" ? patchNotesSince(since) : [];
  res.setHeader("Cache-Control", "public, max-age=300");
  res.json({
    latest: PATCH_NOTES[0]?.at ?? "",
    notes: groupedByDay(entries)
      .slice(0, 10)
      .map((group) => ({
        date: group.date,
        label: patchNoteLabel(group.date, locale),
        entries: group.texts.map((text) => text[locale]),
      })),
  });
});

// The game. Serves the SPA shell from any /play URL, kept out of the index because
// "/" is the indexable page and the two would otherwise be duplicates of each other.
// Registered before the locale routers so no locale prefix can shadow it.
app.get(PLAY_PATH, async (req, res, next) => {
  // "follow" only where the links are worth following. On a non-production host the
  // middleware above has already said nofollow, and overwriting it would relax it.
  if (isIndexableHost(req.headers.host)) {
    res.setHeader("X-Robots-Tag", "noindex, follow");
  }
  // Through sendHtml, not sendFile: the shell's inline scripts (the Google tag and the
  // service worker registration) need this request's CSP nonce, or the browser refuses to
  // run them. "no-cache" because the shell names hashed asset bundles, so a cached copy of
  // it survives a deploy and asks for files that are no longer there.
  try {
    sendHtml(res, await readFile(resolve(__dirname, "dist", "index.html"), "utf8"), "no-cache");
  } catch (err) {
    next(err);
  }
});

// Landing, wiki and leaderboard, once per locale. The landing router owns "/", so this
// has to be registered before express.static would answer that path with dist/index.html.
mountSsrRoutes(app, {
  internalUrl: SPACETIMEDB_INTERNAL_URL,
  moduleName: MODULE_NAME,
  serviceToken: SERVICE_TOKEN,
});

// Share-card and icon assets are fetched cross-origin by link-preview crawlers and
// embedded into other sites' pages. Helmet's default `Cross-Origin-Resource-Policy:
// same-origin` makes browsers refuse to render them there, so the preview shows an
// empty box in any client that hot-links the image instead of re-hosting it.
// Opt just these public assets out; everything else keeps the stricter default.
app.use(
  ["/og-image.jpg", "/icon-192.png", "/icon-512.png", "/favicon.svg", "/manifest.json"],
  (_req, res, next) => {
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    next();
  },
);

// Serve static Vite build. `index: false` keeps it from answering "/" (and any other
// directory) with index.html: the landing router above owns that path, and the SPA is
// served explicitly at PLAY_PATH.
//
// Two mounts, because the directory holds two kinds of file with opposite caching needs.
//
// `dist/assets/*` is emitted by Vite with a content hash in the filename, so a given URL's
// bytes can never change: a deploy publishes new names rather than new contents. That is
// exactly what `immutable` is for, and it is worth saying — the default from
// `express.static` is `max-age=0`, which makes a browser revalidate the main bundle on
// every single load.
//
// Everything else in `dist` (scene.js, the icons, og-image.jpg, sw.js, manifest.json) keeps
// a stable name across deploys, so it gets a short TTL and revalidates. `index.html` is not
// served from here at all; PLAY_PATH sends it explicitly with `no-cache` above, which it
// needs because it names the hashed bundles.
const dist = resolve(__dirname, "dist");

// Hand over the twin `scripts/precompress.mjs` wrote at build time, when the client takes
// that encoding.
//
// `compression` above would otherwise brotli the main bundle on every uncached load at its
// default quality 4, which on this bundle measures the same as gzip; the build writes quality
// 11 once instead, about 15% smaller, and pays that cost at build time rather than per
// request. Setting `Content-Encoding` here is also what makes `compression` step aside, so
// the body is never compressed twice.
//
// The index is built once at boot rather than stat-ing the disk per request, the same way
// the sitemap is. A file with no twin — the JPEG and PNGs, anything under the size floor —
// is simply absent from the map and falls through to `express.static` untouched.
const PRECOMPRESSED_TYPES: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
  ".map": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

/** URL path -> which twins exist and what the ORIGINAL file's content type is. Serving the
 *  `.br` through `express.static` would otherwise type it `application/octet-stream`. */
function indexPrecompressed(root: string): Map<string, { br: boolean; gz: boolean; type: string }> {
  const out = new Map<string, { br: boolean; gz: boolean; type: string }>();
  const walk = (dir: string, urlPrefix: string) => {
    let entries: Dirent[];
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      // No build output (dev, or a partial image). Nothing to index; static serving and
      // the runtime compressor both still work.
      return;
    }
    for (const entry of entries) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(path, `${urlPrefix}${entry.name}/`);
        continue;
      }
      if (!entry.isFile()) continue;
      const ext = entry.name.endsWith(".br") ? ".br" : entry.name.endsWith(".gz") ? ".gz" : null;
      if (!ext) continue;
      const originalName = entry.name.slice(0, -ext.length);
      const type = PRECOMPRESSED_TYPES[extname(originalName)];
      // A twin for something outside the table would be served with the wrong type.
      if (!type) continue;
      const urlPath = `${urlPrefix}${originalName}`;
      const existing = out.get(urlPath) ?? { br: false, gz: false, type };
      if (ext === ".br") existing.br = true;
      else existing.gz = true;
      out.set(urlPath, existing);
    }
  };
  walk(root, "/");
  return out;
}

const precompressed = indexPrecompressed(dist);
console.log(`Precompressed static files: ${precompressed.size}`);

app.use((req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  const twins = precompressed.get(req.path);
  if (!twins) return next();
  // Set regardless of which branch wins below: the same URL now has more than one possible
  // body, so a shared cache must key on the encoding. `compression` normally does this
  // itself, and it is about to be skipped.
  //
  // res.vary() appends, for the reason spelled out in `preferBrowserLanguage`: setHeader
  // would drop whatever else had already claimed Vary.
  res.vary("Accept-Encoding");
  const accepted = req.headers["accept-encoding"];
  const header = Array.isArray(accepted) ? accepted.join(",") : (accepted ?? "");
  const encoding = twins.br && /\bbr\b/.test(header)
    ? "br"
    : twins.gz && /\bgzip\b/.test(header)
      ? "gzip"
      : null;
  if (!encoding) return next();
  res.setHeader("Content-Encoding", encoding);
  res.setHeader("Content-Type", twins.type);
  // `express.static` reads `req.url`, and the query string is meaningless for a file on
  // disk (the og-image's `?v=3` cache-buster is the only one in play).
  req.url = `${req.path}.${encoding === "br" ? "br" : "gz"}`;
  next();
});

app.use(
  "/assets",
  express.static(resolve(dist, "assets"), {
    index: false,
    immutable: true,
    maxAge: "1y",
  }),
);
app.use(express.static(dist, { index: false, maxAge: "1h" }));

/**
 * How many SpacetimeDB WebSockets one address may hold open at once.
 *
 * Every connection re-streams the whole global subscription set on connect, so a host that
 * holds many sockets open and reconnects often is the largest single contributor to egress.
 * The cap is set well above what a person needs rather than at the lowest value that would
 * work: households, mobile carriers and campus networks share an address, and someone
 * playing on a laptop and a phone at once is ordinary. Raise it with the environment
 * variable if a real player is ever refused.
 */
const MAX_SOCKETS_PER_IP = numberFromEnv("MAX_SOCKETS_PER_IP", 64, 1);

/**
 * How many SpacetimeDB WebSockets one attested account may hold open at once. See
 * `admissionKey`: the address cap above is in practice a cap per Railway edge address, which
 * many unrelated players share, so it is set high and this is the one that bounds a person.
 * Four covers a laptop and a phone with a reconnect in flight on each.
 */
const MAX_SOCKETS_PER_IDENTITY = numberFromEnv("MAX_SOCKETS_PER_IDENTITY", 4, 1);

/** How often the aggregate socket count, and the memory report below it, are logged.
 *  Env-tunable so a soak test can read the memory line at a cadence shorter than 5
 *  minutes without waiting out real time. */
const SOCKET_USAGE_LOG_MS = numberFromEnv("SOCKET_USAGE_LOG_MS", 5 * 60_000, 1000);

/**
 * Live proxied game sockets per client address. The counting and the address extraction
 * live in `src/socketCap.ts` so they can be unit-tested: this file starts a listener at
 * import time, and the e2e suite points the browser straight at SpacetimeDB, so nothing
 * that runs here is otherwise covered.
 */
const socketCap = new SocketCap(MAX_SOCKETS_PER_IP);
/** The same accounting for attested accounts; see `admissionKey`. */
const identitySocketCap = new SocketCap(MAX_SOCKETS_PER_IDENTITY);

// ── Egress accounting ─────────────────────────────────────────────────────────
//
// The socket cap bounds how many connections one address may hold. It bounds nothing about
// what they cost: a single connection may subscribe to any query the module exposes, and
// re-subscribe as often as it likes, without issuing a second request. None of that is
// visible from outside — Railway's HTTP log records one line per socket and carries no byte
// counts — so over one weekend ~340 GB left through a handful of sockets held by pools of
// neighbouring addresses, and nothing here could say which ones.
//
// So this counts what we actually send, which is the thing being billed, and stops a socket
// that spends more than a player plausibly could. `socket.bytesWritten` is a cumulative
// counter on the socket we hand to the proxy, so a periodic sweep of deltas needs no
// knowledge of the WebSocket framing and works the same whether the client asked for
// compressed frames or not.

/** Burst allowance per socket. Has to cover one connect: a client is sent a snapshot of
 *  everything it subscribes to before anything else, and a large empire's runs to tens of MB.
 *  Raised from 16 in Nov 2026, when it was cutting the biggest players every few minutes. */
const EGRESS_BURST_BYTES = numberFromEnv("EGRESS_BURST_MB", 48, 1) * 1024 * 1024;

/** Sustained allowance per socket once the burst is spent, in KILOBYTES/s (not kilobits).
 *  Was 64, ~5x the busiest socket of Sep 2026; by Nov 2026 a large active empire streamed
 *  ~110 KB/s and was being cut 10-27 times an hour, which players saw as "cannot log in". */
const EGRESS_RATE_BYTES_PER_SEC = numberFromEnv("EGRESS_RATE_KBPS", 256, 1) * 1024;

/** Hourly ceiling for one /24 or /64. Grouped rather than per-address because the pools that
 *  did this were neighbours inside one /24; see `subnetKey`. Equal to the global ceiling, so
 *  inert, until `clientAddress` returns the player's address on upgrades: today the subnet is
 *  a Railway edge /24 shared by many unrelated players (see `admissionKey`). */
const EGRESS_SUBNET_BYTES_PER_HOUR =
  numberFromEnv("EGRESS_SUBNET_GB_PER_HOUR", 2.5, 0.001) * 1024 * 1024 * 1024;

/** Hourly ceiling for the whole service, and so the real bound on the bill. The calm
 *  baseline is ~0.55 GB/h, the abuse ran at ~8 GB/h. */
const EGRESS_GLOBAL_BYTES_PER_HOUR =
  numberFromEnv("EGRESS_GLOBAL_GB_PER_HOUR", 2.5, 0.001) * 1024 * 1024 * 1024;

/**
 * Whether an exhausted budget actually closes anything.
 *
 * On by default — an unenforced limit does not bound a bill. It exists so that a threshold
 * which turns out to be too tight can be defused with a variable change instead of a deploy,
 * while still logging everything it would have done.
 */
const EGRESS_ENFORCE = booleanFromEnv("EGRESS_ENFORCE", true);

/**
 * Subnets refused outright, comma-separated (e.g. "79.127.178.0/24"). Empty by default:
 * Railway's edge rules are the better place to drop a range, since traffic blocked there
 * never reaches this process at all. This is the escape hatch for when they are not.
 *
 * Each entry is matched against `subnetKey`'s output, so a bare address is not a subnet and
 * would simply never match. Rejected at boot rather than ignored: this is the control someone
 * reaches for while a range is actively costing money, and a blocklist that quietly blocks
 * nothing is worse than one that refuses to start.
 */
const BLOCKED_SUBNETS = new Set(
  (process.env.BLOCKED_SUBNETS ?? "").split(",").map((s) => s.trim()).filter(Boolean)
    .filter((entry) => {
      // Two checks, because either alone lets something through: the suffix rejects plain
      // rubbish (which `subnetKey` hands back unchanged, so it would otherwise look valid),
      // and the round-trip rejects a bare address or a mis-written prefix.
      if (/\/(24|64)$/.test(entry) && subnetKey(entry) === entry) return true;
      const suggestion = subnetKey(entry);
      envErrors.push(
        `BLOCKED_SUBNETS entry "${entry}" is not a subnet`
        + (suggestion === entry ? "" : ` (did you mean "${suggestion}"?)`),
      );
      return false;
    }),
);

/** How often deltas are collected. Short enough that a flood is cut off in seconds, long
 *  enough that the sweep itself is free. Configurable so the proxy test can drive a whole
 *  overspend in under a second rather than sitting through real sweeps. */
const EGRESS_SWEEP_MS = numberFromEnv("EGRESS_SWEEP_MS", 5_000, 50);

/** How long an address is refused after a socket of its own outspent the per-socket budget.
 *  Matches the client's own `FAILED_CONNECT_DELAY`; see `Cooldowns` for what it prevents. */
const EGRESS_COOLDOWN_MS = numberFromEnv("EGRESS_COOLDOWN_SECONDS", 60, 1) * 1000;

/**
 * Burst and rate for a socket the proxy cannot place a fresh browser check behind: no token
 * on the upgrade at all, or a token for an identity the attestation cache has not (yet, or
 * ever) recorded a check for. 6 MB covers the ~2 MB bootstrap snapshot with room for the
 * Turnstile solve that follows it; 8 KB/s is ~28 MB/h, well under the ~46 MB/h a real,
 * attested socket averages — an unidentified socket simply cannot look like an average
 * player. See `socketIdentity.ts` for why identity can only ever come from this one source.
 */
const EGRESS_LOW_BURST_BYTES = numberFromEnv("EGRESS_LOW_BURST_MB", 6, 1) * 1024 * 1024;
const EGRESS_LOW_RATE_BYTES_PER_SEC = numberFromEnv("EGRESS_LOW_RATE_KBPS", 8, 1) * 1024;

/** How often the attestation cache reloads `human_attestation2` and `identity_link` over
 *  SQL. Both tables are one row per account or per linked device, so this is cheap; kept
 *  short enough that a solve handled by another replica, or a restart, catches up quickly. */
const ATTEST_CACHE_REFRESH_MS = numberFromEnv("ATTEST_CACHE_REFRESH_MS", 60_000, 1000);

exitOnBadEnv();

/** The window the subnet and global ceilings are measured over. */
const EGRESS_WINDOW_MINUTES = 60;

/** The single key the whole service's traffic is counted under. Not a possible subnet key. */
const GLOBAL_KEY = "*";

interface LiveSocket {
  readonly id: string;
  readonly socket: Socket;
  readonly address: string;
  /** `admissionKey`: what this socket's cap slot and any egress cooldown are counted on. */
  readonly key: string;
  readonly subnet: string;
  readonly startedAt: number;
  /** Last reading of `socket.bytesWritten`, i.e. the socket's lifetime total. */
  bytesWritten: number;
  readonly budget: ByteBudget;
  /** The device identity claimed by this socket's upgrade token, or `null` for no token —
   *  a brand-new browser's first-ever connect. See `identityFromUpgradeUrl`. */
  readonly deviceHex: string | null;
  /** `deviceHex` resolved through `identity_link` at the moment this socket was admitted.
   *  Not re-resolved afterwards: a device linking mid-session reconnects anyway (see
   *  `needsIdentityResolve` in `db.ts`), and this only ever needs to match a `mark`'s target
   *  for the promotion this same connect might still be waiting on. */
  readonly primaryHex: string | null;
  /**
   * Set once this socket has been destroyed for spending. `destroy` only emits `close` on a
   * later tick, so without this the same sweep's global-shed pass can still see the socket,
   * pick it as the biggest talker and report closing it a second time.
   */
  closing: boolean;
  /**
   * Allowances this socket has already been judged against, so each is reported once.
   *
   * Matters only in dry run, and there it matters a lot: nothing is destroyed, so a socket
   * over its budget stays over it and would otherwise produce a line every sweep for as long
   * as it is connected. Dry run is what gets switched on mid-incident, which is the worst
   * moment to make the log unreadable.
   */
  readonly judged: Set<string>;
}

const liveSockets = new Set<LiveSocket>();
/** Per-socket totals over the window, so shedding can pick the socket that is actually
 *  costing money rather than the one that has merely been connected longest. */
const socketBytes = new RollingBytes(EGRESS_WINDOW_MINUTES);
const subnetBytes = new RollingBytes(EGRESS_WINDOW_MINUTES);
const globalBytes = new RollingBytes(EGRESS_WINDOW_MINUTES);
/** Admission keys (see `admissionKey`) refused for a moment after one of their sockets was
 *  closed for overspending. */
const egressCooldowns = new Cooldowns(EGRESS_COOLDOWN_MS);
let nextSocketId = 0;

// ── Attestation-tiered budget ─────────────────────────────────────────────────────────────
//
// The byte budget above bounds what any one socket can cost; it says nothing about who is
// holding it. A script that never solves Turnstile can still open a socket and stream, at
// exactly the same allowance as a real player. `identityFromUpgradeUrl` reads the identity
// the upgrade's own token claims, and `attestCache` says whether that identity has passed a
// browser check — together they pick which of the two budgets in `EGRESS_*` / `EGRESS_LOW_*`
// a socket is admitted with.

const attestCache = new AttestationCache();
/**
 * Whether `attestCache` has completed a first successful load.
 *
 * False means "unknown", not "nobody is attested" — and those must not be treated the same.
 * On a fresh boot, or a refresh that fails because SpacetimeDB is itself mid-restart (which
 * is often the exact moment every player reconnects), an empty-because-unloaded cache would
 * tier every reconnecting player onto the low budget. That drains in minutes against a real
 * session and the proxy would then be closing every socket on the service, each with a
 * cooldown, with nothing in the log to say why. So every socket is admitted FULL until the
 * cache proves it has an answer; tiering only ever starts once it does.
 */
let attestCacheLoaded = false;

/** Loads `human_attestation2` and `identity_link` over SQL, with the service token — the
 *  same route `pushSubsByIdentity` uses, and for the same reason: `human_attestation2` is
 *  `private` and has no client binding, so a periodic SQL pull is the only way to read it. */
async function refreshAttestCache(): Promise<void> {
  const queryStartedAtMs = Date.now();
  try {
    const [attestData, linkData] = await Promise.all([
      sqlQuery("SELECT * FROM human_attestation2"),
      sqlQuery("SELECT * FROM identity_link"),
    ]);
    const attestations = parseAttestationRows(attestData);
    const links = parseLinkRows(linkData);
    attestCache.replace(attestations, links, queryStartedAtMs);
    // Logged only on the transition into "loaded", not every refresh: this is the one line
    // that answers whether tiering is live at all, and it belongs with the other one-time
    // boot confirmations, not repeated every `ATTEST_CACHE_REFRESH_MS`.
    if (!attestCacheLoaded) {
      console.log(
        `Attestation cache loaded: ${attestations.length} attestation(s), ${links.length} link(s)`,
      );
    }
    attestCacheLoaded = true;
    promoteNewlyAttested(attestations, queryStartedAtMs);
  } catch (err) {
    // Keeps whatever the cache already had, per `attestCacheLoaded`'s doc: a failed refresh
    // degrades to stale data (or, on the very first load, to "not loaded yet"), never to an
    // empty cache read as "nobody is attested".
    console.error("Attestation cache refresh failed:", err);
  }
}

/** Parse a `human_attestation2` SQL response into rows, handling both row shapes the
 *  endpoint has used across versions — see `parsePushSubscriptionRows` for the precedent. */
function parseAttestationRows(data: unknown): AttestationRow[] {
  const rows: AttestationRow[] = [];
  if (!Array.isArray(data) || data.length === 0) return rows;
  const result = data[0] as { rows?: unknown[]; schema?: { elements?: Array<{ name: string | { some: string } }> } };
  if (!Array.isArray(result.rows)) return rows;
  const colIdx = columnIndex(result.schema?.elements);
  for (const row of result.rows) {
    const obj = Array.isArray(row)
      ? { identity: row[colIdx["identity"]], expires_at: row[colIdx["expires_at"]] }
      : (row as Record<string, unknown>);
    const identityHex = parseIdentityHex(obj.identity);
    const expiresAtMs = microsToMs(obj.expires_at);
    if (identityHex && expiresAtMs !== null) rows.push({ identityHex, expiresAtMs });
  }
  return rows;
}

/** Parse an `identity_link` SQL response into rows. */
function parseLinkRows(data: unknown): LinkRow[] {
  const rows: LinkRow[] = [];
  if (!Array.isArray(data) || data.length === 0) return rows;
  const result = data[0] as { rows?: unknown[]; schema?: { elements?: Array<{ name: string | { some: string } }> } };
  if (!Array.isArray(result.rows)) return rows;
  const colIdx = columnIndex(result.schema?.elements);
  for (const row of result.rows) {
    const obj = Array.isArray(row)
      ? { identity: row[colIdx["identity"]], primary_identity: row[colIdx["primary_identity"]] }
      : (row as Record<string, unknown>);
    const deviceHex = parseIdentityHex(obj.identity);
    const primaryHex = parseIdentityHex(obj.primary_identity);
    if (deviceHex && primaryHex) rows.push({ deviceHex, primaryHex });
  }
  return rows;
}

/** A SpacetimeDB `timestamp` column comes back as microseconds since the epoch, as a string
 *  (BigInt-precision) or a number. `null` for anything that is not one of those. */
function microsToMs(value: unknown): number | null {
  if (typeof value === "number") return Math.round(value / 1000);
  if (typeof value === "string" && /^-?\d+$/.test(value)) return Number(BigInt(value) / 1000n);
  return null;
}

/** A live socket as the shape `socketsToPromote` needs, carrying a way back to the real
 *  object: `PromotableSocket` names the timestamp field `startedAtMs`, `LiveSocket` calls it
 *  `startedAt`, and extra properties on a structurally-typed argument are otherwise fine. */
function candidatesFromLiveSockets(): Array<{
  primaryHex: string | null;
  deviceHex: string | null;
  address: string;
  startedAtMs: number;
  live: LiveSocket;
}> {
  return [...liveSockets].map((live) => ({
    primaryHex: live.primaryHex,
    deviceHex: live.deviceHex,
    address: live.address,
    startedAtMs: live.startedAt,
    live,
  }));
}

/** Promote every already-connected socket for an identity the refresh just found attested.
 *  Simply re-promotes every attested row on every refresh rather than diffing for what
 *  changed, since `ByteBudget.promote` is a no-op once a socket is already at the full
 *  tier. No `address`: this path is never the reason an anonymous socket gets promoted, see
 *  `socketsToPromote`. */
function promoteNewlyAttested(attestations: AttestationRow[], nowMs: number): void {
  const candidates = candidatesFromLiveSockets();
  for (const { identityHex } of attestations) {
    for (const match of socketsToPromote(candidates, identityHex, nowMs)) {
      match.live.budget.promote(EGRESS_BURST_BYTES, EGRESS_RATE_BYTES_PER_SEC, nowMs);
    }
  }
}

// Loaded at boot and on an interval, deliberately independent of `connectServiceAccount()`'s
// WebSocket: `sqlQuery` only needs the service token, and the whole reason `attestCacheLoaded`
// exists is to keep tiering off while SpacetimeDB itself is still coming up — tying this to
// the WS connection would make that exact moment the one where the load is least likely to
// have happened yet.
//
// Only runs when tiering can matter at all. `fullTier` in the upgrade handler already
// short-circuits on `!TURNSTILE_ENABLED`, so skipping the load changes no behaviour — this
// is purely to avoid a SQL round trip every `ATTEST_CACHE_REFRESH_MS` in local dev and the
// whole Playwright suite, neither of which configures Turnstile, and to avoid logging a
// "refresh failed" line in any deploy that has not set `SERVICE_TOKEN`.
if (TURNSTILE_ENABLED && SERVICE_TOKEN) {
  void refreshAttestCache();
  setInterval(refreshAttestCache, ATTEST_CACHE_REFRESH_MS).unref();
}

/** Whether this subnet has already spent its hour's worth. Survives the socket that spent
 *  it, which is what stops a client reconnecting for a fresh per-socket burst. */
function subnetOverBudget(subnet: string, nowMs: number): boolean {
  return subnetBytes.bytesInWindow(subnet, nowMs) > EGRESS_SUBNET_BYTES_PER_HOUR;
}

function globalOverBudget(nowMs: number): boolean {
  return globalBytes.bytesInWindow(GLOBAL_KEY, nowMs) > EGRESS_GLOBAL_BYTES_PER_HOUR;
}

function mib(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

/** A short, log-friendly tag for who a socket claims to be — the attribution the incident
 *  that started this file lacked entirely. Eight hex characters, enough to spot a repeat
 *  offender across log lines without printing a full identity into every one. */
function identityTag(live: LiveSocket): string {
  return live.primaryHex ? `identity ${live.primaryHex.slice(0, 8)}` : "no identity";
}

/**
 * Take everything `live` has sent since it was last read and put it on the three counters.
 *
 * Shared by the sweep and by `finish`, because a socket that opens and closes between two
 * sweeps would otherwise reach neither hourly ceiling — and a connect/snapshot/disconnect
 * loop is exactly how the subnet counter gets bypassed, which is the hole it exists to close.
 * `socket.bytesWritten` keeps its value after `destroy`, so this reads the same either way.
 *
 * Returns the delta so the sweep can charge the socket's own bucket with it; `finish` has
 * nothing left to charge.
 */
function recordEgress(live: LiveSocket, nowMs: number): number {
  const written = live.socket.bytesWritten;
  const delta = written - live.bytesWritten;
  if (delta <= 0) return 0;
  live.bytesWritten = written;

  socketBytes.add(live.id, delta, nowMs);
  subnetBytes.add(live.subnet, delta, nowMs);
  globalBytes.add(GLOBAL_KEY, delta, nowMs);
  return delta;
}

/**
 * Close a socket that has outspent its allowance, naming which allowance in the log.
 *
 * The log line comes first and runs unconditionally, so `EGRESS_ENFORCE=0` is the dry run its
 * own doc promises: every decision is reported and none is acted on. Reporting only what was
 * enforced would leave nothing to retune a too-tight threshold against, which is the one
 * situation the switch exists for.
 *
 * `cooldown` is false for a kill the socket is not itself to blame for. Over the service-wide
 * ceiling the biggest live talker is shed to bring the total down, and that is a choice
 * between players rather than a judgement about one, so it must not also refuse them the way
 * back in.
 */
function closeForEgress(live: LiveSocket, reason: string, cooldown: boolean): void {
  if (live.closing || live.judged.has(reason)) return;
  live.judged.add(reason);
  console.warn(
    `Egress: ${EGRESS_ENFORCE ? "closing" : "would close"} ${live.address} (${identityTag(live)}) `
    + `after ${mib(live.bytesWritten)} `
    + `in ${Math.round((Date.now() - live.startedAt) / 1000)}s (${reason})`,
  );
  if (!EGRESS_ENFORCE) return;
  live.closing = true;
  if (cooldown) egressCooldowns.set(live.key, Date.now());
  live.socket.destroy();
}

/**
 * Collect what every live socket has sent since the last pass and charge it.
 *
 * Deltas rather than absolute totals because a socket's allowance refills over time: what
 * matters is the rate, and the rate is only visible between two readings.
 */
function sweepEgress(): void {
  const now = Date.now();

  for (const live of liveSockets) {
    const delta = recordEgress(live, now);
    if (delta <= 0) continue;

    if (!live.budget.charge(delta, now)) {
      // Cooldown: this socket spent its own allowance, and without one the client simply
      // reconnects a second later and streams another snapshot before being killed again.
      closeForEgress(live, "socket budget", true);
    }
  }

  // Over the service-wide ceiling, close the single biggest talker and let the next sweep
  // judge again. One at a time rather than everything at once: the ceiling is an hourly
  // figure, so a burst that crosses it does not mean every live socket is at fault, and
  // disconnecting a room full of players to punish one of them is its own outage.
  //
  // Only a socket that has itself spent at least a full burst is eligible. The window
  // remembers bytes sent by sockets that have since closed, so without that floor a service
  // pushed over the line by traffic that has already ended would sit here killing whichever
  // idle player happened to rank highest, once per sweep, for the rest of the hour. New
  // connections are refused in the upgrade handler either way, which is the part that
  // actually brings the total down.
  if (globalOverBudget(now)) {
    let worst: LiveSocket | null = null;
    let worstBytes = EGRESS_BURST_BYTES;
    for (const live of liveSockets) {
      // Already destroyed earlier in this same sweep; its `close` has just not landed yet.
      if (live.closing) continue;
      const bytes = socketBytes.bytesInWindow(live.id, now);
      if (bytes >= worstBytes) {
        worst = live;
        worstBytes = bytes;
      }
    }
    // No cooldown: see `closeForEgress`. The selection runs even when not enforcing, so a
    // dry run reports which socket it would have shed.
    if (worst) closeForEgress(worst, "global budget", false);
  }

  socketBytes.prune(now);
  subnetBytes.prune(now);
  globalBytes.prune(now);
  egressCooldowns.prune(now);
}

setInterval(sweepEgress, EGRESS_SWEEP_MS).unref();

// WebSocket proxy — only allow safe SpacetimeDB routes
const proxy = httpProxy.createProxyServer({
  ws: true,
  changeOrigin: true,
  proxyTimeout: 0,
  timeout: 0,
});

proxy.on("error", (err, req, res) => {
  // Include the target: a failure here is almost always a misconfigured
  // SPACETIMEDB_INTERNAL_URL, and the message alone ("ECONNREFUSED") does not
  // say which address was refused.
  // A browser that left during the upstream handshake aborts it on purpose
  // (`bindUpgradeToClient`); that is not a proxy failure worth a line.
  if (res && "destroyed" in res && res.destroyed && !("writeHead" in res)) return;
  console.error(`Proxy error for ${req?.url ?? "?"} -> ${SPACETIMEDB_INTERNAL_URL}:`, err.message);
  if (res && "writeHead" in res) {
    (res as import("http").ServerResponse).writeHead(502, { "Content-Type": "text/plain" });
    (res as import("http").ServerResponse).end("Bad Gateway");
  }
});

// Enable TCP keep-alive on proxied WebSocket connections to prevent Railway from dropping idle sockets
proxy.on("open", (proxySocket) => {
  proxySocket.setKeepAlive(true, 30000);
});

/** Open connections to SpacetimeDB, counted for the `Memory:` line. Should track
 *  `liveSockets`; a gap means upstream connections are outliving their browsers again. */
const upstreamSockets = new Set<Duplex>();

proxy.on("proxyReqWs", (proxyReq, _req, socket) => {
  socket.setKeepAlive(true, 30000);
  // Without this the upstream outlives a browser socket that is destroyed rather than ended,
  // which is how `closeForEgress` sheds one. See `src/proxySockets.ts`.
  bindUpgradeToClient(proxyReq, socket, (upstream) => {
    upstreamSockets.add(upstream);
    upstream.once("close", () => upstreamSockets.delete(upstream));
  });
});

/**
 * Connection-wide compression of the game socket (`src/wireProxy.ts`). Off by default, so
 * deploying it changes nothing until the variable is set, and unsetting it puts every new
 * socket back on the byte pipe. Browsers need no change: whether a socket is compressed is
 * decided per request, by the browser's own permessage-deflate offer.
 */
const WIRE_DEFLATE = parseWireDeflate(process.env.WIRE_DEFLATE);
const wireProxy = WIRE_DEFLATE ? createWireProxy({
  upstreamBase: SPACETIMEDB_INTERNAL_URL,
  onUpstream: (upstream) => {
    upstreamSockets.add(upstream);
    upstream.once("close", () => upstreamSockets.delete(upstream));
  },
}) : null;
console.log(`Wire deflate: ${WIRE_DEFLATE ? "on" : "off"}`);

/**
 * Rate limit on minting connection credentials.
 *
 * This is the entry point to the game socket and was the one unmetered door in the building:
 * a fresh token costs a caller one request and buys a connection that can subscribe to
 * anything. Its own limiter rather than `apiLimiter` for the reason that one documents — a
 * shared bucket would let a reconnect loop starve the routes that actually need it.
 *
 * 60 a minute is far above a player: the SDK fetches one per connect, and a tab that
 * reconnected that often would be broken in ways this limit is not the fix for.
 */
const identityLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Try again later." },
});

// Proxy allowed SpacetimeDB HTTP routes (identity endpoint required by TS SDK)
app.all("/v1/identity/{*splat}", identityLimiter, (req, res) => {
  proxy.web(req, res, { target: SPACETIMEDB_INTERNAL_URL });
});

// Real 404 for unknown paths. Previously this served dist/index.html with a 200 for
// EVERY path, turning every typo'd or invented URL into an indexable duplicate of the
// homepage (a soft 404). The SPA has no client-side path routing — it lives at
// PLAY_PATH plus query params — so anything that is not a real asset, API route,
// proxy route, or SSR page is genuinely not found.
app.use((_req, res) => {
  res.status(404).type("html").send(render404());
});

const server = createServer(app);
// Disable server-level socket timeout to keep WebSocket connections alive
server.keepAliveTimeout = 0;
server.headersTimeout = 0;

// Only proxy WebSocket upgrades for allowed paths.
//
// Node types the upgrade socket as the base `Duplex`, but an HTTP upgrade always hands over
// the underlying TCP socket, so narrowing to `net.Socket` is what lets us reach
// `setKeepAlive` below. (Listener parameters are bivariant, so a narrower type is accepted.)
server.on("upgrade", (req, socket: Socket, head) => {
  const url = req.url || "";
  // Allow: /v1/database/<name>/subscribe (client WebSocket)
  // Allow: /v1/identity (required by TS SDK)
  const isSubscribe = /^\/v1\/database\/[^/]+\/subscribe/.test(url);
  const isIdentity = url.startsWith("/v1/identity");
  if (!isSubscribe && !isIdentity) {
    socket.destroy();
    return;
  }

  // Only the long-lived game socket is counted. `/v1/identity` is a short exchange the SDK
  // makes once per connect, and refusing it would block the token that leads to the
  // connection rather than the connection itself.
  if (isSubscribe) {
    logProxyHeaders("upgrade", req.headers, socket.remoteAddress);
    const ip = clientAddress(req.headers["x-forwarded-for"], socket.remoteAddress);
    const subnet = subnetKey(ip);
    const now = Date.now();

    // Identity, and the tier it buys. `deviceHex` is null for a token-less connect (a
    // brand-new browser's first-ever socket) or a token whose claim does not parse; either
    // way there is nothing to look up and the socket starts on the low tier, same as an
    // identity the cache has no attestation for.
    //
    // Two things override that down-tiering entirely, to FULL:
    //
    // `!TURNSTILE_ENABLED` — the same flag that already tells the module to stop enforcing
    // `require_attested` (`setAttestationEnforcement`, pushed on every service connect).
    // Without a Turnstile secret configured, nobody can ever pass a browser check, so
    // `human_attestation2` stays empty forever and tiering everyone down would not be
    // bounding unproven traffic, it would be bounding ALL traffic — the local dev server and
    // the whole Playwright suite included, neither of which configures Turnstile at all.
    // Attestation-gated egress makes sense only when attestation itself is switched on.
    //
    // `!attestCacheLoaded` — an unloaded cache means "unknown", not "nobody is attested", so
    // it must never tier anyone down either; see its own doc comment for why.
    //
    // Resolved before admission because it also decides what the cap and the cooldown count
    // against (`admissionKey`).
    const deviceHex = identityFromUpgradeUrl(url);
    const primaryHex = deviceHex !== null ? attestCache.primary(deviceHex) : null;
    // Ever, not currently: see `everAttested`. A lapsed solve still proves a person behind
    // the account, and the client re-solves right after this socket says who it is.
    const attested = deviceHex !== null && attestCache.everAttested(deviceHex);
    const fullTier = !TURNSTILE_ENABLED || !attestCacheLoaded || attested;
    const key = admissionKey(primaryHex ?? deviceHex, attested, ip);
    const cap = isIdentityKey(key) ? identitySocketCap : socketCap;

    if (BLOCKED_SUBNETS.has(subnet)) {
      socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }

    // Refused for spending, not for connecting. Every one of these outlives the socket that
    // caused it, so a client that exhausts one connection and immediately opens another is
    // still refused — which is the hole a per-address socket count cannot close, because
    // the address is the part that is cheap to change.
    //
    // The address cooldown is checked first and reported separately, because it is the one
    // refusal that names a single client rather than a whole range: it is what a socket we
    // closed ourselves gets instead of being allowed to stream a fresh snapshot every second
    // until its neighbours are locked out with it.
    const subnetSpent = subnetOverBudget(subnet, now);
    const reason = egressCooldowns.has(key, now)
      ? "cooling down after a closed socket"
      : subnetSpent
        ? `${subnet} over its hourly budget`
        : globalOverBudget(now)
          ? "service over its hourly budget"
          : null;
    if (reason) {
      // Logged whether or not it is acted on, so `EGRESS_ENFORCE=0` reports the refusals it
      // would have made as well as the closes. Same reasoning as `closeForEgress`.
      console.warn(`Egress: ${EGRESS_ENFORCE ? "refused" : "would refuse"} ${ip}, ${reason}`);
      if (EGRESS_ENFORCE) {
        socket.write("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n");
        socket.destroy();
        return;
      }
    }

    const release = cap.take(key);
    if (!release) {
      console.warn(
        `WebSocket cap: refused ${ip} (${isIdentityKey(key) ? `identity ${key.slice(3, 11)}` : "by address"}), `
        + `${cap.count(key)} already open (max ${isIdentityKey(key) ? MAX_SOCKETS_PER_IDENTITY : MAX_SOCKETS_PER_IP})`,
      );
      // An explicit 503 rather than a bare destroy: the SDK then reports a failed connect
      // and backs off through `scheduleReconnect`, instead of seeing a socket that opened
      // and vanished for no stated reason.
      socket.write("HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n");
      socket.destroy();
      return;
    }

    const budget = fullTier
      ? new ByteBudget(EGRESS_BURST_BYTES, EGRESS_RATE_BYTES_PER_SEC, now)
      : new ByteBudget(EGRESS_LOW_BURST_BYTES, EGRESS_LOW_RATE_BYTES_PER_SEC, now);

    const live: LiveSocket = {
      id: `s${nextSocketId++}`,
      socket,
      address: ip,
      key,
      subnet,
      startedAt: now,
      bytesWritten: socket.bytesWritten,
      budget,
      closing: false,
      judged: new Set(),
      deviceHex,
      primaryHex,
    };
    liveSockets.add(live);

    // One line per socket, because until now nothing recorded what a connection cost and
    // every threshold here is a guess without it. The subnet rather than the address: the
    // full address is already logged when a socket is refused or closed for spending, and
    // an ordinary disconnect does not need to name a player to be useful.
    const finish = () => {
      if (!liveSockets.delete(live)) return;
      const closedAt = Date.now();
      // Before the log line, and the reason this is not just bookkeeping: a socket that lives
      // and dies between two sweeps is never swept, so without this its bytes reach neither
      // hourly ceiling and a connect/snapshot/disconnect loop costs nothing at all. The
      // `delete` guard above is what keeps `close` and `error` from counting it twice.
      recordEgress(live, closedAt);
      // `live.bytesWritten` rather than the socket's own reading: `destroy` throws away
      // whatever was still queued, so the socket's counter can come back LOWER than what was
      // already charged. The stored total is the figure the ceilings actually saw.
      console.log(
        `Egress: socket closed ${live.subnet} (${identityTag(live)}) ${mib(live.bytesWritten)} `
        + `in ${Math.round((closedAt - live.startedAt) / 1000)}s`,
      );
      release();
    };

    // Both events fire for the same socket; `release` is idempotent, which is what keeps
    // the count from drifting below what is really open, and the `delete` guard above gives
    // the log line the same property.
    socket.on("close", finish);
    socket.on("error", finish);
  }

  socket.setKeepAlive(true, 30000);
  if (wireProxy && isSubscribe && offersDeflate(req)) {
    wireProxy.handle(req, socket, head);
    return;
  }
  proxy.ws(req, socket, head, { target: SPACETIMEDB_INTERNAL_URL });
});

// A periodic count, so the cap's effect is measurable in the service logs rather than
// assumed. Deliberately aggregate: the per-address map is what the cap runs on, but
// publishing a list of player addresses — on a route or in a log line — is not something
// this needs in order to answer "is anything actually hitting the cap".
/**
 * Every cache size this process keeps unbounded-in-principle (a Map or Set that only ever
 * loses entries through its own pruning, never a hard cap), read fresh for the memory line
 * below. Nothing here is a fix by itself; it is what turns "RSS grew" into "which of these
 * grew with it, and by how much" from the Railway logs alone.
 */
function currentCacheSizes(): CacheSizes {
  let pushSubDevices = 0;
  for (const subs of pushSubsByIdentity.values()) pushSubDevices += subs.length;
  return {
    pushSubPlayers: pushSubsByIdentity.size,
    pushSubDevices,
    attestation: attestCache.stats(),
    liveSockets: liveSockets.size,
    upstreamSockets: upstreamSockets.size,
    push: { inFlight: pushInFlight, dropped: pushDropped, coalescing: pushUpdates.size },
    sqlActive,
    sqlQueued: sqlQueue.length,
    gameLogRows: serviceConn ? Number(serviceConn.db.game_log2.count()) : null,
    galaxyRows: serviceConn ? Number(serviceConn.db.galaxy.count()) : null,
    rollingByteKeys: { socket: socketBytes.size, subnet: subnetBytes.size, global: globalBytes.size },
    cooldowns: egressCooldowns.size,
  };
}

setInterval(() => {
  const now = Date.now();
  const hourly = globalBytes.bytesInWindow(GLOBAL_KEY, now);
  const [worstSubnet] = subnetBytes.top(1, now);
  const byAddress = socketCap.summary();
  const byIdentity = identitySocketCap.summary();
  const addresses = byAddress.addresses + byIdentity.addresses;

  // Unconditional, and ahead of the "nothing connected" return below: an idle service —
  // most visibly right after a restart, which is exactly the state a memory baseline is
  // needed from — has `addresses === 0` and would otherwise never produce this line at all.
  console.log(formatMemoryLine(process.memoryUsage(), currentCacheSizes()));

  // Ahead of the "nothing connected" return below, on purpose. The hour's total outlives the
  // sockets that ran it up, so the one moment this figure matters most — the service over its
  // ceiling, every socket shed, every new upgrade refused — is exactly the moment there are no
  // addresses left to report and the old placement fell silent.
  if (addresses === 0) {
    // Still nothing to say on a genuinely idle service, which is what the original guard was
    // for; an hour's total with no sockets left is the case worth a line.
    if (hourly > 0) {
      console.log(
        "WebSocket usage: nothing connected; "
        + `egress ${mib(hourly)}/h of ${mib(EGRESS_GLOBAL_BYTES_PER_HOUR)}`,
      );
    }
    return;
  }
  console.log(
    `WebSocket usage: ${byIdentity.total} open across ${byIdentity.addresses} accounts, `
    + `at cap ${byIdentity.atCap} (max ${MAX_SOCKETS_PER_IDENTITY}); `
    + `${byAddress.total} open across ${byAddress.addresses} addresses, `
    + `busiest ${byAddress.busiest}, at cap ${byAddress.atCap} (max ${MAX_SOCKETS_PER_IP}); `
    + `egress ${mib(hourly)}/h of ${mib(EGRESS_GLOBAL_BYTES_PER_HOUR)}`
    + (worstSubnet ? `, busiest subnet ${worstSubnet.key} at ${mib(worstSubnet.bytes)}` : ""),
  );
}, SOCKET_USAGE_LOG_MS).unref();

// Every interface unless LISTEN_HOST names one. The e2e harness pins 127.0.0.1: listening on
// all interfaces lets another local process bind 127.0.0.1 on the same port later, and macOS
// then routes the tests' 127.0.0.1 requests to that more specific bind, not to this server.
const LISTEN_HOST = process.env.LISTEN_HOST || undefined;
const onListening = () => {
  // Read once at boot, not on every memory line: this only ever changes with a
  // `--max-old-space-size` edit in `entrypoint.sh`, and logging it here is what makes a
  // deployed flag change verifiable from the logs instead of assumed from the start command.
  console.log(formatHeapLimitLine(v8.getHeapStatistics().heap_size_limit));
};
if (LISTEN_HOST) server.listen(PORT, LISTEN_HOST, onListening);
else server.listen(PORT, onListening);

// Graceful shutdown on SIGTERM (Railway sends this when stopping containers)
process.on("SIGTERM", () => {
  server.close();
  if (serviceConn) serviceConn.disconnect();
  process.exit(0);
});
