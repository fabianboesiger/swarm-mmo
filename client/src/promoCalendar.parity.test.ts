// Pins this side's promotion calendar against the module's. server/spacetimedb/src/promo.rs
// decides whether an invite counts for a campaign, and `promo_calendar_fixture_is_current`
// writes every sale and campaign window it computes over five years to
// shared/fixtures/promo-calendar.json. The invite panel and Checkout must agree with it.
import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";
import { activeSale } from "./packSale";
import { activeReferralCampaign } from "./referralCampaign";

type Row = { id: string; startMs: number; endMs: number };
const fixture: { fromMs: number; toMs: number; sales: Row[]; campaigns: Row[] } = JSON.parse(
  readFileSync(new URL("../../shared/fixtures/promo-calendar.json", import.meta.url), "utf-8"),
);

/** Distinct windows `active` reports, scanned hourly like the Rust side. */
function scan(active: (t: number) => { id: string; startsAtMs: number; endsAtMs: number } | null): Row[] {
  const rows: Row[] = [];
  for (let t = fixture.fromMs; t < fixture.toMs; t += 3_600_000) {
    const a = active(t);
    if (!a) continue;
    const row = { id: a.id, startMs: a.startsAtMs, endMs: a.endsAtMs };
    const last = rows[rows.length - 1];
    if (!last || last.id !== row.id || last.startMs !== row.startMs || last.endMs !== row.endMs) rows.push(row);
  }
  return rows;
}

describe("promotion calendar parity", () => {
  it("has the same pack sales as the server", () => {
    expect(scan(activeSale)).toEqual(fixture.sales);
  });

  it("has the same invite campaigns as the server", () => {
    expect(scan((t) => activeReferralCampaign(t))).toEqual(fixture.campaigns);
  });
});
