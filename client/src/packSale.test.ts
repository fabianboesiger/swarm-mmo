import { describe, it, expect } from "vitest";
import {
  activeSale,
  bonusCredits,
  hash32,
  irregularWindow,
  parseSaleConfig,
  SALE_CONFIG,
  type SaleConfig,
} from "./packSale";
import { en } from "./i18n/en";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const PACKS = [100, 200, 500];
const BONUS = { "100": 10, "200": 15, "500": 25 };

const IRREGULAR = {
  enabled: true,
  anchor: "2026-01-05T00:00Z",
  cycle_days: 14,
  duration_hours: 48,
  min_gap_days: 3,
  bonus_pct: BONUS,
};

function config(fixed: unknown[] = [], irregular: Record<string, unknown> = {}): SaleConfig {
  return parseSaleConfig({ packs: PACKS, irregular: { ...IRREGULAR, ...irregular }, fixed });
}

const utc = (s: string) => Date.parse(s);

describe("hash32", () => {
  it("is pinned", () => {
    // Changing the hash moves every future irregular sale. Do it on purpose or not at all.
    expect(hash32(0)).toBe(2462723854);
    expect(hash32(1)).toBe(2527132011);
    expect(hash32(12345)).toBe(1200724404);
  });
});

describe("irregular sales", () => {
  const cfg = config();
  const ir = cfg.irregular;

  it("does nothing before the anchor", () => {
    expect(activeSale(utc("2026-01-04T23:59Z"), cfg)).toBeNull();
  });

  it("starts and ends exactly at its window", () => {
    const w = irregularWindow(ir, 3);
    expect(activeSale(w.startMs - 1, cfg)).toBeNull();
    expect(activeSale(w.startMs, cfg)).toMatchObject({ kind: "irregular", id: "irregular-3", endsAtMs: w.endMs });
    expect(activeSale(w.endMs - 1, cfg)?.id).toBe("irregular-3");
    expect(activeSale(w.endMs, cfg)).toBeNull();
  });

  it("keeps every window inside its cycle, spaced by the minimum gap, at varying offsets", () => {
    const offsets = new Set<number>();
    let onSale = 0;
    for (let c = 0; c < 1000; c++) {
      const w = irregularWindow(ir, c);
      const cycleStart = ir.anchorMs + c * ir.cycleMs;
      expect(w.startMs).toBeGreaterThanOrEqual(cycleStart);
      expect(w.endMs + ir.minGapMs).toBeLessThanOrEqual(cycleStart + ir.cycleMs);
      if (c > 0) expect(w.startMs - irregularWindow(ir, c - 1).endMs).toBeGreaterThanOrEqual(ir.minGapMs);
      offsets.add(w.startMs - cycleStart);
      onSale += w.endMs - w.startMs;
    }
    expect(offsets.size).toBeGreaterThan(100);
    expect(onSale / (1000 * ir.cycleMs)).toBeCloseTo(48 / (14 * 24), 6);
  });

  it("can be switched off", () => {
    const off = config([], { enabled: false });
    const w = irregularWindow(off.irregular, 3);
    expect(activeSale(w.startMs, off)).toBeNull();
  });
});

describe("fixed sales", () => {
  const xmas = { id: "christmas", yearly: "12-24T00:00", duration_hours: 72, bonus_pct: { "100": 20, "200": 30, "500": 50 } };
  const nye = { id: "new-year", yearly: "12-31T12:00", duration_hours: 48, bonus_pct: BONUS };
  const bf = { id: "black-friday-2026", at: "2026-11-27T00:00Z", duration_hours: 96, bonus_pct: BONUS };
  const cfg = config([xmas, nye, bf], { enabled: false });

  it("recurs every year with its own duration and bonus", () => {
    for (const y of [2026, 2031]) {
      expect(activeSale(utc(`${y}-12-23T23:59Z`), cfg)).toBeNull();
      const s = activeSale(utc(`${y}-12-24T00:00Z`), cfg);
      expect(s).toMatchObject({ kind: "fixed", id: "christmas", endsAtMs: utc(`${y}-12-27T00:00Z`) });
      expect(bonusCredits(500, s, cfg)).toBe(250);
      expect(activeSale(utc(`${y}-12-27T00:00Z`), cfg)).toBeNull();
    }
  });

  it("covers a window across New Year on both sides", () => {
    expect(activeSale(utc("2026-12-31T23:00Z"), cfg)?.id).toBe("new-year");
    const s = activeSale(utc("2027-01-01T10:00Z"), cfg);
    expect(s).toMatchObject({ id: "new-year", endsAtMs: utc("2027-01-02T12:00Z") });
  });

  it("runs a one-off only in its own year", () => {
    expect(activeSale(utc("2026-11-28T00:00Z"), cfg)?.id).toBe("black-friday-2026");
    expect(activeSale(utc("2027-11-28T00:00Z"), cfg)).toBeNull();
  });
});

describe("precedence", () => {
  // Place a fixed sale right on top of irregular cycle 2, then right after it.
  const probe = config();
  const w2 = irregularWindow(probe.irregular, 2);
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16) + "Z";

  it("drops an irregular sale that overlaps a fixed one, and reports the fixed one throughout", () => {
    const fixedStart = w2.startMs + 12 * HOUR;
    const cfg = config([{ id: "launch", at: iso(fixedStart), duration_hours: 24, bonus_pct: BONUS }]);
    expect(activeSale(w2.startMs, cfg)).toBeNull();
    expect(activeSale(fixedStart, cfg)?.id).toBe("launch");
    expect(activeSale(fixedStart + 24 * HOUR - 1, cfg)?.id).toBe("launch");
    expect(activeSale(fixedStart + 24 * HOUR, cfg)).toBeNull();
  });

  it("drops an irregular sale that comes within the minimum gap of a fixed one", () => {
    const cfg = config([{ id: "launch", at: iso(w2.endMs + 2 * DAY), duration_hours: 24, bonus_pct: BONUS }]);
    expect(activeSale(w2.startMs, cfg)).toBeNull();
    const far = config([{ id: "launch", at: iso(w2.endMs + 4 * DAY), duration_hours: 24, bonus_pct: BONUS }]);
    expect(activeSale(w2.startMs, far)?.id).toBe("irregular-2");
  });

  it("never has two sales at once in the shipped config, and fixed always wins", () => {
    const from = utc("2026-10-01T00:00Z");
    for (let t = from; t < from + 3 * 365 * DAY; t += HOUR) {
      const fixedHits = SALE_CONFIG.fixed.filter((s) => activeSale(t, { ...SALE_CONFIG, fixed: [s] })?.kind === "fixed");
      expect(fixedHits.length).toBeLessThanOrEqual(1);
      const s = activeSale(t);
      if (fixedHits.length === 1) expect(s).toMatchObject({ kind: "fixed", id: fixedHits[0].id });
    }
  });
});

describe("parseSaleConfig", () => {
  const ok = { id: "a", yearly: "06-01T00:00", duration_hours: 24, bonus_pct: BONUS };

  it("accepts the shipped config", () => {
    expect(SALE_CONFIG.packs).toEqual(PACKS);
  });

  it.each([
    ["overlapping yearly sales", [ok, { ...ok, id: "b", yearly: "06-01T12:00" }]],
    ["a one-off on top of a yearly sale", [ok, { id: "b", at: "2029-06-01T06:00Z", duration_hours: 2, bonus_pct: BONUS }]],
    ["an overlap across New Year", [
      { ...ok, yearly: "12-31T00:00", duration_hours: 72 },
      { ...ok, id: "b", yearly: "01-02T00:00" },
    ]],
    ["both yearly and at", [{ ...ok, at: "2026-01-01T00:00Z" }]],
    ["neither yearly nor at", [{ id: "a", duration_hours: 24, bonus_pct: BONUS }]],
    ["an impossible date", [{ ...ok, yearly: "02-30T00:00" }]],
    ["02-29", [{ ...ok, yearly: "02-29T00:00" }]],
    ["an unknown pack", [{ ...ok, bonus_pct: { ...BONUS, "300": 10 } }]],
    ["a missing pack", [{ ...ok, bonus_pct: { "100": 10, "200": 10 } }]],
    ["a percent out of range", [{ ...ok, bonus_pct: { ...BONUS, "500": 101 } }]],
    ["a duplicate id", [ok, { ...ok, yearly: "07-01T00:00" }]],
    ["a reserved id", [{ ...ok, id: "irregular" }]],
  ])("rejects %s", (_name, fixed) => {
    expect(() => config(fixed)).toThrow(/creditPacks config/);
  });

  it("rejects a cycle too short for the duration and gap", () => {
    expect(() => config([], { cycle_days: 3, duration_hours: 48, min_gap_days: 2 })).toThrow(/too short/);
  });
});

describe("bonusCredits", () => {
  it("floors, is zero without a sale, and refuses an unknown pack", () => {
    const cfg = config();
    const s = activeSale(irregularWindow(cfg.irregular, 0).startMs, cfg);
    expect(bonusCredits(100, s, cfg)).toBe(10);
    expect(bonusCredits(200, s, cfg)).toBe(30);
    expect(bonusCredits(500, s, cfg)).toBe(125);
    expect(bonusCredits(500, null, cfg)).toBe(0);
    expect(() => bonusCredits(300, s, cfg)).toThrow();
    const odd = parseSaleConfig({ packs: [33], irregular: { ...IRREGULAR, bonus_pct: { "33": 10 } }, fixed: [] });
    expect(bonusCredits(33, activeSale(irregularWindow(odd.irregular, 0).startMs, odd), odd)).toBe(3);
  });
});

describe("sale names", () => {
  it("has a catalogue name for every shipped fixed sale", () => {
    for (const sale of SALE_CONFIG.fixed) expect(Object.keys(en)).toContain(`sale.name.${sale.id}`);
    expect(Object.keys(en)).toContain("sale.name.irregular");
  });
});
