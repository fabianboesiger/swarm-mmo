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
// come within `min_gap_days` of it or of a fixed invite event, is dropped entirely rather than
// shortened. The calendar
// logic itself is shared with the invite campaigns, in promoSchedule.ts.
//
// No React or window access: client/server.ts imports this in Node.
import { CREDIT_PACK_CREDITS, FIXED_SALES, IRREGULAR_SALE } from "./balance.generated.js";
import { CAMPAIGNS } from "./inviteCampaigns.js";
import {
  activePromo,
  fixedWindows,
  windowsBetween,
  parseFixed,
  parseIrregular,
  positiveInt,
  record,
  type FixedPromo,
  type IrregularPromo,
  type Window,
  type YieldsTo,
} from "./promoSchedule.js";

export { hash32, irregularWindow } from "./promoSchedule.js";

/** Extra credits per pack, in percent of the pack, keyed by the pack's base credits. */
export type BonusPct = ReadonlyMap<number, number>;

export type FixedSale = FixedPromo & { bonus: BonusPct };

export type IrregularSale = IrregularPromo & { bonus: BonusPct };

export type SaleConfig = {
  packs: readonly number[];
  irregular: IrregularSale;
  fixed: readonly FixedSale[];
  /** Planned invite events a random sale must keep its gap from, like a fixed sale. */
  inviteEvents: readonly FixedPromo[];
};

export type ActiveSale = {
  kind: "fixed" | "irregular";
  /** The fixed sale's id, or `irregular-<cycle>`. Written into the Stripe metadata. */
  id: string;
  startsAtMs: number;
  endsAtMs: number;
  bonus: BonusPct;
};

export type { Window };

function fail(msg: string): never {
  throw new Error(`creditPacks config: ${msg}`);
}

function parseBonus(v: unknown, packs: readonly number[], what: string): BonusPct {
  const raw = record(v, what, fail);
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

/**
 * Turns the generated constants into a config that cannot hold an invalid value. Throws on
 * any inconsistency, so a bad edit to balance.json fails `npm test` and server start.
 */
export function parseSaleConfig(
  raw: { packs: unknown; irregular: unknown; fixed: unknown },
  inviteEvents: readonly FixedPromo[] = [],
): SaleConfig {
  if (!Array.isArray(raw.packs) || raw.packs.length === 0) fail("CREDIT_PACK_CREDITS must list at least one pack");
  const packs = raw.packs.map((p, i) => positiveInt(p, `CREDIT_PACK_CREDITS[${i}]`, fail));
  if (new Set(packs).size !== packs.length) fail("CREDIT_PACK_CREDITS has a duplicate");
  const irregular: IrregularSale = {
    ...parseIrregular(raw.irregular, "IRREGULAR_SALE", fail),
    bonus: parseBonus(record(raw.irregular, "IRREGULAR_SALE", fail).bonus_pct, packs, "IRREGULAR_SALE.bonus_pct"),
  };
  const fixed = parseFixed(raw.fixed, "FIXED_SALES", fail, (e, what) => ({
    bonus: parseBonus(e.bonus_pct, packs, `${what}.bonus_pct`),
  }));
  return { packs, irregular, fixed, inviteEvents };
}

/** What a random sale yields to besides the fixed sales: the planned invite events. */
function inviteEventBlocks(config: SaleConfig): YieldsTo {
  return (from, to) => config.inviteEvents.some((p) => fixedWindows(p, from, to).length > 0);
}

/** Every sale window intersecting [fromMs, toMs). */
export function saleWindowsBetween(fromMs: number, toMs: number, config: SaleConfig = SALE_CONFIG): Window[] {
  return windowsBetween(config, fromMs, toMs, inviteEventBlocks(config));
}

/** The sale active at `nowMs`, or null. */
export function activeSale(nowMs: number, config: SaleConfig = SALE_CONFIG): ActiveSale | null {
  const a = activePromo(config, nowMs, inviteEventBlocks(config));
  if (!a) return null;
  const bonus = a.kind === "fixed" ? a.promo.bonus : config.irregular.bonus;
  return { kind: a.kind, id: a.id, startsAtMs: a.startsAtMs, endsAtMs: a.endsAtMs, bonus };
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
export const SALE_CONFIG: SaleConfig = parseSaleConfig(
  { packs: CREDIT_PACK_CREDITS, irregular: IRREGULAR_SALE, fixed: FIXED_SALES },
  CAMPAIGNS.fixed,
);
