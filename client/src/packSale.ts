// Bonus-credit sales on the real-money credit packs.
//
// A sale is a pure function of time and of the config in shared/balance.json (group
// `creditPacks`), so the panel and the Express server that writes the credits into the
// Stripe Checkout session compute the same answer without any table or scheduler. There are
// two kinds:
//
// - fixed sales on configured UTC dates, yearly (Christmas) or one-off (`at`);
// - irregular sales, one candidate per cycle, starting at a hashed offset inside the cycle.
//
// At most one sale is active at any instant. Fixed sales never overlap each other (that is a
// config error, thrown at load), and an irregular sale that would overlap a fixed one, or
// come within `min_gap_days` of it, is dropped entirely rather than shortened.
//
// No React or window access: client/server.ts imports this in Node.
import { CREDIT_PACK_CREDITS, FIXED_SALES, IRREGULAR_SALE } from "./balance.generated.js";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** Longest a sale may run. Keeps a yearly sale from overlapping its own next occurrence. */
const MAX_DURATION_HOURS = 30 * 24;
/** Years the yearly-vs-yearly overlap check spans: two full leap cycles. */
const OVERLAP_CHECK_YEARS = { from: 2024, to: 2032 };

/** Extra credits per pack, in percent of the pack, keyed by the pack's base credits. */
export type BonusPct = ReadonlyMap<number, number>;

type Yearly = { month: number; day: number; minuteOfDay: number };

export type FixedSale = {
  id: string;
  start: { yearly: Yearly } | { atMs: number };
  durationMs: number;
  bonus: BonusPct;
};

export type IrregularSale = {
  enabled: boolean;
  anchorMs: number;
  cycleMs: number;
  durationMs: number;
  minGapMs: number;
  /** Number of whole-hour start offsets a sale can take inside its cycle. */
  offsetSlots: number;
  bonus: BonusPct;
};

export type SaleConfig = {
  packs: readonly number[];
  irregular: IrregularSale;
  fixed: readonly FixedSale[];
};

export type ActiveSale = {
  kind: "fixed" | "irregular";
  /** The fixed sale's id, or `irregular-<cycle>`. Written into the Stripe metadata. */
  id: string;
  startsAtMs: number;
  endsAtMs: number;
  bonus: BonusPct;
};

type Window = { startMs: number; endMs: number };

function fail(msg: string): never {
  throw new Error(`creditPacks config: ${msg}`);
}

function record(v: unknown, what: string): Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(`${what} must be an object`);
  return v as Record<string, unknown>;
}

function positiveInt(v: unknown, what: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1) fail(`${what} must be a positive integer`);
  return v;
}

/** `YYYY-MM-DDTHH:mmZ`, rejected unless it names a real instant (no 02-30). */
function parseInstant(v: unknown, what: string): number {
  const m = typeof v === "string" ? /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})Z$/.exec(v) : null;
  if (!m) fail(`${what} must look like 2026-11-27T00:00Z`);
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const ms = Date.UTC(y, mo - 1, d, h, mi);
  const back = new Date(ms);
  if (back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d || h > 23 || mi > 59) fail(`${what} is not a real date`);
  return ms;
}

/** `MM-DDTHH:mm`. 02-29 is refused: it would not occur in most years. */
function parseYearly(v: unknown, what: string): Yearly {
  const m = typeof v === "string" ? /^(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v) : null;
  if (!m) fail(`${what} must look like 12-24T00:00`);
  const [month, day, h, mi] = m.slice(1).map(Number);
  const probe = new Date(Date.UTC(2025, month - 1, day));
  if (month < 1 || month > 12 || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day || h > 23 || mi > 59) {
    fail(`${what} is not a date that occurs every year`);
  }
  return { month, day, minuteOfDay: h * 60 + mi };
}

function parseBonus(v: unknown, packs: readonly number[], what: string): BonusPct {
  const raw = record(v, what);
  const bonus = new Map<number, number>();
  for (const [key, pct] of Object.entries(raw)) {
    const pack = Number(key);
    if (!packs.includes(pack)) fail(`${what} names ${key}, which is not a pack`);
    if (typeof pct !== "number" || !Number.isInteger(pct) || pct < 1 || pct > 100) {
      fail(`${what}.${key} must be a whole percent from 1 to 100`);
    }
    bonus.set(pack, pct);
  }
  for (const pack of packs) if (!bonus.has(pack)) fail(`${what} has no bonus for the ${pack} pack`);
  return bonus;
}

function parseDuration(v: unknown, what: string): number {
  const hours = positiveInt(v, what);
  if (hours > MAX_DURATION_HOURS) fail(`${what} is longer than ${MAX_DURATION_HOURS} hours`);
  return hours * HOUR_MS;
}

function overlaps(a: Window, b: Window): boolean {
  return a.startMs < b.endMs && b.startMs < a.endMs;
}

/** Every window of `sale` that intersects [fromMs, toMs). */
function fixedWindows(sale: FixedSale, fromMs: number, toMs: number): Window[] {
  const range = { startMs: fromMs, endMs: toMs };
  if ("atMs" in sale.start) {
    const w = { startMs: sale.start.atMs, endMs: sale.start.atMs + sale.durationMs };
    return overlaps(w, range) ? [w] : [];
  }
  const { month, day, minuteOfDay } = sale.start.yearly;
  const out: Window[] = [];
  // The year before covers a window that started last year and runs past New Year.
  for (let y = new Date(fromMs).getUTCFullYear() - 1; y <= new Date(toMs).getUTCFullYear(); y++) {
    const startMs = Date.UTC(y, month - 1, day) + minuteOfDay * 60_000;
    const w = { startMs, endMs: startMs + sale.durationMs };
    if (overlaps(w, range)) out.push(w);
  }
  return out;
}

/** The windows used to prove a fixed sale overlaps no other. */
function checkWindows(sale: FixedSale): Window[] {
  if ("atMs" in sale.start) return fixedWindows(sale, sale.start.atMs, sale.start.atMs + sale.durationMs);
  return fixedWindows(
    sale,
    Date.UTC(OVERLAP_CHECK_YEARS.from, 0, 1),
    Date.UTC(OVERLAP_CHECK_YEARS.to, 0, 1),
  );
}

/**
 * Turns the generated constants into a config that cannot hold an invalid value. Throws on
 * any inconsistency, so a bad edit to balance.json fails `npm test` and server start.
 */
export function parseSaleConfig(raw: { packs: unknown; irregular: unknown; fixed: unknown }): SaleConfig {
  if (!Array.isArray(raw.packs) || raw.packs.length === 0) fail("CREDIT_PACK_CREDITS must list at least one pack");
  const packs = raw.packs.map((p, i) => positiveInt(p, `CREDIT_PACK_CREDITS[${i}]`));
  if (new Set(packs).size !== packs.length) fail("CREDIT_PACK_CREDITS has a duplicate");

  const ir = record(raw.irregular, "IRREGULAR_SALE");
  if (typeof ir.enabled !== "boolean") fail("IRREGULAR_SALE.enabled must be true or false");
  const cycleDays = positiveInt(ir.cycle_days, "IRREGULAR_SALE.cycle_days");
  const durationHours = positiveInt(ir.duration_hours, "IRREGULAR_SALE.duration_hours");
  const minGapDays = positiveInt(ir.min_gap_days, "IRREGULAR_SALE.min_gap_days");
  const offsetSlots = cycleDays * 24 - durationHours - minGapDays * 24 + 1;
  if (offsetSlots < 1) fail("IRREGULAR_SALE.cycle_days is too short for duration_hours plus min_gap_days");
  const irregular: IrregularSale = {
    enabled: ir.enabled,
    anchorMs: parseInstant(ir.anchor, "IRREGULAR_SALE.anchor"),
    cycleMs: cycleDays * DAY_MS,
    durationMs: durationHours * HOUR_MS,
    minGapMs: minGapDays * DAY_MS,
    offsetSlots,
    bonus: parseBonus(ir.bonus_pct, packs, "IRREGULAR_SALE.bonus_pct"),
  };

  if (!Array.isArray(raw.fixed)) fail("FIXED_SALES must be a list");
  const fixed = raw.fixed.map((entry, i): FixedSale => {
    const e = record(entry, `FIXED_SALES[${i}]`);
    if (typeof e.id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id)) {
      fail(`FIXED_SALES[${i}].id must be a lowercase slug`);
    }
    if (e.id.startsWith("irregular")) fail(`FIXED_SALES[${i}].id may not start with "irregular"`);
    const what = `FIXED_SALES.${e.id}`;
    if ((e.yearly === undefined) === (e.at === undefined)) fail(`${what} needs exactly one of yearly or at`);
    return {
      id: e.id,
      start: e.yearly !== undefined ? { yearly: parseYearly(e.yearly, `${what}.yearly`) } : { atMs: parseInstant(e.at, `${what}.at`) },
      durationMs: parseDuration(e.duration_hours, `${what}.duration_hours`),
      bonus: parseBonus(e.bonus_pct, packs, `${what}.bonus_pct`),
    };
  });
  const ids = fixed.map((s) => s.id);
  if (new Set(ids).size !== ids.length) fail("FIXED_SALES has a duplicate id");
  for (let i = 0; i < fixed.length; i++) {
    for (let j = i + 1; j < fixed.length; j++) {
      for (const w of checkWindows(fixed[i])) {
        if (fixedWindows(fixed[j], w.startMs, w.endMs).length > 0) {
          fail(`FIXED_SALES.${fixed[i].id} overlaps ${fixed[j].id} (${new Date(w.startMs).toISOString()})`);
        }
      }
    }
  }
  return { packs, irregular, fixed };
}

/** splitmix32's finaliser: a fixed, well-mixed integer hash. Pinned by a unit test. */
export function hash32(n: number): number {
  let z = (n + 0x9e3779b9) | 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return (z ^ (z >>> 16)) >>> 0;
}

/** The irregular sale window of `cycle`, before fixed sales are taken into account. */
export function irregularWindow(ir: IrregularSale, cycle: number): Window {
  const startMs = ir.anchorMs + cycle * ir.cycleMs + (hash32(cycle) % ir.offsetSlots) * HOUR_MS;
  return { startMs, endMs: startMs + ir.durationMs };
}

/** The sale active at `nowMs`, or null. */
export function activeSale(nowMs: number, config: SaleConfig = SALE_CONFIG): ActiveSale | null {
  for (const sale of config.fixed) {
    const [w] = fixedWindows(sale, nowMs, nowMs + 1);
    if (w) return { kind: "fixed", id: sale.id, startsAtMs: w.startMs, endsAtMs: w.endMs, bonus: sale.bonus };
  }
  const ir = config.irregular;
  if (!ir.enabled || nowMs < ir.anchorMs) return null;
  const cycle = Math.floor((nowMs - ir.anchorMs) / ir.cycleMs);
  const w = irregularWindow(ir, cycle);
  if (nowMs < w.startMs || nowMs >= w.endMs) return null;
  const guarded = w.startMs - ir.minGapMs;
  const guardedEnd = w.endMs + ir.minGapMs;
  if (config.fixed.some((s) => fixedWindows(s, guarded, guardedEnd).length > 0)) return null;
  return { kind: "irregular", id: `irregular-${cycle}`, startsAtMs: w.startMs, endsAtMs: w.endMs, bonus: ir.bonus };
}

/** Bonus credits a pack gives during `sale`. Throws on a pack that is not configured. */
export function bonusCredits(packCredits: number, sale: ActiveSale | null, config: SaleConfig = SALE_CONFIG): number {
  if (!config.packs.includes(packCredits)) throw new Error(`unknown credit pack ${packCredits}`);
  if (!sale) return 0;
  const pct = sale.bonus.get(packCredits);
  if (pct === undefined) throw new Error(`sale ${sale.id} has no bonus for the ${packCredits} pack`);
  return Math.floor((packCredits * pct) / 100);
}

/** The validated config from balance.json. Importing this module throws if it is invalid. */
export const SALE_CONFIG: SaleConfig = parseSaleConfig({
  packs: CREDIT_PACK_CREDITS,
  irregular: IRREGULAR_SALE,
  fixed: FIXED_SALES,
});
