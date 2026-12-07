import { useState } from "react";
import { useT, useFmt } from "./i18n";
import type { Key } from "./i18n";
import { CheckCircle2, Circle } from "lucide-react";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import { panelButtonStyle } from "./PanelUI";
import ConfirmDialog from "./ConfirmDialog";
import { reportOutcome } from "./reportOutcome";
import { QUEST_REWARD_CREDITS } from "./constants";
import { isTouchDevice } from "./useViewport";
import { QUESTS, questBodyKey } from "./quests";
import { useQuestProgress } from "./useQuestProgress";
import { ACCENT, FS, GOLD, PANEL_BORDER, TEXT_COLOR, TEXT_FAINT, TEXT_STRONG } from "./theme";

/**
 * Every tutorial quest, its reward, and the instructions for the current one, opened from
 * the goal chip. A sheet on a phone, the right-hand panel on a wide screen, like every other
 * panel. Skipping the tutorial lives here, behind a confirmation.
 */
export default function QuestPanel({ conn, myIdentity, onClose }: { conn: DbConnection; myIdentity: string; onClose: () => void }) {
  const t = useT();
  const fmt = useFmt();
  const { done, current } = useQuestProgress(conn, myIdentity);
  const touch = isTouchDevice();
  const [confirmingSkip, setConfirmingSkip] = useState(false);
  const [skipping, setSkipping] = useState(false);

  // What a skip gives up: the reward of every quest not yet done. Skipped quests are
  // recorded as done, so they can never pay later either.
  const forfeit = QUEST_REWARD_CREDITS * QUESTS.filter((q) => !done.has(q.kind)).length;
  const skip = async () => {
    setSkipping(true);
    // On success the panel closes as the quest rows arrive (the goal chip goes with them).
    const ok = await reportOutcome(conn.reducers.skipTutorial({}), { fail: t("fail.skipTutorial") });
    setSkipping(false);
    setConfirmingSkip(false);
    if (ok) onClose();
  };

  return (
    <SidePanel
      title={t("quest.heading")}
      open
      onClose={onClose}
      testId="quests-sheet"
      footer={
        <button data-testid="quest-skip" onClick={() => setConfirmingSkip(true)} style={panelButtonStyle({ tone: "neutral" })}>
          {t("quest.skip")}
        </button>
      }
    >
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column" }}>
        {QUESTS.map((quest) => {
          const complete = done.has(quest.kind);
          const isCurrent = quest.kind === current?.kind;
          return (
            <li
              key={quest.kind}
              aria-current={isCurrent ? "step" : undefined}
              style={{ display: "flex", gap: 12, padding: "12px 0", borderBottom: `1px solid ${PANEL_BORDER}` }}
            >
              <span style={{ color: complete || isCurrent ? ACCENT : TEXT_FAINT, flexShrink: 0, marginTop: 1 }}>
                {complete ? <CheckCircle2 size={18} /> : <Circle size={18} />}
              </span>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
                  <span style={{ color: complete ? TEXT_FAINT : TEXT_STRONG, fontSize: FS.md, fontWeight: 600 }}>
                    {t(`quest.${quest.key}.title` as Key)}
                    {complete && <span className="sr-only">, {t("a11y.done")}</span>}
                  </span>
                  <span style={{ color: complete ? TEXT_FAINT : GOLD, fontSize: FS.xs, fontWeight: 600 }}>
                    +{fmt.n(QUEST_REWARD_CREDITS)} {t("noun.credit", QUEST_REWARD_CREDITS)}
                  </span>
                </div>
                {isCurrent && (
                  <p style={{ margin: 0, color: TEXT_COLOR, fontSize: FS.sm, lineHeight: 1.5 }}>
                    {(t as (k: Key, n?: number) => string)(questBodyKey(quest, touch) as Key, quest.amount)}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <ConfirmDialog
        open={confirmingSkip}
        title={t("quest.skipTitle")}
        detail={t("quest.skipDetail", `${fmt.n(forfeit)} ${t("noun.credit", forfeit)}`)}
        confirmLabel={t("quest.skipConfirm")}
        busy={skipping}
        onConfirm={() => void skip()}
        onCancel={() => setConfirmingSkip(false)}
      />
    </SidePanel>
  );
}
