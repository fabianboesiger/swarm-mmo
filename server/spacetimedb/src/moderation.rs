//! Moderation: players the owner appoints can warn, mute, ban, reset names and automations,
//! and (with a second moderator) remove a player from the game.
//!
//! The safety model is "one moderator can do little harm alone":
//! - The owner (the service identity, i.e. the database publisher) appoints and revokes
//!   moderators with `grant_moderator` / `revoke_moderator`, and may run any action alone.
//! - A moderator acting alone is limited to short, reversible sanctions (`mod_authorize`):
//!   bans and mutes up to `MOD_SOLO_BAN_MAX_HOURS`, and a rolling daily cap on how many.
//! - Anything severe is a `ModProposal` that only runs once a DIFFERENT moderator approves.
//! - Moderators cannot act on themselves, on each other, or on the owner.
//! - Every action is written to `mod_action`, which is public so the community can see it.
//! - Revoking a moderator lifts the bans and mutes they issued alone and drops their
//!   open proposals.
//!
//! Split out of lib.rs on the same `use crate::*` convention as the others.
#[allow(unused_imports)]
use crate::*;
use crate::balance::{
    MOD_BAN, MOD_DELETE_CHAT, MOD_GRANT, MOD_LIFT_BAN, MOD_MUTE, MOD_REMOVE, MOD_RESET_AUTOMATIONS,
    MOD_RESET_NAME, MOD_REVOKE, MOD_UNMUTE, MOD_WARN, MOD_DISMISS_REPORTS, REPORT_OTHER,
};

use crate::body_name::body_name as _;

const HOUR_MS: u64 = 60 * 60 * 1000;
const DAY_MS: u64 = 24 * HOUR_MS;

/// Machine-readable refusals. The client maps these to translated copy, like
/// `ERR_HUMAN_CHECK`.
pub(crate) const ERR_BANNED: &str = "banned";
pub(crate) const ERR_MUTED: &str = "muted";
pub(crate) const ERR_NEEDS_COSIGN: &str = "needs_second_moderator";

// ── Tables ───────────────────────────────────────────────────────────────────

/// A player the owner has made a moderator. Public so clients can show the badge and the
/// moderation tools.
#[table(accessor = moderator, public)]
pub struct Moderator {
    #[primary_key]
    pub identity: Identity,
    pub appointed_at: Timestamp,
}

/// A player's report of another player, waiting for a moderator. Readable by its reporter
/// only (see `rls.rs`); moderators read their copy in `mod_report_inbox`. Deleted when a
/// moderator acts on the target or dismisses it, or after `MOD_REPORT_EXPIRY_DAYS`.
#[table(accessor = mod_report, public)]
pub struct ModReport {
    #[primary_key]
    #[auto_inc]
    pub report_id: u64,
    #[index(btree)]
    pub reporter: Identity,
    #[index(btree)]
    pub target: Identity,
    /// One of the `REPORT_*` categories.
    pub category: u8,
    pub text: String,
    /// The reported chat message as it read when reported; chat is pruned, the report
    /// should not lose its evidence with it. Empty for a report from the player card.
    pub evidence: String,
    pub created_at: Timestamp,
}

/// One moderator's copy of an open report, without the reporter.
///
/// A copy per moderator rather than one rule "moderators see every report": that rule has
/// to join `mod_report` to `moderator`, and a live subscription through such a join did not
/// deliver deletes, so a handled report stayed in the queue. A single-column rule on this
/// table is the same shape as `game_log2`'s, which does. Moderators are few, so the copies
/// are cheap. Kept in step by `file_report`, `clear_reports`, `prune_expired_reports`,
/// `grant_moderator` (backfill) and `revoke_moderator`.
#[table(accessor = mod_report_inbox, public)]
pub struct ModReportInbox {
    #[primary_key]
    #[auto_inc]
    pub inbox_id: u64,
    #[index(btree)]
    pub moderator: Identity,
    #[index(btree)]
    pub report_id: u64,
    pub target: Identity,
    pub category: u8,
    pub text: String,
    pub evidence: String,
    pub created_at: Timestamp,
}

/// How many reports a player has filed in their current window. The window opens with
/// the first report after the previous one closed and lasts 24 hours.
#[table(accessor = report_quota, private)]
pub struct ReportQuota {
    #[primary_key]
    pub reporter: Identity,
    pub window_start_ms: u64,
    pub count: u32,
}

/// Active (or recently expired) ban and mute on an account, keyed by PRIMARY identity so a
/// linked second device is covered too. Public: bans are visible to everyone, like the log.
/// A row whose ban and mute have both ended is deleted when the last one is lifted, and
/// ignored otherwise (`sanction_active` reads the clock).
#[table(accessor = sanction, public)]
pub struct Sanction {
    #[primary_key]
    pub identity: Identity,
    pub ban_until_ms: u64,
    pub permanent: bool,
    pub ban_reason: String,
    pub ban_by: Identity,
    /// Issued by the owner or approved by a second moderator. Lifting it then needs the
    /// same, so one moderator cannot undo a decision two people made.
    pub ban_binding: bool,
    pub mute_until_ms: u64,
    pub mute_reason: String,
    pub mute_by: Identity,
    pub mute_binding: bool,
}

/// Email addresses of removed players. A sign-up with one of these is refused.
#[table(accessor = banned_email, private)]
pub struct BannedEmail {
    #[primary_key]
    pub email: String,
}

/// Device fingerprints of removed players' guest accounts. A new guest from one is refused.
#[table(accessor = banned_fingerprint, private)]
pub struct BannedFingerprint {
    #[primary_key]
    pub fingerprint: String,
}

/// An action waiting for a second moderator.
#[table(accessor = mod_proposal, public)]
pub struct ModProposal {
    #[primary_key]
    #[auto_inc]
    pub proposal_id: u64,
    pub proposer: Identity,
    pub target: Identity,
    /// One of the `MOD_*` action kinds.
    pub kind: u8,
    /// The chat message for `MOD_DELETE_CHAT`; zero otherwise.
    pub subject_id: u64,
    pub duration_ms: u64,
    pub reason: String,
    pub created_at: Timestamp,
}

/// One-shot per proposal, fired when it expires unapproved.
#[table(accessor = mod_proposal_expiry, scheduled(process_mod_proposal_expiry))]
pub struct ModProposalExpiry {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    #[index(btree)]
    pub proposal_id: u64,
}

/// Append-only record of every moderation action, public for accountability.
#[table(accessor = mod_action, public)]
pub struct ModAction {
    #[primary_key]
    #[auto_inc]
    pub action_id: u64,
    /// Who issued it (the proposer, for an approved proposal).
    #[index(btree)]
    pub actor: Identity,
    /// The approving moderator; `Identity::ZERO` for an action taken alone.
    pub cosigner: Identity,
    #[index(btree)]
    pub target: Identity,
    pub kind: u8,
    pub duration_ms: u64,
    pub reason: String,
    /// What the action replaced or removed (old name, deleted message), for review.
    pub detail: String,
    pub at: Timestamp,
}

/// A warning a moderator sent. Only its recipient can read it (see `rls.rs`).
#[table(accessor = mod_warning, public)]
pub struct ModWarning {
    #[primary_key]
    #[auto_inc]
    pub warning_id: u64,
    #[index(btree)]
    pub target: Identity,
    pub text: String,
    pub at: Timestamp,
}

// ── Pure rules ───────────────────────────────────────────────────────────────

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum ModRole {
    Owner,
    Moderator,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum ModDecision {
    /// The caller may do this alone, right now.
    Solo,
    /// Allowed only as a proposal a second moderator approves.
    NeedsCosign,
    Denied(&'static str),
}

/// Which daily cap an action counts against, if any.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum ModCap {
    Sanctions,
    Resets,
}

pub(crate) fn mod_cap(kind: u8) -> Option<ModCap> {
    match kind {
        MOD_WARN | MOD_DELETE_CHAT | MOD_RESET_NAME | MOD_MUTE | MOD_BAN => Some(ModCap::Sanctions),
        MOD_RESET_AUTOMATIONS => Some(ModCap::Resets),
        _ => None,
    }
}

pub(crate) fn mod_cap_limit(cap: ModCap) -> u32 {
    match cap {
        ModCap::Sanctions => balance::MOD_SOLO_SANCTIONS_PER_DAY,
        ModCap::Resets => balance::MOD_SOLO_RESETS_PER_DAY,
    }
}

/// Whether `role` may take action `kind`, and whether alone or only with a second moderator.
///
/// - `duration_ms`: length of a ban or mute; ignored for every other kind.
/// - `lifting_binding`: whether the action would lift or replace a sanction issued by the
///   owner or approved by two moderators (`undoes_binding`).
/// - `solo_used`: how many actions in this kind's cap the caller took alone in the last 24h.
pub(crate) fn mod_authorize(
    role: ModRole,
    kind: u8,
    duration_ms: u64,
    lifting_binding: bool,
    solo_used: u32,
) -> ModDecision {
    if matches!(kind, MOD_MUTE | MOD_BAN) {
        if duration_ms == 0 {
            return ModDecision::Denied("Pick a duration");
        }
        if duration_ms > balance::MOD_BAN_MAX_DAYS * DAY_MS {
            return ModDecision::Denied("Too long: use removal for a permanent ban");
        }
    }
    let base = match kind {
        MOD_WARN | MOD_DELETE_CHAT | MOD_RESET_NAME | MOD_RESET_AUTOMATIONS | MOD_DISMISS_REPORTS => ModDecision::Solo,
        MOD_MUTE | MOD_BAN => {
            if duration_ms <= balance::MOD_SOLO_BAN_MAX_HOURS * HOUR_MS && !lifting_binding {
                ModDecision::Solo
            } else {
                ModDecision::NeedsCosign
            }
        }
        MOD_UNMUTE | MOD_LIFT_BAN => {
            if lifting_binding { ModDecision::NeedsCosign } else { ModDecision::Solo }
        }
        MOD_REMOVE => ModDecision::NeedsCosign,
        MOD_GRANT | MOD_REVOKE => return ModDecision::Denied("Only the owner appoints moderators"),
        _ => return ModDecision::Denied("Unknown action"),
    };
    if role == ModRole::Owner {
        return ModDecision::Solo;
    }
    match (base, mod_cap(kind)) {
        (ModDecision::Solo, Some(cap)) if solo_used >= mod_cap_limit(cap) => ModDecision::NeedsCosign,
        _ => base,
    }
}

/// Whether `actor` may act on `target`. A moderator can never act on themselves, another
/// moderator or the owner; the owner can act on anyone but themselves.
pub(crate) fn mod_can_target(
    role: ModRole,
    actor: Identity,
    target: Identity,
    target_is_moderator: bool,
    target_is_owner: bool,
) -> Result<(), &'static str> {
    if actor == target {
        return Err("You cannot moderate yourself");
    }
    if role == ModRole::Moderator && (target_is_moderator || target_is_owner) {
        return Err("Moderators cannot act on other moderators");
    }
    Ok(())
}

/// A proposal needs a moderator other than the one who made it.
pub(crate) fn mod_can_approve(proposer: Identity, approver: Identity) -> bool {
    proposer != approver
}

pub(crate) fn sanction_active(until_ms: u64, permanent: bool, now_ms: u64) -> bool {
    permanent || until_ms > now_ms
}

/// Whether action `kind` would undo a binding sanction in `s`: lifting it, or replacing one
/// still in effect. A new ban or mute overwrites the old one, end time and binding flag
/// included, so without the second case one moderator could cut a month's ban to an hour, or
/// replace it with their own and then lift that.
pub(crate) fn undoes_binding(kind: u8, s: &Sanction, now_ms: u64) -> bool {
    match kind {
        MOD_LIFT_BAN => s.ban_binding,
        MOD_UNMUTE => s.mute_binding,
        // A permanent ban is not replaced at all; `execute` refuses that.
        MOD_BAN => s.ban_binding && sanction_active(s.ban_until_ms, false, now_ms),
        MOD_MUTE => s.mute_binding && sanction_active(s.mute_until_ms, false, now_ms),
        _ => false,
    }
}

pub(crate) fn proposal_expired(created_ms: u64, now_ms: u64) -> bool {
    now_ms >= created_ms.saturating_add(balance::MOD_PROPOSAL_EXPIRY_HOURS * HOUR_MS)
}

/// Trim and bound a reason or warning. Empty is refused: every action states why.
pub(crate) fn clean_mod_reason(reason: &str) -> Result<String, String> {
    let cleaned = command::sanitize_display_name(reason)
        .ok_or_else(|| "Give a reason".to_string())?;
    if cleaned.chars().count() > balance::MOD_REASON_MAX_LENGTH {
        return Err(format!("Reason must be at most {} characters", balance::MOD_REASON_MAX_LENGTH));
    }
    Ok(cleaned)
}

/// Why a report is refused, or `None` when it may be filed.
/// - `already_open`: the reporter has an open report on this target.
/// - `used`: reports in the reporter's current window (see `report_quota_step`).
pub(crate) fn report_refusal(
    reporter: Identity,
    target: Identity,
    category: u8,
    already_open: bool,
    used: u32,
) -> Option<&'static str> {
    if reporter == target {
        return Some("You cannot report yourself");
    }
    // `REPORT_AUTOMATIC`, above `REPORT_OTHER`, is the server's own and refused here too.
    if category > REPORT_OTHER {
        return Some("Unknown report category");
    }
    if already_open {
        return Some("You have already reported this player");
    }
    if used >= balance::MOD_REPORTS_PER_DAY {
        return Some("You have reported too many players today");
    }
    None
}

/// The quota window after one more report at `now_ms`: `(window_start_ms, count)`. A
/// window older than a day is replaced by a fresh one starting now.
pub(crate) fn report_quota_step(window_start_ms: u64, count: u32, now_ms: u64) -> (u64, u32) {
    if now_ms >= window_start_ms.saturating_add(DAY_MS) {
        (now_ms, 1)
    } else {
        (window_start_ms, count.saturating_add(1))
    }
}

/// Reports used in the window as it stands at `now_ms`, for `report_refusal`.
pub(crate) fn report_quota_used(window_start_ms: u64, count: u32, now_ms: u64) -> u32 {
    if now_ms >= window_start_ms.saturating_add(DAY_MS) { 0 } else { count }
}

pub(crate) fn report_expired(created_ms: u64, now_ms: u64) -> bool {
    now_ms >= created_ms.saturating_add(balance::MOD_REPORT_EXPIRY_DAYS * DAY_MS)
}

// ── Gates used by the rest of the module ────────────────────────────────────

fn now_ms(ctx: &ReducerContext) -> u64 {
    timestamp_ms(ctx.timestamp)
}

/// `id` must be a primary identity.
pub(crate) fn is_banned(ctx: &ReducerContext, id: Identity) -> bool {
    ctx.db.sanction().identity().find(id)
        .is_some_and(|s| sanction_active(s.ban_until_ms, s.permanent, now_ms(ctx)))
}

pub(crate) fn require_not_banned(ctx: &ReducerContext, id: Identity) -> Result<(), String> {
    if is_banned(ctx, id) { Err(ERR_BANNED.to_string()) } else { Ok(()) }
}

pub(crate) fn require_not_muted(ctx: &ReducerContext, id: Identity) -> Result<(), String> {
    let muted = ctx.db.sanction().identity().find(id)
        .is_some_and(|s| sanction_active(s.mute_until_ms, false, now_ms(ctx)));
    if muted { Err(ERR_MUTED.to_string()) } else { Ok(()) }
}

pub(crate) fn email_banned(ctx: &ReducerContext, email: &str) -> bool {
    ctx.db.banned_email().email().find(email.trim().to_lowercase()).is_some()
}

pub(crate) fn fingerprint_banned(ctx: &ReducerContext, fingerprint: &str) -> bool {
    ctx.db.banned_fingerprint().fingerprint().find(fingerprint.to_string()).is_some()
}

fn is_owner(ctx: &ReducerContext, id: Identity) -> bool {
    ctx.db.service_config().key().find(&SERVICE_CONFIG_KEY.to_string())
        .is_some_and(|s| s.service_identity == id)
}

/// The caller's moderation role. The owner calls with the raw publisher identity, a
/// moderator from any of their linked devices.
fn require_moderator(ctx: &ReducerContext) -> Result<(Identity, ModRole), String> {
    if is_owner(ctx, ctx.sender()) {
        return Ok((ctx.sender(), ModRole::Owner));
    }
    let me = acting_identity(ctx);
    if ctx.db.moderator().identity().find(me).is_some() {
        // The owner can ban or remove a moderator without revoking the role first.
        require_not_banned(ctx, me)?;
        return Ok((me, ModRole::Moderator));
    }
    Err("Not a moderator".to_string())
}

fn solo_used_today(ctx: &ReducerContext, actor: Identity, cap: ModCap) -> u32 {
    let since = now_ms(ctx).saturating_sub(DAY_MS);
    ctx.db.mod_action().actor().filter(actor)
        .filter(|a| a.cosigner == Identity::ZERO
            && mod_cap(a.kind) == Some(cap)
            && timestamp_ms(a.at) >= since)
        .count() as u32
}

// ── Effects ──────────────────────────────────────────────────────────────────

/// Delete every automation the player has, and stop every scheduled Command Center preset
/// and any run still slicing. Presets themselves are kept, unscheduled. Returns how many
/// rows were removed or unscheduled.
pub(crate) fn clear_all_automations(ctx: &ReducerContext, id: Identity) -> u32 {
    let mut n = 0u32;
    let planets: Vec<u64> = ctx.db.attack_automation().owner_id().filter(id)
        .map(|a| a.source_planet_id)
        .collect();
    for pid in &planets {
        ctx.db.attack_automation().source_planet_id().delete(pid);
    }
    let upgrades: Vec<u64> = ctx.db.upgrade_automation().owner_id().filter(id)
        .map(|a| a.planet_id)
        .collect();
    for pid in &upgrades {
        ctx.db.upgrade_automation().planet_id().delete(pid);
    }
    let mut touched: Vec<u64> = planets.iter().chain(upgrades.iter()).copied().collect();
    touched.sort_unstable();
    touched.dedup();
    n += (planets.len() + upgrades.len()) as u32;
    for pid in touched {
        reschedule_planet_automation(ctx, pid);
    }

    let suns: Vec<u64> = ctx.db.sun_attack_automation().owner_id().filter(id)
        .map(|a| a.source_sun_id)
        .collect();
    for sid in &suns {
        ctx.db.sun_attack_automation().source_sun_id().delete(sid);
        reschedule_sun_automation(ctx, *sid);
    }
    n += suns.len() as u32;

    let presets: Vec<(u64, bool)> = ctx.db.command_preset().owner_id().filter(id)
        .map(|p| (p.preset_id, p.interval_minutes != 0 || p.trigger_kind != command::TRIGGER_NONE))
        .collect();
    for (pid, scheduled) in presets {
        if scheduled {
            n += 1;
        }
        command::clear_preset_schedule(ctx, pid);
        command::clear_preset_trigger(ctx, pid);
    }

    let runs: Vec<u64> = ctx.db.command_continuation_schedule().iter()
        .filter(|j| j.owner_id == id)
        .map(|j| j.scheduled_id)
        .collect();
    for sid in runs {
        ctx.db.command_continuation_schedule().scheduled_id().delete(sid);
    }
    n
}

/// Delete every open report against `target`. Returns how many there were.
fn clear_reports(ctx: &ReducerContext, target: Identity) -> u32 {
    let ids: Vec<u64> = ctx.db.mod_report().target().filter(target).map(|r| r.report_id).collect();
    for id in &ids {
        delete_report(ctx, *id);
    }
    ids.len() as u32
}

/// Delete a report and every moderator's copy of it.
fn delete_report(ctx: &ReducerContext, report_id: u64) {
    ctx.db.mod_report().report_id().delete(report_id);
    let copies: Vec<u64> = ctx.db.mod_report_inbox().report_id().filter(report_id)
        .map(|c| c.inbox_id)
        .collect();
    for id in copies {
        ctx.db.mod_report_inbox().inbox_id().delete(id);
    }
}

fn inbox_copy(moderator: Identity, r: &ModReport) -> ModReportInbox {
    ModReportInbox {
        inbox_id: 0,
        moderator,
        report_id: r.report_id,
        target: r.target,
        category: r.category,
        text: r.text.clone(),
        evidence: r.evidence.clone(),
        created_at: r.created_at,
    }
}

fn prune_expired_reports(ctx: &ReducerContext) {
    let now = now_ms(ctx);
    let stale: Vec<u64> = ctx.db.mod_report().iter()
        .filter(|r| report_expired(timestamp_ms(r.created_at), now))
        .map(|r| r.report_id)
        .collect();
    for id in stale {
        delete_report(ctx, id);
    }
}

fn put_sanction(ctx: &ReducerContext, row: Sanction) {
    if ctx.db.sanction().identity().find(row.identity).is_some() {
        ctx.db.sanction().identity().update(row);
    } else {
        ctx.db.sanction().insert(row);
    }
}

fn sanction_or_default(ctx: &ReducerContext, id: Identity) -> Sanction {
    ctx.db.sanction().identity().find(id).unwrap_or(Sanction {
        identity: id,
        ban_until_ms: 0,
        permanent: false,
        ban_reason: String::new(),
        ban_by: Identity::ZERO,
        ban_binding: false,
        mute_until_ms: 0,
        mute_reason: String::new(),
        mute_by: Identity::ZERO,
        mute_binding: false,
    })
}

/// Write `row`, or delete it when neither its ban nor its mute is in effect any more.
fn store_or_drop_sanction(ctx: &ReducerContext, row: Sanction) {
    let now = now_ms(ctx);
    if !sanction_active(row.ban_until_ms, row.permanent, now) && !sanction_active(row.mute_until_ms, false, now) {
        ctx.db.sanction().identity().delete(row.identity);
    } else {
        put_sanction(ctx, row);
    }
}

/// Wipe a player and ban them for good: holdings go neutral, automations and clan go, and
/// their email and guest devices are barred from coming back. The player row stays, marked
/// eliminated, so the name stays reserved and the log stays readable.
fn remove_player(ctx: &ReducerContext, target: Identity, actor: Identity, reason: &str) {
    release_player_assets(ctx, target);
    clear_all_automations(ctx, target);
    leave_clan_rows(ctx, target);
    if let Some(p) = ctx.db.player().identity().find(target) {
        if !p.eliminated {
            ctx.db.player().identity().update(Player { eliminated: true, ..p });
        }
    }
    let s = sanction_or_default(ctx, target);
    put_sanction(ctx, Sanction {
        ban_until_ms: 0,
        permanent: true,
        ban_reason: reason.to_string(),
        ban_by: actor,
        ban_binding: true,
        ..s
    });
    if let Some(pe) = ctx.db.player_email2().identity().find(target) {
        let email = pe.email.trim().to_lowercase();
        if ctx.db.banned_email().email().find(&email).is_none() {
            ctx.db.banned_email().insert(BannedEmail { email });
        }
    }
    let fps: Vec<String> = ctx.db.guest_fingerprint().iter()
        .filter(|f| primary_identity(ctx, f.identity) == target)
        .map(|f| f.fingerprint)
        .collect();
    for fingerprint in fps {
        if ctx.db.banned_fingerprint().fingerprint().find(&fingerprint).is_none() {
            ctx.db.banned_fingerprint().insert(BannedFingerprint { fingerprint });
        }
    }
}

fn fresh_guest_name(ctx: &ReducerContext) -> String {
    for _ in 0..8 {
        let name = generate_guest_username(ctx);
        if ctx.db.player().username_lower().filter(&name.to_lowercase()).next().is_none() {
            return name;
        }
    }
    generate_guest_username(ctx)
}

/// Carry out an authorised action and log it. `cosigner` is `Identity::ZERO` for an action
/// taken alone. `binding` marks a ban or mute that only the owner or two moderators lift.
#[allow(clippy::too_many_arguments)]
fn execute(
    ctx: &ReducerContext,
    actor: Identity,
    cosigner: Identity,
    binding: bool,
    kind: u8,
    target: Identity,
    subject_id: u64,
    duration_ms: u64,
    reason: String,
) -> Result<(), String> {
    let now = now_ms(ctx);
    let detail = match kind {
        MOD_WARN => {
            ctx.db.mod_warning().insert(ModWarning {
                warning_id: 0,
                target,
                text: reason.clone(),
                at: ctx.timestamp,
            });
            String::new()
        }
        MOD_DELETE_CHAT => {
            let msg = ctx.db.chat_message().message_id().find(subject_id)
                .ok_or("Message not found")?;
            ctx.db.chat_message().message_id().delete(subject_id);
            msg.content
        }
        MOD_RESET_NAME => {
            let p = ctx.db.player().identity().find(target).ok_or("Player not found")?;
            let name = fresh_guest_name(ctx);
            let old = p.username.clone();
            ctx.db.player().identity().update(Player {
                username_lower: name.to_lowercase(),
                username: name,
                ..p
            });
            let names: Vec<(u64, String)> = ctx.db.body_name().iter()
                .filter(|b| b.named_by == target)
                .map(|b| (b.body_key, b.name))
                .collect();
            let mut detail = old;
            for (key, name) in names {
                ctx.db.body_name().body_key().delete(key);
                detail.push_str(", ");
                detail.push_str(&name);
            }
            detail
        }
        MOD_MUTE => {
            let s = sanction_or_default(ctx, target);
            put_sanction(ctx, Sanction {
                mute_until_ms: now.saturating_add(duration_ms),
                mute_reason: reason.clone(),
                mute_by: actor,
                mute_binding: binding,
                ..s
            });
            String::new()
        }
        MOD_UNMUTE => {
            let s = sanction_or_default(ctx, target);
            store_or_drop_sanction(ctx, Sanction { mute_until_ms: 0, mute_binding: false, ..s });
            String::new()
        }
        MOD_BAN => {
            let s = sanction_or_default(ctx, target);
            if s.permanent {
                return Err("This player has been removed".to_string());
            }
            put_sanction(ctx, Sanction {
                ban_until_ms: now.saturating_add(duration_ms),
                ban_reason: reason.clone(),
                ban_by: actor,
                ban_binding: binding,
                ..s
            });
            String::new()
        }
        MOD_LIFT_BAN => {
            let s = sanction_or_default(ctx, target);
            store_or_drop_sanction(ctx, Sanction {
                ban_until_ms: 0,
                permanent: false,
                ban_binding: false,
                ..s
            });
            String::new()
        }
        MOD_RESET_AUTOMATIONS => format!("{}", clear_all_automations(ctx, target)),
        MOD_REMOVE => {
            remove_player(ctx, target, actor, &reason);
            String::new()
        }
        MOD_DISMISS_REPORTS => String::new(),
        _ => return Err("Unknown action".to_string()),
    };
    // Any action on a player answers the reports against them.
    let cleared = clear_reports(ctx, target);
    let detail = if kind == MOD_DISMISS_REPORTS { format!("{}", cleared) } else { detail };
    ctx.db.mod_action().insert(ModAction {
        action_id: 0,
        actor,
        cosigner,
        target,
        kind,
        duration_ms,
        reason,
        detail,
        at: ctx.timestamp,
    });
    Ok(())
}

/// Everything about an action that is checked the same way whether it runs now or is
/// proposed: the target exists and may be targeted, the reason is valid. Returns the
/// resolved target and cleaned reason, plus whether the action undoes a binding sanction.
fn validate(
    ctx: &ReducerContext,
    actor: Identity,
    role: ModRole,
    kind: u8,
    target: Identity,
    subject_id: u64,
    reason: &str,
) -> Result<(Identity, String, bool), String> {
    let reason = clean_mod_reason(reason)?;
    let target = if kind == MOD_DELETE_CHAT {
        ctx.db.chat_message().message_id().find(subject_id)
            .ok_or("Message not found")?
            .sender_identity
    } else {
        target
    };
    let target = primary_identity(ctx, target);
    if ctx.db.player().identity().find(target).is_none() {
        return Err("Player not found".to_string());
    }
    mod_can_target(
        role,
        actor,
        target,
        ctx.db.moderator().identity().find(target).is_some(),
        is_owner(ctx, target),
    )?;
    let s = ctx.db.sanction().identity().find(target);
    let lifting_binding = s.as_ref().is_some_and(|s| undoes_binding(kind, s, now_ms(ctx)));
    if kind == MOD_REMOVE && s.as_ref().is_some_and(|s| s.permanent) {
        return Err("This player has already been removed".to_string());
    }
    Ok((target, reason, lifting_binding))
}

fn minutes_to_ms(minutes: u32) -> u64 {
    minutes as u64 * 60_000
}

// ── Reducers ─────────────────────────────────────────────────────────────────

/// Owner only: make a player a moderator. Takes a username or an identity hex, so the
/// owner can run it with `spacetime call` (see `scripts/mod.sh`).
#[reducer]
pub fn grant_moderator(ctx: &ReducerContext, player: String) -> Result<(), String> {
    let owner = require_service(ctx)?;
    let target = resolve_player_arg(ctx, &player)?;
    if ctx.db.moderator().identity().find(target).is_some() {
        return Ok(());
    }
    ctx.db.moderator().insert(Moderator { identity: target, appointed_at: ctx.timestamp });
    // The new moderator's queue starts with every report already open.
    let open: Vec<ModReport> = ctx.db.mod_report().iter().collect();
    for r in &open {
        ctx.db.mod_report_inbox().insert(inbox_copy(target, r));
    }
    ctx.db.mod_action().insert(ModAction {
        action_id: 0,
        actor: owner,
        cosigner: Identity::ZERO,
        target,
        kind: MOD_GRANT,
        duration_ms: 0,
        reason: String::new(),
        detail: String::new(),
        at: ctx.timestamp,
    });
    Ok(())
}

/// Owner only: take a moderator's role away. Their open proposals are dropped and, unless
/// `keep_sanctions`, the bans and mutes they issued alone are lifted.
#[reducer]
pub fn revoke_moderator(ctx: &ReducerContext, player: String, keep_sanctions: bool) -> Result<(), String> {
    let owner = require_service(ctx)?;
    let target = resolve_player_arg(ctx, &player)?;
    if ctx.db.moderator().identity().find(target).is_none() {
        return Err("Not a moderator".to_string());
    }
    ctx.db.moderator().identity().delete(target);
    let copies: Vec<u64> = ctx.db.mod_report_inbox().moderator().filter(target)
        .map(|c| c.inbox_id)
        .collect();
    for id in copies {
        ctx.db.mod_report_inbox().inbox_id().delete(id);
    }
    let proposals: Vec<u64> = ctx.db.mod_proposal().iter()
        .filter(|p| p.proposer == target)
        .map(|p| p.proposal_id)
        .collect();
    for id in proposals {
        drop_proposal(ctx, id);
    }
    let mut lifted = 0u32;
    if !keep_sanctions {
        let rows: Vec<Sanction> = ctx.db.sanction().iter()
            .filter(|s| (s.ban_by == target && !s.ban_binding) || (s.mute_by == target && !s.mute_binding))
            .collect();
        for s in rows {
            let mut next = s;
            if next.ban_by == target && !next.ban_binding {
                next.ban_until_ms = 0;
                next.permanent = false;
            }
            if next.mute_by == target && !next.mute_binding {
                next.mute_until_ms = 0;
            }
            store_or_drop_sanction(ctx, next);
            lifted += 1;
        }
    }
    ctx.db.mod_action().insert(ModAction {
        action_id: 0,
        actor: owner,
        cosigner: Identity::ZERO,
        target,
        kind: MOD_REVOKE,
        duration_ms: 0,
        reason: String::new(),
        detail: format!("{} sanctions lifted", lifted),
        at: ctx.timestamp,
    });
    Ok(())
}

/// A username (case-insensitive) or an identity hex.
fn resolve_player_arg(ctx: &ReducerContext, arg: &str) -> Result<Identity, String> {
    let arg = arg.trim();
    if let Some(p) = ctx.db.player().username_lower().filter(&arg.to_lowercase()).next() {
        return Ok(p.identity);
    }
    let id = primary_identity(ctx, parse_identity(arg.trim_start_matches("0x"))?);
    if ctx.db.player().identity().find(id).is_none() {
        return Err("Player not found".to_string());
    }
    Ok(id)
}

/// Take a moderation action alone. Refused with `needs_second_moderator` when it is past
/// what one moderator may do; the client then offers `mod_propose`.
#[reducer]
pub fn mod_act(
    ctx: &ReducerContext,
    kind: u8,
    target: Identity,
    subject_id: u64,
    duration_minutes: u32,
    reason: String,
) -> Result<(), String> {
    let (actor, role) = require_moderator(ctx)?;
    let (target, reason, lifting_binding) = validate(ctx, actor, role, kind, target, subject_id, &reason)?;
    let duration_ms = minutes_to_ms(duration_minutes);
    let used = mod_cap(kind).map_or(0, |c| solo_used_today(ctx, actor, c));
    match mod_authorize(role, kind, duration_ms, lifting_binding, used) {
        ModDecision::Solo => execute(
            ctx, actor, Identity::ZERO, role == ModRole::Owner,
            kind, target, subject_id, duration_ms, reason,
        ),
        ModDecision::NeedsCosign => Err(ERR_NEEDS_COSIGN.to_string()),
        ModDecision::Denied(why) => Err(why.to_string()),
    }
}

/// Propose an action for a second moderator to approve.
#[reducer]
pub fn mod_propose(
    ctx: &ReducerContext,
    kind: u8,
    target: Identity,
    subject_id: u64,
    duration_minutes: u32,
    reason: String,
) -> Result<(), String> {
    let (actor, role) = require_moderator(ctx)?;
    let (target, reason, lifting_binding) = validate(ctx, actor, role, kind, target, subject_id, &reason)?;
    let duration_ms = minutes_to_ms(duration_minutes);
    if let ModDecision::Denied(why) = mod_authorize(role, kind, duration_ms, lifting_binding, 0) {
        return Err(why.to_string());
    }
    if ctx.db.mod_proposal().iter().any(|p| p.target == target && p.kind == kind && p.subject_id == subject_id) {
        return Err("This is already proposed".to_string());
    }
    let row = ctx.db.mod_proposal().insert(ModProposal {
        proposal_id: 0,
        proposer: actor,
        target,
        kind,
        subject_id,
        duration_ms,
        reason,
        created_at: ctx.timestamp,
    });
    let expires = ctx.timestamp
        + std::time::Duration::from_millis(balance::MOD_PROPOSAL_EXPIRY_HOURS * HOUR_MS);
    ctx.db.mod_proposal_expiry().insert(ModProposalExpiry {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(expires),
        proposal_id: row.proposal_id,
    });
    Ok(())
}

/// Approve another moderator's proposal. It runs immediately.
#[reducer]
pub fn mod_approve(ctx: &ReducerContext, proposal_id: u64) -> Result<(), String> {
    let (approver, approver_role) = require_moderator(ctx)?;
    let p = ctx.db.mod_proposal().proposal_id().find(proposal_id)
        .ok_or("Proposal not found")?;
    if !mod_can_approve(p.proposer, approver) {
        return Err("A second moderator has to approve this".to_string());
    }
    if proposal_expired(timestamp_ms(p.created_at), now_ms(ctx)) {
        drop_proposal(ctx, proposal_id);
        return Ok(());
    }
    // `revoke_moderator` drops a revoked moderator's proposals, so the proposer is still
    // one. The target is re-checked from the approver's side: it may have become a
    // moderator since, and a moderator approver may not act on one.
    let (target, reason, lifting_binding) =
        validate(ctx, approver, approver_role, p.kind, p.target, p.subject_id, &p.reason)?;
    if let ModDecision::Denied(why) = mod_authorize(approver_role, p.kind, p.duration_ms, lifting_binding, 0) {
        return Err(why.to_string());
    }
    drop_proposal(ctx, proposal_id);
    execute(ctx, p.proposer, approver, true, p.kind, target, p.subject_id, p.duration_ms, reason)
}

/// Withdraw a proposal. The proposer or the owner may.
#[reducer]
pub fn mod_withdraw(ctx: &ReducerContext, proposal_id: u64) -> Result<(), String> {
    let (me, role) = require_moderator(ctx)?;
    let p = ctx.db.mod_proposal().proposal_id().find(proposal_id)
        .ok_or("Proposal not found")?;
    if p.proposer != me && role != ModRole::Owner {
        return Err("Only the moderator who proposed it can withdraw it".to_string());
    }
    drop_proposal(ctx, proposal_id);
    Ok(())
}

/// Report another player to the moderators. `chat_message_id` attaches one of the target's
/// global chat messages as evidence; zero for a report from the player card. `text` is
/// optional.
#[reducer]
pub fn report_player(
    ctx: &ReducerContext,
    target: Identity,
    category: u8,
    chat_message_id: u64,
    text: String,
) -> Result<(), String> {
    let me = acting_identity(ctx);
    if !allow_player_action(ctx, me)? { return Ok(()); }
    if ctx.db.player().identity().find(me).is_none() {
        return Err("Player not found".to_string());
    }
    let target = primary_identity(ctx, target);
    if ctx.db.player().identity().find(target).is_none() {
        return Err("Player not found".to_string());
    }
    let text = command::sanitize_display_name(&text).unwrap_or_default();
    if text.chars().count() > balance::MOD_REASON_MAX_LENGTH {
        return Err(format!("Text must be at most {} characters", balance::MOD_REASON_MAX_LENGTH));
    }
    let evidence = if chat_message_id == 0 {
        String::new()
    } else {
        let msg = ctx.db.chat_message().message_id().find(chat_message_id)
            .ok_or("Message not found")?;
        if primary_identity(ctx, msg.sender_identity) != target {
            return Err("That message is not from this player".to_string());
        }
        msg.content
    };
    prune_expired_reports(ctx);
    let now = now_ms(ctx);
    let quota = ctx.db.report_quota().reporter().find(me);
    let (start, count) = quota.as_ref().map_or((0, 0), |q| (q.window_start_ms, q.count));
    let already_open = ctx.db.mod_report().reporter().filter(me).any(|r| r.target == target);
    if let Some(why) = report_refusal(me, target, category, already_open, report_quota_used(start, count, now)) {
        return Err(why.to_string());
    }
    let (window_start_ms, count) = report_quota_step(start, count, now);
    let row = ReportQuota { reporter: me, window_start_ms, count };
    if quota.is_some() {
        ctx.db.report_quota().reporter().update(row);
    } else {
        ctx.db.report_quota().insert(row);
    }
    file_report(ctx, me, target, category, text, evidence);
    Ok(())
}

/// File a `REPORT_AUTOMATIC` report against `target`, with `text` as its detail line. The
/// reporter is the module's own identity; `report_refusal` keeps players from filing the
/// category themselves.
///
/// Module logs reach no one, so this is how a moderator learns a script is running. At most
/// one is open per target: while one is unresolved, later calls do nothing, so a script that
/// keeps tripping does not fill the inbox.
pub(crate) fn flag_for_moderation(ctx: &ReducerContext, target: Identity, text: String) {
    let reporter = ctx.database_identity();
    prune_expired_reports(ctx);
    let already_open = ctx.db.mod_report().reporter().filter(reporter).any(|r| r.target == target);
    if already_open {
        return;
    }
    file_report(ctx, reporter, target, balance::REPORT_AUTOMATIC, text, String::new());
}

/// Store a report and put a copy in every moderator's inbox. Shared by player reports and
/// the automatic ones `flag_for_moderation` files.
fn file_report(
    ctx: &ReducerContext,
    reporter: Identity,
    target: Identity,
    category: u8,
    text: String,
    evidence: String,
) {
    let report = ctx.db.mod_report().insert(ModReport {
        report_id: 0,
        reporter,
        target,
        category,
        text,
        evidence,
        created_at: ctx.timestamp,
    });
    let moderators: Vec<Identity> = ctx.db.moderator().iter().map(|m| m.identity).collect();
    for m in moderators {
        ctx.db.mod_report_inbox().insert(inbox_copy(m, &report));
    }
}

/// The recipient dismisses a warning after reading it.
#[reducer]
pub fn dismiss_mod_warning(ctx: &ReducerContext, warning_id: u64) -> Result<(), String> {
    let me = acting_identity(ctx);
    let w = ctx.db.mod_warning().warning_id().find(warning_id)
        .ok_or("Warning not found")?;
    if w.target != me {
        return Err("Not your warning".to_string());
    }
    ctx.db.mod_warning().warning_id().delete(warning_id);
    Ok(())
}

fn drop_proposal(ctx: &ReducerContext, proposal_id: u64) {
    ctx.db.mod_proposal().proposal_id().delete(proposal_id);
    let jobs: Vec<u64> = ctx.db.mod_proposal_expiry().proposal_id().filter(proposal_id)
        .map(|j| j.scheduled_id)
        .collect();
    for id in jobs {
        ctx.db.mod_proposal_expiry().scheduled_id().delete(id);
    }
}

#[reducer]
pub fn process_mod_proposal_expiry(ctx: &ReducerContext, job: ModProposalExpiry) {
    if !is_scheduler(ctx, "process_mod_proposal_expiry") { return; }
    // Tolerates a missing row: an approved or withdrawn proposal is already gone.
    ctx.db.mod_proposal().proposal_id().delete(job.proposal_id);
}
