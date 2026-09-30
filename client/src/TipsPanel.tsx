import { useState } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Lightbulb, X } from "lucide-react";
import { useT } from "./i18n";
import type { Key } from "./i18n";
import {
  modalActionButtonStyle,
  modalActionsRowStyle,
  ModalOverlay,
  ModalTitle,
  TEXT_FAINT,
  textButtonStyle,
  TEXT_MUTED,
} from "./PanelUI";
import { eligibleTips, firstTipIndex, setTipsEnabled, tipsEnabled } from "./tips";
import { useInstallPrompt } from "./installPrompt";
import { isTouchDevice } from "./useViewport";
import { openShortcuts } from "./Shortcuts";

/**
 * One random tip, on every load of the game screen.
 *
 * Close dismisses it for this load and it returns on the next one; Don't show again writes
 * the preference, which the Account panel can turn back on. There is no button that reopens
 * this, by design — the Help button already leads to the wiki, which says all of it at
 * length.
 *
 * Portalled to document.body, which is load-bearing for the same reason it is in
 * ConfirmDialog: a transformed ancestor becomes the containing block for `position: fixed`,
 * and the panels set a transform to slide in. Nothing renders this from inside a panel
 * today, so it is insurance rather than a fix.
 *
 * zIndex sits below ConfirmDialog's 2000 rather than tying with it. Two portalled siblings
 * at the same z-index resolve by DOM order, and panel-hardening.spec.ts cancels a
 * credit-spend confirmation by clicking its backdrop in the corner.
 */
export default function TipsPanel() {
  const t = useT();
  const { canInstall, needsIosInstructions } = useInstallPrompt();

  // Latched at mount, not read live. `tipsEnabled()` is also what the Account panel's
  // checkbox writes, and a checkbox that made this modal appear over the panel the player
  // is reading would be a worse answer than one that takes effect on the next load.
  const [open, setOpen] = useState(() => tipsEnabled());

  const touch = isTouchDevice();
  const tips = eligibleTips({ touch, canInstall: canInstall || needsIosInstructions });
  const [index, setIndex] = useState(() => firstTipIndex(tips.length));

  if (!open || tips.length === 0) return null;

  // The eligible list can shrink under us: `beforeinstallprompt` arrives after mount, and
  // `appinstalled` takes the install tip away again. Modulo rather than a clamp, so the
  // cycle stays a cycle.
  const tip = tips[index % tips.length];
  const body = (t as (key: Key, ...args: number[]) => string)(
    `tips.${tip.key}.body` as Key,
    ...(tip.args ?? []),
  );

  const dismiss = () => setOpen(false);
  const hideForGood = () => {
    setTipsEnabled(false);
    setOpen(false);
  };

  return createPortal(
    <ModalOverlay onDismiss={dismiss} zIndex={1900} width={380} testId="tips-panel">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          color: TEXT_FAINT,
          fontSize: "0.65rem",
          letterSpacing: "0.12em",
          textTransform: "uppercase",
        }}
      >
        <Lightbulb size={13} />
        {t("tips.heading")}
      </div>

      <ModalTitle>
        {t(`tips.${tip.key}.title` as Key)}
      </ModalTitle>
      <div data-testid="tips-body" style={{ color: TEXT_MUTED, fontSize: "0.82rem", lineHeight: 1.5 }}>
        {body}
      </div>

      <div style={modalActionsRowStyle}>
        <button
          onClick={dismiss}
          data-testid="tips-close"
          style={modalActionButtonStyle({ tone: "neutral", size: "lg" })}
        >
          <X size={15} />
          {t("common.close")}
        </button>
        {/* Disabled at one eligible tip, which a touchscreen with no install route reaches. */}
        <button
          onClick={() => setIndex((i) => (i + 1) % tips.length)}
          disabled={tips.length < 2}
          data-testid="tips-next"
          style={modalActionButtonStyle({ size: "lg", filled: true, enabled: tips.length > 1 })}
        >
          {t("tips.next")}
          <ArrowRight size={15} />
        </button>
      </div>

      <div style={{ display: "flex", justifyContent: "center", gap: 16 }}>
        {/* The tips come one at a time and can be switched off; this is the list that
            stays reachable either way. A touchscreen has no keys to list. */}
        {!touch && (
          <button
            onClick={() => { dismiss(); openShortcuts(); }}
            data-testid="tips-shortcuts"
            style={textButtonStyle}
          >
            {t("shortcuts.title")}
          </button>
        )}
        <button onClick={hideForGood} data-testid="tips-hide" style={textButtonStyle}>
          {t("tips.dontShow")}
        </button>
      </div>
    </ModalOverlay>,
    document.body,
  );
}
