//! Emotes: a glyph a player pins on one of their own bodies for everyone to see, for
//! EMOTE_LIFETIME_MINUTES.
//!
//! An emote belongs to the owner who set it and to the body it sits on. Losing the body
//! (a capture, a gift, a release, the body leaving the map) takes the emote with it: the
//! `put_*` writers in lib.rs call `drop_stale_emotes` on every write, and every path that
//! deletes a body calls `delete_emotes_for`. So a row in `emote` always names a body its
//! `owner_id` still holds, and the client can draw every row it sees without checking.
//!
//! Split out of lib.rs on the same `use crate::*` convention as `chat` and `clan_ops`.
#[allow(unused_imports)]
use crate::*;

/// `PlayerUnlock.item_kind` of an emote. 0 and 1 are skins and particle effects.
pub(crate) const ITEM_KIND_EMOTE: u8 = 2;
pub(crate) const EMOTE_COUNT: u8 = balance::EMOTE_COUNT;
pub(crate) const EMOTE_LIFETIME_MS: u64 = balance::EMOTE_LIFETIME_MINUTES * 60 * 1000;
pub(crate) const EMOTE_MAX_ACTIVE_PER_PLAYER: u32 = balance::EMOTE_MAX_ACTIVE_PER_PLAYER;

/// The body an emote sits on. A reducer argument of this type names exactly one body of
/// one kind, which a `(kind: u8, id: u64)` pair could not.
#[derive(SpacetimeType, Clone, Copy, Debug, PartialEq, Eq)]
pub enum EmoteTarget {
    Planet(u64),
    Sun(u64),
    Meteorite(u64),
    Base(u64),
    /// Keyed by galaxy id, the black hole's own primary key.
    BlackHole(u64),
}

pub(crate) const EMOTE_KIND_PLANET: u8 = 0;
pub(crate) const EMOTE_KIND_SUN: u8 = 1;
pub(crate) const EMOTE_KIND_METEORITE: u8 = 2;
pub(crate) const EMOTE_KIND_BASE: u8 = 3;
pub(crate) const EMOTE_KIND_BLACK_HOLE: u8 = 4;

impl EmoteTarget {
    /// The `(target_kind, target_id)` pair the `emote_by_target` index is keyed on.
    pub(crate) fn key(self) -> (u8, u64) {
        match self {
            EmoteTarget::Planet(id) => (EMOTE_KIND_PLANET, id),
            EmoteTarget::Sun(id) => (EMOTE_KIND_SUN, id),
            EmoteTarget::Meteorite(id) => (EMOTE_KIND_METEORITE, id),
            EmoteTarget::Base(id) => (EMOTE_KIND_BASE, id),
            EmoteTarget::BlackHole(id) => (EMOTE_KIND_BLACK_HOLE, id),
        }
    }
}

/// An emote showing on a body. World-visible: every client subscribes to the whole
/// table, which EMOTE_MAX_ACTIVE_PER_PLAYER keeps small.
#[table(
    accessor = emote,
    public,
    index(accessor = emote_by_target, btree(columns = [target_kind, target_id]))
)]
pub struct Emote {
    #[primary_key]
    #[auto_inc]
    pub emote_row_id: u64,
    pub target: EmoteTarget,
    /// Indexable mirror of `target`, which as a sum type cannot be indexed (the same
    /// reason `Planet.owner_key` mirrors `owner_id`). Written only by `emote_row`, so it
    /// cannot drift from `target`.
    pub target_kind: u8,
    pub target_id: u64,
    #[index(btree)]
    pub owner_id: Identity,
    /// Index into the client `EMOTES` registry, below EMOTE_COUNT.
    pub emote: u8,
    pub expires_at: Timestamp,
}

/// One-shot per emote, fired at its `expires_at` to remove it.
#[table(accessor = emote_expiry_schedule, scheduled(process_emote_expiry))]
pub struct EmoteExpirySchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    #[index(btree)]
    pub emote_row_id: u64,
}

// ── Pure rules ───────────────────────────────────────────────────────────────

/// Price of emote `emote` in credits. 0 = free to every player.
pub(crate) fn emote_price_credits(emote: u8) -> u64 {
    balance::emote_price_credits(emote)
}

pub(crate) fn emote_is_free(emote: u8) -> bool {
    emote_price_credits(emote) == 0
}

/// Whether a player who `owns` the unlock (or not) may place `emote`.
pub(crate) fn emote_usable(emote: u8, owns: bool) -> Result<(), &'static str> {
    if emote >= EMOTE_COUNT {
        return Err("Unknown emote");
    }
    if !emote_is_free(emote) && !owns {
        return Err("Emote not owned");
    }
    Ok(())
}

/// Whether one more emote fits under the per-player cap, given how many the player has
/// showing now. Replacing the emote on a body that already carries one of theirs swaps a
/// row for a row, so it never counts against the cap.
pub(crate) fn emote_placement(active: u32, replaces_existing: bool) -> Result<(), &'static str> {
    if replaces_existing || active < EMOTE_MAX_ACTIVE_PER_PLAYER {
        Ok(())
    } else {
        Err("Too many emotes showing at once")
    }
}

/// The only constructor of an `Emote` row, so `target_kind`/`target_id` always match
/// `target`.
pub(crate) fn emote_row(target: EmoteTarget, owner_id: Identity, emote: u8, expires_at: Timestamp) -> Emote {
    let (target_kind, target_id) = target.key();
    Emote { emote_row_id: 0, target, target_kind, target_id, owner_id, emote, expires_at }
}

// ── Keeping the table consistent with the bodies ─────────────────────────────

fn delete_emote_row(ctx: &ReducerContext, emote_row_id: u64) {
    let jobs: Vec<u64> = ctx.db.emote_expiry_schedule().emote_row_id().filter(emote_row_id)
        .map(|j| j.scheduled_id)
        .collect();
    for id in jobs {
        ctx.db.emote_expiry_schedule().scheduled_id().delete(id);
    }
    ctx.db.emote().emote_row_id().delete(emote_row_id);
}

/// Remove every emote on the body `(kind, id)`. Called wherever a body is deleted.
pub(crate) fn delete_emotes_for(ctx: &ReducerContext, kind: u8, id: u64) {
    let rows: Vec<u64> = ctx.db.emote().emote_by_target().filter((kind, id))
        .map(|e| e.emote_row_id)
        .collect();
    for row in rows {
        delete_emote_row(ctx, row);
    }
}

/// Remove the emotes on `(kind, id)` whose setter no longer owns the body. Called by the
/// `put_*` writers with the owner being written, so an ownership change of any kind
/// clears the emote in the same transaction. One lookup on a small index; a write that
/// leaves the owner alone finds either nothing or a row it keeps.
pub(crate) fn drop_stale_emotes(ctx: &ReducerContext, kind: u8, id: u64, owner: Option<Identity>) {
    let stale: Vec<u64> = ctx.db.emote().emote_by_target().filter((kind, id))
        .filter(|e| Some(e.owner_id) != owner)
        .map(|e| e.emote_row_id)
        .collect();
    for row in stale {
        delete_emote_row(ctx, row);
    }
}

/// Remove every emote in the world. For `reset_world`.
pub(crate) fn delete_all_emotes(ctx: &ReducerContext) {
    let jobs: Vec<u64> = ctx.db.emote_expiry_schedule().iter().map(|j| j.scheduled_id).collect();
    for id in jobs {
        ctx.db.emote_expiry_schedule().scheduled_id().delete(id);
    }
    let rows: Vec<u64> = ctx.db.emote().iter().map(|e| e.emote_row_id).collect();
    for id in rows {
        ctx.db.emote().emote_row_id().delete(id);
    }
}

/// The current owner of the body `target` names, or an error if there is no such body.
fn target_owner(ctx: &ReducerContext, target: EmoteTarget) -> Result<Option<Identity>, String> {
    let owner = match target {
        EmoteTarget::Planet(id) => ctx.db.planet().planet_id().find(id).map(|b| b.owner_id),
        EmoteTarget::Sun(id) => ctx.db.sun2().sun_id().find(id).map(|b| b.owner_id),
        EmoteTarget::Meteorite(id) => ctx.db.meteorite2().meteorite_id().find(id).map(|b| b.owner_id),
        EmoteTarget::Base(id) => ctx.db.base().base_id().find(id).map(|b| b.owner_id),
        EmoteTarget::BlackHole(id) => ctx.db.black_hole().galaxy_id().find(id).map(|b| b.owner_id),
    };
    owner.ok_or_else(|| "Body not found".to_string())
}

fn require_own_target(ctx: &ReducerContext, sender: Identity, target: EmoteTarget) -> Result<(), String> {
    if target_owner(ctx, target)? != Some(sender) {
        return Err("You don't own this body".to_string());
    }
    Ok(())
}

// ── Reducers ─────────────────────────────────────────────────────────────────

/// Show `emote` on `target`, one of the sender's own bodies, for EMOTE_LIFETIME_MS. A
/// body carries at most one emote: setting another replaces it and restarts the clock.
fn set_emote_as(ctx: &ReducerContext, sender: Identity, target: EmoteTarget, emote: u8) -> Result<(), String> {
    emote_usable(emote, owns_item(ctx, sender, ITEM_KIND_EMOTE, emote as u32))?;
    require_own_target(ctx, sender, target)?;

    let (kind, id) = target.key();
    let existing: Vec<u64> = ctx.db.emote().emote_by_target().filter((kind, id))
        .map(|e| e.emote_row_id)
        .collect();
    let active = ctx.db.emote().owner_id().filter(sender).count() as u32;
    emote_placement(active, !existing.is_empty())?;
    for row in existing {
        delete_emote_row(ctx, row);
    }

    let expires_at = ctx.timestamp + std::time::Duration::from_millis(EMOTE_LIFETIME_MS);
    let row = ctx.db.emote().insert(emote_row(target, sender, emote, expires_at));
    ctx.db.emote_expiry_schedule().insert(EmoteExpirySchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(expires_at),
        emote_row_id: row.emote_row_id,
    });
    Ok(())
}

player_reducer!(pub fn set_emote(target: EmoteTarget, emote: u8) => set_emote_as);

/// Take the sender's emote off `target` before it runs out.
fn clear_emote_as(ctx: &ReducerContext, sender: Identity, target: EmoteTarget) -> Result<(), String> {
    require_own_target(ctx, sender, target)?;
    let (kind, id) = target.key();
    delete_emotes_for(ctx, kind, id);
    Ok(())
}

rate_limited_reducer!(pub fn clear_emote(target: EmoteTarget) => clear_emote_as);

/// Buy a paid emote with credits. Free emotes are everyone's already and are refused, so
/// a buy can never charge for one.
#[reducer]
pub fn buy_emote(ctx: &ReducerContext, item_id: u32) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_action(ctx, sender) { return Ok(()); }
    if item_id >= EMOTE_COUNT as u32 {
        return Err("Unknown emote".to_string());
    }
    let emote = item_id as u8;
    if emote_is_free(emote) {
        return Err("Emote is free".to_string());
    }
    purchase_cosmetic(ctx, sender, ITEM_KIND_EMOTE, item_id, emote_price_credits(emote))
}

#[reducer]
pub fn process_emote_expiry(ctx: &ReducerContext, job: EmoteExpirySchedule) {
    if !is_scheduler(ctx, "process_emote_expiry") { return; }
    // Tolerates a missing row: a replaced or cleared emote deletes its job with it, but a
    // job already handed to the scheduler may still fire once.
    ctx.db.emote().emote_row_id().delete(job.emote_row_id);
}
