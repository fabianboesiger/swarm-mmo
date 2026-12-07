import { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useT } from "./i18n";
import { DbConnection } from "./generated";
import { useOutOfBodies } from "./useOutOfBodies";
import { useRestartPlayer } from "./useRestartPlayer";
import RestartConfirmDialog from "./RestartConfirmDialog";
import {
  modalActionButtonStyle,
  modalActionsRowStyle,
  ModalOverlay,
  ModalTitle,
  TONE_DANGER,
} from "./PanelUI";
import { FS, TEXT_MUTED } from "./theme";

/**
 * Tells the player they hold nothing at all and offers a way back in.
 *
 * Losing your last planet is not a game-over state on this server (see `restart_player`'s
 * doc comment): the player keeps their identity and can rebuild from whatever they still
 * hold, or restart. The trouble is nothing said so on its own — `focusPlayer()` already
 * fails silently in this state (see `App.tsx`'s auto-focus effect) rather than showing
 * anything. This is the missing "you have nothing, here is Restart" the account panel's
 * own Restart button never surfaces to a player who has no reason to go looking for it.
 *
 * Rendered unconditionally alongside `QuestPanel`/`PatchNotesPanel` in `App.tsx`; it
 * self-gates the same way those do. Dismissible: a backdrop click, Escape or Close all
 * hide it until the player holds something again and then loses it again (the render-time
 * latch below), and it returns on a page reload.
 *
 * zIndex 1960 — above TipsPanel (1900) and PatchNotesPanel (1950), below ConfirmDialog
 * (2000) so the restart confirmation opens on top of it.
 */
export default function OutOfPlanetsDialog({
  conn,
  myIdentity,
  onRestart,
}: {
  conn: DbConnection;
  myIdentity: string;
  onRestart: () => void;
}) {
  const t = useT();
  const out = useOutOfBodies(conn, myIdentity);
  const [dismissed, setDismissed] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { restart, restarting, error: restartError } = useRestartPlayer(conn, onRestart);

  // Re-arms the moment the player holds something again — a swarm about to land, a sun
  // they still have — so a later empty-handed moment shows this again rather than staying
  // dismissed forever. Render-time adjustment rather than an effect, the same pattern
  // `UserPanel` uses for its own verified-email transition.
  const [prevOut, setPrevOut] = useState(out);
  if (out !== prevOut) {
    setPrevOut(out);
    if (!out) setDismissed(false);
  }

  const open = out && !dismissed;
  const dismiss = () => setDismissed(true);

  if (!open) return null;

  return createPortal(
    <>
      <ModalOverlay onDismiss={dismiss} zIndex={1960} width={360} testId="out-of-planets">
        <ModalTitle>
          {t("outOfPlanets.title")}
        </ModalTitle>
        <div style={{ color: TEXT_MUTED, fontSize: FS.sm, lineHeight: 1.5 }}>
          {t("outOfPlanets.detail")}
        </div>
        <div style={modalActionsRowStyle}>
          <button onClick={dismiss} style={modalActionButtonStyle({ tone: "neutral", size: "lg" })}>
            <X size={15} />{t("common.close")}
          </button>
          <button
            onClick={() => setConfirmOpen(true)}
            style={modalActionButtonStyle({ size: "lg", filled: true })}
          >
            {t("user.restart")}
          </button>
        </div>
        {restartError && (
          <div
            style={{ color: TONE_DANGER, fontSize: FS.xs, textAlign: "center" }}
            data-testid="out-of-planets-restart-error"
          >
            {restartError}
          </div>
        )}
      </ModalOverlay>
      <RestartConfirmDialog
        open={confirmOpen}
        restart={restart}
        restarting={restarting}
        onCancel={() => setConfirmOpen(false)}
      />
    </>,
    document.body,
  );
}
