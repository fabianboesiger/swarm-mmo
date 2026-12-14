import { useState } from "react";
import { useT } from "./i18n";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";
import {
  modalActionButtonStyle, modalActionsRowStyle, ModalOverlay, ModalTitle,
} from "./PanelUI";
import { ACCENT, FS, TEXT_MUTED } from "./theme";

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
  // Reset during render when `open` flips rather than in an effect, so the dialog never
  // paints one frame with the stale tick.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setChecked(false);
  }

  // Escape is handled by ModalOverlay through the shared layer stack, which is what keeps
  // a dismissed spend confirmation from also clearing GameCanvas's map selection.
  const dismiss = () => { if (!busy) onCancel(); };

  // No window-wide Enter handler. It used to confirm on Enter whatever had focus, so a
  // keyboard user who tabbed to Cancel and pressed Enter spent the credits. Focus now
  // moves into the dialog on open (ModalOverlay), onto Confirm when it is enabled, so
  // Enter presses the button that has focus, which is what a keyboard user expects.

  if (!open) return null;

  return createPortal(
    <ModalOverlay onDismiss={dismiss} zIndex={2000} width={320} testId="confirm-dialog">
      <ModalTitle>{title}</ModalTitle>
      {detail && (
        <div style={{ color: TEXT_MUTED, fontSize: FS.sm, lineHeight: 1.5 }}>{detail}</div>
      )}
      {checkboxLabel && (
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: FS.sm, color: TEXT_MUTED, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={checked}
            disabled={busy}
            onChange={(e) => setChecked(e.target.checked)}
            style={{ accentColor: ACCENT }}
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
          data-autofocus
          style={modalActionButtonStyle({ filled: true, size: "lg", enabled: canConfirm })}
        >
          <Check size={15} /> {confirmLabel ?? t("common.confirm")}
        </button>
      </div>
    </ModalOverlay>,
    document.body,
  );
}
