//! The research queue: tech levels a player lines up in order, bought one after another as
//! soon as the energy for the front one is there. A Command Center perk, for the same reason
//! the rest of it is: it acts while the player is away. It changes no price; every level goes
//! through `buy_tech_level`, the path a click takes.
//!
//! Strict order. The front entry waits until it is affordable and nothing behind it skips
//! ahead, because the order is the player's plan. The whole list is validated when it is set
//! (prerequisites included, against the levels the queue itself will have reached), and
//! levels only ever go up outside a reset or refund, both of which clear the queue. So a stored queue stays
//! buyable; an entry that somehow is not is dropped rather than left blocking the rest.
#[allow(unused_imports)]
use crate::*;

pub(crate) const RESEARCH_QUEUE_MAX: usize = balance::RESEARCH_QUEUE_MAX;

/// One player's queue. No row means an empty queue: an emptied queue deletes its row.
#[table(accessor = research_queue, public)]
pub struct ResearchQueue {
    #[primary_key]
    pub player_id: Identity,
    /// Tech ids, front first. One entry per level.
    pub items: Vec<u8>,
}

/// What the front of a queue calls for, given the levels and energy right now.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum QueueStep {
    /// Nothing queued.
    Idle,
    /// Buy one level of this tech.
    Buy(u8),
    /// The front entry can never be bought (unknown id, or already at max): drop it.
    Drop,
    /// The front entry is not affordable yet.
    Wait,
}

/// Pure: what to do about the front of `items`. `cost(tech, level)` is the price of the step
/// from `level`.
pub(crate) fn next_queue_step(
    items: &[u8],
    levels: &[u32; TECH_COUNT],
    energy: u64,
    cost: impl Fn(u8, u32) -> u64,
) -> QueueStep {
    let Some(&head) = items.first() else { return QueueStep::Idle };
    let Some(&level) = levels.get(head as usize) else { return QueueStep::Drop };
    if level >= MAX_UPGRADE_LEVEL {
        return QueueStep::Drop;
    }
    if cost(head, level) <= energy { QueueStep::Buy(head) } else { QueueStep::Wait }
}

/// Pure: why `items` cannot be stored as a queue over `levels`, if it cannot. Walks the queue
/// in order with the levels it will have reached, so "Construction to 5, then Conversion" is
/// valid from Construction 4 even though Conversion is locked today.
pub(crate) fn research_queue_problem(items: &[u8], levels: &[u32; TECH_COUNT]) -> Option<String> {
    if items.len() > RESEARCH_QUEUE_MAX {
        return Some(format!("The research queue holds at most {} levels", RESEARCH_QUEUE_MAX));
    }
    let mut after = *levels;
    for &tech in items {
        let Some(level) = after.get(tech as usize).copied() else {
            return Some(format!("Invalid upgrade type (0 to {})", TECH_COUNT - 1));
        };
        if level >= MAX_UPGRADE_LEVEL {
            return Some(format!("{} would pass the max level", tech_name(tech)));
        }
        // The tree gates the first level only, as `upgrade_player_tech` does.
        let unmet = if level == 0 {
            tech_prerequisites(tech).iter().find(|&&(needed, need_level)| after[needed as usize] < need_level)
        } else {
            None
        };
        if let Some(&(needed, need_level)) = unmet {
            return Some(format!("Requires {} at level {}", tech_name(needed), need_level));
        }
        after[tech as usize] = level + 1;
    }
    None
}

/// Replace the caller's queue with `items`, front first, and buy whatever is already
/// affordable. An empty list clears it, which needs no rental: a lapsed player can still
/// empty a queue they can no longer run.
#[reducer]
pub fn set_research_queue(ctx: &ReducerContext, items: Vec<u8>) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    if ctx.db.player().identity().find(sender).is_none() {
        return Err("Player not found".to_string());
    }
    if items.is_empty() {
        clear_research_queue_of(ctx, sender);
        return Ok(());
    }
    require_feature(ctx, sender, FEATURE_COMMAND_CENTER)?;
    if let Some(problem) = research_queue_problem(&items, &tech_levels(ctx, sender)) {
        return Err(problem);
    }
    match ctx.db.research_queue().player_id().find(sender) {
        Some(row) => {
            ctx.db.research_queue().player_id().update(ResearchQueue { items, ..row });
        }
        None => {
            ctx.db.research_queue().insert(ResearchQueue { player_id: sender, items });
        }
    }
    drain_research_queue(ctx, sender);
    touch_active(ctx, sender);
    Ok(())
}

pub(crate) fn clear_research_queue_of(ctx: &ReducerContext, player: Identity) {
    ctx.db.research_queue().player_id().delete(player);
}

/// Drain every stored queue. Called once per sun production tick, after the payout.
pub(crate) fn drain_every_research_queue(ctx: &ReducerContext) {
    let holders: Vec<Identity> = ctx.db.research_queue().iter().map(|q| q.player_id).collect();
    for player in holders {
        drain_research_queue(ctx, player);
    }
}

/// Buy from the front of `player`'s queue until the front is not affordable. Does nothing
/// while the Command Center is lapsed: the queue keeps its entries and resumes on renewal.
pub(crate) fn drain_research_queue(ctx: &ReducerContext, player: Identity) {
    let Some(row) = ctx.db.research_queue().player_id().find(player) else { return };
    if require_feature(ctx, player, FEATURE_COMMAND_CENTER).is_err() {
        return;
    }
    let mut items = row.items.clone();
    // Each pass either removes the front entry or stops, so this ends within `items.len()`.
    loop {
        let energy = effective_private(ctx, player).map_or(0, |p| p.energy);
        let step = next_queue_step(&items, &tech_levels(ctx, player), energy, |t, l| tech_step_cost(ctx, t, l));
        match step {
            QueueStep::Idle | QueueStep::Wait => break,
            QueueStep::Drop => {
                items.remove(0);
            }
            QueueStep::Buy(tech) => {
                items.remove(0);
                match buy_tech_level(ctx, player, tech) {
                    Ok(level) => log_queue_purchase(ctx, player, tech, level),
                    Err(e) => log::warn!("research queue of {} dropped {}: {}", player, tech_name(tech), e),
                }
            }
        }
    }
    if items.is_empty() {
        clear_research_queue_of(ctx, player);
    } else if items != row.items {
        ctx.db.research_queue().player_id().update(ResearchQueue { items, ..row });
    }
}

/// One log row per level the queue bought, so a player coming back sees where the energy
/// went. Filed under the Command Center's log type, which is what bought it.
fn log_queue_purchase(ctx: &ReducerContext, player: Identity, tech: u8, level: u32) {
    let home = ctx.db.player().identity().find(player).map_or((0, 0), |p| (p.home_x, p.home_y));
    insert_log(
        ctx, player, LOG_TYPE_COMMAND, home.0, home.1,
        log_detail("log.researchQueue", &[&tech.to_string(), &level.to_string()]),
    );
}
