import { showToast } from "./toast";
import { REDUCER_CALL_TIMEOUT_MS, TimeoutError, withTimeout } from "./timeout";
import { isHumanCheckError, recoverFromHumanCheck } from "./attestation";

export interface Outcome {
  /** Toast once the server accepted the call. Omit where the change is visible anyway. */
  ok?: string;
  /** Toast when the server refused the call or never answered. */
  fail: string;
  /** A more specific refusal line for some errors, falling back to `fail` when it returns
   * nothing. */
  failFor?: (err: unknown) => string | undefined;
  onOk?: () => void;
  onFail?: () => void;
}

/**
 * A `failFor` for the calls whose refusal the server words itself, such as moderation. A
 * timeout has no such reason: its message is ours and meant for a log.
 */
export const serverReason = (err: unknown): string | undefined =>
  err instanceof Error && !(err instanceof TimeoutError) ? err.message : undefined;

/**
 * Wait for a reducer call and say how it went, through the shared toast.
 *
 * For the calls whose result is otherwise invisible or ambiguous: a refused clan invite
 * looks exactly like one that is still on its way, and a rejected chat message used to
 * vanish with its draft. A success that shows up on screen needs no `ok`.
 *
 * A refusal for a missing browser check is not reported here. It goes to the same
 * re-solve the global handler runs (`installHumanCheckHandler`), whose own banner says
 * what is wrong; a second "could not" line on top would only repeat it less usefully.
 *
 * Resolves to whether the call succeeded, and never rejects.
 */
export async function reportOutcome(call: Promise<unknown>, o: Outcome): Promise<boolean> {
  try {
    await withTimeout(call, REDUCER_CALL_TIMEOUT_MS, "reducer call");
  } catch (err) {
    if (isHumanCheckError(err)) recoverFromHumanCheck();
    else showToast(o.failFor?.(err) ?? o.fail, "error");
    o.onFail?.();
    return false;
  }
  if (o.ok) showToast(o.ok);
  o.onOk?.();
  return true;
}
