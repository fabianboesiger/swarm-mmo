import { useEffect, useRef, useState } from "react";
import { HelpCircle, Crosshair, Trophy, Users, Bell, MessageSquare, CircleUser, Palette, FlaskConical, SlidersHorizontal } from "lucide-react";
import { sitePath, useLocale, useT } from "./i18n";
import { DbConnection } from "./generated";
import IconButton from "./IconButton";
import InstallButton from "./InstallButton";
import { CYAN, TOP_BAR_INSET, Z_TOP_BAR } from "./constants";
import { useDbChange } from "./useDbChange";
import { useQuestProgress } from "./useQuestProgress";
import { findPlayerByHex, findPlayerPrivateByHex, getMyClanMembership } from "./dbHelpers";
import { hexOf } from "./identityHex";
import { edgeFadeState, edgeFadeMask } from "./edgeFade";

type ActivePopup = "leaderboard" | "logs" | "chat" | "user" | "cosmetics" | "tech" | "player" | "clan" | "command" | "focus" | "moderation" | null;

// Small status dot drawn over a top-bar button (unread / unverified indicators).
function Badge({ color, testId }: { color: string; testId?: string }) {
  return (
    // Colour only, so hidden from assistive technology: the button it sits on carries
    // the same fact in its name.
    <div data-testid={testId} aria-hidden="true" style={{
      position: "absolute",
      top: 4,
      right: 4,
      width: 8,
      height: 8,
      borderRadius: "50%",
      background: color,
      pointerEvents: "none",
    }} />
  );
}

function UserMenu({ conn, myIdentity, open, setOpen, tutorialDone }: { conn: DbConnection; myIdentity: string; open: boolean; setOpen: (v: boolean) => void; tutorialDone: boolean }) {
  const t = useT();
  useDbChange([conn.db.player]);
  const player = findPlayerByHex(conn, myIdentity);
  const isGuest = !(player?.verified ?? false);

  return (
    <div style={{ position: "relative", flexShrink: 0 }}>
      <IconButton
        icon={<CircleUser size={18} />}
        label={t("rim.account")} data-testid="btn-account"
        active={open}
        onClick={() => setOpen(!open)}
        title={t("topbar.account")}
        aria-label={isGuest ? t("a11y.guestAccount", t("topbar.account")) : t("topbar.account")}
      />
      {/* Held back during the tutorial: on a brand-new guest it is the first alert on the
          screen, and it points at an email form rather than at the game. */}
      {isGuest && tutorialDone && <Badge color="#ff9900" />}
    </div>
  );
}

function LogsButton({ conn, myIdentity, active, onClick }: { conn: DbConnection; myIdentity: string; active: boolean; onClick: () => void }) {
  const t = useT();
  useDbChange([conn.db.game_log2, conn.db.player_private]);

  const priv = findPlayerPrivateByHex(conn, myIdentity);
  const lastSeen = priv ? Number(priv.lastSeenLogId) : 0;
  let hasUnread = false;
  for (const l of conn.db.game_log2.iter()) {
    if (hexOf(l.playerId) === myIdentity && Number(l.logId) > lastSeen) { hasUnread = true; break; }
  }

  return (
    <div style={{ position: "relative", flexShrink: 0 }}>
      <IconButton icon={<Bell size={18} />} label={t("rim.logs")} data-testid="btn-logs" active={active} onClick={onClick} title={t("topbar.logs")}
        aria-label={hasUnread ? t("a11y.withUnread", t("topbar.logs")) : t("topbar.logs")} />
      {hasUnread && <Badge color={CYAN} />}
    </div>
  );
}

function ChatButton({ conn, myIdentity, active, onClick }: { conn: DbConnection; myIdentity: string; active: boolean; onClick: () => void }) {
  const t = useT();
  useDbChange([conn.db.chat_head, conn.db.clan_chat_message, conn.db.player_private, conn.db.clan_member2]);

  const priv = findPlayerPrivateByHex(conn, myIdentity);
  const lastSeenChat = priv ? Number(priv.lastSeenChatId) : 0;
  const lastSeenClanChat = priv ? Number(priv.lastSeenClanChatId) : 0;
  let hasUnread = false;
  // Read off `chat_head` rather than the backlog: the messages themselves are only
  // subscribed while the chat panel is open, so iterating them here would report nothing
  // unread precisely when the dot is the only way to find out. Testing just the newest
  // message is sound because sending one requires the panel open, which marks chat seen —
  // see the `ChatHead` doc comment for why the two rules cannot disagree.
  const head = conn.db.chat_head.id.find(0n);
  if (head && Number(head.latestMessageId) > lastSeenChat
      && hexOf(head.latestSender) !== myIdentity) {
    hasUnread = true;
  }
  if (!hasUnread) {
    const myClanMembership = getMyClanMembership(conn, myIdentity);
    const myClanId = myClanMembership ? Number(myClanMembership.clanId) : null;
    if (myClanId !== null) {
      for (const m of conn.db.clan_chat_message.iter()) {
        if (Number(m.clanId) === myClanId && Number(m.messageId) > lastSeenClanChat
            && hexOf(m.senderIdentity) !== myIdentity) { hasUnread = true; break; }
      }
    }
  }

  return (
    <div style={{ position: "relative", flexShrink: 0 }}>
      <IconButton icon={<MessageSquare size={18} />} label={t("rim.chat")} data-testid="btn-chat" active={active} onClick={onClick} title={t("topbar.chat")}
        aria-label={hasUnread ? t("a11y.withUnread", t("topbar.chat")) : t("topbar.chat")} />
      {hasUnread && <Badge color={CYAN} testId="chat-unread" />}
    </div>
  );
}

export default function TopBar({
  conn,
  myIdentity,
  activePopup,
  setActivePopup,
}: {
  conn: DbConnection;
  myIdentity: string;
  activePopup: ActivePopup;
  setActivePopup: (p: ActivePopup) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const toggle = (p: ActivePopup) => setActivePopup(activePopup === p ? null : p);
  // Clan, Tech, Command Center and Customize wait for the tutorial quests: none of them is
  // any use before a player holds a sun, and four buttons fewer is a first screen with less
  // to read.
  const { tutorialDone } = useQuestProgress(conn, myIdentity);

  const rowRef = useRef<HTMLElement>(null);
  const [fade, setFade] = useState({ left: false, right: false });

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    let left = false;
    let right = false;
    const update = () => {
      const next = edgeFadeState(el.scrollLeft, el.scrollWidth, el.clientWidth);
      if (next.left === left && next.right === right) return;
      left = next.left;
      right = next.right;
      setFade(next);
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    // Rotation, or InstallButton mounting on desktop where the row is not width-clamped
    // (on a phone the row is already clamped at maxWidth, so a new child cannot change
    // whether the right edge overflows).
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  return (
    <nav
      ref={rowRef}
      aria-label={t("a11y.mainNav")}
      className="nav-scroll"
      style={{
        position: "absolute",
        // Clear of the notch in landscape and of the status bar when installed as a PWA.
        top: `calc(${TOP_BAR_INSET}px + env(safe-area-inset-top))`,
        right: `calc(${TOP_BAR_INSET}px + env(safe-area-inset-right))`,
        zIndex: Z_TOP_BAR,
        display: "flex",
        gap: 8,
        alignItems: "flex-start",
        // Never grow past the viewport; scroll horizontally when the buttons
        // don't all fit (narrow / mobile screens). The scrollbar itself is hidden by the
        // .nav-scroll rule in index.html — the mask below is what marks the row as
        // scrollable in its place.
        maxWidth: "calc(100vw - 24px)",
        overflowX: "auto",
        overflowY: "hidden",
        WebkitOverflowScrolling: "touch",
        maskImage: edgeFadeMask(fade.left, fade.right),
        WebkitMaskImage: edgeFadeMask(fade.left, fade.right),
      }}
    >
      {/* Ordered by how often a player reaches for them, most first. On a phone the row
          rests at its start, so these are the ones on screen without scrolling; Help sits
          among them because players who cannot find the wiki in game end up asking in
          chat. The rarely used ones (Install) and Account sit past the right edge. On a
          wide screen the row is right-aligned and Account keeps its corner. */}
      <IconButton style={{ flexShrink: 0 }} icon={<Crosshair size={18} />} label={t("rim.focus")} data-testid="btn-focus" active={activePopup === "focus"} onClick={() => toggle("focus")} title={t("topbar.focus")} />
      <ChatButton conn={conn} myIdentity={myIdentity} active={activePopup === "chat"} onClick={() => toggle("chat")} />
      <LogsButton conn={conn} myIdentity={myIdentity} active={activePopup === "logs"} onClick={() => toggle("logs")} />
      <IconButton style={{ flexShrink: 0 }} icon={<HelpCircle size={18} />} label={t("rim.help")} data-testid="btn-help" onClick={() => window.open(sitePath(locale, "/wiki"), "_blank", "noopener")} title={t("topbar.help")} />
      {tutorialDone && <IconButton style={{ flexShrink: 0 }} icon={<Users size={18} />} label={t("rim.clan")} data-testid="btn-clan" active={activePopup === "clan"} onClick={() => toggle("clan")} title={t("topbar.clan")} />}
      <IconButton style={{ flexShrink: 0 }} icon={<Trophy size={18} />} label={t("rim.ranks")} data-testid="btn-ranks" active={activePopup === "leaderboard"} onClick={() => toggle("leaderboard")} title={t("topbar.ranks")} />
      {tutorialDone && <IconButton style={{ flexShrink: 0 }} icon={<FlaskConical size={18} />} label={t("rim.tech")} data-testid="btn-tech" active={activePopup === "tech"} onClick={() => toggle("tech")} title={t("topbar.tech")} />}
      {tutorialDone && <IconButton style={{ flexShrink: 0 }} icon={<SlidersHorizontal size={18} />} label={t("rim.command")} data-testid="btn-command" active={activePopup === "command"} onClick={() => toggle("command")} title={t("topbar.command")} />}
      {tutorialDone && <IconButton style={{ flexShrink: 0 }} icon={<Palette size={18} />} label={t("rim.skins")} data-testid="btn-skins" active={activePopup === "cosmetics"} onClick={() => toggle("cosmetics")} title={t("topbar.skins")} />}
      <InstallButton />
      <UserMenu conn={conn} myIdentity={myIdentity} open={activePopup === "user"} setOpen={(v) => setActivePopup(v ? "user" : null)} tutorialDone={tutorialDone} />
    </nav>
  );
}
