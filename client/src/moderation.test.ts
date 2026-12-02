import { describe, expect, it } from "vitest";
import {
  ALL_MOD_KINDS,
  groupReports,
  REPORT_CATEGORIES,
  reportCategoryKey,
  cardActions,
  isNeedsCosign,
  liftingBinding,
  modKindKey,
  needsSecondModerator,
  NO_SANCTION,
  sanctionStatus,
} from "./moderation";
import {
  MOD_BAN,
  MOD_LIFT_BAN,
  MOD_MUTE,
  MOD_REMOVE,
  MOD_SOLO_BAN_MAX_HOURS,
  MOD_UNMUTE,
  MOD_WARN,
  REPORT_AUTOMATIC,
} from "./balance.generated";
import { hasKey } from "./i18n/t";

const row = (over: Partial<Parameters<typeof sanctionStatus>[0] & object> = {}) => ({
  banUntilMs: 0n,
  permanent: false,
  banReason: "",
  banBinding: false,
  muteUntilMs: 0n,
  muteReason: "",
  muteBinding: false,
  ...over,
});

describe("sanctionStatus", () => {
  it("reads nothing from a missing row", () => {
    expect(sanctionStatus(undefined, 1000)).toEqual(NO_SANCTION);
  });

  it("expires by the clock", () => {
    const s = row({ banUntilMs: 2000n, banReason: "spam", muteUntilMs: 1500n });
    expect(sanctionStatus(s, 1000).banned).toBe(true);
    expect(sanctionStatus(s, 1000).muted).toBe(true);
    expect(sanctionStatus(s, 1600).muted).toBe(false);
    expect(sanctionStatus(s, 2000).banned).toBe(false);
    expect(sanctionStatus(s, 2000).banReason).toBe("");
  });

  it("treats a removal as a ban with no end", () => {
    const s = sanctionStatus(row({ permanent: true, banReason: "x" }), 1e15);
    expect(s.banned).toBe(true);
    expect(s.banUntil).toBe(0);
  });
});

describe("needsSecondModerator", () => {
  it("mirrors the solo limits on the server", () => {
    const solo = MOD_SOLO_BAN_MAX_HOURS * 60;
    expect(needsSecondModerator(MOD_BAN, solo, false)).toBe(false);
    expect(needsSecondModerator(MOD_BAN, solo + 1, false)).toBe(true);
    expect(needsSecondModerator(MOD_MUTE, solo + 1, false)).toBe(true);
    expect(needsSecondModerator(MOD_REMOVE, 0, false)).toBe(true);
    expect(needsSecondModerator(MOD_WARN, 0, false)).toBe(false);
    expect(needsSecondModerator(MOD_LIFT_BAN, 0, true)).toBe(true);
    expect(needsSecondModerator(MOD_UNMUTE, 0, false)).toBe(false);
  });
});

describe("cardActions", () => {
  it("offers the lift that matches what is in effect", () => {
    const banned = sanctionStatus(row({ banUntilMs: 10n ** 15n, banBinding: true }), 0);
    expect(cardActions(banned)).toContain(MOD_LIFT_BAN);
    expect(cardActions(banned)).not.toContain(MOD_BAN);
    expect(liftingBinding(MOD_LIFT_BAN, banned)).toBe(true);
    expect(cardActions(NO_SANCTION)).toContain(MOD_BAN);
    expect(cardActions(NO_SANCTION)).toContain(MOD_MUTE);
  });

  it("offers only lifting the ban on a removed player", () => {
    const removed = sanctionStatus(row({ permanent: true }), 0);
    expect(cardActions(removed)).toEqual([MOD_LIFT_BAN]);
  });
});

describe("labels", () => {
  it("names every action kind", () => {
    for (const k of ALL_MOD_KINDS) expect(hasKey(modKindKey(k)), `kind ${k}`).toBe(true);
  });

  it("recognises the cosign refusal", () => {
    expect(isNeedsCosign(new Error("needs_second_moderator"))).toBe(true);
    expect(isNeedsCosign(new Error("Player not found"))).toBe(false);
  });
});

describe("groupReports", () => {
  const r = (id: number, target: string, category: number, createdMs: number) => ({
    reportId: BigInt(id), targetHex: target, category, text: "", evidence: "", createdMs,
  });

  it("puts the most reported player first, then the most recent", () => {
    const groups = groupReports([
      r(1, "a", 1, 100),
      r(2, "b", 0, 300),
      r(3, "a", 1, 200),
      r(4, "c", 2, 400),
    ]);
    expect(groups.map((g) => g.targetHex)).toEqual(["a", "c", "b"]);
    expect(groups[0].reports.map((x) => Number(x.reportId))).toEqual([3, 1]);
    expect(groups[0].newestMs).toBe(200);
  });

  it("lists categories by how often they were picked", () => {
    const [g] = groupReports([r(1, "a", 3, 1), r(2, "a", 1, 2), r(3, "a", 1, 3)]);
    expect(g.categories).toEqual([1, 3]);
  });

  it("names every category", () => {
    for (const c of REPORT_CATEGORIES) expect(hasKey(reportCategoryKey(c)), `category ${c}`).toBe(true);
  });

  it("names the automatic category without offering it in the dialog", () => {
    expect(reportCategoryKey(REPORT_AUTOMATIC)).toBe("report.cat.automatic");
    expect(REPORT_CATEGORIES).not.toContain(REPORT_AUTOMATIC);
  });
});
