import { describe, it, expect } from "vitest";
import {
  isValidReferralCode,
  referralLink,
  REFERRAL_CODE_LEN,
  REFERRAL_QUALIFY_TOTAL_ENERGY,
  REFERRAL_REWARD_CREDITS,
} from "./constants";
import { referralCounts } from "./referral";

// `isValidReferralCode` is the client half of a contract whose other half is
// `sanitize_referral_code` in server/spacetimedb/src/lib.rs. These cases are deliberately
// the same ones the Rust tests use, so a change to one alphabet or length fails on both
// sides rather than silently letting the client reject codes the server issues.
describe("isValidReferralCode", () => {
  it("accepts a canonical code", () => {
    expect(isValidReferralCode("K7QMX2")).toBe(true);
  });

  it("is case-insensitive and tolerates surrounding whitespace", () => {
    expect(isValidReferralCode("k7qmx2")).toBe(true);
    expect(isValidReferralCode("  K7QMX2 ")).toBe(true);
  });

  it("rejects the wrong length", () => {
    expect(isValidReferralCode("")).toBe(false);
    expect(isValidReferralCode("K7QMX")).toBe(false);
    expect(isValidReferralCode("K7QMX22")).toBe(false);
  });

  it("rejects characters outside the alphabet", () => {
    expect(isValidReferralCode("K7QM-2")).toBe(false);
    expect(isValidReferralCode("K7QMX!")).toBe(false);
  });

  it("rejects the ambiguous glyphs the generator never emits", () => {
    // I/O/0/1 are excluded server-side so a code survives being read aloud. Accepting
    // them here would send a guaranteed-unknown code to the server on every typo.
    for (const code of ["IKQMX2", "OKQMX2", "0KQMX2", "1KQMX2"]) {
      expect(isValidReferralCode(code)).toBe(false);
    }
  });
});

describe("referralLink", () => {
  it("builds the shareable URL the App reads back", () => {
    expect(referralLink("https://www.swarm-mmo.com", "K7QMX2")).toBe(
      "https://www.swarm-mmo.com/?ref=K7QMX2"
    );
  });
});

describe("referralCounts", () => {
  it("reports zeroes for a player who has invited nobody", () => {
    expect(referralCounts([])).toEqual({ invited: 0, rewarded: 0, creditsEarned: 0 });
  });

  it("counts pending invites without crediting them", () => {
    expect(referralCounts([{ paid: false, rewardMultiplier: 1 }, { paid: false, rewardMultiplier: 2 }])).toEqual({
      invited: 2,
      rewarded: 0,
      creditsEarned: 0,
    });
  });

  it("credits only the invites that paid out", () => {
    expect(referralCounts([
      { paid: true, rewardMultiplier: 1 },
      { paid: false, rewardMultiplier: 1 },
      { paid: true, rewardMultiplier: 1 },
    ])).toEqual({
      invited: 3,
      rewarded: 2,
      creditsEarned: 2 * REFERRAL_REWARD_CREDITS,
    });
  });

  it("credits a campaign invite at its multiplier", () => {
    expect(referralCounts([{ paid: true, rewardMultiplier: 2 }, { paid: true, rewardMultiplier: 1 }])).toEqual({
      invited: 2,
      rewarded: 2,
      creditsEarned: 3 * REFERRAL_REWARD_CREDITS,
    });
  });
});

describe("referral constants mirror the server", () => {
  // Drift guard. These four values also appear in server/spacetimedb/src/lib.rs and in
  // the wiki copy; this fails loudly on a one-sided edit.
  it("matches the values documented on /wiki/cosmetics", () => {
    expect(REFERRAL_REWARD_CREDITS).toBe(100);
    expect(REFERRAL_QUALIFY_TOTAL_ENERGY).toBe(1000);
    expect(REFERRAL_CODE_LEN).toBe(6);
  });
});
