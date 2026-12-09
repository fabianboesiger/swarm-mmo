// The promotion calendar: when credit pack sales and double-invite campaigns run, as pure
// functions of time and of the schedules in shared/balance.json.
//
// A calendar has fixed promotions on configured UTC dates, yearly or one-off, and one
// irregular promotion: a candidate per cycle, starting at a hashed whole-hour offset inside
// it. Fixed promotions take precedence. The irregular one keeps `min_gap_days` from every
// fixed promotion of its calendar and from whatever else it is told to yield to; it tries up
// to `attempts` offsets per cycle and is skipped for that cycle only if none keeps its
// distance.
//
// server/spacetimedb/src/promo.rs is the same logic in Rust, because the module decides
// whether an invite was made during a campaign. shared/fixtures/promo-calendar.json is that
// copy's output over five years, and promoCalendar.parity.test.ts checks this one against it.
//
// No React or window access: client/server.ts imports this in Node.

export const HOUR_MS = 3_600_000;
export const DAY_MS = 24 * HOUR_MS;
/** Longest a promotion may run. Keeps a yearly one from overlapping its own next occurrence. */
const MAX_DURATION_HOURS = 30 * 24;
/** Years the yearly-vs-yearly overlap check spans: two full leap cycles. */
const OVERLAP_CHECK_YEARS = { from: 2024, to: 2032 };

export type Window = { startMs: number; endMs: number };

type Yearly = { month: number; day: number; minuteOfDay: number };

export type FixedPromo = {
  id: string;
  start: { yearly: Yearly } | { atMs: number };
  durationMs: number;
};

export type IrregularPromo = {
  enabled: boolean;
  anchorMs: number;
  cycleMs: number;
  durationMs: number;
  minGapMs: number;
  /** Number of whole-hour start offsets a promotion can take inside its cycle. */
  offsetSlots: number;
  /** Mixed into the hash, so two calendars on the same cycle pick different offsets. */
  salt: number;
  /** Offsets tried per cycle before the cycle is skipped. */
  attempts: number;
};

export type Calendar<F extends FixedPromo = FixedPromo, I extends IrregularPromo = IrregularPromo> = {
  fixed: readonly F[];
  irregular: I;
};

/** Whether anything this calendar yields to touches `[fromMs, toMs)`. */
export type YieldsTo = (fromMs: number, toMs: number) => boolean;

export const never: YieldsTo = () => false;

/** What reports a config error. Each caller names its own config in the message. */
export type Fail = (msg: string) => never;

export function record(v: unknown, what: string, fail: Fail): Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(`${what} must be an object`);
  return v as Record<string, unknown>;
}

export function positiveInt(v: unknown, what: string, fail: Fail): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1) fail(`${what} must be a positive integer`);
  return v;
}

/**
 * `YYYY-MM-DDTHH:mmZ` as Unix milliseconds, rejected unless it names a real instant (no
 * 02-30). The Rust codegen's `parse_utc_instant` applies the same rules.
 */
export function parseInstant(v: unknown, what: string, fail: Fail): number {
  const m = typeof v === "string" ? /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})Z$/.exec(v) : null;
  if (!m) fail(`${what} must look like 2026-11-27T00:00Z`);
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const ms = Date.UTC(y, mo - 1, d, h, mi);
  const back = new Date(ms);
  if (back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d || h > 23 || mi > 59) fail(`${what} is not a real date`);
  return ms;
}

/** `MM-DDTHH:mm`. 02-29 is refused: it would not occur in most years. */
function parseYearly(v: unknown, what: string, fail: Fail): Yearly {
  const m = typeof v === "string" ? /^(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v) : null;
  if (!m) fail(`${what} must look like 12-24T00:00`);
  const [month, day, h, mi] = m.slice(1).map(Number);
  const probe = new Date(Date.UTC(2025, month - 1, day));
  if (month < 1 || month > 12 || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day || h > 23 || mi > 59) {
    fail(`${what} is not a date that occurs every year`);
  }
  return { month, day, minuteOfDay: h * 60 + mi };
}

function parseDuration(v: unknown, what: string, fail: Fail): number {
  const hours = positiveInt(v, what, fail);
  if (hours > MAX_DURATION_HOURS) fail(`${what} is longer than ${MAX_DURATION_HOURS} hours`);
  return hours * HOUR_MS;
}

/**
 * A list of fixed promotions, validated: slug ids, unique, exactly one of `yearly` or `at`,
 * and no two overlapping. `extra` reads whatever else an entry carries (a sale's bonus).
 */
export function parseFixed<X>(
  raw: unknown,
  name: string,
  fail: Fail,
  extra: (e: Record<string, unknown>, what: string) => X,
): (FixedPromo & X)[] {
  if (!Array.isArray(raw)) fail(`${name} must be a list`);
  const fixed = raw.map((entry, i): FixedPromo & X => {
    const e = record(entry, `${name}[${i}]`, fail);
    if (typeof e.id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id)) fail(`${name}[${i}].id must be a lowercase slug`);
    if (e.id.startsWith("irregular")) fail(`${name}[${i}].id may not start with "irregular"`);
    const what = `${name}.${e.id}`;
    if ((e.yearly === undefined) === (e.at === undefined)) fail(`${what} needs exactly one of yearly or at`);
    return {
      id: e.id,
      start:
        e.yearly !== undefined
          ? { yearly: parseYearly(e.yearly, `${what}.yearly`, fail) }
          : { atMs: parseInstant(e.at, `${what}.at`, fail) },
      durationMs: parseDuration(e.duration_hours, `${what}.duration_hours`, fail),
      ...extra(e, what),
    };
  });
  const ids = fixed.map((s) => s.id);
  if (new Set(ids).size !== ids.length) fail(`${name} has a duplicate id`);
  for (let i = 0; i < fixed.length; i++) {
    for (let j = i + 1; j < fixed.length; j++) {
      for (const w of checkWindows(fixed[i])) {
        if (fixedWindows(fixed[j], w.startMs, w.endMs).length > 0) {
          fail(`${name}.${fixed[i].id} overlaps ${fixed[j].id} (${new Date(w.startMs).toISOString()})`);
        }
      }
    }
  }
  return fixed;
}

/** An irregular promotion, validated. `salt` defaults to 0 and `attempts` to 1. */
export function parseIrregular(raw: unknown, name: string, fail: Fail): IrregularPromo {
  const ir = record(raw, name, fail);
  if (typeof ir.enabled !== "boolean") fail(`${name}.enabled must be true or false`);
  const cycleDays = positiveInt(ir.cycle_days, `${name}.cycle_days`, fail);
  const durationMs = parseDuration(ir.duration_hours, `${name}.duration_hours`, fail);
  const minGapDays = positiveInt(ir.min_gap_days, `${name}.min_gap_days`, fail);
  const offsetSlots = cycleDays * 24 - durationMs / HOUR_MS - minGapDays * 24 + 1;
  if (offsetSlots < 1) fail(`${name}.cycle_days is too short for duration_hours plus min_gap_days`);
  const salt = ir.salt ?? 0;
  if (typeof salt !== "number" || !Number.isInteger(salt) || salt < 0 || salt >= 2 ** 31) fail(`${name}.salt must be 0 to 2^31-1`);
  return {
    enabled: ir.enabled,
    anchorMs: parseInstant(ir.anchor, `${name}.anchor`, fail),
    cycleMs: cycleDays * DAY_MS,
    durationMs,
    minGapMs: minGapDays * DAY_MS,
    offsetSlots,
    salt,
    attempts: ir.attempts === undefined ? 1 : positiveInt(ir.attempts, `${name}.attempts`, fail),
  };
}

function overlaps(a: Window, b: Window): boolean {
  return a.startMs < b.endMs && b.startMs < a.endMs;
}

/** Every window of `p` that intersects [fromMs, toMs). */
export function fixedWindows(p: FixedPromo, fromMs: number, toMs: number): Window[] {
  const range = { startMs: fromMs, endMs: toMs };
  if ("atMs" in p.start) {
    const w = { startMs: p.start.atMs, endMs: p.start.atMs + p.durationMs };
    return overlaps(w, range) ? [w] : [];
  }
  const { month, day, minuteOfDay } = p.start.yearly;
  const out: Window[] = [];
  // The year before covers a window that started last year and runs past New Year.
  for (let y = new Date(fromMs).getUTCFullYear() - 1; y <= new Date(toMs).getUTCFullYear(); y++) {
    const startMs = Date.UTC(y, month - 1, day) + minuteOfDay * 60_000;
    const w = { startMs, endMs: startMs + p.durationMs };
    if (overlaps(w, range)) out.push(w);
  }
  return out;
}

/** The windows used to prove a fixed promotion overlaps no other. */
function checkWindows(p: FixedPromo): Window[] {
  if ("atMs" in p.start) return fixedWindows(p, p.start.atMs, p.start.atMs + p.durationMs);
  return fixedWindows(p, Date.UTC(OVERLAP_CHECK_YEARS.from, 0, 1), Date.UTC(OVERLAP_CHECK_YEARS.to, 0, 1));
}

/** splitmix32's finaliser: a fixed, well-mixed integer hash. Pinned on both sides. */
export function hash32(n: number): number {
  let z = (n + 0x9e3779b9) | 0;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
  return (z ^ (z >>> 16)) >>> 0;
}

/** The window `attempt` of `cycle` would take, before anything it yields to is considered. */
export function irregularWindow(ir: IrregularPromo, cycle: number, attempt = 0): Window {
  const key = (((cycle ^ ir.salt) >>> 0) + attempt * 0x10000) >>> 0;
  const startMs = ir.anchorMs + cycle * ir.cycleMs + (hash32(key) % ir.offsetSlots) * HOUR_MS;
  return { startMs, endMs: startMs + ir.durationMs };
}

function fixedBlocks(fixed: readonly FixedPromo[], fromMs: number, toMs: number): boolean {
  return fixed.some((p) => fixedWindows(p, fromMs, toMs).length > 0);
}

/** The window `cycle` actually runs, if any. */
function cycleWindow(cal: Calendar, cycle: number, yieldsTo: YieldsTo): Window | null {
  const ir = cal.irregular;
  for (let a = 0; a < ir.attempts; a++) {
    const w = irregularWindow(ir, cycle, a);
    const from = w.startMs - ir.minGapMs;
    const to = w.endMs + ir.minGapMs;
    if (!fixedBlocks(cal.fixed, from, to) && !yieldsTo(from, to)) return w;
  }
  return null;
}

/** Every window of `cal`, fixed or irregular, intersecting [fromMs, toMs). */
export function windowsBetween(cal: Calendar, fromMs: number, toMs: number, yieldsTo: YieldsTo = never): Window[] {
  const out = cal.fixed.flatMap((p) => fixedWindows(p, fromMs, toMs));
  const ir = cal.irregular;
  if (!ir.enabled || toMs <= ir.anchorMs) return out;
  const first = Math.max(0, Math.floor((fromMs - ir.anchorMs) / ir.cycleMs));
  const last = Math.floor((toMs - ir.anchorMs) / ir.cycleMs);
  for (let c = first; c <= last; c++) {
    const w = cycleWindow(cal, c, yieldsTo);
    if (w && overlaps(w, { startMs: fromMs, endMs: toMs })) out.push(w);
  }
  return out;
}

export type ActivePromo<F> =
  | { kind: "fixed"; id: string; promo: F; startsAtMs: number; endsAtMs: number }
  | { kind: "irregular"; id: string; startsAtMs: number; endsAtMs: number };

/** The promotion of `cal` running at `nowMs`, or null. */
export function activePromo<F extends FixedPromo>(
  cal: Calendar<F>,
  nowMs: number,
  yieldsTo: YieldsTo = never,
): ActivePromo<F> | null {
  for (const p of cal.fixed) {
    const [w] = fixedWindows(p, nowMs, nowMs + 1);
    if (w) return { kind: "fixed", id: p.id, promo: p, startsAtMs: w.startMs, endsAtMs: w.endMs };
  }
  const ir = cal.irregular;
  if (!ir.enabled || nowMs < ir.anchorMs) return null;
  const cycle = Math.floor((nowMs - ir.anchorMs) / ir.cycleMs);
  const w = cycleWindow(cal, cycle, yieldsTo);
  if (!w || nowMs < w.startMs || nowMs >= w.endMs) return null;
  return { kind: "irregular", id: `irregular-${cycle}`, startsAtMs: w.startMs, endsAtMs: w.endMs };
}
