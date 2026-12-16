//! Body names: a name the owner gives one of their planets, suns, bases or black holes.
//!
//! A name belongs to the body, not to the player who chose it: it survives a capture, a
//! gift or a release, and only the body's current owner may change or clear it. It goes
//! when the body goes, so every path that deletes a planet, sun, base or black hole calls
//! `delete_body_name`. Names are unique across every body in the world, ignoring case,
//! and the `#[unique] name_lower` column is what enforces that.
//!
//! Split out of lib.rs on the same `use crate::*` convention as `emote`.
#[allow(unused_imports)]
use crate::*;

pub(crate) const MAX_BODY_NAME_LENGTH: usize = balance::MAX_BODY_NAME_LENGTH;

/// The body a name belongs to. A reducer argument of this type names exactly one body of
/// one kind. Comets are left out on purpose: they expire within the hour.
#[derive(SpacetimeType, Clone, Copy, Debug, PartialEq, Eq)]
pub enum NamedBody {
    Planet(u64),
    Sun(u64),
    Base(u64),
    /// Keyed by galaxy id, the black hole's own primary key. Its name is also the name
    /// the galaxy is shown under.
    BlackHole(u64),
}

/// Ids fit in the low 56 bits of a `body_key`; the kind takes the top byte.
const BODY_KEY_ID_BITS: u32 = 56;

impl NamedBody {
    /// The primary key of this body's `body_name` row: the kind in the top byte, the id
    /// below it, so two kinds sharing an id can never collide.
    pub(crate) fn key(self) -> u64 {
        let (kind, id) = match self {
            NamedBody::Planet(id) => (0u64, id),
            NamedBody::Sun(id) => (1, id),
            NamedBody::Base(id) => (2, id),
            NamedBody::BlackHole(id) => (3, id),
        };
        assert!(id < (1u64 << BODY_KEY_ID_BITS), "body id {id} does not fit a body_key");
        (kind << BODY_KEY_ID_BITS) | id
    }
}

/// A name showing on a body. World-visible: every client subscribes to the whole table.
#[table(accessor = body_name, public)]
pub struct BodyName {
    /// `NamedBody::key` of `target`. Written only by `body_name_row`, so it cannot drift.
    #[primary_key]
    pub body_key: u64,
    pub target: NamedBody,
    pub name: String,
    /// Lowercased `name`. Unique, so two bodies can never carry names that differ only in
    /// case, no matter which code path writes the row.
    #[unique]
    pub name_lower: String,
    pub named_by: Identity,
    pub named_at: Timestamp,
}

// ── Pure rules ───────────────────────────────────────────────────────────────

/// Clean up a proposed name. `Ok(None)` means the input was blank, which clears the name;
/// an over-long name is refused rather than cut. Length is counted in characters, so a
/// name in Cyrillic or Chinese gets the same budget as one in Latin script.
pub(crate) fn validate_body_name(raw: &str) -> Result<Option<String>, String> {
    let Some(name) = sanitize_display_name(raw) else {
        return Ok(None);
    };
    if name.chars().count() > MAX_BODY_NAME_LENGTH {
        return Err(format!("Name must be at most {MAX_BODY_NAME_LENGTH} characters"));
    }
    Ok(Some(name))
}

/// The only constructor of a `BodyName` row, so `body_key` and `name_lower` always match
/// `target` and `name`.
pub(crate) fn body_name_row(target: NamedBody, name: String, named_by: Identity, named_at: Timestamp) -> BodyName {
    BodyName {
        body_key: target.key(),
        target,
        name_lower: name.to_lowercase(),
        name,
        named_by,
        named_at,
    }
}

// ── Keeping the table consistent with the bodies ─────────────────────────────

/// Remove the name of `target`, if it has one. Called wherever a body is deleted.
pub(crate) fn delete_body_name(ctx: &ReducerContext, target: NamedBody) {
    ctx.db.body_name().body_key().delete(target.key());
}

/// Remove every body name in the world. For `reset_world`.
pub(crate) fn delete_all_body_names(ctx: &ReducerContext) {
    let keys: Vec<u64> = ctx.db.body_name().iter().map(|n| n.body_key).collect();
    for key in keys {
        ctx.db.body_name().body_key().delete(key);
    }
}

/// The current owner of the body `target` names, or an error if there is no such body.
pub(crate) fn named_body_owner(ctx: &ReducerContext, target: NamedBody) -> Result<Option<Identity>, String> {
    let owner = match target {
        NamedBody::Planet(id) => ctx.db.planet().planet_id().find(id).map(|b| b.owner_id),
        NamedBody::Sun(id) => ctx.db.sun2().sun_id().find(id).map(|b| b.owner_id),
        NamedBody::Base(id) => ctx.db.base().base_id().find(id).map(|b| b.owner_id),
        NamedBody::BlackHole(id) => ctx.db.black_hole().galaxy_id().find(id).map(|b| b.owner_id),
    };
    owner.ok_or_else(|| "Body not found".to_string())
}

// ── Reducers ─────────────────────────────────────────────────────────────────

/// Name `target`, one of the sender's own bodies, or clear its name with a blank `name`.
/// Verified accounts only, the same rule as usernames: the name is shown to everyone.
fn rename_body_as(ctx: &ReducerContext, sender: Identity, target: NamedBody, name: String) -> Result<(), String> {
    require_verified_player(ctx, sender)?;
    if named_body_owner(ctx, target)? != Some(sender) {
        return Err("You don't own this body".to_string());
    }
    let key = target.key();
    let Some(name) = validate_body_name(&name)? else {
        delete_body_name(ctx, target);
        return Ok(());
    };
    let row = body_name_row(target, name, sender, ctx.timestamp);
    if let Some(holder) = ctx.db.body_name().name_lower().find(&row.name_lower) {
        // The same body may change the case of its own name; any other body may not.
        if holder.body_key != key {
            return Err("Name already taken".to_string());
        }
    }
    delete_body_name(ctx, target);
    ctx.db.body_name().insert(row);
    Ok(())
}

player_reducer!(pub fn rename_body(target: NamedBody, name: String) => rename_body_as);
