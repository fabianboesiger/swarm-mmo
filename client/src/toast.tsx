/* eslint-disable react-refresh/only-export-components --
   `showToast` and the host that renders it are one feature: the store is module state so
   a panel and the map can both raise the same line without passing a callback around. */
import { useSyncExternalStore } from "react";
import OverlayChip from "./OverlayChip";
import { bottomNoticeSlot } from "./bottomNotice";
import { Z_NOTICE } from "./constants";
import { cssVar } from "./palette";
import { announce } from "./announcer";

/** How long a toast stays up. */
export const TOAST_MS = 2600;

export type ToastTone = "info" | "error";
interface Toast {
  text: string;
  tone: ToastTone;
}

// Module state, shared by design: one toast line for the whole app, so a confirmation
// from a panel replaces one from the map rather than stacking on top of it. Written only
// by `showToast` and its timer.
let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

/** Show `text` in the toast slot, replacing whatever is there, for `TOAST_MS`. */
export function showToast(text: string, tone: ToastTone = "info") {
  // Read out too: the chip is visual only, and a refusal interrupts rather than waits.
  announce(text, tone === "error" ? "assertive" : "polite");
  if (timer !== null) clearTimeout(timer);
  current = { text, tone };
  emit();
  timer = setTimeout(() => {
    current = null;
    timer = null;
    emit();
  }, TOAST_MS);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * The confirmation line for actions whose only other feedback is a faint change on the map
 * or none at all, and the error line for an action the server refused. Rendered once, at
 * the notice layer, so it reads over a full-width panel on a phone. Sits below the
 * rate-limit notice (see GameCanvas) and the connection notice (see App).
 */
export function ToastHost({ phone }: { phone: boolean }) {
  const toast = useSyncExternalStore(subscribe, () => current, () => null);
  if (!toast) return null;
  return (
    <OverlayChip
      testId="toast"
      style={{
        position: "absolute",
        bottom: phone ? "calc(80px + env(safe-area-inset-bottom))" : 24,
        ...bottomNoticeSlot(phone),
        padding: "6px 12px",
        pointerEvents: "none",
        zIndex: Z_NOTICE,
        ...(toast.tone === "error" ? { color: cssVar.alert } : {}),
      }}
    >
      {/* Hidden from assistive technology: `showToast` already announced it. */}
      <span aria-hidden="true">{toast.text}</span>
    </OverlayChip>
  );
}
