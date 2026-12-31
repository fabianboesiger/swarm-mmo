import { useState } from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";

import { MAX_BODY_NAME_LENGTH } from "./balance.generated";
import { bodyNameOf, namedBody, renameErrorKind, validateBodyName } from "./bodyNames";
import { isSubmitEnter } from "./submitKey";
import type { DbConnection } from "./generated";
import { useT } from "./i18n";
import {
  ModalOverlay,
  ModalTitle,
  modalActionButtonStyle,
  modalActionsRowStyle,
  panelInputStyle,
  TONE_DANGER,
} from "./PanelUI";
import type { BodyKind } from "./targeting";
import { REDUCER_CALL_TIMEOUT_MS, withTimeout } from "./timeout";
import { FS, TEXT_DIM } from "./theme";

/**
 * Name one of your own bodies, or clear its name.
 *
 * Portalled and modal for the reasons `GiveBodyDialog` documents: a name does not fit the
 * ring's nine-column labels, and the ring unmounts as soon as a click lands outside it.
 * The caller mounts this only while a body is being renamed, so the input starts from the
 * body's current name every time it opens.
 */
export default function RenameBodyDialog({
  conn,
  kind,
  id,
  onClose,
}: {
  conn: DbConnection;
  kind: BodyKind;
  id: bigint;
  onClose: () => void;
}) {
  const t = useT();
  const [input, setInput] = useState(() => bodyNameOf(conn, kind, id) ?? "");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const save = async () => {
    const target = namedBody(kind, id);
    if (sending || !target) return;
    const check = validateBodyName(input);
    if (!check.ok) {
      setError(t("rename.error.length", MAX_BODY_NAME_LENGTH));
      return;
    }
    setSending(true);
    setError("");
    try {
      await withTimeout(
        conn.reducers.renameBody({ target, name: check.name ?? "" }),
        REDUCER_CALL_TIMEOUT_MS,
        "rename_body",
      );
      onClose();
    } catch (err) {
      const kindOfError = renameErrorKind(err instanceof Error ? err.message : String(err));
      setError(
        kindOfError === "taken" ? t("rename.error.taken")
          : kindOfError === "length" ? t("rename.error.length", MAX_BODY_NAME_LENGTH)
            : kindOfError === "verify" ? t("rename.error.verify")
              : t("rename.error.failed"),
      );
    } finally {
      setSending(false);
    }
  };

  return createPortal(
    <ModalOverlay onDismiss={onClose} zIndex={2000} width={320} testId="rename-dialog">
      <ModalTitle>{t("rename.title")}</ModalTitle>
      <input
        type="text"
        data-testid="rename-input"
        placeholder={t("rename.placeholder")}
        maxLength={MAX_BODY_NAME_LENGTH}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (isSubmitEnter(e)) void save();
        }}
        style={{ ...panelInputStyle, fontSize: FS.md, padding: "8px 10px" }}
        autoFocus
      />
      <div style={{ color: TEXT_DIM, fontSize: FS.xs, marginTop: 6 }}>
        {t("rename.hint", MAX_BODY_NAME_LENGTH)}
      </div>
      {error && (
        <div data-testid="rename-error" style={{ color: TONE_DANGER, fontSize: FS.xs, marginTop: 6 }}>
          {error}
        </div>
      )}
      <div style={modalActionsRowStyle}>
        <button onClick={onClose} disabled={sending} style={modalActionButtonStyle({ tone: "neutral", size: "lg" })}>
          <X size={15} />{t("common.cancel")}
        </button>
        <button
          data-testid="rename-save"
          onClick={() => void save()}
          disabled={sending}
          style={modalActionButtonStyle({ size: "lg" })}
        >
          <Check size={15} />{sending ? t("common.saving") : t("common.ok")}
        </button>
      </div>
    </ModalOverlay>,
    document.body,
  );
}
