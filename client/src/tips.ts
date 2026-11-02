// The load-time tips: which ones exist, which ones apply, and whether the player wants them.
//
// A registry rather than JSX, for the same reason QUESTS in QuestPanel.tsx is one: the prose
// is a translation and the figures the prose quotes are balance constants, so an entry holds
// a catalogue key and the numbers to feed it and never the sentence itself.
//
// No React and no DOM at module scope: the vitest run has no jsdom, so the storage helpers
// below guard on `window` the way i18n/locale.ts does.
import { hiddenFlagEnabled, setHiddenFlagEnabled } from "./storage";
import {
  BLACK_HOLE_COLLAPSE_THRESHOLD,
  BLACK_HOLE_CONSUMPTION_START_PER_DAY,
  BLACK_HOLE_INSTABILITY_DAYS,
  BORDER_TOLL_DECAY_PCT_PER_DAY,
  BORDER_TOLL_OPEN_DAYS,
  GALAXY_GRACE_PERIOD_DAYS,
  REFERRAL_QUALIFY_TOTAL_ENERGY,
  REFERRAL_REWARD_CREDITS,
  TIPS_HIDDEN_KEY,
} from "./constants";

/** What the panel knows about the device and session when it picks a tip. */
export interface TipContext {
  /** A touchscreen, which has no keys to hold. Capability, not width: a tablet or a phone in
   *  landscape is wider than a phone and still has no keyboard. */
  touch: boolean;
  /** Whether the browser offers any install route: `canInstall || needsIosInstructions`. */
  canInstall: boolean;
}

export interface Tip {
  /** Catalogue key stem: `tips.<key>.title` and `tips.<key>.body`. */
  key: string;
  /** The balance figures the body quotes, in the order its entry takes them. */
  args?: number[];
  /** Omitted means the tip always applies. */
  eligible?: (ctx: TipContext) => boolean;
  /** About the late game. Reachable with Next tip, never the one a load opens on. */
  advanced?: boolean;
}

/**
 * Every tip, in registry order. `firstTipIndex` picks the starting point, so this order
 * only decides what Next tip walks to.
 *
 * The four shortcut tips are hidden on a touchscreen because none of them can be performed there,
 * and `touch` is hidden everywhere else for the same reason. `install` is gated on the
 * browser offering an install route (not Firefox on the desktop, not an already-installed
 * app): the tip carries its own Install button, or the iOS instructions, and has nothing to
 * offer without one.
 */
export const TIPS: Tip[] = [
  { key: "sendModifiers", eligible: (c) => !c.touch },
  { key: "automation", eligible: (c) => !c.touch },
  { key: "boxSelect", eligible: (c) => !c.touch },
  { key: "pan", eligible: (c) => !c.touch },
  { key: "touch", eligible: (c) => c.touch },
  { key: "install", eligible: (c) => c.canInstall },
  { key: "invite", args: [REFERRAL_REWARD_CREDITS, REFERRAL_QUALIFY_TOTAL_ENERGY], advanced: true },
  {
    key: "borderToll",
    args: [GALAXY_GRACE_PERIOD_DAYS, BORDER_TOLL_DECAY_PCT_PER_DAY, BORDER_TOLL_OPEN_DAYS],
    advanced: true,
  },
  { key: "collapse", args: [BLACK_HOLE_COLLAPSE_THRESHOLD], advanced: true },
  {
    key: "instability",
    args: [BLACK_HOLE_INSTABILITY_DAYS, BLACK_HOLE_CONSUMPTION_START_PER_DAY],
    advanced: true,
  },
];

/** The tips worth showing on this device. */
export function eligibleTips(ctx: TipContext): Tip[] {
  return TIPS.filter((tip) => tip.eligible?.(ctx) ?? true);
}

/**
 * Where to start the cycle in `tips`.
 *
 * A random basic tip, then Next tip steps forward one at a time. Re-rolling on every press
 * would let the same tip come up twice in a row, which reads as a broken button; stepping
 * means a player who keeps pressing sees every tip before any repeat. Advanced tips are left
 * for Next to reach: a load should not open on galaxy collapse. A list with no basic tip at
 * all starts anywhere.
 */
export function firstTipIndex(tips: readonly Tip[]): number {
  if (tips.length === 0) return 0;
  const basic = tips.flatMap((tip, i) => (tip.advanced ? [] : [i]));
  if (basic.length === 0) return Math.floor(Math.random() * tips.length);
  return basic[Math.floor(Math.random() * basic.length)];
}

/** Whether the load-time tip should be shown. Absent key means yes. */
export function tipsEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return hiddenFlagEnabled(TIPS_HIDDEN_KEY);
}

/**
 * Records the preference. Off writes the flag; on removes it, so the stored state matches
 * what a browser that has never seen the panel looks like.
 */
export function setTipsEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  setHiddenFlagEnabled(TIPS_HIDDEN_KEY, enabled);
}
