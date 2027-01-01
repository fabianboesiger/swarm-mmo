import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { DbConnection } from "./generated";
import { useFmt, useT } from "./i18n";
import SidePanel from "./SidePanel";
import ConfirmDialog from "./ConfirmDialog";
import { reportOutcome } from "./reportOutcome";
import { hueToColor, MAX_CLAN_MEMBERS, sunEnergyPerTick } from "./constants";
import { useColourVision } from "./colourVision";
import { panelButtonStyle, TONE_DANGER, TONE_SUCCESS } from "./PanelUI";
import { useDbChange } from "./useDbChange";
import { findPlayerByHex, getMyClan, isVerifiedHex, planetAndSunCountOf } from "./dbHelpers";
import { clanIsFull } from "./gameLogic";
import { refusedJoinForAttackInFlight } from "./nap";
import { CLAN_ROLE_LEADER } from "./balance.generated";
import { hexOf } from "./identityHex";
import { updateViewedPlayerScoreSubscription } from "./db";
import ModerationSection from "./ModerationSection";
import ModBadge from "./ModBadge";
import ReportDialog from "./ReportDialog";
import { serverNow } from "./serverClock";
import { useSanction } from "./useSanction";
import { ACCENT, FS, TEXT_GHOST, TEXT_MUTED, TEXT_STRONG } from "./theme";

interface Props {
  conn: DbConnection;
  myIdentity: string;
  viewedIdentity: string | null;
  open: boolean;
  onClose: () => void;
  onFocusMap: (identity: string) => void;
}

export default function PlayerPanel({ conn, myIdentity, viewedIdentity, open, onClose, onFocusMap }: Props) {
  const t = useT();
  const fmt = useFmt();
  const colourMode = useColourVision();
  const [confirmKick, setConfirmKick] = useState(false);
  const [reporting, setReporting] = useState(false);
  // Previously this registered its own row callbacks and called setState straight
  // from `player.onUpdate`, which the server rewrote on its tick, so the panel
  // re-rendered once per row update — the only unthrottled DB-to-render path in the
  // app. `useDbChange` coalesces the same events into one render per 200 ms. It also
  // registers update callbacks for the clan tables, which the hand-rolled version
  // never did (while still removing `player.removeOnUpdate`). `player_score` carries
  // totalEnergy/planetCount/sunCount now (see `write_planet_count` in lib.rs).
  useDbChange([
    conn.db.player,
    conn.db.player_score,
    conn.db.clan2,
    conn.db.clan_member2,
    conn.db.clan_invite2,
    conn.db.moderator,
    conn.db.mod_report,
  ]);
  const sanction = useSanction(conn, viewedIdentity ?? "");

  // planetCount/sunCount live on player_score now, subscribed only by its owner
  // permanently (see the phase-2 set in db.ts) — so viewing anyone else needs its own
  // subscription, held only while this panel is showing them. `conn` is a dependency because
  // a reconnect resets the slot under the open panel.
  useEffect(() => {
    updateViewedPlayerScoreSubscription(viewedIdentity);
    return () => updateViewedPlayerScoreSubscription(null);
  }, [viewedIdentity, conn]);

  if (!viewedIdentity) return null;

  const player = findPlayerByHex(conn, viewedIdentity);

  if (!player) return null;

  const isMe = viewedIdentity === myIdentity;
  const isModerator = (hex: string) => [...conn.db.moderator.iter()].some((m) => hexOf(m.identity) === hex);
  const viewedIsMod = isModerator(viewedIdentity);
  const iAmMod = isModerator(myIdentity);
  const username = player.username || t("player.guest");
  const { planetCount } = planetAndSunCountOf(conn, viewedIdentity, player);

  // My clan info
  const mine = getMyClan(conn, myIdentity);
  const myClan = mine?.clan ?? null;
  // Owner (Clan.leader) — the only one who can kick / manage roles.
  const isOwner = (myClan ? hexOf(myClan.leader) : null) === myIdentity;
  // Manager = owner OR an elected leader. Mirrors the server's
  // `is_clan_manager`, which gates invites/withdrawals. Kick stays owner-only.
  const isManager = isOwner || mine?.membership.role === CLAN_ROLE_LEADER;
  const clanFull =
    myClan !== null &&
    clanIsFull([...conn.db.clan_member2.iter()].filter((m) => m.clanId === myClan.clanId).length);

  // Viewed player's clan info
  const viewedClan = getMyClan(conn, viewedIdentity)?.clan ?? null;

  const inSameClan = myClan && viewedClan && Number(myClan.clanId) === Number(viewedClan.clanId);

  // Pending invite from my clan to this player
  const pendingInvite = myClan
    ? [...conn.db.clan_invite2.iter()].find(
        (inv) => Number(inv.clanId) === Number(myClan.clanId) && hexOf(inv.toPlayer) === viewedIdentity
      )
    : null;

  // Pending invite from their clan to me
  const incomingInvite = viewedClan
    ? [...conn.db.clan_invite2.iter()].find(
        (inv) => Number(inv.clanId) === Number(viewedClan.clanId) && hexOf(inv.toPlayer) === myIdentity
      )
    : null;

  const handleInvite = () => {
    void reportOutcome(conn.reducers.inviteToClan({ targetHex: viewedIdentity }), { fail: t("fail.clanInvite") });
  };

  const handleWithdrawInvite = () => {
    if (pendingInvite) {
      void reportOutcome(conn.reducers.withdrawClanInvite({ inviteId: pendingInvite.inviteId }), {
        fail: t("fail.clanWithdraw"),
      });
    }
  };

  const handleKick = () => {
    void reportOutcome(conn.reducers.kickFromClan({ targetHex: viewedIdentity }), { fail: t("fail.clanKick") });
    setConfirmKick(false);
  };

  const handleAcceptInvite = () => {
    if (incomingInvite) {
      void reportOutcome(conn.reducers.acceptClanInvite({ inviteId: incomingInvite.inviteId }), {
        fail: t("fail.clanJoin", MAX_CLAN_MEMBERS),
        failFor: (err) => (refusedJoinForAttackInFlight(err) ? t("fail.clanJoinPactFlight") : undefined),
      });
    }
  };

  const handleRejectInvite = () => {
    if (incomingInvite) {
      void reportOutcome(conn.reducers.rejectClanInvite({ inviteId: incomingInvite.inviteId }), {
        fail: t("fail.clanDecline"),
      });
    }
  };

  return (
    <SidePanel title={t("panel.player")} open={open} onClose={onClose}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
        <div
          style={{
            width: 12,
            height: 12,
            borderRadius: "50%",
            background: hueToColor(player.color, colourMode),
            flexShrink: 0,
          }}
        />
        <div data-user-content style={{ color: TEXT_STRONG, fontSize: FS.md, fontWeight: 600 }}>{username}</div>
        {viewedIsMod && <ModBadge />}
      </div>

      {sanction.banned && (
        <div data-testid="player-banned" style={{ color: TONE_DANGER, fontSize: FS.sm }}>
          {sanction.permanent ? t("player.removed") : t("player.bannedFor", fmt.duration(Math.max(0, sanction.banUntil - serverNow())))}
        </div>
      )}
      {sanction.muted && (
        <div data-testid="player-muted" style={{ color: TEXT_MUTED, fontSize: FS.sm }}>
          {t("player.mutedFor", fmt.duration(Math.max(0, sanction.muteUntil - serverNow())))}
        </div>
      )}

      {viewedClan && (
        <div style={{ color: TEXT_MUTED, fontSize: FS.sm, display: "flex", alignItems: "center", gap: 4 }}>
          <Users size={12} color={TEXT_MUTED} />
          <span data-user-content>{viewedClan.name}</span>
        </div>
      )}

      <div style={{ color: TEXT_MUTED, fontSize: FS.sm }}>
        {t("player.planetsCount", planetCount)}
      </div>

      {player.collapseCount > 0 && (
        <div style={{ color: TEXT_MUTED, fontSize: FS.sm }}>
          {t("player.galaxiesCollapsed", player.collapseCount)}
          <span style={{ color: TEXT_GHOST }}>
            {" "}({t("player.energyPerSunPerMin", sunEnergyPerTick(player.collapseCount))})
          </span>
        </div>
      )}

      <button
        // The caller closes the panel on a phone, where it covers what the camera just
        // centred on, and leaves it open on desktop: the rule every jump to the map follows.
        onClick={() => onFocusMap(viewedIdentity)}
        style={panelButtonStyle({ size: "lg", block: true })}
      >{t("player.focusOnMap")}</button>

      {!isMe && (
        // The table holds only my own reports (and everyone's for a moderator, so the
        // reporter check matters).
        [...conn.db.mod_report.iter()].some(
          (r) => hexOf(r.target) === viewedIdentity && hexOf(r.reporter) === myIdentity,
        ) ? (
          <div data-testid="player-reported" style={{ color: TEXT_MUTED, fontSize: FS.xs }}>{t("report.already")}</div>
        ) : (
          <button
            data-testid="player-report"
            onClick={() => setReporting(true)}
            style={panelButtonStyle({ tone: "neutral", size: "md", block: true })}
          >{t("report.button")}</button>
        )
      )}
      <ReportDialog
        conn={conn}
        targetHex={reporting ? viewedIdentity : null}
        targetName={username}
        onClose={() => setReporting(false)}
      />

      {!isMe && (
        <>
          {/* Same clan — show status + kick button for leader */}
          {inSameClan && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ color: TONE_SUCCESS, fontSize: FS.sm, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
                <Users size={14} color={TONE_SUCCESS} />{t("player.clanMember")}</div>
              {isOwner && (
                <button
                  onClick={() => setConfirmKick(true)}
                  style={panelButtonStyle({ tone: "danger", size: "lg", block: true })}
                >{t("player.kickFromClan")}</button>
              )}
            </div>
          )}

          {/* Not in same clan + I can manage the clan + they're not in any clan +
              they're verified (a guest can't be invited): invite */}
          {!inSameClan && isManager && !viewedClan && !pendingInvite && (
            isVerifiedHex(conn, viewedIdentity) && !clanFull ? (
              <button onClick={handleInvite} style={panelButtonStyle({ size: "lg", block: true })}>{t("player.inviteToClan")}</button>
            ) : (
              // Said rather than hidden, the same reasons the clan panel's invite form gives.
              <div style={{ color: TEXT_MUTED, fontSize: FS.xs }}>
                {clanFull ? t("clan.full", MAX_CLAN_MEMBERS) : t("clan.error.playerNotVerified")}
              </div>
            )
          )}

          {/* Pending invite from my clan — only a manager can withdraw it */}
          {!inSameClan && isManager && pendingInvite && (
            <button
              onClick={handleWithdrawInvite}
              style={panelButtonStyle({ tone: "danger", size: "lg", block: true })}
            >{t("player.cancelInvite")}</button>
          )}

          {/* Incoming invite from their clan */}
          {incomingInvite && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ color: ACCENT, fontSize: FS.sm }}>
                {t("player.invitedYouToJoin", viewedClan?.name || null)}
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  onClick={handleAcceptInvite}
                  style={{ ...panelButtonStyle({ tone: "success", size: "lg" }), flex: 1 }}
                >{t("clan.join")}</button>
                <button
                  onClick={handleRejectInvite}
                  style={{ ...panelButtonStyle({ tone: "danger", size: "lg" }), flex: 1 }}
                >{t("clan.decline")}</button>
              </div>
            </div>
          )}
        </>
      )}

      {!isMe && iAmMod && !viewedIsMod && (
        <ModerationSection
          conn={conn}
          targetHex={viewedIdentity}
          targetName={username}
          status={sanction}
          isOwner={false}
        />
      )}

      <ConfirmDialog
        open={confirmKick}
        title={t("confirm.kickTitle", username)}
        detail={t("confirm.kickDetail")}
        confirmLabel={t("clan.kick")}
        onConfirm={handleKick}
        onCancel={() => setConfirmKick(false)}
      />
    </SidePanel>
  );
}
