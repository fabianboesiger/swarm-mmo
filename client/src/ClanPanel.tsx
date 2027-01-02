import { useMemo, useState } from "react";
import { useT, useFmt } from "./i18n";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import ConfirmDialog from "./ConfirmDialog";
import ChatChannel from "./ChatChannel";
import ClanPactsSection from "./ClanPactsSection";
import { refusedJoinForAttackInFlight } from "./nap";
import { reportOutcome } from "./reportOutcome";
import { isSubmitEnter } from "./submitKey";
import { hueToColor, MAX_CLAN_MEMBERS, MAX_CLAN_NAME_LENGTH, MAX_USERNAME_LENGTH } from "./constants";
import { clanIsFull } from "./gameLogic";
import { useColourVision } from "./colourVision";
import { CLAN_ROLE_LEADER, CLAN_ROLE_MEMBER } from "./balance.generated";
import {
  PanelBox,
  SectionLabel,
  panelButtonStyle,
  panelInputStyle,
  TONE_DANGER,
  pressable,
} from "./PanelUI";
import { useDbChange } from "./useDbChange";
import { getMyClan, isVerifiedHex } from "./dbHelpers";
import { hexOf } from "./identityHex";
import { bodyNameOf, bodyOfNamed } from "./bodyNames";
import { markerKindOf, markerLabelKey } from "./clanMarkers";
import { serverNow } from "./serverClock";
import { ACCENT, FS, GOLD, INFO, ROW_ACTIVE, TEXT_DISABLED, TEXT_GHOST, TEXT_MUTED, TEXT_STRONG } from "./theme";

interface Props {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onClose: () => void;
  onViewPlayer: (identity: string) => void;
}

/** A marked body without a name is listed by what it is. */
const NOUN_KEY = {
  planet: "noun.planet",
  sun: "noun.sun",
  base: "noun.base",
  blackhole: "noun.blackhole",
  comet: "noun.comet",
} as const;

export default function ClanPanel({ conn, myIdentity, open, onClose, onViewPlayer }: Props) {
  const t = useT();
  const colourMode = useColourVision();
  const f = useFmt();
  const [clanName, setClanName] = useState("");
  const [inviteUsername, setInviteUsername] = useState("");
  // Separate lines for the two forms, so a failed invite never shows under the create form
  // or the other way round.
  const [createError, setCreateError] = useState("");
  const [inviteError, setInviteError] = useState("");
  // The destructive step waiting on its confirmation. Leaving, disbanding and kicking all
  // cost a new invite to undo, and can hand shared suns to someone else.
  const [confirming, setConfirming] = useState<
    { kind: "leave" } | { kind: "disband" } | { kind: "kick"; hex: string; name: string } | null
  >(null);
  const dbVersion = useDbChange([conn.db.clan2, conn.db.clan_member2, conn.db.clan_invite2, conn.db.player, conn.db.clan_marker]);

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

  // The clan's active markers, soonest to expire first. Rows arrive scoped to the caller's
  // clan already (see db.ts), so there is nothing to filter.
  const markers = useMemo(() => {
    const nameOf = new Map(clanMembers.map((m) => [m.playerIdHex, m.username]));
    return [...conn.db.clan_marker.iter()]
      .sort((a, b) => Number(a.expiresAt.toMillis() - b.expiresAt.toMillis()))
      .map((m) => {
        const { kind, id } = bodyOfNamed(m.body);
        return {
          id: m.markerId.toString(),
          kind: t(markerLabelKey(markerKindOf(m.kind))),
          body: bodyNameOf(conn, kind, id) ?? t(NOUN_KEY[kind], 1),
          setter: nameOf.get(hexOf(m.setBy)) ?? t("player.guest"),
          minutes: Math.max(0, Math.ceil((Number(m.expiresAt.toMillis()) - serverNow()) / 60_000)),
        };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn, clanMembers, dbVersion]);
  // The server refuses invites and joins at the cap; say so here instead of letting the
  // invite bounce with a vague refusal. Pending invites do not count toward it.
  const clanFull = clanIsFull(clanMembers.length);

  const handleCreate = () => {
    setCreateError("");
    const name = clanName.trim();
    if (!name) {
      setCreateError(t("clan.error.emptyName"));
      return;
    }
    void reportOutcome(conn.reducers.createClan({ name }), {
      fail: t("fail.clanCreate"),
      onOk: () => setClanName(""),
    });
  };

  const handleAcceptInvite = (inviteId: bigint) => {
    void reportOutcome(conn.reducers.acceptClanInvite({ inviteId }), {
      fail: t("fail.clanJoin", MAX_CLAN_MEMBERS),
      failFor: (err: unknown) => refusedJoinForAttackInFlight(err) ? t("fail.clanJoinPactFlight") : undefined,
    });
  };

  const handleRejectInvite = (inviteId: bigint) => {
    void reportOutcome(conn.reducers.rejectClanInvite({ inviteId }), { fail: t("fail.clanDecline") });
  };

  const handleInviteByUsername = () => {
    setInviteError("");
    const trimmed = inviteUsername.trim();
    if (!trimmed) return;
    const target = [...conn.db.player.iter()].find(
      (p) => p.username.toLowerCase() === trimmed.toLowerCase()
    );
    if (!target) {
      setInviteError(t("clan.error.playerNotFound"));
      return;
    }
    if (!target.verified) {
      setInviteError(t("clan.error.playerNotVerified"));
      return;
    }
    // The field clears only once the server accepts, so a refused invite leaves the name
    // in place to correct or retry.
    void reportOutcome(conn.reducers.inviteToClan({ targetHex: hexOf(target.identity) }), {
      fail: t("fail.clanInvite"),
      onOk: () => setInviteUsername(""),
    });
  };

  const handleWithdrawInvite = (inviteId: bigint) => {
    void reportOutcome(conn.reducers.withdrawClanInvite({ inviteId }), { fail: t("fail.clanWithdraw") });
  };

  const runConfirmed = () => {
    if (!confirming) return;
    if (confirming.kind === "leave") {
      void reportOutcome(conn.reducers.leaveClan({}), { fail: t("fail.clanLeave") });
    } else if (confirming.kind === "disband") {
      void reportOutcome(conn.reducers.disbandClan({}), { fail: t("fail.clanDisband") });
    } else {
      void reportOutcome(conn.reducers.kickFromClan({ targetHex: confirming.hex }), { fail: t("fail.clanKick") });
    }
    setConfirming(null);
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
                <div data-user-content style={{ color: TEXT_STRONG, fontSize: FS.sm, marginBottom: 4 }}>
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
        <PanelBox style={{ color: TEXT_MUTED, fontSize: FS.sm, padding: "8px 10px" }}>
          {t("clan.verifyToJoin")}
        </PanelBox>
      )}
      {!myClan && isVerified && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ color: TEXT_MUTED, fontSize: FS.sm }}>{t("clan.notInAClan")}</div>
          <div data-testid="clan-energy-note" style={{ color: TEXT_MUTED, fontSize: FS.xs }}>
            {t("clan.energyNote")}
          </div>
          <input
            type="text"
            value={clanName}
            onChange={(e) => setClanName(e.target.value)}
            onKeyDown={(e) => isSubmitEnter(e) && handleCreate()}
            placeholder={t("clan.namePlaceholder")}
            maxLength={MAX_CLAN_NAME_LENGTH}
            style={{ ...panelInputStyle, fontSize: FS.sm, padding: "7px 10px" }}
          />
          {createError && <div style={{ color: TONE_DANGER, fontSize: FS.xs }}>{createError}</div>}
          <button onClick={handleCreate} style={panelButtonStyle({ size: "lg", block: true })}>
            {t("clan.create")}
          </button>
        </div>
      )}

      {/* In a clan — show info */}
      {myClan && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div data-user-content style={{ color: ACCENT, fontSize: FS.lg, fontWeight: 700 }}>{myClan.name}</div>
            {isOwner ? (
              <span style={{ color: GOLD, fontSize: FS.xs, fontWeight: 600 }}>{t("clan.badgeOwner")}</span>
            ) : myRole === CLAN_ROLE_LEADER ? (
              <span style={{ color: INFO, fontSize: FS.xs, fontWeight: 600 }}>{t("clan.badgeLeader")}</span>
            ) : null}
          </div>

          <div data-testid="clan-chat" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <SectionLabel style={{ marginBottom: 0 }}>{t("clan.chat")}</SectionLabel>
            <ChatChannel conn={conn} myIdentity={myIdentity} channel="clan" open={open} fill={false} onViewPlayer={onViewPlayer} />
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
                    className="touch-row"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "4px 6px",
                      borderRadius: 3,
                      background: isMe ? ROW_ACTIVE : "transparent",
                    }}
                  >
                    <div
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: "50%",
                        background: m.color !== null ? hueToColor(m.color, colourMode) : TEXT_DISABLED,
                        flexShrink: 0,
                      }}
                    />
                    <div
                      data-user-content
                      {...pressable(() => onViewPlayer(m.playerIdHex))}
                      style={{
                        color: isMe ? ACCENT : TEXT_STRONG,
                        fontSize: FS.sm,
                        cursor: "pointer",
                        flex: 1,
                      }}
                    >
                      {m.username}
                    </div>
                    {isMemberOwner ? (
                      <span style={{ color: GOLD, fontSize: FS.xs, fontWeight: 600 }} title={t("clan.roleOwner")}>{t("clan.badgeOwner")}</span>
                    ) : isMemberLeader ? (
                      <span style={{ color: INFO, fontSize: FS.xs, fontWeight: 600 }} title={t("clan.roleLeader")}>{t("clan.badgeLeader")}</span>
                    ) : null}
                    {isOwner && !isMe && !isMemberOwner && (
                      <button
                        onClick={() =>
                          void reportOutcome(
                            conn.reducers.setClanMemberRole({
                              targetHex: m.playerIdHex,
                              role: isMemberLeader ? CLAN_ROLE_MEMBER : CLAN_ROLE_LEADER,
                            }),
                            { fail: t("fail.clanRole") },
                          )
                        }
                        title={isMemberLeader ? t("clan.demoteToMember") : t("clan.promoteToLeader")}
                        style={panelButtonStyle({ tone: "info", size: "sm" })}
                      >
                        {isMemberLeader ? t("clan.demote") : t("clan.promote")}
                      </button>
                    )}
                    {isOwner && !isMe && (
                      <button
                        onClick={() => setConfirming({ kind: "kick", hex: m.playerIdHex, name: m.username })}
                        style={panelButtonStyle({ tone: "danger", size: "sm" })}
                      >
                        {t("clan.kick")}
                      </button>
                    )}
                  </div>
                );
              })}
          </div>

          <SectionLabel style={{ marginTop: 4, marginBottom: 0 }}>{t("clan.markers")}</SectionLabel>
          <div data-testid="clan-markers" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {markers.length === 0 ? (
              <div style={{ color: TEXT_MUTED, fontSize: FS.xs }}>{t("clan.markersEmpty")}</div>
            ) : (
              markers.map((m) => (
                <div key={m.id} data-testid="clan-marker-row" style={{ color: TEXT_MUTED, fontSize: FS.xs }}>
                  {t("clan.markerRow", m.kind, m.body, m.setter, m.minutes)}
                </div>
              ))
            )}
          </div>

          <ClanPactsSection conn={conn} myClanId={myClan.clanId} canManage={isManager} />

          {/* Outgoing invites + invite by username (owner & leaders only) */}
          {isManager && (
            <>
              <SectionLabel style={{ marginTop: 4, marginBottom: 0 }}>{t("clan.invitePlayer")}</SectionLabel>
              <div style={{ display: "flex", gap: 6 }}>
                <input
                  type="text"
                  disabled={clanFull}
                  value={inviteUsername}
                  onChange={(e) => setInviteUsername(e.target.value)}
                  onKeyDown={(e) => isSubmitEnter(e) && handleInviteByUsername()}
                  placeholder={t("clan.usernamePlaceholder")}
                  maxLength={MAX_USERNAME_LENGTH}
                  style={{ ...panelInputStyle, fontSize: FS.sm, padding: "6px 10px", flex: 1 }}
                />
                <button onClick={handleInviteByUsername} disabled={clanFull} data-testid="clan-invite-button" style={panelButtonStyle({ enabled: !clanFull })}>{t("clan.invite")}</button>
              </div>
              {clanFull && <div data-testid="clan-full" style={{ color: TEXT_GHOST, fontSize: FS.xs }}>{t("clan.full", MAX_CLAN_MEMBERS)}</div>}
              {inviteError && <div style={{ color: TONE_DANGER, fontSize: FS.xs }}>{inviteError}</div>}
              {outgoingInvites.length > 0 && (
                <div>
                  <SectionLabel style={{ marginTop: 4, marginBottom: 4 }}>{t("clan.sentInvites")}</SectionLabel>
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
                          background: ROW_ACTIVE,
                        }}
                      >
                        <span data-user-content style={{ color: TEXT_STRONG, fontSize: FS.sm }}>
                          {target?.username || t("clan.unknownPlayer")}
                        </span>
                        <button
                          onClick={() => handleWithdrawInvite(inv.inviteId)}
                          style={panelButtonStyle({ tone: "danger", size: "sm" })}
                        >{t("player.cancelInvite")}</button>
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
              onClick={() => setConfirming({ kind: "disband" })}
              style={panelButtonStyle({ tone: "danger", size: "lg", block: true })}
            >{t("clan.disband")}</button>
          ) : (
            <button
              onClick={() => setConfirming({ kind: "leave" })}
              style={panelButtonStyle({ tone: "danger", size: "lg", block: true })}
            >{t("clan.leave")}</button>
          )}
        </div>
      )}
      <ConfirmDialog
        open={confirming !== null}
        title={
          confirming?.kind === "kick"
            ? t("confirm.kickTitle", confirming.name)
            : confirming?.kind === "disband"
              ? t("confirm.disbandTitle")
              : t("confirm.leaveTitle")
        }
        detail={
          confirming?.kind === "kick"
            ? t("confirm.kickDetail")
            : confirming?.kind === "disband"
              ? t("confirm.disbandDetail", myClan?.name ?? "")
              : t("confirm.leaveDetail", myClan?.name ?? "")
        }
        confirmLabel={
          confirming?.kind === "kick"
            ? t("clan.kick")
            : confirming?.kind === "disband"
              ? t("clan.disband")
              : t("clan.leave")
        }
        checkboxLabel={confirming?.kind === "disband" ? t("common.cannotUndo") : undefined}
        onConfirm={runConfirmed}
        onCancel={() => setConfirming(null)}
      />
    </SidePanel>
  );
}
