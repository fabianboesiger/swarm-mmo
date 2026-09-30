import { useState } from "react";
import { useT } from "./i18n";
import ConfirmDialog from "./ConfirmDialog";

/**
 * The confirmation step shared by the Account panel's Restart button and the
 * out-of-planets popup, wrapping `useRestartPlayer`'s state around `ConfirmDialog`.
 *
 * Closes itself once an attempt settles, success or terminal failure alike: `restarting`
 * returns to `null` exactly once per settle, the same signal the busy indicator itself
 * reads. On success the caller's `onRestarted` (passed to the hook) has already fired; on a
 * terminal failure this is what makes the caller's own error text (rendered outside this
 * dialog, e.g. `data-testid="restart-error"` in the Account panel) visible instead of
 * sitting behind an open modal.
 */
export default function RestartConfirmDialog({
  open,
  onCancel,
  restart,
  restarting,
}: {
  open: boolean;
  onCancel: () => void;
  restart: () => void;
  restarting: number | null;
}) {
  const t = useT();

  const [prevRestarting, setPrevRestarting] = useState(restarting);
  if (prevRestarting !== restarting) {
    const wasRestarting = prevRestarting !== null;
    setPrevRestarting(restarting);
    if (wasRestarting && restarting === null) onCancel();
  }

  return (
    <ConfirmDialog
      open={open}
      title={t("user.restart")}
      detail={t("user.restartWarning")}
      confirmLabel={
        restarting === null
          ? t("user.confirmRestart")
          : restarting > 0 ? t("landing.generatingWorld") : t("user.restarting")
      }
      checkboxLabel={t("common.cannotUndo")}
      busy={restarting !== null}
      onConfirm={restart}
      onCancel={onCancel}
    />
  );
}
