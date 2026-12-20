use std::collections::{HashMap, HashSet};

use spacetimedb::{reducer, Identity, ReducerContext, Table};

#[allow(unused_imports)]
use crate::*;

/// One-time data migration hook, invoked on EVERY production deploy (see
/// `scripts/publish-*.sh`).
///
/// Historically every migration here had to be *self-draining* — it drained or deleted
/// the source rows it read, so a later run was a no-op. A migration that cannot drain,
/// because players immediately recreate the state it touched, guards itself with the
/// `applied_migration` marker table instead (`migration_done` / `mark_migration_done`).
///
/// Reference — previous migrations (all since removed) copied clan-owned energy/upgrades
/// onto individual players and then zeroed the source; refunded a removed upgrade type;
/// cleared removed schedules; adopted a pre-multi-galaxy world into "galaxy 0";
/// backfilled `player_private` from the mirror columns that used to sit on `player`; and
/// blanked the retired `player_email.token` column (the table split below then dropped it).
///
/// NOTE ON AUTHORIZATION: this reducer is deliberately not gated on `require_service`.
/// The service identity is whoever first published the database (`init` records it), and
/// a database first published before that rule existed may have registered a different one,
/// so a `require_service` check could reject the deploy's own call on an older database.
/// Every migration below must therefore be safe to trigger from an arbitrary client at
/// an arbitrary moment — which the marker guard plus curve gating gives us: firing it
/// early performs exactly the intended migration, just sooner, and only once. The whole
/// reducer is also marked done per build (`MODULE_BUILD_ID`, from build.rs), so repeated
/// calls cannot be used to make the server rescan its tables.
///
/// The `ensure_world_loops` call is not a migration; it is how a running database picks up
/// a world loop it has never had, or one whose interval or schedule kind has changed since
/// its last deploy. `init` cannot do that job — it only runs on a database's first publish.
#[reducer]
#[allow(unused_variables)]
pub fn migration_update(ctx: &ReducerContext) {
    // Once per deployed build. The deploy script's call is the first one after a publish,
    // so it runs everything below; a client calling again later finds the marker and does
    // nothing. The service identity may always re-run it.
    let build_marker = format!("migration_update@{}", env!("MODULE_BUILD_ID"));
    if migration_done(ctx, &build_marker) && require_service(ctx).is_err() {
        log::info!("migration_update: already ran for this build, ignoring call from {}", ctx.sender().to_hex());
        return;
    }
    // ── Dead-column table splits ──────────────────────────────────────────────
    // SpacetimeDB cannot drop a column in place, so each table that carried a dead
    // column was renamed to `<x>2` and its rows are copied over here; see the note
    // above the retired definitions at the bottom of this file. These run before
    // everything else so the older migrations below, which read the live accessors,
    // see the copied rows on any replay.
    migrate_meteorite_split(ctx);
    migrate_sun_split(ctx);
    migrate_game_log_split(ctx);
    migrate_clan_split(ctx);
    migrate_referral_split(ctx);
    migrate_player_quest_split(ctx);
    migrate_human_attestation_split(ctx);
    migrate_player_email_split(ctx);
    migrate_command_schedule_split(ctx);
    migrate_drain_sun_production_schedule(ctx);

    migrate_tech_quadratic_reset(ctx);
    // After the quadratic reset, whose marker switches the live curve this one refunds at.
    migrate_tech_tree_reset(ctx);
    // After the tree reset: it refunds at the flat curve that marker leaves live, and its
    // marker writes the switch to depth pricing.
    migrate_tech_depth_repricing(ctx);
    migrate_backfill_owner_key(ctx);
    migrate_player_score_split(ctx);
    // After the owner-key backfill: it recounts via `owned_planet_ids` / `owned_sun_ids`,
    // which fall back to a full table scan until that migration has run.
    migrate_player_counts_split(ctx);
    // Deliberately last of the tech-touching migrations: it derives from
    // `player_upgrade`, which the three tech resets above may have just zeroed.
    migrate_backfill_player_tech(ctx);
    migrate_purge_guest_clans(ctx);
    migrate_backfill_chat_head(ctx);
    // In this order: the second reads `created_at`, which the first is what fixes. Swapped,
    // every undated galaxy would still look epoch-old and get its whole backlog forgiven
    // under a marker that never fires again.
    migrate_legacy_galaxy_creation_dates(ctx);
    migrate_seed_black_hole_consumption(ctx);
    migrate_trim_push_subscriptions(ctx);
    migrate_neutral_bases_to_raiser(ctx);
    migrate_legacy_tutorial(ctx);
    // No migration for the "always one free galaxy an outsider can reach" invariant: a
    // deploy converges on it by itself, because `process_galaxy_maintenance` provisions the
    // open galaxy on its next tick. One added here would race that tick and leave two.
    ensure_world_loops(ctx);
    mark_migration_done(ctx, &build_marker);
}

/// How many `push_subscription` rows one `migration_update` deletes. Same reasoning as
/// `MIGRATION_LOG_BUDGET` below: a transaction that blows its budget is rolled back whole,
/// and until this ran nothing bounded the table, so it is the one place a genuinely
/// enormous row count is plausible rather than theoretical.
const MIGRATION_PUSH_TRIM_BUDGET: usize = 20_000;

/// Bring `push_subscription` back inside the bounds `register_push_subscription` now
/// enforces: the per-account device cap, and the endpoint and key lengths.
///
/// Until those existed, `POST /api/push/subscribe` stored whatever the request body
/// carried, without a length or a count limit, so a row here can be arbitrarily long and an
/// account can hold arbitrarily many. The reducer alone does not fix that: it only trims an
/// account at the moment that account registers again, so a stuffed account that is then
/// abandoned keeps its rows forever, and they go into every future snapshot.
///
/// Derived state, recomputed rather than marker-guarded, so it is idempotent and doubles as
/// a repair pass — same reasoning as `migrate_backfill_chat_head`. A marker would be wrong
/// twice over here: players recreate these rows constantly, so a one-shot could only clean
/// what existed on one particular deploy, and a budgeted pass that marked itself done would
/// abandon whatever it did not reach.
fn migrate_trim_push_subscriptions(ctx: &ReducerContext) {
    let mut budget = MIGRATION_PUSH_TRIM_BUDGET;
    let mut too_long = 0usize;
    let mut over_cap = 0usize;

    // Oversized rows first, and by identity afterwards, so a row that is both only counts
    // once and the cap is applied to what actually remains.
    let oversized: Vec<u64> = ctx
        .db
        .push_subscription()
        .iter()
        .filter(|s| {
            s.endpoint.len() > crate::balance::MAX_PUSH_ENDPOINT_LENGTH
                || s.p256dh.len() > crate::auth::MAX_PUSH_KEY_LENGTH
                || s.auth.len() > crate::auth::MAX_PUSH_KEY_LENGTH
        })
        .map(|s| s.sub_id)
        .take(budget)
        .collect();
    for id in oversized {
        ctx.db.push_subscription().sub_id().delete(id);
        too_long += 1;
        budget -= 1;
    }

    let mut by_identity: HashMap<Identity, Vec<u64>> = HashMap::new();
    for sub in ctx.db.push_subscription().iter() {
        by_identity.entry(sub.identity).or_default().push(sub.sub_id);
    }
    for (_, ids) in by_identity {
        if budget == 0 {
            break;
        }
        // The same function the reducer uses, so the eviction policy is decided once.
        for id in crate::auth::push_subscriptions_over_cap(
            ids,
            crate::balance::MAX_PUSH_SUBSCRIPTIONS_PER_PLAYER,
        ) {
            if budget == 0 {
                break;
            }
            ctx.db.push_subscription().sub_id().delete(id);
            over_cap += 1;
            budget -= 1;
        }
    }

    if too_long > 0 || over_cap > 0 {
        log::info!(
            "migration_update: push trim deleted {} oversized row(s) and {} past the per-player cap",
            too_long,
            over_cap
        );
    }
}

/// Seed `chat_head` from the existing `chat_message` backlog.
///
/// Without this an already-running world has no head row until somebody sends the next
/// message, and until then no client can see that it has unread chat. `reset_world`
/// preserves chat history, so this is the only path that needs to catch up.
///
/// Derived state, recomputed rather than guarded, so it is idempotent and doubles as a
/// repair pass — same reasoning as `migrate_backfill_player_tech`.
fn migrate_backfill_chat_head(ctx: &ReducerContext) {
    let Some(newest) = ctx.db.chat_message().iter().max_by_key(|m| m.message_id) else {
        return; // No chat yet; the first message writes the row.
    };
    let want = ChatHead {
        id: CHAT_HEAD_ID,
        latest_message_id: newest.message_id,
        latest_sender: newest.sender_identity,
    };
    match ctx.db.chat_head().id().find(CHAT_HEAD_ID) {
        Some(existing)
            if existing.latest_message_id == want.latest_message_id
                && existing.latest_sender == want.latest_sender => {}
        Some(_) => {
            ctx.db.chat_head().id().update(want);
            log::info!("migration_update: corrected chat_head to {}", newest.message_id);
        }
        None => {
            ctx.db.chat_head().insert(want);
            log::info!("migration_update: seeded chat_head at {}", newest.message_id);
        }
    }
}

/// Populate `player_tech` from `player_upgrade` for every player who has bought tech.
///
/// Neither marker-guarded nor self-draining, and deliberately so: `put_player_tech` is a
/// full recompute from the source table with a no-op guard on the write, so running this
/// is idempotent by construction. That makes it a repair pass as much as a backfill — if a
/// future write path ever touches `player_upgrade` without updating the mirror, the next
/// deploy silently corrects it.
///
/// Driven off the distinct owners in `player_upgrade` rather than off `player`: a player
/// with no upgrades gets no row (see `PlayerTech`), so walking every account would be a
/// scan that writes nothing for the majority of them.
fn migrate_backfill_player_tech(ctx: &ReducerContext) {
    // Snapshot before mutating: never write a table while iterating it.
    let owners: HashSet<Identity> = ctx.db.player_upgrade().iter().map(|u| u.player_id).collect();
    let before = ctx.db.player_tech().iter().count();
    for id in &owners {
        put_player_tech(ctx, *id);
    }
    let after = ctx.db.player_tech().iter().count();
    if after != before {
        log::info!(
            "migration_update: player_tech rows {} -> {} across {} tech owners",
            before, after, owners.len()
        );
    }
}

/// Guests are barred from clans going forward (`clan_ops::require_verified_for_clan`).
/// This purges the guests already sitting inside one: a clan a guest leads is disbanded
/// outright, and a guest member of a clan whose leader is verified is simply dropped from
/// it. Every pending invite to or from a guest is deleted either way.
///
/// Neither marker-guarded nor self-draining, and deliberately so, same reasoning as
/// `migrate_backfill_player_tech` above: the decision (`clan_ops::plan_guest_clan_purge`)
/// is a pure recompute from `player.verified`, so a second run over an already-clean
/// world finds nothing to do. That makes this a permanent repair pass rather than a
/// one-time migration — the reducer gate can (and should) be trusted to keep new guests
/// out, but this keeps converging the world if it is ever wrong.
fn migrate_purge_guest_clans(ctx: &ReducerContext) {
    // Snapshot before mutating: never write a table while iterating it.
    let clan_rows: Vec<Clan> = ctx.db.clan2().iter().collect();
    let member_rows: Vec<ClanMember> = ctx.db.clan_member2().iter().collect();

    let clans: Vec<(u64, bool)> = clan_rows.iter()
        .map(|c| (c.clan_id, player_is_verified(ctx, c.leader)))
        .collect();
    let members: Vec<(u64, u64, bool)> = member_rows.iter()
        .map(|m| (m.member_id, m.clan_id, player_is_verified(ctx, m.player_id)))
        .collect();

    let plan = clan_ops::plan_guest_clan_purge(&clans, &members);
    if plan.disband.is_empty() && plan.drop_members.is_empty() {
        return;
    }

    // Which clans exist, read before any row is deleted, to flag orphaned member rows.
    let leader_by_clan: HashMap<u64, Identity> = clan_rows.iter()
        .map(|c| (c.clan_id, c.leader))
        .collect();

    for clan_id in &plan.disband {
        clan_ops::disband_clan_rows(ctx, *clan_id);
    }

    // Every member_id in `plan.drop_members` came from `members`, which was built 1:1 from
    // `member_rows`, so this lookup always finds a row.
    let member_by_id: HashMap<u64, &ClanMember> = member_rows.iter()
        .map(|m| (m.member_id, m))
        .collect();
    for member_id in &plan.drop_members {
        let member = member_by_id[member_id];
        // The member's whole clan, read before the write: whoever shares the row's
        // `clan_id`, which is everyone `are_allied` counts, even for an orphaned row; see
        // `AllianceFootprint`.
        let footprint = settle_before_alliance_change(ctx, &get_alliance_group(ctx, member.player_id));
        ctx.db.clan_member2().member_id().delete(*member_id);
        reschedule_after_alliance_change(ctx, footprint);
        // The clan this member belongs to is, by construction, one that survives (see
        // `plan_guest_clan_purge`) — UNLESS the row was already orphaned before this ran,
        // pointing at a clan_id nothing resolves. That is exactly the shape of state this
        // pass exists to clean up, so the row still gets deleted above. Never index
        // `leader_by_clan` directly: a panic aborts the whole `migration_update`
        // transaction, rolling back every disband and drop this pass had already made.
        if !leader_by_clan.contains_key(&member.clan_id) {
            log::warn!(
                "migrate_purge_guest_clans: clan_member2 {} pointed at missing clan {}",
                member_id, member.clan_id
            );
        }
    }

    // Every invite to or from a guest, regardless of whether its clan survived.
    let stale_invites: Vec<u64> = ctx.db.clan_invite2().iter()
        .filter(|inv| !player_is_verified(ctx, inv.to_player) || !player_is_verified(ctx, inv.from_player))
        .map(|inv| inv.invite_id)
        .collect();
    let invite_count = stale_invites.len();
    for id in stale_invites {
        ctx.db.clan_invite2().invite_id().delete(id);
    }

    log::info!(
        "migration_update: guest-clan purge disbanded {} clans, dropped {} guest members, removed {} stale invites",
        plan.disband.len(), plan.drop_members.len(), invite_count
    );
}

/// Lifetime energy moved off the public `player` row onto `PlayerScore`. Copy every
/// existing value across.
///
/// Nothing is deleted. `Player.total_energy` keeps whatever it held — dropping a column
/// is a data-destroying schema change, and the publish scripts never pass
/// `--delete-data`. The column is simply no longer written, and `total_energy_of` still
/// reads it for any player this has not reached.
///
/// Marker-guarded rather than self-draining, and the guard is load-bearing rather than an
/// optimisation: the source column is retired in place, not cleared, so a second run would
/// find the same frozen numbers and overwrite everything players earned in between.
///
/// Order against a live world does not matter. A sun payout landing before this runs seeds
/// the row through `add_total_energy`, which carries the retired column across itself, so
/// the player is already correct and the skip below is right to leave them alone. A payout
/// landing after finds a backfilled row and adds to it. Either way nobody's history is
/// reset, which is why the skip tests for the row rather than for a zero value.
fn migrate_player_score_split(ctx: &ReducerContext) {
    if migration_done(ctx, MIGRATION_PLAYER_SCORE_SPLIT) {
        return;
    }

    // Snapshot before mutating: never write a table while iterating it.
    let players: Vec<Player> = ctx.db.player().iter().collect();
    let mut copied = 0usize;
    let mut carried = 0u64;
    for p in players {
        if ctx.db.player_score().identity().find(p.identity).is_some() {
            continue;
        }
        ctx.db.player_score().insert(PlayerScore {
            identity: p.identity,
            total_energy: p.total_energy,
            // Carried across too, exactly like total_energy: migrate_player_counts_split
            // (just below) immediately recomputes both from the owner_key index and
            // overwrites whatever is seeded here, so this only matters for a replay
            // (already marker-guarded) or an interleaving this migration cannot see.
            planet_count: p.planet_count,
            sun_count: p.sun_count,
        });
        copied += 1;
        carried = carried.saturating_add(p.total_energy);
    }

    mark_migration_done(ctx, MIGRATION_PLAYER_SCORE_SPLIT);
    log::info!(
        "{}: carried {} lifetime energy across {} players",
        MIGRATION_PLAYER_SCORE_SPLIT, carried, copied
    );
}

/// Capture counts (`planet_count`, `sun_count`) moved off the public `player` row onto
/// `PlayerScore`, for the same reason `total_energy` did (see `migrate_player_score_split`
/// just above) — except capture is the core game loop over hundreds of thousands of
/// planets, not a once-a-minute per-sun payout, so the broadcast this stops is the largest
/// one in the module.
///
/// Recomputes from `planet` / `sun2` rather than copying the retired columns across. Between
/// `publish` and this call there is a live gap (`scripts/publish-*.sh` runs them as separate
/// transactions) during which a capture can already have called `write_planet_count` /
/// `write_sun_count` and created a `player_score` row holding the TRUE post-deploy count for
/// that one player; copying the pre-deploy `player` value over it here would stomp that
/// fresh count with a stale one. Recomputing instead always lands on the true current
/// count, whichever order the two land in.
///
/// Unlike `migrate_player_score_split`, this migration is idempotent by construction — a
/// planet or sun recount converges to the same answer no matter how many times it runs, and
/// `write_planet_count` / `write_sun_count` already no-op when the count is unchanged. The
/// marker exists only to skip the rescan on every later boot, not for correctness.
fn migrate_player_counts_split(ctx: &ReducerContext) {
    if migration_done(ctx, MIGRATION_PLAYER_COUNTS_SPLIT) {
        return;
    }

    let player_ids: Vec<Identity> = ctx.db.player().iter().map(|p| p.identity).collect();
    let mut touched = 0usize;
    for player_id in player_ids {
        let planets = countable_planets(owned_planet_ids(ctx, player_id));
        let suns = owned_sun_ids(ctx, player_id).count() as u32;
        write_planet_count(ctx, player_id, planets);
        write_sun_count(ctx, player_id, suns);
        touched += 1;
    }

    mark_migration_done(ctx, MIGRATION_PLAYER_COUNTS_SPLIT);
    log::info!(
        "{}: recounted planets and suns for {} players",
        MIGRATION_PLAYER_COUNTS_SPLIT, touched
    );
}

/// Tech upgrade costs moved from linear `100·(L+1)` to quadratic `100·(L+1)²`
/// (`tech_step_cost_quadratic`). Every player is reset to level 0 and refunded exactly
/// what they PAID under the old curve — `legacy_tech_cumulative`, a frozen historical
/// formula, deliberately not the live one.
///
/// The refund lands in `player_private.energy` (the spendable balance) ONLY.
/// `total_energy` is a lifetime, monotonic leaderboard counter; a re-spec is not
/// earnings and must not inflate it.
///
/// Writing the marker is also what switches the live curve to quadratic (see
/// `tech_repricing_active`). Both happen in this one transaction, which is the whole
/// point: it leaves no window in which quadratic prices apply to legacy levels. In such
/// a window anyone could call `reset_player_tech` and be refunded the quadratic
/// cumulative for levels bought at linear prices — up to 166M energy for 500 credits,
/// and unrecoverable, since this migration would then find those levels already zeroed.
///
/// This migration is NOT self-draining. After it runs players buy levels again, and a
/// second run would zero those quadratic-priced levels and refund them at the frozen
/// linear rate — mass theft. Hence the marker.
fn migrate_tech_quadratic_reset(ctx: &ReducerContext) {
    if migration_done(ctx, MIGRATION_TECH_QUADRATIC) {
        return;
    }

    // Snapshot before mutating: never write a table while iterating it.
    let upgrades: Vec<PlayerUpgrade> = ctx.db.player_upgrade().iter().collect();

    // ── 1. Materialize production BEFORE Construction is zeroed ───────────────
    // `apply_production_with_interval` recomputes probes over the entire span since
    // `last_update_tick` at the CURRENT interval. A planet with no automation is only
    // materialized lazily, so that span can be days old. Zeroing Construction first
    // would re-price the whole backlog at the slower interval — a silent haircut of up
    // to 33% at Construction 100. Settle the backlog at the rate players actually
    // earned it at, then reset.
    let materialized = settle_construction_holders_legacy(ctx, &upgrades, &mut HashSet::new());

    // ── 2. Refund at the old price and reset every level to 0 ─────────────────
    let mut refunds: HashMap<Identity, u64> = HashMap::new();
    let mut skipped = 0u32;
    for u in upgrades {
        if u.level == 0 {
            continue;
        }
        // `update_private` silently no-ops when the `player` row is gone, which would
        // evaporate the refund while still zeroing the level. Leave orphans untouched.
        if ctx.db.player().identity().find(u.player_id).is_none() {
            log::warn!(
                "migration_update: skipping orphaned player_upgrade {} (no player row)",
                u.upgrade_id
            );
            skipped += 1;
            continue;
        }
        let entry = refunds.entry(u.player_id).or_insert(0);
        *entry = entry.saturating_add(legacy_tech_cumulative(u.level));
        // Set to 0 rather than delete: zeroed rows keep `reset_player_tech`'s
        // "No upgrades to reset" guard firing, and make a re-run a no-op by construction.
        ctx.db.player_upgrade().upgrade_id().update(PlayerUpgrade { level: 0, ..u });
    }

    let mut total_refund = 0u64;
    for (player_id, refund) in &refunds {
        // Per-player line item: the only forensic record, and the only way to reverse
        // this by hand. Do not remove for tidiness.
        log::info!(
            "migration_update: refunding {} energy to {}",
            refund,
            player_id.to_hex().to_string()
        );
        update_private(ctx, *player_id, |pp| pp.energy = pp.energy.saturating_add(*refund));
        total_refund = total_refund.saturating_add(*refund);
    }

    // Deliberately NOT calling `reschedule_planet_automation` here. It calls
    // `recount_planets` (a whole-world scan) per planet and can fire `do_launch_swarm`,
    // which would mass-launch every auto-attack planet in the world inside this single
    // transaction. A stale schedule merely fires early and self-corrects on the next
    // `process_planet_automation`.

    // ── 3. Marker last: also the switch that makes the quadratic curve live ───
    mark_migration_done(ctx, MIGRATION_TECH_QUADRATIC);
    log::info!(
        "migration_update: {} applied — reset tech for {} players, refunded {} energy, \
         materialized {} planets, skipped {} orphaned rows",
        MIGRATION_TECH_QUADRATIC, refunds.len(), total_refund, materialized, skipped
    );
}

/// What `migrate_tech_tree_reset` and `migrate_tech_depth_repricing` do to
/// `player_upgrade`, decided without a `ReducerContext` so `mod tests` can run it.
#[derive(Debug, Default, PartialEq, Eq)]
pub(crate) struct TechTreeResetPlan {
    /// Energy returned to each player's spendable balance, sorted by identity so the writes
    /// do not depend on `HashMap` order.
    pub refunds: Vec<(Identity, u64)>,
    /// `upgrade_id`s whose level goes to 0.
    pub zero: Vec<u64>,
    /// `upgrade_id`s left alone because their player row is gone: `update_private` would
    /// silently drop the refund while the level still went.
    pub skipped: Vec<u64>,
}

/// Pure: refund every non-zero `player_upgrade` row at the cumulative cost of its own type
/// under the FROZEN flat curve (`flat_tech_cumulative`: quadratic, x10 for a field effect),
/// and zero it.
///
/// Both migrations that use it refund levels bought at the flat curve: the tree reset runs
/// while the flat curve is live (after the quadratic reset, before the depth re-pricing),
/// and the depth re-pricing refunds what players bought between the two. Never the live
/// curve, which by the time the depth marker is written is a different one. A second plan
/// over the rows this one zeroed is empty, which is what makes each marker belt and braces
/// rather than the only guard, and what makes the depth re-pricing a no-op on a database
/// where the tree reset ran in the same `migration_update`.
pub(crate) fn plan_flat_tech_refund(
    upgrades: &[PlayerUpgrade],
    has_player: impl Fn(Identity) -> bool,
) -> TechTreeResetPlan {
    let mut refunds: HashMap<Identity, u64> = HashMap::new();
    let mut plan = TechTreeResetPlan::default();
    for u in upgrades {
        if u.level == 0 {
            continue;
        }
        if !has_player(u.player_id) {
            plan.skipped.push(u.upgrade_id);
            continue;
        }
        let entry = refunds.entry(u.player_id).or_insert(0);
        *entry = entry.saturating_add(flat_tech_cumulative(u.upgrade_type, u.level));
        plan.zero.push(u.upgrade_id);
    }
    plan.refunds = refunds.into_iter().collect();
    plan.refunds.sort_by_key(|(id, _)| *id);
    plan
}

/// Apply `plan`'s refund, zeroing and game-log steps, shared by both tech resets. Call
/// after settling every backlog the zeroing reprices. Returns the total refunded.
///
/// - Refunds each player's total into `player_private.energy` ONLY. `total_energy` is a
///   lifetime leaderboard counter and a re-spec is not earnings.
/// - Sets every level to 0 rather than deleting rows, so `migrate_backfill_player_tech`
///   (later in `migration_update`) rewrites each mirror row, and `reset_player_tech`'s
///   "No upgrades to reset" guard keeps firing.
/// - Writes one `LOG_TYPE_TECH_REFUND` game-log entry per refunded player with the amount.
///
/// Deliberately NOT rescheduling planet automation, for the reason
/// `migrate_tech_quadratic_reset` gives.
fn apply_tech_refund(
    ctx: &ReducerContext,
    upgrades: &[PlayerUpgrade],
    plan: &TechTreeResetPlan,
    migration: &str,
) -> u64 {
    for id in &plan.skipped {
        log::warn!("migration_update: {}: skipping orphaned player_upgrade {} (no player row)", migration, id);
    }
    let by_id: HashMap<u64, &PlayerUpgrade> = upgrades.iter().map(|u| (u.upgrade_id, u)).collect();
    for id in &plan.zero {
        let u = by_id[id];
        ctx.db.player_upgrade().upgrade_id().update(PlayerUpgrade {
            upgrade_id: u.upgrade_id,
            player_id: u.player_id,
            upgrade_type: u.upgrade_type,
            level: 0,
        });
    }

    let mut total_refund = 0u64;
    for (player_id, refund) in &plan.refunds {
        // Per-player line item: the only forensic record, and the only way to reverse
        // this by hand. Do not remove for tidiness.
        log::info!(
            "migration_update: {} refunding {} energy to {}",
            migration,
            refund,
            player_id.to_hex()
        );
        update_private(ctx, *player_id, |pp| pp.energy = pp.energy.saturating_add(*refund));
        // Home coordinates for the reason `settle_referral` gives: the Logs panel pans to a
        // log's position on click.
        let home = ctx.db.player().identity().find(*player_id)
            .map_or((0, 0), |p| (p.home_x, p.home_y));
        insert_log(
            ctx, *player_id, LOG_TYPE_TECH_REFUND, home.0, home.1,
            log_detail("log.techRefund", &[&refund.to_string()]),
        );
        total_refund = total_refund.saturating_add(*refund);
    }
    total_refund
}

/// The tech-tree redesign's one-shot reset: every tech level back to 0, every point of
/// energy spent on them back to the spendable balance.
///
/// 1. Settles every backlog the reset reprices: every owned base's energy under the FROZEN
///    pre-redesign rules (`Rules::PreRedesign`: the built step, no gate, no Refining); the
///    production of every planet whose owner holds Construction with the FROZEN
///    pre-redesign formula (`legacy_interval_and_rate`: a friendly radius and 0.5% per
///    level), because the live rules changed in the same publish and the backlog since
///    each anchor was earned under the old ones; and the planets under a refunded player's
///    Habitat or Siphon base, at the levels about to be zeroed.
/// 2. Refunds each row's cumulative cost at the frozen flat curve, zeroes it and logs it
///    (`apply_tech_refund`).
/// 3. Writes the marker last.
///
/// Built base modules are untouched; they go inert until their owners rebuy the gates.
///
/// NOT self-draining in spirit: after it runs players buy levels again, and a second run
/// would take those away. Hence the marker.
fn migrate_tech_tree_reset(ctx: &ReducerContext) {
    if migration_done(ctx, MIGRATION_TECH_TREE_RESET) {
        return;
    }
    // The refund prices at the flat curve, which the quadratic reset is what made live;
    // see `plan_flat_tech_refund`.
    assert!(
        tech_repricing_active(ctx),
        "migrate_tech_tree_reset must run after migrate_tech_quadratic_reset",
    );
    assert!(
        !migration_done(ctx, MIGRATION_TECH_DEPTH_PRICING),
        "migrate_tech_tree_reset must run before migrate_tech_depth_repricing",
    );

    // Snapshot before mutating: never write a table while iterating it.
    let upgrades: Vec<PlayerUpgrade> = ctx.db.player_upgrade().iter().collect();

    let plan = plan_flat_tech_refund(&upgrades, |id| ctx.db.player().identity().find(id).is_some());

    // ── 1. Settle every backlog the reset reprices, before any level moves ────
    // One scan of the base table (bases are rare) serves 1a and 1c.
    let bases: Vec<Base> = ctx.db.base().iter().collect();

    // 1a. Base energy. The live rules gate each built step on the owner's tech and pay
    // through Refining; before the redesign a base paid its built step. Every owned base,
    // not only a refunded player's: a module base whose owner holds no tech goes inert too.
    let mut bases_settled = 0u32;
    for b in bases.iter().filter(|b| b.owner_id.is_some()) {
        settle_base_under(ctx, b.base_id, Rules::PreRedesign);
        bases_settled += 1;
    }

    // 1b. Construction holders' planets, at the frozen formula.
    let mut settled_planets: HashSet<u64> = HashSet::new();
    let materialized = settle_construction_holders_legacy(ctx, &upgrades, &mut settled_planets);

    // 1c. Planets under a refunded player's Habitat or Siphon base, whose level the reset
    // zeroes, at the live formula and the levels still in force (field effects exist only
    // under the live rules). At the BUILT reach, a superset of the effective one. A planet
    // 1b already settled is skipped: its backlog is paid.
    settle_refunded_field_production(ctx, &bases, &plan, &mut settled_planets);

    // ── 2. Refund, zero, log ──────────────────────────────────────────────────
    let total_refund = apply_tech_refund(ctx, &upgrades, &plan, MIGRATION_TECH_TREE_RESET);

    // ── 3. Marker last ────────────────────────────────────────────────────────
    mark_migration_done(ctx, MIGRATION_TECH_TREE_RESET);
    log::info!(
        "migration_update: {} applied — reset tech for {} players, refunded {} energy, \
         materialized {} planets, settled {} bases, skipped {} orphaned rows",
        MIGRATION_TECH_TREE_RESET, plan.refunds.len(), total_refund, materialized, bases_settled,
        plan.skipped.len()
    );
}

/// Materializes the production backlog of every planet whose owner holds Construction, at
/// the formula in force before the tech resets (`legacy_interval_and_rate`), so zeroing
/// Construction does not re-price days of lazily materialized production at the slower
/// interval. Adds every planet it looks at to `settled`; returns how many it rewrote.
///
/// ONE pass over `planet`, filtering by set membership. This has to be a scan, not an
/// `owner_key` index probe like `owned_planets` uses: `migration_update` runs the first
/// reset before `migrate_backfill_owner_key`, so the mirror column may still sit at its
/// `Identity::ZERO` default and report nobody as an owner. Doing it once for all owners
/// keeps this O(world) rather than O(world x owners).
fn settle_construction_holders_legacy(
    ctx: &ReducerContext,
    upgrades: &[PlayerUpgrade],
    settled: &mut HashSet<u64>,
) -> u32 {
    let construction_owners: HashSet<Identity> = upgrades.iter()
        .filter(|u| u.upgrade_type == TECH_CONSTRUCTION && u.level > 0)
        .map(|u| u.player_id)
        .collect();
    if construction_owners.is_empty() { return 0; }
    let planets: Vec<Planet> = ctx.db.planet().iter()
        .filter(|p| p.owner_id.is_some_and(|o| construction_owners.contains(&o)))
        .collect();
    let mut materialized = 0u32;
    for planet in planets {
        settled.insert(planet.planet_id);
        let (interval, rate) = legacy_interval_and_rate(ctx, &planet);
        let (probes, new_tick) = apply_production_with_interval(&planet, ctx.timestamp, interval, rate);
        if new_tick != planet.last_update_tick || probes != planet.probes() {
            // Through `put_planet` like every other writer: the recounts read the owner
            // mirror, so nothing may write this table behind its back.
            put_planet(ctx, Planet { last_update_tick: new_tick, ..planet }.with_probes(probes));
            materialized += 1;
        }
    }
    materialized
}

/// Settle, at the live formula and the levels still in force, every owned planet under a
/// Habitat or Siphon base of a player `plan` refunds: zeroing the field effect's level
/// reprices their backlog. At the BUILT reach, a superset of the effective one. A planet
/// already in `settled` is skipped, its backlog paid; every planet settled is added to it.
fn settle_refunded_field_production(
    ctx: &ReducerContext,
    bases: &[Base],
    plan: &TechTreeResetPlan,
    settled: &mut HashSet<u64>,
) {
    let refunded: HashSet<Identity> = plan.refunds.iter().map(|(id, _)| *id).collect();
    let field_bits = FieldEffect::Habitat.bit() | FieldEffect::Siphon.bit();
    for (x, y, r) in bases.iter()
        .filter(|b| b.owner_id.is_some_and(|o| refunded.contains(&o)))
        .filter_map(|b| field_reach(b, field_bits))
    {
        for planet in planets_in_radius(ctx, x, y, r) {
            if planet.owner_id.is_some() && settled.insert(planet.planet_id) {
                settle_planet(ctx, planet);
            }
        }
    }
}

/// Tech moved from flat pricing (the quadratic step, x10 for a field effect) to depth
/// pricing (`tech_price_tier`: cheaper near the root, dearer further out). Every level
/// bought at the flat price since the tree reset is refunded at that price and zeroed.
///
/// On a database that ran `migrate_tech_tree_reset` in an earlier `migration_update`
/// (staging), players have bought levels at flat prices since, and this refunds them. On
/// one where both run in the same `migration_update` (production), the tree reset has just
/// zeroed every level, the plan is empty, and this only writes its marker.
///
/// 1. Settles, under the LIVE rules and at the levels about to be zeroed, every backlog the
///    zeroing reprices: every owned base's energy (the gates and Refining read the owner's
///    tech), the production of every planet a refunded player owns (Construction and
///    Conversion), and the planets under a refunded player's Habitat or Siphon base.
/// 2. Refunds at the FROZEN flat price, zeroes and logs (`apply_tech_refund`).
/// 3. Writes the marker last. The marker is also the switch that makes depth pricing live
///    (`live_tech_curve`), in the same transaction that removes the last flat-priced level,
///    so no re-spec can ever refund a level at a price it was not bought at.
///
/// NOT self-draining in spirit: after it runs players buy levels at depth prices, and a
/// second run would refund those at the flat price. Hence the marker.
fn migrate_tech_depth_repricing(ctx: &ReducerContext) {
    if migration_done(ctx, MIGRATION_TECH_DEPTH_PRICING) {
        return;
    }
    // The refund prices at the flat curve, live only between these two markers.
    assert!(
        migration_done(ctx, MIGRATION_TECH_TREE_RESET),
        "migrate_tech_depth_repricing must run after migrate_tech_tree_reset",
    );

    // Snapshot before mutating: never write a table while iterating it.
    let upgrades: Vec<PlayerUpgrade> = ctx.db.player_upgrade().iter().collect();
    let plan = plan_flat_tech_refund(&upgrades, |id| ctx.db.player().identity().find(id).is_some());

    if plan.refunds.is_empty() {
        // Nothing bought at the flat price is left: every backlog is already priced right.
        mark_migration_done(ctx, MIGRATION_TECH_DEPTH_PRICING);
        log::info!(
            "migration_update: {} applied — nothing to refund, skipped {} orphaned rows",
            MIGRATION_TECH_DEPTH_PRICING, plan.skipped.len()
        );
        return;
    }

    // ── 1. Settle every backlog the zeroing reprices, before any level moves ──
    let bases: Vec<Base> = ctx.db.base().iter().collect();

    // 1a. Base energy, at the live rules. Every owned base, as in the tree reset.
    let mut bases_settled = 0u32;
    for b in bases.iter().filter(|b| b.owner_id.is_some()) {
        settle_base(ctx, b.base_id);
        bases_settled += 1;
    }

    // 1b. Every planet a refunded player owns, at the live formula. One scan filtered by
    // set membership, for the reason `migrate_tech_quadratic_reset` gives.
    let refunded: HashSet<Identity> = plan.refunds.iter().map(|(id, _)| *id).collect();
    let planets: Vec<Planet> = ctx.db.planet().iter()
        .filter(|p| p.owner_id.is_some_and(|o| refunded.contains(&o)))
        .collect();
    let mut settled_planets: HashSet<u64> = HashSet::new();
    for planet in planets {
        settled_planets.insert(planet.planet_id);
        settle_planet(ctx, planet);
    }

    // 1c. Planets of other owners under a refunded player's Habitat or Siphon base.
    settle_refunded_field_production(ctx, &bases, &plan, &mut settled_planets);

    // ── 2. Refund, zero, log ──────────────────────────────────────────────────
    let total_refund = apply_tech_refund(ctx, &upgrades, &plan, MIGRATION_TECH_DEPTH_PRICING);

    // ── 3. Marker last: also the switch that makes depth pricing live ─────────
    mark_migration_done(ctx, MIGRATION_TECH_DEPTH_PRICING);
    log::info!(
        "migration_update: {} applied — reset tech for {} players, refunded {} energy, \
         settled {} planets and {} bases, skipped {} orphaned rows",
        MIGRATION_TECH_DEPTH_PRICING, plan.refunds.len(), total_refund, settled_planets.len(),
        bases_settled, plan.skipped.len()
    );
}

/// `Planet.owner_key` / `Sun.owner_key` were added as mirrors of the `owner_id`
/// `Option` column, because SpacetimeDB SQL cannot compare an `Option` at all and the
/// Command Center needs a client to subscribe to just its own bodies. Both columns
/// carry `#[default(Identity::ZERO)]` so the schema change publishes without deleting
/// the world, which leaves every pre-existing row reading as unowned until something
/// writes it. This corrects them in one pass.
///
/// Not self-draining, so it is guarded by the marker: re-running it would be harmless
/// (it recomputes the same values) but it is a full scan of both tables, and the marker
/// keeps that off every subsequent deploy.
fn migrate_backfill_owner_key(ctx: &ReducerContext) {
    if migration_done(ctx, MIGRATION_OWNER_KEY_BACKFILL) {
        return;
    }

    // Snapshot before mutating: never write a table while iterating it.
    let planets: Vec<Planet> = ctx.db.planet().iter().collect();
    let mut planets_fixed = 0usize;
    for planet in planets {
        let expected = owner_key_of(planet.owner_id);
        if planet.owner_key == expected {
            continue;
        }
        put_planet(ctx, planet);
        planets_fixed += 1;
    }

    let suns: Vec<Sun> = ctx.db.sun2().iter().collect();
    let mut suns_fixed = 0usize;
    for sun in suns {
        let expected = owner_key_of(sun.owner_id);
        if sun.owner_key == expected {
            continue;
        }
        put_sun(ctx, sun);
        suns_fixed += 1;
    }

    mark_migration_done(ctx, MIGRATION_OWNER_KEY_BACKFILL);
    log::info!(
        "{}: corrected {} planets and {} suns",
        MIGRATION_OWNER_KEY_BACKFILL, planets_fixed, suns_fixed
    );
}

/// Hand every neutral base standing when raising became free back to the player who raised
/// it, dormant at zero super-probes, and remove the ones whose raiser no longer exists.
///
/// Before, a raise put a neutral base of `BASE_NEUTRAL_GARRISON` super-probes on the map for
/// anyone to take. Now a raise is owned and empty from birth, so those sites would otherwise
/// be the only bases in the world still carrying the old garrison as a prize. Nobody gets
/// that garrison: it is zeroed, not transferred.
///
/// Marker-guarded rather than self-draining, because `release_player_assets` still turns a
/// departing player's bases neutral, and those must drain and clear their cells as before
/// rather than be handed out on the next deploy.
fn migrate_neutral_bases_to_raiser(ctx: &ReducerContext) {
    if migration_done(ctx, MIGRATION_NEUTRAL_BASES_TO_RAISER) {
        return;
    }

    // Snapshot before mutating: never write a table while iterating it.
    let neutral: Vec<Base> = ctx.db.base().iter().filter(|b| b.owner_id.is_none()).collect();
    let (mut handed, mut removed) = (0usize, 0usize);
    for base in neutral {
        if ctx.db.player().identity().find(base.raised_by).is_some() {
            let raiser = base.raised_by;
            put_base(ctx, Base {
                owner_id: Some(raiser),
                last_update_tick: ctx.timestamp,
                ..base
            }.with_units(0));
            handed += 1;
        } else {
            remove_base(ctx, base.base_id);
            removed += 1;
        }
    }

    mark_migration_done(ctx, MIGRATION_NEUTRAL_BASES_TO_RAISER);
    log::info!(
        "{}: handed {} neutral bases to their raisers, removed {} without one",
        MIGRATION_NEUTRAL_BASES_TO_RAISER, handed, removed
    );
}

/// Record the quests added by the expert-order tutorial as done, unpaid, for every account
/// that had started the old five-quest tutorial (see `legacy_tutorial_backfill`).
///
/// Without it an account that finished the old tutorial would find it reopened, with Clan,
/// Tech, Command Center and Customize hidden again, and every account would be paid for the
/// added quests on top of what the old ones paid. One-time: after the deploy, new accounts
/// hold quest rows of their own, and a re-run would close the new quests for them.
fn migrate_legacy_tutorial(ctx: &ReducerContext) {
    if migration_done(ctx, MIGRATION_LEGACY_TUTORIAL) {
        return;
    }
    // Snapshot before mutating: never write a table while iterating it.
    let mut done: HashMap<Identity, HashSet<u8>> = HashMap::new();
    for q in ctx.db.player_quest2().iter() {
        done.entry(q.player_id).or_default().insert(q.quest_kind);
    }
    let mut recorded = 0usize;
    for (player_id, kinds) in &done {
        for kind in legacy_tutorial_backfill(kinds) {
            if record_quest(ctx, *player_id, kind) {
                recorded += 1;
            }
        }
    }
    mark_migration_done(ctx, MIGRATION_LEGACY_TUTORIAL);
    log::info!(
        "{}: recorded {} quests across {} accounts",
        MIGRATION_LEGACY_TUTORIAL, recorded, done.len()
    );
}

/// Date every galaxy that predates the `created_at` column, so instability has a clock to
/// run on.
///
/// Those rows carry the column's `Timestamp::UNIX_EPOCH` default, which was chosen to read
/// as "created long ago" and so skip the grace period. Unstable black holes turn that into a
/// hazard: a galaxy older than `BLACK_HOLE_INSTABILITY_MS` is unstable, and one whose black
/// hole has never been garrisoned is destroyed on the first maintenance tick — so shipping
/// this feature without dating them would wipe the live world on the deploy.
///
/// They are dated to `BORDER_TOLL_OPEN_MS` plus one maintenance tick ago: a hair past the
/// moment the border toll bottoms out, which is exactly where the black hole's label switches
/// from the toll to the countdown. Every pre-existing galaxy therefore reads 0% and just under
/// a day of warning, which is the same view a galaxy created today gets on its thirteenth day.
///
/// Self-draining, so it needs no marker: it selects on the default value, and `create_galaxy`
/// only ever writes `ctx.timestamp`, so nothing can put a row back into the set. Firing it
/// early or twice is a no-op.
///
/// Every galaxy lands on the same instant deliberately — there is one right answer and no
/// reason to scatter it. `consume_unstable_black_holes` destroys at most one galaxy per tick,
/// which is what keeps the resulting synchronised wave from landing in one transaction.
fn migrate_legacy_galaxy_creation_dates(ctx: &ReducerContext) {
    // Snapshot before mutating: never write a table while iterating it.
    let undated: Vec<Galaxy> = ctx.db.galaxy().iter()
        .filter(|g| g.created_at == Timestamp::UNIX_EPOCH)
        .collect();
    if undated.is_empty() {
        return;
    }

    let age_ms = BORDER_TOLL_OPEN_MS + GALAXY_MAINTENANCE_INTERVAL_MS;
    let created_at = ctx.timestamp - std::time::Duration::from_millis(age_ms);
    let dated = undated.len();
    for galaxy in undated {
        ctx.db.galaxy().galaxy_id().update(Galaxy {
            created_at,
            cross_loss_pct: next_border_toll(age_ms, galaxy.cross_loss_pct),
            ..galaxy
        });
    }
    log::info!(
        "migration_update: dated {} galaxies to {} ms old, just past a zero border toll",
        dated, age_ms
    );
}

/// Absorb the consumption backlog of any galaxy that is already past
/// `BLACK_HOLE_INSTABILITY_MS` when this feature first deploys.
///
/// The curve is keyed to a galaxy's age, so a galaxy that has been sitting at twenty days
/// owes twenty days minus fourteen of accumulated consumption the moment the code lands, and
/// `consume_unstable_black_holes` would eat all of it in one tick and destroy the galaxy with
/// no warning. Writing the backlog into `consumed_megaprobes` without touching `probe_count`
/// says "already paid": consumption starts from the current rate instead of from the
/// beginning, so nobody loses a garrison to a deploy.
///
/// Marker-guarded, and the guard is load-bearing rather than an optimisation: a second run
/// would push the backlog forward again to the new, higher age, and a black hole that gets
/// re-forgiven on every deploy would never lose a single megaprobe.
///
/// Runs AFTER `migrate_legacy_galaxy_creation_dates` so the galaxies it has just dated — 13
/// days old, not yet unstable — are correctly skipped rather than seeded.
///
/// On a world with nothing unstable yet this marks itself done having seeded nothing, which
/// is right: there is no backlog to forgive, and a galaxy that ages into instability later is
/// tracked from zero by the maintenance tick, which never falls more than
/// GALAXY_MAINTENANCE_INTERVAL_MS behind the curve.
fn migrate_seed_black_hole_consumption(ctx: &ReducerContext) {
    if migration_done(ctx, MIGRATION_BLACK_HOLE_INSTABILITY) {
        return;
    }

    let now_ms = timestamp_ms(ctx.timestamp);
    // Snapshot before mutating: never write a table while iterating it.
    let ages: Vec<(u64, u64)> = ctx.db.galaxy().iter()
        .map(|g| (g.galaxy_id, now_ms.saturating_sub(timestamp_ms(g.created_at))))
        .filter(|(_, age_ms)| black_hole_is_unstable(*age_ms))
        .collect();

    let mut seeded = 0usize;
    for (galaxy_id, age_ms) in ages {
        let Some(bh) = ctx.db.black_hole().galaxy_id().find(galaxy_id) else { continue };
        let owed = megaprobes_consumed_by(age_ms - BLACK_HOLE_INSTABILITY_MS);
        if bh.consumed_megaprobes >= owed {
            continue;
        }
        put_black_hole(ctx, BlackHole {
            consumed_megaprobes: owed,
            ..bh
        });
        seeded += 1;
    }

    mark_migration_done(ctx, MIGRATION_BLACK_HOLE_INSTABILITY);
    log::info!(
        "{}: forgave the consumption backlog of {} already-unstable black holes",
        MIGRATION_BLACK_HOLE_INSTABILITY, seeded
    );
}

// ── Dead-column table splits ──────────────────────────────────────────────────
//
// SpacetimeDB refuses to drop a column in place — the only publish that gets past it is
// `--delete-data`, a wipe. It does, however, drop a REMOVED table automatically when the
// table is empty at publish time, and a table's identity across publishes is its canonical
// name (`name = "..."`), with the Rust accessor a renamable alias. So each table that
// carried a dead column was renamed: the old definition lives on below under a
// `<x>_retired` accessor with its original canonical name pinned, and the live definition
// in lib.rs / command.rs is the `<x>2` table. The live table cannot reuse the original
// accessor yet — accessors and canonical names share one namespace, and `<x>` is still
// taken by the retired table's pinned name — which is why code says `ctx.db.<x>2()`.
// The migrations here copy every row across and drain the retired tables; the deploy
// after this one deletes the retired definitions, and the then-empty tables with them
// (and may then rename the `<x>2` accessors back to `<x>`, name staying `<x>2`).
//
// Renumbering is not optional. An auto_inc sequence is only consumed by inserting the 0
// placeholder — an explicit-id insert does not fast-forward it — and a populated table can
// never gain `#[auto_inc]` later (the AddSequence precheck refuses a non-empty id range).
// Copying rows with their old ids would therefore leave the fresh sequence handing out
// ids that collide with the copied rows. Instead rows are copied in ascending old-id
// order with `id: 0` (preserving relative order), and every stored cross-reference is
// rewritten through the old→new map in the same transaction.
//
// All of these are self-draining: the drain is what makes a re-run a no-op, and it is
// also exactly what empties the retired tables for the next deploy's publish-time
// emptiness check. Rows written into a fresh v2 table between the publish and this call
// are protected by skip-if-exists guards where a key collision is possible.
//
// The retired definitions keep their original column names, types and order (anything
// else is a refused schema change) but lose `public`, `#[auto_inc]` and every secondary
// index — all auto-migratable removals — because nothing subscribes to, inserts into or
// probes a retired table: each is scanned once and drained.
//
// The two retired SCHEDULED tables are the exception: they KEEP their `scheduled(...)`
// clause, and it keeps naming the reducer it always named. 2.8.3 cannot take a schedule
// off a live table ("Removing schedules is not yet implemented"), and pointing one at a
// different reducer is a remove-then-add that is refused the same way. So the original
// reducer name stays bound to the retired row type as a stub below, and the live table's
// real logic moved to a `..._v2` name — permanently, for that same reason. Dropping a
// scheduled table wholesale is fine once it is empty, which is how the next deploy
// removes these and how this one removed `sun_automation_schedule`.

/// The comet marker as it stood when a comet was a `planet` row plus a deadline. Its
/// primary key was the planet's id, which is why the live table had to be renamed rather
/// than altered: SpacetimeDB cannot change a primary key in place.
#[table(accessor = meteorite_retired, name = "meteorite")]
pub struct MeteoriteRetired {
    #[primary_key]
    pub planet_id: u64,
    pub galaxy_id: u64,
    pub position_x: i32,
    pub position_y: i32,
    pub expires_at: Timestamp,
}

#[table(accessor = sun_retired, name = "sun")]
pub struct SunRetired {
    #[primary_key]
    pub sun_id: u64,
    pub position_x: i32,
    pub position_y: i32,
    pub owner_id: Option<Identity>,
    pub probe_count: u32,
    pub last_update_tick: Timestamp,
    pub galaxy_id: u64,
    #[default(Identity::ZERO)]
    pub owner_key: Identity,
}

#[table(accessor = sun_swarm_retired, name = "sun_swarm")]
pub struct SunSwarmRetired {
    #[primary_key]
    pub swarm_id: u64,
    pub owner_id: Identity,
    pub source_sun_id: u64,
    pub source_x: i32,
    pub source_y: i32,
    pub target_x: i32,
    pub target_y: i32,
    pub target_sun_id: u64,
    pub probe_count: u32,
    pub launch_time: Timestamp,
    pub arrival_time: Timestamp,
    pub target_black_hole: bool,
}

#[table(accessor = game_log_retired, name = "game_log")]
pub struct GameLogRetired {
    #[primary_key]
    pub log_id: u64,
    pub player_id: Identity,
    pub log_type: String,
    pub planet_id: u64,
    pub planet_x: i32,
    pub planet_y: i32,
    pub timestamp: Timestamp,
    pub detail: String,
}

#[table(accessor = clan_retired, name = "clan")]
pub struct ClanRetired {
    #[primary_key]
    pub clan_id: u64,
    pub name: String,
    pub name_lower: String,
    pub leader: Identity,
    pub timestamp: Timestamp,
}

#[table(accessor = clan_member_retired, name = "clan_member")]
pub struct ClanMemberRetired {
    #[primary_key]
    pub member_id: u64,
    pub clan_id: u64,
    pub player_id: Identity,
    pub timestamp: Timestamp,
    pub role: u8,
}

#[table(accessor = clan_invite_retired, name = "clan_invite")]
pub struct ClanInviteRetired {
    #[primary_key]
    pub invite_id: u64,
    pub clan_id: u64,
    pub to_player: Identity,
    pub from_player: Identity,
    pub timestamp: Timestamp,
}

#[table(accessor = referral_retired, name = "referral")]
pub struct ReferralRetired {
    #[primary_key]
    pub invitee: Identity,
    pub referrer: Identity,
    pub created_at: Timestamp,
    pub paid: bool,
}

#[table(accessor = referral_code_retired, name = "referral_code")]
pub struct ReferralCodeRetired {
    #[primary_key]
    pub code: String,
    pub identity: Identity,
    pub created_at: Timestamp,
}

#[table(accessor = player_quest_retired, name = "player_quest")]
pub struct PlayerQuestRetired {
    #[primary_key]
    pub quest_row_id: u64,
    pub player_id: Identity,
    pub quest_kind: u8,
    pub completed_at: Timestamp,
}

#[table(accessor = human_attestation_retired, name = "human_attestation")]
pub struct HumanAttestationRetired {
    #[primary_key]
    pub identity: Identity,
    pub expires_at: Timestamp,
    pub verified_at: Timestamp,
}

#[table(accessor = player_email_retired, name = "player_email")]
pub struct PlayerEmailRetired {
    #[primary_key]
    pub identity: Identity,
    pub email: String,
    pub token: Option<String>,
}

#[table(accessor = meteorite_expiry_schedule_retired, name = "meteorite_expiry_schedule", scheduled(process_meteorite_expiry))]
pub struct MeteoriteExpiryScheduleRetired {
    #[primary_key]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    pub planet_id: u64,
}

#[table(accessor = sun_production_schedule_retired, name = "sun_production_schedule", scheduled(process_sun_production))]
pub struct SunProductionScheduleRetired {
    #[primary_key]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    pub sun_id: u64,
}

#[table(accessor = command_schedule_retired, name = "command_schedule", scheduled(process_command_schedule))]
pub struct CommandScheduleRetired {
    #[primary_key]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    pub preset_id: u64,
    pub owner_id: Identity,
}

/// Consumers for the two retired SCHEDULED tables. They exist only because 2.8.3 cannot
/// take a `scheduled(...)` clause off a live table: the publish is refused outright with
/// "Removing schedules is not yet implemented", so a retired schedule table has to keep
/// both its clause and a reducer of its own (one reducer cannot take two row types).
///
/// Both are deliberately empty. Their rows live for the seconds between the publish and
/// `migration_update`'s drain, so at worst a sun payout tick and one preset fire are
/// skipped in that window; the migration re-arms the live loop and every scheduled preset
/// straight after. They go with their tables in the next deploy.
#[reducer]
pub fn process_sun_production(_ctx: &ReducerContext, _job: SunProductionScheduleRetired) {}

/// Stub for the retired comet expiry schedule; see the note above the retired definitions.
#[reducer]
pub fn process_meteorite_expiry(_ctx: &ReducerContext, _job: MeteoriteExpiryScheduleRetired) {}

#[reducer]
pub fn process_command_schedule(_ctx: &ReducerContext, _job: CommandScheduleRetired) {}

/// Delete every row `<x>_retired` still holds, returning how many went.
macro_rules! drain_retired {
    ($ctx:expr, $table:ident, $pk:ident) => {{
        let ids: Vec<_> = $ctx.db.$table().iter().map(|r| r.$pk.clone()).collect();
        let n = ids.len();
        for id in ids {
            $ctx.db.$table().$pk().delete(id);
        }
        n
    }};
}

/// Where a `target_sun_id` column points after the sun renumbering: `None` means the row
/// holding it must be dropped.
///
/// Three cases, and each is load-bearing:
/// - `black_hole` set: the column holds a GALAXY id, not a sun id, so it passes through
///   untouched. Every reader of that column checks the flag first, and a galaxy id can
///   collide numerically with a sun id, so mapping it would silently retarget the row.
/// - in the map: an ordinary reference, rewritten to the sun's new id.
/// - absent: the reference pointed at a sun that no longer exists. It has to be DROPPED,
///   not carried. Carrying it was safe while ids never moved, because a dangling id stayed
///   dangling; renumbering compresses the surviving suns into 1..N, so a stale id below N
///   now names a live sun and the row would attack somebody real. Everything dropped this
///   way was already dead: an arrival that cannot find its target deletes its swarm, and
///   both reschedulers delete an automation whose target is gone.
pub(crate) fn remapped_target_sun(
    black_hole: bool,
    target: u64,
    map: &HashMap<u64, u64>,
) -> Option<u64> {
    if black_hole {
        return Some(target);
    }
    map.get(&target).copied()
}

/// Copy suns and in-flight sun swarms to their renamed tables and rewrite every stored
/// sun/swarm id. One function because it is one unit: the transaction boundary is what
/// makes a half-rewritten world impossible.
///
/// Window notes (publish → this call, seconds): nothing can own or reference a v2 sun
/// while the v2 table is empty (capturing a sun requires owning one), so the maps only
/// ever rewrite values drawn from retired rows. A pending arrival that fired in the
/// window found no swarm and was consumed; the re-arm pass at the bottom gives every
/// copied swarm that lost its timer a new one at its original arrival time (a past time
/// fires immediately).
/// Move comets off the planet-row-plus-marker shape onto their own table.
///
/// Every live comet is PAID OUT and removed rather than copied across. A comet lives at most
/// METEORITE_LIFETIME_MS and there are at most METEORITE_MAX_PER_GALAXY per galaxy, so the
/// whole population is a few dozen rows worth one credit each. Paying them early is honest
/// and costs almost nothing; copying them would mean renumbering every pending expiry job
/// and redirecting every swarm already in flight at one, for bodies that were going to
/// expire within the hour anyway.
///
/// The payout is deliberately the same one `process_meteorite_expiry` makes, down to
/// crediting the ACCOUNT rather than the device. A holder who was about to be paid is paid.
fn migrate_meteorite_split(ctx: &ReducerContext) {
    // Snapshot before mutating: never write a table while iterating it.
    let retired: Vec<MeteoriteRetired> = ctx.db.meteorite_retired().iter().collect();
    if retired.is_empty() {
        return;
    }
    let count = retired.len();
    let mut paid = 0usize;

    for old in &retired {
        // The body was a planet row; whoever holds it at this moment is who the expiry
        // would have paid.
        if let Some(planet) = ctx.db.planet().planet_id().find(old.planet_id) {
            if let Some(owner) = planet.owner_id {
                let account = primary_identity(ctx, owner);
                add_credits(ctx, account, METEORITE_REWARD_CREDITS);
                insert_log(
                    ctx, account, LOG_TYPE_METEORITE,
                    old.position_x, old.position_y,
                    log_detail("log.meteorite", &[&METEORITE_REWARD_CREDITS.to_string()]),
                );
                paid += 1;
            }
            // Swarms already flying at the body go with it, as `remove_meteorite_body`
            // always did: a comet that vanishes takes its inbound resupply with it.
            let inbound: Vec<u64> = ctx.db.swarm().target_planet_id().filter(old.planet_id)
                .filter(|sw| sw.target_sun_id == 0 && sw.target_base_id == 0)
                .map(|sw| sw.swarm_id)
                .collect();
            for swarm_id in inbound {
                ctx.db.swarm().swarm_id().delete(swarm_id);
            }
            ctx.db.attack_automation().source_planet_id().delete(old.planet_id);
            ctx.db.upgrade_automation().planet_id().delete(old.planet_id);
            let scheds: Vec<u64> = ctx.db.planet_automation_schedule().planet_id()
                .filter(old.planet_id)
                .map(|sc| sc.scheduled_id)
                .collect();
            for sid in scheds {
                ctx.db.planet_automation_schedule().scheduled_id().delete(sid);
            }
            ctx.db.planet().planet_id().delete(old.planet_id);
        }
    }

    // The pending expiry jobs keyed on the OLD planet ids. The column is `meteorite_id`
    // now and those ids name nothing, so every one of them is dead weight: drop the lot.
    // The live table is empty at this point, so nothing legitimate is discarded.
    let job_count = drain_retired!(ctx, meteorite_expiry_schedule_retired, scheduled_id);

    let drained = drain_retired!(ctx, meteorite_retired, planet_id);
    log::info!(
        "migrate_meteorite_split: paid out {} of {} comets, dropped {} expiry jobs, drained {}",
        paid, count, job_count, drained,
    );
}

fn migrate_sun_split(ctx: &ReducerContext) {
    // Snapshot before mutating: never write a table while iterating it.
    let mut suns: Vec<SunRetired> = ctx.db.sun_retired().iter().collect();
    let mut swarms: Vec<SunSwarmRetired> = ctx.db.sun_swarm_retired().iter().collect();
    if suns.is_empty() && swarms.is_empty() {
        return;
    }
    // Ascending old id: a fresh sequence hands out 1..N monotonically, so relative order
    // survives the renumbering.
    suns.sort_unstable_by_key(|s| s.sun_id);
    swarms.sort_unstable_by_key(|s| s.swarm_id);
    let (sun_count, swarm_count) = (suns.len(), swarms.len());

    let mut sun_map: HashMap<u64, u64> = HashMap::new();
    for old in suns {
        let new = insert_sun(ctx, Sun {
            sun_id: 0,
            position_x: old.position_x,
            position_y: old.position_y,
            owner_id: old.owner_id,
            probe_count: old.probe_count,
            probe_count_hi: 0,
            galaxy_id: old.galaxy_id,
            owner_key: Identity::ZERO, // recomputed by insert_sun
        });
        sun_map.insert(old.sun_id, new.sun_id);
    }

    // Every id the retired table answered to, taken before the copy. What it separates is
    // the two reasons an arrival row can name an id this pass did not rewrite: a swarm
    // dropped just below (id is in here, so delete the arrival) versus a swarm launched in
    // the window between the publish and this call (id is not, so leave it alone). Testing
    // `sun_swarm2` for the id instead would confuse the two whenever a dropped id happens
    // to equal one of the new ones.
    let retired_swarm_ids: HashSet<u64> = swarms.iter().map(|s| s.swarm_id).collect();

    let mut swarm_map: HashMap<u64, u64> = HashMap::new();
    let mut dropped_swarms = 0usize;
    for old in swarms {
        // A swarm whose target sun is already gone is not copied; its pending arrival is
        // cleared below, since nothing will consume it.
        let Some(target_sun_id) = remapped_target_sun(old.target_black_hole, old.target_sun_id, &sun_map)
        else {
            dropped_swarms += 1;
            continue;
        };
        let new = ctx.db.sun_swarm2().insert(SunSwarm {
            swarm_id: 0,
            owner_id: old.owner_id,
            source_x: old.source_x,
            source_y: old.source_y,
            target_x: old.target_x,
            target_y: old.target_y,
            target_sun_id,
            probe_count: old.probe_count,
            probe_count_hi: 0,
            launch_time: old.launch_time,
            arrival_time: old.arrival_time,
            target_black_hole: old.target_black_hole,
            from_base: false,
            target_base_id: 0,
        });
        swarm_map.insert(old.swarm_id, new.swarm_id);
    }

    // Pending arrivals follow their swarm to its new id. An arrival naming an OLD id that
    // is not in the map belonged to a swarm dropped just above (or to one that already
    // landed), so it is deleted rather than left pointing into the renumbered table, where
    // its stale id could name a different swarm.
    let arrivals: Vec<SunSwarmArrivalSchedule> = ctx.db.sun_swarm_arrival_schedule().iter().collect();
    for a in arrivals {
        if let Some(&new_id) = swarm_map.get(&a.swarm_id) {
            ctx.db.sun_swarm_arrival_schedule().scheduled_id()
                .update(SunSwarmArrivalSchedule { swarm_id: new_id, ..a });
        } else if retired_swarm_ids.contains(&a.swarm_id) {
            ctx.db.sun_swarm_arrival_schedule().scheduled_id().delete(a.scheduled_id);
        }
    }
    // Re-arm copied swarms whose timer fired into the empty v2 table during the window.
    let timed: HashSet<u64> = ctx.db.sun_swarm_arrival_schedule().iter().map(|a| a.swarm_id).collect();
    let mut rearmed = 0usize;
    let orphans: Vec<SunSwarm> = ctx.db.sun_swarm2().iter()
        .filter(|s| swarm_map.values().any(|v| *v == s.swarm_id) && !timed.contains(&s.swarm_id))
        .collect();
    for s in orphans {
        ctx.db.sun_swarm_arrival_schedule().insert(SunSwarmArrivalSchedule {
            scheduled_id: 0,
            scheduled_at: ScheduleAt::Time(s.arrival_time),
            swarm_id: s.swarm_id,
        });
        rearmed += 1;
    }

    // Planet→sun swarms in flight; 0 is the "targets a planet" sentinel. A target that is
    // not in the map is a sun that no longer exists, so the swarm is deleted with its
    // arrival rather than left holding an id that now names a live sun.
    let planet_swarms: Vec<Swarm> = ctx.db.swarm().iter().filter(|s| s.target_sun_id != 0).collect();
    let mut dropped_planet_swarms = 0usize;
    for s in planet_swarms {
        match sun_map.get(&s.target_sun_id) {
            Some(&new_id) => {
                ctx.db.swarm().swarm_id().update(Swarm { target_sun_id: new_id, ..s });
            }
            None => {
                let jobs: Vec<u64> = ctx.db.swarm_arrival_schedule().iter()
                    .filter(|j| j.swarm_id == s.swarm_id)
                    .map(|j| j.scheduled_id)
                    .collect();
                for id in jobs {
                    ctx.db.swarm_arrival_schedule().scheduled_id().delete(id);
                }
                ctx.db.swarm().swarm_id().delete(s.swarm_id);
                dropped_planet_swarms += 1;
            }
        }
    }
    // Planet relays aimed at a sun; same sentinel, same reasoning — a relay whose target
    // sun is gone is deleted, which is what `destroy_galaxy` already does when it takes
    // the target away.
    let planet_relays: Vec<AttackAutomation> = ctx.db.attack_automation().iter()
        .filter(|a| a.target_sun_id != 0)
        .collect();
    let mut dropped_relays = 0usize;
    for a in planet_relays {
        match sun_map.get(&a.target_sun_id) {
            Some(&new_id) => {
                ctx.db.attack_automation().source_planet_id()
                    .update(AttackAutomation { target_sun_id: new_id, ..a });
            }
            None => {
                ctx.db.attack_automation().source_planet_id().delete(a.source_planet_id);
                dropped_relays += 1;
            }
        }
    }
    // Sun relays: the mapped value IS the primary key, and a new id can equal another
    // relay's not-yet-rewritten old id, so this must be delete-all-then-insert-all —
    // interleaving would collide.
    let relays: Vec<SunAttackAutomation> = ctx.db.sun_attack_automation().iter()
        .filter(|r| sun_map.contains_key(&r.source_sun_id))
        .collect();
    for r in &relays {
        ctx.db.sun_attack_automation().source_sun_id().delete(r.source_sun_id);
    }
    let mut relay_count = 0usize;
    for r in relays {
        // A sun relay whose target sun is gone is simply not reinserted.
        let Some(target_sun_id) = remapped_target_sun(r.target_black_hole, r.target_sun_id, &sun_map) else {
            dropped_relays += 1;
            continue;
        };
        ctx.db.sun_attack_automation().insert(SunAttackAutomation {
            source_sun_id: sun_map[&r.source_sun_id],
            target_sun_id,
            ..r
        });
        relay_count += 1;
    }

    let drained = drain_retired!(ctx, sun_retired, sun_id)
        + drain_retired!(ctx, sun_swarm_retired, swarm_id);
    if dropped_swarms + dropped_planet_swarms + dropped_relays > 0 {
        log::warn!(
            "migration_update: dropped {} sun swarms, {} planet swarms and {} automations \
             aimed at suns that no longer exist",
            dropped_swarms, dropped_planet_swarms, dropped_relays
        );
    }
    log::info!(
        "migration_update: sun split copied {} suns and {} swarms, rewrote {} relays, \
         re-armed {} arrivals, drained {} retired rows",
        sun_count, swarm_count, relay_count, rearmed, drained
    );
}

/// How many logs one `migration_update` copies. Every split here shares a single
/// transaction, and `game_log` is the one table with no upper bound on its size: the
/// others are capped by the world (a few hundred suns a galaxy, one row per clan or
/// account), while this one holds `MAX_LOGS_PER_PLAYER` for every account that ever acted.
///
/// Chosen to sit inside the scale this module already rewrites in one transaction —
/// `migrate_backfill_owner_key` rewalks the whole `planet` table, tens of thousands of
/// rows a galaxy — rather than from a measured limit. It matters because a transaction
/// that blows its budget is rolled back whole, and the live tables would then still be
/// empty while the retired ones still hold everything: an empty-looking world until a
/// later run succeeds. Copying in bounded slices turns that failure into a partial
/// backlog instead, and the caller finishes it by calling `migration_update` again.
const MIGRATION_LOG_BUDGET: usize = 20_000;

/// Copy the per-player event log and carry each player's read pointer across.
///
/// The pointer remap keeps the unread set identical: renumbering preserves order, so the
/// new id of the largest old id at-or-below the stored value marks exactly the same rows
/// as seen. Logs written into the fresh table during the window sit below the copied
/// backlog and may briefly render out of order or pre-seen; pruning retires them.
///
/// Copies at most `MIGRATION_LOG_BUDGET` rows per call and drains exactly what it copied,
/// so a backlog larger than that is finished by running `migration_update` again — the
/// slice boundary is safe because a log row references nothing and nothing references it
/// except its own player's read pointer, which is remapped in the same slice.
fn migrate_game_log_split(ctx: &ReducerContext) {
    // Snapshot before mutating: never write a table while iterating it.
    let mut logs: Vec<GameLogRetired> = ctx.db.game_log_retired().iter().collect();
    if logs.is_empty() {
        return;
    }
    logs.sort_unstable_by_key(|l| l.log_id);
    let total = logs.len();

    // Grouped by player, and the budget is spent in WHOLE players. The read pointer is
    // what forces that: it is remapped by looking its stored value up among the player's
    // old ids, so a player left half-copied would have a pointer already rewritten to a
    // new id, and the next run would compare that new id against old ones and land
    // anywhere. A player holds at most `MAX_LOGS_PER_PLAYER` rows, so whole players
    // always fit.
    let mut per_player: HashMap<Identity, Vec<GameLogRetired>> = HashMap::new();
    for old in logs {
        per_player.entry(old.player_id).or_default().push(old);
    }
    // Sorted so a sliced run takes the same players in the same order every time, rather
    // than following `HashMap` iteration order.
    let mut players: Vec<Identity> = per_player.keys().copied().collect();
    players.sort();

    let mut copied = 0usize;
    let mut remapped = 0usize;
    let mut drained = 0usize;
    for player_id in players {
        let rows = per_player.remove(&player_id).unwrap_or_default();
        if copied > 0 && copied + rows.len() > MIGRATION_LOG_BUDGET {
            break; // Finish this player's backlog on the next run.
        }

        let mut id_map: HashMap<u64, u64> = HashMap::new();
        let mut old_ids: Vec<u64> = Vec::with_capacity(rows.len());
        for old in rows {
            old_ids.push(old.log_id);
            let new = ctx.db.game_log2().insert(GameLog {
                log_id: 0,
                player_id: old.player_id,
                log_type: old.log_type,
                planet_x: old.planet_x,
                planet_y: old.planet_y,
                timestamp: old.timestamp,
                detail: old.detail,
                actor: Identity::ZERO,
                event_count: 1,
            });
            id_map.insert(old.log_id, new.log_id);
        }
        copied += old_ids.len();

        if let Some(pp) = ctx.db.player_private().identity().find(player_id) {
            if pp.last_seen_log_id != 0 {
                let seen = old_ids.iter().rev().find(|&&id| id <= pp.last_seen_log_id);
                let new_seen = seen.and_then(|id| id_map.get(id)).copied().unwrap_or(0);
                update_private(ctx, player_id, |pp| pp.last_seen_log_id = new_seen);
                remapped += 1;
            }
        }

        // Drain only what this slice copied, so an interrupted run leaves the rest intact.
        for id in old_ids {
            ctx.db.game_log_retired().log_id().delete(id);
            drained += 1;
        }
    }

    if copied < total {
        log::warn!(
            "migration_update: game_log split copied {} of {} logs (budget {}); \
             call migration_update again to continue",
            copied, total, MIGRATION_LOG_BUDGET
        );
    }
    log::info!(
        "migration_update: game_log split copied {} logs, remapped {} read pointers, \
         drained {} retired rows",
        copied, remapped, drained
    );
}

/// Copy clans, memberships and invites, and re-point clan chat at the new clan ids.
///
/// A member or invite whose clan is missing from the map referenced a clan that no longer
/// existed; those rows were dead weight and are dropped with a log line.
///
/// Chat rows keep their own ids — only their `clan_id` column moves — but the three ways
/// one can name a clan this pass did not copy have to be told apart, because disbanding a
/// clan deletes its members and invites and leaves its MESSAGES behind (see
/// `disband_clan`). Those orphans were harmless while ids never moved; across a
/// renumbering a stale id can name a live clan, which would drop a dead clan's history
/// into a real clan's chat panel. So: an id in the map is rewritten, an id belonging to a
/// clan created in the publish window is left alone, and anything else is an orphan of a
/// disbanded clan and is deleted.
fn migrate_clan_split(ctx: &ReducerContext) {
    // Clans that already exist in the renamed table were created between the publish and
    // this call. Captured before the copy, so their ids cannot be confused with the ones
    // the copy is about to hand out.
    let window_clans: HashSet<u64> = ctx.db.clan2().iter().map(|c| c.clan_id).collect();
    // Snapshot before mutating: never write a table while iterating it.
    let mut clans: Vec<ClanRetired> = ctx.db.clan_retired().iter().collect();
    let mut members: Vec<ClanMemberRetired> = ctx.db.clan_member_retired().iter().collect();
    let mut invites: Vec<ClanInviteRetired> = ctx.db.clan_invite_retired().iter().collect();
    if clans.is_empty() && members.is_empty() && invites.is_empty() {
        return;
    }
    clans.sort_unstable_by_key(|c| c.clan_id);
    members.sort_unstable_by_key(|m| m.member_id);
    invites.sort_unstable_by_key(|i| i.invite_id);
    let (clan_count, member_count, invite_count) = (clans.len(), members.len(), invites.len());

    let mut clan_map: HashMap<u64, u64> = HashMap::new();
    for old in clans {
        let new = ctx.db.clan2().insert(Clan {
            clan_id: 0,
            name: old.name,
            name_lower: old.name_lower,
            leader: old.leader,
        });
        clan_map.insert(old.clan_id, new.clan_id);
    }

    let mut orphans = 0usize;
    for old in members {
        let Some(&clan_id) = clan_map.get(&old.clan_id) else { orphans += 1; continue };
        ctx.db.clan_member2().insert(ClanMember {
            member_id: 0,
            clan_id,
            player_id: old.player_id,
            role: old.role,
        });
    }
    for old in invites {
        let Some(&clan_id) = clan_map.get(&old.clan_id) else { orphans += 1; continue };
        ctx.db.clan_invite2().insert(ClanInvite {
            invite_id: 0,
            clan_id,
            to_player: old.to_player,
            from_player: old.from_player,
        });
    }

    let chats: Vec<ClanChatMessage> = ctx.db.clan_chat_message().iter().collect();
    let mut orphan_chats = 0usize;
    for c in chats {
        match clan_map.get(&c.clan_id) {
            Some(&clan_id) => {
                ctx.db.clan_chat_message().message_id().update(ClanChatMessage { clan_id, ..c });
            }
            None if window_clans.contains(&c.clan_id) => {}
            None => {
                ctx.db.clan_chat_message().message_id().delete(c.message_id);
                orphan_chats += 1;
            }
        }
    }

    let drained = drain_retired!(ctx, clan_retired, clan_id)
        + drain_retired!(ctx, clan_member_retired, member_id)
        + drain_retired!(ctx, clan_invite_retired, invite_id);
    if orphans > 0 {
        log::warn!("migration_update: clan split dropped {} rows of already-deleted clans", orphans);
    }
    if orphan_chats > 0 {
        log::warn!(
            "migration_update: clan split deleted {} chat messages left behind by disbanded clans",
            orphan_chats
        );
    }
    log::info!(
        "migration_update: clan split copied {} clans, {} members, {} invites, drained {} retired rows",
        clan_count, member_count, invite_count, drained
    );
}

/// Straight identity-keyed copies. Skip-if-exists on the primary key (and, for codes, on
/// the owner) protects rows created in the window between the publish and this call.
fn migrate_referral_split(ctx: &ReducerContext) {
    // Snapshot before mutating: never write a table while iterating it.
    let referrals: Vec<ReferralRetired> = ctx.db.referral_retired().iter().collect();
    let codes: Vec<ReferralCodeRetired> = ctx.db.referral_code_retired().iter().collect();
    if referrals.is_empty() && codes.is_empty() {
        return;
    }
    let mut copied = 0usize;
    for old in referrals {
        if ctx.db.referral2().invitee().find(old.invitee).is_some() {
            continue;
        }
        ctx.db.referral2().insert(Referral {
            invitee: old.invitee,
            referrer: old.referrer,
            paid: old.paid,
            // The retired table predates the campaigns.
            reward_multiplier: 1,
        });
        copied += 1;
    }
    for old in codes {
        // A code regenerated in the window means the owner already has a live row; a
        // second one would make the by-identity lookup ambiguous, so the old code loses.
        if ctx.db.referral_code2().code().find(&old.code).is_some()
            || ctx.db.referral_code2().identity().filter(old.identity).next().is_some()
        {
            continue;
        }
        ctx.db.referral_code2().insert(ReferralCode {
            code: old.code,
            identity: old.identity,
        });
        copied += 1;
    }
    let drained = drain_retired!(ctx, referral_retired, invitee)
        + drain_retired!(ctx, referral_code_retired, code);
    log::info!(
        "migration_update: referral split copied {} rows, drained {} retired rows",
        copied, drained
    );
}

/// Quest completions, deduped on (player, quest_kind): each pays once per account, so a
/// quest re-completed in the window must not be copied on top of its fresh row.
fn migrate_player_quest_split(ctx: &ReducerContext) {
    // Snapshot before mutating: never write a table while iterating it.
    let mut quests: Vec<PlayerQuestRetired> = ctx.db.player_quest_retired().iter().collect();
    if quests.is_empty() {
        return;
    }
    quests.sort_unstable_by_key(|q| q.quest_row_id);
    let mut copied = 0usize;
    for old in quests {
        let exists = ctx.db.player_quest2().player_id().filter(old.player_id)
            .any(|q| q.quest_kind == old.quest_kind);
        if exists {
            continue;
        }
        ctx.db.player_quest2().insert(PlayerQuest {
            quest_row_id: 0,
            player_id: old.player_id,
            quest_kind: old.quest_kind,
        });
        copied += 1;
    }
    let drained = drain_retired!(ctx, player_quest_retired, quest_row_id);
    log::info!(
        "migration_update: player_quest split copied {} rows, drained {} retired rows",
        copied, drained
    );
}

/// A row re-attested in the window carries a fresher expiry than its retired copy; keep it.
fn migrate_human_attestation_split(ctx: &ReducerContext) {
    // Snapshot before mutating: never write a table while iterating it.
    let rows: Vec<HumanAttestationRetired> = ctx.db.human_attestation_retired().iter().collect();
    if rows.is_empty() {
        return;
    }
    let mut copied = 0usize;
    for old in rows {
        if ctx.db.human_attestation2().identity().find(old.identity).is_some() {
            continue;
        }
        ctx.db.human_attestation2().insert(HumanAttestation {
            identity: old.identity,
            expires_at: old.expires_at,
            // The retired table never carried an address; an empty key is what makes a
            // carried-over pass unusable for creating a guest (see `charge_guest_creation`).
            ip_key: String::new(),
        });
        copied += 1;
    }
    let drained = drain_retired!(ctx, human_attestation_retired, identity);
    log::info!(
        "migration_update: human_attestation split copied {} rows, drained {} retired rows",
        copied, drained
    );
}

/// An email registered in the window is newer than the retired copy; keep it.
fn migrate_player_email_split(ctx: &ReducerContext) {
    // Snapshot before mutating: never write a table while iterating it.
    let rows: Vec<PlayerEmailRetired> = ctx.db.player_email_retired().iter().collect();
    if rows.is_empty() {
        return;
    }
    let mut copied = 0usize;
    for old in rows {
        if ctx.db.player_email2().identity().find(old.identity).is_some() {
            continue;
        }
        ctx.db.player_email2().insert(PlayerEmail {
            identity: old.identity,
            email: old.email,
        });
        copied += 1;
    }
    let drained = drain_retired!(ctx, player_email_retired, identity);
    log::info!(
        "migration_update: player_email split copied {} rows, drained {} retired rows",
        copied, drained
    );
}

/// Re-create each scheduled preset's timer in the renamed table, keeping its interval.
///
/// The scheduler starts a fresh interval from now, so `next_run_ms` is restamped to
/// match what the panel should show; nobody's cadence shifts by more than one interval.
/// A preset re-scheduled in the window already has a live timer and is skipped; a timer
/// whose preset is gone (or no longer marked as scheduled) is dropped, which is exactly
/// what `fire_preset_schedule` would have done with it on its next fire.
fn migrate_command_schedule_split(ctx: &ReducerContext) {
    // Snapshot before mutating: never write a table while iterating it.
    let rows: Vec<CommandScheduleRetired> = ctx.db.command_schedule_retired().iter().collect();
    if rows.is_empty() {
        return;
    }
    let mut copied = 0usize;
    let mut dropped = 0usize;
    for old in rows {
        if ctx.db.command_schedule2().preset_id().filter(old.preset_id).next().is_some() {
            continue;
        }
        let Some(preset) = ctx.db.command_preset().preset_id().find(old.preset_id) else {
            dropped += 1;
            continue;
        };
        if preset.interval_minutes == 0 {
            dropped += 1;
            continue;
        }
        ctx.db.command_schedule2().insert(CommandSchedule {
            scheduled_id: 0,
            scheduled_at: old.scheduled_at,
            preset_id: old.preset_id,
        });
        ctx.db.command_preset().preset_id().update(CommandPreset {
            next_run_ms: timestamp_ms(ctx.timestamp) + schedule_interval_ms(preset.interval_minutes),
            ..preset
        });
        copied += 1;
    }
    let drained = drain_retired!(ctx, command_schedule_retired, scheduled_id);
    log::info!(
        "migration_update: command_schedule split re-armed {} timers, dropped {} stale, \
         drained {} retired rows",
        copied, dropped, drained
    );
}

/// The world loop needs no copy — `ensure_world_loops` at the end of `migration_update`
/// arms the renamed table — so the retired row is just drained.
fn migrate_drain_sun_production_schedule(ctx: &ReducerContext) {
    let n = drain_retired!(ctx, sun_production_schedule_retired, scheduled_id);
    if n > 0 {
        log::info!("migration_update: drained {} retired sun_production_schedule rows", n);
    }
}
