import { DbConnection } from "./generated";
import { hexOf } from "./identityHex";
import { questProgress, type QuestProgress } from "./quests";
import { useDbChange } from "./useDbChange";

/**
 * Where the signed-in player stands in the tutorial quests, re-rendering as the server
 * records completions.
 *
 * Completion is server state (`player_quest2`), not something derived from the planet
 * cache: that cache only holds the current viewport, so a derived check flips back to
 * "not done" whenever the camera moves away from the player's own planets.
 *
 * Before the subscription delivers its first rows this reads as nothing done, which is the
 * safe side for every caller: a veteran sees the beginner layout for a moment rather than
 * a beginner seeing the full one.
 */
export function useQuestProgress(conn: DbConnection, myIdentity: string): QuestProgress {
  useDbChange([conn.db.player_quest2]);
  return questProgress(
    [...conn.db.player_quest2.iter()]
      .filter((q) => hexOf(q.playerId) === myIdentity)
      .map((q) => q.questKind),
  );
}
