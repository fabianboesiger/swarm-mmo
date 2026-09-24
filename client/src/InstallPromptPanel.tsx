import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, X } from "lucide-react";
import { useT } from "./i18n";
import { FONT_FAMILY } from "./constants";
import {
  modalActionButtonStyle,
  modalActionsRowStyle,
  ModalOverlay,
  TEXT_FAINT,
  TEXT_MUTED,
} from "./PanelUI";
import { installPromptEnabled, setInstallPromptEnabled, useInstallPrompt } from "./installPrompt";
import { useViewport } from "./useViewport";

/**
 * A dedicated "install as an app" popup, on every load of the game screen on a phone that
 * can install: Chromium's native prompt, or, on iOS, the manual "Add to Home Screen" route
 * the top-bar InstallButton also explains. Desktop and tablets never see it, the mirror
 * image of the four shortcut tips that are hidden on a phone in tips.ts.
 *
 * The permanent preference (`enabled`) and this load's own Close (`dismissed`) are latched
 * like TipsPanel's `open`, but eligibility itself is read live every render, the way
 * InstallButton reads `canInstall` and TipsPanel filters its tip list: `beforeinstallprompt`
 * is captured at module scope and can land at any point relative to this component's mount,
 * so freezing that decision at mount would miss it.
 *
 * Calls `onDone` exactly once, the first time it settles on not showing anything - whether
 * that is immediately (not eligible yet, or dismissed) or later (the player closed it) - so
 * App.tsx can hold TipsPanel back until this has had its turn, the same contract
 * PatchNotesPanel uses to hold TipsPanel back for patch notes. A `beforeinstallprompt` that
 * arrives after that point can still make the popup itself appear late; it just no longer
 * delays TipsPanel, the same tolerance TipsPanel's own tip list already documents for a
 * shrinking-or-growing eligible list.
 *
 * Portalled to document.body for the reason documented on TipsPanel. zIndex 1970 sits
 * between OutOfPlanetsDialog (1960) and ConfirmDialog (2000).
 */
export default function InstallPromptPanel({ onDone }: { onDone: () => void }) {
  const t = useT();
  const { phone } = useViewport();
  const { canInstall, needsIosInstructions, install } = useInstallPrompt();

  const [enabled] = useState(() => installPromptEnabled());
  const [dismissed, setDismissed] = useState(false);
  const eligible = phone && (canInstall || needsIosInstructions);
  const open = enabled && !dismissed && eligible;

  const doneRef = useRef(false);
  useEffect(() => {
    if (doneRef.current || open) return;
    doneRef.current = true;
    onDone();
    // onDone is a state setter from the caller and stable across renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const dismiss = () => setDismissed(true);
  const hideForGood = () => {
    setInstallPromptEnabled(false);
    setDismissed(true);
  };

  return createPortal(
    <ModalOverlay onDismiss={dismiss} zIndex={1970} width={360} testId="install-prompt-panel">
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
        <Download size={13} />
        {t("installPrompt.title")}
      </div>

      <div
        data-testid="install-prompt-body"
        style={{ color: TEXT_MUTED, fontSize: "0.82rem", lineHeight: 1.5 }}
      >
        {t(needsIosInstructions ? "install.iosHelp" : "installPrompt.body")}
      </div>

      <div style={modalActionsRowStyle}>
        <button
          onClick={dismiss}
          data-testid="install-prompt-close"
          style={modalActionButtonStyle({ tone: "neutral", size: "lg" })}
        >
          <X size={15} />
          {t("common.close")}
        </button>
        {canInstall && (
          <button
            onClick={() => void install().then(dismiss)}
            data-testid="install-prompt-install"
            style={modalActionButtonStyle({ size: "lg", filled: true })}
          >
            <Download size={15} />
            {t("installPrompt.install")}
          </button>
        )}
      </div>

      <button
        onClick={hideForGood}
        data-testid="install-prompt-hide"
        style={{
          fontSize: "0.72rem",
          fontFamily: FONT_FAMILY,
          padding: "4px 0",
          background: "none",
          color: TEXT_FAINT,
          border: "none",
          cursor: "pointer",
        }}
      >
        {t("tips.dontShow")}
      </button>
    </ModalOverlay>,
    document.body,
  );
}
