import { useState } from "react";
import { createPortal } from "react-dom";
import { Identity } from "spacetimedb";
import { DbConnection } from "./generated";
import { useT } from "./i18n";
import { reportOutcome, serverReason } from "./reportOutcome";
import {
  ModalOverlay,
  ModalTitle,
  modalActionButtonStyle,
  modalActionsRowStyle,
  panelInputStyle,
} from "./PanelUI";
import { REPORT_CATEGORIES, reportCategoryKey } from "./moderation";
import { MOD_REASON_MAX_LENGTH, REPORT_CHAT } from "./balance.generated";
import { FS, TEXT_MUTED } from "./theme";

interface Props {
  conn: DbConnection;
  /** The reported player, or null while closed. */
  targetHex: string | null;
  targetName: string;
  /** A global chat message to attach as evidence; 0n for a report from the player card. */
  chatMessageId?: bigint;
  onClose: () => void;
}

/** Report a player to the moderators: a category and an optional note. */
export default function ReportDialog(props: Props) {
  if (!props.targetHex) return null;
  // Keyed so each report starts from a fresh form.
  return <ReportForm key={`${props.targetHex}:${props.chatMessageId ?? 0n}`} {...props} targetHex={props.targetHex} />;
}

function ReportForm({ conn, targetHex, targetName, chatMessageId = 0n, onClose }: Props & { targetHex: string }) {
  const t = useT();
  const [category, setCategory] = useState<number>(chatMessageId ? REPORT_CHAT : REPORT_CATEGORIES[0]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true);
    const sent = await reportOutcome(
      conn.reducers.reportPlayer({
        target: new Identity(targetHex),
        category,
        chatMessageId,
        text: text.trim(),
      }),
      {
        ok: t("report.sent"),
        fail: t("report.failed"),
        failFor: serverReason,
      },
    );
    setBusy(false);
    // A refused report keeps the form, and the text typed into it, for another try.
    if (sent) onClose();
  };

  return createPortal(
    <ModalOverlay onDismiss={() => { if (!busy) onClose(); }} zIndex={2000} width={340} testId="report-dialog">
      <ModalTitle>{t("report.title", targetName)}</ModalTitle>
      <div style={{ color: TEXT_MUTED, fontSize: FS.xs, lineHeight: 1.45 }}>{t("report.detail")}</div>
      <select
        data-testid="report-category"
        aria-label={t("report.category")}
        value={category}
        onChange={(e) => setCategory(Number(e.target.value))}
        style={{ ...panelInputStyle, fontSize: FS.sm, padding: "6px 8px" }}
      >
        {REPORT_CATEGORIES.map((c) => <option key={c} value={c}>{t(reportCategoryKey(c))}</option>)}
      </select>
      <textarea
        data-testid="report-text"
        aria-label={t("report.text")}
        placeholder={t("report.text")}
        value={text}
        maxLength={MOD_REASON_MAX_LENGTH}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        style={{ ...panelInputStyle, fontSize: FS.sm, padding: "6px 8px", resize: "vertical" }}
      />
      <div style={modalActionsRowStyle}>
        <button onClick={onClose} disabled={busy} style={modalActionButtonStyle({ tone: "neutral", size: "lg" })}>
          {t("common.cancel")}
        </button>
        <button
          data-testid="report-send"
          onClick={() => void send()}
          disabled={busy}
          style={modalActionButtonStyle({ tone: "danger", size: "lg" })}
        >{t("report.send")}</button>
      </div>
    </ModalOverlay>,
    document.body,
  );
}
