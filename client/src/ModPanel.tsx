import { useEffect } from "react";
import { Identity } from "spacetimedb";
import { DbConnection } from "./generated";
import { useFmt, useT } from "./i18n";
import SidePanel from "./SidePanel";
import { reportOutcome, serverReason } from "./reportOutcome";
import { InlineLink, PanelBox, PanelEmpty, panelButtonStyle, SectionLabel } from "./PanelUI";
import { useDbChange } from "./useDbChange";
import { findPlayerByHex } from "./dbHelpers";
import { hexOf } from "./identityHex";
import { setModerationSubscription } from "./db";
import { groupReports, modKindKey, reportCategoryKey, takesDuration } from "./moderation";
import { MOD_BAN, MOD_DISMISS_REPORTS, MOD_MUTE } from "./balance.generated";
import { FS, TEXT_COLOR, TEXT_GHOST, TEXT_MUTED } from "./theme";

/** How many log entries the panel lists, newest first. */
const LOG_ROWS = 100;

interface Props {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onClose: () => void;
  onViewPlayer: (identity: string) => void;
}

/**
 * The public moderation log, and for moderators the proposals waiting for a second
 * moderator.
 */
export default function ModPanel({ conn, myIdentity, open, onClose, onViewPlayer }: Props) {
  const t = useT();
  const fmt = useFmt();
  useDbChange([conn.db.mod_action, conn.db.mod_proposal, conn.db.moderator, conn.db.player, conn.db.mod_report_inbox]);

  // `conn` is a dependency because a reconnect resets the slot under the open panel.
  useEffect(() => {
    setModerationSubscription(true);
    return () => setModerationSubscription(false);
  }, [conn]);

  const isMod = [...conn.db.moderator.iter()].some((m) => hexOf(m.identity) === myIdentity);
  const nameOf = (hex: string) => findPlayerByHex(conn, hex)?.username || `${hex.slice(0, 8)}...`;
  // Moderators are players; an actor with no player row is the owner acting directly.
  const actorName = (hex: string) => findPlayerByHex(conn, hex)?.username || t("mod.owner");

  const reportGroups = isMod
    ? groupReports([...conn.db.mod_report_inbox.iter()].filter((r) => hexOf(r.moderator) === myIdentity).map((r) => ({
        reportId: r.reportId,
        targetHex: hexOf(r.target),
        category: r.category,
        text: r.text,
        evidence: r.evidence,
        createdMs: Number(r.createdAt.toMillis()),
      })))
    : [];
  const dismiss = (targetHex: string) =>
    void reportOutcome(
      conn.reducers.modAct({
        kind: MOD_DISMISS_REPORTS,
        target: new Identity(targetHex),
        subjectId: 0n,
        durationMinutes: 0,
        reason: t("mod.dismissReason"),
      }),
      { fail: t("mod.failed"), failFor: serverReason },
    );

  const proposals = [...conn.db.mod_proposal.iter()].sort(
    (a, b) => Number(a.proposalId) - Number(b.proposalId),
  );
  const log = [...conn.db.mod_action.iter()]
    .sort((a, b) => Number(b.actionId) - Number(a.actionId))
    .slice(0, LOG_ROWS);

  // A function rather than a component: one defined here would be a new type on every render,
  // so its button would be replaced under the pointer and lose the click or the focus.
  const playerLink = (hex: string) => (
    <InlineLink data-user-content onClick={() => onViewPlayer(hex)} style={{ color: TEXT_COLOR }}>
      {nameOf(hex)}
    </InlineLink>
  );

  const what = (kind: number, durationMs: bigint) =>
    takesDuration(kind) && durationMs > 0n
      ? `${t(modKindKey(kind))} (${fmt.duration(Number(durationMs))})`
      : t(modKindKey(kind));

  return (
    <SidePanel title={t("panel.moderation")} open={open} onClose={onClose}>
      {isMod && (
        <>
          <SectionLabel>{t("mod.reports")}</SectionLabel>
          {reportGroups.length === 0 && <PanelEmpty>{t("mod.noReports")}</PanelEmpty>}
          {reportGroups.map((g) => (
            <PanelBox key={g.targetHex} data-testid="mod-report-group" style={{ padding: "6px 10px", fontSize: FS.xs }}>
              <div style={{ color: TEXT_COLOR }}>
                {playerLink(g.targetHex)}{" "}
                <span data-testid="mod-report-count" style={{ color: TEXT_MUTED }}>{t("mod.reportCount", g.reports.length)}</span>
              </div>
              <div style={{ color: TEXT_MUTED, fontSize: FS.xs }}>
                {fmt.list(g.categories.map((c) => t(reportCategoryKey(c))))} · {fmt.ago(g.newestMs)}
              </div>
              {g.reports.slice(0, 3).map((r) => (r.text || r.evidence) && (
                <div key={Number(r.reportId)} data-user-content style={{ color: TEXT_GHOST, fontSize: FS.xs, marginTop: 2 }}>
                  {r.evidence && <div data-testid="mod-report-evidence">&ldquo;{r.evidence}&rdquo;</div>}
                  {r.text && <div>{r.text}</div>}
                </div>
              ))}
              <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                <button onClick={() => onViewPlayer(g.targetHex)} style={panelButtonStyle({ size: "sm" })}>{t("mod.openCard")}</button>
                <button data-testid="mod-report-dismiss" onClick={() => dismiss(g.targetHex)} style={panelButtonStyle({ tone: "neutral", size: "sm" })}>{t("mod.dismiss")}</button>
              </div>
            </PanelBox>
          ))}
          <div style={{ height: 12 }} />
          <SectionLabel>{t("mod.proposals")}</SectionLabel>
          {proposals.length === 0 && <PanelEmpty>{t("mod.noProposals")}</PanelEmpty>}
          {proposals.map((p) => {
            const proposer = hexOf(p.proposer);
            const mine = proposer === myIdentity;
            return (
              <PanelBox key={Number(p.proposalId)} data-testid="mod-proposal" style={{ padding: "6px 10px", fontSize: FS.xs }}>
                <div style={{ color: TEXT_COLOR }}>
                  {what(p.kind, p.durationMs)}: {playerLink(hexOf(p.target))}
                </div>
                <div data-user-content style={{ color: TEXT_MUTED, fontSize: FS.xs }}>{p.reason}</div>
                <div style={{ color: TEXT_GHOST, fontSize: FS.xs, marginBottom: 4 }}>
                  {t("mod.proposedBy", actorName(proposer))} · {fmt.ago(Number(p.createdAt.toMillis()))}
                </div>
                {mine ? (
                  <button
                    data-testid="mod-withdraw"
                    onClick={() => void reportOutcome(conn.reducers.modWithdraw({ proposalId: p.proposalId }), { fail: t("mod.failed") })}
                    style={panelButtonStyle({ tone: "neutral", size: "sm" })}
                  >{t("mod.withdraw")}</button>
                ) : (
                  <button
                    data-testid="mod-approve"
                    onClick={() => void reportOutcome(conn.reducers.modApprove({ proposalId: p.proposalId }), {
                      ok: t("mod.done"),
                      fail: t("mod.failed"),
                      failFor: serverReason,
                    })}
                    style={panelButtonStyle({ tone: p.kind === MOD_BAN || p.kind === MOD_MUTE ? "cyan" : "danger", size: "sm" })}
                  >{t("mod.approve")}</button>
                )}
              </PanelBox>
            );
          })}
          <div style={{ height: 12 }} />
        </>
      )}
      <SectionLabel>{t("mod.log")}</SectionLabel>
      {log.length === 0 && <PanelEmpty>{t("mod.noLog")}</PanelEmpty>}
      <div style={{ display: "flex", flexDirection: "column", gap: 4, overflowY: "auto" }}>
        {log.map((a) => {
          const cosigner = hexOf(a.cosigner);
          const solo = /^0+$/.test(cosigner);
          return (
            <PanelBox key={Number(a.actionId)} data-testid="mod-log-row" style={{ padding: "6px 10px", fontSize: FS.xs }}>
              <div style={{ color: TEXT_COLOR }}>
                {what(a.kind, a.durationMs)}: {playerLink(hexOf(a.target))}
              </div>
              {a.reason && <div data-user-content style={{ color: TEXT_MUTED, fontSize: FS.xs }}>{a.reason}</div>}
              <div style={{ color: TEXT_GHOST, fontSize: FS.xs }}>
                {solo ? t("mod.by", actorName(hexOf(a.actor))) : t("mod.byTwo", actorName(hexOf(a.actor)), actorName(cosigner))}
                {" · "}{fmt.ago(Number(a.at.toMillis()))}
              </div>
            </PanelBox>
          );
        })}
      </div>
    </SidePanel>
  );
}
