//! Clan markers: Attack, Defend or Supply, pinned on any body by a clan member for the rest
//! of their clan to see, for CLAN_MARKER_LIFETIME_MINUTES.
//!
//! A body carries at most one marker per clan; a new one replaces it. Each player can have
//! CLAN_MARKER_MAX_ACTIVE_PER_PLAYER up at once. The setter clears their own; the clan
//! leader can clear any of the clan's. Setting one writes a log entry (and so a push
//! notification) for every other member.
//!
//! The table is public and carries `clan_id`; the client subscribes to it joined against
//! its own `clan_member2` row, the same scoping clan chat uses (see rls.rs for why neither
//! can carry a row-level rule on this host).
//!
//! Modelled on `emote`, and split out of lib.rs on the same `use crate::*` convention.
#[allow(unused_imports)]
use crate::*;

pub(crate) const CLAN_MARKER_LIFETIME_MS: u64 = balance::CLAN_MARKER_LIFETIME_MINUTES * 60 * 1000;

pub(crate) const MARKER_ATTACK: u8 = 0;
pub(crate) const MARKER_DEFEND: u8 = 1;
pub(crate) const MARKER_SUPPLY: u8 = 2;
pub(crate) const MARKER_KIND_COUNT: u8 = MARKER_SUPPLY + 1;

#[table(
    accessor = clan_marker,
    public,
    index(accessor = clan_marker_by_body, btree(columns = [clan_id, body_key]))
)]
pub struct ClanMarker {
    #[primary_key]
    #[auto_inc]
    pub marker_id: u64,
    #[index(btree)]
    pub clan_id: u64,
    pub body: NamedBody,
    /// `NamedBody::key` of `body`, the indexable mirror. Written only by `marker_row`.
    pub body_key: u64,
    /// MARKER_ATTACK, MARKER_DEFEND or MARKER_SUPPLY.
    pub kind: u8,
    #[index(btree)]
    pub set_by: Identity,
    pub expires_at: Timestamp,
    /// Where the body stood when marked. Bodies never move, and the client draws markers
    /// at every zoom, where a marked planet's own row may not be subscribed.
    pub position_x: i32,
    pub position_y: i32,
}

/// One-shot per marker, fired at its `expires_at` to remove it.
#[table(accessor = clan_marker_expiry_schedule, scheduled(process_clan_marker_expiry))]
pub struct ClanMarkerExpirySchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    #[index(btree)]
    pub marker_id: u64,
}

// ── Pure rules ───────────────────────────────────────────────────────────────

pub(crate) fn marker_kind_valid(kind: u8) -> Result<(), &'static str> {
    if kind < MARKER_KIND_COUNT { Ok(()) } else { Err("Unknown marker") }
}

/// Whether one more marker fits under the per-player cap, given how many the player has up
/// now. Replacing a marker of their own on the same body swaps a row for a row.
pub(crate) fn marker_placement(active: u32, replaces_own: bool) -> Result<(), &'static str> {
    if replaces_own || active < balance::CLAN_MARKER_MAX_ACTIVE_PER_PLAYER {
        Ok(())
    } else {
        Err("Too many markers up at once")
    }
}

/// Who may take a marker down: whoever set it, or the clan leader.
pub(crate) fn may_clear_marker(is_setter: bool, is_leader: bool) -> bool {
    is_setter || is_leader
}

/// The log key a member sees for a marker of `kind`.
pub(crate) fn marker_log_key(kind: u8) -> &'static str {
    match kind {
        MARKER_ATTACK => "log.clanMarker.attack",
        MARKER_DEFEND => "log.clanMarker.defend",
        _ => "log.clanMarker.supply",
    }
}

/// The only constructor of a row, so `body_key` always matches `body`.
pub(crate) fn marker_row(
    clan_id: u64,
    body: NamedBody,
    kind: u8,
    set_by: Identity,
    expires_at: Timestamp,
    (position_x, position_y): (i32, i32),
) -> ClanMarker {
    ClanMarker { marker_id: 0, clan_id, body, body_key: body.key(), kind, set_by, expires_at, position_x, position_y }
}

// ── Table upkeep ─────────────────────────────────────────────────────────────

fn delete_marker_row(ctx: &ReducerContext, marker_id: u64) {
    let jobs: Vec<u64> = ctx.db.clan_marker_expiry_schedule().marker_id().filter(marker_id)
        .map(|j| j.scheduled_id)
        .collect();
    for id in jobs {
        ctx.db.clan_marker_expiry_schedule().scheduled_id().delete(id);
    }
    ctx.db.clan_marker().marker_id().delete(marker_id);
}

/// Remove every marker in the world. For `reset_world`.
pub(crate) fn delete_all_clan_markers(ctx: &ReducerContext) {
    let jobs: Vec<u64> = ctx.db.clan_marker_expiry_schedule().iter().map(|j| j.scheduled_id).collect();
    for id in jobs {
        ctx.db.clan_marker_expiry_schedule().scheduled_id().delete(id);
    }
    let rows: Vec<u64> = ctx.db.clan_marker().iter().map(|m| m.marker_id).collect();
    for id in rows {
        ctx.db.clan_marker().marker_id().delete(id);
    }
}

/// Remove a clan's markers, when the clan is disbanded.
pub(crate) fn delete_clan_markers_of(ctx: &ReducerContext, clan_id: u64) {
    let rows: Vec<u64> = ctx.db.clan_marker().clan_id().filter(clan_id).map(|m| m.marker_id).collect();
    for id in rows {
        delete_marker_row(ctx, id);
    }
}

/// The body `body` names, as a position, or an error if it is not on the map.
fn body_position(ctx: &ReducerContext, body: NamedBody) -> Result<(i32, i32), String> {
    let pos = match body {
        NamedBody::Planet(id) => ctx.db.planet().planet_id().find(id).map(|b| (b.position_x, b.position_y)),
        NamedBody::Sun(id) => ctx.db.sun2().sun_id().find(id).map(|b| (b.position_x, b.position_y)),
        NamedBody::Base(id) => ctx.db.base().base_id().find(id).map(|b| (b.position_x, b.position_y)),
        NamedBody::BlackHole(id) => ctx.db.black_hole().galaxy_id().find(id).map(|b| (b.position_x, b.position_y)),
    };
    pos.ok_or_else(|| "Body not found".to_string())
}

/// The sender's clan membership, or an error if they are in none.
fn require_member(ctx: &ReducerContext, sender: Identity) -> Result<ClanMember, String> {
    ctx.db.clan_member2().player_id().filter(sender).next()
        .ok_or_else(|| "Join a clan to set markers".to_string())
}

fn is_clan_leader(ctx: &ReducerContext, member: &ClanMember) -> bool {
    member.role == CLAN_ROLE_LEADER
        || ctx.db.clan2().clan_id().find(member.clan_id).is_some_and(|c| c.leader == member.player_id)
}

// ── Reducers ─────────────────────────────────────────────────────────────────

fn set_clan_marker_as(ctx: &ReducerContext, sender: Identity, body: NamedBody, kind: u8) -> Result<(), String> {
    marker_kind_valid(kind)?;
    let member = require_member(ctx, sender)?;
    let (x, y) = body_position(ctx, body)?;

    let existing: Vec<ClanMarker> = ctx.db.clan_marker().clan_marker_by_body()
        .filter((member.clan_id, body.key()))
        .collect();
    let replaces_own = existing.iter().any(|m| m.set_by == sender);
    let active = ctx.db.clan_marker().set_by().filter(sender).count() as u32;
    marker_placement(active, replaces_own)?;
    for m in existing {
        delete_marker_row(ctx, m.marker_id);
    }

    let expires_at = ctx.timestamp + std::time::Duration::from_millis(CLAN_MARKER_LIFETIME_MS);
    let row = ctx.db.clan_marker().insert(marker_row(member.clan_id, body, kind, sender, expires_at, (x, y)));
    ctx.db.clan_marker_expiry_schedule().insert(ClanMarkerExpirySchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(expires_at),
        marker_id: row.marker_id,
    });

    let setter = username_for_identity(ctx, sender);
    let mates: Vec<Identity> = ctx.db.clan_member2().clan_id().filter(member.clan_id)
        .map(|m| m.player_id)
        .filter(|&p| p != sender)
        .collect();
    for mate in mates {
        insert_log(ctx, mate, LOG_TYPE_CLAN_MARKER, x, y, log_detail(marker_log_key(kind), &[&setter]));
    }
    Ok(())
}

player_reducer!(
    /// Set a clan marker (0 Attack, 1 Defend, 2 Supply) on any body, replacing the clan's
    /// marker already on it.
    pub fn set_clan_marker(body: NamedBody, kind: u8) => set_clan_marker_as
);

fn clear_clan_marker_as(ctx: &ReducerContext, sender: Identity, body: NamedBody) -> Result<(), String> {
    let member = require_member(ctx, sender)?;
    let leader = is_clan_leader(ctx, &member);
    // Matched on `body`, not its key: the id is the caller's own and unchecked here (a body
    // that is gone may still carry a marker), and `NamedBody::key` panics on one too large.
    let rows: Vec<ClanMarker> = ctx.db.clan_marker().clan_id().filter(member.clan_id)
        .filter(|m| m.body == body)
        .collect();
    if rows.is_empty() {
        return Err("No marker on that body".to_string());
    }
    for m in rows {
        if !may_clear_marker(m.set_by == sender, leader) {
            return Err("Only whoever set a marker, or the clan leader, can clear it".to_string());
        }
        delete_marker_row(ctx, m.marker_id);
    }
    Ok(())
}

rate_limited_reducer!(
    /// Take the clan's marker off `body`. Your own, or any if you lead the clan.
    pub fn clear_clan_marker(body: NamedBody) => clear_clan_marker_as
);

#[reducer]
pub fn process_clan_marker_expiry(ctx: &ReducerContext, job: ClanMarkerExpirySchedule) {
    if !is_scheduler(ctx, "process_clan_marker_expiry") { return; }
    // Tolerates a missing row: a replaced or cleared marker deletes its job with it.
    ctx.db.clan_marker().marker_id().delete(job.marker_id);
}
