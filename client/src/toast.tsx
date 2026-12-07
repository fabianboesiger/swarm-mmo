/* eslint-disable react-refresh/only-export-components --
   `showToast` and the host that renders it are one feature: the store is module state so
   a panel and the map can both raise the same line without passing a callback around. */
import { cardSurfaceStyle } from "./PanelUI";
import { useSyncExternalStore } from "react";
import { CircleCheck } from "lucide-react";
import OverlayChip from "./OverlayChip";
import { bottomNoticeSlot } from "./bottomNotice";
import { cssVar } from "./palette";
import { announce } from "./announcer";
import { aboveSelectionTray, belowTopBar } from "./constants";
import { FS, TEXT_MUTED, TEXT_STRONG, Z_NOTICE } from "./theme";

/** How long a toast stays up. */
export const TOAST_MS = 2600;
/** How long a success toast stays up: it carries a reward and the next step, two lines. */
export const SUCCESS_TOAST_MS = 4500;

/** `info` and `error` are one line at the bottom; `success` is a card at the top with a
 *  tick, for a milestone (a quest done) the player should not miss. */
export type ToastTone = "info" | "error" | "success";
interface Toast {
  text: string;
  tone: ToastTone;
  detail?: string;
}

// Module state, shared by design: one toast for the whole app, so a confirmation from a
// panel replaces one from the map rather than stacking on top of it. Written only by
// `showToast` and its timer.
let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

/** Show `text` (and, for a success, a second `detail` line), replacing whatever is up. */
export function showToast(text: string, tone: ToastTone = "info", detail?: string) {
  // Read out too: the chip is visual only, and a refusal interrupts rather than waits.
  announce(detail ? `${text}. ${detail}` : text, tone === "error" ? "assertive" : "polite");
  if (timer !== null) clearTimeout(timer);
  current = { text, tone, detail };
  emit();
  timer = setTimeout(() => {
    current = null;
    timer = null;
    emit();
  }, tone === "success" ? SUCCESS_TOAST_MS : TOAST_MS);
}

/** Take down whatever toast is up, for a control that opens over its slot (the send dial's
 *  action bar sits where the bottom toast does). */
export function clearToast() {
  if (timer !== null) clearTimeout(timer);
  timer = null;
  if (current === null) return;
  current = null;
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * The confirmation line for actions whose only other feedback is a faint change on the map
 * or none at all, the error line for an action the server refused, and the card for a
 * milestone. Rendered once, at the notice layer, so it reads over a panel on a phone. The
 * bottom line sits below the rate-limit notice (see GameCanvas) and the connection notice
 * (see App), above the navigation bar.
 */
export function ToastHost({ phone }: { phone: boolean }) {
  const toast = useSyncExternalStore(subscribe, () => current, () => null);
  if (!toast) return null;
  if (toast.tone === "success") {
    return (
      <div
        data-testid="toast"
        data-tone="success"
        style={{
          position: "absolute",
          top: belowTopBar(8),
          left: "50%",
          transform: "translateX(-50%)",
          width: "min(92vw, 380px)",
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "12px 14px",
          ...cardSurfaceStyle,
          pointerEvents: "none",
          zIndex: Z_NOTICE,
        }}
      >
        <CircleCheck size={24} aria-hidden="true" style={{ color: cssVar.success, flexShrink: 0 }} />
        {/* Hidden from assistive technology: `showToast` already announced it. */}
        <span aria-hidden="true" style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
          <span style={{ color: TEXT_STRONG, fontSize: FS.md, fontWeight: 600 }}>{toast.text}</span>
          {toast.detail && <span style={{ color: TEXT_MUTED, fontSize: FS.sm }}>{toast.detail}</span>}
        </span>
      </div>
    );
  }
  return (
    <OverlayChip
      testId="toast"
      style={{
        position: "absolute",
        bottom: aboveSelectionTray(phone ? 16 : 24),
        ...bottomNoticeSlot(phone),
        padding: "8px 14px",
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
