import { useEffect, useState } from "react";
import { useT } from "./i18n";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";
import { FONT_FAMILY, CYAN } from "./constants";
import {
  modalActionButtonLayout,
  modalActionButtonStyle,
  modalActionsRowStyle,
  ModalOverlay,
  ModalTitle,
  TEXT_MUTED,
} from "./PanelUI";

/**
 * Reusable confirmation modal. Every premium-currency (credit) spend routes
 * through this before its reducer fires — the reducer is only called from
 * `onConfirm`. Renders above the side panels (zIndex > 1100).
 *
 * Portalled to document.body, and that is load-bearing rather than tidiness. Most callers
 * render this inside a SidePanel, which sets a `transform` for its slide-in. A transformed
 * ancestor becomes the containing block for `position: fixed` descendants, so in place the
 * backdrop's `inset: 0` resolved against the 400px panel instead of the viewport: nothing
 * outside the panel was dimmed, and the map, the top bar and the panel's own controls
 * stayed clickable underneath a confirmation. The stacking context was scoped the same
 * way. Rendering outside that subtree is what makes the overlay cover the screen.
 */
export default function ConfirmDialog({
  open,
  title,
  detail,
  confirmLabel,
  checkboxLabel,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  detail?: string;
  confirmLabel?: string;
  /** When set, renders a checkbox the player must tick before Confirm does anything.
   * For a step destructive enough that a click alone isn't enough friction. */
  checkboxLabel?: string;
  /** The confirmed action is in flight: both buttons and both keys are held until it
   * settles, so it cannot be fired twice or abandoned half-way. The caller keeps the
   * dialog open and says what is happening through `confirmLabel`. */
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const [checked, setChecked] = useState(false);
  const canConfirm = (!checkboxLabel || checked) && !busy;

  // Callers keep this mounted and toggle `open` rather than remounting it, so the
  // checkbox needs its own reset on every open, or a previous confirm leaves it ticked.
  useEffect(() => {
    if (open) setChecked(false);
  }, [open]);

  // Escape is handled by ModalOverlay through the shared layer stack, which is what keeps
  // a dismissed spend confirmation from also clearing GameCanvas's map selection.
  const dismiss = () => { if (!busy) onCancel(); };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      // While it is open, the dialog owns Enter outright. Opening this dialog means
      // clicking a button, which leaves that button focused, and Enter activates a focused
      // button. Without preventDefault the one keypress both confirmed the spend and
      // re-opened the dialog behind itself, so a successful confirm looked like a failed
      // one. Capture on window and stopImmediatePropagation keep it from GameCanvas's own
      // key handling too.
      e.preventDefault();
      e.stopImmediatePropagation();
      if (canConfirm) onConfirm();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onConfirm, canConfirm]);

  if (!open) return null;


  return createPortal(
    <ModalOverlay onDismiss={dismiss} zIndex={2000} width={320} testId="confirm-dialog">
      <ModalTitle>{title}</ModalTitle>
      {detail && (
        <div style={{ color: TEXT_MUTED, fontSize: "0.82rem", lineHeight: 1.5 }}>{detail}</div>
      )}
      {checkboxLabel && (
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8rem", color: TEXT_MUTED, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={checked}
            disabled={busy}
            onChange={(e) => setChecked(e.target.checked)}
            style={{ accentColor: CYAN }}
          />
          {checkboxLabel}
        </label>
      )}
      <div style={modalActionsRowStyle}>
        <button onClick={dismiss} disabled={busy} style={modalActionButtonStyle({ tone: "neutral", size: "lg" })}>
          <X size={15} />{t("common.cancel")}</button>
        {/* The one solid button in the app. This is the last step before a credit
            spend, so it reads louder than a panel action. */}
        <button
          onClick={onConfirm}
          disabled={!canConfirm}
          style={{
            ...modalActionButtonLayout,
            fontSize: "0.8rem",
            fontFamily: FONT_FAMILY,
            fontWeight: 700,
            background: canConfirm ? CYAN : "rgba(255, 255, 255, 0.08)",
            color: canConfirm ? "#04040a" : TEXT_MUTED,
            border: `1px solid ${canConfirm ? CYAN : "rgba(255, 255, 255, 0.15)"}`,
            borderRadius: 6,
            cursor: canConfirm ? "pointer" : "default",
          }}
        >
          <Check size={15} /> {confirmLabel ?? t("common.confirm")}
        </button>
      </div>
    </ModalOverlay>,
    document.body,
  );
}
