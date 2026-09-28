/**
 * Bounds on promises that have none of their own.
 *
 * Two of the awaits on the entry path can hang forever: a reducer call whose socket dies
 * before the result comes back (the SDK never rejects a pending call on close), and a
 * Turnstile solve the widget never answers. Both left the login screen looking dead.
 * Everything that awaits one of those goes through here, so a hang becomes a bounded wait
 * with a named outcome.
 */

/**
 * How long an ordinary player-initiated reducer call may go unanswered before the UI stops
 * waiting for it. Generous: a slow answer is still a real answer, and this exists only so a
 * dead socket cannot leave a button spinning for good.
 */
export const REDUCER_CALL_TIMEOUT_MS = 20_000;

export class TimeoutError extends Error {
  constructor(label: string, ms: number) {
    super(`${label} did not settle within ${ms} ms`);
    this.name = "TimeoutError";
  }
}

/**
 * `promise`, or a rejection with `TimeoutError` once `ms` has passed without it settling.
 * The timer is cleared when the promise settles first, so nothing is left running.
 */
export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError(label, ms)), ms);
    promise.then(
      (v) => { clearTimeout(timer); resolve(v); },
      (e) => { clearTimeout(timer); reject(e); },
    );
  });
}

/**
 * `promise`, or `fallback` once `ms` has passed without it settling. For awaits whose late
 * answer nobody needs: the browser check before a spawn is one, since the server decides
 * on its own whether the check was required.
 */
export function settleWithin<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return withTimeout(promise, ms, "settleWithin").catch((e) => {
    if (e instanceof TimeoutError) return fallback;
    throw e;
  });
}
