import { useEffect } from "react";
import { DbConnection } from "./generated";
import { useT } from "./i18n";
import SidePanel from "./SidePanel";
import { CYAN, hueToColor, sunEnergyPerTick } from "./constants";
import { useColourVision } from "./colourVision";
import {
  panelButtonStyle,
  TEXT_GHOST,
  TEXT_MUTED,
  TEXT_STRONG,
  TONE_SUCCESS,
} from "./PanelUI";
import { useDbChange } from "./useDbChange";
import { findPlayerByHex, isVerifiedHex, planetAndSunCountOf } from "./dbHelpers";
import { hexOf } from "./identityHex";
import { updateViewedPlayerScoreSubscription } from "./db";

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
  const colourMode = useColourVision();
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
  ]);

  // planetCount/sunCount live on player_score now, subscribed only by its owner
  // permanently (see the phase-2 set in db.ts) — so viewing anyone else needs its own
  // subscription, held only while this panel is showing them.
  useEffect(() => {
    updateViewedPlayerScoreSubscription(viewedIdentity);
    return () => updateViewedPlayerScoreSubscription(null);
  }, [viewedIdentity]);

  if (!viewedIdentity) return null;

  const player = findPlayerByHex(conn, viewedIdentity);

  if (!player) return null;

  const isMe = viewedIdentity === myIdentity;
  const username = player.username || t("player.guest");
  const { planetCount } = planetAndSunCountOf(conn, viewedIdentity, player);

  // My clan info
  const myMembership = [...conn.db.clan_member2.iter()].find(
    (m) => hexOf(m.playerId) === myIdentity
  );
  const myClan = myMembership
    ? [...conn.db.clan2.iter()].find((c) => Number(c.clanId) === Number(myMembership.clanId))
    : null;
  // Owner (Clan.leader) — the only one who can kick / manage roles.
  const isOwner = (myClan ? hexOf(myClan.leader) : null) === myIdentity;
  // Manager = owner OR an elected leader (role 1). Mirrors the server's
  // `is_clan_manager`, which gates invites/withdrawals. Kick stays owner-only.
  const isManager = isOwner || (myMembership?.role ?? 0) === 1;

  // Viewed player's clan info
  const viewedMembership = [...conn.db.clan_member2.iter()].find(
    (m) => hexOf(m.playerId) === viewedIdentity
  );
  const viewedClan = viewedMembership
    ? [...conn.db.clan2.iter()].find((c) => Number(c.clanId) === Number(viewedMembership.clanId))
    : null;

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
    conn.reducers.inviteToClan({ targetHex: viewedIdentity });
  };

  const handleWithdrawInvite = () => {
    if (pendingInvite) {
      conn.reducers.withdrawClanInvite({ inviteId: pendingInvite.inviteId });
    }
  };

  const handleKick = () => {
    conn.reducers.kickFromClan({ targetHex: viewedIdentity });
  };

  const handleAcceptInvite = () => {
    if (incomingInvite) {
      conn.reducers.acceptClanInvite({ inviteId: incomingInvite.inviteId });
    }
  };

  const handleRejectInvite = () => {
    if (incomingInvite) {
      conn.reducers.rejectClanInvite({ inviteId: incomingInvite.inviteId });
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
        <div data-user-content style={{ color: TEXT_STRONG, fontSize: "0.95rem", fontWeight: 600 }}>{username}</div>
      </div>

      {viewedClan && (
        <div style={{ color: TEXT_MUTED, fontSize: "0.8rem", display: "flex", alignItems: "center", gap: 4 }}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={TEXT_MUTED} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span data-user-content>{viewedClan.name}</span>
        </div>
      )}

      <div style={{ color: TEXT_MUTED, fontSize: "0.8rem" }}>
        {t("player.planetsCount", planetCount)}
      </div>

      {player.collapseCount > 0 && (
        <div style={{ color: TEXT_MUTED, fontSize: "0.8rem" }}>
          {t("player.galaxiesCollapsed", player.collapseCount)}
          <span style={{ color: TEXT_GHOST }}>
            {" "}({t("player.energyPerSunPerMin", sunEnergyPerTick(player.collapseCount))})
          </span>
        </div>
      )}

      <button
        onClick={() => {
          onFocusMap(viewedIdentity);
          onClose();
        }}
        style={panelButtonStyle({ size: "lg", block: true })}
      >{t("player.focusOnMap")}</button>

      {!isMe && (
        <>
          {/* Same clan — show status + kick button for leader */}
          {inSameClan && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ color: TONE_SUCCESS, fontSize: "0.8rem", fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={TONE_SUCCESS} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 21v-2a4 4 0 0 0-3-3.87" /><path d="M7 21v-2a4 4 0 0 1 3-3.87" /><circle cx="12" cy="7" r="4" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>{t("player.clanMember")}</div>
              {isOwner && (
                <button
                  onClick={handleKick}
                  style={panelButtonStyle({ tone: "danger", size: "lg", block: true })}
                >{t("player.kickFromClan")}</button>
              )}
            </div>
          )}

          {/* Not in same clan + I can manage the clan + they're not in any clan +
              they're verified (a guest can't be invited): invite */}
          {!inSameClan && isManager && !viewedClan && !pendingInvite && isVerifiedHex(conn, viewedIdentity) && (
            <button onClick={handleInvite} style={panelButtonStyle({ size: "lg", block: true })}>{t("player.inviteToClan")}</button>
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
              <div style={{ color: CYAN, fontSize: "0.8rem" }}>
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

    </SidePanel>
  );
}
