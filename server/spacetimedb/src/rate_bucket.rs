//! Per-account token buckets: the arithmetic every abuse guard here shares.
//!
//! Three things meter a player's calls: the burst-rate gate (`allow_action`, every
//! world-changing reducer), the chat cooldown (`spend_chat_rate`), and the per-kind buckets
//! in `player_rate_meter` (`allow_bucket`, cheap-to-issue actions that are expensive to host,
//! such as small sends). They differ only in their numbers and in whether running dry locks
//! the account out, so the refill and the decision live here once, as pure functions over a
//! `BucketSpec` and a `MeterState`.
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
    // The ladder resets after a quiet spell, measured from the last trip so the window is
    // the same length whatever step it was on.
    let decayed = now_ms.saturating_sub(meter.last_trip_ms) >= spec.decay_ms;
    let violations = if decayed { 1 } else { meter.violations.saturating_add(1) };
    RateDecision::Trip {
        violations,
        locked_until_ms: now_ms.saturating_add(lockout_ms(spec, violations)),
    }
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
/// passes a `RATE_BUCKET_*` constant, so an unknown one is a bug, not input.
pub(crate) fn bucket_spec(bucket: u8) -> BucketSpec {
    match bucket {
        balance::RATE_BUCKET_SMALL_SEND => BucketSpec {
            max: balance::SMALL_SEND_BURST_MAX,
            regen_ms: balance::SMALL_SEND_REGEN_MS,
            lockouts_ms: &ACTION_LOCKOUT_MS,
            decay_ms: ACTION_VIOLATION_DECAY_MS,
        },
        other => panic!("unknown rate bucket {}", other),
    }
}

/// Human-readable bucket name for log lines and automatic moderator reports.
pub(crate) fn bucket_label(bucket: u8) -> &'static str {
    match bucket {
        balance::RATE_BUCKET_SMALL_SEND => "small-send limit",
        _ => "rate limit",
    }
}

/// The caller's row for `bucket`, if they have ever spent from it.
fn find_rate_meter(ctx: &ReducerContext, id: Identity, bucket: u8) -> Option<PlayerRateMeter> {
    ctx.db.player_rate_meter().rate_meter_by_owner_bucket().filter((id, bucket)).next()
}

/// Spend one token from `actor`'s `bucket`. `false` means refused: the caller must stop by
/// returning `Ok(())`, never `Err`, for the rollback reason `allow_action` documents, or a
/// trip would never persist and the ladder would never climb.
///
/// A trip is logged and filed as an automatic moderator report, because module logs do not
/// reach anywhere moderators look.
///
/// Same call-site rule as `allow_action`: call it from `#[reducer]` entry points and NEVER
/// from a shared `*_as` helper, or Command Center batches and automations would be charged.
pub(crate) fn allow_bucket(ctx: &ReducerContext, actor: Identity, bucket: u8) -> bool {
    let spec = bucket_spec(bucket);
    let now_ms = timestamp_ms(ctx.timestamp);
    let existing = find_rate_meter(ctx, actor, bucket);
    let meter = existing.as_ref().map_or(MeterState::full(&spec, now_ms), PlayerRateMeter::state);
    let decision = decide(&spec, &meter, now_ms, 1);
    if let Some(next) = next_state(&meter, &decision, now_ms) {
        match existing {
            Some(row) => {
                ctx.db.player_rate_meter().id().update(row.with_state(next));
            }
            None => {
                ctx.db.player_rate_meter().insert(PlayerRateMeter::new(actor, bucket, next));
            }
        }
    }
    match decision {
        RateDecision::Allow { .. } => true,
        RateDecision::Locked | RateDecision::Short => false,
        RateDecision::Trip { violations, .. } => {
            log::warn!(
                "{} tripped by {} (violation {}, paused for {} ms)",
                bucket_label(bucket),
                actor.to_hex(),
                violations,
                lockout_ms(&spec, violations),
            );
            flag_for_moderation(ctx, actor, bucket, violations);
            false
        }
    }
}

/// Whether a manual send of `probe_count` under `kind` counts as small: below the minimum a
/// multi-body send of that pairing must carry (`multi_send_floor`). One threshold for both.
pub(crate) fn is_small_send(kind: LaunchKind, probe_count: u64) -> bool {
    probe_count < u64::from(multi_send_floor(kind))
}

/// Charge a manual send against the small-send bucket if it is small; a send at or above
/// the minimum is never charged. Same return contract as `allow_bucket`.
pub(crate) fn allow_small_send(ctx: &ReducerContext, actor: Identity, kind: LaunchKind, probe_count: u64) -> bool {
    !is_small_send(kind, probe_count) || allow_bucket(ctx, actor, balance::RATE_BUCKET_SMALL_SEND)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn small() -> BucketSpec {
        bucket_spec(balance::RATE_BUCKET_SMALL_SEND)
    }

    /// Run a sequence of call times through one bucket, returning how many landed and the
    /// final meter. This is the script (or the human) replayed against the real decision.
    fn replay(spec: &BucketSpec, times_ms: impl IntoIterator<Item = u64>) -> (u32, u32, MeterState) {
        let mut meter = MeterState::full(spec, 0);
        let (mut allowed, mut trips) = (0, 0);
        for now in times_ms {
            let d = decide(spec, &meter, now, 1);
            match d {
                RateDecision::Allow { .. } => allowed += 1,
                RateDecision::Trip { .. } => trips += 1,
                _ => {}
            }
            if let Some(next) = next_state(&meter, &d, now) {
                meter = next;
            }
        }
        (allowed, trips, meter)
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

    /// The reported botter: one-probe sends every 500 ms, the fastest pace that never trips
    /// the global action gate, for ten minutes.
    #[test]
    fn a_script_sending_twice_a_second_is_caught_and_held_down() {
        let spec = small();
        let window_ms = 10 * 60 * 1000;
        let times: Vec<u64> = (0..window_ms / 500).map(|i| i * 500).collect();

        let first_trip = {
            let mut meter = MeterState::full(&spec, 0);
            times.iter().position(|&now| {
                let d = decide(&spec, &meter, now, 1);
                let tripped = matches!(d, RateDecision::Trip { .. });
                if let Some(next) = next_state(&meter, &d, now) { meter = next; }
                tripped
            })
        };
        // Caught right after the burst, plus whatever regenerated while it was being spent.
        let regained_during_burst = (spec.max as u64 * 500 / spec.regen_ms) as usize;
        assert_eq!(first_trip, Some(spec.max as usize + regained_during_burst));

        let (allowed, trips, meter) = replay(&spec, times);
        // Never more than the burst plus what the refill allows over the window.
        assert!(allowed as u64 <= spec.max as u64 + window_ms / spec.regen_ms);
        // Without the bucket the script lands 1'200 sends here; with it, a few dozen.
        assert!(allowed < 60, "script landed {} small sends in ten minutes", allowed);
        assert!(trips >= ACTION_LOCKOUT_MS.len() as u32);
        assert_eq!(lockout_ms(&spec, meter.violations), *ACTION_LOCKOUT_MS.last().unwrap());
    }

    /// A player clicking small sends by hand: eight within a minute, then a short pause,
    /// for an hour. Never trips.
    #[test]
    fn a_human_sending_small_swarms_by_hand_is_never_caught() {
        let spec = small();
        let times = (0..60u64).flat_map(|minute| (0..8u64).map(move |i| minute * 60_000 + i * 4_000));
        let (allowed, trips, _) = replay(&spec, times);
        assert_eq!(trips, 0);
        assert_eq!(allowed, 60 * 8);
    }

    /// A player firing a quick volley at the start of a fight: the full burst at once.
    #[test]
    fn a_full_burst_at_once_lands_without_a_trip() {
        let spec = small();
        let (allowed, trips, _) = replay(&spec, (0..spec.max as u64).map(|i| i * 100));
        assert_eq!((allowed, trips), (spec.max, 0));
    }
}
