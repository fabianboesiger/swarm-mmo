import { REFERRAL_REWARD_CREDITS } from "./constants";

/** One `referral` row, narrowed to the fields the counters need. */
export interface ReferralRow {
  paid: boolean;
  /** Times the reward this invite pays: above 1 when the invitee joined during a campaign. */
  rewardMultiplier: number;
}

export interface ReferralCounts {
  /** Accounts created from this player's link. */
  invited: number;
  /** Of those, the ones that crossed the energy bar and paid out. */
  rewarded: number;
  /** Credits this player has earned from invites so far. */
  creditsEarned: number;
}

/**
 * Summarize a referrer's own `referral` rows for the invite panel.
 *
 * Kept out of the component so it can be tested without React, the same reason
 * `countGalaxySunControl` lives in gameLogic.ts. `creditsEarned` is derived rather than
 * read from the balance: the balance also holds purchases and meteorite winnings.
 */
export function referralCounts(rows: ReferralRow[]): ReferralCounts {
  const paid = rows.filter((r) => r.paid);
  return {
    invited: rows.length,
    rewarded: paid.length,
    creditsEarned: paid.reduce((sum, r) => sum + REFERRAL_REWARD_CREDITS * r.rewardMultiplier, 0),
  };
}
