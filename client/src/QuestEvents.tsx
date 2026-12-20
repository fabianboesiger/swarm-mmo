import { useEffect } from "react";
import type { DbConnection, EventContext } from "./generated";
import type { PlayerQuest } from "./generated/types";
import { hexOf } from "./identityHex";
import { QUEST_CONQUER_SUN } from "./constants";
import { useFmt, useT } from "./i18n";
import type { Key } from "./i18n";
import { QUESTS, questProgress, sumRewards } from "./quests";
import { questRewardText } from "./questRewardText";
import { showToast, SUCCESS_TOAST_MS } from "./toast";
import { trackOnce, wasTracked } from "./track";
import { lateFunnelEvents, TUTORIAL_STARTED_KEY } from "./funnelBackfill";
import { safeLocal } from "./storage";

/** Completions closer together than this are one moment: a later quest closing the ones
 *  before it lands as several rows in one transaction. */
const BATCH_MS = 150;

/**
 * Reacts to the server recording a quest: a toast naming it and its reward, a one-time
 * analytics event per quest (`quest_<key>`, then `tutorial_complete`), and once the last
 * one is done, a second toast naming the top-bar panels that just appeared.
 *
 * A skip (the `skip_tutorial` reducer) records every outstanding quest at once and pays
 * nothing, so it gets neither the quest toast nor the per-quest events: only
 * `tutorial_skipped`, `tutorial_complete` and the panels toast.
 *
 * Only live completions get a toast. The rows a fresh subscription delivers are history,
 * and a toast for each of them on every load would be noise. Their analytics events are
 * still owed, though: a phone switched away mid-flight completes quests nobody saw, so the
 * history is checked once for steps this browser never reported (funnelBackfill.ts).
 * Renders nothing.
 */
export default function QuestEvents({ conn, myIdentity, onReward, onFirstQuest }: {
  conn: DbConnection;
  myIdentity: string;
  /** Called with each live, paid completion: the HUD pulses the credit figure. */
  onReward: () => void;
  /** Called once the first quest is done live: the HUD tour starts. */
  onFirstQuest: () => void;
}) {
  const t = useT();
  const fmt = useFmt();
  useEffect(() => {
    let pending: number[] = [];
    let skipped = false;
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let unlockTimer: ReturnType<typeof setTimeout> | null = null;
    let tourTimer: ReturnType<typeof setTimeout> | null = null;

    const flush = () => {
      flushTimer = null;
      const kinds = pending;
      const wasSkip = skipped;
      pending = [];
      skipped = false;
      // The furthest quest in the batch names the toast; the reward covers all of them.
      const latest = [...QUESTS].reverse().find((q) => kinds.includes(q.kind));
      if (!latest) return;
      if (wasSkip) {
        trackOnce("tutorial_skipped");
      } else {
        const doneNow = [...conn.db.player_quest2.iter()]
          .filter((q) => hexOf(q.playerId) === myIdentity)
          .map((q) => q.questKind);
        const next = questProgress(doneNow).current;
        const reward = questRewardText(t, fmt, sumRewards(kinds));
        showToast(
          t("quest.toast.complete", t(`quest.${latest.key}.title` as Key)),
          "success",
          next ? t("quest.toast.rewardNext", reward, t(`quest.${next.key}.title` as Key)) : reward,
        );
        onReward();
        // The HUD tour waits for the quest card to go, so the two never sit on each other.
        if (kinds.includes(QUESTS[0].kind)) tourTimer = setTimeout(onFirstQuest, SUCCESS_TOAST_MS);
        for (const q of QUESTS) if (kinds.includes(q.kind)) trackOnce(`quest_${q.key}`);
      }

      const done = [...conn.db.player_quest2.iter()]
        .filter((q) => hexOf(q.playerId) === myIdentity)
        .map((q) => q.questKind);
      // Tech opens with the sun quest, which pays the energy for its first level; the rest
      // of the top bar opens when the tutorial is done.
      const tutorialDone = questProgress(done).tutorialDone;
      if (tutorialDone) trackOnce("tutorial_complete");
      const names = [
        ...(kinds.includes(QUEST_CONQUER_SUN) ? [t("rim.tech")] : []),
        ...(tutorialDone ? [t("topbar.clan"), t("topbar.command"), t("topbar.skins")] : []),
      ];
      if (names.length > 0) {
        // After the quest toast has had its turn: there is one toast slot, and the
        // second would otherwise replace the first before it could be read. A skip shows
        // no quest toast, so it has nothing to wait for.
        unlockTimer = setTimeout(() => showToast(t("quest.toast.unlocked", names.join(", "))), wasSkip ? 0 : SUCCESS_TOAST_MS);
      }
    };

    let backfillTimer: ReturnType<typeof setTimeout> | null = null;
    const backfill = () => {
      backfillTimer = null;
      const done = [...conn.db.player_quest2.iter()]
        .filter((q) => hexOf(q.playerId) === myIdentity)
        .map((q) => q.questKind);
      const startedHere = safeLocal.getItem(TUTORIAL_STARTED_KEY) === "1";
      for (const name of lateFunnelEvents(done, startedHere, (e) => wasTracked(e))) {
        trackOnce(name, { late: true });
      }
    };
    const scheduleBackfill = () => {
      if (backfillTimer === null) backfillTimer = setTimeout(backfill, BATCH_MS);
    };
    // The subscription may already be applied when this mounts, or may still be arriving.
    scheduleBackfill();

    const onInsert = (ctx: EventContext, row: PlayerQuest) => {
      if (ctx.event.tag !== "Reducer" && ctx.event.tag !== "Transaction") {
        if (hexOf(row.playerId) === myIdentity) scheduleBackfill();
        return;
      }
      if (hexOf(row.playerId) !== myIdentity) return;
      if (ctx.event.tag === "Reducer" && ctx.event.value.reducer.name === "skip_tutorial") skipped = true;
      pending.push(row.questKind);
      if (flushTimer === null) flushTimer = setTimeout(flush, BATCH_MS);
    };
    conn.db.player_quest2.onInsert(onInsert);
    return () => {
      conn.db.player_quest2.removeOnInsert(onInsert);
      if (flushTimer !== null) clearTimeout(flushTimer);
      if (unlockTimer !== null) clearTimeout(unlockTimer);
      if (tourTimer !== null) clearTimeout(tourTimer);
      if (backfillTimer !== null) clearTimeout(backfillTimer);
    };
    // The callbacks are state setters from App, stable across renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn, myIdentity, t, fmt]);
  return null;
}
