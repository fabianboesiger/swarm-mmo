import { useMemo, useState } from "react";
import { useT, useFmt } from "./i18n";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import { CYAN, hueToColor, MAX_CLAN_MEMBERS, MAX_CLAN_NAME_LENGTH } from "./constants";
import { useColourVision } from "./colourVision";
import { CLAN_ROLE_LEADER } from "./balance.generated";
import {
  PanelBox,
  SectionLabel,
  PANEL_ROW_ACTIVE,
  panelButtonStyle,
  panelInputStyle,
  TEXT_GHOST,
  TEXT_MUTED,
  TEXT_STRONG,
  TONE_DANGER,
  TONE_GOLD,
  TONE_INFO,
} from "./PanelUI";
import { useDbChange } from "./useDbChange";
import { getMyClan, isVerifiedHex } from "./dbHelpers";
import { hexOf } from "./identityHex";

interface Props {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onClose: () => void;
  onViewPlayer: (identity: string) => void;
}

export default function ClanPanel({ conn, myIdentity, open, onClose, onViewPlayer }: Props) {
  const t = useT();
  const colourMode = useColourVision();
  const f = useFmt();
  const [clanName, setClanName] = useState("");
  const [inviteUsername, setInviteUsername] = useState("");
  const [error, setError] = useState("");
  const dbVersion = useDbChange([conn.db.clan2, conn.db.clan_member2, conn.db.clan_invite2, conn.db.player]);

  const myClanInfo = useMemo(
    () => getMyClan(conn, myIdentity),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conn, myIdentity, dbVersion]
  );
  const myMembership = myClanInfo?.membership;
  const myClan = myClanInfo?.clan ?? null;
  const isVerified = isVerifiedHex(conn, myIdentity);

  const isOwner = (myClan ? hexOf(myClan.leader) : null) === myIdentity;
  const myRole = myMembership?.role ?? 0;
  // Owners and elected leaders can invite, withdraw invites, and buy upgrades.
  const isManager = isOwner || myRole === CLAN_ROLE_LEADER;

  // Pending invites for me
  const pendingInvites = useMemo(
    () => [...conn.db.clan_invite2.iter()].filter((inv) => hexOf(inv.toPlayer) === myIdentity),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conn, myIdentity, dbVersion]
  );

  // Resolved member rows for my clan (player lookup done once instead of per-row).
  const clanMembers = useMemo(() => {
    if (!myClan) return [];
    const playerByHex = new Map<string, { username: string; color: number }>();
    for (const p of conn.db.player.iter()) {
      playerByHex.set(hexOf(p.identity), { username: p.username || t("player.guest"), color: p.color });
    }
    const leaderHex = hexOf(myClan.leader);
    return [...conn.db.clan_member2.iter()]
      .filter((m) => Number(m.clanId) === Number(myClan.clanId))
      .map((m) => {
        const hex = hexOf(m.playerId);
        const player = playerByHex.get(hex);
        return {
          memberId: Number(m.memberId),
          playerIdHex: hex,
          username: player?.username ?? t("player.guest"),
          color: player?.color ?? null,
          isMemberOwner: hex === leaderHex,
          isMemberLeader: m.role === CLAN_ROLE_LEADER,
          isMe: hex === myIdentity,
        };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn, myClan, myIdentity, dbVersion]);

  const handleCreate = () => {
    setError("");
    if (!clanName.trim()) {
      setError(t("clan.error.emptyName"));
      return;
    }
    conn.reducers.createClan({ name: clanName.trim() });
    setClanName("");
  };

  const handleLeave = () => {
    conn.reducers.leaveClan({});
  };

  const handleDisband = () => {
    conn.reducers.disbandClan({});
  };

  const handleAcceptInvite = (inviteId: bigint) => {
    conn.reducers.acceptClanInvite({ inviteId });
  };

  const handleRejectInvite = (inviteId: bigint) => {
    conn.reducers.rejectClanInvite({ inviteId });
  };

  const handleInviteByUsername = () => {
    setError("");
    const trimmed = inviteUsername.trim();
    if (!trimmed) return;
    const target = [...conn.db.player.iter()].find(
      (p) => p.username.toLowerCase() === trimmed.toLowerCase()
    );
    if (!target) {
      setError(t("clan.error.playerNotFound"));
      return;
    }
    if (!target.verified) {
      setError(t("clan.error.playerNotVerified"));
      return;
    }
    conn.reducers.inviteToClan({ targetHex: hexOf(target.identity) });
    setInviteUsername("");
  };

  const handleWithdrawInvite = (inviteId: bigint) => {
    conn.reducers.withdrawClanInvite({ inviteId });
  };

  // Outgoing invites from my clan
  const outgoingInvites = myClan
    ? [...conn.db.clan_invite2.iter()].filter(
        (inv) => Number(inv.clanId) === Number(myClan.clanId)
      )
    : [];

  return (
    <SidePanel title={t("panel.clan")} open={open} onClose={onClose}>
      {/* Pending invites. A guest can never hold one — invites require the target to
          be verified, and the guest-clan purge migration removes any that predate the
          gate — so this only ever renders for a verified account. */}
      {isVerified && pendingInvites.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <SectionLabel>{t("clan.pendingInvites")}</SectionLabel>
          {pendingInvites.map((inv) => {
            const clan = [...conn.db.clan2.iter()].find(
              (c) => Number(c.clanId) === Number(inv.clanId)
            );
            return (
              <PanelBox key={Number(inv.inviteId)} style={{ marginBottom: 8, padding: "6px 8px" }}>
                <div style={{ color: TEXT_STRONG, fontSize: "0.82rem", marginBottom: 4 }}>
                  {clan?.name || t("clan.unknownClan")}
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    onClick={() => handleAcceptInvite(inv.inviteId)}
                    style={{ ...panelButtonStyle({ tone: "success" }), flex: 1 }}
                  >
                    {t("clan.join")}
                  </button>
                  <button
                    onClick={() => handleRejectInvite(inv.inviteId)}
                    style={{ ...panelButtonStyle({ tone: "danger" }), flex: 1 }}
                  >
                    {t("clan.decline")}
                  </button>
                </div>
              </PanelBox>
            );
          })}
        </div>
      )}

      {/* No clan — create form, or a guest's reason it is hidden */}
      {!myClan && !isVerified && (
        <PanelBox style={{ color: TEXT_MUTED, fontSize: "0.8rem", padding: "8px 10px" }}>
          {t("clan.verifyToJoin")}
        </PanelBox>
      )}
      {!myClan && isVerified && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ color: TEXT_MUTED, fontSize: "0.8rem" }}>{t("clan.notInAClan")}</div>
          <input
            type="text"
            value={clanName}
            onChange={(e) => setClanName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleCreate()}
            placeholder={t("clan.namePlaceholder")}
            maxLength={MAX_CLAN_NAME_LENGTH}
            style={{ ...panelInputStyle, fontSize: "0.8rem", padding: "7px 10px" }}
          />
          {error && <div style={{ color: TONE_DANGER, fontSize: "0.75rem" }}>{error}</div>}
          <button onClick={handleCreate} style={panelButtonStyle({ size: "lg", block: true })}>
            {t("clan.create")}
          </button>
        </div>
      )}

      {/* In a clan — show info */}
      {myClan && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div data-user-content style={{ color: CYAN, fontSize: "1rem", fontWeight: 700 }}>{myClan.name}</div>
            {isOwner ? (
              <span style={{ color: TONE_GOLD, fontSize: "0.7rem", fontWeight: 600 }}>{t("clan.badgeOwner")}</span>
            ) : myRole === CLAN_ROLE_LEADER ? (
              <span style={{ color: TONE_INFO, fontSize: "0.7rem", fontWeight: 600 }}>{t("clan.badgeLeader")}</span>
            ) : null}
          </div>

          {/* Member list */}
          <SectionLabel style={{ marginBottom: 0 }}>{t("clan.members")}{" "}
            <span style={{ color: TEXT_GHOST }}>({f.n(clanMembers.length)}/{f.n(MAX_CLAN_MEMBERS)})</span>
          </SectionLabel>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {clanMembers.map((m) => {
                const isMemberOwner = m.isMemberOwner;
                const isMemberLeader = m.isMemberLeader;
                const isMe = m.isMe;
                return (
                  <div
                    key={m.memberId}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "4px 6px",
                      borderRadius: 3,
                      background: isMe ? PANEL_ROW_ACTIVE : "transparent",
                    }}
                  >
                    <div
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: m.color !== null ? hueToColor(m.color, colourMode) : "#555",
                        flexShrink: 0,
                      }}
                    />
                    <div
                      data-user-content
                      onClick={() => onViewPlayer(m.playerIdHex)}
                      style={{
                        color: isMe ? CYAN : TEXT_STRONG,
                        fontSize: "0.82rem",
                        cursor: "pointer",
                        flex: 1,
                      }}
                    >
                      {m.username}
                    </div>
                    {isMemberOwner ? (
                      <span style={{ color: TONE_GOLD, fontSize: "0.65rem", fontWeight: 600 }} title={t("clan.roleOwner")}>{t("clan.badgeOwner")}</span>
                    ) : isMemberLeader ? (
                      <span style={{ color: TONE_INFO, fontSize: "0.65rem", fontWeight: 600 }} title={t("clan.roleLeader")}>{t("clan.badgeLeader")}</span>
                    ) : null}
                    {isOwner && !isMe && !isMemberOwner && (
                      <button
                        onClick={() =>
                          conn.reducers.setClanMemberRole({
                            targetHex: m.playerIdHex,
                            role: isMemberLeader ? 0 : 1,
                          })
                        }
                        title={isMemberLeader ? t("clan.demoteToMember") : t("clan.promoteToLeader")}
                        style={panelButtonStyle({ tone: "info", size: "sm" })}
                      >
                        {isMemberLeader ? t("clan.demote") : t("clan.promote")}
                      </button>
                    )}
                    {isOwner && !isMe && (
                      <button
                        onClick={() => conn.reducers.kickFromClan({ targetHex: m.playerIdHex })}
                        style={panelButtonStyle({ tone: "danger", size: "sm" })}
                      >
                        {t("clan.kick")}
                      </button>
                    )}
                  </div>
                );
              })}
          </div>

          {/* Outgoing invites + invite by username (owner & leaders only) */}
          {isManager && (
            <>
              <SectionLabel style={{ marginTop: 4, marginBottom: 0 }}>{t("clan.invitePlayer")}</SectionLabel>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  type="text"
                  value={inviteUsername}
                  onChange={(e) => setInviteUsername(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleInviteByUsername()}
                  placeholder={t("clan.usernamePlaceholder")}
                  maxLength={30}
                  style={{ ...panelInputStyle, fontSize: "0.8rem", padding: "6px 10px", flex: 1 }}
                />
                <button onClick={handleInviteByUsername} style={panelButtonStyle()}>{t("clan.invite")}</button>
              </div>
              {error && <div style={{ color: TONE_DANGER, fontSize: "0.75rem" }}>{error}</div>}
              {outgoingInvites.length > 0 && (
                <div>
                  <SectionLabel style={{ marginTop: 4, marginBottom: 4 }}>{t("clan.pendingInvites")}</SectionLabel>
                  {outgoingInvites.map((inv) => {
                    const target = [...conn.db.player.iter()].find(
                      (p) => hexOf(p.identity) === hexOf(inv.toPlayer)
                    );
                    return (
                      <div
                        key={Number(inv.inviteId)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "4px 6px",
                          marginBottom: 3,
                          borderRadius: 3,
                          background: PANEL_ROW_ACTIVE,
                        }}
                      >
                        <span style={{ color: TEXT_STRONG, fontSize: "0.82rem" }}>
                          {target?.username || t("clan.unknownPlayer")}
                        </span>
                        <button
                          onClick={() => handleWithdrawInvite(inv.inviteId)}
                          style={panelButtonStyle({ tone: "danger", size: "sm" })}
                        >{t("common.cancel")}</button>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* Leave / Disband */}
          {isOwner ? (
            <button
              onClick={handleDisband}
              style={panelButtonStyle({ tone: "danger", size: "lg", block: true })}
            >{t("clan.disband")}</button>
          ) : (
            <button
              onClick={handleLeave}
              style={panelButtonStyle({ tone: "danger", size: "lg", block: true })}
            >{t("clan.leave")}</button>
          )}
        </div>
      )}
    </SidePanel>
  );
}
