//! Non-aggression pacts between clans.
//!
//! While a pact binds two clans, a member of one may not send probes at a body held by a
//! member of the other: no attack and no reinforcement. Any member of either clan may offer,
//! accept or cancel one. A cancelled pact keeps binding for CLAN_NAP_NOTICE_HOURS.
//!
//! Who a pact binds is decided per player, not per clan row, so it cannot be dodged by
//! changing clans. A player who leaves a clan stays bound by its pacts for the notice
//! period (`ClanNapHold` with `left`). Joining gives immediate protection, but is refused
//! while a swarm is flying between the joiner and a pact partner. A disbanded clan's pacts end with the same
//! notice instead of vanishing with it.
//!
//! A pact cannot be offered or accepted while either clan has a swarm in flight at the
//! other, so one cannot be timed to shield an attack already on its way.
//!
//! Enforcement is two calls, kept out of the launch and arrival code on purpose:
//! `refuse_launch` at every launch that creates a swarm, and `swarm_lands_on_pact` /
//! `sun_swarm_lands_on_pact` at the two arrival entry points. The arrival check is the one
//! that always holds; it covers a swarm whose target changed hands in flight. The launch
//! check only spares the sender the probes.
//!
//! Split out of lib.rs on the same `use crate::*` convention as `clan_ops`.
#[allow(unused_imports)]
use crate::*;

pub(crate) const CLAN_NAP_NOTICE_MS: u64 = balance::CLAN_NAP_NOTICE_HOURS * 60 * 60 * 1000;

/// One row per pair of clans that has a pact or an offer of one. `clan_a < clan_b`.
///
/// States: offered (`accepted_at` is None), in force (`accepted_at` set, `ends_at` None),
/// ending (`ends_at` set and in the future, possibly with a renewal offered). A row whose
/// `ends_at` has passed binds nobody and is deleted by `process_clan_nap_expiry`.
///
/// Public and without a row-level rule: who has a pact with whom is meant to be visible.
#[table(accessor = clan_nap, public)]
pub struct ClanNap {
    #[primary_key]
    #[auto_inc]
    pub nap_id: u64,
    #[index(btree)]
    pub clan_a: u64,
    #[index(btree)]
    pub clan_b: u64,
    /// Clan names at the time of the offer. Clans cannot be renamed, and a disbanded clan's
    /// pact outlives its `clan2` row by the notice period.
    pub name_a: String,
    pub name_b: String,
    /// The clan whose member made the offer still waiting for an answer: a new pact, or the
    /// renewal of one being cancelled. 0 when nothing is waiting.
    pub offered_by_clan: u64,
    pub offered_by: Identity,
    pub accepted_at: Option<Timestamp>,
    pub ends_at: Option<Timestamp>,
}

/// A player who left `clan_id` stays bound by its pacts until `until`.
/// `left == false` rows are legacy joining delays, retained in the schema for upgrades
/// but no longer used: current members are covered immediately.
#[table(accessor = clan_nap_hold, public)]
pub struct ClanNapHold {
    #[primary_key]
    #[auto_inc]
    pub hold_id: u64,
    #[index(btree)]
    pub player_id: Identity,
    pub clan_id: u64,
    pub left: bool,
    pub until: Timestamp,
}

/// One job per expiring pact or hold. Zero target ids identify legacy sweep jobs.
#[table(accessor = clan_nap_expiry_schedule, scheduled(process_clan_nap_expiry))]
pub struct ClanNapExpirySchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    #[index(btree)]
    #[default(0)]
    pub nap_id: u64,
    #[index(btree)]
    #[default(0)]
    pub hold_id: u64,
}

// ── Pure rules ───────────────────────────────────────────────────────────────

/// The pair in the order the table stores it.
pub(crate) fn nap_pair(x: u64, y: u64) -> (u64, u64) {
    if x < y { (x, y) } else { (y, x) }
}

/// Whether a pact row stops attacks right now: accepted, and not past the end of its notice.
pub(crate) fn pact_binds(accepted_at: Option<Timestamp>, ends_at: Option<Timestamp>, now: Timestamp) -> bool {
    accepted_at.is_some() && ends_at.map_or(true, |t| now < t)
}

/// Whether a row is over and only waiting to be swept.
pub(crate) fn pact_over(ends_at: Option<Timestamp>, now: Timestamp) -> bool {
    ends_at.is_some_and(|t| now >= t)
}

/// The clans whose pacts bind a player: their current clan, plus every clan they left
/// within the notice period. `holds` is `(clan_id, left)` for the
/// player's unexpired holds.
pub(crate) fn bound_clans(current: Option<u64>, holds: &[(u64, bool)]) -> Vec<u64> {
    let mut out = Vec::new();
    if let Some(c) = current {
        out.push(c);
    }
    for &(h, left) in holds {
        if left && !out.contains(&h) {
            out.push(h);
        }
    }
    out
}

/// Whether two players are kept apart, given the clans binding each and whether they share
/// a clan now. Clanmates are never kept apart: a pact is between clans, not inside one.
pub(crate) fn kept_apart(
    a_clans: &[u64],
    b_clans: &[u64],
    same_clan: bool,
    binds: impl Fn(u64, u64) -> bool,
) -> bool {
    if same_clan {
        return false;
    }
    a_clans.iter().any(|&x| b_clans.iter().any(|&y| x != y && binds(x, y)))
}

/// What an offer from a member of `mine` does to the pair's existing row, if any.
#[derive(Debug, PartialEq, Eq)]
pub(crate) enum OfferAction {
    /// No pact and no offer: write a new offer.
    Create,
    /// The pact is being cancelled: offer to renew it.
    Renew,
}

pub(crate) fn offer_action(existing: Option<&ClanNap>, mine: u64, now: Timestamp) -> Result<OfferAction, &'static str> {
    let Some(row) = existing.filter(|r| !pact_over(r.ends_at, now)) else {
        return Ok(OfferAction::Create);
    };
    if row.offered_by_clan == mine {
        return Err("Your clan has already offered this pact");
    }
    if row.offered_by_clan != 0 {
        return Err("They have already offered a pact. Accept theirs instead");
    }
    if row.ends_at.is_some() {
        Ok(OfferAction::Renew)
    } else {
        Err("A pact with that clan is already in force")
    }
}

// ── World lookups ────────────────────────────────────────────────────────────

fn clan_name(ctx: &ReducerContext, clan_id: u64) -> String {
    ctx.db.clan2().clan_id().find(clan_id).map(|c| c.name).unwrap_or_default()
}

fn pair_row(ctx: &ReducerContext, x: u64, y: u64) -> Option<ClanNap> {
    let (a, b) = nap_pair(x, y);
    ctx.db.clan_nap().clan_a().filter(a).find(|r| r.clan_b == b)
}

/// Clans `clan` has a binding pact with right now.
fn pact_partners(ctx: &ReducerContext, clan: u64) -> Vec<u64> {
    let now = ctx.timestamp;
    let as_a = ctx.db.clan_nap().clan_a().filter(clan)
        .filter(|r| pact_binds(r.accepted_at, r.ends_at, now))
        .map(|r| r.clan_b);
    let as_b = ctx.db.clan_nap().clan_b().filter(clan)
        .filter(|r| pact_binds(r.accepted_at, r.ends_at, now))
        .map(|r| r.clan_a);
    as_a.chain(as_b).collect()
}

fn player_bound_clans(ctx: &ReducerContext, player: Identity) -> Vec<u64> {
    let now = ctx.timestamp;
    let holds: Vec<(u64, bool)> = ctx.db.clan_nap_hold().player_id().filter(player)
        .filter(|h| now < h.until)
        .map(|h| (h.clan_id, h.left))
        .collect();
    bound_clans(clan_of(ctx, player), &holds)
}

/// Whether a pact forbids `sender` from sending probes at a body held by `target_owner`.
pub(crate) fn nap_blocks(ctx: &ReducerContext, sender: Identity, target_owner: Option<Identity>) -> bool {
    let Some(owner) = target_owner else { return false };
    if owner == sender {
        return false;
    }
    // Cheapest answer first: a player bound by no clan, or whose clans have no pacts, is
    // the common case and must not resolve the target's side at all.
    let mine = player_bound_clans(ctx, sender);
    let pacts: Vec<(u64, u64)> = mine.iter()
        .flat_map(|&c| pact_partners(ctx, c).into_iter().map(move |p| (c, p)))
        .collect();
    if pacts.is_empty() {
        return false;
    }
    let theirs = player_bound_clans(ctx, owner);
    let same_clan = are_allied(ctx, sender, owner);
    kept_apart(&mine, &theirs, same_clan, |x, y| pacts.contains(&(x, y)))
}

/// The owner of the body a planet-launched swarm is aimed at.
pub(crate) fn swarm_target_owner(
    ctx: &ReducerContext,
    planet_id: u64,
    sun_id: u64,
    base_id: u64,
    meteorite_id: u64,
) -> Option<Identity> {
    if sun_id != 0 {
        ctx.db.sun2().sun_id().find(sun_id).and_then(|s| s.owner_id)
    } else if base_id != 0 {
        ctx.db.base().base_id().find(base_id).and_then(|b| b.owner_id)
    } else if meteorite_id != 0 {
        ctx.db.meteorite2().meteorite_id().find(meteorite_id).and_then(|m| m.owner_id)
    } else {
        ctx.db.planet().planet_id().find(planet_id).and_then(|p| p.owner_id)
    }
}

/// The owner of the sun or black hole a super-probe swarm is aimed at. A black-hole target
/// id is a galaxy id.
pub(crate) fn sun_swarm_target_owner(ctx: &ReducerContext, target_id: u64, black_hole: bool) -> Option<Identity> {
    if black_hole {
        ctx.db.black_hole().galaxy_id().find(target_id).and_then(|b| b.owner_id)
    } else {
        ctx.db.sun2().sun_id().find(target_id).and_then(|s| s.owner_id)
    }
}

// ── Enforcement ──────────────────────────────────────────────────────────────

pub(crate) const NAP_LAUNCH_ERR: &str = "A non-aggression pact forbids sending probes to this player";

/// Refuse a launch at a body a pact puts off limits.
pub(crate) fn refuse_launch(ctx: &ReducerContext, sender: Identity, target_owner: Option<Identity>) -> Result<(), String> {
    if nap_blocks(ctx, sender, target_owner) {
        return Err(NAP_LAUNCH_ERR.to_string());
    }
    Ok(())
}

/// A swarm that reaches a body a pact puts off limits is lost. Both sides are told.
fn log_turned_away(ctx: &ReducerContext, sender: Identity, owner: Identity, probes: u64, x: i32, y: i32) {
    let owner_name = username_for_identity(ctx, owner);
    let sender_name = username_for_identity(ctx, sender);
    let n = probes.to_string();
    // The opponent is the actor, so a batch of swarms sums into one row on each side.
    insert_log_from(ctx, sender, balance::LOG_TYPE_CLAN_NAP, x, y, owner, log_detail("log.napSwarmLost", &[&owner_name, &n]));
    insert_log_from(ctx, owner, balance::LOG_TYPE_CLAN_NAP, x, y, sender, log_detail("log.napSwarmTurnedAway", &[&sender_name, &n]));
}

/// Drop a planet-launched swarm landing on a pact partner. Returns true when it was dropped.
pub(crate) fn swarm_lands_on_pact(ctx: &ReducerContext, swarm: &Swarm) -> bool {
    let owner = swarm_target_owner(ctx, swarm.target_planet_id, swarm.target_sun_id, swarm.target_base_id, swarm.target_meteorite_id);
    if !nap_blocks(ctx, swarm.owner_id, owner) {
        return false;
    }
    ctx.db.swarm().swarm_id().delete(swarm.swarm_id);
    if let Some(owner) = owner {
        log_turned_away(ctx, swarm.owner_id, owner, swarm.probes(), swarm.target_x, swarm.target_y);
    }
    true
}

/// `swarm_lands_on_pact` for a super-probe swarm.
pub(crate) fn sun_swarm_lands_on_pact(ctx: &ReducerContext, swarm: &SunSwarm) -> bool {
    let owner = sun_swarm_target_owner(ctx, swarm.target_sun_id, swarm.target_black_hole);
    if !nap_blocks(ctx, swarm.owner_id, owner) {
        return false;
    }
    ctx.db.sun_swarm2().swarm_id().delete(swarm.swarm_id);
    if let Some(owner) = owner {
        log_turned_away(ctx, swarm.owner_id, owner, swarm.probes(), swarm.target_x, swarm.target_y);
    }
    true
}

/// Everyone bound by a clan's pacts, including players who recently left it.
fn bound_members(ctx: &ReducerContext, clan_id: u64) -> Vec<Identity> {
    let mut members: Vec<Identity> = ctx.db.clan_member2().clan_id().filter(clan_id)
        .map(|m| m.player_id).collect();
    for hold in ctx.db.clan_nap_hold().iter()
        .filter(|h| h.clan_id == clan_id && h.left && ctx.timestamp < h.until)
    {
        if !members.contains(&hold.player_id) {
            members.push(hold.player_id);
        }
    }
    members
}

/// Swarms in either direction between two groups, at their targets' current owners.
fn flight_between(ctx: &ReducerContext, xs: &[Identity], ys: &[Identity]) -> bool {
    let aimed_at = |attackers: &[Identity], defenders: &[Identity]| {
        attackers.iter().any(|&p| {
            ctx.db.swarm().owner_id().filter(p).any(|s| {
                swarm_target_owner(ctx, s.target_planet_id, s.target_sun_id, s.target_base_id, s.target_meteorite_id)
                    .is_some_and(|o| defenders.contains(&o) && !are_allied(ctx, p, o))
            }) || ctx.db.sun_swarm2().owner_id().filter(p).any(|s| {
                sun_swarm_target_owner(ctx, s.target_sun_id, s.target_black_hole)
                    .is_some_and(|o| defenders.contains(&o) && !are_allied(ctx, p, o))
            })
        })
    };
    aimed_at(xs, ys) || aimed_at(ys, xs)
}

/// A proposed pact must not destroy an existing swarm, including one involving a leaver.
fn attack_in_flight(ctx: &ReducerContext, x: u64, y: u64) -> bool {
    flight_between(ctx, &bound_members(ctx, x), &bound_members(ctx, y))
}

pub(crate) const NAP_JOIN_ERR: &str = "Cannot join while a swarm is flying between you and a clan pact partner";

/// Check before inserting membership, so a failed join cannot activate protection.
pub(crate) fn refuse_join(ctx: &ReducerContext, player: Identity, clan_id: u64) -> Result<(), String> {
    for partner in pact_partners(ctx, clan_id) {
        let members: Vec<Identity> = bound_members(ctx, partner).into_iter()
            // These players will be clanmates after the join, regardless of old holds.
            .filter(|&p| p != player && clan_of(ctx, p) != Some(clan_id))
            .collect();
        if flight_between(ctx, &[player], &members) {
            return Err(NAP_JOIN_ERR.to_string());
        }
    }
    Ok(())
}

// ── Logs ─────────────────────────────────────────────────────────────────────

/// Write a pact log to every current member of a clan.
fn log_clan(ctx: &ReducerContext, clan_id: u64, key: &str, args: &[&str]) {
    let members: Vec<Identity> = ctx.db.clan_member2().clan_id().filter(clan_id)
        .map(|m| m.player_id)
        .collect();
    for p in members {
        // Bound unsolicited offer noise per recipient, across all clans and members.
        // The meter outlives withdrawal, log pruning, clan changes and account restarts.
        if matches!(key, "log.napOffered" | "log.napOfferDropped" | "log.napOfferDisbanded")
            && !rate_bucket::spend_nap_notification(ctx, p)
        {
            continue;
        }
        insert_log(ctx, p, balance::LOG_TYPE_CLAN_NAP, 0, 0, log_detail(key, args));
    }
}

fn log_both(ctx: &ReducerContext, x: u64, y: u64, key: &str, args: &[&str]) {
    log_clan(ctx, x, key, args);
    log_clan(ctx, y, key, args);
}

fn schedule_expiry(ctx: &ReducerContext, at: Timestamp, nap_id: u64, hold_id: u64) {
    let old: Vec<u64> = if nap_id != 0 {
        ctx.db.clan_nap_expiry_schedule().nap_id().filter(nap_id)
            .map(|j| j.scheduled_id).collect()
    } else {
        ctx.db.clan_nap_expiry_schedule().hold_id().filter(hold_id)
            .map(|j| j.scheduled_id).collect()
    };
    for id in old {
        ctx.db.clan_nap_expiry_schedule().scheduled_id().delete(id);
    }
    ctx.db.clan_nap_expiry_schedule().insert(ClanNapExpirySchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(at),
        nap_id,
        hold_id,
    });
}

fn notice_end(ctx: &ReducerContext) -> Timestamp {
    ctx.timestamp + std::time::Duration::from_millis(CLAN_NAP_NOTICE_MS)
}

// ── Reducers ─────────────────────────────────────────────────────────────────

fn require_clan(ctx: &ReducerContext, sender: Identity) -> Result<u64, String> {
    clan_of(ctx, sender).ok_or_else(|| "You are not in a clan".to_string())
}

fn offer_clan_nap_as(ctx: &ReducerContext, sender: Identity, other_clan_id: u64) -> Result<(), String> {
    let mine = require_clan(ctx, sender)?;
    if other_clan_id == mine {
        return Err("Cannot make a pact with your own clan".to_string());
    }
    let other_name = ctx.db.clan2().clan_id().find(other_clan_id)
        .map(|c| c.name)
        .ok_or("Clan not found")?;
    let existing = pair_row(ctx, mine, other_clan_id);
    let action = offer_action(existing.as_ref(), mine, ctx.timestamp)?;
    if attack_in_flight(ctx, mine, other_clan_id) {
        return Err("Not while either clan has a swarm on its way to the other".to_string());
    }
    match (action, existing) {
        (OfferAction::Renew, Some(row)) => {
            ctx.db.clan_nap().nap_id().update(ClanNap { offered_by_clan: mine, offered_by: sender, ..row });
        }
        (_, existing) => {
            // An expired row still waiting for its sweep makes way for the new offer.
            if let Some(old) = existing {
                ctx.db.clan_nap().nap_id().delete(old.nap_id);
            }
            let my_name = clan_name(ctx, mine);
            let (a, b) = nap_pair(mine, other_clan_id);
            let (name_a, name_b) = if a == mine { (my_name, other_name.clone()) } else { (other_name.clone(), my_name) };
            ctx.db.clan_nap().insert(ClanNap {
                nap_id: 0,
                clan_a: a,
                clan_b: b,
                name_a,
                name_b,
                offered_by_clan: mine,
                offered_by: sender,
                accepted_at: None,
                ends_at: None,
            });
        }
    }
    let who = username_for_identity(ctx, sender);
    let my_name = clan_name(ctx, mine);
    log_clan(ctx, other_clan_id, "log.napOffered", &[&who, &my_name, &other_name]);
    touch_active(ctx, sender);
    Ok(())
}

player_reducer!(
    /// Offer a non-aggression pact to another clan, or offer to renew one being cancelled.
    /// Any member may do this.
    pub fn offer_clan_nap(other_clan_id: u64) => offer_clan_nap_as
);

fn accept_clan_nap_as(ctx: &ReducerContext, sender: Identity, nap_id: u64) -> Result<(), String> {
    let mine = require_clan(ctx, sender)?;
    let row = ctx.db.clan_nap().nap_id().find(nap_id).ok_or("Pact not found")?;
    if pact_over(row.ends_at, ctx.timestamp) {
        return Err("Pact not found".to_string());
    }
    if mine != row.clan_a && mine != row.clan_b {
        return Err("That pact does not involve your clan".to_string());
    }
    if row.offered_by_clan == 0 {
        return Err("Nothing to accept".to_string());
    }
    if row.offered_by_clan == mine {
        return Err("The other clan has to accept".to_string());
    }
    let other = if mine == row.clan_a { row.clan_b } else { row.clan_a };
    if attack_in_flight(ctx, mine, other) {
        return Err("Not while either clan has a swarm on its way to the other".to_string());
    }
    let renewal = row.accepted_at.is_some();
    ctx.db.clan_nap().nap_id().update(ClanNap {
        offered_by_clan: 0,
        accepted_at: if renewal { row.accepted_at } else { Some(ctx.timestamp) },
        ends_at: None,
        ..row
    });
    let who = username_for_identity(ctx, sender);
    let (my_name, other_name) = (clan_name(ctx, mine), clan_name(ctx, other));
    log_both(ctx, mine, other, "log.napAccepted", &[&who, &my_name, &other_name]);
    touch_active(ctx, sender);
    Ok(())
}

player_reducer!(
    /// Accept the pact (or renewal) another clan offered yours. Any member may do this.
    pub fn accept_clan_nap(nap_id: u64) => accept_clan_nap_as
);

fn cancel_clan_nap_as(ctx: &ReducerContext, sender: Identity, nap_id: u64) -> Result<(), String> {
    let mine = require_clan(ctx, sender)?;
    let row = ctx.db.clan_nap().nap_id().find(nap_id).ok_or("Pact not found")?;
    if pact_over(row.ends_at, ctx.timestamp) {
        return Err("Pact not found".to_string());
    }
    if mine != row.clan_a && mine != row.clan_b {
        return Err("That pact does not involve your clan".to_string());
    }
    let other = if mine == row.clan_a { row.clan_b } else { row.clan_a };
    let who = username_for_identity(ctx, sender);
    let (my_name, other_name) = (clan_name(ctx, mine), clan_name(ctx, other));
    if row.accepted_at.is_none() {
        // Only an offer: withdrawing or declining it ends it now.
        ctx.db.clan_nap().nap_id().delete(row.nap_id);
        log_clan(ctx, other, "log.napOfferDropped", &[&who, &my_name, &other_name]);
    } else if row.offered_by_clan != 0 {
        // Being cancelled already, with a renewal offered: drop the renewal.
        ctx.db.clan_nap().nap_id().update(ClanNap { offered_by_clan: 0, ..row });
        log_clan(ctx, other, "log.napOfferDropped", &[&who, &my_name, &other_name]);
    } else if row.ends_at.is_some() {
        return Err("This pact is already being cancelled".to_string());
    } else {
        let ends = notice_end(ctx);
        ctx.db.clan_nap().nap_id().update(ClanNap { ends_at: Some(ends), ..row });
        schedule_expiry(ctx, ends, nap_id, 0);
        let hours = balance::CLAN_NAP_NOTICE_HOURS.to_string();
        log_both(ctx, mine, other, "log.napCancelled", &[&who, &my_name, &other_name, &hours]);
    }
    touch_active(ctx, sender);
    Ok(())
}

player_reducer!(
    /// Cancel a pact (it keeps binding for CLAN_NAP_NOTICE_HOURS), or withdraw or decline
    /// an offer (which ends at once). Any member of either clan may do this.
    pub fn cancel_clan_nap(nap_id: u64) => cancel_clan_nap_as
);

/// Expire only this job's target, checking its current deadline in case it was renewed.
#[reducer]
pub fn process_clan_nap_expiry(ctx: &ReducerContext, job: ClanNapExpirySchedule) {
    if !is_scheduler(ctx, "process_clan_nap_expiry") { return; }
    if job.nap_id == 0 && job.hold_id == 0 {
        // A pre-upgrade job may run before migration_update. Convert all old jobs once.
        migrate_expiry_jobs(ctx);
        return;
    }
    let now = ctx.timestamp;
    if let Some(row) = ctx.db.clan_nap().nap_id().find(job.nap_id) {
        if pact_over(row.ends_at, now) {
            ctx.db.clan_nap().nap_id().delete(row.nap_id);
            log_both(ctx, row.clan_a, row.clan_b, "log.napEnded", &[&row.name_a, &row.name_b]);
        }
    }
    if let Some(hold) = ctx.db.clan_nap_hold().hold_id().find(job.hold_id) {
        if now >= hold.until {
            ctx.db.clan_nap_hold().hold_id().delete(hold.hold_id);
        }
    }
}

/// Upgrade duplicate holds and untargeted jobs without shortening any obligation.
pub(crate) fn migrate_expiry_jobs(ctx: &ReducerContext) {
    let jobs: Vec<u64> = ctx.db.clan_nap_expiry_schedule().iter().map(|j| j.scheduled_id).collect();
    for id in jobs {
        ctx.db.clan_nap_expiry_schedule().scheduled_id().delete(id);
    }
    let mut holds = std::collections::BTreeMap::new();
    let rows: Vec<ClanNapHold> = ctx.db.clan_nap_hold().iter().collect();
    for row in rows {
        let key = (row.player_id, row.clan_id, row.left);
        if let Some((id, until)) = holds.get_mut(&key) {
            *until = std::cmp::max(*until, row.until);
            ctx.db.clan_nap_hold().hold_id().delete(row.hold_id);
            let kept = ctx.db.clan_nap_hold().hold_id().find(*id).unwrap();
            ctx.db.clan_nap_hold().hold_id().update(ClanNapHold { until: *until, ..kept });
        } else {
            holds.insert(key, (row.hold_id, row.until));
        }
    }
    for (_, (id, until)) in holds {
        schedule_expiry(ctx, std::cmp::max(until, ctx.timestamp), 0, id);
    }
    for row in ctx.db.clan_nap().iter() {
        if let Some(ends) = row.ends_at {
            schedule_expiry(ctx, std::cmp::max(ends, ctx.timestamp), row.nap_id, 0);
        }
    }
}

// ── Membership hooks (called from clan_ops) ──────────────────────────────────

fn add_hold(ctx: &ReducerContext, player: Identity, clan_id: u64, left: bool) {
    let existing: Vec<ClanNapHold> = ctx.db.clan_nap_hold().player_id().filter(player)
        .filter(|h| h.clan_id == clan_id && h.left == left).collect();
    let until = existing.iter().fold(notice_end(ctx), |until, h| std::cmp::max(until, h.until));
    let mut rows = existing.into_iter();
    let hold = if let Some(row) = rows.next() {
        ctx.db.clan_nap_hold().hold_id().update(ClanNapHold { until, ..row })
    } else {
        ctx.db.clan_nap_hold().insert(ClanNapHold { hold_id: 0, player_id: player, clan_id, left, until })
    };
    for duplicate in rows {
        ctx.db.clan_nap_hold().hold_id().delete(duplicate.hold_id);
        let jobs: Vec<u64> = ctx.db.clan_nap_expiry_schedule().hold_id().filter(duplicate.hold_id)
            .map(|j| j.scheduled_id).collect();
        for id in jobs {
            ctx.db.clan_nap_expiry_schedule().scheduled_id().delete(id);
        }
    }
    schedule_expiry(ctx, until, 0, hold.hold_id);
}

/// A player left `clan_id` (or was kicked): they stay bound by its pacts for the notice
/// period. Nothing to record when the clan has none.
pub(crate) fn on_left_clan(ctx: &ReducerContext, player: Identity, clan_id: u64) {
    if !pact_partners(ctx, clan_id).is_empty() {
        add_hold(ctx, player, clan_id, true);
    }
}

/// A clan is being disbanded. Its pacts end with the usual notice instead of at once, its
/// open offers go, and every member stays bound for the notice period as if they had left.
pub(crate) fn on_clan_disbanded(ctx: &ReducerContext, clan_id: u64, members: &[Identity]) {
    let had_pacts = !pact_partners(ctx, clan_id).is_empty();
    let rows: Vec<ClanNap> = ctx.db.clan_nap().clan_a().filter(clan_id)
        .chain(ctx.db.clan_nap().clan_b().filter(clan_id))
        .collect();
    for row in rows {
        // The surviving clan is told now, not only when the pact has run out.
        let (other, name) = if row.clan_a == clan_id { (row.clan_b, &row.name_a) } else { (row.clan_a, &row.name_b) };
        if !pact_over(row.ends_at, ctx.timestamp) {
            if row.accepted_at.is_none() {
                log_clan(ctx, other, "log.napOfferDisbanded", &[name]);
            } else {
                let left_ms = row.ends_at.map_or(CLAN_NAP_NOTICE_MS, |t| {
                    timestamp_ms(t).saturating_sub(timestamp_ms(ctx.timestamp))
                });
                let hours = left_ms.div_ceil(60 * 60 * 1000).to_string();
                log_clan(ctx, other, "log.napClanDisbanded", &[name, &hours]);
            }
        }
        if row.accepted_at.is_none() || pact_over(row.ends_at, ctx.timestamp) {
            ctx.db.clan_nap().nap_id().delete(row.nap_id);
        } else if row.ends_at.is_some() {
            ctx.db.clan_nap().nap_id().update(ClanNap { offered_by_clan: 0, ..row });
        } else {
            let ends = notice_end(ctx);
            ctx.db.clan_nap().nap_id().update(ClanNap { offered_by_clan: 0, ends_at: Some(ends), ..row });
            schedule_expiry(ctx, ends, row.nap_id, 0);
        }
    }
    if had_pacts {
        for &p in members {
            add_hold(ctx, p, clan_id, true);
        }
    }
}
