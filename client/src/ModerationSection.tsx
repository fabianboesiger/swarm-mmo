import { useState } from "react";
import { Identity } from "spacetimedb";
import { DbConnection } from "./generated";
import { useFmt, useT } from "./i18n";
import ConfirmDialog from "./ConfirmDialog";
import { reportOutcome, serverReason } from "./reportOutcome";
import { showToast } from "./toast";
import { panelButtonStyle, panelInputStyle, SectionLabel } from "./PanelUI";
import {
  cardActions,
  DURATION_CHOICES_MIN,
  isNeedsCosign,
  liftingBinding,
  modKindKey,
  needsSecondModerator,
  type SanctionStatus,
  takesDuration,
} from "./moderation";
import { MOD_REASON_MAX_LENGTH, MOD_REMOVE, MOD_RESET_AUTOMATIONS } from "./balance.generated";
import { FS, TEXT_MUTED } from "./theme";

interface Props {
  conn: DbConnection;
  targetHex: string;
  targetName: string;
  status: SanctionStatus;
  /** The owner never needs a second moderator. */
  isOwner: boolean;
}

/**
 * The moderator's tools on a player card: pick an action, a duration where it takes one,
 * and a reason. An action past what one moderator may do alone is sent as a proposal.
 */
export default function ModerationSection({ conn, targetHex, targetName, status, isOwner }: Props) {
  const t = useT();
  const fmt = useFmt();
  const actions = cardActions(status);
  const [kind, setKind] = useState<number>(actions[0]);
  const [duration, setDuration] = useState<number>(DURATION_CHOICES_MIN[0]);
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  // The offered set changes as sanctions land; keep the selection valid.
  const current = actions.includes(kind) ? kind : actions[0];
  const minutes = takesDuration(current) ? duration : 0;
  const propose = !isOwner && needsSecondModerator(current, minutes, liftingBinding(current, status));
  const severe = current === MOD_REMOVE || current === MOD_RESET_AUTOMATIONS;

  const args = () => ({
    kind: current,
    target: new Identity(targetHex),
    subjectId: 0n,
    durationMinutes: minutes,
    reason: reason.trim(),
  });

  const refused = { fail: t("mod.failed"), failFor: serverReason };
  const sendProposal = () =>
    reportOutcome(conn.reducers.modPropose(args()), {
      ok: t("mod.proposed"),
      ...refused,
      onOk: () => setReason(""),
    });

  const submit = async () => {
    setBusy(true);
    try {
      if (propose) {
        await sendProposal();
        return;
      }
      // Over the daily cap the server wants a second moderator for this one, which is a
      // proposal to send rather than a refusal to report.
      let needsCosign = false;
      const act = conn.reducers.modAct(args()).then(
        () => showToast(t("mod.done")),
        (err) => {
          if (!isNeedsCosign(err)) throw err;
          needsCosign = true;
        },
      );
      const settled = await reportOutcome(act, refused);
      if (needsCosign) await sendProposal();
      else if (settled) setReason("");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  const canSubmit = reason.trim().length > 0 && !busy;

  return (
    <div data-testid="mod-section" style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
      <SectionLabel>{t("mod.section")}</SectionLabel>
      <select
        data-testid="mod-action"
        aria-label={t("mod.action")}
        value={current}
        onChange={(e) => setKind(Number(e.target.value))}
        style={{ ...panelInputStyle, fontSize: FS.sm, padding: "6px 8px" }}
      >
        {actions.map((k) => <option key={k} value={k}>{t(modKindKey(k))}</option>)}
      </select>
      {takesDuration(current) && (
        <select
          data-testid="mod-duration"
          aria-label={t("mod.duration")}
          value={duration}
          onChange={(e) => setDuration(Number(e.target.value))}
          style={{ ...panelInputStyle, fontSize: FS.sm, padding: "6px 8px" }}
        >
          {DURATION_CHOICES_MIN.map((m) => <option key={m} value={m}>{fmt.duration(m * 60_000)}</option>)}
        </select>
      )}
      <textarea
        data-testid="mod-reason"
        aria-label={t("mod.reason")}
        placeholder={t("mod.reason")}
        value={reason}
        maxLength={MOD_REASON_MAX_LENGTH}
        onChange={(e) => setReason(e.target.value)}
        rows={2}
        style={{ ...panelInputStyle, fontSize: FS.sm, padding: "6px 8px", resize: "vertical" }}
      />
      {propose && (
        <div style={{ color: TEXT_MUTED, fontSize: FS.xs }}>{t("mod.needsSecond")}</div>
      )}
      <button
        data-testid="mod-submit"
        disabled={!canSubmit}
        onClick={() => (severe ? setConfirming(true) : void submit())}
        style={panelButtonStyle({ tone: severe ? "danger" : "cyan", size: "lg", block: true, enabled: canSubmit })}
      >{propose ? t("mod.propose") : t("mod.apply")}</button>
      <ConfirmDialog
        open={confirming}
        busy={busy}
        title={`${t(modKindKey(current))}: ${targetName}`}
        detail={current === MOD_REMOVE ? t("mod.removeDetail") : t("mod.resetAutomationsDetail")}
        confirmLabel={propose ? t("mod.propose") : t("mod.apply")}
        onConfirm={() => void submit()}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}
