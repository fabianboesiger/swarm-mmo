// The tutorial quests: which ones exist, in what order, and where a player stands in them.
//
// A registry rather than JSX: the prose is a translation and the figures it quotes are
// balance constants, so an entry holds a catalogue key and the number to feed it and never
// the sentence itself. Mirrors QUEST_KINDS in server/spacetimedb/src/lib.rs, which decides
// completion; this side only presents it.
//
// The order follows how an expert expands (the bench bot): cheap rim planets first, probes
// moved toward unclaimed planets, sends from many planets at once, a sun and its energy,
// and an upgrade only once the rim is taken.
//
// No React here, so the vitest run can import it without a DOM. The hook that reads the
// table is `useQuestProgress`.
import {
  QUEST_CONQUER_PLANET,
  QUEST_CONQUER_RIM,
  QUEST_CONQUER_RIM_PLANET_COUNT,
  QUEST_CONQUER_SUN,
  QUEST_EXPAND,
  QUEST_EXPAND_PLANET_COUNT,
  QUEST_GATHER,
  QUEST_MULTI_SEND,
  QUEST_MULTI_SEND_SOURCES,
  QUEST_RESEARCH,
  QUEST_REWARD_CREDITS,
  QUEST_REWARD_CREDITS_DEFAULT,
  QUEST_REWARD_PROBES,
  QUEST_REWARD_PROBES_DEFAULT,
  QUEST_TAKE_RIM,
  QUEST_TAKE_RIM_PLANET_COUNT,
  QUEST_UPGRADE_PLANET,
  SUPERPROBE_COST,
  techStepCost,
  upgradeCost,
} from "./constants";
import { TECH_TYPE } from "./techTree";

export type QuestKey =
  | "conquerPlanet"
  | "takeRim"
  | "gather"
  | "multiSend"
  | "expand"
  | "conquerSun"
  | "research"
  | "conquerRim"
  | "upgradePlanet";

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
  { kind: QUEST_TAKE_RIM, key: "takeRim", amount: QUEST_TAKE_RIM_PLANET_COUNT, touchBody: true },
  { kind: QUEST_GATHER, key: "gather", touchBody: true },
  { kind: QUEST_MULTI_SEND, key: "multiSend", amount: QUEST_MULTI_SEND_SOURCES, touchBody: true },
  { kind: QUEST_EXPAND, key: "expand", amount: QUEST_EXPAND_PLANET_COUNT },
  { kind: QUEST_CONQUER_SUN, key: "conquerSun", amount: SUPERPROBE_COST },
  { kind: QUEST_RESEARCH, key: "research" },
  { kind: QUEST_CONQUER_RIM, key: "conquerRim", amount: QUEST_CONQUER_RIM_PLANET_COUNT },
  { kind: QUEST_UPGRADE_PLANET, key: "upgradePlanet", amount: upgradeCost(1) },
];

/** What completing a quest pays, once per account. */
export interface QuestReward {
  credits: number;
  probes: number;
  energy: number;
}

/**
 * A quest's reward. The sun quest pays the energy of Construction's first level, so the
 * research quest after it is affordable straight away; the server derives it the same way.
 */
export function questReward(kind: number): QuestReward {
  return {
    credits: QUEST_REWARD_CREDITS[kind] ?? QUEST_REWARD_CREDITS_DEFAULT,
    probes: QUEST_REWARD_PROBES[kind] ?? QUEST_REWARD_PROBES_DEFAULT,
    energy: kind === QUEST_CONQUER_SUN ? techStepCost(TECH_TYPE.construction, 0) : 0,
  };
}

/** The rewards of several quests added together. */
export function sumRewards(kinds: Iterable<number>): QuestReward {
  const total = { credits: 0, probes: 0, energy: 0 };
  for (const kind of kinds) {
    const r = questReward(kind);
    total.credits += r.credits;
    total.probes += r.probes;
    total.energy += r.energy;
  }
  return total;
}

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
 * number to count towards; null for the ones that are a single action. The upgrade quest
 * counts the best planet's garrison against the first upgrade's price.
 */
export function questMeter(quest: Quest, inputs: QuestMeterInputs): { have: number; need: number } | null {
  switch (quest.key) {
    case "takeRim":
    case "expand":
    case "conquerRim":
      return { have: Math.min(inputs.planets, quest.amount!), need: quest.amount! };
    case "upgradePlanet":
      return { have: Math.min(inputs.maxGarrison, quest.amount!), need: quest.amount! };
    default:
      return null;
  }
}
