import { safeLocal } from "./storage";
import { useState } from "react";
import { useT, useFmt } from "./i18n";
import type { Key } from "./i18n";
import { CheckCircle2, ChevronDown, ChevronUp, Circle } from "lucide-react";
import { DbConnection } from "./generated";
import OverlayChip from "./OverlayChip";
import { pressable, textButtonStyle } from "./PanelUI";
import ConfirmDialog from "./ConfirmDialog";
import { reportOutcome } from "./reportOutcome";
import {
  CYAN,
  QUEST_REWARD_CREDITS,
  SURFACE_TEXT,
  TEXT_COLOR,
  Z_TOP_BAR,
} from "./constants";
import { isTouchDevice, PHONE_LANDSCAPE_MAX_HEIGHT, useViewport } from "./useViewport";
import { QUESTS, questBodyKey } from "./quests";
import { useQuestProgress } from "./useQuestProgress";

const COLLAPSED_KEY = "questsCollapsed";

export default function QuestPanel({ conn, myIdentity }: { conn: DbConnection; myIdentity: string }) {
  const t = useT();
  const fmt = useFmt();
  const { done, current, tutorialDone } = useQuestProgress(conn, myIdentity);
  const { height } = useViewport();
  // Starts open on a phone held upright too: during the tutorial this card is the only
  // place the instructions are, and a collapsed card hides them from the player who needs
  // them most. A screen this short (a phone on its side) has no room for it over the map,
  // so there it starts shut. Once the player has opened or closed it, the stored choice is
  // what holds.
  const [collapsed, setCollapsed] = useState(() => {
    const stored = safeLocal.getItem(COLLAPSED_KEY);
    return stored === null ? height <= PHONE_LANDSCAPE_MAX_HEIGHT : stored === "1";
  });
  const touch = isTouchDevice();
  const [confirmingSkip, setConfirmingSkip] = useState(false);
  const [skipping, setSkipping] = useState(false);
  if (tutorialDone) return null;

  // What a skip gives up: the reward of every quest not yet done. Skipped quests are
  // recorded as done, so they can never pay later either.
  const forfeit = QUEST_REWARD_CREDITS * QUESTS.filter((q) => !done.has(q.kind)).length;
  const skip = async () => {
    setSkipping(true);
    // On success the panel unmounts as the quest rows arrive, which closes the dialog.
    const ok = await reportOutcome(conn.reducers.skipTutorial({}), { fail: t("fail.skipTutorial") });
    setSkipping(false);
    if (!ok) setConfirmingSkip(false);
  };

  // Only the quest being worked on carries its instructions; the rest are one line each.
  const nextKind = current?.kind;

  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    safeLocal.setItem(COLLAPSED_KEY, next ? "1" : "0");
  };

  return (
    <OverlayChip
      testId="quest-panel"
      style={{
        position: "absolute",
        bottom: "calc(16px + env(safe-area-inset-bottom))",
        left: "calc(16px + env(safe-area-inset-left))",
        zIndex: Z_TOP_BAR,
        padding: "8px 10px",
        textAlign: "left",
        // 280 leaves 27px between this and the map controls on a 390px screen. The second
        // term keeps clear of them (52px button + two 16px margins + a gap) at any width.
        maxWidth: "min(280px, calc(100vw - 108px))",
      }}
    >
      {/* The whole heading is the toggle, not only the chevron: 28 px is too small a
          target for a thumb, and the word is where a player taps anyway. */}
      <div
        {...pressable(toggle, { expanded: !collapsed })}
        // Named by its visible word, "Quests"; aria-expanded says whether it is open.
        title={collapsed ? t("quest.show") : t("quest.hide")}
        className="touch-row"
        style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, cursor: "pointer" }}
      >
        <span style={{ fontWeight: 600 }}>{t("quest.heading")}</span>
        {/* Drawn like the round buttons, but only a picture: the heading around it is
            the control, and a button inside a button is one control too many. */}
        <span
          aria-hidden="true"
          style={{
            display: "flex", alignItems: "center", justifyContent: "center",
            width: 28, height: 28, borderRadius: "50%",
            background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)", color: "#ccc",
          }}
        >
          {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </div>
      {!collapsed && QUESTS.map((quest) => {
        const complete = done.has(quest.kind);
        return (
          <div
            key={quest.kind}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 8,
              marginTop: 8,
              opacity: complete ? 0.5 : 1,
            }}
          >
            <span style={{ color: complete ? CYAN : TEXT_COLOR, flexShrink: 0, marginTop: 1 }}>
              {complete ? <CheckCircle2 size={16} /> : <Circle size={16} />}
            </span>
            <div>
              <div
                style={{
                  color: SURFACE_TEXT,
                  fontSize: 12,
                  fontWeight: 600,
                  textDecoration: complete ? "line-through" : "none",
                }}
              >
                {t(`quest.${quest.key}.title` as Key)}
                {/* Done is otherwise only the tick icon and the strikethrough. */}
                {complete && <span className="sr-only">, {t("a11y.done")}</span>}
                <span style={{ color: TEXT_COLOR, fontWeight: 400, marginLeft: 6 }}>
                  +{fmt.n(QUEST_REWARD_CREDITS)} {t("noun.credit", QUEST_REWARD_CREDITS)}
                </span>
              </div>
              {quest.kind === nextKind && (
                <div style={{ color: TEXT_COLOR, marginTop: 2 }}>
                  {(t as (k: Key, n?: number) => string)(
                    questBodyKey(quest, touch) as Key,
                    quest.amount,
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
      {!collapsed && (
        <button
          data-testid="quest-skip"
          onClick={() => setConfirmingSkip(true)}
          style={{ ...textButtonStyle, marginTop: 8 }}
        >
          {t("quest.skip")}
        </button>
      )}
      <ConfirmDialog
        open={confirmingSkip}
        title={t("quest.skipTitle")}
        detail={t("quest.skipDetail", `${fmt.n(forfeit)} ${t("noun.credit", forfeit)}`)}
        confirmLabel={t("quest.skipConfirm")}
        busy={skipping}
        onConfirm={() => void skip()}
        onCancel={() => setConfirmingSkip(false)}
      />
    </OverlayChip>
  );
}
