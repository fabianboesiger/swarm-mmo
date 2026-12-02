import { useEffect, useLayoutEffect, useRef, useState, useMemo } from "react";
import { useT, useFmt, useLocale } from "./i18n";
import { bcp47 } from "./i18n/locale";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import { reportOutcome } from "./reportOutcome";
import { chatRefusalKey } from "./chatRefusal";
import { CYAN, TEXT_COLOR, hueToColor, MAX_CHAT_MESSAGE_LENGTH } from "./constants";
import { useColourVision } from "./colourVision";
import {
  PanelBox,
  PanelEmpty,
  PANEL_BG,
  PANEL_BORDER,
  PANEL_ROW_ACTIVE,
  panelButtonStyle,
  panelInputStyle,
  TabList,
  TEXT_GHOST,
  TEXT_MUTED,
} from "./PanelUI";
import { useDbChange } from "./useDbChange";
import { getMyClanMembership } from "./dbHelpers";
import { hexOf } from "./identityHex";
import { setChatSubscription } from "./db";
import ModBadge from "./ModBadge";
import ReportDialog from "./ReportDialog";
import ConfirmDialog from "./ConfirmDialog";
import { useSanction } from "./useSanction";
import { serverNow } from "./serverClock";
import { MOD_DELETE_CHAT } from "./balance.generated";
import {
  setChatTranslateEnabled,
  targetLanguage,
  translatorSupported,
  useChatTranslate,
  useSharedChatTranslator,
} from "./chatTranslate";



type Tab = "global" | "clan";

export default function ChatPanel({
  conn,
  myIdentity,
  open,
  onClose,
  onViewPlayer,
}: {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onClose: () => void;
  onViewPlayer: (identity: string) => void;
}) {
  const t = useT();
  const fmt = useFmt();
  const colourMode = useColourVision();
  const dbVersion = useDbChange([conn.db.chat_message, conn.db.clan_chat_message, conn.db.player, conn.db.clan_member2, conn.db.moderator]);
  const moderators = new Set([...conn.db.moderator.iter()].map((m) => hexOf(m.identity)));
  const iAmMod = moderators.has(myIdentity);
  const mySanction = useSanction(conn, myIdentity);
  // The global message a moderator is about to delete, while the confirmation is open.
  const [deleting, setDeleting] = useState<bigint | null>(null);
  // The global message being reported, while the report dialog is open.
  const [reporting, setReporting] = useState<{ id: bigint; hex: string; name: string } | null>(null);
  const confirmDelete = () => {
    if (deleting === null) return;
    void reportOutcome(
      conn.reducers.modAct({
        kind: MOD_DELETE_CHAT,
        target: conn.identity!,
        subjectId: deleting,
        durationMinutes: 0,
        reason: t("mod.chatDeleteReason"),
      }),
      { fail: t("mod.failed"), failFor: (err) => (err instanceof Error ? err.message : undefined) },
    );
    setDeleting(null);
  };

  // Hold the global backlog only while this panel is up. Deliberately not gated on the
  // active tab: switching to clan and back would drop and refetch a hundred rows, and the
  // panel is the thing whose lifetime matters.
  useEffect(() => {
    setChatSubscription(open);
    return () => setChatSubscription(false);
  }, [open]);

  const [tab, setTab] = useState<Tab>("global");
  const [draft, setDraft] = useState("");
  const locale = useLocale();
  const translateOn = useChatTranslate();
  const [translateSupported] = useState(() => translatorSupported());
  const translating = translateSupported && translateOn;
  const translateTarget = targetLanguage(locale);
  // Re-renders this panel when a translation lands or a download moves; null while off.
  const translator = useSharedChatTranslator(translating);
  const translateGeneration = translator?.generation() ?? 0;
  const downloads = translator?.status(translateTarget);
  // Messages the player switched back to the original, by `${tab}:${messageId}`.
  const [showOriginal, setShowOriginal] = useState<ReadonlySet<string>>(() => new Set());
  const languageNames = useMemo(() => {
    try {
      return new Intl.DisplayNames([bcp47(locale)], { type: "language" });
    } catch {
      return null;
    }
  }, [locale]);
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

  // Translate every message in the open tab that is not the player's own. The shared
  // translator queues them one at a time and remembers results, so re-running this on each
  // new message only does the new one. A finished download moves the generation, which
  // retries the messages that were waiting for it.
  useEffect(() => {
    if (!translator) return;
    for (const msg of messages) {
      if (hexOf(msg.senderIdentity) === myIdentity) continue;
      const key = `${tab}:${msg.messageId}`;
      if (translator.peek(key, translateTarget)) continue;
      void translator.translate(key, msg.content, translateTarget);
    }
  }, [translator, tab, messages, translateTarget, myIdentity, translateGeneration]);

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
    const call =
      tab === "global"
        ? conn.reducers.sendChatMessage({ content: trimmed })
        : conn.reducers.sendClanChatMessage({ content: trimmed });
    // Cleared at once so the box is ready for the next line, and given back if the server
    // refuses this one (chat cooldown, a repeat, a muted account) unless something new was typed since.
    setDraft("");
    void reportOutcome(call, {
      fail: t("fail.chatSend"),
      failFor: (err) => {
        const key = chatRefusalKey(err);
        return key ? t(key) : undefined;
      },
      onFail: () => setDraft((d) => (d === "" ? trimmed : d)),
    });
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
      {/* The Clan tab is always selectable: a clanless player lands on the tab's own
          explanation of why it is empty, which a greyed-out tab with a tooltip never showed
          on touch. */}
      <TabList
        label={t("panel.chat")}
        value={tab}
        onSelect={setTab}
        style={{ marginBottom: 8 }}
        tabs={[
          { id: "global", label: t("chat.tabGlobal") },
          { id: "clan", label: t("chat.tabClan"), testId: "chat-tab-clan" },
        ]}
      />

      {/* Only where the browser translates on its own (Chromium desktop). Elsewhere there is
          nothing behind the switch, so it is not drawn. */}
      {translateSupported && (
        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.75rem", color: TEXT_MUTED, cursor: "pointer", marginBottom: 8 }}>
          <input
            type="checkbox"
            checked={translateOn}
            onChange={(e) => setChatTranslateEnabled(e.target.checked)}
            data-testid="chat-translate-toggle"
            style={{ accentColor: CYAN }}
          />
          {t("chat.translateToggle")}
        </label>
      )}
      {/* The browser fetches a missing language model only in answer to a click, so the
          download is the player's to start. */}
      {downloads && (downloads.progress !== null ? (
        <div data-testid="chat-translate-downloading" style={{ fontSize: "0.7rem", color: TEXT_GHOST, marginBottom: 8 }}>
          {t("chat.translateDownloading", Math.round(downloads.progress * 100))}
        </div>
      ) : (downloads.waiting.length > 0 || downloads.detectorWaiting) && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: "0.7rem", color: TEXT_GHOST, marginBottom: 8 }}>
          <span>
            {downloads.waiting.length > 0
              ? t("chat.translateNeedsDownload", fmt.list(downloads.waiting.map((s) => languageNames?.of(s) ?? s)))
              : t("chat.translateNeedsDetector")}
          </span>
          <button
            className="inline-link"
            data-testid="chat-translate-download"
            onClick={() => void translator!.downloadWaiting(translateTarget)}
            style={{ font: "inherit", color: CYAN, background: "none", border: "none", padding: 0, cursor: "pointer", textDecoration: "underline" }}
          >
            {t("chat.translateDownload")}
          </button>
        </div>
      ))}

      {/* A log: a screen reader reads each new message as it arrives, without the
          player having to move there. */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="log"
        aria-live="polite"
        aria-label={tab === "clan" ? t("chat.tabClan") : t("chat.tabGlobal")}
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
          const timeAgo = fmt.ago(Number(msg.timestamp.toMillis()));
          const key = `${tab}:${msg.messageId}`;
          const result = translator && !isMine ? translator.peek(key, translateTarget) : undefined;
          const translation = result?.kind === "translated" ? result : null;
          const original = showOriginal.has(key);

          return (
            <PanelBox
              key={Number(msg.messageId)}
              style={{
                padding: "6px 10px",
                background: isMine ? PANEL_ROW_ACTIVE : PANEL_BG,
              }}
            >
              <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 2 }}>
                {/* A name opens its player card, the same as a name on the leaderboard or
                    in the clan list. */}
                <button
                  data-user-content
                  className="inline-link"
                  onClick={() => onViewPlayer(hex)}
                  style={{
                    font: "inherit",
                    color,
                    fontSize: "0.75rem",
                    fontWeight: 600,
                    background: "none",
                    border: "none",
                    padding: 0,
                    cursor: "pointer",
                  }}
                >
                  {msg.senderName}
                </button>
                {moderators.has(hex) && <ModBadge />}
                <span style={{ color: TEXT_GHOST, fontSize: "0.65rem", flexShrink: 0 }}>
                  {timeAgo}
                </span>
                {tab === "global" && !isMine && (
                  <button
                    data-testid="chat-report"
                    className="inline-link"
                    onClick={() => setReporting({ id: msg.messageId, hex, name: msg.senderName })}
                    style={{ marginLeft: "auto", font: "inherit", fontSize: "0.65rem", color: TEXT_GHOST, background: "none", border: "none", padding: 0, cursor: "pointer", textDecoration: "underline" }}
                  >{t("report.button")}</button>
                )}
                {iAmMod && tab === "global" && !isMine && !moderators.has(hex) && (
                  <button
                    data-testid="mod-delete-chat"
                    className="inline-link"
                    onClick={() => setDeleting(msg.messageId)}
                    style={{ font: "inherit", fontSize: "0.65rem", color: TEXT_GHOST, background: "none", border: "none", padding: 0, cursor: "pointer", textDecoration: "underline" }}
                  >{t("mod.delete")}</button>
                )}
              </div>
              <div
                data-user-content
                data-testid={translation && !original ? "chat-translated" : undefined}
                style={{ color: TEXT_COLOR, fontSize: "0.78rem", wordBreak: "break-word", whiteSpace: "pre-wrap" }}
              >
                {translation && !original ? translation.text : msg.content}
              </div>
              {translation && (
                <div style={{ display: "flex", gap: 6, marginTop: 2, color: TEXT_GHOST, fontSize: "0.65rem" }}>
                  <span>{t("chat.translatedFrom", languageNames?.of(translation.source) ?? translation.source)}</span>
                  <button
                    className="inline-link"
                    data-testid="chat-show-original"
                    onClick={() =>
                      setShowOriginal((prev) => {
                        const next = new Set(prev);
                        if (next.has(key)) next.delete(key);
                        else next.add(key);
                        return next;
                      })
                    }
                    style={{ font: "inherit", color: TEXT_GHOST, background: "none", border: "none", padding: 0, cursor: "pointer", textDecoration: "underline" }}
                  >
                    {original ? t("chat.showTranslation") : t("chat.showOriginal")}
                  </button>
                </div>
              )}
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

      {mySanction.muted && (
        <div data-testid="chat-muted" style={{ color: TEXT_MUTED, fontSize: "0.72rem", paddingTop: 6 }}>
          {t("chat.muted", fmt.duration(Math.max(0, mySanction.muteUntil - serverNow())))}
        </div>
      )}
      <ReportDialog
        conn={conn}
        targetHex={reporting?.hex ?? null}
        targetName={reporting?.name ?? ""}
        chatMessageId={reporting?.id ?? 0n}
        onClose={() => setReporting(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={t("mod.deleteTitle")}
        confirmLabel={t("mod.delete")}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />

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
          // A placeholder is not a label: it is gone once typing starts, and several
          // screen readers skip it.
          aria-label={tab === "clan" ? t("chat.placeholderClan") : t("chat.placeholderGlobal")}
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

