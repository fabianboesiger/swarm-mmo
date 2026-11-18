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
import { safeLocal, type SafeStorage } from "./storage";

type Gtag = (command: "event", name: string, params?: Record<string, unknown>) => void;

const ONCE_PREFIX = "ga_once_";

/** Sends one event. A no-op where the snippet never ran (unit tests, SSR). */
export function track(name: string, params: Record<string, unknown> = {}): void {
  if (typeof window === "undefined") return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (typeof gtag === "function") gtag("event", name, params);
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
