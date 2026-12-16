//! Starred bodies: a player's own short list of planets, suns, bases and black holes, shown
//! as a filter in the Focus panel.
//!
//! A star belongs to the player, not to the body, and only the player sees it (see the
//! `BODY_STAR_*` rules in `rls.rs`). Only a body the player owns can be starred. A star on a
//! body that was since lost or destroyed is not deleted at that moment, since every capture
//! and deletion path would need to know about stars; instead every `set_body_starred` call
//! prunes the caller's stars on bodies they no longer own, which keeps one player's rows
//! bounded by what they hold. The client only lists owned bodies, so a stale star never shows.
//!
//! Split out of lib.rs on the same `use crate::*` convention as `body_name`, whose
//! `NamedBody` names the starred body.
#[allow(unused_imports)]
use crate::*;

#[table(accessor = body_star, public)]
pub struct BodyStar {
    #[primary_key]
    #[auto_inc]
    pub star_id: u64,
    #[index(btree)]
    pub owner_id: Identity,
    pub target: NamedBody,
}

/// Which of `stars` the caller should no longer hold: those whose body `owner_of` reports
/// as gone (`Err`) or held by someone else. Pure, so the rule is unit-tested.
pub(crate) fn stale_stars(
    stars: &[(u64, NamedBody)],
    me: Identity,
    owner_of: impl Fn(NamedBody) -> Result<Option<Identity>, String>,
) -> Vec<u64> {
    stars
        .iter()
        .filter(|(_, target)| owner_of(*target).ok().flatten() != Some(me))
        .map(|(id, _)| *id)
        .collect()
}

/// Remove every star in the world. For `reset_world`: the new world reuses body ids.
pub(crate) fn delete_all_body_stars(ctx: &ReducerContext) {
    let ids: Vec<u64> = ctx.db.body_star().iter().map(|s| s.star_id).collect();
    for id in ids {
        ctx.db.body_star().star_id().delete(id);
    }
}

/// Remove every star `identity` holds. For `purge_player_rows`.
pub(crate) fn delete_player_body_stars(ctx: &ReducerContext, identity: Identity) {
    let ids: Vec<u64> = ctx.db.body_star().owner_id().filter(identity).map(|s| s.star_id).collect();
    for id in ids {
        ctx.db.body_star().star_id().delete(id);
    }
}

/// Star or unstar `target`, one of the caller's own bodies. Starring an already starred
/// body, or unstarring one that is not, does nothing. No action token: a star changes
/// nothing in the world, like the log preferences.
#[reducer]
pub fn set_body_starred(ctx: &ReducerContext, target: NamedBody, starred: bool) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if starred && named_body_owner(ctx, target)? != Some(sender) {
        return Err("You don't own this body".to_string());
    }
    let mine: Vec<(u64, NamedBody)> = ctx.db.body_star().owner_id().filter(sender)
        .map(|s| (s.star_id, s.target))
        .collect();
    for id in stale_stars(&mine, sender, |t| named_body_owner(ctx, t)) {
        ctx.db.body_star().star_id().delete(id);
    }
    let existing = mine.iter().find(|(_, t)| *t == target).map(|(id, _)| *id);
    match (existing, starred) {
        (None, true) => {
            ctx.db.body_star().insert(BodyStar { star_id: 0, owner_id: sender, target });
        }
        (Some(id), false) => {
            ctx.db.body_star().star_id().delete(id);
        }
        _ => {}
    }
    Ok(())
}
