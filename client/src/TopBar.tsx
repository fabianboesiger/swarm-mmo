/* eslint-disable react-refresh/only-export-components --
   The navigation groups are the HUD's own data; App reads them to wrap the open panel. */
import { useEffect, useMemo } from "react";
import type { LucideIcon } from "lucide-react";
import { Bell, CircleHelp, CircleUser, LayoutGrid, MessageSquare, Trophy } from "lucide-react";
import { useT } from "./i18n";
import type { Key } from "./i18n";
import { DbConnection } from "./generated";
import IconButton from "./IconButton";
import InstallButton from "./InstallButton";
import ResourceBar from "./ResourceBar";
import GoalChip from "./GoalChip";
import { useDbChange } from "./useDbChange";
import { useQuestProgress } from "./useQuestProgress";
import type { QuestProgress } from "./quests";
import { QUEST_CONQUER_SUN } from "./constants";
import { useViewport } from "./useViewport";
import { findPlayerByHex, findPlayerPrivateByHex, getMyClanMembership } from "./dbHelpers";
import { hexOf } from "./identityHex";
import { applyHudMetrics, HUD_GAP, HUD_NAV_HEIGHT, HUD_RAIL_WIDTH, hudLayout, hudMetrics, type HudLayout } from "./hudLayout";
import {
  ACCENT, CAUTION, PANEL_BG, PANEL_BORDER, space, Z_TOP_BAR,
} from "./theme";

export type ActivePopup =
  | "leaderboard" | "logs" | "chat" | "user" | "cosmetics" | "tech" | "player" | "clan"
  | "command" | "focus" | "moderation" | "help" | "quests" | "record" | null;

type PanelId = Exclude<ActivePopup, null>;

/** One entry of the navigation and the panels it opens. Gated members appear once the
 *  tutorial is done, as their buttons always did: none of them is any use before then.
 *  A member with `unlockedBy` appears earlier, once that quest is done: Tech with the sun
 *  quest, which pays the energy for its first level. */
interface NavGroup {
  id: string;
  icon: LucideIcon;
  label: Key;
  title: Key;
  testId: string;
  members: { id: PanelId; label: Key; testId: string; gated?: boolean; unlockedBy?: number }[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "empire", icon: LayoutGrid, label: "rim.empire", title: "topbar.empire", testId: "btn-focus",
    members: [
      { id: "focus", label: "topbar.focus", testId: "tab-focus" },
      { id: "command", label: "topbar.command", testId: "btn-command", gated: true },
      { id: "tech", label: "rim.tech", testId: "btn-tech", gated: true, unlockedBy: QUEST_CONQUER_SUN },
    ],
  },
  { id: "logs", icon: Bell, label: "rim.logs", title: "topbar.logs", testId: "btn-logs", members: [{ id: "logs", label: "topbar.logs", testId: "tab-logs" }] },
  {
    id: "social", icon: MessageSquare, label: "rim.social", title: "topbar.social", testId: "btn-chat",
    members: [
      { id: "chat", label: "topbar.chat", testId: "tab-chat" },
      { id: "clan", label: "topbar.clan", testId: "btn-clan", gated: true },
    ],
  },
  { id: "ranks", icon: Trophy, label: "rim.ranks", title: "topbar.ranks", testId: "btn-ranks", members: [{ id: "leaderboard", label: "topbar.ranks", testId: "tab-ranks" }] },
  { id: "help", icon: CircleHelp, label: "rim.help", title: "topbar.help", testId: "btn-help", members: [{ id: "help", label: "topbar.help", testId: "tab-help" }] },
];

/** The account menu's panels, behind the avatar rather than in the navigation. */
export const ACCOUNT_GROUP: NavGroup = {
  id: "account", icon: CircleUser, label: "rim.account", title: "topbar.account", testId: "btn-account",
  members: [
    { id: "user", label: "topbar.account", testId: "tab-account" },
    { id: "cosmetics", label: "topbar.skins", testId: "btn-skins", gated: true },
  ],
};

const ALL_GROUPS = [...NAV_GROUPS, ACCOUNT_GROUP];

/** The group a panel belongs to, or null for one outside every group (a player's card). */
export function groupOf(panel: ActivePopup): NavGroup | null {
  if (panel === null) return null;
  return ALL_GROUPS.find((g) => g.members.some((m) => m.id === panel)) ?? null;
}

/** The members of a group a player can open right now. */
export function visibleMembers(group: NavGroup, progress: Pick<QuestProgress, "done" | "tutorialDone">) {
  return group.members.filter((m) =>
    !m.gated || progress.tutorialDone || (m.unlockedBy !== undefined && progress.done.has(m.unlockedBy)));
}

// The member each group last showed, so reopening Empire lands on Tech if that is where
// the player left it. Session memory only.
const lastMember = new Map<string, PanelId>();
export function rememberMember(panel: ActivePopup) {
  const g = groupOf(panel);
  if (g && panel) lastMember.set(g.id, panel);
}

// Small status dot over a HUD button (unread, unverified). Colour only, so hidden from
// assistive technology: the button carries the same fact in its name.
function Badge({ color, testId }: { color: string; testId?: string }) {
  return (
    <span data-testid={testId} aria-hidden="true" style={{
      position: "absolute", top: 6, right: 6, width: 9, height: 9, borderRadius: "50%",
      background: color, border: `2px solid ${PANEL_BG}`, pointerEvents: "none",
    }} />
  );
}

function useUnread(conn: DbConnection, myIdentity: string) {
  useDbChange([conn.db.game_log2, conn.db.player_private, conn.db.chat_head, conn.db.clan_chat_message, conn.db.clan_member2]);
  const priv = findPlayerPrivateByHex(conn, myIdentity);
  const lastSeenLog = priv ? Number(priv.lastSeenLogId) : 0;
  let logs = false;
  for (const l of conn.db.game_log2.iter()) {
    if (hexOf(l.playerId) === myIdentity && Number(l.logId) > lastSeenLog) { logs = true; break; }
  }
  // Read off `chat_head` rather than the backlog: the messages themselves are only
  // subscribed while the chat panel is open. Testing just the newest message is sound
  // because sending one requires the panel open, which marks chat seen.
  let chat = false;
  const head = conn.db.chat_head.id.find(0n);
  if (head && Number(head.latestMessageId) > (priv ? Number(priv.lastSeenChatId) : 0) && hexOf(head.latestSender) !== myIdentity) chat = true;
  if (!chat) {
    const membership = getMyClanMembership(conn, myIdentity);
    const clanId = membership ? Number(membership.clanId) : null;
    const lastSeenClan = priv ? Number(priv.lastSeenClanChatId) : 0;
    if (clanId !== null) {
      for (const m of conn.db.clan_chat_message.iter()) {
        if (Number(m.clanId) === clanId && Number(m.messageId) > lastSeenClan && hexOf(m.senderIdentity) !== myIdentity) { chat = true; break; }
      }
    }
  }
  return { logs, chat };
}

/** One navigation entry: icon beside label in the wide top row, icon over label in the
 *  bottom bar and the rail, which are surfaces of their own. */
function NavButton({ group, active, onClick, layout, badge, badgeTestId }: {
  group: NavGroup; active: boolean; onClick: () => void; layout: HudLayout; badge?: string; badgeTestId?: string;
}) {
  const t = useT();
  const Icon = group.icon;
  const name = t(group.title);
  return (
    <IconButton
      icon={<Icon size={18} />}
      label={t(group.label)}
      shape={layout === "wide" ? "inline" : "tile"}
      bare={layout !== "wide"}
      data-testid={group.testId}
      active={active}
      aria-label={badge ? t("a11y.withUnread", name) : name}
      title={name}
      onClick={onClick}
      badge={badge ? <Badge color={badge} testId={badgeTestId} /> : undefined}
      style={layout === "portrait" ? { flex: 1, minWidth: 0, padding: "0 2px" } : undefined}
    />
  );
}

export default function TopBar({
  conn,
  myIdentity,
  activePopup,
  setActivePopup,
  creditBump,
}: {
  conn: DbConnection;
  myIdentity: string;
  activePopup: ActivePopup;
  setActivePopup: (p: ActivePopup) => void;
  creditBump: number;
}) {
  const t = useT();
  const progress = useQuestProgress(conn, myIdentity);
  const { tutorialDone } = progress;
  const { phone, width, height } = useViewport();
  const layout = hudLayout(phone, width, height);
  const goal = !tutorialDone;
  const metrics = useMemo(() => hudMetrics(layout, goal), [layout, goal]);
  useEffect(() => applyHudMetrics(metrics), [metrics]);

  useDbChange([conn.db.player]);
  const isGuest = !(findPlayerByHex(conn, myIdentity)?.verified ?? false);
  const unread = useUnread(conn, myIdentity);
  const activeGroup = groupOf(activePopup);

  const openGroup = (g: NavGroup) => {
    if (activeGroup?.id === g.id) { setActivePopup(null); return; }
    const members = visibleMembers(g, progress);
    const last = lastMember.get(g.id);
    setActivePopup(members.some((m) => m.id === last) ? last! : members[0].id);
  };

  const navButtons = NAV_GROUPS.map((g) => (
    <NavButton
      key={g.id}
      group={g}
      layout={layout}
      active={activeGroup?.id === g.id}
      onClick={() => openGroup(g)}
      badge={g.id === "logs" && unread.logs ? ACCENT : g.id === "social" && unread.chat ? ACCENT : undefined}
      badgeTestId={g.id === "social" ? "chat-unread" : undefined}
    />
  ));
  const account = (
    <IconButton
      icon={<CircleUser size={18} />}
      label={layout === "wide" ? t("rim.account") : undefined}
      shape={layout === "wide" ? "inline" : "tile"}
      bare={layout === "landscape"}
      data-testid="btn-account"
      active={activeGroup?.id === "account"}
      onClick={() => openGroup(ACCOUNT_GROUP)}
      title={t("topbar.account")}
      aria-label={isGuest ? t("a11y.guestAccount", t("topbar.account")) : t("topbar.account")}
      // Held back during the tutorial: on a brand-new guest it is the first alert on the
      // screen, and it points at an email form rather than at the game.
      badge={isGuest && tutorialDone ? <Badge color={CAUTION} /> : undefined}
    />
  );
  const install = <InstallButton layout={layout} />;
  const resources = <ResourceBar conn={conn} myIdentity={myIdentity} bump={creditBump} />;
  const goalChip = goal ? <GoalChip conn={conn} myIdentity={myIdentity} open={activePopup === "quests"} onToggle={() => setActivePopup(activePopup === "quests" ? null : "quests")} /> : null;

  const edge = (side: "top" | "left" | "right" | "bottom", gap: number) => `calc(${gap}px + env(safe-area-inset-${side}))`;

  if (layout === "wide") {
    return (
      <nav aria-label={t("a11y.mainNav")} style={{
        position: "absolute", zIndex: Z_TOP_BAR, top: edge("top", HUD_GAP), left: edge("left", HUD_GAP), right: edge("right", HUD_GAP),
        display: "flex", alignItems: "center", gap: space(2), pointerEvents: "none",
      }}>
        <div style={{ pointerEvents: "auto", flexShrink: 1, minWidth: 0 }}>{resources}</div>
        <div style={{ pointerEvents: "auto", flex: 1, display: "flex", justifyContent: "center", minWidth: 0 }}>{goalChip}</div>
        <div style={{ pointerEvents: "auto", display: "flex", gap: space(1), flexShrink: 0 }}>
          {navButtons}
          {install}
          {account}
        </div>
      </nav>
    );
  }

  if (layout === "landscape") {
    return (
      <>
        <div style={{
          position: "absolute", zIndex: Z_TOP_BAR, top: edge("top", HUD_GAP), left: edge("left", HUD_GAP),
          right: `calc(${HUD_RAIL_WIDTH + HUD_GAP}px + env(safe-area-inset-right))`,
          display: "flex", alignItems: "center", gap: space(2), pointerEvents: "none",
        }}>
          <div style={{ pointerEvents: "auto", minWidth: 0 }}>{resources}</div>
          <div style={{ pointerEvents: "auto", minWidth: 0, flex: 1, maxWidth: 360 }}>{goalChip}</div>
        </div>
        <nav aria-label={t("a11y.mainNav")} style={{
          position: "absolute", zIndex: Z_TOP_BAR, top: 0, bottom: 0, right: 0,
          width: `calc(${HUD_RAIL_WIDTH}px + env(safe-area-inset-right))`,
          paddingRight: "env(safe-area-inset-right)", paddingTop: "env(safe-area-inset-top)", paddingBottom: "env(safe-area-inset-bottom)",
          background: PANEL_BG, borderLeft: `1px solid ${PANEL_BORDER}`,
          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2,
        }}>
          {navButtons}
          {install}
          {account}
        </nav>
      </>
    );
  }

  // Portrait phone: resources and account on the first row, the goal under them, the
  // navigation in a bar along the bottom.
  return (
    <>
      <div style={{
        position: "absolute", zIndex: Z_TOP_BAR, top: edge("top", HUD_GAP), left: edge("left", HUD_GAP), right: edge("right", HUD_GAP),
        display: "flex", flexDirection: "column", gap: space(2), pointerEvents: "none",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: space(2), pointerEvents: "auto" }}>
          <div style={{ flex: 1, minWidth: 0 }}>{resources}</div>
          {install}
          {account}
        </div>
        {goalChip && <div style={{ pointerEvents: "auto" }}>{goalChip}</div>}
      </div>
      <nav aria-label={t("a11y.mainNav")} style={{
        position: "absolute", zIndex: Z_TOP_BAR, left: 0, right: 0, bottom: 0,
        height: `calc(${HUD_NAV_HEIGHT}px + env(safe-area-inset-bottom))`,
        paddingBottom: "env(safe-area-inset-bottom)",
        paddingLeft: "calc(6px + env(safe-area-inset-left))", paddingRight: "calc(6px + env(safe-area-inset-right))",
        background: PANEL_BG, borderTop: `1px solid ${PANEL_BORDER}`,
        display: "flex", alignItems: "center", gap: 2,
      }}>
        {navButtons}
      </nav>
    </>
  );
}
