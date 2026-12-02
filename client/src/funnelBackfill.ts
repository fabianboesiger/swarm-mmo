// Funnel steps that happened while the page was not there to see them.
//
// `first_capture` and `quest_<key>` are sent when the row arrives live. A phone that is
// switched away while a swarm is in flight reconnects later, and the capture and the quest
// it completed then arrive as subscription history, which the live handlers ignore so a
// reload does not replay toasts. Without this the funnel loses exactly the mobile players
// it is meant to measure.
//
// Only for a browser that started the tutorial itself (marked by markTutorialStarted when
// `game_start` reports a new player): an old account signing in on a new device has
// finished quests too, months ago, and must not show up as a late completion today.
//
// Pure, so the unit test covers it without a DOM.
import { QUESTS, questProgress } from "./quests";
import { QUEST_CONQUER_PLANET } from "./constants";

export const TUTORIAL_STARTED_KEY = "ga_tutorial_started_here";

/**
 * The events to send late, in funnel order, given the quest kinds the server has recorded
 * and which events this browser already sent.
 *
 * `first_capture` is inferred from the first quest (own two planets), which a player only
 * completes by taking a planet. A skipped tutorial records every quest without the player
 * doing them, so after `tutorial_skipped` no quest event is inferred.
 */
export function lateFunnelEvents(
  doneKinds: Iterable<number>,
  startedHere: boolean,
  alreadySent: (name: string) => boolean,
): string[] {
  if (!startedHere || alreadySent("tutorial_skipped")) return [];
  const { done, tutorialDone } = questProgress(doneKinds);
  const events: string[] = [];
  if (done.has(QUEST_CONQUER_PLANET)) events.push("first_capture");
  for (const q of QUESTS) if (done.has(q.kind)) events.push(`quest_${q.key}`);
  if (tutorialDone) events.push("tutorial_complete");
  return events.filter((e) => !alreadySent(e));
}
