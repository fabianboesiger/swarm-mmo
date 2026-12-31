import { useEffect, useLayoutEffect, useRef, useState, useMemo } from "react";
import { useT, useFmt, useLocale } from "./i18n";
import { bcp47 } from "./i18n/locale";
import { DbConnection } from "./generated";
import { reportOutcome, serverReason } from "./reportOutcome";
import { isSubmitEnter } from "./submitKey";
import { chatRefusalKey } from "./chatRefusal";
import { hueToColor, MAX_CHAT_MESSAGE_LENGTH } from "./constants";
import { useColourVision } from "./colourVision";
import {
  InlineLink,
  PanelBox,
  PanelEmpty,
  panelButtonStyle,
  panelInputStyle,
} from "./PanelUI";
import IconButton from "./IconButton";
import { useDbChange } from "./useDbChange";
import { getMyClanMembership } from "./dbHelpers";
import { hexOf } from "./identityHex";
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
import { ACCENT, FS, PANEL_BG, PANEL_BORDER, ROW_ACTIVE, TEXT_COLOR, TEXT_GHOST, TEXT_MUTED } from "./theme";
import { Languages } from "lucide-react";
import { groupChatMessages } from "./chatGroups";



type ChatChannelId = "global" | "clan";

/**
 * One chat channel: its messages, the translation switch, reporting and moderation, and
 * the line to write in. The Chat panel shows the global channel; the Clan panel shows the
 * clan's, next to its members.
 *
 * `fill` lets the message list take the rest of a panel; without it the list has its own
 * bounded height, for a channel that sits among other sections.
 */
export default function ChatChannel({
  conn,
  myIdentity,
  channel: tab,
  open,
  fill,
  onViewPlayer,
}: {
  conn: DbConnection;
  myIdentity: string;
  channel: ChatChannelId;
  /** Whether the panel holding it is up; a channel on screen marks its messages seen. */
  open: boolean;
  fill: boolean;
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
      { fail: t("mod.failed"), failFor: serverReason },
    );
    setDeleting(null);
  };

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

  // The newest message drives both the read marker and the auto-scroll. Its id, not the
  // number of messages: at the server's cap the oldest goes as a new one arrives.
  const newestId = (list: readonly { messageId: bigint }[]) => (list.length ? Number(list[list.length - 1].messageId) : 0);
  const newestGlobalId = newestId(globalMessages);
  const newestClanId = newestId(clanMessages);

  // Mark chat as seen when opening or when new messages arrive while open
  useEffect(() => {
    if (open && tab === "global" && newestGlobalId > 0) {
      conn.reducers.markChatSeen({});
    }
  }, [open, tab, conn, newestGlobalId]);

  useEffect(() => {
    if (open && tab === "clan" && newestClanId > 0) {
      conn.reducers.markClanChatSeen({});
    }
  }, [open, tab, conn, newestClanId]);

  const lastMessageId = tab === "global" ? newestGlobalId : newestClanId;

  // Scroll to bottom when a new message arrives (only if already at bottom), and
  // always on first render. useLayoutEffect runs before paint so the
  // jump isn't visible. A new message growing the content does not move scrollTop,
  // so the browser fires no scroll event — wasAtBottomRef still reflects the
  // pre-message position, which is exactly what we want to gate on.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (wasAtBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [lastMessageId]);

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
    if (isSubmitEnter(e) && !e.shiftKey) {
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
    <>
      {/* The browser fetches a missing language model only in answer to a click, so the
          download is the player's to start. */}
      {downloads && (downloads.progress !== null ? (
        <div data-testid="chat-translate-downloading" style={{ fontSize: FS.xs, color: TEXT_GHOST, marginBottom: 8 }}>
          {t("chat.translateDownloading", Math.round(downloads.progress * 100))}
        </div>
      ) : (downloads.waiting.length > 0 || downloads.detectorWaiting) && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: FS.xs, color: TEXT_GHOST, marginBottom: 8 }}>
          <span>
            {downloads.waiting.length > 0
              ? t("chat.translateNeedsDownload", fmt.list(downloads.waiting.map((s) => languageNames?.of(s) ?? s)))
              : t("chat.translateNeedsDetector")}
          </span>
          <InlineLink
            underline
            data-testid="chat-translate-download"
            onClick={() => void translator!.downloadWaiting(translateTarget)}
            style={{ color: ACCENT }}
          >
            {t("chat.translateDownload")}
          </InlineLink>
        </div>
      ))}

      {/* A log: a screen reader reads each new message as it arrives, without the
          player having to move there. */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        role="log"
        aria-live="polite"
        aria-label={tab === "clan" ? t("clan.chat") : t("panel.chat")}
        style={{
          ...(fill ? { flex: 1 } : { maxHeight: 240, minHeight: 96 }),
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 4,
          paddingBottom: 8,
        }}
      >
        {/* One card per run of messages from the same player: the name and time once at
            the top, then each message, with its own Report link and translation. */}
        {groupChatMessages(messages.map((msg) => ({ msg, sender: hexOf(msg.senderIdentity), atMs: Number(msg.timestamp.toMillis()) }))).map((group) => {
          const first = group[0].msg;
          const hex = group[0].sender;
          const isMine = hex === myIdentity;
          const color = playerColors.get(hex) || TEXT_MUTED;
          const timeAgo = fmt.ago(group[0].atMs);

          return (
            <PanelBox
              key={Number(first.messageId)}
              style={{
                padding: "6px 10px",
                background: isMine ? ROW_ACTIVE : PANEL_BG,
                display: "flex",
                flexDirection: "column",
                gap: 2,
              }}
            >
              <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                {/* A name opens its player card, the same as a name on the leaderboard or
                    in the clan list. */}
                <InlineLink
                  data-user-content
                  onClick={() => onViewPlayer(hex)}
                  style={{ color, fontSize: FS.xs, fontWeight: 600 }}
                >
                  {first.senderName}
                </InlineLink>
                {moderators.has(hex) && <ModBadge />}
                <span style={{ color: TEXT_GHOST, fontSize: FS.xs, flexShrink: 0 }}>
                  {timeAgo}
                </span>
              </div>
              {group.map(({ msg }) => {
                const key = `${tab}:${msg.messageId}`;
                const result = translator && !isMine ? translator.peek(key, translateTarget) : undefined;
                const canReport = tab === "global" && !isMine;
                return (
                  <ChatMessageLine
                    key={Number(msg.messageId)}
                    content={msg.content}
                    translation={result?.kind === "translated" ? result : null}
                    original={showOriginal.has(key)}
                    languageNames={languageNames}
                    onToggleOriginal={() => setShowOriginal((prev) => toggled(prev, key))}
                    onReport={canReport ? () => setReporting({ id: msg.messageId, hex, name: msg.senderName }) : undefined}
                    onDelete={canReport && iAmMod && !moderators.has(hex) ? () => setDeleting(msg.messageId) : undefined}
                  />
                );
              })}
            </PanelBox>
          );
        })}
        {messages.length === 0 && (
          <PanelEmpty>
            {t("chat.empty")}
          </PanelEmpty>
        )}
      </div>

      {mySanction.muted && (
        <div data-testid="chat-muted" style={{ color: TEXT_MUTED, fontSize: FS.xs, paddingTop: 6 }}>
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
        {/* Only where the browser translates on its own (Chromium desktop). Elsewhere there
            is nothing behind the switch, so it is not drawn. An icon in the input row rather
            than a row of its own, so the message list keeps the height. */}
        {translateSupported && (
          <IconButton
            icon={<Languages size={18} />}
            active={translateOn}
            onClick={() => setChatTranslateEnabled(!translateOn)}
            title={t("chat.translateToggle")}
            data-testid="chat-translate-toggle"
          />
        )}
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
          style={{ ...panelInputStyle, flex: 1, fontSize: FS.sm, padding: "8px 10px" }}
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
    </>
  );
}

/** `set` with `key` added if it was missing and removed if it was there. */
function toggled(set: ReadonlySet<string>, key: string): ReadonlySet<string> {
  const next = new Set(set);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}

/**
 * One message in a sender's card: the text (or its translation), Report and Delete when
 * the viewer may use them, and the translated-from line with its switch back.
 */
function ChatMessageLine({
  content,
  translation,
  original,
  languageNames,
  onToggleOriginal,
  onReport,
  onDelete,
}: {
  content: string;
  translation: { text: string; source: string } | null;
  /** The player switched this message back to the text as written. */
  original: boolean;
  languageNames: Intl.DisplayNames | null;
  onToggleOriginal: () => void;
  onReport?: () => void;
  onDelete?: () => void;
}) {
  const t = useT();
  const showTranslation = translation !== null && !original;
  // Report and Delete float right of the text, so a short message keeps them on its own
  // line and a long one wraps round them.
  const actionStyle: React.CSSProperties = { float: "right", marginLeft: 8, fontSize: FS.xs, color: TEXT_GHOST };
  return (
    <div>
      {onReport && (
        <InlineLink underline data-testid="chat-report" onClick={onReport} style={actionStyle}>
          {t("report.button")}
        </InlineLink>
      )}
      {onDelete && (
        <InlineLink underline data-testid="mod-delete-chat" onClick={onDelete} style={actionStyle}>
          {t("mod.delete")}
        </InlineLink>
      )}
      <div
        data-user-content
        data-testid={showTranslation ? "chat-translated" : undefined}
        style={{ color: TEXT_COLOR, fontSize: FS.xs, wordBreak: "break-word", whiteSpace: "pre-wrap" }}
      >
        {showTranslation ? translation.text : content}
      </div>
      {translation && (
        <div style={{ display: "flex", gap: 6, marginTop: 2, color: TEXT_GHOST, fontSize: FS.xs }}>
          <span>{t("chat.translatedFrom", languageNames?.of(translation.source) ?? translation.source)}</span>
          <InlineLink underline data-testid="chat-show-original" onClick={onToggleOriginal}>
            {original ? t("chat.showTranslation") : t("chat.showOriginal")}
          </InlineLink>
        </div>
      )}
    </div>
  );
}
