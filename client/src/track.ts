// Funnel events for Google Analytics, sent from the game client.
//
// `gtag` is defined by the snippet in ssr/analytics.ts on every host, but it only loads
// gtag.js on the production hostnames; everywhere else a call lands in `dataLayer` and
// goes no further. So calling it here is always safe, and an e2e run reports nothing.
//
// The events, in funnel order: `play_click` (fired by the snippet itself on the SSR pages),
// `play_page_loaded` (the game page opened with intent to play), `game_start` (or
// `spawn_failed` with a `reason`: a guest-blocked reason, `connect`, or one of
// `spawnFailureReason` in spawnRetry.ts), `first_send`, `first_capture`, one `quest_<key>` per tutorial quest in
// QUESTS order (or `tutorial_skipped` for a player who skips them), `tutorial_complete` and
// `sign_up`. All but `play_click`, `game_start` and `sign_up` are sent once per browser so
// the property counts players reaching a step, not swarms launched. `tips_dismiss` (with
// `never_again`) is sent on every dismissal.
//
// Where a phone player gets stuck before the first send: `install_prompt_shown` /
// `install_prompt_closed`, `own_planet_menu` (a tap on their own planet before any send),
// `tap_send_started` (Send chosen in that ring), `send_dial_opened` / `send_dial_cancelled`
// (the dial before the first send; pressing Send there is `first_send`), and `drag_end`
// with its `result`, the first DRAG_END_REPORTS of them per browser. Every event carries
// `touch`.
// Completions that reached the page as history instead of live (a phone backgrounded while
// a swarm flew) are reported on the next load with `late: true`, see funnelBackfill.ts.
import { safeLocal, type SafeStorage } from "./storage";
import { isTouchDevice } from "./useViewport";

type Gtag = (command: "event", name: string, params?: Record<string, unknown>) => void;

const ONCE_PREFIX = "ga_once_";

/** Sends one event. A no-op where the snippet never ran (unit tests, SSR). */
export function track(name: string, params: Record<string, unknown> = {}): void {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (typeof gtag === "function") gtag("event", name, { touch: isTouchDevice(), ...params });
}

/** Whether `trackOnce(name)` has already sent in this browser. */
export function wasTracked(
  name: string,
  storage: Pick<SafeStorage, "getItem"> = safeLocal,
): boolean {
  return storage.getItem(ONCE_PREFIX + name) === "1";
}

const COUNT_PREFIX = "ga_count_";

/** How many of a browser's drags report how they ended (`drag_end`). */
export const DRAG_END_REPORTS = 5;

/**
 * Sends `name` for its first `limit` calls in this browser, with a 1-based `n`. For events
 * worth seeing a few times (how a new player's first drags end) but not on every gesture
 * of every session.
 */
export function trackFirstN(
  name: string,
  limit: number,
  params: Record<string, unknown> = {},
  storage: Pick<SafeStorage, "getItem" | "setItem"> = safeLocal,
  send: (name: string, params: Record<string, unknown>) => void = track,
): boolean {
  const key = COUNT_PREFIX + name;
  const count = Number(storage.getItem(key) ?? "0") || 0;
  if (count >= limit) return false;
  storage.setItem(key, String(count + 1));
  send(name, { ...params, n: count + 1 });
  return true;
}

/**
 * Sends `name` the first time it is called in this browser and never again. Returns
 * whether it sent. Storage that refuses writes (a private window) re-sends on every call
 * site hit within the page, which over-counts a little rather than losing the step.
 */
export function trackOnce(
  name: string,
  params: Record<string, unknown> = {},
  storage: Pick<SafeStorage, "getItem" | "setItem"> = safeLocal,
  send: (name: string, params: Record<string, unknown>) => void = track,
): boolean {
  const key = ONCE_PREFIX + name;
  if (storage.getItem(key) === "1") return false;
  storage.setItem(key, "1");
  send(name, params);
  return true;
}
