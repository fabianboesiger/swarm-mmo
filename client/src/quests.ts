// The tutorial quests: which ones exist, in what order, and where a player stands in them.
//
// A registry rather than JSX: the prose is a translation and the figures it quotes are
// balance constants, so an entry holds a catalogue key and the number to feed it and never
// the sentence itself. Mirrors QUEST_KINDS in server/spacetimedb/src/lib.rs, which decides
// completion; this side only presents it.
//
// No React here, so the vitest run can import it without a DOM. The hook that reads the
// table is `useQuestProgress`.
import {
  QUEST_CONQUER_PLANET,
  QUEST_CONQUER_SUN,
  QUEST_EXPAND,
  QUEST_EXPAND_PLANET_COUNT,
  QUEST_GATHER,
  QUEST_UPGRADE_PLANET,
  SUPERPROBE_COST,
  upgradeCost,
} from "./constants";

export type QuestKey = "conquerPlanet" | "expand" | "gather" | "upgradePlanet" | "conquerSun";

export interface Quest {
  /** Matches the server `quest_kind` column. */
  kind: number;
  /** Catalogue key stem: `quest.<key>.title` and `quest.<key>.body`. */
  key: QuestKey;
  /** The balance figure the body quotes, when it quotes one. */
  amount?: number;
  /** The body has a `quest.<key>.bodyTouch` variant, for a screen with no mouse or keys. */
  touchBody?: boolean;
}

/** Every quest, in the order the player meets them and the panel lists them. */
export const QUESTS: Quest[] = [
  { kind: QUEST_CONQUER_PLANET, key: "conquerPlanet", touchBody: true },
  { kind: QUEST_EXPAND, key: "expand", amount: QUEST_EXPAND_PLANET_COUNT },
  { kind: QUEST_GATHER, key: "gather", touchBody: true },
  { kind: QUEST_UPGRADE_PLANET, key: "upgradePlanet", amount: upgradeCost(1) },
  { kind: QUEST_CONQUER_SUN, key: "conquerSun", amount: SUPERPROBE_COST },
];

export interface QuestProgress {
  /** Kinds the server has recorded as complete. */
  done: ReadonlySet<number>;
  /** The first quest in order that is not done; absent once the tutorial is over. */
  current: Quest | undefined;
  /** Every quest is done. Gates the tips modal and the advanced top-bar panels. */
  tutorialDone: boolean;
}

/** Where a player stands, given the quest kinds the server has recorded for them. */
export function questProgress(doneKinds: Iterable<number>): QuestProgress {
  const done = new Set(doneKinds);
  const current = QUESTS.find((q) => !done.has(q.kind));
  return { done, current, tutorialDone: current === undefined };
}

/** The catalogue key of a quest's instructions on this device. */
export function questBodyKey(quest: Quest, touch: boolean): string {
  return touch && quest.touchBody ? `quest.${quest.key}.bodyTouch` : `quest.${quest.key}.body`;
}

/** What the goal chip measures a quest by. */
export interface QuestMeterInputs {
  /** Planets the player owns. */
  planets: number;
  /** The largest garrison on any one of the player's planets. */
  maxGarrison: number;
}

/**
 * How far along the current quest is, as `{ have, need }`, for the quests that have a
 * number to count towards; null for the ones that are a single action (take a planet, send
 * between two of yours, take a sun). The upgrade quest counts the best planet's garrison
 * against the first upgrade's price, which is the wait the playtests found unreadable.
 */
export function questMeter(quest: Quest, inputs: QuestMeterInputs): { have: number; need: number } | null {
  switch (quest.key) {
    case "expand":
      return { have: Math.min(inputs.planets, quest.amount!), need: quest.amount! };
    case "upgradePlanet":
      return { have: Math.min(inputs.maxGarrison, quest.amount!), need: quest.amount! };
    default:
      return null;
  }
}
