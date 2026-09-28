import { useEffect, useLayoutEffect, useRef, useState, useMemo } from "react";
import { useT } from "./i18n";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import { TEXT_COLOR, hueToColor, formatTimeAgo, MAX_CHAT_MESSAGE_LENGTH } from "./constants";
import { useColourVision } from "./colourVision";
import {
  PanelBox,
  PanelEmpty,
  PANEL_BG,
  PANEL_BORDER,
  PANEL_ROW_ACTIVE,
  panelButtonStyle,
  panelInputStyle,
  panelTabStyle,
  TEXT_GHOST,
  TEXT_MUTED,
} from "./PanelUI";
import { useDbChange } from "./useDbChange";
import { getMyClanMembership } from "./dbHelpers";
import { hexOf } from "./identityHex";
import { setChatSubscription } from "./db";



type Tab = "global" | "clan";

export default function ChatPanel({
  conn,
  myIdentity,
  open,
  onClose,
}: {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onClose: () => void;
}) {
  const t = useT();
  const colourMode = useColourVision();
  const dbVersion = useDbChange([conn.db.chat_message, conn.db.clan_chat_message, conn.db.player, conn.db.clan_member2]);

  // Hold the global backlog only while this panel is up. Deliberately not gated on the
  // active tab: switching to clan and back would drop and refetch a hundred rows, and the
  // panel is the thing whose lifetime matters.
  useEffect(() => {
    setChatSubscription(open);
    return () => setChatSubscription(false);
  }, [open]);

  const [tab, setTab] = useState<Tab>("global");
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const wasAtBottomRef = useRef(true);

  // Check if player is in a clan
  const myClanId = useMemo(() => {
    const membership = getMyClanMembership(conn, myIdentity);
    return membership ? Number(membership.clanId) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn, myIdentity, dbVersion]);

  const allGlobalMessages = [...conn.db.chat_message.iter()];
  const lastGlobalMessageId = allGlobalMessages[allGlobalMessages.length - 1]?.messageId;
  const globalMessages = useMemo(
    () => allGlobalMessages.sort((a, b) => Number(a.messageId) - Number(b.messageId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allGlobalMessages.length, lastGlobalMessageId]
  );

  const allClanMessages = [...conn.db.clan_chat_message.iter()].filter(
    (m) => myClanId !== null && Number(m.clanId) === myClanId
  );
  const lastClanMessageId = allClanMessages[allClanMessages.length - 1]?.messageId;
  const clanMessages = useMemo(
    () => allClanMessages.sort((a, b) => Number(a.messageId) - Number(b.messageId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allClanMessages.length, lastClanMessageId]
  );

  const messages = tab === "global" ? globalMessages : clanMessages;

  // Mark chat as seen when opening or when new messages arrive while open
  useEffect(() => {
    if (open && tab === "global" && globalMessages.length > 0) {
      conn.reducers.markChatSeen({});
    }
  }, [open, tab, conn, globalMessages.length]);

  useEffect(() => {
    if (open && tab === "clan" && clanMessages.length > 0) {
      conn.reducers.markClanChatSeen({});
    }
  }, [open, tab, conn, clanMessages.length]);

  // Newest message id in the active tab — drives the auto-scroll. Keying on the
  // id (not just length) keeps scrolling reliable across tab switches.
  const lastMessageId = messages.length ? Number(messages[messages.length - 1].messageId) : 0;
  const prevTabRef = useRef(tab);

  // Scroll to bottom when a new message arrives (only if already at bottom), and
  // always on tab switch / first render. useLayoutEffect runs before paint so the
  // jump isn't visible. A new message growing the content does not move scrollTop,
  // so the browser fires no scroll event — wasAtBottomRef still reflects the
  // pre-message position, which is exactly what we want to gate on.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const tabChanged = prevTabRef.current !== tab;
    prevTabRef.current = tab;
    if (tabChanged || wasAtBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [lastMessageId, tab]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (el) {
      wasAtBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    }
  };

  const handleSend = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (tab === "global") {
      conn.reducers.sendChatMessage({ content: trimmed });
    } else {
      conn.reducers.sendClanChatMessage({ content: trimmed });
    }
    setDraft("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Build a color map from players
  const playerColors = new Map<string, string>();
  for (const p of conn.db.player.iter()) {
    playerColors.set(hexOf(p.identity), hueToColor(p.color, colourMode));
  }

  return (
    <SidePanel title={t("panel.chat")} open={open} onClose={onClose}>
      {/* Tab toggle */}
      <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
        <button style={panelTabStyle(tab === "global")} onClick={() => setTab("global")}>{t("chat.tabGlobal")}</button>
        <button
          style={{ ...panelTabStyle(tab === "clan"), opacity: myClanId === null ? 0.4 : 1 }}
          onClick={() => { if (myClanId !== null) setTab("clan"); }}
          title={myClanId === null ? t("chat.joinClanToUse") : undefined}
        >{t("chat.tabClan")}</button>
      </div>

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        style={{
          flex: 1,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 4,
          paddingBottom: 8,
        }}
      >
        {messages.map((msg) => {
          const hex = hexOf(msg.senderIdentity);
          const isMine = hex === myIdentity;
          const color = playerColors.get(hex) || TEXT_MUTED;
          const timeAgo = formatTimeAgo(Number(msg.timestamp.toMillis()), t);

          return (
            <PanelBox
              key={Number(msg.messageId)}
              style={{
                padding: "6px 10px",
                background: isMine ? PANEL_ROW_ACTIVE : PANEL_BG,
              }}
            >
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 2 }}>
                <span data-user-content style={{ color, fontSize: "0.75rem", fontWeight: 600 }}>
                  {msg.senderName}
                </span>
                <span style={{ color: TEXT_GHOST, fontSize: "0.65rem", flexShrink: 0 }}>
                  {timeAgo}
                </span>
              </div>
              <div data-user-content style={{ color: TEXT_COLOR, fontSize: "0.78rem", wordBreak: "break-word", whiteSpace: "pre-wrap" }}>
                {msg.content}
              </div>
            </PanelBox>
          );
        })}
        {messages.length === 0 && (
          <PanelEmpty>
            {tab === "clan" && myClanId === null
              ? t("chat.joinClanToUse")
              : t("chat.empty")}
          </PanelEmpty>
        )}
      </div>

      {/* Input area */}
      <div style={{
        display: "flex",
        gap: 8,
        padding: "8px 0 0",
        borderTop: `1px solid ${PANEL_BORDER}`,
        flexShrink: 0,
      }}>
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value.slice(0, MAX_CHAT_MESSAGE_LENGTH))}
          onKeyDown={handleKeyDown}
          placeholder={tab === "clan" ? t("chat.placeholderClan") : t("chat.placeholderGlobal")}
          maxLength={MAX_CHAT_MESSAGE_LENGTH}
          disabled={tab === "clan" && myClanId === null}
          style={{ ...panelInputStyle, flex: 1, fontSize: "0.8rem", padding: "8px 10px" }}
        />
        <button
          onClick={handleSend}
          disabled={!draft.trim() || (tab === "clan" && myClanId === null)}
          style={{
            ...panelButtonStyle({ enabled: !!draft.trim(), filled: true, size: "lg" }),
            flexShrink: 0,
          }}
        >
          {t("chat.send")}
        </button>
      </div>
    </SidePanel>
  );
}

