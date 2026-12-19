//! Per-account token buckets: the arithmetic every abuse guard here shares.
//!
//! Three things meter a player's calls: the burst-rate gate (`allow_action`, every
//! world-changing reducer), the chat cooldown (`spend_chat_rate`), and the small-swarm
//! allowance in `player_rate_meter` (small swarms are cheap to issue and expensive to host).
//! They differ only in their numbers and in whether running dry locks the account out, so
//! the refill and the decision live here once, as pure functions over a `BucketSpec` and a
//! `MeterState`.
//!
//! The Command Center's CPU pool is NOT one of these and must stay out: it is a priced
//! gameplay mechanic players rent, and tuning an abuse guard must never re-price it. See
//! `apply_cpu_regen`.
//!
//! Split out of lib.rs on the same `use crate::*` convention as the others.
#[allow(unused_imports)]
use crate::*;

/// The numbers one bucket runs on.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct BucketSpec {
    /// Tokens a full bucket holds: calls that may land back to back.
    pub max: u32,
    /// Milliseconds per regained token.
    pub regen_ms: u64,
    /// How long the bucket refuses after the 1st, 2nd, ... trip; the last step repeats. Empty
    /// means running dry only refuses the call and never locks out (chat).
    pub lockouts_ms: &'static [u64],
    /// A trip older than this restarts the ladder at the first step.
    pub decay_ms: u64,
}

/// One bucket's persisted columns, whichever table they live in.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct MeterState {
    /// Tokens left as of `tick_ms`.
    pub tokens: u32,
    /// Millis since the epoch that `tokens` is stamped at.
    pub tick_ms: u64,
    /// Trips so far, escalating the lockout through `lockouts_ms`.
    pub violations: u32,
    /// Millis since the epoch until which the bucket refuses. Zero means not locked.
    pub locked_until_ms: u64,
    /// Millis since the epoch of the most recent trip, for the decay.
    pub last_trip_ms: u64,
}

impl MeterState {
    /// A bucket that has never been spent from: full, never tripped.
    pub fn full(spec: &BucketSpec, now_ms: u64) -> Self {
        MeterState { tokens: spec.max, tick_ms: now_ms, violations: 0, locked_until_ms: 0, last_trip_ms: 0 }
    }
}

/// What a bucket should do about one call, and what to persist if anything.
#[derive(Debug, PartialEq)]
pub(crate) enum RateDecision {
    /// Within budget. Store these two and run the call.
    Allow { tokens: u32, tick_ms: u64 },
    /// Inside an existing lockout. Refuse and write NOTHING: a script hammering through a
    /// ten-minute lockout would otherwise rewrite the row on every call.
    Locked,
    /// Tokens left, but fewer than this call costs. Refuse and write nothing; no lockout
    /// follows, because the bucket is not empty.
    Short,
    /// The bucket just ran dry. Refuse, and persist these.
    Trip { violations: u32, locked_until_ms: u64 },
}

/// Tokens regained by `now_ms`, and the tick that value is stamped at. Whole tokens only;
/// the remainder carries over in the returned tick. A clock that went backwards regains
/// nothing.
pub(crate) fn regen(spec: &BucketSpec, tokens: u32, tick_ms: u64, now_ms: u64) -> (u32, u64) {
    if tokens >= spec.max {
        return (spec.max, now_ms);
    }
    let elapsed_ms = now_ms.saturating_sub(tick_ms);
    let gained = (elapsed_ms / spec.regen_ms).min(spec.max as u64) as u32;
    if gained == 0 {
        return (tokens, tick_ms);
    }
    let pool = tokens.saturating_add(gained);
    if pool >= spec.max {
        return (spec.max, now_ms);
    }
    (pool, tick_ms + gained as u64 * spec.regen_ms)
}

/// How long a lockout lasts for the `violations`-th trip. Saturates at the last step: a
/// permanent lockout is a ban, and a ban should be a decision someone makes, not something a
/// loop arrives at. Zero for a spec without lockouts.
pub(crate) fn lockout_ms(spec: &BucketSpec, violations: u32) -> u64 {
    if spec.lockouts_ms.is_empty() {
        return 0;
    }
    let step = (violations.max(1) - 1) as usize;
    spec.lockouts_ms[step.min(spec.lockouts_ms.len() - 1)]
}

/// The whole decision for one call costing `cost` tokens. Pure, so the tests drive every
/// branch, and whole simulated timelines, without a `ReducerContext`.
pub(crate) fn decide(spec: &BucketSpec, meter: &MeterState, now_ms: u64, cost: u32) -> RateDecision {
    assert!(
        (1..=spec.max).contains(&cost),
        "a call costing {} tokens could never pass a {}-token bucket", cost, spec.max,
    );
    if now_ms < meter.locked_until_ms {
        return RateDecision::Locked;
    }
    let (tokens, tick_ms) = regen(spec, meter.tokens, meter.tick_ms, now_ms);
    if tokens >= cost {
        // Spending the last token is still an Allow. The trip happens on the call that
        // finds the bucket already empty, so a player who uses exactly their budget and
        // stops is never penalised.
        return RateDecision::Allow { tokens: tokens - cost, tick_ms };
    }
    if tokens > 0 {
        return RateDecision::Short;
    }
    trip(spec, meter, now_ms)
}

/// The `Trip` a bucket records when it runs dry at `now_ms`.
fn trip(spec: &BucketSpec, meter: &MeterState, now_ms: u64) -> RateDecision {
    // The ladder resets after a quiet spell, measured from the last trip so the window is
    // the same length whatever step it was on.
    let decayed = now_ms.saturating_sub(meter.last_trip_ms) >= spec.decay_ms;
    let violations = if decayed { 1 } else { meter.violations.saturating_add(1) };
    RateDecision::Trip {
        violations,
        locked_until_ms: now_ms.saturating_add(lockout_ms(spec, violations)),
    }
}

/// `meter` refusing every call until at least `now_ms + lockout_ms`. Leaves its tokens and
/// ladder alone: a lockout imposed from outside is not a trip of this bucket. A longer
/// lockout already running is kept.
pub(crate) fn locked_out(meter: &MeterState, now_ms: u64, lockout_ms: u64) -> MeterState {
    MeterState { locked_until_ms: meter.locked_until_ms.max(now_ms.saturating_add(lockout_ms)), ..*meter }
}

/// The meter after `decision`, or `None` when nothing should be written.
pub(crate) fn next_state(meter: &MeterState, decision: &RateDecision, now_ms: u64) -> Option<MeterState> {
    match *decision {
        RateDecision::Allow { tokens, tick_ms } => Some(MeterState { tokens, tick_ms, ..*meter }),
        RateDecision::Locked | RateDecision::Short => None,
        RateDecision::Trip { violations, locked_until_ms } => Some(MeterState {
            tokens: 0,
            tick_ms: now_ms,
            violations,
            locked_until_ms,
            last_trip_ms: now_ms,
        }),
    }
}

/// The spec for one `player_rate_meter` bucket. Panics on an unknown bucket: every caller
/// passes a `RATE_BUCKET_*` constant, so an unknown one is a bug, not input. The retired
/// `RATE_BUCKET_SMALL_SEND` is unknown too: nothing reads its leftover rows.
pub(crate) fn bucket_spec(bucket: u8) -> BucketSpec {
    match bucket {
        // An allowance rather than an abuse gate: running out only holds small swarms back
        // until it refills. No lockout and no moderator report, because a player taking a
        // galaxy one small planet at a time, or gathering a few hundred by box-select,
        // reaches it too. The hard bound it gives is the one that matters for the server:
        // no account creates small swarms faster than the refill for long.
        balance::RATE_BUCKET_SMALL_SWARM => BucketSpec {
            max: balance::SMALL_SWARM_ALLOWANCE,
            regen_ms: balance::SMALL_SWARM_REGEN_MS,
            lockouts_ms: &[],
            decay_ms: 0,
        },
        balance::RATE_BUCKET_NAP_NOTIFICATION => BucketSpec {
            max: balance::CLAN_NAP_NOTIFICATION_BURST,
            regen_ms: balance::CLAN_NAP_NOTIFICATION_REGEN_MS,
            lockouts_ms: &[],
            decay_ms: 0,
        },
        // Not a limit on anything by itself: it measures how long an account keeps sending
        // while the allowance above holds its sends back. Running dry locks out the
        // burst-rate gate (`force_action_trip`) rather than this bucket, so the lockout
        // stops every action and shows the same countdown. Its own `violations` count those
        // trips, for the moderator report.
        balance::RATE_BUCKET_HELD_SEND => BucketSpec {
            max: balance::HELD_SEND_BURST,
            regen_ms: balance::HELD_SEND_REGEN_MS,
            lockouts_ms: &[],
            decay_ms: balance::HELD_SEND_TRIP_DECAY_MS,
        },
        other => panic!("unknown rate bucket {}", other),
    }
}

/// Human-readable bucket name for log lines.
pub(crate) fn bucket_label(bucket: u8) -> &'static str {
    match bucket {
        balance::RATE_BUCKET_SMALL_SWARM => "small-swarm allowance",
        balance::RATE_BUCKET_HELD_SEND => "held-send limit",
        _ => "rate limit",
    }
}

/// The caller's row for `bucket`, if they have ever spent from it.
fn find_rate_meter(ctx: &ReducerContext, id: Identity, bucket: u8) -> Option<PlayerRateMeter> {
    ctx.db.player_rate_meter().rate_meter_by_owner_bucket().filter((id, bucket)).next()
}

/// Spend the recipient's unsolicited pact-log allowance. Suppression writes nothing and
/// never refuses a pact action. This account-scoped row survives offers being withdrawn.
pub(crate) fn spend_nap_notification(ctx: &ReducerContext, recipient: Identity) -> bool {
    let bucket = balance::RATE_BUCKET_NAP_NOTIFICATION;
    let spec = bucket_spec(bucket);
    let now = timestamp_ms(ctx.timestamp);
    let row = find_rate_meter(ctx, recipient, bucket);
    let state = row.as_ref().map_or(MeterState::full(&spec, now), PlayerRateMeter::state);
    if allowance_left(&spec, state.tokens, state.tick_ms, now) == 0 {
        return false;
    }
    let (tokens, tick_ms) = allowance_after_spend(&spec, state.tokens, state.tick_ms, now, 1);
    let next = MeterState { tokens, tick_ms, ..state };
    if let Some(row) = row {
        ctx.db.player_rate_meter().id().update(row.with_state(next));
    } else {
        ctx.db.player_rate_meter().insert(PlayerRateMeter::new(recipient, bucket, next));
    }
    true
}

/// Whether a manual send of `probe_count` under `kind` counts as small
/// (`small_send_threshold`), and so uses the small-swarm allowance if it creates a swarm.
pub(crate) fn is_small_send(kind: LaunchKind, probe_count: u64) -> bool {
    probe_count < u64::from(small_send_threshold(kind))
}

// ── Small-swarm allowance ─────────────────────────────────────────────────────
//
// Every manual send is rationed per swarm rather than per call: each NEW small swarm a
// single send, a multi-body send or a Command Center send creates uses one point of
// `RATE_BUCKET_SMALL_SWARM`. Large swarms, merges into a swarm in flight and relays cost
// nothing. It is checked before a launch and spent after it succeeds, so a launch refused
// for another reason costs nothing, and it never locks out.
//
// Single sends used to have a bucket of their own (20 back to back, then one every six
// seconds, with an escalating pause). It caught new players taking nearby planets by hand,
// whose every send is small, and it gave a script nothing the allowance does not: a script
// switching to two-entry multi-body calls was only ever held to the allowance's refill.

/// Points left in the allowance at `now_ms`, from the stored `tokens` / `tick_ms`.
pub(crate) fn allowance_left(spec: &BucketSpec, tokens: u32, tick_ms: u64, now_ms: u64) -> u32 {
    regen(spec, tokens, tick_ms, now_ms).0
}

/// The stored `(tokens, tick_ms)` after spending `n` points at `now_ms`. Never below zero:
/// callers check `allowance_left` first, and a race inside one transaction cannot happen.
pub(crate) fn allowance_after_spend(spec: &BucketSpec, tokens: u32, tick_ms: u64, now_ms: u64, n: u32) -> (u32, u64) {
    let (left, tick) = regen(spec, tokens, tick_ms, now_ms);
    (left.saturating_sub(n), tick)
}

/// The caller's stored allowance, or a full one if they have never spent from it.
fn small_swarm_meter(ctx: &ReducerContext, actor: Identity, spec: &BucketSpec, now_ms: u64) -> (Option<PlayerRateMeter>, MeterState) {
    let row = find_rate_meter(ctx, actor, balance::RATE_BUCKET_SMALL_SWARM);
    let state = row.as_ref().map_or(MeterState::full(spec, now_ms), PlayerRateMeter::state);
    (row, state)
}

/// Small swarms `actor` may still create right now.
pub(crate) fn small_swarms_left(ctx: &ReducerContext, actor: Identity) -> u32 {
    let spec = bucket_spec(balance::RATE_BUCKET_SMALL_SWARM);
    let now_ms = timestamp_ms(ctx.timestamp);
    let (_, m) = small_swarm_meter(ctx, actor, &spec, now_ms);
    allowance_left(&spec, m.tokens, m.tick_ms, now_ms)
}

/// Record `n` small swarms created. Logged once, when this spend empties the allowance.
pub(crate) fn spend_small_swarms(ctx: &ReducerContext, actor: Identity, n: u32) {
    if n == 0 {
        return;
    }
    let spec = bucket_spec(balance::RATE_BUCKET_SMALL_SWARM);
    let now_ms = timestamp_ms(ctx.timestamp);
    let (row, m) = small_swarm_meter(ctx, actor, &spec, now_ms);
    let (tokens, tick_ms) = allowance_after_spend(&spec, m.tokens, m.tick_ms, now_ms, n);
    let next = MeterState { tokens, tick_ms, ..m };
    match row {
        Some(row) => {
            ctx.db.player_rate_meter().id().update(row.with_state(next));
        }
        None => {
            ctx.db.player_rate_meter().insert(PlayerRateMeter::new(actor, balance::RATE_BUCKET_SMALL_SWARM, next));
        }
    }
    if tokens == 0 {
        log::warn!("{} used up by {}", bucket_label(balance::RATE_BUCKET_SMALL_SWARM), actor.to_hex());
    }
}

// ── Held sends ────────────────────────────────────────────────────────────────
//
// The allowance caps how fast an account creates small swarms, but a held send costs the
// sender nothing, so a script can keep the allowance empty for hours and take every swarm
// the moment it refills. A person sees the sends held back and stops. So each second in
// which a manual send (single or multi-body, never the Command Center) is held back spends
// one point of `RATE_BUCKET_HELD_SEND`. Running dry pauses every action for the next step of
// `HELD_SEND_LOCKOUT_SECS`, enforced through the burst-rate gate so the client shows its
// countdown, and the `HELD_SEND_REPORT_TRIPS`-th trip within the decay window also files an
// automatic moderator report and ends the account's browser check.

/// What one held send leads to.
#[derive(Debug, PartialEq)]
pub(crate) enum HeldSendOutcome {
    /// Counted, or inside a second already counted. Nothing else happens.
    Counted,
    /// The bucket ran dry: pause every action for `lockout_ms`.
    Lockout { trips: u32, lockout_ms: u64 },
    /// As `Lockout`, and this many trips call for a moderator and a new browser check.
    LockoutAndFlag { trips: u32, lockout_ms: u64 },
}

/// How long the `trips`-th held-send lockout within the decay window lasts. The last step
/// of `HELD_SEND_LOCKOUT_SECS` repeats.
pub(crate) fn held_send_lockout_ms(trips: u32) -> u64 {
    let steps = &balance::HELD_SEND_LOCKOUT_SECS;
    let step = (trips.max(1) - 1) as usize;
    u64::from(steps[step.min(steps.len() - 1)]) * 1000
}

/// One held send at `now_ms` against the held-send bucket `meter`, last charged at
/// `last_spend_ms`. Returns the outcome and the meter to persist with its new
/// `last_spend_ms`, or `None` when the send falls inside a second already charged.
///
/// Charging once per second is what keeps one gesture from counting several times: the
/// client splits a large selection into calls of at most 200 bodies, which arrive together.
pub(crate) fn held_send_step(
    spec: &BucketSpec,
    meter: &MeterState,
    last_spend_ms: u64,
    now_ms: u64,
    report_trips: u32,
) -> (HeldSendOutcome, Option<(MeterState, u64)>) {
    if last_spend_ms != 0 && now_ms < last_spend_ms.saturating_add(1000) {
        return (HeldSendOutcome::Counted, None);
    }
    let decision = decide(spec, meter, now_ms, 1);
    let next = match decision {
        // The lockout is the penalty. The count holds a little again after it, so one trip
        // does not make every later held send a trip of its own, but less than full, so an
        // account that carries on reaches the next step sooner.
        RateDecision::Trip { violations, .. } => MeterState {
            tokens: balance::HELD_SEND_REFILL_AFTER_TRIP.min(spec.max),
            tick_ms: now_ms,
            violations,
            locked_until_ms: 0,
            last_trip_ms: now_ms,
        },
        _ => next_state(meter, &decision, now_ms).unwrap_or(*meter),
    };
    let outcome = match decision {
        RateDecision::Trip { violations, .. } if violations >= report_trips => {
            HeldSendOutcome::LockoutAndFlag { trips: violations, lockout_ms: held_send_lockout_ms(violations) }
        }
        RateDecision::Trip { violations, .. } => {
            HeldSendOutcome::Lockout { trips: violations, lockout_ms: held_send_lockout_ms(violations) }
        }
        RateDecision::Allow { .. } | RateDecision::Short | RateDecision::Locked => HeldSendOutcome::Counted,
    };
    (outcome, Some((next, now_ms)))
}

/// Record that a manual send from `actor` was just held back by the small-swarm allowance,
/// and act on the outcome. The caller must commit (return `Ok`), or the lockout rolls back.
pub(crate) fn record_held_send(ctx: &ReducerContext, actor: Identity) {
    let bucket = balance::RATE_BUCKET_HELD_SEND;
    let spec = bucket_spec(bucket);
    let now_ms = timestamp_ms(ctx.timestamp);
    let row = find_rate_meter(ctx, actor, bucket);
    let (meter, last_spend_ms) = row.as_ref()
        .map_or((MeterState::full(&spec, now_ms), 0), |r| (r.state(), r.last_spend_ms));
    let (outcome, next) = held_send_step(&spec, &meter, last_spend_ms, now_ms, balance::HELD_SEND_REPORT_TRIPS);
    if let Some((state, last_spend_ms)) = next {
        match row {
            Some(row) => {
                ctx.db.player_rate_meter().id().update(PlayerRateMeter { last_spend_ms, ..row.with_state(state) });
            }
            None => {
                ctx.db.player_rate_meter().insert(PlayerRateMeter { last_spend_ms, ..PlayerRateMeter::new(actor, bucket, state) });
            }
        }
    }
    let (trips, lockout_ms) = match outcome {
        HeldSendOutcome::Counted => return,
        HeldSendOutcome::Lockout { trips, lockout_ms }
        | HeldSendOutcome::LockoutAndFlag { trips, lockout_ms } => (trips, lockout_ms),
    };
    log::warn!(
        "{} tripped by {} (trip {}, all actions paused for {} ms)",
        bucket_label(bucket), actor.to_hex(), trips, lockout_ms,
    );
    crate::lock_out_actions(ctx, actor, lockout_ms);
    if matches!(outcome, HeldSendOutcome::LockoutAndFlag { .. }) {
        crate::expire_attestation(ctx, actor);
        crate::moderation::flag_for_moderation(
            ctx,
            actor,
            format!(
                "Kept sending while small sends were held back: lockout {} within {} hours",
                trips,
                balance::HELD_SEND_TRIP_DECAY_MS / 3_600_000,
            ),
        );
    }
}

/// Whether a single manual send may go out under the allowance, and whether it is charged.
/// `None`: refused, the allowance is used up. `Some(true)`: allowed, spend one point with
/// `spend_small_swarms` once it launched. `Some(false)`: allowed and free (not small, or it
/// joins a swarm in flight). Pure over `left`, so the simulations replay it.
pub(crate) fn single_send_charge(small: bool, merges: bool, left: u32) -> Option<bool> {
    let charged = small && !merges;
    if charged && left == 0 {
        return None;
    }
    Some(charged)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Replays held sends at the given millisecond times against the held-send bucket and
    /// the burst-rate gate it locks out. A send that falls inside a gate lockout never
    /// reaches the allowance, so it is dropped, as it would be live. Returns the outcome of
    /// every send that got through, with its time.
    fn replay_held_sends(times: impl IntoIterator<Item = u64>) -> Vec<(u64, HeldSendOutcome)> {
        replay_held_sends_with_gate(times).0
    }

    /// `replay_held_sends`, also returning the milliseconds of every gate lockout it caused.
    fn replay_held_sends_with_gate(times: impl IntoIterator<Item = u64>) -> (Vec<(u64, HeldSendOutcome)>, Vec<u64>) {
        let spec = bucket_spec(balance::RATE_BUCKET_HELD_SEND);
        let mut meter = MeterState::full(&spec, 0);
        let mut last_spend = 0;
        let mut gate = MeterState::full(&crate::ACTION_SPEC, 0);
        // Only the lockout matters here; the gate's own tokens are not spent by this replay.
        let mut out = Vec::new();
        let mut lockouts = Vec::new();
        for now in times {
            if now < gate.locked_until_ms {
                continue;
            }
            let (outcome, next) = held_send_step(&spec, &meter, last_spend, now, balance::HELD_SEND_REPORT_TRIPS);
            if let Some((m, l)) = next {
                meter = m;
                last_spend = l;
            }
            if let HeldSendOutcome::Lockout { lockout_ms, .. } | HeldSendOutcome::LockoutAndFlag { lockout_ms, .. } = outcome {
                gate = locked_out(&gate, now, lockout_ms);
                lockouts.push(lockout_ms);
            }
            out.push((now, outcome));
        }
        (out, lockouts)
    }

    fn trips(log: &[(u64, HeldSendOutcome)]) -> Vec<(u64, &HeldSendOutcome)> {
        log.iter().filter(|(_, o)| *o != HeldSendOutcome::Counted).map(|(t, o)| (*t, o)).collect()
    }

    const HOUR_MS: u64 = 3_600_000;

    /// The production timelines in `held_send_timelines.txt`, as (label, absolute ms) pairs.
    fn production_timelines() -> Vec<(&'static str, Vec<u64>)> {
        include_str!("held_send_timelines.txt")
            .lines()
            .filter(|l| !l.starts_with('#') && !l.is_empty())
            .map(|l| {
                let mut parts = l.split(' ');
                let label = parts.next().expect("a label");
                let mut at = 0u64;
                let times = parts.map(|d| { at += d.parse::<u64>().expect("a gap in ms"); at }).collect();
                (label, times)
            })
            .collect()
    }

    /// What replaying one account's production timeline leads to.
    #[derive(Debug)]
    struct ReplayVerdict {
        lockouts: usize,
        locked_ms: u64,
        /// Milliseconds from the account's first held send to its report, if any.
        reported_after_ms: Option<u64>,
    }

    fn verdict(times: &[u64]) -> ReplayVerdict {
        let (log, locks) = replay_held_sends_with_gate(times.iter().copied());
        let report = log.iter().find(|(_, o)| matches!(o, HeldSendOutcome::LockoutAndFlag { .. }));
        ReplayVerdict {
            lockouts: locks.len(),
            locked_ms: locks.iter().sum(),
            reported_after_ms: report.map(|(t, _)| t - times[0]),
        }
    }

    /// Every account other than the two scripts that had a send held back in production
    /// between 4 and 19 December 2026: 34 accounts, the busiest of them with 1'132 held
    /// sends, one about every second for an hour at a time. None of them is locked out once.
    #[test]
    fn no_production_player_is_locked_out() {
        let all = production_timelines();
        let players: Vec<_> = all.iter().filter(|(l, _)| l.starts_with("player-")).collect();
        assert_eq!(players.len(), 34);
        for (label, times) in players {
            let v = verdict(times);
            assert_eq!(v.lockouts, 0, "{label}: {v:?}");
        }
    }

    /// The two accounts that sent by script, replayed as they sent. Both are reported on the
    /// first day they ran and spend most of a day locked out over the fortnight. The replay
    /// is conservative: it only knows the sends that were held, and a locked-out script
    /// that resumes finds a refilled allowance, so it would trip sooner than shown.
    #[test]
    fn both_production_scripts_are_reported_and_locked_out_for_hours() {
        for label in ["script-a", "script-b"] {
            let all = production_timelines();
            let (_, times) = all.iter().find(|(l, _)| *l == label).expect("the script is in the file");
            let v = verdict(times);
            let reported = v.reported_after_ms.unwrap_or_else(|| panic!("{label} not reported: {v:?}"));
            assert!(reported < 24 * HOUR_MS, "{label}: {v:?}");
            assert!(v.locked_ms > 15 * HOUR_MS, "{label}: {v:?}");
        }
    }

    #[test]
    fn calls_in_the_same_second_count_once() {
        let spec = bucket_spec(balance::RATE_BUCKET_HELD_SEND);
        let meter = MeterState::full(&spec, 0);
        let (_, first) = held_send_step(&spec, &meter, 0, 10_000, 3);
        let (m, last) = first.expect("the first held send is charged");
        assert_eq!(m.tokens, spec.max - 1);
        // The other chunks of the same selection, a few milliseconds later.
        assert_eq!(held_send_step(&spec, &m, last, 10_004, 3), (HeldSendOutcome::Counted, None));
        assert_eq!(held_send_step(&spec, &m, last, 10_999, 3), (HeldSendOutcome::Counted, None));
        assert!(held_send_step(&spec, &m, last, 11_000, 3).1.is_some());
    }

    #[test]
    fn the_script_seen_in_production_is_locked_out_then_reported() {
        // A bulk send every 700 ms, every one of them held, for an hour.
        let log = replay_held_sends((0..HOUR_MS).step_by(700));
        let t = trips(&log);
        assert!(matches!(t[0].1, HeldSendOutcome::Lockout { trips: 1, .. }), "{:?}", t[0]);
        let flagged = t.iter().find(|(_, o)| matches!(o, HeldSendOutcome::LockoutAndFlag { .. }))
            .expect("a script held back for an hour is reported");
        assert!(flagged.0 < 20 * 60_000, "reported only after {} ms", flagged.0);
    }

    #[test]
    fn someone_retrying_every_few_seconds_is_never_locked_out() {
        // The busiest account in production that was not a script: 189 seconds with a held
        // send within ten minutes. Sends every three seconds for a whole hour stay clear too.
        assert!(trips(&replay_held_sends((0..10 * 60_000).step_by(3_100))).is_empty());
        assert!(trips(&replay_held_sends((0..HOUR_MS).step_by(5_000))).is_empty());
    }

    #[test]
    fn a_short_burst_of_held_sends_is_not_locked_out() {
        // A burst of a minute and a half, one held send a second, then a break.
        let burst = |start: u64| (start..start + 85_000).step_by(1_000);
        assert!(trips(&replay_held_sends(burst(0).chain(burst(20 * 60_000)))).is_empty());
    }

    #[test]
    fn lockouts_further_apart_than_the_decay_never_report() {
        // Two minutes of held sends a second, four times, a day and an hour apart: a lockout
        // each time, always the first step, never the report.
        let session = |start: u64| (start..start + 120_000).step_by(1_000);
        let log = replay_held_sends((0..4).flat_map(|i| session(i * 25 * HOUR_MS)));
        let t = trips(&log);
        assert!(!t.is_empty());
        assert!(t.iter().all(|(_, o)| matches!(o, HeldSendOutcome::Lockout { trips: 1, .. })), "{:?}", t);
    }

    #[test]
    fn pact_notification_noise_is_bounded_and_refills_without_lockouts() {
        let spec = bucket_spec(balance::RATE_BUCKET_NAP_NOTIFICATION);
        assert!(spec.lockouts_ms.is_empty());
        let mut state = MeterState::full(&spec, 1_000);
        let mut emitted = 0;
        for _ in 0..100 {
            if allowance_left(&spec, state.tokens, state.tick_ms, 1_000) > 0 {
                emitted += 1;
                (state.tokens, state.tick_ms) = allowance_after_spend(&spec, state.tokens, state.tick_ms, 1_000, 1);
            }
        }
        assert_eq!(emitted, balance::CLAN_NAP_NOTIFICATION_BURST);
        let ready = 1_000 + balance::CLAN_NAP_NOTIFICATION_REGEN_MS;
        assert_eq!(allowance_left(&spec, state.tokens, state.tick_ms, ready - 1), 0);
        assert_eq!(allowance_left(&spec, state.tokens, state.tick_ms, ready), 1);
        assert_eq!(allowance_left(&spec, state.tokens, state.tick_ms, ready + 10 * spec.regen_ms), spec.max);
    }

    #[test]
    fn regen_matches_the_chat_and_action_arithmetic() {
        let spec = BucketSpec { max: 5, regen_ms: 1000, lockouts_ms: &[], decay_ms: 0 };
        assert_eq!(regen(&spec, 0, 0, 999), (0, 0));
        assert_eq!(regen(&spec, 0, 0, 2100), (2, 2000));
        assert_eq!(regen(&spec, 4, 0, 10_000), (5, 10_000));
        assert_eq!(regen(&spec, 0, 0, u64::MAX).0, 5);
        // A clock that went backwards regains nothing and keeps its stamp.
        assert_eq!(regen(&spec, 2, 10_000, 5_000), (2, 10_000));
    }

    #[test]
    fn a_spec_without_lockouts_refuses_but_never_locks() {
        let spec = BucketSpec { max: 1, regen_ms: 1000, lockouts_ms: &[], decay_ms: 0 };
        let meter = MeterState { tokens: 0, tick_ms: 0, violations: 0, locked_until_ms: 0, last_trip_ms: 0 };
        assert_eq!(decide(&spec, &meter, 0, 1), RateDecision::Trip { violations: 1, locked_until_ms: 0 });
    }

    #[test]
    fn the_allowance_never_locks_out() {
        assert!(bucket_spec(balance::RATE_BUCKET_SMALL_SWARM).lockouts_ms.is_empty());
    }

    #[test]
    #[should_panic(expected = "unknown rate bucket")]
    fn the_retired_small_send_bucket_has_no_spec() {
        bucket_spec(balance::RATE_BUCKET_SMALL_SEND);
    }

    #[test]
    fn single_send_charge_covers_every_case() {
        // Not small: free whatever is left.
        assert_eq!(single_send_charge(false, false, 0), Some(false));
        // Small but joining a swarm in flight: free, even with nothing left.
        assert_eq!(single_send_charge(true, true, 0), Some(false));
        // Small and new: charged while anything is left, held once nothing is.
        assert_eq!(single_send_charge(true, false, 1), Some(true));
        assert_eq!(single_send_charge(true, false, 0), None);
    }

    // ── Gameplay simulation ──────────────────────────────────────────────────────────────
    //
    // Whole play sessions replayed through the real gates in the order the reducers apply
    // them: the per-call action gate (`ACTION_SPEC`), then the small-swarm allowance, through
    // `single_send_charge` for a one-entry send and `bulk_allowance_plan` for a multi-body
    // one. What a session must show is in each scenario's asserts: valid play loses nothing,
    // spam is held to the allowance's refill.

    use crate::command::bulk_allowance_plan;

    #[derive(Clone, Copy)]
    enum Pairing { Planet, SunToSun }

    impl Pairing {
        fn kind(self) -> LaunchKind {
            match self {
                Pairing::Planet => LaunchKind::PlanetPlanet,
                Pairing::SunToSun => LaunchKind::SunSun,
            }
        }
    }

    /// One reducer call: a send from each of `payloads`' bodies at one target, at `at_ms`.
    struct Call { at_ms: u64, pairing: Pairing, payloads: Vec<u64> }

    /// A single send from the dial.
    fn single(at_ms: u64, payload: u64) -> Call {
        Call { at_ms, pairing: Pairing::Planet, payloads: vec![payload] }
    }

    #[derive(Debug, Default, PartialEq)]
    struct Outcome {
        /// Swarms created, and how many of those were small.
        created: u64,
        created_small: u64,
        /// Small sends held back by the allowance, single or part of a multi-body send.
        held: u64,
        /// Whole calls refused by the action gate.
        calls_refused: u64,
        /// The longest stretch, in ms, between a held send and the next small send that
        /// went out: how long the player actually had to wait.
        longest_wait_ms: u64,
        /// Lockouts for sending on while sends were held back, and whether one of them
        /// reported the account.
        held_lockouts: u64,
        reported: bool,
    }

    fn simulate(calls: impl IntoIterator<Item = Call>) -> Outcome {
        let allowance = bucket_spec(balance::RATE_BUCKET_SMALL_SWARM);
        let mut action = MeterState::full(&crate::ACTION_SPEC, 0);
        let (mut tokens, mut tick) = (allowance.max, 0u64);
        let mut out = Outcome::default();
        let mut first_held: Option<u64> = None;
        let held_spec = bucket_spec(balance::RATE_BUCKET_HELD_SEND);
        let (mut held_meter, mut held_last) = (MeterState::full(&held_spec, 0), 0u64);
        for call in calls {
            let now = call.at_ms;
            let d = decide(&crate::ACTION_SPEC, &action, now, 1);
            if let Some(next) = next_state(&action, &d, now) { action = next; }
            if !matches!(d, RateDecision::Allow { .. }) {
                out.calls_refused += 1;
                continue;
            }
            let kind = call.pairing.kind();
            let left = allowance_left(&allowance, tokens, tick, now);
            let small: Vec<bool> = call.payloads.iter().map(|&p| is_small_send(kind, p)).collect();
            let go: Vec<bool> = if call.payloads.len() == 1 {
                vec![single_send_charge(small[0], false, left).is_some()]
            } else {
                bulk_allowance_plan(&small, left)
            };
            let spent = small.iter().zip(&go).filter(|(s, g)| **s && **g).count() as u32;
            (tokens, tick) = allowance_after_spend(&allowance, tokens, tick, now, spent);
            if go.iter().any(|g| !g) {
                let (o, next) = held_send_step(&held_spec, &held_meter, held_last, now, balance::HELD_SEND_REPORT_TRIPS);
                if let Some((m, l)) = next { (held_meter, held_last) = (m, l); }
                if let HeldSendOutcome::Lockout { lockout_ms, .. } | HeldSendOutcome::LockoutAndFlag { lockout_ms, .. } = o {
                    action = locked_out(&action, now, lockout_ms);
                    out.held_lockouts += 1;
                    out.reported |= matches!(o, HeldSendOutcome::LockoutAndFlag { .. });
                }
            }
            for (s, g) in small.iter().zip(&go) {
                match (s, g) {
                    (_, false) => {
                        out.held += 1;
                        first_held.get_or_insert(now);
                    }
                    (true, true) => {
                        out.created += 1;
                        out.created_small += 1;
                        if let Some(t) = first_held.take() {
                            out.longest_wait_ms = out.longest_wait_ms.max(now - t);
                        }
                    }
                    (false, true) => out.created += 1,
                }
            }
        }
        out
    }

    /// `n` bodies each sending `payload`, split into calls of at most `BULK_MAX_BODIES`
    /// spaced `gap_ms` apart from `start_ms`, the way the client chunks a selection.
    fn selection(start_ms: u64, gap_ms: u64, pairing: Pairing, n: usize, payload: u64) -> Vec<Call> {
        let per = crate::BULK_MAX_BODIES;
        (0..n.div_ceil(per))
            .map(|i| Call {
                at_ms: start_ms + i as u64 * gap_ms,
                pairing,
                payloads: vec![payload; per.min(n - i * per)],
            })
            .collect()
    }

    const SEC: u64 = 1_000;
    const MIN: u64 = 60_000;

    fn assert_nothing_lost(name: &str, o: &Outcome) {
        assert_eq!((o.held, o.calls_refused), (0, 0), "{name}: {o:?}");
    }

    // Valid play from the reports. Every one of these must go through in full.

    /// The first minutes of a new account: every planet holds well under the small-send
    /// threshold, so every send is small. Clicking a neighbour, sending, clicking the next,
    /// about one send every two seconds for ten minutes. The old single-send bucket paused
    /// this after 20 sends and climbed to a ten-minute pause.
    #[test]
    fn sim_new_player_taking_neighbours_by_hand_loses_nothing() {
        let o = simulate((0..300u64).map(|i| single(i * 2 * SEC, 20 + i % 60)));
        assert_nothing_lost("new player", &o);
        assert_eq!(o.created_small, 300);
    }

    /// The same player clicking as fast as a person can, one send a second for five
    /// minutes, then keeping it up at one every two seconds for an hour.
    #[test]
    fn sim_new_player_clicking_fast_for_an_hour_loses_nothing() {
        let mut calls: Vec<Call> = (0..300u64).map(|i| single(i * SEC, 10)).collect();
        calls.extend((0..1_800u64).map(|i| single(5 * MIN + i * 2 * SEC, 10)));
        assert_nothing_lost("fast clicker", &simulate(calls));
    }

    /// Restarting in a galaxy of 7'000 low-level planets: alternating single sends at the
    /// planets in reach with box-selected gathers of 25 small planets, 45 minutes long.
    #[test]
    fn sim_restart_in_a_crowded_galaxy_loses_nothing() {
        let calls = (0..45u64).flat_map(|m| {
            let mut v: Vec<Call> = (0..20u64).map(|i| single(m * MIN + i * 2 * SEC, 30)).collect();
            v.push(Call { at_ms: m * MIN + 45 * SEC, pairing: Pairing::Planet, payloads: vec![40; 25] });
            v
        });
        let o = simulate(calls);
        assert_nothing_lost("crowded galaxy", &o);
        assert_eq!(o.created_small, 45 * 45);
    }

    /// A long fight for a galaxy: small single sends every three seconds, at planets just
    /// taken back, for three hours. The old bucket held this to ten a minute.
    #[test]
    fn sim_three_hour_galaxy_war_by_hand_loses_nothing() {
        let o = simulate((0..3_600u64).map(|i| single(i * 3 * SEC, 1 + i % 99)));
        assert_nothing_lost("galaxy war", &o);
    }

    /// Reaper's case: a new player box-selects 40 planets of 30 probes and gathers them on
    /// one, every 20 seconds, for half an hour.
    #[test]
    fn sim_new_player_gathering_small_planets_loses_nothing() {
        let calls = (0..90u64).map(|i| Call { at_ms: i * 20 * SEC, pairing: Pairing::Planet, payloads: vec![30; 40] });
        let o = simulate(calls);
        assert_nothing_lost("gathering", &o);
        assert_eq!(o.created, 90 * 40);
    }

    /// A restart-collapse loop: 200 planets of about 50 probes gathered twice in a minute.
    #[test]
    fn sim_restart_loop_double_gather_loses_nothing() {
        let mut calls = selection(0, SEC, Pairing::Planet, 200, 50);
        calls.extend(selection(MIN - SEC, SEC, Pairing::Planet, 200, 50));
        let o = simulate(calls);
        assert_nothing_lost("restart loop", &o);
        assert_eq!(o.created_small, 400);
    }

    /// tama's case: click+C through part of a galaxy, 15 targets taken by 10 small planets
    /// each, one every two seconds.
    #[test]
    fn sim_taking_a_galaxy_with_small_selections_loses_nothing() {
        let calls = (0..15u64).map(|i| Call { at_ms: i * 2 * SEC, pairing: Pairing::Planet, payloads: vec![40; 10] });
        assert_nothing_lost("galaxy sweep", &simulate(calls));
    }

    /// A large empire empties 6'000 planets of 500 probes at one target, as fast as the
    /// client sends the chunks. Large swarms never touch the allowance.
    #[test]
    fn sim_large_empire_dumping_everything_loses_nothing() {
        let o = simulate(selection(0, 100, Pairing::Planet, 6_000, 500));
        assert_nothing_lost("galaxy dump", &o);
        assert_eq!((o.created, o.created_small), (6_000, 0));
    }

    /// Moving 20 suns' garrisons back and forth by hand every 30 seconds for ten minutes.
    #[test]
    fn sim_shuffling_sun_garrisons_by_hand_loses_nothing() {
        let calls = (0..20u64).map(|i| Call { at_ms: i * 30 * SEC, pairing: Pairing::SunToSun, payloads: vec![50; 20] });
        assert_nothing_lost("sun shuffle", &simulate(calls));
    }

    /// Single small sends (eight a minute) between box-selected gathers of 30 small planets
    /// every minute, for an hour.
    #[test]
    fn sim_mixed_hand_play_loses_nothing() {
        let calls = (0..60u64).flat_map(|m| {
            let mut v: Vec<Call> = (0..8u64).map(|i| single(m * MIN + i * 4 * SEC, 5)).collect();
            v.push(Call { at_ms: m * MIN + 33 * SEC, pairing: Pairing::Planet, payloads: vec![60; 30] });
            v
        });
        assert_nothing_lost("mixed play", &simulate(calls));
    }

    /// Someone who does outrun the allowance (a 400-planet gather of small planets, every
    /// planet at once) has the rest held back, and their next single send a second later
    /// goes out: nothing is paused.
    #[test]
    fn sim_outrunning_the_allowance_waits_seconds() {
        let a = bucket_spec(balance::RATE_BUCKET_SMALL_SWARM);
        let mut calls = selection(0, 200, Pairing::Planet, 400, 30);
        // Then straight back to clicking single sends, one a second.
        calls.extend((1..=60u64).map(|i| single(i * SEC, 30)));
        let o = simulate(calls);
        assert_eq!(o.held, 400 - a.max as u64, "{o:?}");
        assert!(o.longest_wait_ms <= SEC, "{o:?}");
        assert_eq!(o.calls_refused, 0);
        assert_eq!(o.held_lockouts, 0, "{o:?}");
    }

    /// Someone who keeps outrunning it by hand: a 400-planet gather of small planets every
    /// ten seconds for half an hour, more than the allowance refills, so part of every
    /// gather is held. Retrying that slowly is never locked out.
    #[test]
    fn sim_regathering_into_an_empty_allowance_every_ten_seconds_is_not_locked_out() {
        let calls = (0..180u64).flat_map(|i| selection(i * 10 * SEC, 50, Pairing::Planet, 400, 30));
        let o = simulate(calls);
        assert!(o.held > 0, "{o:?}");
        assert_eq!((o.held_lockouts, o.calls_refused), (0, 0), "{o:?}");
    }

    /// A person mashing send on a held gather, once a second for a minute, then stopping.
    #[test]
    fn sim_mashing_send_for_a_minute_is_not_locked_out() {
        let calls = (0..60u64).flat_map(|i| selection(i * SEC, 50, Pairing::Planet, 400, 30));
        let o = simulate(calls);
        assert!(o.held > 0, "{o:?}");
        assert_eq!(o.held_lockouts, 0, "{o:?}");
    }

    // Spam. Each of these must be held to the allowance's refill.

    /// The bound any account is held to over `window_ms`, however it sends: the allowance
    /// plus what it refills in that time. With the single-send bucket gone it is one bucket,
    /// so the bound is lower than it was (that bucket's own burst and refill came on top).
    fn small_swarm_bound(window_ms: u64) -> u64 {
        let a = bucket_spec(balance::RATE_BUCKET_SMALL_SWARM);
        a.max as u64 + window_ms / a.regen_ms
    }

    /// The reported botter: one-probe single sends every 500 ms, the fastest pace that never
    /// trips the action gate, for an hour. Held to the refill like every other route.
    #[test]
    fn sim_single_send_script_is_held_to_the_refill() {
        let window = 60 * MIN;
        let o = simulate((0..window / 250).map(|i| single(i * 250, 1)));
        assert!(o.created_small <= small_swarm_bound(window), "{o:?}");
        // A pace twice the refill: the action gate holds half the calls, the allowance the
        // rest of what would exceed it.
        assert!(o.calls_refused + o.held > 0, "{o:?}");
    }

    /// The reported flood: 6'409 planets sending one probe each, in calls of 200 at two
    /// calls a second (just under the action gate) for ten minutes. Unlimited, that is
    /// 240'000 swarms.
    #[test]
    fn sim_one_probe_flood_from_thousands_of_planets_is_held() {
        let window = 10 * MIN;
        let calls = (0..window / 500).map(|i| Call { at_ms: i * 500, pairing: Pairing::Planet, payloads: vec![1; 200] });
        let o = simulate(calls);
        assert!(o.created_small <= small_swarm_bound(window), "{o:?}");
        // It paces itself under the action gate, but not under the held-send lockout, which
        // refuses whole calls and so keeps it under the refill too.
        assert!(o.held_lockouts >= 2, "{o:?}");
        assert!(o.calls_refused > 0, "{o:?}");
        assert!(o.created_small < small_swarm_bound(window) / 2, "{o:?}");
    }

    /// The gap the held-send lockout leaves: a script that calls only every five seconds,
    /// slower than that count refills, with 200 one-probe entries each time. Each call still
    /// takes everything the allowance refilled, so it gets as many small swarms as the
    /// flood above while never being locked out. Only a cap on small swarms created per
    /// window would hold it; this test pins that the held-send rule alone does not.
    #[test]
    fn sim_flood_paced_under_the_held_send_count_is_not_locked_out() {
        let window = 60 * MIN;
        let calls = (0..window / (5 * SEC)).map(|i| Call { at_ms: i * 5 * SEC, pairing: Pairing::Planet, payloads: vec![1; 200] });
        let o = simulate(calls);
        assert_eq!(o.held_lockouts, 0, "{o:?}");
        assert!(o.created_small + 20 >= small_swarm_bound(window), "{o:?}");
    }

    /// Splitting the flood into two-entry calls.
    #[test]
    fn sim_flood_split_into_pairs_is_held() {
        let window = 10 * MIN;
        let calls = (0..window / 500).map(|i| Call { at_ms: i * 500, pairing: Pairing::Planet, payloads: vec![1, 1] });
        let o = simulate(calls);
        assert!(o.created_small <= small_swarm_bound(window), "{o:?}");
        assert!(o.held > 0);
    }

    /// Alternating single sends and bulk sends: both draw on the same allowance, so mixing
    /// them buys nothing.
    #[test]
    fn sim_alternating_single_and_bulk_spam_is_held() {
        let window = 10 * MIN;
        let calls = (0..window / 500).map(|i| Call {
            at_ms: i * 500,
            pairing: Pairing::Planet,
            payloads: if i % 2 == 0 { vec![1] } else { vec![1; 200] },
        });
        let o = simulate(calls);
        assert!(o.created_small <= small_swarm_bound(window), "{o:?}");
        assert!(o.held > 0, "{o:?}");
    }

    /// Ping-ponging one super-probe between 200 suns, the sun version of the flood.
    #[test]
    fn sim_sun_ping_pong_is_held() {
        let window = 10 * MIN;
        let calls = (0..window / 500).map(|i| Call { at_ms: i * 500, pairing: Pairing::SunToSun, payloads: vec![1; 200] });
        let o = simulate(calls);
        assert!(o.created_small <= small_swarm_bound(window), "{o:?}");
        assert!(o.held_lockouts >= 2, "{o:?}");
    }

    /// Calling faster than the action gate allows: the gate trips and locks the account out,
    /// so most calls do nothing at all, small or not.
    #[test]
    fn sim_calling_faster_than_the_gate_is_locked_out() {
        let calls = (0..6_000u64).map(|i| Call { at_ms: i * 100, pairing: Pairing::Planet, payloads: vec![500; 200] });
        let o = simulate(calls);
        assert!(o.calls_refused > 5_000, "{o:?}");
    }

    /// Hiding the spam inside large sends does not help: the large entries go out (they cost
    /// probes), the small ones are still counted against the allowance.
    #[test]
    fn sim_small_entries_hidden_among_large_ones_are_still_counted() {
        let window = 10 * MIN;
        let calls = (0..window / 500).map(|i| {
            let mut p = vec![1u64; 190];
            p.extend([500u64; 10]);
            Call { at_ms: i * 500, pairing: Pairing::Planet, payloads: p }
        });
        let o = simulate(calls);
        assert!(o.created_small <= small_swarm_bound(window), "{o:?}");
        // Every call that got through sent its large entries.
        assert_eq!(o.created - o.created_small, 10 * (window / 500 - o.calls_refused));
    }
}
