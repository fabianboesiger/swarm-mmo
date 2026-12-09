//! The promotion calendar: credit pack sales and double-invite campaigns, as pure functions
//! of time and of the schedules in `shared/balance.json`.
//!
//! The Express server sells the packs, so the sale schedule itself is acted on in
//! TypeScript (`client/src/promoSchedule.ts`, `packSale.ts`). It is here as well because a
//! random invite campaign is skipped when it would come too close to a sale, and only the
//! module decides whether an invite was made during a campaign. `promo_calendar_fixture_is_current`
//! writes every window of a five-year span to shared/fixtures/promo-calendar.json, and
//! `promoCalendar.parity.test.ts` checks the TypeScript copy reproduces it.
//!
//! All windows are half-open `[start, end)` in Unix milliseconds, UTC.

pub const HOUR_MS: i64 = 3_600_000;
pub const DAY_MS: i64 = 24 * HOUR_MS;

/// When a fixed promotion starts.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum PromoStart {
    /// Every year on this date and minute.
    Yearly { month: i64, day: i64, minute_of_day: i64 },
    /// Once, at this instant.
    At(i64),
}

/// A promotion on configured dates.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct FixedPromo {
    pub id: &'static str,
    pub start: PromoStart,
    pub duration_ms: i64,
}

/// One candidate promotion per cycle, starting at a hashed whole-hour offset inside it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct IrregularPromo {
    pub enabled: bool,
    pub anchor_ms: i64,
    pub cycle_ms: i64,
    pub duration_ms: i64,
    /// How far the window must stay from any promotion it yields to.
    pub min_gap_ms: i64,
    /// Number of whole-hour start offsets inside a cycle. Leaves `min_gap_ms` free at the
    /// end, so consecutive cycles keep their distance too.
    pub offset_slots: i64,
    /// Mixed into the hash, so two calendars on the same cycle pick different offsets.
    pub salt: u32,
    /// Offsets tried per cycle before the cycle is skipped. The first that keeps its
    /// distance from everything it yields to wins.
    pub attempts: u32,
}

/// Days from 1970-01-01 to a proleptic Gregorian date (Howard Hinnant's `days_from_civil`).
pub fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = (m + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

/// The UTC year an instant falls in (the year half of Hinnant's `civil_from_days`).
pub fn utc_year(ms: i64) -> i64 {
    let z = ms.div_euclid(DAY_MS) + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    yoe + era * 400 + i64::from(m <= 2)
}

fn overlaps(a: (i64, i64), b: (i64, i64)) -> bool {
    a.0 < b.1 && b.0 < a.1
}

/// Every window of `p` that intersects `[from, to)`.
pub fn fixed_windows(p: &FixedPromo, from: i64, to: i64) -> Vec<(i64, i64)> {
    match p.start {
        PromoStart::At(start) => {
            let w = (start, start + p.duration_ms);
            if overlaps(w, (from, to)) { vec![w] } else { vec![] }
        }
        PromoStart::Yearly { month, day, minute_of_day } => {
            // The year before covers a window that started last year and runs past New Year.
            (utc_year(from) - 1..=utc_year(to))
                .map(|y| {
                    let start = days_from_civil(y, month, day) * DAY_MS + minute_of_day * 60_000;
                    (start, start + p.duration_ms)
                })
                .filter(|&w| overlaps(w, (from, to)))
                .collect()
        }
    }
}

/// splitmix32's finaliser, bit for bit the `hash32` in client/src/promoSchedule.ts.
pub fn hash32(n: u32) -> u32 {
    let mut z = n.wrapping_add(0x9e37_79b9);
    z = (z ^ (z >> 16)).wrapping_mul(0x85eb_ca6b);
    z = (z ^ (z >> 13)).wrapping_mul(0xc2b2_ae35);
    z ^ (z >> 16)
}

/// The window `attempt` of `cycle` would take, before anything it yields to is considered.
pub fn irregular_window(ir: &IrregularPromo, cycle: i64, attempt: u32) -> (i64, i64) {
    let key = ((cycle as u32) ^ ir.salt).wrapping_add(attempt.wrapping_mul(0x1_0000));
    let start = ir.anchor_ms + cycle * ir.cycle_ms + i64::from(hash32(key)) % ir.offset_slots * HOUR_MS;
    (start, start + ir.duration_ms)
}

/// The window `cycle` actually runs, if any: the first attempt that keeps `min_gap_ms` from
/// every window `blocked` reports.
pub fn irregular_cycle_window(
    ir: &IrregularPromo,
    cycle: i64,
    blocked: &dyn Fn(i64, i64) -> bool,
) -> Option<(i64, i64)> {
    (0..ir.attempts)
        .map(|a| irregular_window(ir, cycle, a))
        .find(|&(s, e)| !blocked(s - ir.min_gap_ms, e + ir.min_gap_ms))
}

/// The irregular window running at `now`, if any.
fn active_irregular(
    ir: &IrregularPromo,
    now: i64,
    blocked: &dyn Fn(i64, i64) -> bool,
) -> Option<(i64, i64)> {
    if !ir.enabled || now < ir.anchor_ms {
        return None;
    }
    let cycle = (now - ir.anchor_ms).div_euclid(ir.cycle_ms);
    irregular_cycle_window(ir, cycle, blocked).filter(|&(s, e)| s <= now && now < e)
}

/// Irregular windows intersecting `[from, to)`.
fn irregular_windows_between(
    ir: &IrregularPromo,
    from: i64,
    to: i64,
    blocked: &dyn Fn(i64, i64) -> bool,
) -> Vec<(i64, i64)> {
    if !ir.enabled || to <= ir.anchor_ms {
        return vec![];
    }
    let first = (from - ir.anchor_ms).div_euclid(ir.cycle_ms).max(0);
    let last = (to - ir.anchor_ms).div_euclid(ir.cycle_ms);
    (first..=last)
        .filter_map(|c| irregular_cycle_window(ir, c, blocked))
        .filter(|&w| overlaps(w, (from, to)))
        .collect()
}

/// A calendar: fixed promotions take precedence, and the irregular one yields to them and to
/// whatever `yields_to` holds (another calendar's windows).
pub struct Calendar<'a> {
    pub fixed: &'a [FixedPromo],
    pub irregular: &'a IrregularPromo,
}

/// An active promotion: its id (the fixed id, or `irregular-<cycle>`) and its window.
#[derive(Clone, Debug, PartialEq)]
pub struct Active {
    pub id: String,
    pub start: i64,
    pub end: i64,
}

impl Calendar<'_> {
    fn fixed_blocks(&self, from: i64, to: i64) -> bool {
        self.fixed.iter().any(|p| !fixed_windows(p, from, to).is_empty())
    }

    /// Every window, fixed or irregular, intersecting `[from, to)`. `yields_to` is what the
    /// irregular promotion must also keep its distance from.
    pub fn windows_between(&self, from: i64, to: i64, yields_to: &dyn Fn(i64, i64) -> bool) -> Vec<(i64, i64)> {
        let blocked = |a: i64, b: i64| self.fixed_blocks(a, b) || yields_to(a, b);
        let mut out: Vec<(i64, i64)> = self.fixed.iter().flat_map(|p| fixed_windows(p, from, to)).collect();
        out.extend(irregular_windows_between(self.irregular, from, to, &blocked));
        out
    }

    /// The promotion running at `now`.
    pub fn active(&self, now: i64, yields_to: &dyn Fn(i64, i64) -> bool) -> Option<Active> {
        for p in self.fixed {
            if let Some(&(start, end)) = fixed_windows(p, now, now + 1).first() {
                return Some(Active { id: p.id.to_string(), start, end });
            }
        }
        let blocked = |a: i64, b: i64| self.fixed_blocks(a, b) || yields_to(a, b);
        active_irregular(self.irregular, now, &blocked).map(|(start, end)| Active {
            id: format!("irregular-{}", (start - self.irregular.anchor_ms).div_euclid(self.irregular.cycle_ms)),
            start,
            end,
        })
    }
}

/// Nothing to yield to.
pub fn never(_: i64, _: i64) -> bool {
    false
}

/// The credit pack sale calendar.
pub fn sales() -> Calendar<'static> {
    Calendar { fixed: &crate::balance::FIXED_SALES, irregular: &crate::balance::IRREGULAR_SALE }
}

/// The double-invite campaign calendar.
pub fn invite_campaigns() -> Calendar<'static> {
    Calendar {
        fixed: &crate::balance::REFERRAL_FIXED_CAMPAIGNS,
        irregular: &crate::balance::REFERRAL_IRREGULAR_CAMPAIGN,
    }
}

/// Whether a fixed invite event touches `[from, to)`. Random sales yield to these.
fn fixed_campaign_blocks(from: i64, to: i64) -> bool {
    crate::balance::REFERRAL_FIXED_CAMPAIGNS.iter().any(|p| !fixed_windows(p, from, to).is_empty())
}

/// Every pack sale window intersecting `[from, to)`. A random sale is dropped when it would
/// come within its gap of a fixed sale or a fixed invite event.
pub fn sale_windows_between(from: i64, to: i64) -> Vec<(i64, i64)> {
    sales().windows_between(from, to, &fixed_campaign_blocks)
}

/// The pack sale running at `now`. Checkout and the panel compute the same in
/// client/src/packSale.ts; the module only needs it for the fixture.
pub fn active_sale(now: i64) -> Option<Active> {
    sales().active(now, &fixed_campaign_blocks)
}

/// The invite campaign running at `now`. Its random events keep their distance from every
/// pack sale that runs. The yielding goes one way only: random sales yield to fixed invite
/// events, random invite events to every sale, so neither depends on the other in a loop.
pub fn active_invite_campaign(now: i64) -> Option<Active> {
    invite_campaigns().active(now, &|a, b| !sale_windows_between(a, b).is_empty())
}
