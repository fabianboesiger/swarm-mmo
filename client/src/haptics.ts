/**
 * A short vibration on the moments a finger cannot see: the press that turns into a drag,
 * a target coming under it, the dial locking onto a mark, a send leaving.
 *
 * Android browsers implement the Vibration API; iOS Safari does not, so there the call is
 * simply absent and this does nothing. Desktop browsers either lack it or have no motor.
 */
export type HapticKind = "tick" | "confirm";

const PULSE_MS: Record<HapticKind, number> = { tick: 8, confirm: 18 };

export function haptic(kind: HapticKind): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  navigator.vibrate(PULSE_MS[kind]);
}
