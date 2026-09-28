import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n";
import { DbConnection } from "./generated";
import { isWorldGenerating, SPAWN_MAX_RETRIES, SPAWN_RETRY_MS } from "./spawnRetry";
import { REDUCER_CALL_TIMEOUT_MS, TimeoutError, withTimeout } from "./timeout";

/**
 * The restart flow shared by the Account panel's Restart button and the out-of-planets
 * popup: one reducer call, retried on the same "world is being generated" cadence as entry
 * (see `spawnRetry.ts`), with a busy state a caller can pass straight to `ConfirmDialog`.
 *
 * `onRestarted` fires only once the reducer has actually landed, never on a retry in
 * between — callers use it to close whatever dialog asked for the restart and re-run the
 * camera auto-focus (see `homeChanged` in `App.tsx`).
 */
export function useRestartPlayer(conn: DbConnection, onRestarted: () => void) {
  const t = useT();
  // The restart in flight: null when none is, otherwise how many "being generated"
  // refusals it has waited out.
  const [restarting, setRestarting] = useState<number | null>(null);
  const [error, setError] = useState("");

  // Whether the caller is still mounted. A "being generated" retry is a timer, and a
  // player who has navigated away while it waits has gone back to playing on the home the
  // rolled-back restart left them; a retry landing after that would move them without
  // warning.
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  // Read fresh on every call rather than closed over at the first render, so a stale
  // closure in a pending retry cannot call an old callback. Written in an effect, not
  // during render: a ref is not a rendering value.
  const onRestartedRef = useRef(onRestarted);
  useEffect(() => { onRestartedRef.current = onRestarted; }, [onRestarted]);

  const restart = async (attempt = 0) => {
    setRestarting(attempt);
    setError("");
    try {
      // Bounded: the SDK never rejects a call whose socket died, which would leave the
      // confirmation spinning until a reload. A timeout surfaces as the generic failure.
      await withTimeout(conn.reducers.restartPlayer({}), REDUCER_CALL_TIMEOUT_MS, "restart_player");
      setRestarting(null);
      onRestartedRef.current();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (isWorldGenerating(msg) && attempt < SPAWN_MAX_RETRIES) {
        window.setTimeout(() => { if (mounted.current) void restart(attempt + 1); }, SPAWN_RETRY_MS);
        return;
      }
      setRestarting(null);
      setError(
        isWorldGenerating(msg) ? t("landing.worldGenerating")
          : err instanceof TimeoutError || !msg ? t("user.restartFailed")
          : msg,
      );
    }
  };

  return {
    restart: () => void restart(),
    restarting,
    error,
    clearError: () => setError(""),
  };
}
