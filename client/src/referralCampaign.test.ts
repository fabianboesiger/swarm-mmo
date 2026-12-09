import { describe, it, expect } from "vitest";
import { activeReferralCampaign, CAMPAIGNS } from "./referralCampaign";
import { activeSale, parseSaleConfig, saleWindowsBetween, SALE_CONFIG } from "./packSale";
import { fixedWindows, irregularWindow, parseIrregular, windowsBetween } from "./promoSchedule";

const H = 3_600_000;
const DAY = 24 * H;
const utc = (s: string) => Date.parse(s);

describe("fixed invite campaigns", () => {
  it("run on Valentine's and Friendship Day every year, for 72 hours", () => {
    for (let y = 2027; y < 2031; y++) {
      for (const [id, date] of [["valentines", "02-14"], ["friendship-day", "07-30"]]) {
        const start = utc(`${y}-${date}T00:00Z`);
        expect(activeReferralCampaign(start - 1)?.id).not.toBe(id);
        expect(activeReferralCampaign(start)).toMatchObject({ kind: "fixed", id, endsAtMs: start + 72 * H });
        expect(activeReferralCampaign(start + 72 * H)?.id).not.toBe(id);
      }
    }
  });
});

describe("random invite campaigns", () => {
  const sales = (fixed: unknown[]) =>
    parseSaleConfig({
      packs: [100],
      irregular: { enabled: false, anchor: "2026-01-05T00:00Z", cycle_days: 28, duration_hours: 48, min_gap_days: 3, bonus_pct: { 100: 10 } },
      fixed,
    });
  const ir = parseIrregular(
    { enabled: true, anchor: "2026-01-05T00:00Z", cycle_days: 28, duration_hours: 48, min_gap_days: 3, salt: 1, attempts: 8 },
    "t",
    (m) => { throw new Error(m); },
  );
  const cal = { fixed: [], irregular: ir };
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16) + "Z";

  it("runs its first offset when nothing is near", () => {
    const w = irregularWindow(ir, 2);
    expect(activeReferralCampaign(w.startMs, cal, sales([]))).toMatchObject({ id: "irregular-2", endsAtMs: w.endMs });
  });

  it("moves to another offset when a sale is within the gap, never onto the sale", () => {
    const w = irregularWindow(ir, 2);
    const clash = sales([{ id: "s", at: iso(w.endMs + DAY), duration_hours: 24, bonus_pct: { 100: 10 } }]);
    expect(activeReferralCampaign(w.startMs, cal, clash)).toBeNull();
    const moved = irregularWindow(ir, 2, 1);
    const found = [0, 1, 2, 3, 4, 5, 6, 7].map((a) => irregularWindow(ir, 2, a)).find(
      (c) => windowsBetween(clash, c.startMs - 3 * DAY, c.endMs + 3 * DAY).length === 0,
    );
    expect(found).toBeDefined();
    expect(activeReferralCampaign(found!.startMs, cal, clash)).toMatchObject({ id: "irregular-2", endsAtMs: found!.endMs });
    expect(moved).not.toEqual(w);
  });

  it("never runs within three days of a sale in the shipped config", () => {
    let hours = 0;
    for (let t = utc("2026-10-05T00:00Z"); t < utc("2029-10-05T00:00Z"); t += H) {
      const c = activeReferralCampaign(t);
      if (c?.kind !== "irregular") continue;
      hours++;
      expect(saleWindowsBetween(c.startsAtMs - 3 * DAY, c.endsAtMs + 3 * DAY)).toEqual([]);
    }
    // Close to every 28-day cycle runs its 48 hours.
    expect(hours).toBeGreaterThanOrEqual((Math.floor((3 * 365) / 28) - 3) * 48);
  });

  it("random sales are dropped near a planned invite event, as near a fixed sale", () => {
    // Without the rule a random sale runs 12-14 Feb 2027, into Valentine's.
    expect(activeSale(utc("2027-02-13T00:00Z"))).toBeNull();
    const ir = SALE_CONFIG.irregular;
    for (let t = utc("2026-10-05T00:00Z"); t < utc("2031-01-01T00:00Z"); t += H) {
      const s = activeSale(t);
      if (s?.kind !== "irregular") continue;
      const near = CAMPAIGNS.fixed.filter((p) => fixedWindows(p, s.startsAtMs - ir.minGapMs, s.endsAtMs + ir.minGapMs).length > 0);
      expect(near.map((p) => p.id)).toEqual([]);
    }
  });

  it("is configured monthly, like the pack sales", () => {
    expect(CAMPAIGNS.irregular.cycleMs).toBe(28 * DAY);
    expect(SALE_CONFIG.irregular.cycleMs).toBe(28 * DAY);
  });
});
