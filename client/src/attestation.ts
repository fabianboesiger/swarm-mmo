// Cloudflare Turnstile, driving the browser check the module enforces via
// `require_attested`. Deliberately free of React: the game connects and spawns from
// `db.ts`/`App.tsx` long before any component tree exists, and the refresh timer has to
// outlive whatever is on screen.
//
// The widget is invisible in the common case. It is rendered once, off-screen, and
// executed on demand; a player only ever sees a challenge if Cloudflare decides this
// browser needs one.

// The two leaf modules rather than the i18n barrel, which re-exports the React hooks: this
// module has to stay loadable without a component tree.
import { makeT } from "./i18n/t.js";
import { getLocale } from "./i18n/locale.js";
import { FONT_FAMILY, FS, SCRIM, TEXT_COLOR } from "./theme";

const TURNSTILE_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const CONTAINER_ID = "turnstile-container";
const OVERLAY_ID = "turnstile-overlay";
const CAPTION_ID = "turnstile-caption";

/** Re-solve this long before the pass runs out, so a slow challenge never races expiry. */
const REFRESH_LEAD_MS = 5 * 60 * 1000;
/** Backoff bounds for a failed solve, mirroring the connect backoff in db.ts. */
const RETRY_BASE_MS = 1000;
const RETRY_MAX_MS = 30_000;
/**
 * How long one solve may run before it is counted as failed. Turnstile reports its own
 * errors and interactive timeouts through the callbacks below, but a widget that an
 * extension has half-broken can simply never call back, and a solve with no deadline was a
 * promise that never settled for everything awaiting it. Long enough for a real interactive
 * challenge; the entry path applies a shorter bound of its own on top (see `spawnAsGuest`).
 */
const SOLVE_TIMEOUT_MS = 30_000;

/**
 * Test hooks are a scripting API, so they fold away in a production build exactly as the
 * ones in db.ts do. `window.__testTurnstile` lets Playwright drive the gate without
 * reaching Cloudflare at all: "off" resolves every solve without loading the script,
 * and any other string is posted as the token for a local siteverify stub to accept.
 */
const TEST_HOOKS = import.meta.env.DEV || import.meta.env.VITE_E2E === "1";

interface TurnstileApi {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  execute(id: string): void;
  reset(id: string): void;
  remove(id: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    onloadTurnstileCallback?: () => void;
  }
}

/** Null until `/api/attest/config` answers; false when the feature is switched off. */
let config: { siteKey: string; ttlMs: number } | null = null;
let configFetched = false;
let widgetId: string | null = null;
let scriptPromise: Promise<void> | null = null;
let inFlight: Promise<boolean> | null = null;
let refreshTimer: ReturnType<typeof setTimeout> | null = null;
let consecutiveFailures = 0;
let currentIdentity = "";
/**
 * The SpacetimeDB token of the connection `currentIdentity` came from, sent to
 * `/api/attest` to prove this browser owns that identity. Handed over by `db.ts` with the
 * identity rather than read back from localStorage: storage may be blocked (the token is
 * then never saved), and another tab may have overwritten it with a different identity's.
 */
let currentSessionToken = "";
/** Why the last solve did not pass. Surfaced to the UI; see `fail`. */
let lastFailure = "";
/** Which identity the live widget's `cData` was rendered with. See `solve`. */
let renderedForIdentity = "";

interface PendingSolve {
  resolve: (token: string) => void;
  reject: (err: Error) => void;
}
/** The solve the widget's callbacks report into, or null between solves. See `settleSolve`. */
let pendingSolve: PendingSolve | null = null;
/** The deadline on `pendingSolve`; cleared by whichever of the callbacks or the timer wins. */
let solveTimer: ReturnType<typeof setTimeout> | null = null;

function testOverride(): string | null {
  if (!TEST_HOOKS || typeof window === "undefined") return null;
  const v = (window as unknown as { __testTurnstile?: string }).__testTurnstile;
  return typeof v === "string" ? v : null;
}

/**
 * When to re-solve, given when the current pass runs out.
 *
 * Pure and exported for tests. Clamped at both ends: never negative (an already-expired
 * pass re-solves now), and never further out than the TTL itself, so a server clock ahead
 * of ours cannot park the timer days away.
 */
export function nextRefreshDelay(expiresAtMs: number, nowMs: number, ttlMs: number): number {
  const target = expiresAtMs - REFRESH_LEAD_MS - nowMs;
  return Math.max(0, Math.min(target, ttlMs));
}

/** Backoff for a failed solve. Pure and exported for tests. */
export function retryDelay(failures: number): number {
  return Math.min(RETRY_BASE_MS * 2 ** Math.max(0, failures - 1), RETRY_MAX_MS);
}

async function loadConfig(): Promise<{ siteKey: string; ttlMs: number } | null> {
  if (configFetched) return config;
  try {
    const res = await fetch("/api/attest/config");
    // A 5xx or an offline moment is transient, so it must NOT be remembered: latching on a
    // failed fetch would leave the tab unable to attest for as long as it stays open, which
    // reads to the player as every action being refused for no reason.
    if (!res.ok) return null;
    const body = await res.json();
    // `enabled: false` is the ordinary answer from a deployment with no secret configured,
    // and from local dev. Nothing to render and nothing to retry, so this answer sticks.
    configFetched = true;
    if (!body?.enabled || !body?.siteKey) return null;
    config = { siteKey: body.siteKey, ttlMs: Number(body.ttlMs) || 30 * 60 * 1000 };
    return config;
  } catch {
    return null;
  }
}

function loadScript(): Promise<void> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    if (window.turnstile) {
      resolve();
      return;
    }
    const s = document.createElement("script");
    s.src = TURNSTILE_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => {
      // Not remembered, for the reason `loadConfig` gives: one dropped request must not
      // leave the tab unable to attest for as long as it stays open.
      scriptPromise = null;
      s.remove();
      reject(new Error("Turnstile script failed to load"));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/**
 * The overlay's two states, as a style object so both read as one table and the off-screen
 * one is testable without a DOM. `display` is never `none` in either: a hidden container is
 * the one thing Turnstile refuses to run in.
 */
export function overlayStyle(visible: boolean): Record<string, string> {
  return visible
    ? {
        left: "0",
        top: "0",
        right: "0",
        bottom: "0",
        width: "100%",
        height: "100%",
        display: "flex",
        background: SCRIM,
        // Above the game canvas and every panel, which top out well below this.
        zIndex: "1000",
      }
    : {
        left: "-9999px",
        top: "auto",
        right: "auto",
        bottom: "0",
        width: "300px",
        height: "65px",
        display: "block",
        background: "none",
        zIndex: "0",
      };
}

function setVisible(visible: boolean): void {
  const el = overlay();
  Object.assign(el.style, overlayStyle(visible));
  const caption = document.getElementById(CAPTION_ID);
  if (caption) caption.style.display = visible ? "block" : "none";
}

const park = () => setVisible(false);
const present = () => setVisible(true);

/**
 * The wrapper the widget is rendered into, created on first use.
 *
 * It exists so the widget can be moved. Parked off-screen it is invisible but still running,
 * which is what the common case needs. Off-screen is only correct while the solve needs no
 * input, though: when Cloudflare decides this browser has to click something, a widget at
 * `left: -9999px` can never be reached, the solve can only time out, and every gated action
 * stays refused for as long as the tab is open. `before-interactive-callback` brings the
 * overlay in front of the player for exactly that case.
 */
function overlay(): HTMLElement {
  let el = document.getElementById(OVERLAY_ID);
  if (!el) {
    el = document.createElement("div");
    el.id = OVERLAY_ID;
    el.style.position = "fixed";
    el.style.flexDirection = "column";
    el.style.alignItems = "center";
    el.style.justifyContent = "center";
    el.style.gap = "0.9rem";

    const caption = document.createElement("p");
    caption.id = CAPTION_ID;
    caption.textContent = makeT(getLocale())("attest.challenge");
    caption.style.margin = "0";
    caption.style.maxWidth = "min(90vw, 28rem)";
    caption.style.textAlign = "center";
    caption.style.color = TEXT_COLOR;
    caption.style.font = `500 ${FS.md}px/1.4 ${FONT_FAMILY}`;
    caption.style.display = "none";
    el.appendChild(caption);

    const target = document.createElement("div");
    target.id = CONTAINER_ID;
    target.style.width = "300px";
    target.style.height = "65px";
    el.appendChild(target);

    document.body.appendChild(el);
    park();
  }
  return el;
}

function container(): HTMLElement {
  overlay();
  return document.getElementById(CONTAINER_ID) as HTMLElement;
}

/**
 * Solve once and record the result against `identity`.
 *
 * Single-flight: concurrent callers join the same solve rather than racing two challenges
 * through one widget. Resolves false when the check is switched off or could not be
 * completed; callers decide whether that is fatal.
 */
export function attest(identity?: string): Promise<boolean> {
  if (identity) currentIdentity = identity;
  if (inFlight) return inFlight;
  inFlight = runAttest().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function runAttest(): Promise<boolean> {
  const cfg = await loadConfig();
  if (!cfg) return fail("config-unavailable");
  if (!currentIdentity) return fail("no-identity");
  if (!currentSessionToken) return fail("no-session");

  const override = testOverride();
  if (override === "off") return true;

  let token: string;
  if (override !== null) {
    token = override;
  } else {
    try {
      token = await solve(cfg.siteKey);
    } catch (err) {
      console.error("Turnstile challenge failed:", err);
      return fail(err instanceof Error ? err.message : "challenge-failed");
    }
  }

  try {
    const res = await fetch("/api/attest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // `sessionToken` proves this browser owns `identity`; the server refuses a solve
      // without it.
      body: JSON.stringify({ identity: currentIdentity, token, sessionToken: currentSessionToken }),
    });
    if (!res.ok) {
      // Say why. The server returns a machine-readable `reason` naming which check failed,
      // and without printing it a rejected attestation is a silent 403 in the network tab.
      const detail = await res.json().catch(() => null);
      console.error(
        `Browser check rejected (${res.status})${detail?.reason ? `: ${detail.reason}` : ""}`,
      );
      return fail(detail?.reason ? String(detail.reason) : `http-${res.status}`);
    }
    const body = await res.json();
    if (body?.expiresAt) scheduleRefresh(Number(body.expiresAt), cfg.ttlMs);
    lastFailure = "";
    return true;
  } catch (err) {
    console.error("Attestation request failed:", err);
    return fail(err instanceof Error ? err.message : "request-failed");
  }
}

/**
 * Remember why the last check did not pass, and report false.
 *
 * A player whose actions are being refused can only tell us what the screen says, and the
 * five reasons this can happen (a blocked script, an unsolved interactive challenge, a
 * hostname missing from the allowlist, a stale identity binding, Cloudflare down) need
 * completely different fixes. The banner shows this string so a bug report carries it.
 */
function fail(reason: string): false {
  lastFailure = reason;
  return false;
}

/** Why the last check failed, or "" if the last one passed. */
export function lastCheckFailure(): string {
  return lastFailure;
}

/**
 * Settle whichever solve is currently waiting on the widget, and close it out.
 *
 * Module-level, and that is the whole point. Turnstile takes its callbacks once, at
 * `render`, and calls those same functions for every later `reset` + `execute`. A callback
 * that closed over its own solve's `resolve` therefore only ever answered the FIRST solve:
 * the second token was handed to an already-settled closure and dropped, and the second
 * `attest()` promise never resolved. Since `spawnAsGuest` awaits that promise with
 * `checking` set, a player who restarted was parked on "Checking your browser" for good.
 * Routing every callback through `pendingSolve` means the token reaches the solve that is
 * actually waiting for it, however many have run before it.
 */
function settleSolve(fn: (solve: PendingSolve) => void): void {
  const solve = pendingSolve;
  if (!solve) return;
  pendingSolve = null;
  if (solveTimer) {
    clearTimeout(solveTimer);
    solveTimer = null;
  }
  // However this ended, the challenge is over: get the overlay out of the way even
  // if Cloudflare never fires `after-interactive-callback` (it does not on a
  // timeout), or a failed solve would leave the game behind a dead backdrop.
  park();
  fn(solve);
}

function solve(siteKey: string): Promise<string> {
  return loadScript().then(
    () =>
      new Promise<string>((resolve, reject) => {
        const api = window.turnstile;
        if (!api) {
          reject(new Error("Turnstile unavailable"));
          return;
        }
        pendingSolve = { resolve, reject };

        // `cData` is fixed at render time, but the identity is not: db.ts reconnects to
        // resolve a device alias onto its account's primary identity, and `startAttestation`
        // then runs again with a different one. Reusing the widget across that change would
        // send the server a token bound to the OLD identity while claiming the new one,
        // which the cdata check refuses — correctly, and permanently, until the page is
        // reloaded. So a changed identity means a new widget.
        if (widgetId !== null && renderedForIdentity !== currentIdentity) {
          try {
            api.remove(widgetId);
          } catch {
            /* already gone */
          }
          widgetId = null;
        }

        if (widgetId === null) {
          renderedForIdentity = currentIdentity;
          widgetId = api.render(container(), {
            sitekey: siteKey,
            // Invisible until Cloudflare decides otherwise, and only executed when we ask.
            execution: "execute",
            appearance: "interaction-only",
            // Both are verified server-side. `cData` binds this solve to one account.
            action: "play",
            cData: currentIdentity,
            // The two that make an interactive challenge solvable at all.
            "before-interactive-callback": present,
            "after-interactive-callback": park,
            // Registered once and reused by every later execute, so they must not close
            // over this solve in particular. See `settleSolve`.
            callback: (t: string) => settleSolve((s) => s.resolve(t)),
            "error-callback": (code?: string) =>
              settleSolve((s) => s.reject(new Error(`Turnstile error${code ? ` ${code}` : ""}`))),
            "timeout-callback": () => settleSolve((s) => s.reject(new Error("Turnstile timeout"))),
          });
        } else {
          // A token is single-use, so the widget must be reset before it will mint another.
          api.reset(widgetId);
        }
        api.execute(widgetId);
        // Armed after `execute`, and only settled through `settleSolve`, so a late callback
        // from the widget after this fires finds no solve waiting and is dropped.
        solveTimer = setTimeout(
          () => settleSolve((s) => s.reject(new Error("Turnstile solve timed out"))),
          SOLVE_TIMEOUT_MS,
        );
      }),
  );
}

function scheduleRefresh(expiresAtMs: number, ttlMs: number): void {
  if (refreshTimer) clearTimeout(refreshTimer);
  consecutiveFailures = 0;
  refreshTimer = setTimeout(() => {
    void refreshLoop(ttlMs);
  }, nextRefreshDelay(expiresAtMs, Date.now(), ttlMs));
}

async function refreshLoop(ttlMs: number): Promise<void> {
  const ok = await attest();
  if (ok) return;
  // `attest` only schedules the next refresh on success, so a failure re-arms here.
  consecutiveFailures += 1;
  if (refreshTimer) clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => {
    void refreshLoop(ttlMs);
  }, retryDelay(consecutiveFailures));
}

/**
 * Begin attesting for `identity` and keep the pass fresh. `sessionToken` is the token of the
 * connection that resolved `identity`; see `currentSessionToken`.
 *
 * Called once the connection has resolved which account this device acts as. Re-solves on
 * an expiry-aware timer and when the tab becomes visible again — never on a fixed interval,
 * which browsers throttle in hidden tabs and which would wake phones for nothing.
 */
export function startAttestation(identity: string, sessionToken: string): void {
  currentIdentity = identity;
  currentSessionToken = sessionToken;
  void attest(identity);
  if (typeof document !== "undefined" && !visibilityBound) {
    visibilityBound = true;
    document.addEventListener("visibilitychange", onVisible);
  }
}

let visibilityBound = false;

function onVisible(): void {
  // A hidden tab's timer may have been throttled past expiry, so re-solve on return.
  if (document.visibilityState === "visible" && currentIdentity) void attest();
}

/** Tear down the widget and its timer. Used by the e2e cleanup hook in db.ts. */
export function stopAttestation(): void {
  if (refreshTimer) {
    clearTimeout(refreshTimer);
    refreshTimer = null;
  }
  // The widget is about to go, so nothing will ever answer a solve that is still waiting
  // on it. Reject rather than leave it hanging: `runAttest` turns that into a `fail`, and
  // its caller gets an answer instead of a promise that never settles.
  settleSolve((s) => s.reject(new Error("Turnstile torn down")));
  if (widgetId !== null && window.turnstile) {
    try {
      window.turnstile.remove(widgetId);
    } catch {
      /* widget already gone */
    }
  }
  widgetId = null;
  currentIdentity = "";
  currentSessionToken = "";
  consecutiveFailures = 0;
  if (document.getElementById(OVERLAY_ID)) park();
}

/** The refusal code the module returns; the client re-solves and retries once on it. */
export const HUMAN_CHECK_ERROR = "human_check_required";

/** Fired when a re-solve could not rescue a refused action, so the UI can say so. */
export const HUMAN_CHECK_EVENT = "swarm:human-check-failed";

/** Whether a rejected reducer promise was refused for a missing browser check. */
export function isHumanCheckError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return msg.includes(HUMAN_CHECK_ERROR);
}

/**
 * Catch gated reducer refusals globally.
 *
 * Most gameplay reducer calls in the client are fire-and-forget (GameCanvas's launches,
 * attackControls) and have no `.catch`. Before this, a refusal was swallowed and the action
 * simply appeared not to happen. The panel actions that report their own outcome go
 * through `reportOutcome`, which calls `recoverFromHumanCheck` itself. Handling it here rather than at each call site covers all of them at once and
 * cannot be missed by a reducer added later.
 *
 * The recovery is a re-solve, not a replay: we do not know what the caller was trying to
 * do, and silently repeating a launch would be worse than not. A successful re-solve means
 * the player's next attempt lands; a failed one raises `HUMAN_CHECK_EVENT` so the UI can
 * explain why nothing is working, which is the case that actually needs saying (a script
 * blocker or a Cloudflare outage, not a lapsed timer).
 */
export function installHumanCheckHandler(): void {
  if (typeof window === "undefined" || rejectionBound) return;
  rejectionBound = true;
  window.addEventListener("unhandledrejection", (ev) => {
    if (!isHumanCheckError(ev.reason)) return;
    // Ours to deal with; keep it out of the console as an uncaught error.
    ev.preventDefault();
    recoverFromHumanCheck();
  });
}

/**
 * Re-solve after a refusal for a missing browser check, and raise `HUMAN_CHECK_EVENT` if
 * that fails too. The global handler above runs this for uncaught refusals; a call site
 * that catches its own (`reportOutcome`) runs it directly, since a caught rejection never
 * reaches `unhandledrejection`.
 */
export function recoverFromHumanCheck(): void {
  void attest().then((ok) => {
    if (!ok) window.dispatchEvent(new CustomEvent(HUMAN_CHECK_EVENT));
  });
}

let rejectionBound = false;
