// Server time on the client.
//
// Every timestamp in the database is written from the module host's clock (`ctx.timestamp`),
// while the browser only has `Date.now()`. Comparing the two directly is wrong by whatever
// the two clocks disagree on, and for a swarm in flight that error is geometry: progress is
// `(now - launch) / (arrival - launch)`, so while the browser reads earlier than the host the
// numerator is negative and the head is extrapolated backwards, out the far side of the
// planet it launched from.
//
// So the client tracks the difference and reads server time through `serverNow()`. The rule
// for the rest of the client: **a server `Timestamp` is only ever compared against
// `serverNow()`; `Date.now()` stays the clock for animation phase.** An animation that
// starts and advances on the same clock does not care which one it is, and mixing the two
// inside one animation would skip it entirely at a multi-second offset.

/** How far ahead of us the server was, as one observation saw it, and when we saw it. */
export interface ClockSample {
  /** `serverMs - localMs` for that observation. */
  offsetMs: number;
  /** The local `Date.now()` the observation arrived at. */
  atMs: number;
}

/**
 * How long a sample counts for.
 *
 * This is what lets a local clock that is corrected *backwards* mid-session heal: the
 * estimate below can only ever be raised by a new sample, so without an expiry a stale high
 * offset would stand for the rest of the session. It is also the one case the estimator
 * cannot see coming, and the window is the bound on how long it lasts.
 */
export const SAMPLE_WINDOW_MS = 60_000;

/**
 * The offset implied by a set of samples: the largest one still inside the window, else the
 * newest one, else zero.
 *
 * The maximum rather than an average, and that is the whole trick. A sample is
 * `serverTimestamp - localArrivalTime`, and the arrival is late by however long delivery
 * took, so every sample is a *lower* bound on the true offset and the fastest delivery
 * observed is the closest to it. Taking the maximum therefore estimates the offset without
 * ever overshooting it, which is what makes `serverNow()` safe to subtract a launch time
 * from: it sits at or behind true server time, so progress starts at zero or a hair above
 * and never below, with no clamp anywhere.
 *
 * Falling back to the newest expired sample rather than to zero matters: a client that goes
 * a minute without calling a reducer would otherwise snap its whole world back by the
 * offset.
 */
export function offsetFrom(samples: readonly ClockSample[], nowMs: number): number {
  let best: number | null = null;
  let newest: ClockSample | null = null;
  for (const s of samples) {
    if (nowMs - s.atMs <= SAMPLE_WINDOW_MS && (best === null || s.offsetMs > best)) {
      best = s.offsetMs;
    }
    if (newest === null || s.atMs > newest.atMs) newest = s;
  }
  if (best !== null) return best;
  return newest?.offsetMs ?? 0;
}

// Module-level mutable state, deliberately: the clock is one process-wide fact, sampled from
// row callbacks and read by the render loop, neither of which is a React component. Kept
// pruned to the window (plus the newest sample, which `offsetFrom` falls back to) so it
// cannot grow.
let samples: ClockSample[] = [];
// The server timestamp of the last sample taken, so a repeat of it is skipped.
let lastServerMs: number | null = null;

/**
 * Record one observation: a server timestamp in ms, and the local time it arrived at.
 *
 * A repeat of the previous sample's server timestamp is skipped. One transaction fires a row
 * callback per changed row, all carrying the transaction's timestamp, and buying Construction
 * rewrites every planet the player holds: at 80k planets that was 80k samples, each walking
 * every sample before it, which froze the tab for over a minute. Skipping loses nothing while
 * the local clock runs forwards: the same server time seen again arrives no earlier, so its
 * offset is no larger and the maximum `offsetFrom` takes cannot move. A transaction's callbacks
 * run back to back, so a local clock correction landing between two of them is not a case
 * worth guarding.
 *
 * `localMs` is a parameter so a test can drive the clock; callers pass nothing.
 */
export function sampleServerTime(serverMs: number, localMs: number = Date.now()): void {
  if (!Number.isFinite(serverMs)) return;
  if (serverMs === lastServerMs) return;
  lastServerMs = serverMs;
  samples.push({ offsetMs: serverMs - localMs, atMs: localMs });
  // Prune, keeping the newest even once it has expired.
  let newest = samples[0];
  for (const s of samples) if (s.atMs > newest.atMs) newest = s;
  samples = samples.filter((s) => localMs - s.atMs <= SAMPLE_WINDOW_MS || s === newest);
  publishOffset(offsetFrom(samples, localMs));
}

/** The current estimate of `serverNow() - Date.now()`. Zero until the first sample. */
export function serverClockOffsetMs(): number {
  return offsetFrom(samples, Date.now());
}

/** Now, on the server's clock. Use this for every comparison against a server timestamp. */
export function serverNow(): number {
  const now = Date.now();
  return now + offsetFrom(samples, now);
}

/**
 * Drop every sample. For tests only: a reconnect keeps the estimate, because the server clock
 * has not moved, and zeroing it would shift every swarm by the offset until the next sample.
 */
export function resetServerClock(): void {
  samples = [];
  lastServerMs = null;
  publishOffset(0);
}

/**
 * A server timestamp out of a row callback's event context, if it carries one.
 *
 * Only `Reducer` events do (`ReducerEvent.timestamp`, the transaction's own timestamp);
 * `Transaction` and the subscription variants carry no time at all. In practice that means
 * the samples come from the player's own reducer calls, which is exactly the case this has
 * to be right for: the launching transaction's timestamp arrives in the same update as the
 * swarm row it created, so the offset is known before the next frame draws it.
 *
 * Structurally typed, like the other row callbacks in `GameCanvas`, so this file does not
 * have to name a generated per-module context type.
 */
export function sampleFromEvent(ctx: unknown): void {
  const event = (ctx as { event?: unknown } | null)?.event as
    | { tag?: string; value?: { timestamp?: { toMillis(): bigint | number } } }
    | undefined;
  if (event?.tag !== "Reducer") return;
  const ts = event.value?.timestamp;
  if (!ts) return;
  sampleServerTime(Number(ts.toMillis()));
}

/**
 * Test hook, in the style of `__linkDraws` and `__impactCount`: the offset is otherwise
 * unobservable, and it is the number that says whether a client's clock is the reason its
 * swarms look wrong.
 */
function publishOffset(offsetMs: number): void {
  if (typeof window === "undefined") return;
  (window as unknown as { __serverClockOffsetMs?: number }).__serverClockOffsetMs = offsetMs;
}
