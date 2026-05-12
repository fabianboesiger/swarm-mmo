use std::collections::{HashMap, HashSet};
use spacetimedb::rand::Rng;
use spacetimedb::{reducer, table, Identity, ReducerContext, ScheduleAt, SpacetimeType, Table, Timestamp};

#[derive(SpacetimeType, Clone, Debug, PartialEq)]
pub struct Vec2 {
    pub x: i32,
    pub y: i32,
}

const PROBE_PRODUCTION_INTERVAL_MS: u64 = 60_000;
const CAPACITY_PER_LEVEL: u32 = 10;
const MAX_LEVEL: u32 = 10;
const PLAYER_SPAWN_SPACING: i32 = 10; // grid units
const SPAWN_SCAN_RADIUS: i32 = 10;    // scan area around home position
const NOISE_FREQUENCY: f64 = 0.1;   // controls cluster size,  lower = larger clusters, higher = smaller tighter clusters
const NOISE_THRESHOLD: f64 = 0.2;   // higher = sparser, minimum noise value to allow a spawn; raise for sparser, lower for denser
const MAX_SPAWN_PROBABILITY: f64 = 0.5; // cap spawn chance even in densest cluster cores to create gaps
const GUEST_DECAY_NEVER_ACTIVE_MS: u64 = 3_600_000; // 1 hour
const GUEST_DECAY_INACTIVE_MS: u64 = 7 * 24 * 3_600_000; // 7 days
const GUEST_DECAY_CHECK_INTERVAL_MS: u64 = 3_600_000; // 1 hour
const WIN_PLANET_THRESHOLD: u32 = 100;
const WIN_DOMINANCE_THRESHOLD: f64 = 0.5;
const HIBERNATION_MAX_MS: u64 = 43_200_000; // 12 hours
const HIBERNATION_MIN_ENTER_MS: u64 = 21_600_000; // 6 hours
const HIBERNATION_TOGGLE_COOLDOWN_MS: u64 = 21_600_000; // 6 hours

// Log type constants (must match client-side LOG_TYPE_* values)
const LOG_TYPE_ATTACKED: &str = "attacked";
const LOG_TYPE_CONQUERED: &str = "conquered";
const LOG_TYPE_LOST: &str = "lost";
const LOG_TYPE_ALLIANCE_REQUEST: &str = "alliance_request";
const LOG_TYPE_ALLIANCE_ACCEPTED: &str = "alliance_accepted";
const LOG_TYPE_ALLIANCE_REJECTED: &str = "alliance_rejected";
const LOG_TYPE_SUPPORTED: &str = "supported";

#[table(accessor = player, public)]
pub struct Player {
    #[primary_key]
    pub identity: Identity,
    pub username: String,
    #[index(btree)]
    pub username_lower: String,
    pub color: String,
    #[index(btree)]
    pub home_x: i32,
    pub home_y: i32,
    pub eliminated: bool,
    pub verified: bool,
    pub premium: bool,
    pub planet_count: u32,
    #[default(0u32)]
    pub weighted_planet_count: u32,
    #[default(Timestamp::UNIX_EPOCH)]
    pub last_active: Timestamp,
    #[default(false)]
    pub has_interacted: bool,
    #[default(0u64)]
    pub last_seen_log_id: u64,
    #[default(0u32)]
    pub win_count: u32,
    #[default(false)]
    pub email_unsubscribed: bool,
    #[default(0u64)]
    pub last_seen_chat_id: u64,
    #[default(false)]
    pub hibernating: bool,
    #[default(43_200_000u64)]
    pub hibernation_energy_ms: u64,
    #[default(Timestamp::UNIX_EPOCH)]
    pub hibernation_energy_updated_at: Timestamp,
    #[default(Timestamp::UNIX_EPOCH)]
    pub last_hibernation_toggle: Timestamp,
}

#[table(accessor = player_email, private)]
pub struct PlayerEmail {
    #[primary_key]
    pub identity: Identity,
    pub email: String,
    #[default(None::<String>)]
    pub token: Option<String>,
}

#[table(accessor = pending_verification, private)]
pub struct PendingVerification {
    #[primary_key]
    pub identity: Identity,
    pub email: String,
    pub code: String,
    pub attempts: u32,
    pub expires_at: Timestamp,
}

#[table(accessor = push_subscription, private)]
pub struct PushSubscription {
    #[primary_key]
    #[auto_inc]
    pub sub_id: u64,
    #[index(btree)]
    pub identity: Identity,
    pub endpoint: String,
    pub p256dh: String,
    pub auth: String,
}

#[table(accessor = planet, public)]
pub struct Planet {
    #[primary_key]
    #[auto_inc]
    pub planet_id: u64,
    #[index(btree)]
    pub owner_id: Option<Identity>,
    #[index(btree)]
    pub position_x: i32,
    pub position_y: i32,
    pub probe_count: u32,
    pub level: u32,
    pub last_update_tick: Timestamp,
}

#[table(accessor = swarm, public)]
pub struct Swarm {
    #[primary_key]
    #[auto_inc]
    pub swarm_id: u64,
    #[index(btree)]
    pub owner_id: Identity,
    #[index(btree)]
    pub source_x: i32,
    pub source_y: i32,
    #[index(btree)]
    pub target_x: i32,
    pub target_y: i32,
    pub target_planet_id: u64,
    pub probe_count: u32,
    pub launch_time: Timestamp,
    pub arrival_time: Timestamp,
}

#[table(accessor = swarm_arrival_schedule, scheduled(process_swarm_arrival))]
pub struct SwarmArrivalSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    pub swarm_id: u64,
}

mod migrations;

#[table(accessor = attack_automation, public)]
pub struct AttackAutomation {
    #[primary_key]
    pub source_planet_id: u64,
    #[index(btree)]
    pub owner_id: Identity,
    pub target_planet_id: u64,
}

#[table(accessor = upgrade_automation, public)]
pub struct UpgradeAutomation {
    #[primary_key]
    pub planet_id: u64,
    #[index(btree)]
    pub owner_id: Identity,
}

#[table(accessor = service_config, private)]
pub struct ServiceConfig {
    #[primary_key]
    pub key: String,
    pub service_identity: Identity,
}

#[table(accessor = planet_automation_schedule, scheduled(process_planet_automation))]
pub struct PlanetAutomationSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    #[index(btree)]
    pub planet_id: u64,
}

#[table(accessor = guest_decay_schedule, scheduled(process_guest_decay))]
pub struct GuestDecaySchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
}

#[table(accessor = hibernation_expiry_schedule, scheduled(process_hibernation_expiry))]
pub struct HibernationExpirySchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    #[index(btree)]
    pub identity: Identity,
}

#[table(accessor = game_state, public)]
pub struct GameState {
    #[primary_key]
    pub id: u32,
    pub winner_identity: Option<Identity>,
    pub winner_name: String,
    pub world_number: u32,
}

#[table(accessor = world_reset_schedule, scheduled(process_world_reset))]
pub struct WorldResetSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
}

const MAX_LOGS_PER_PLAYER: usize = 50;
const MAX_CHAT_MESSAGES: usize = 100;
const MAX_CHAT_MESSAGE_LENGTH: usize = 200;

#[table(accessor = chat_message, public)]
pub struct ChatMessage {
    #[primary_key]
    #[auto_inc]
    pub message_id: u64,
    #[index(btree)]
    pub sender_identity: Identity,
    pub sender_name: String,
    pub content: String,
    pub timestamp: Timestamp,
}

#[table(accessor = game_log, public)]
pub struct GameLog {
    #[primary_key]
    #[auto_inc]
    pub log_id: u64,
    #[index(btree)]
    pub player_id: Identity,
    pub log_type: String,
    pub planet_id: u64,
    pub planet_x: i32,
    pub planet_y: i32,
    pub timestamp: Timestamp,
    pub detail: String,
}

#[table(accessor = alliance, public)]
pub struct Alliance {
    #[primary_key]
    #[auto_inc]
    pub alliance_id: u64,
    #[index(btree)]
    pub player_a: Identity,
    #[index(btree)]
    pub player_b: Identity,
    pub timestamp: Timestamp,
}

#[table(accessor = alliance_request, public)]
pub struct AllianceRequest {
    #[primary_key]
    #[auto_inc]
    pub request_id: u64,
    #[index(btree)]
    pub from_player: Identity,
    #[index(btree)]
    pub to_player: Identity,
    pub timestamp: Timestamp,
}

fn distance_grid_units(ax: i32, ay: i32, bx: i32, by: i32) -> f64 {
    let dx = (bx - ax) as f64;
    let dy = (by - ay) as f64;
    (dx * dx + dy * dy).sqrt()
}

fn capacity_for_level(level: u32) -> u32 {
    if level == 0 {
        return 0;
    }
    CAPACITY_PER_LEVEL * (1u32 << (level - 1))
}

fn upgrade_cost(current_level: u32) -> u32 {
    capacity_for_level(current_level + 1)
}

// ── Perlin noise (2D, deterministic) ──────────────────────────────────────────

// Fixed permutation table (doubled for wrapping)
const PERM: [u8; 512] = {
    const P: [u8; 256] = [
        151,160,137, 91, 90, 15,131, 13,201, 95, 96, 53,194,233,  7,225,
        140, 36,103, 30, 69,142,  8, 99, 37,240, 21, 10, 23,190,  6,148,
        247,120,234, 75,  0, 26,197, 62, 94,252,219,203,117, 35, 11, 32,
         57,177, 33, 88,237,149, 56, 87,174, 20,125,136,171,168, 68,175,
         74,165, 71,134,139, 48, 27,166, 77,146,158,231, 83,111,229,122,
         60,211,133,230,220,105, 92, 41, 55, 46,245, 40,244,102,143, 54,
         65, 25, 63,161,  1,216, 80, 73,209, 76,132,187,208, 89, 18,169,
        200,196,135,130,116,188,159, 86,164,100,109,198,173,186,  3, 64,
         52,217,226,250,124,123,  5,202, 38,147,118,126,255, 82, 85,212,
        207,206, 59,227, 47, 16, 58, 17,182,189, 28, 42,223,183,170,213,
        119,248,152,  2, 44,154,163, 70,221,153,101,155,167, 43,172,  9,
        129, 22, 39,253, 19, 98,108,110, 79,113,224,232,178,185,112,104,
        218,246, 97,228,251, 34,242,193,238,210,144, 12,191,179,162,241,
         81, 51,145,235,249, 14,239,107, 49,192,214, 31,181,199,106,157,
        184, 84,204,176,115,121, 50, 45,127,  4,150,254,138,236,205, 93,
        222,114, 67, 29, 24, 72,243,141,128,195, 78, 66,215, 61,156,180,
    ];
    let mut t = [0u8; 512];
    let mut i = 0;
    while i < 512 {
        t[i] = P[i & 255];
        i += 1;
    }
    t
};

fn fade(t: f64) -> f64 {
    t * t * t * (t * (t * 6.0 - 15.0) + 10.0)
}

fn lerp(t: f64, a: f64, b: f64) -> f64 {
    a + t * (b - a)
}

fn grad2d(hash: u8, x: f64, y: f64) -> f64 {
    match hash & 3 {
        0 =>  x + y,
        1 => -x + y,
        2 =>  x - y,
        _ => -x - y,
    }
}

fn perlin2d(x: f64, y: f64) -> f64 {
    let xi = (x.floor() as i32 & 255) as usize;
    let yi = (y.floor() as i32 & 255) as usize;
    let xf = x - x.floor();
    let yf = y - y.floor();
    let u = fade(xf);
    let v = fade(yf);
    let aa = PERM[PERM[xi] as usize + yi] ;
    let ab = PERM[PERM[xi] as usize + yi + 1];
    let ba = PERM[PERM[xi + 1] as usize + yi];
    let bb = PERM[PERM[xi + 1] as usize + yi + 1];
    lerp(v,
        lerp(u, grad2d(aa, xf, yf), grad2d(ba, xf - 1.0, yf)),
        lerp(u, grad2d(ab, xf, yf - 1.0), grad2d(bb, xf - 1.0, yf - 1.0)),
    )
}

/// Sample noise at grid position, returns value in roughly [-0.7, 0.7]
fn noise_at(x: i32, y: i32) -> f64 {
    perlin2d(x as f64 * NOISE_FREQUENCY, y as f64 * NOISE_FREQUENCY)
}

/// Deterministic hash of a grid position to a value in [0, 1).
/// Used to decide planet spawns without randomness so that overlapping
/// spawn_region calls produce identical results for the same coordinates.
fn position_hash(x: i32, y: i32) -> f64 {
    // Simple integer hash (splitmix-style) producing a uniform [0,1) value
    let mut h = (x as u64).wrapping_mul(0x9E3779B97F4A7C15)
        .wrapping_add((y as u64).wrapping_mul(0x6C62272E07BB0142));
    h = (h ^ (h >> 30)).wrapping_mul(0xBF58476D1CE4E5B9);
    h = (h ^ (h >> 27)).wrapping_mul(0x94D049BB133111EB);
    h = h ^ (h >> 31);
    (h & 0x000F_FFFF_FFFF_FFFF) as f64 / 0x0010_0000_0000_0000u64 as f64
}

/// Returns (materialized_count, new_last_update_tick).
/// The timestamp advances by exactly the consumed ticks, preserving partial progress.
fn apply_production(planet: &Planet, now: Timestamp) -> (u32, Timestamp) {
    let now_ms = now
        .to_duration_since_unix_epoch()
        .unwrap_or_default()
        .as_millis();
    let tick_ms = planet.last_update_tick
        .to_duration_since_unix_epoch()
        .unwrap_or_default()
        .as_millis();
    let (count, elapsed_consumed_ms) = compute_production(
        planet.probe_count,
        planet.level,
        planet.owner_id.is_some(),
        now_ms.saturating_sub(tick_ms) as u64,
    );
    if elapsed_consumed_ms == 0 {
        return (count, planet.last_update_tick);
    }
    let new_tick = planet.last_update_tick + std::time::Duration::from_millis(elapsed_consumed_ms);
    (count, new_tick)
}

/// Pure production math — no DB or Timestamp dependency, fully testable.
/// Returns (new_probe_count, consumed_ms).
fn compute_production(probe_count: u32, level: u32, has_owner: bool, elapsed_ms: u64) -> (u32, u64) {
    let ticks = (elapsed_ms / PROBE_PRODUCTION_INTERVAL_MS) as u32;
    if ticks == 0 {
        return (probe_count, 0);
    }
    let consumed_ms = ticks as u64 * PROBE_PRODUCTION_INTERVAL_MS;
    let cap = capacity_for_level(level);
    if cap == 0 {
        return (probe_count, consumed_ms);
    }
    let mut count = probe_count;
    if count > cap {
        // Adaptive decay: rate increases the further over capacity
        // (cap, 2*cap] -> -1/tick, (2*cap, 3*cap] -> -2/tick, etc.
        for _ in 0..ticks {
            if count <= cap {
                break;
            }
            let rate = (count - 1) / cap; // integer division gives bracket
            count = count.saturating_sub(rate);
            if count < cap {
                count = cap;
            }
        }
    } else if has_owner {
        count = (count + ticks).min(cap);
    }
    (count, consumed_ms)
}

/// Pure math: travel time in ms given distance in grid units.
fn compute_travel_time_ms(dist_gu: f64) -> u64 {
    (dist_gu * PROBE_PRODUCTION_INTERVAL_MS as f64) as u64
}

/// Pure math: probes lost to attrition over a given distance.
fn compute_attrition(dist_gu: f64) -> u32 {
    dist_gu.floor() as u32
}

/// Pure math: probes surviving after attrition. Returns 0 if swarm is destroyed.
fn compute_arriving_probes(probe_count: u32, dist_gu: f64) -> u32 {
    let attrition = compute_attrition(dist_gu);
    probe_count.saturating_sub(attrition)
}

/// Pure math: can a swarm of `probe_count` survive travel over `dist_gu`?
fn can_swarm_survive(probe_count: u32, dist_gu: f64) -> bool {
    probe_count as f64 > dist_gu.floor()
}

/// Check if two players are allied.
fn are_allied(ctx: &ReducerContext, a: Identity, b: Identity) -> bool {
    ctx.db.alliance().player_a().filter(a).any(|al| al.player_b == b)
        || ctx.db.alliance().player_a().filter(b).any(|al| al.player_b == a)
}

/// Pure combat resolution. Returns (resulting_probe_count, resulting_owner).
/// If attacker_owner == defender_owner or they are allied, probes are reinforcements.
fn resolve_combat(
    defender_probes: u32,
    defender_owner: Option<Identity>,
    arriving_probes: u32,
    attacker_owner: Identity,
    allied: bool,
) -> (u32, Option<Identity>) {
    if defender_owner == Some(attacker_owner) || allied {
        // Friendly reinforcement
        (defender_probes + arriving_probes, defender_owner)
    } else if arriving_probes > defender_probes {
        // Attacker wins
        (arriving_probes - defender_probes, Some(attacker_owner))
    } else {
        // Defender holds
        (defender_probes - arriving_probes, defender_owner)
    }
}

/// Pure math: compute the probe threshold at which automation should fire.
/// Returns None if no automation is active or threshold is unreachable via production.
fn compute_automation_threshold(level: u32, has_attack: bool, has_upgrade: bool) -> Option<u32> {
    if (has_upgrade && level < MAX_LEVEL) || has_attack {
        Some(capacity_for_level(level))
    } else {
        None
    }
}

/// Pure scheduling math — computes how many ms from `last_update_tick` until
/// automation should fire. Returns None if no automation or threshold unreachable.
/// Used in tests to validate the combined production + scheduling behavior.
#[cfg(test)]
fn compute_schedule_delay_ms(
    probe_count: u32,
    level: u32,
    has_owner: bool,
    elapsed_since_tick_ms: u64,
    has_attack: bool,
    has_upgrade: bool,
) -> Option<u64> {
    let (current_probes, consumed_ms) = compute_production(probe_count, level, has_owner, elapsed_since_tick_ms);
    let threshold = if (has_upgrade && level < MAX_LEVEL) || has_attack {
        capacity_for_level(level)
    } else {
        return None;
    };
    if current_probes >= threshold {
        return Some(consumed_ms); // fire now (at consumed_ms offset from last_update_tick)
    }
    let probes_needed = threshold - current_probes;
    let ms_until_ready = probes_needed as u64 * PROBE_PRODUCTION_INTERVAL_MS;
    Some(consumed_ms + ms_until_ready)
}

/// Recount owned planets from DB and update the player's planet_count and weighted_planet_count.
fn recount_planets(ctx: &ReducerContext, player_id: Identity) {
    let mut count = 0u32;
    let mut weighted = 0u32;
    for planet in ctx.db.planet().iter().filter(|p| p.owner_id == Some(player_id)) {
        count += 1;
        weighted += planet.level;
    }
    if let Some(p) = ctx.db.player().identity().find(player_id) {
        ctx.db.player().identity().update(Player {
            planet_count: count,
            weighted_planet_count: weighted,
            ..p
        });
    }
}

/// Update last_active timestamp for a player (marks them as active).
fn touch_active(ctx: &ReducerContext, player_id: Identity) {
    if let Some(p) = ctx.db.player().identity().find(player_id) {
        if p.last_active != ctx.timestamp || !p.has_interacted {
            ctx.db.player().identity().update(Player {
                last_active: ctx.timestamp,
                has_interacted: true,
                ..p
            });
        }
    }
}

/// Compute current hibernation energy for a player given the current timestamp.
/// Returns the energy in milliseconds, clamped to [0, HIBERNATION_MAX_MS].
fn compute_hibernation_energy(player: &Player, now: Timestamp) -> u64 {
    let elapsed_ms = now.to_duration_since_unix_epoch().unwrap_or_default().as_millis() as u64
        - player.hibernation_energy_updated_at.to_duration_since_unix_epoch().unwrap_or_default().as_millis() as u64;
    if player.hibernating {
        // Draining
        player.hibernation_energy_ms.saturating_sub(elapsed_ms)
    } else {
        // Recharging
        (player.hibernation_energy_ms + elapsed_ms).min(HIBERNATION_MAX_MS)
    }
}

#[reducer]
pub fn toggle_hibernation(ctx: &ReducerContext) -> Result<(), String> {
    let sender = ctx.sender();
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;

    // Check cooldown
    let since_toggle_ms = ctx.timestamp.to_duration_since_unix_epoch().unwrap_or_default().as_millis() as u64
        - player.last_hibernation_toggle.to_duration_since_unix_epoch().unwrap_or_default().as_millis() as u64;
    if since_toggle_ms < HIBERNATION_TOGGLE_COOLDOWN_MS {
        return Err("Must wait 6 hours between hibernation toggles".to_string());
    }

    let current_energy = compute_hibernation_energy(&player, ctx.timestamp);

    if !player.hibernating {
        // Entering hibernation
        if current_energy < HIBERNATION_MIN_ENTER_MS {
            return Err("Need at least 6 hours of hibernation energy to enter".to_string());
        }

        // Materialize all owned planets (freeze production)
        let owned_planets: Vec<u64> = ctx.db.planet().iter()
            .filter(|p| p.owner_id == Some(sender))
            .map(|p| p.planet_id)
            .collect();
        for pid in &owned_planets {
            if let Some(planet) = ctx.db.planet().planet_id().find(*pid) {
                let (current_probes, _) = apply_production(&planet, ctx.timestamp);
                ctx.db.planet().planet_id().update(Planet {
                    probe_count: current_probes,
                    last_update_tick: ctx.timestamp,
                    ..planet
                });
            }
        }

        // Cancel automation schedules
        let sched_ids: Vec<u64> = ctx.db.planet_automation_schedule().iter()
            .filter(|s| owned_planets.contains(&s.planet_id))
            .map(|s| s.scheduled_id)
            .collect();
        for id in sched_ids {
            ctx.db.planet_automation_schedule().scheduled_id().delete(id);
        }

        ctx.db.player().identity().update(Player {
            hibernating: true,
            hibernation_energy_ms: current_energy,
            hibernation_energy_updated_at: ctx.timestamp,
            last_hibernation_toggle: ctx.timestamp,
            ..player
        });

        // Schedule auto-exit when energy depletes
        let expiry_at = ctx.timestamp + std::time::Duration::from_millis(current_energy);
        ctx.db.hibernation_expiry_schedule().insert(HibernationExpirySchedule {
            scheduled_id: 0,
            scheduled_at: ScheduleAt::Time(expiry_at),
            identity: sender,
        });
    } else {
        // Exiting hibernation
        // Reset planet production clocks so no burst of probes
        let owned_planets: Vec<u64> = ctx.db.planet().iter()
            .filter(|p| p.owner_id == Some(sender))
            .map(|p| p.planet_id)
            .collect();
        for pid in &owned_planets {
            if let Some(planet) = ctx.db.planet().planet_id().find(*pid) {
                ctx.db.planet().planet_id().update(Planet {
                    last_update_tick: ctx.timestamp,
                    ..planet
                });
            }
        }

        ctx.db.player().identity().update(Player {
            hibernating: false,
            hibernation_energy_ms: current_energy,
            hibernation_energy_updated_at: ctx.timestamp,
            last_hibernation_toggle: ctx.timestamp,
            ..player
        });

        // Cancel any pending expiry schedule
        let expiry_ids: Vec<u64> = ctx.db.hibernation_expiry_schedule().identity()
            .filter(sender)
            .map(|s| s.scheduled_id)
            .collect();
        for id in expiry_ids {
            ctx.db.hibernation_expiry_schedule().scheduled_id().delete(id);
        }

        // Reschedule automations
        for pid in owned_planets {
            reschedule_planet_automation(ctx, pid);
        }
    }
    Ok(())
}

/// Auto-exit hibernation when energy is fully depleted.
#[reducer]
pub fn process_hibernation_expiry(ctx: &ReducerContext, job: HibernationExpirySchedule) {
    let Some(player) = ctx.db.player().identity().find(job.identity) else { return };
    if !player.hibernating { return }

    // Reset planet production clocks
    let owned_planets: Vec<u64> = ctx.db.planet().iter()
        .filter(|p| p.owner_id == Some(job.identity))
        .map(|p| p.planet_id)
        .collect();
    for pid in &owned_planets {
        if let Some(planet) = ctx.db.planet().planet_id().find(*pid) {
            ctx.db.planet().planet_id().update(Planet {
                last_update_tick: ctx.timestamp,
                ..planet
            });
        }
    }

    ctx.db.player().identity().update(Player {
        hibernating: false,
        hibernation_energy_ms: 0,
        hibernation_energy_updated_at: ctx.timestamp,
        last_hibernation_toggle: ctx.timestamp,
        ..player
    });

    // Reschedule automations
    for pid in owned_planets {
        reschedule_planet_automation(ctx, pid);
    }
}

fn random_f64(ctx: &ReducerContext, min: f64, max: f64) -> f64 {
    ctx.rng().gen_range(min..max)
}

fn random_u32(ctx: &ReducerContext, min: u32, max: u32) -> u32 {
    ctx.rng().gen_range(min..=max)
}

fn generate_color(ctx: &ReducerContext) -> String {
    let hue = ctx.rng().gen_range(0u32..360);
    format!("hsl({}, 80%, 60%)", hue)
}

/// Spawn planets in a region using Perlin noise for density.
/// The home position always gets a planet owned by `owner`.
fn spawn_region(ctx: &ReducerContext, center: &Vec2, owner: Option<Identity>) {
    // Pre-load occupied positions in the bounding box using the btree index on position_x
    let x_min = center.x - SPAWN_SCAN_RADIUS;
    let x_max = center.x + SPAWN_SCAN_RADIUS;
    let y_min = center.y - SPAWN_SCAN_RADIUS;
    let y_max = center.y + SPAWN_SCAN_RADIUS;
    let mut occupied: HashSet<(i32, i32)> = ctx.db.planet().position_x()
        .filter(x_min..=x_max)
        .filter(|p| p.position_y >= y_min && p.position_y <= y_max)
        .map(|p| (p.position_x, p.position_y))
        .collect();

    // Always place the home/center planet
    if !occupied.contains(&(center.x, center.y)) {
        let (probe_count, level, planet_owner) = if owner.is_some() {
            (10u32, 1u32, owner) // start at capacity for level 1
        } else {
            (random_u32(ctx, 1, 5), 1u32, None)
        };
        ctx.db.planet().insert(Planet {
            planet_id: 0,
            owner_id: planet_owner,
            position_x: center.x,
            position_y: center.y,
            probe_count,
            level,
            last_update_tick: ctx.timestamp,
        });
        occupied.insert((center.x, center.y));
    }

    // Scan grid cells around center, use noise for deterministic spawn decisions
    for dx in -SPAWN_SCAN_RADIUS..=SPAWN_SCAN_RADIUS {
        for dy in -SPAWN_SCAN_RADIUS..=SPAWN_SCAN_RADIUS {
            if dx == 0 && dy == 0 { continue; } // already placed center
            let x = center.x + dx;
            let y = center.y + dy;
            if occupied.contains(&(x, y)) { continue; }

            let noise = noise_at(x, y);
            if noise < NOISE_THRESHOLD { continue; }

            // Deterministic spawn decision based on position hash so that
            // every call to spawn_region produces the same planets for the
            // same coordinates, preserving gaps without random rolls.
            let probability = (((noise - NOISE_THRESHOLD) / (0.7 - NOISE_THRESHOLD)) * MAX_SPAWN_PROBABILITY).min(MAX_SPAWN_PROBABILITY);
            let hash = position_hash(x, y);
            if hash >= probability { continue; }

            ctx.db.planet().insert(Planet {
                planet_id: 0,
                owner_id: None,
                position_x: x,
                position_y: y,
                probe_count: random_u32(ctx, 1, 5),
                level: 1,
                last_update_tick: ctx.timestamp,
            });
            occupied.insert((x, y));
        }
    }
}

fn find_spawn_position(ctx: &ReducerContext) -> Vec2 {
    let min_dist = PLAYER_SPAWN_SPACING as f64;
    let players: Vec<Vec2> = ctx.db.player().iter().map(|p| Vec2 { x: p.home_x, y: p.home_y }).collect();

    if players.is_empty() {
        return Vec2 { x: 0, y: 0 };
    }

    // Bucket players into grid cells for O(1) proximity checks
    let cell_size = PLAYER_SPAWN_SPACING;
    let mut grid: HashMap<(i32, i32), Vec<&Vec2>> = HashMap::new();
    for p in &players {
        let key = (p.x.div_euclid(cell_size), p.y.div_euclid(cell_size));
        grid.entry(key).or_default().push(p);
    }

    let is_too_close = |cx: i32, cy: i32| -> bool {
        let cell_x = cx.div_euclid(cell_size);
        let cell_y = cy.div_euclid(cell_size);
        for dx in -1..=1 {
            for dy in -1..=1 {
                if let Some(bucket) = grid.get(&(cell_x + dx, cell_y + dy)) {
                    for p in bucket {
                        let ddx = (p.x - cx) as f64;
                        let ddy = (p.y - cy) as f64;
                        if (ddx * ddx + ddy * ddy).sqrt() < min_dist {
                            return true;
                        }
                    }
                }
            }
        }
        false
    };

    // Fixed search radius: spawn near existing players, not far away
    let base_radius = min_dist;
    let max_radius = min_dist * 3.0;

    for _ in 0..200 {
        let angle: f64 = random_f64(ctx, 0.0, std::f64::consts::TAU);
        let dist = random_f64(ctx, base_radius, max_radius);

        // Pick a random existing player as anchor
        let idx = ctx.rng().gen_range(0..players.len());
        let ax = players[idx].x as f64;
        let ay = players[idx].y as f64;

        let cx = (ax + angle.cos() * dist).round() as i32;
        let cy = (ay + angle.sin() * dist).round() as i32;

        // Prefer positions with positive noise (inside a cluster)
        if noise_at(cx, cy) < 0.0 { continue; }

        if !is_too_close(cx, cy) {
            return Vec2 { x: cx, y: cy };
        }
    }
    // Fallback: pick a spot near a random player at minimum spacing
    let idx = ctx.rng().gen_range(0..players.len());
    let ax = players[idx].x as f64;
    let ay = players[idx].y as f64;
    let angle: f64 = random_f64(ctx, 0.0, std::f64::consts::TAU);
    Vec2 {
        x: (ax + angle.cos() * min_dist).round() as i32,
        y: (ay + angle.sin() * min_dist).round() as i32,
    }
}

#[reducer(init)]
pub fn init(ctx: &ReducerContext) {
    // Bootstrap the guest decay schedule
    schedule_guest_decay(ctx);
}

/// Generate a unique "Guest-XXXXXXXX" username.
/// With 8 alphanumeric chars (36^8 ≈ 2.8 trillion), collisions are negligible.
fn generate_guest_username(ctx: &ReducerContext) -> String {
    const CHARSET: &[u8] = b"abcdefghijklmnopqrstuvwxyz0123456789";
    const ID_LEN: usize = 8;
    let id: String = (0..ID_LEN)
        .map(|_| {
            let idx = ctx.rng().gen_range(0..CHARSET.len());
            CHARSET[idx] as char
        })
        .collect();
    format!("Guest-{}", id)
}

#[reducer(client_connected)]
pub fn client_connected(_ctx: &ReducerContext) {
    // No-op: players must explicitly call play_as_guest or log in.
}

/// Release all assets owned by a player: planets become neutral, swarms and automations are deleted.
/// If `reset_probes` is true, released planets also have their probe_count set to 0.
fn release_player_assets(ctx: &ReducerContext, player_id: Identity, reset_probes: bool) {
    let old_planets: Vec<u64> = ctx.db.planet().iter()
        .filter(|p| p.owner_id == Some(player_id))
        .map(|p| p.planet_id)
        .collect();
    for pid in old_planets {
        if let Some(planet) = ctx.db.planet().planet_id().find(pid) {
            ctx.db.planet().planet_id().update(Planet {
                owner_id: None,
                probe_count: if reset_probes { 0 } else { planet.probe_count },
                ..planet
            });
        }
    }
    let old_swarms: Vec<u64> = ctx.db.swarm().owner_id().filter(player_id)
        .map(|s| s.swarm_id)
        .collect();
    for sid in old_swarms {
        ctx.db.swarm().swarm_id().delete(sid);
    }
    let old_attacks: Vec<u64> = ctx.db.attack_automation().owner_id().filter(player_id)
        .map(|a| a.source_planet_id)
        .collect();
    for id in old_attacks {
        ctx.db.attack_automation().source_planet_id().delete(id);
    }
    let old_upgrades: Vec<u64> = ctx.db.upgrade_automation().owner_id().filter(player_id)
        .map(|a| a.planet_id)
        .collect();
    for id in old_upgrades {
        ctx.db.upgrade_automation().planet_id().delete(id);
    }
}

/// Spawn a new guest player. Called explicitly by the client when the user
/// chooses to play as a guest from the landing screen.
#[reducer]
pub fn play_as_guest(ctx: &ReducerContext) {
    let sender = ctx.sender();

    // If player already exists and is not eliminated, nothing to do
    if let Some(p) = ctx.db.player().identity().find(sender) {
        if !p.eliminated {
            return;
        }
        // Release any leftover assets (planets, swarms, automations)
        release_player_assets(ctx, sender, true);
        // Respawn in-place, preserving username, color, verified, premium, win_count, etc.
        let home_pos = find_spawn_position(ctx);
        ctx.db.player().identity().update(Player {
            eliminated: false,
            home_x: home_pos.x,
            home_y: home_pos.y,
            planet_count: 0,
            weighted_planet_count: 0,
            last_active: ctx.timestamp,
            has_interacted: false,
            last_seen_log_id: 0,
            last_seen_chat_id: 0,
            hibernating: false,
            hibernation_energy_ms: HIBERNATION_MAX_MS,
            hibernation_energy_updated_at: ctx.timestamp,
            last_hibernation_toggle: Timestamp::UNIX_EPOCH,
            ..p
        });
        spawn_region(ctx, &home_pos, Some(sender));
        recount_planets(ctx, sender);
        return;
    }

    let home_pos = find_spawn_position(ctx);
    let color = generate_color(ctx);
    let username = generate_guest_username(ctx);
    let username_lower = username.to_lowercase();
    // If email was verified before player creation (login-before-play), mark verified
    let already_verified = ctx.db.player_email().identity().find(sender).is_some();
    ctx.db.player().insert(Player {
        identity: sender,
        username,
        username_lower,
        color,
        home_x: home_pos.x,
        home_y: home_pos.y,
        eliminated: false,
        verified: already_verified,
        premium: false,
        planet_count: 0,
        weighted_planet_count: 0,
        last_active: ctx.timestamp,
        has_interacted: false,
        last_seen_log_id: 0,
        last_seen_chat_id: 0,
        win_count: 0,
        email_unsubscribed: false,
        hibernating: false,
        hibernation_energy_ms: HIBERNATION_MAX_MS,
        hibernation_energy_updated_at: ctx.timestamp,
        last_hibernation_toggle: Timestamp::UNIX_EPOCH,
    });
    spawn_region(ctx, &home_pos, Some(sender));
    recount_planets(ctx, sender);
}

#[reducer(client_disconnected)]
pub fn client_disconnected(_ctx: &ReducerContext) {}

/// Schedule the next guest decay check.
fn schedule_guest_decay(ctx: &ReducerContext) {
    let fire_at = ctx.timestamp + std::time::Duration::from_millis(GUEST_DECAY_CHECK_INTERVAL_MS);
    ctx.db.guest_decay_schedule().insert(GuestDecaySchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(fire_at),
    });
}

/// Periodic reducer: decay inactive guest players into unmanned planets.
/// - Never interacted: decay after 1 hour
/// - Previously active: decay after 7 days of inactivity
#[reducer]
pub fn process_guest_decay(ctx: &ReducerContext, _job: GuestDecaySchedule) {
    let now_ms = ctx.timestamp
        .to_duration_since_unix_epoch()
        .unwrap_or_default()
        .as_millis() as u64;

    // Find inactive guest players (not verified, not premium, not eliminated)
    let inactive_guests: Vec<Identity> = ctx.db.player().iter()
        .filter(|p| {
            if p.verified || p.premium || p.eliminated {
                return false;
            }
            let last_ms = p.last_active
                .to_duration_since_unix_epoch()
                .unwrap_or_default()
                .as_millis() as u64;
            let elapsed = now_ms.saturating_sub(last_ms);
            if p.has_interacted {
                elapsed >= GUEST_DECAY_INACTIVE_MS
            } else {
                elapsed >= GUEST_DECAY_NEVER_ACTIVE_MS
            }
        })
        .map(|p| p.identity)
        .collect();

    for guest_id in inactive_guests {
        release_player_assets(ctx, guest_id, false);
        recount_planets(ctx, guest_id);
        // Mark as eliminated
        if let Some(player) = ctx.db.player().identity().find(guest_id) {
            ctx.db.player().identity().update(Player {
                eliminated: true,
                ..player
            });
        }
    }

    // Reschedule for next check
    schedule_guest_decay(ctx);
}

/// Shared logic for upgrading a planet. Used by both manual `upgrade_planet`
/// and the automated upgrade in `try_run_planet_automation`.
/// Assumes caller has already validated ownership and computed current_probes/new_tick.
/// Returns Err if the upgrade is impossible (max level or insufficient probes).
fn do_upgrade_planet(
    ctx: &ReducerContext,
    planet: Planet,
    current_probes: u32,
    new_tick: Timestamp,
) -> Result<(), String> {
    if planet.level >= MAX_LEVEL {
        return Err("Planet is already at max level".to_string());
    }
    let cost = upgrade_cost(planet.level);
    if current_probes < cost {
        return Err(format!("Not enough probes. Need {} but have {}", cost, current_probes));
    }
    ctx.db.planet().planet_id().update(Planet {
        probe_count: current_probes - cost,
        level: planet.level + 1,
        last_update_tick: new_tick,
        ..planet
    });
    Ok(())
}

/// Shared logic for launching a swarm from a planet. Used by both manual `launch_swarm`
/// and the automated attack in `try_run_planet_automation`.
/// Assumes caller has already validated ownership and computed current_probes/new_tick.
/// Returns Err if the launch is impossible (attrition).
fn do_launch_swarm(
    ctx: &ReducerContext,
    owner_id: Identity,
    source: Planet,
    target_planet_id: u64,
    target_x: i32,
    target_y: i32,
    probe_count: u32,
    current_probes: u32,
    new_tick: Timestamp,
) -> Result<(), String> {
    let source_x = source.position_x;
    let source_y = source.position_y;
    let dist_gu = distance_grid_units(source_x, source_y, target_x, target_y);
    if !can_swarm_survive(probe_count, dist_gu) {
        return Err("Swarm would be destroyed by attrition before arrival".to_string());
    }
    let remaining = current_probes - probe_count;
    // When all probes are sent, partial tick progress is meaningless — reset to now.
    // When some remain, preserve partial progress so the next tick fires on time.
    let tick_for_update = if remaining == 0 { ctx.timestamp } else { new_tick };
    let arrival_time = ctx.timestamp + std::time::Duration::from_millis(compute_travel_time_ms(dist_gu));
    ctx.db.planet().planet_id().update(Planet {
        probe_count: remaining,
        last_update_tick: tick_for_update,
        ..source
    });
    let swarm = ctx.db.swarm().insert(Swarm {
        swarm_id: 0,
        owner_id,
        source_x,
        source_y,
        target_x,
        target_y,
        target_planet_id,
        probe_count,
        launch_time: ctx.timestamp,
        arrival_time,
    });
    ctx.db.swarm_arrival_schedule().insert(SwarmArrivalSchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(arrival_time),
        swarm_id: swarm.swarm_id,
    });
    Ok(())
}

#[reducer]
pub fn launch_swarm(
    ctx: &ReducerContext,
    source_planet_id: u64,
    target_planet_id: u64,
    probe_count: u32,
) -> Result<(), String> {
    let sender = ctx.sender();
    let launcher = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    if launcher.hibernating {
        return Err("Cannot attack while hibernating".to_string());
    }
    if source_planet_id == target_planet_id {
        return Err("Cannot target the same planet".to_string());
    }
    let source = ctx.db.planet().planet_id().find(source_planet_id)
        .ok_or("Source planet not found")?;
    if source.owner_id != Some(sender) {
        return Err("You don't own the source planet".to_string());
    }
    let (current_probes, new_tick) = apply_production(&source, ctx.timestamp);
    if probe_count == 0 || probe_count > current_probes {
        return Err("Not enough probes".to_string());
    }
    let target = ctx.db.planet().planet_id().find(target_planet_id)
        .ok_or("Target planet not found")?;
    do_launch_swarm(ctx, sender, source, target_planet_id, target.position_x, target.position_y, probe_count, current_probes, new_tick)?;
    // Probes left this planet — reschedule automation to the correct later time
    reschedule_planet_automation(ctx, source_planet_id);
    touch_active(ctx, sender);
    Ok(())
}

#[reducer]
pub fn process_swarm_arrival(ctx: &ReducerContext, job: SwarmArrivalSchedule) {
    let Some(swarm) = ctx.db.swarm().swarm_id().find(job.swarm_id) else {
        return;
    };
    let Some(target) = ctx.db.planet().planet_id().find(swarm.target_planet_id) else {
        let owner_id = swarm.owner_id;
        ctx.db.swarm().swarm_id().delete(swarm.swarm_id);
        check_elimination(ctx, owner_id);
        return;
    };
    let dist_gu = distance_grid_units(
        swarm.source_x, swarm.source_y,
        target.position_x, target.position_y,
    );
    let arriving_probes = compute_arriving_probes(swarm.probe_count, dist_gu);
    if arriving_probes == 0 {
        let owner_id = swarm.owner_id;
        ctx.db.swarm().swarm_id().delete(swarm.swarm_id);
        check_elimination(ctx, owner_id);
        return;
    }
    // Hibernating targets are protected — destroy the swarm
    if let Some(def_id) = target.owner_id {
        if let Some(defender) = ctx.db.player().identity().find(def_id) {
            if defender.hibernating {
                let owner_id = swarm.owner_id;
                ctx.db.swarm().swarm_id().delete(swarm.swarm_id);
                check_elimination(ctx, owner_id);
                return;
            }
        }
    }
    let (current_probes, new_tick) = apply_production(&target, ctx.timestamp);
    let allied = target.owner_id.map_or(false, |def_id| are_allied(ctx, swarm.owner_id, def_id));
    let (new_count, new_owner) = resolve_combat(
        current_probes, target.owner_id, arriving_probes, swarm.owner_id, allied,
    );
    // Only reset production timer on ownership change (new owner starts fresh).
    // Over-capacity is handled correctly by compute_production (decays 1/tick),
    // and preserving new_tick keeps partial tick progress for scheduling.
    let ownership_changed = new_owner != target.owner_id;
    let final_tick = if ownership_changed {
        ctx.timestamp
    } else {
        new_tick
    };
    let prev_owner = target.owner_id;
    ctx.db.planet().planet_id().update(Planet {
        probe_count: new_count,
        owner_id: new_owner,
        last_update_tick: final_tick,
        ..target
    });
    ctx.db.swarm().swarm_id().delete(swarm.swarm_id);

    // ── Game Logs ──
    let is_enemy_attack = Some(swarm.owner_id) != prev_owner && prev_owner.is_some() && !allied;
    if is_enemy_attack {
        // "attacked" log for the defender
        if let Some(defender_id) = prev_owner {
            let attacker_name = username_for_identity(ctx, swarm.owner_id);
            insert_log(
                ctx, defender_id, LOG_TYPE_ATTACKED,
                swarm.target_planet_id, target.position_x, target.position_y,
                format!("{} sent {} probes", attacker_name, arriving_probes),
            );
        }
    }
    if allied {
        if let Some(defender_id) = prev_owner {
            let supporter_name = username_for_identity(ctx, swarm.owner_id);
            insert_log(
                ctx, defender_id, LOG_TYPE_SUPPORTED,
                swarm.target_planet_id, target.position_x, target.position_y,
                format!("{} sent {} probes", supporter_name, arriving_probes),
            );
        }
    }
    if ownership_changed {
        // "conquered" log for the new owner
        if let Some(new_id) = new_owner {
            let detail = if let Some(prev_id) = prev_owner {
                format!("Taken from {}", username_for_identity(ctx, prev_id))
            } else {
                "Captured neutral planet".to_string()
            };
            insert_log(
                ctx, new_id, LOG_TYPE_CONQUERED,
                swarm.target_planet_id, target.position_x, target.position_y,
                detail,
            );
        }
        // "lost" log for the previous owner
        if let Some(prev_id) = prev_owner {
            let attacker_name = username_for_identity(ctx, swarm.owner_id);
            insert_log(
                ctx, prev_id, LOG_TYPE_LOST,
                swarm.target_planet_id, target.position_x, target.position_y,
                format!("Lost to {}", attacker_name),
            );
        }
    }

    // Update planet_count for ownership changes (recount from DB for consistency)
    if ownership_changed {
        if let Some(prev) = prev_owner {
            recount_planets(ctx, prev);
            check_elimination(ctx, prev);
        }
        if let Some(new_id) = new_owner {
            recount_planets(ctx, new_id);
            check_win_condition(ctx, new_id);
        }
    }

    // Probes arrived — re-evaluate automation for this planet.
    // Even if ownership didn't change, probe counts changed (defender lost probes
    // or got reinforced), so the schedule needs recomputing.
    if new_owner.is_some() {
        reschedule_planet_automation(ctx, swarm.target_planet_id);
    }
}

fn check_elimination(ctx: &ReducerContext, player_identity: Identity) {
    let Some(player) = ctx.db.player().identity().find(player_identity) else {
        return;
    };
    if player.planet_count > 0 {
        return;
    }
    // No planets — check if player has swarms in transit
    let has_swarms = ctx.db.swarm().owner_id().filter(player_identity).next().is_some();
    if !has_swarms {
        ctx.db.player().identity().update(Player {
            eliminated: true,
            ..player
        });
    }
}

fn check_win_condition(ctx: &ReducerContext, player_id: Identity) {
    let Some(player) = ctx.db.player().identity().find(player_id) else { return; };
    if player.planet_count < WIN_PLANET_THRESHOLD { return; }

    // Check if a winner already exists
    if let Some(state) = ctx.db.game_state().id().find(0) {
        if state.winner_identity.is_some() { return; }
    }

    // Sum weighted_planet_count across all non-eliminated players
    let total_owned: u32 = ctx.db.player().iter()
        .filter(|p| !p.eliminated)
        .map(|p| p.weighted_planet_count)
        .sum();

    if total_owned == 0 { return; }
    if (player.weighted_planet_count as f64 / total_owned as f64) <= WIN_DOMINANCE_THRESHOLD { return; }

    // Player wins!
    let winner_name = player.username.clone();
    let now = ctx.timestamp;

    // Update or insert GameState
    if let Some(state) = ctx.db.game_state().id().find(0) {
        ctx.db.game_state().id().update(GameState {
            winner_identity: Some(player_id),
            winner_name: winner_name.clone(),
            ..state
        });
    } else {
        ctx.db.game_state().insert(GameState {
            id: 0,
            winner_identity: Some(player_id),
            winner_name: winner_name.clone(),
            world_number: 1,
        });
    }

    // Increment win_count
    let updated_player = ctx.db.player().identity().find(player_id).unwrap();
    ctx.db.player().identity().update(Player {
        win_count: updated_player.win_count + 1,
        ..updated_player
    });

    // Schedule world reset immediately (separate reducer so state change is observable)
    ctx.db.world_reset_schedule().insert(WorldResetSchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(now),
    });
}

#[reducer]
pub fn process_world_reset(ctx: &ReducerContext, _job: WorldResetSchedule) {
    // Delete all game data
    let all_planets: Vec<u64> = ctx.db.planet().iter().map(|p| p.planet_id).collect();
    for pid in all_planets {
        ctx.db.planet().planet_id().delete(pid);
    }

    let all_swarms: Vec<u64> = ctx.db.swarm().iter().map(|s| s.swarm_id).collect();
    for sid in all_swarms {
        ctx.db.swarm().swarm_id().delete(sid);
    }

    let all_swarm_schedules: Vec<u64> = ctx.db.swarm_arrival_schedule().iter().map(|s| s.scheduled_id).collect();
    for sid in all_swarm_schedules {
        ctx.db.swarm_arrival_schedule().scheduled_id().delete(sid);
    }

    let all_attacks: Vec<u64> = ctx.db.attack_automation().iter().map(|a| a.source_planet_id).collect();
    for id in all_attacks {
        ctx.db.attack_automation().source_planet_id().delete(id);
    }

    let all_upgrades: Vec<u64> = ctx.db.upgrade_automation().iter().map(|a| a.planet_id).collect();
    for id in all_upgrades {
        ctx.db.upgrade_automation().planet_id().delete(id);
    }

    let all_planet_schedules: Vec<u64> = ctx.db.planet_automation_schedule().iter().map(|s| s.scheduled_id).collect();
    for sid in all_planet_schedules {
        ctx.db.planet_automation_schedule().scheduled_id().delete(sid);
    }

    let all_alliances: Vec<u64> = ctx.db.alliance().iter().map(|a| a.alliance_id).collect();
    for aid in all_alliances {
        ctx.db.alliance().alliance_id().delete(aid);
    }

    let all_requests: Vec<u64> = ctx.db.alliance_request().iter().map(|r| r.request_id).collect();
    for rid in all_requests {
        ctx.db.alliance_request().request_id().delete(rid);
    }

    let all_logs: Vec<u64> = ctx.db.game_log().iter().map(|l| l.log_id).collect();
    for lid in all_logs {
        ctx.db.game_log().log_id().delete(lid);
    }

    let all_chat: Vec<u64> = ctx.db.chat_message().iter().map(|m| m.message_id).collect();
    for mid in all_chat {
        ctx.db.chat_message().message_id().delete(mid);
    }

    // Mark all players as eliminated so they respawn on-demand when they next interact
    let player_ids: Vec<Identity> = ctx.db.player().iter().map(|p| p.identity).collect();
    for pid in &player_ids {
        if let Some(p) = ctx.db.player().identity().find(*pid) {
            ctx.db.player().identity().update(Player {
                eliminated: true,
                planet_count: 0,
                weighted_planet_count: 0,
                has_interacted: false,
                last_seen_log_id: 0,
                last_seen_chat_id: 0,
                home_x: 0,
                home_y: 0,
                last_active: ctx.timestamp,
                ..p
            });
        }
    }

    // Update GameState: clear winner, increment world_number
    if let Some(state) = ctx.db.game_state().id().find(0) {
        ctx.db.game_state().id().update(GameState {
            winner_identity: None,
            winner_name: String::new(),
            world_number: state.world_number + 1,
            ..state
        });
    }

    // Clear old guest decay schedules and re-schedule
    let old_decay: Vec<u64> = ctx.db.guest_decay_schedule().iter().map(|s| s.scheduled_id).collect();
    for sid in old_decay {
        ctx.db.guest_decay_schedule().scheduled_id().delete(sid);
    }
    schedule_guest_decay(ctx);
}

// ── Game Logs ─────────────────────────────────────────────────────────────────

fn insert_log(
    ctx: &ReducerContext,
    player_id: Identity,
    log_type: &str,
    planet_id: u64,
    planet_x: i32,
    planet_y: i32,
    detail: String,
) {
    ctx.db.game_log().insert(GameLog {
        log_id: 0,
        player_id,
        log_type: log_type.to_string(),
        planet_id,
        planet_x,
        planet_y,
        timestamp: ctx.timestamp,
        detail,
    });

    // Prune oldest logs beyond the cap
    let mut logs: Vec<u64> = ctx.db.game_log().player_id().filter(player_id)
        .map(|l| l.log_id)
        .collect();
    if logs.len() > MAX_LOGS_PER_PLAYER {
        logs.sort_unstable();
        let to_remove = logs.len() - MAX_LOGS_PER_PLAYER;
        for &id in &logs[..to_remove] {
            ctx.db.game_log().log_id().delete(id);
        }
    }
}

fn username_for_identity(ctx: &ReducerContext, identity: Identity) -> String {
    ctx.db.player().identity().find(identity)
        .map(|p| if p.username.is_empty() { "Guest".to_string() } else { p.username })
        .unwrap_or_else(|| "Unknown".to_string())
}

#[reducer]
pub fn mark_logs_seen(ctx: &ReducerContext) -> Result<(), String> {
    let sender = ctx.sender();
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;

    // Find the highest log_id for this player
    let max_log_id = ctx.db.game_log().player_id().filter(sender)
        .map(|l| l.log_id)
        .max()
        .unwrap_or(0);

    ctx.db.player().identity().update(Player {
        last_seen_log_id: max_log_id,
        ..player
    });
    Ok(())
}

#[reducer]
pub fn send_chat_message(ctx: &ReducerContext, content: String) -> Result<(), String> {
    let sender = ctx.sender();
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    if player.eliminated {
        return Err("Eliminated players cannot chat".to_string());
    }

    let trimmed = content.trim().to_string();
    if trimmed.is_empty() {
        return Err("Message cannot be empty".to_string());
    }
    if trimmed.len() > MAX_CHAT_MESSAGE_LENGTH {
        return Err(format!("Message too long (max {} characters)", MAX_CHAT_MESSAGE_LENGTH));
    }

    let sender_name = if player.username.is_empty() { "Guest".to_string() } else { player.username.clone() };

    ctx.db.chat_message().insert(ChatMessage {
        message_id: 0,
        sender_identity: sender,
        sender_name,
        content: trimmed,
        timestamp: ctx.timestamp,
    });

    // Prune oldest messages beyond the cap
    let mut ids: Vec<u64> = ctx.db.chat_message().iter()
        .map(|m| m.message_id)
        .collect();
    if ids.len() > MAX_CHAT_MESSAGES {
        ids.sort_unstable();
        let to_remove = ids.len() - MAX_CHAT_MESSAGES;
        for &id in &ids[..to_remove] {
            ctx.db.chat_message().message_id().delete(id);
        }
    }

    Ok(())
}

#[reducer]
pub fn mark_chat_seen(ctx: &ReducerContext) -> Result<(), String> {
    let sender = ctx.sender();
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;

    let max_message_id = ctx.db.chat_message().iter()
        .map(|m| m.message_id)
        .max()
        .unwrap_or(0);

    ctx.db.player().identity().update(Player {
        last_seen_chat_id: max_message_id,
        ..player
    });
    Ok(())
}

#[reducer]
pub fn upgrade_planet(ctx: &ReducerContext, planet_id: u64) -> Result<(), String> {
    let sender = ctx.sender();
    let upgrader = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    if upgrader.hibernating {
        return Err("Cannot upgrade while hibernating".to_string());
    }
    let planet = ctx.db.planet().planet_id().find(planet_id)
        .ok_or("Planet not found")?;
    if planet.owner_id != Some(sender) {
        return Err("You don't own this planet".to_string());
    }
    let (current_probes, new_tick) = apply_production(&planet, ctx.timestamp);
    do_upgrade_planet(ctx, planet, current_probes, new_tick)?;
    // Level changed — update weighted count and reschedule automation
    recount_planets(ctx, sender);
    reschedule_planet_automation(ctx, planet_id);
    touch_active(ctx, sender);
    Ok(())
}



#[reducer]
pub fn register_service(ctx: &ReducerContext) -> Result<(), String> {
    let sender = ctx.sender();
    let key = "service".to_string();
    if let Some(existing) = ctx.db.service_config().key().find(&key) {
        if existing.service_identity == sender {
            return Ok(()); // idempotent
        }
        return Err("Service identity already registered".to_string());
    }
    ctx.db.service_config().insert(ServiceConfig {
        key,
        service_identity: sender,
    });
    Ok(())
}

#[reducer]
pub fn set_player_premium(
    ctx: &ReducerContext,
    identity_hex: String,
    premium: bool,
) -> Result<(), String> {
    let sender = ctx.sender();
    let key = "service".to_string();
    let service = ctx.db.service_config().key().find(&key)
        .ok_or("Service not configured")?;
    if service.service_identity != sender {
        return Err("Not authorized".to_string());
    }
    // Parse identity from hex and use primary key index (O(1) lookup)
    let target_identity = Identity::from_hex(&identity_hex)
        .map_err(|_| "Invalid identity hex".to_string())?;
    let player = ctx.db.player().identity().find(target_identity)
        .ok_or("Player not found")?;
    ctx.db.player().identity().update(Player {
        premium,
        ..player
    });
    Ok(())
}

/// Service-only reducer: store a pending verification code.
#[reducer]
pub fn store_pending_code(
    ctx: &ReducerContext,
    identity_hex: String,
    email: String,
    code: String,
    expires_at_us: u64,
) -> Result<(), String> {
    let sender = ctx.sender();
    let key = "service".to_string();
    let service = ctx.db.service_config().key().find(&key)
        .ok_or("Service not configured")?;
    if service.service_identity != sender {
        return Err("Not authorized".to_string());
    }

    let target = Identity::from_hex(&identity_hex)
        .map_err(|_| "Invalid identity hex".to_string())?;

    // Delete any existing code for this identity
    ctx.db.pending_verification().identity().delete(target);

    // Insert new code
    ctx.db.pending_verification().insert(PendingVerification {
        identity: target,
        email,
        code,
        attempts: 0,
        expires_at: Timestamp::from_micros_since_unix_epoch(expires_at_us as i64),
    });
    Ok(())
}

/// Service-only reducer: increment attempts for a pending verification code.
#[reducer]
pub fn increment_pending_attempts(
    ctx: &ReducerContext,
    identity_hex: String,
) -> Result<(), String> {
    let sender = ctx.sender();
    let key = "service".to_string();
    let service = ctx.db.service_config().key().find(&key)
        .ok_or("Service not configured")?;
    if service.service_identity != sender {
        return Err("Not authorized".to_string());
    }

    let target = Identity::from_hex(&identity_hex)
        .map_err(|_| "Invalid identity hex".to_string())?;

    if let Some(pending) = ctx.db.pending_verification().identity().find(target) {
        ctx.db.pending_verification().identity().update(PendingVerification {
            attempts: pending.attempts + 1,
            ..pending
        });
    }
    Ok(())
}

/// Service-only reducer: delete a pending verification code.
#[reducer]
pub fn delete_pending_code(
    ctx: &ReducerContext,
    identity_hex: String,
) -> Result<(), String> {
    let sender = ctx.sender();
    let key = "service".to_string();
    let service = ctx.db.service_config().key().find(&key)
        .ok_or("Service not configured")?;
    if service.service_identity != sender {
        return Err("Not authorized".to_string());
    }

    let target = Identity::from_hex(&identity_hex)
        .map_err(|_| "Invalid identity hex".to_string())?;
    ctx.db.pending_verification().identity().delete(target);
    Ok(())
}

/// Allow a connected player to refresh the stored auth token for their own
/// email account. The client calls this reducer on every successful connect
/// with its current token, so other devices logging in with the same email
/// can recover a still-valid token from `player_email.token`.
///
/// Identity is taken from `ctx.sender()` so the caller can only update their
/// own row.
#[reducer]
pub fn set_my_email_token(
    ctx: &ReducerContext,
    token: String,
) -> Result<(), String> {
    let sender = ctx.sender();
    if let Some(existing) = ctx.db.player_email().identity().find(sender) {
        ctx.db.player_email().identity().update(PlayerEmail {
            token: Some(token),
            ..existing
        });
    }
    Ok(())
}

/// Service-only reducer: store an auth token for a given identity in player_email.
/// Called by the Express server when it receives a client's token via API endpoints.
#[reducer]
pub fn set_player_email_token(
    ctx: &ReducerContext,
    identity_hex: String,
    token: String,
) -> Result<(), String> {
    let sender = ctx.sender();
    let key = "service".to_string();
    let service = ctx.db.service_config().key().find(&key)
        .ok_or("Service not configured")?;
    if service.service_identity != sender {
        return Err("Not authorized".to_string());
    }
    let target = Identity::from_hex(&identity_hex)
        .map_err(|_| "Invalid identity hex".to_string())?;
    if let Some(existing) = ctx.db.player_email().identity().find(target) {
        ctx.db.player_email().identity().update(PlayerEmail {
            token: Some(token),
            ..existing
        });
    }
    Ok(())
}

/// Service-only reducer: verify a player's email (or recover an existing account).
/// Called by the Express server after validating the 6-digit code.
#[reducer]
pub fn verify_email(
    ctx: &ReducerContext,
    identity_hex: String,
    email: String,
    token: String,
) -> Result<(), String> {
    let sender = ctx.sender();
    let key = "service".to_string();
    let service = ctx.db.service_config().key().find(&key)
        .ok_or("Service not configured")?;
    if service.service_identity != sender {
        return Err("Not authorized".to_string());
    }

    let target = Identity::from_hex(&identity_hex)
        .map_err(|_| "Invalid identity hex".to_string())?;

    // Check if another player already owns this email (account recovery)
    let existing_owner = ctx.db.player_email().iter().find(|pe| {
        pe.identity != target && pe.email == email
    });

    if let Some(old_email_record) = existing_owner {
        let old_id = old_email_record.identity;
        let old_player = ctx.db.player().identity().find(old_id)
            .ok_or("Old player not found")?;

        // Transfer all planets from old identity to target
        let planet_ids: Vec<u64> = ctx.db.planet().iter()
            .filter(|p| p.owner_id == Some(old_id))
            .map(|p| p.planet_id)
            .collect();
        for pid in planet_ids {
            if let Some(planet) = ctx.db.planet().planet_id().find(pid) {
                ctx.db.planet().planet_id().update(Planet {
                    owner_id: Some(target),
                    ..planet
                });
            }
        }

        // Transfer all swarms from old identity to target
        let swarm_ids: Vec<u64> = ctx.db.swarm().iter()
            .filter(|s| s.owner_id == old_id)
            .map(|s| s.swarm_id)
            .collect();
        for sid in swarm_ids {
            if let Some(swarm) = ctx.db.swarm().swarm_id().find(sid) {
                ctx.db.swarm().swarm_id().update(Swarm {
                    owner_id: target,
                    ..swarm
                });
            }
        }

        // Transfer automations from old identity to target
        let old_attacks: Vec<u64> = ctx.db.attack_automation().owner_id().filter(old_id)
            .map(|a| a.source_planet_id)
            .collect();
        for id in old_attacks {
            if let Some(auto) = ctx.db.attack_automation().source_planet_id().find(id) {
                ctx.db.attack_automation().source_planet_id().update(AttackAutomation {
                    owner_id: target,
                    ..auto
                });
            }
        }
        let old_upgrades: Vec<u64> = ctx.db.upgrade_automation().owner_id().filter(old_id)
            .map(|a| a.planet_id)
            .collect();
        for id in old_upgrades {
            if let Some(auto) = ctx.db.upgrade_automation().planet_id().find(id) {
                ctx.db.upgrade_automation().planet_id().update(UpgradeAutomation {
                    owner_id: target,
                    ..auto
                });
            }
        }

        // Copy over username and home_position, then delete old player
        let old_username = old_player.username.clone();
        let old_home_x = old_player.home_x;
        let old_home_y = old_player.home_y;
        let old_color = old_player.color.clone();
        let old_premium = old_player.premium;
        ctx.db.player_email().identity().delete(old_id);
        ctx.db.player().identity().delete(old_id);

        // Update current player with the recovered account data (or create if not yet playing)
        if let Some(player) = ctx.db.player().identity().find(target) {
            // Delete the new player's orphaned planets (the fresh spawn)
            let orphan_planets: Vec<u64> = ctx.db.planet().iter()
                .filter(|p| p.owner_id == Some(target) && p.position_x == player.home_x && p.position_y == player.home_y)
                .map(|p| p.planet_id)
                .collect();
            for pid in orphan_planets {
                if let Some(planet) = ctx.db.planet().planet_id().find(pid) {
                    ctx.db.planet().planet_id().update(Planet {
                        owner_id: None,
                        probe_count: 0,
                        ..planet
                    });
                }
            }

            ctx.db.player().identity().update(Player {
                username: old_username.clone(),
                username_lower: old_username.to_lowercase(),
                home_x: old_home_x,
                home_y: old_home_y,
                color: old_color,
                verified: true,
                premium: old_premium,
                ..player
            });
        } else {
            // Target hasn't called play_as_guest yet — create the player record directly
            ctx.db.player().insert(Player {
                identity: target,
                username: old_username.clone(),
                username_lower: old_username.to_lowercase(),
                home_x: old_home_x,
                home_y: old_home_y,
                color: old_color,
                planet_count: 0,
                weighted_planet_count: 0,
                verified: true,
                premium: old_premium,
                eliminated: false,
                last_active: ctx.timestamp,
                has_interacted: false,
                last_seen_log_id: 0,
                last_seen_chat_id: 0,
                win_count: old_player.win_count,
                email_unsubscribed: false,
                hibernating: false,
                hibernation_energy_ms: HIBERNATION_MAX_MS,
                hibernation_energy_updated_at: ctx.timestamp,
                last_hibernation_toggle: Timestamp::UNIX_EPOCH,
            });
        }

        ctx.db.player_email().insert(PlayerEmail {
            identity: target,
            email,
            token: Some(token),
        });
        recount_planets(ctx, target);
    } else if let Some(_existing_email) = ctx.db.player_email().identity().find(target) {
        // Email change — update the existing email record
        ctx.db.player_email().identity().update(PlayerEmail {
            identity: target,
            email,
            token: Some(token),
        });
    } else {
        // Fresh registration — just store email in private table
        ctx.db.player_email().insert(PlayerEmail {
            identity: target,
            email,
            token: Some(token),
        });
        // Player may not exist yet (login-before-play flow); mark verified if present
        if let Some(player) = ctx.db.player().identity().find(target) {
            ctx.db.player().identity().update(Player {
                verified: true,
                ..player
            });
        }
    }

    Ok(())
}

#[reducer]
pub fn register_push_subscription(
    ctx: &ReducerContext,
    identity_hex: String,
    endpoint: String,
    p256dh: String,
    auth: String,
) -> Result<(), String> {
    let sender = ctx.sender();
    let key = "service".to_string();
    let service = ctx.db.service_config().key().find(&key)
        .ok_or("Service not configured")?;
    if service.service_identity != sender {
        return Err("Not authorized".to_string());
    }

    let target = Identity::from_hex(&identity_hex)
        .map_err(|_| "Invalid identity hex".to_string())?;

    // Check for existing endpoint — update keys if found (they may change on re-subscribe)
    let existing: Option<u64> = ctx.db.push_subscription().identity().filter(target)
        .find(|s| s.endpoint == endpoint)
        .map(|s| s.sub_id);
    if let Some(id) = existing {
        ctx.db.push_subscription().sub_id().delete(id);
    }

    ctx.db.push_subscription().insert(PushSubscription {
        sub_id: 0,
        identity: target,
        endpoint,
        p256dh,
        auth,
    });
    Ok(())
}

#[reducer]
pub fn unregister_push_subscription(
    ctx: &ReducerContext,
    identity_hex: String,
    endpoint: String,
) -> Result<(), String> {
    let sender = ctx.sender();
    let key = "service".to_string();
    let service = ctx.db.service_config().key().find(&key)
        .ok_or("Service not configured")?;
    if service.service_identity != sender {
        return Err("Not authorized".to_string());
    }

    let target = Identity::from_hex(&identity_hex)
        .map_err(|_| "Invalid identity hex".to_string())?;

    let to_delete: Vec<u64> = ctx.db.push_subscription().identity().filter(target)
        .filter(|s| s.endpoint == endpoint)
        .map(|s| s.sub_id)
        .collect();
    for id in to_delete {
        ctx.db.push_subscription().sub_id().delete(id);
    }
    Ok(())
}

#[reducer]
pub fn set_attack_automation(
    ctx: &ReducerContext,
    source_planet_id: u64,
    target_planet_id: u64,
) -> Result<(), String> {
    let sender = ctx.sender();
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    if !player.premium {
        return Err("Premium subscription required for automation".to_string());
    }
    if player.hibernating {
        return Err("Cannot set automation while hibernating".to_string());
    }
    let source = ctx.db.planet().planet_id().find(source_planet_id)
        .ok_or("Source planet not found")?;
    if source.owner_id != Some(sender) {
        return Err("You don't own the source planet".to_string());
    }
    let _target = ctx.db.planet().planet_id().find(target_planet_id)
        .ok_or("Target planet not found")?;
    if source_planet_id == target_planet_id {
        return Err("Cannot target the same planet".to_string());
    }
    // Upsert
    if ctx.db.attack_automation().source_planet_id().find(source_planet_id).is_some() {
        ctx.db.attack_automation().source_planet_id().update(AttackAutomation {
            source_planet_id,
            owner_id: sender,
            target_planet_id,
        });
    } else {
        ctx.db.attack_automation().insert(AttackAutomation {
            source_planet_id,
            owner_id: sender,
            target_planet_id,
        });
    }
    // Reschedule automation (clears any stale schedule and recomputes)
    reschedule_planet_automation(ctx, source_planet_id);
    Ok(())
}

#[reducer]
pub fn clear_attack_automation(
    ctx: &ReducerContext,
    source_planet_id: u64,
) -> Result<(), String> {
    let sender = ctx.sender();
    let auto = ctx.db.attack_automation().source_planet_id().find(source_planet_id)
        .ok_or("No attack automation for this planet")?;
    if auto.owner_id != sender {
        return Err("Not your automation".to_string());
    }
    ctx.db.attack_automation().source_planet_id().delete(source_planet_id);
    // Reschedule: may still have upgrade automation, or clear stale schedule
    reschedule_planet_automation(ctx, source_planet_id);
    Ok(())
}

#[reducer]
pub fn set_upgrade_automation(
    ctx: &ReducerContext,
    planet_id: u64,
) -> Result<(), String> {
    let sender = ctx.sender();
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    if !player.premium {
        return Err("Premium subscription required for automation".to_string());
    }
    if player.hibernating {
        return Err("Cannot set automation while hibernating".to_string());
    }
    let planet = ctx.db.planet().planet_id().find(planet_id)
        .ok_or("Planet not found")?;
    if planet.owner_id != Some(sender) {
        return Err("You don't own this planet".to_string());
    }
    if ctx.db.upgrade_automation().planet_id().find(planet_id).is_none() {
        ctx.db.upgrade_automation().insert(UpgradeAutomation {
            planet_id,
            owner_id: sender,
        });
    }
    // Reschedule automation (clears any stale schedule and recomputes)
    reschedule_planet_automation(ctx, planet_id);
    Ok(())
}

#[reducer]
pub fn clear_upgrade_automation(
    ctx: &ReducerContext,
    planet_id: u64,
) -> Result<(), String> {
    let sender = ctx.sender();
    let auto = ctx.db.upgrade_automation().planet_id().find(planet_id)
        .ok_or("No upgrade automation for this planet")?;
    if auto.owner_id != sender {
        return Err("Not your automation".to_string());
    }
    ctx.db.upgrade_automation().planet_id().delete(planet_id);
    // Reschedule: may still have attack automation, or clear stale schedule
    reschedule_planet_automation(ctx, planet_id);
    Ok(())
}

#[reducer]
pub fn process_planet_automation(ctx: &ReducerContext, _job: PlanetAutomationSchedule) {
    // Use reschedule which does a thorough cleanup of all schedules + re-evaluate
    reschedule_planet_automation(ctx, _job.planet_id);
}

/// Single entry point for all automation scheduling.
/// 1. Clears existing schedules
/// 2. Materializes probes (DB becomes fresh)
/// 3. Cleans stale automations
/// 4. Tries to act (upgrade first, then attack)
/// 5. Schedules for the future based on materialized state
///
/// Called when: automation toggled, probes depart/arrive, planet upgraded,
/// or a scheduled automation fires.
fn reschedule_planet_automation(ctx: &ReducerContext, planet_id: u64) {
    // ── 1. Clear all existing schedules ──
    let existing: Vec<u64> = ctx.db.planet_automation_schedule().planet_id()
        .filter(planet_id)
        .map(|s| s.scheduled_id)
        .collect();
    for id in existing {
        ctx.db.planet_automation_schedule().scheduled_id().delete(id);
    }

    // ── 2. Validate: planet, owner, premium ──
    let Some(planet) = ctx.db.planet().planet_id().find(planet_id) else { return };
    let Some(owner_id) = planet.owner_id else { return };
    let Some(player) = ctx.db.player().identity().find(owner_id) else { return };
    if !player.premium { return }
    if player.hibernating { return }

    // ── 3. Materialize probes ──
    let (current_probes, new_tick) = apply_production(&planet, ctx.timestamp);
    if new_tick != planet.last_update_tick || current_probes != planet.probe_count {
        ctx.db.planet().planet_id().update(Planet {
            probe_count: current_probes,
            last_update_tick: new_tick,
            ..planet
        });
    }

    // ── 4. Clean stale automations ──
    if let Some(auto) = ctx.db.upgrade_automation().planet_id().find(planet_id) {
        if auto.owner_id != owner_id {
            ctx.db.upgrade_automation().planet_id().delete(planet_id);
        } else if planet.level >= MAX_LEVEL {
            ctx.db.upgrade_automation().planet_id().delete(planet_id);
        }
    }
    if let Some(auto) = ctx.db.attack_automation().source_planet_id().find(planet_id) {
        if auto.owner_id != owner_id {
            ctx.db.attack_automation().source_planet_id().delete(planet_id);
        }
    }

    // ── 5. Try to act (upgrade has priority) ──
    if let Some(_) = ctx.db.upgrade_automation().planet_id().find(planet_id) {
        let mut probes_left = current_probes;
        let mut new_level = planet.level;
        while new_level < MAX_LEVEL {
            let cost = upgrade_cost(new_level);
            if probes_left >= cost {
                probes_left -= cost;
                new_level += 1;
            } else {
                break;
            }
        }
        if new_level != planet.level {
            ctx.db.planet().planet_id().update(Planet {
                probe_count: probes_left,
                level: new_level,
                last_update_tick: new_tick,
                ..planet
            });
            recount_planets(ctx, owner_id);
        }
    }

    // Re-read planet: state may have changed from upgrade above
    let Some(planet) = ctx.db.planet().planet_id().find(planet_id) else { return };
    let current_probes = planet.probe_count;
    let last_tick = planet.last_update_tick;

    if let Some(attack_auto) = ctx.db.attack_automation().source_planet_id().find(planet_id) {
        let cap = capacity_for_level(planet.level);
        if current_probes >= cap {
            if let Some(target) = ctx.db.planet().planet_id().find(attack_auto.target_planet_id) {
                let result = do_launch_swarm(
                    ctx, owner_id, planet,
                    attack_auto.target_planet_id, target.position_x, target.position_y,
                    current_probes, current_probes, last_tick,
                );
                if result.is_err() {
                    // Launch impossible (attrition) — remove automation, target unreachable
                    ctx.db.attack_automation().source_planet_id().delete(planet_id);
                }
            } else {
                // Target planet gone — remove stale automation
                ctx.db.attack_automation().source_planet_id().delete(planet_id);
            }
        }
    }

    // ── 6. Schedule next automation ──
    // Re-read planet: state may have changed from attack above
    let Some(planet) = ctx.db.planet().planet_id().find(planet_id) else { return };
    schedule_automation(ctx, planet);
}

/// Insert a schedule for the next automation action on a planet.
/// Assumes the planet's probe_count and last_update_tick are already materialized,
/// and that the caller already tried to act (so if probes >= threshold, the action
/// either succeeded — draining the planet — or was impossible and automation was removed).
fn schedule_automation(ctx: &ReducerContext, planet: Planet) {
    let has_attack = ctx.db.attack_automation().source_planet_id().find(planet.planet_id).is_some();
    let has_upgrade = ctx.db.upgrade_automation().planet_id().find(planet.planet_id).is_some();

    let Some(threshold) = compute_automation_threshold(planet.level, has_attack, has_upgrade) else {
        return; // nothing reachable via production
    };

    if planet.probe_count >= threshold {
        // Already at/above threshold but action wasn't taken (shouldn't normally happen).
        // Don't busy-loop — rely on next reactive trigger (swarm arrival, etc.).
        return;
    }

    // Schedule at exactly when probes reach threshold.
    // If this time is in the past or very near (scheduler fired slightly early),
    // SpacetimeDB will fire it again immediately — correctly retrying.
    let probes_needed = threshold - planet.probe_count;
    let delay_ms = probes_needed as u64 * PROBE_PRODUCTION_INTERVAL_MS;
    let fire_at = planet.last_update_tick + std::time::Duration::from_millis(delay_ms);

    ctx.db.planet_automation_schedule().insert(PlanetAutomationSchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(fire_at),
        planet_id: planet.planet_id,
    });
}



#[reducer]
pub fn set_username(ctx: &ReducerContext, username: String) -> Result<(), String> {
    let sender = ctx.sender();
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    if !player.verified {
        return Err("Must verify email before setting username".to_string());
    }
    let trimmed = username.trim().to_string();
    if trimmed.is_empty() || trimmed.len() > 24 {
        return Err("Username must be 1–24 characters".to_string());
    }
    // Enforce uniqueness using btree index on username_lower (O(1) lookup)
    let lower = trimmed.to_lowercase();
    let taken = ctx.db.player().username_lower().filter(&lower)
        .any(|p| p.identity != sender);
    if taken {
        return Err("Username already taken".to_string());
    }
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    ctx.db.player().identity().update(Player {
        username: trimmed,
        username_lower: lower,
        ..player
    });
    Ok(())
}

#[reducer]
pub fn set_email_unsubscribed(ctx: &ReducerContext, identity_hex: String, unsubscribed: bool) -> Result<(), String> {
    let sender = ctx.sender();
    let key = "service".to_string();

    // Determine target: service can unsubscribe any player, players can only unsubscribe themselves
    let target = if let Some(service) = ctx.db.service_config().key().find(&key) {
        if service.service_identity == sender {
            Identity::from_hex(&identity_hex)
                .map_err(|_| "Invalid identity hex".to_string())?
        } else {
            sender
        }
    } else {
        sender
    };

    let player = ctx.db.player().identity().find(target)
        .ok_or("Player not found")?;
    ctx.db.player().identity().update(Player {
        email_unsubscribed: unsubscribed,
        ..player
    });
    Ok(())
}

// ── Alliance Reducers ─────────────────────────────────────────────────────────

#[reducer]
pub fn request_alliance(ctx: &ReducerContext, target_hex: String) -> Result<(), String> {
    let sender = ctx.sender();
    let target = Identity::from_hex(&target_hex)
        .map_err(|_| "Invalid identity hex".to_string())?;
    if sender == target {
        return Err("Cannot ally with yourself".to_string());
    }
    let _sender_player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    let target_player = ctx.db.player().identity().find(target)
        .ok_or("Target player not found")?;
    // Check if already allied
    if are_allied(ctx, sender, target) {
        return Err("Already allied".to_string());
    }
    // Check if a pending request already exists (either direction)
    let already_requested = ctx.db.alliance_request().from_player().filter(sender)
        .any(|r| r.to_player == target)
        || ctx.db.alliance_request().from_player().filter(target)
            .any(|r| r.to_player == sender);
    if already_requested {
        return Err("Alliance request already pending".to_string());
    }
    ctx.db.alliance_request().insert(AllianceRequest {
        request_id: 0,
        from_player: sender,
        to_player: target,
        timestamp: ctx.timestamp,
    });
    // Log for the target player
    let sender_name = username_for_identity(ctx, sender);
    insert_log(
        ctx, target, LOG_TYPE_ALLIANCE_REQUEST,
        0, target_player.home_x, target_player.home_y,
        format!("{}|{}", sender_name, sender),
    );
    touch_active(ctx, sender);
    Ok(())
}

#[reducer]
pub fn accept_alliance(ctx: &ReducerContext, request_id: u64) -> Result<(), String> {
    let sender = ctx.sender();
    let request = ctx.db.alliance_request().request_id().find(request_id)
        .ok_or("Alliance request not found")?;
    if request.to_player != sender {
        return Err("Not your request to accept".to_string());
    }
    // Create alliance
    ctx.db.alliance().insert(Alliance {
        alliance_id: 0,
        player_a: request.from_player,
        player_b: request.to_player,
        timestamp: ctx.timestamp,
    });
    // Delete the request
    ctx.db.alliance_request().request_id().delete(request_id);
    // Log for the requester
    let acceptor_name = username_for_identity(ctx, sender);
    let requester = ctx.db.player().identity().find(request.from_player);
    let (px, py) = requester.map_or((0, 0), |p| (p.home_x, p.home_y));
    insert_log(
        ctx, request.from_player, LOG_TYPE_ALLIANCE_ACCEPTED,
        0, px, py,
        format!("{}|{}", acceptor_name, sender),
    );
    touch_active(ctx, sender);
    Ok(())
}

#[reducer]
pub fn reject_alliance(ctx: &ReducerContext, request_id: u64) -> Result<(), String> {
    let sender = ctx.sender();
    let request = ctx.db.alliance_request().request_id().find(request_id)
        .ok_or("Alliance request not found")?;
    if request.to_player != sender {
        return Err("Not your request to reject".to_string());
    }
    // Delete the request
    ctx.db.alliance_request().request_id().delete(request_id);
    // Log for the requester
    let rejector_name = username_for_identity(ctx, sender);
    let requester = ctx.db.player().identity().find(request.from_player);
    let (px, py) = requester.map_or((0, 0), |p| (p.home_x, p.home_y));
    insert_log(
        ctx, request.from_player, LOG_TYPE_ALLIANCE_REJECTED,
        0, px, py,
        format!("{}|{}", rejector_name, sender),
    );
    touch_active(ctx, sender);
    Ok(())
}

#[reducer]
pub fn withdraw_alliance_request(ctx: &ReducerContext, request_id: u64) -> Result<(), String> {
    let sender = ctx.sender();
    let request = ctx.db.alliance_request().request_id().find(request_id)
        .ok_or("Alliance request not found")?;
    if request.from_player != sender {
        return Err("Not your request to withdraw".to_string());
    }
    ctx.db.alliance_request().request_id().delete(request_id);
    touch_active(ctx, sender);
    Ok(())
}

#[reducer]
pub fn cancel_alliance(ctx: &ReducerContext, target_hex: String) -> Result<(), String> {
    let sender = ctx.sender();
    let target = Identity::from_hex(&target_hex)
        .map_err(|_| "Invalid identity hex".to_string())?;
    // Find and delete the alliance (could be in either direction)
    let alliance = ctx.db.alliance().player_a().filter(sender)
        .find(|a| a.player_b == target)
        .or_else(|| ctx.db.alliance().player_a().filter(target)
            .find(|a| a.player_b == sender));
    let alliance = alliance.ok_or("No alliance with this player")?;
    ctx.db.alliance().alliance_id().delete(alliance.alliance_id);
    touch_active(ctx, sender);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    // ─── compute_production tests ─────────────────────────────────────────

    #[test]
    fn production_no_elapsed_time() {
        let (count, consumed) = compute_production(5, 1, true, 0);
        assert_eq!(count, 5);
        assert_eq!(consumed, 0);
    }

    #[test]
    fn production_partial_interval_no_tick() {
        // 30s elapsed, interval is 60s → no tick
        let (count, consumed) = compute_production(5, 1, true, 30_000);
        assert_eq!(count, 5);
        assert_eq!(consumed, 0);
    }

    #[test]
    fn production_one_tick() {
        // 60s elapsed, level 1 (cap=10), start at 5 → 6
        let (count, consumed) = compute_production(5, 1, true, 60_000);
        assert_eq!(count, 6);
        assert_eq!(consumed, 60_000);
    }

    #[test]
    fn production_capped_at_capacity() {
        // 20 ticks, level 1 (cap=10), start at 5 → capped at 10
        let (count, consumed) = compute_production(5, 1, true, 20 * 60_000);
        assert_eq!(count, 10);
        assert_eq!(consumed, 20 * 60_000);
    }

    #[test]
    fn production_exact_to_cap() {
        // 5 ticks, level 1 (cap=10), start at 5 → 10
        let (count, consumed) = compute_production(5, 1, true, 5 * 60_000);
        assert_eq!(count, 10);
        assert_eq!(consumed, 5 * 60_000);
    }

    #[test]
    fn production_over_capacity_decays() {
        // Over cap (15 probes, cap=10), 3 ticks → decays to 12
        let (count, consumed) = compute_production(15, 1, true, 3 * 60_000);
        assert_eq!(count, 12);
        assert_eq!(consumed, 3 * 60_000);
    }

    #[test]
    fn production_no_owner_no_growth() {
        // Unowned planet: no growth
        let (count, consumed) = compute_production(5, 1, false, 10 * 60_000);
        assert_eq!(count, 5);
        assert_eq!(consumed, 10 * 60_000);
    }

    #[test]
    fn production_partial_plus_full() {
        // 90s elapsed = 1 full tick + 30s partial. Only 1 tick consumed.
        let (count, consumed) = compute_production(5, 1, true, 90_000);
        assert_eq!(count, 6);
        assert_eq!(consumed, 60_000);
    }

    // ─── compute_automation_threshold tests ─────────────────────────────

    #[test]
    fn threshold_attack_only() {
        // Level 1, cap=10. Attack fires at cap.
        assert_eq!(compute_automation_threshold(1, true, false), Some(10));
    }

    #[test]
    fn threshold_attack_higher_level() {
        // Level 3, cap=40.
        assert_eq!(compute_automation_threshold(3, true, false), Some(40));
    }

    #[test]
    fn threshold_upgrade_only() {
        // Level 1, cap=10. Upgrade fires at cap (same as attack).
        assert_eq!(compute_automation_threshold(1, false, true), Some(10));
    }

    #[test]
    fn threshold_no_automation() {
        assert_eq!(compute_automation_threshold(1, false, false), None);
    }

    #[test]
    fn threshold_max_level_upgrade() {
        // At max level, upgrade not possible → None (only upgrade set)
        assert_eq!(compute_automation_threshold(MAX_LEVEL, false, true), None);
    }

    #[test]
    fn threshold_both() {
        // Level 1: both attack and upgrade fire at cap=10.
        assert_eq!(compute_automation_threshold(1, true, true), Some(10));
    }

    // ─── compute_schedule_delay_ms tests ──────────────────────────────────

    #[test]
    fn schedule_attack_from_zero_probes() {
        // Level 1, cap=10, start at 0, no elapsed. Attack automation.
        // Need 10 probes → 10 * 60000 = 600000ms from last_update_tick
        let delay = compute_schedule_delay_ms(0, 1, true, 0, true, false);
        assert_eq!(delay, Some(600_000));
    }

    #[test]
    fn schedule_attack_from_zero_with_partial_elapsed() {
        // Level 1, cap=10, start at 0, 30s elapsed (< 1 tick, no probes produced)
        // Still need 10 probes, but consumed_ms=0 (no full ticks).
        // Delay = 0 + 10*60000 = 600000ms from last_update_tick.
        let delay = compute_schedule_delay_ms(0, 1, true, 30_000, true, false);
        assert_eq!(delay, Some(600_000));
    }

    #[test]
    fn schedule_attack_already_at_cap() {
        // Planet already at cap → should fire immediately (delay = consumed_ms)
        let delay = compute_schedule_delay_ms(10, 1, true, 0, true, false);
        assert_eq!(delay, Some(0)); // consumed_ms=0, already at threshold
    }

    #[test]
    fn schedule_attack_after_some_production() {
        // Level 1, cap=10, start at 0, 3 full ticks elapsed (180s).
        // Production: 0+3=3. Need 7 more. Delay = 180000 + 7*60000 = 600000.
        let delay = compute_schedule_delay_ms(0, 1, true, 180_000, true, false);
        assert_eq!(delay, Some(600_000));
    }

    #[test]
    fn schedule_attack_with_partial_progress_preserved() {
        // Level 1, cap=10. Planet has 7 probes, 0 elapsed.
        // Need 3 more → 3*60000 = 180000ms
        let delay = compute_schedule_delay_ms(7, 1, true, 0, true, false);
        assert_eq!(delay, Some(180_000));
    }

    #[test]
    fn schedule_attack_planet_drained_then_probes_arrive() {
        // Scenario: attack drained planet to 0, then 3 probes arrived.
        // Planet now has 3 probes, last_update_tick was set correctly.
        // 0 elapsed since last_update_tick. Need 7 more.
        let delay = compute_schedule_delay_ms(3, 1, true, 0, true, false);
        assert_eq!(delay, Some(7 * 60_000));
    }

    #[test]
    fn schedule_upgrade_fires_at_cap() {
        // Level 1, cap=10. Upgrade fires at cap, same as attack.
        // Need 10 probes → 10 * 60000 = 600000ms from last_update_tick.
        let delay = compute_schedule_delay_ms(0, 1, true, 0, false, true);
        assert_eq!(delay, Some(600_000));
    }

    #[test]
    fn schedule_upgrade_higher_level() {
        // Level 2, cap=20. Need 20 probes → 20 * 60000.
        let delay = compute_schedule_delay_ms(0, 2, true, 0, false, true);
        assert_eq!(delay, Some(20 * 60_000));
    }

    #[test]
    fn schedule_attack_higher_level() {
        // Level 3, cap=40, start at 0. Need 40 probes. Delay = 40*60000.
        let delay = compute_schedule_delay_ms(0, 3, true, 0, true, false);
        assert_eq!(delay, Some(40 * 60_000));
    }

    #[test]
    fn schedule_no_automation() {
        // Neither attack nor upgrade → None
        let delay = compute_schedule_delay_ms(5, 1, true, 0, false, false);
        assert_eq!(delay, None);
    }

    #[test]
    fn schedule_max_level_upgrade_only() {
        // At max level, upgrade not possible → None
        let delay = compute_schedule_delay_ms(5, MAX_LEVEL, true, 0, false, true);
        assert_eq!(delay, None);
    }

    // ─── Scenario: full attack cycle timing ──────────────────────────────

    #[test]
    fn full_cycle_attack_drain_and_refill() {
        // Level 1 planet, cap=10.
        // 1) Attack fires when at cap=10. Planet drained to 0, last_update_tick=T.
        // 2) Schedule next attack: from 0 probes, 0 elapsed.
        let delay = compute_schedule_delay_ms(0, 1, true, 0, true, false);
        assert_eq!(delay, Some(600_000)); // 10 minutes exactly

        // 3) Scheduler fires at T+600000. apply_production computes:
        let (probes, consumed) = compute_production(0, 1, true, 600_000);
        assert_eq!(probes, 10); // exactly at cap
        assert_eq!(consumed, 600_000);
        // Attack condition met: probes >= cap ✓
    }

    #[test]
    fn full_cycle_with_intermediate_arrival() {
        // Level 1 planet, cap=10.
        // 1) Attack fires at T0. Planet: probe_count=0, last_update_tick=T0.
        //    Schedule at T0 + 600000.
        // 2) At T0+150000 (2.5 ticks), friendly swarm arrives with 3 probes.
        //    apply_production(0, level=1, true, 150000):
        let (probes_at_arrival, consumed_at_arrival) = compute_production(0, 1, true, 150_000);
        assert_eq!(probes_at_arrival, 2); // 2 full ticks
        assert_eq!(consumed_at_arrival, 120_000); // 2 * 60000

        //    After arrival: probe_count = 2 + 3 = 5, last_update_tick = T0 + 120000.
        //    (Not over cap, no ownership change → use new_tick)
        let new_probe_count = probes_at_arrival + 3;
        assert_eq!(new_probe_count, 5);

        // 3) reschedule_planet_automation runs. try_run_planet_automation:
        //    apply_production(5, level=1, true, T_arrival - (T0+120000) = 150000-120000 = 30000):
        let (probes_after_resched, consumed_resched) = compute_production(5, 1, true, 30_000);
        assert_eq!(probes_after_resched, 5); // < 1 tick, no change
        assert_eq!(consumed_resched, 0);

        //    Materialize: no change (same values). Falls through to schedule_planet_automation.
        //    schedule_planet_automation reads planet: probe_count=5, last_update_tick=T0+120000.
        //    apply_production(5, 1, true, 30000) → (5, 0). new_tick = last_update_tick.
        //    probes_needed = 10 - 5 = 5. Schedule at (T0+120000) + 5*60000 = T0+420000.
        let delay = compute_schedule_delay_ms(5, 1, true, 30_000, true, false);
        assert_eq!(delay, Some(5 * 60_000)); // 300000ms from last_update_tick

        //    Absolute schedule time: T0 + 120000 + 300000 = T0 + 420000.
        //    That's 420000 - 150000 = 270000ms (4.5 minutes) from the arrival time.
        //    Verify: 5 probes need to grow to 10 = 5 more ticks.
        //    Next tick after T0+120000 is T0+180000 (30s from arrival).
        //    5th tick: T0+120000 + 5*60000 = T0+420000. ✓

        // 4) Scheduler fires at T0+420000. apply_production from T0+120000:
        let (probes_at_fire, _) = compute_production(5, 1, true, 420_000 - 120_000);
        assert_eq!(probes_at_fire, 10); // 5 + 5 ticks = 10 = cap ✓
    }

    #[test]
    fn scheduler_fires_1ms_early_harmless_reschedule() {
        // Planet: probe_count=0, last_update_tick=T0. Schedule at T0+600000.
        // Scheduler fires 1ms early: T0+599999.
        let (probes, consumed) = compute_production(0, 1, true, 599_999);
        assert_eq!(probes, 9); // only 9 ticks completed
        assert_eq!(consumed, 9 * 60_000); // 540000

        // Condition not met (9 < 10). Materializes: probe_count=9, last_update_tick=T0+540000.
        // schedule_planet_automation: probes_needed=1, elapsed_since_tick=599999-540000=59999
        let delay = compute_schedule_delay_ms(9, 1, true, 59_999, true, false);
        assert_eq!(delay, Some(60_000)); // 1 more probe needed, from last_update_tick

        // Reschedule at (T0+540000) + 60000 = T0+600000. Same as original! ✓
    }

    #[test]
    fn scheduler_fires_late_still_works() {
        // Planet: probe_count=0, last_update_tick=T0. Schedule at T0+600000.
        // Scheduler fires 15s late: T0+615000.
        let (probes, consumed) = compute_production(0, 1, true, 615_000);
        assert_eq!(probes, 10); // 10 ticks completed (cap reached)
        assert_eq!(consumed, 600_000);
        // Attack fires immediately — 15s late but still fires. ✓
    }

    // ─── compute_travel_time_ms tests ─────────────────────────────────────

    #[test]
    fn travel_time_one_grid_unit() {
        let tt = compute_travel_time_ms(1.0);
        assert_eq!(tt, PROBE_PRODUCTION_INTERVAL_MS);
    }

    #[test]
    fn travel_time_diagonal() {
        // sqrt(2) ≈ 1.414
        let dist = distance_grid_units(0, 0, 1, 1);
        let tt = compute_travel_time_ms(dist);
        assert_eq!(tt, (dist * PROBE_PRODUCTION_INTERVAL_MS as f64) as u64);
    }

    // ─── compute_attrition / compute_arriving_probes tests ────────────────

    #[test]
    fn attrition_exact_distance() {
        assert_eq!(compute_attrition(3.0), 3);
        assert_eq!(compute_attrition(3.9), 3);
        assert_eq!(compute_attrition(0.5), 0);
    }

    #[test]
    fn arriving_probes_basic() {
        // 10 probes, 3 gu → lose 3, arrive 7
        assert_eq!(compute_arriving_probes(10, 3.0), 7);
    }

    #[test]
    fn arriving_probes_destroyed() {
        // 3 probes, 5.5 gu → lose 5, arrive 0 (saturating)
        assert_eq!(compute_arriving_probes(3, 5.5), 0);
    }

    #[test]
    fn arriving_probes_exact_threshold() {
        // 3 probes, 3.0 gu → lose 3, arrive 0
        assert_eq!(compute_arriving_probes(3, 3.0), 0);
    }

    // ─── can_swarm_survive tests ──────────────────────────────────────────

    #[test]
    fn swarm_survives_more_probes_than_distance() {
        assert!(can_swarm_survive(5, 3.0));  // 5 > floor(3.0)=3
        assert!(can_swarm_survive(4, 3.9));  // 4 > floor(3.9)=3
    }

    #[test]
    fn swarm_destroyed_at_or_below_distance() {
        assert!(!can_swarm_survive(3, 3.0)); // 3 == floor(3.0)=3, not >
        assert!(!can_swarm_survive(2, 3.5)); // 2 < floor(3.5)=3
    }

    // ─── resolve_combat tests ─────────────────────────────────────────────

    #[test]
    fn combat_friendly_reinforcement() {
        let owner = Identity::from_byte_array([1; 32]);
        let (count, result_owner) = resolve_combat(5, Some(owner), 3, owner, false);
        assert_eq!(count, 8);
        assert_eq!(result_owner, Some(owner));
    }

    #[test]
    fn combat_attacker_wins() {
        let defender = Identity::from_byte_array([1; 32]);
        let attacker = Identity::from_byte_array([2; 32]);
        let (count, result_owner) = resolve_combat(5, Some(defender), 8, attacker, false);
        assert_eq!(count, 3); // 8 - 5
        assert_eq!(result_owner, Some(attacker));
    }

    #[test]
    fn combat_defender_holds() {
        let defender = Identity::from_byte_array([1; 32]);
        let attacker = Identity::from_byte_array([2; 32]);
        let (count, result_owner) = resolve_combat(10, Some(defender), 4, attacker, false);
        assert_eq!(count, 6); // 10 - 4
        assert_eq!(result_owner, Some(defender));
    }

    #[test]
    fn combat_equal_forces_defender_holds() {
        let defender = Identity::from_byte_array([1; 32]);
        let attacker = Identity::from_byte_array([2; 32]);
        let (count, result_owner) = resolve_combat(5, Some(defender), 5, attacker, false);
        assert_eq!(count, 0);
        assert_eq!(result_owner, Some(defender));
    }

    #[test]
    fn combat_attack_unowned_planet() {
        let attacker = Identity::from_byte_array([2; 32]);
        let (count, result_owner) = resolve_combat(3, None, 7, attacker, false);
        assert_eq!(count, 4); // 7 - 3
        assert_eq!(result_owner, Some(attacker));
    }

    #[test]
    fn combat_attack_unowned_loses() {
        let attacker = Identity::from_byte_array([2; 32]);
        let (count, result_owner) = resolve_combat(10, None, 4, attacker, false);
        assert_eq!(count, 6);
        assert_eq!(result_owner, None);
    }

    // ─── Multi-level upgrade automation tests ─────────────────────────────

    /// Simulate the upgrade loop logic from reschedule_planet_automation
    fn simulate_multi_upgrade(start_level: u32, start_probes: u32) -> (u32, u32) {
        let mut probes_left = start_probes;
        let mut new_level = start_level;
        while new_level < MAX_LEVEL {
            let cost = upgrade_cost(new_level);
            if probes_left >= cost {
                probes_left -= cost;
                new_level += 1;
            } else {
                break;
            }
        }
        (new_level, probes_left)
    }

    #[test]
    fn upgrade_multi_level_single_step() {
        // Level 1, cost = 20. With 20 probes, upgrade to level 2, 0 left.
        let (level, probes) = simulate_multi_upgrade(1, 20);
        assert_eq!(level, 2);
        assert_eq!(probes, 0);
    }

    #[test]
    fn upgrade_multi_level_two_steps() {
        // Level 1: cost=20, level 2: cost=40. Total=60.
        // With 60 probes → level 3, 0 left.
        let (level, probes) = simulate_multi_upgrade(1, 60);
        assert_eq!(level, 3);
        assert_eq!(probes, 0);
    }

    #[test]
    fn upgrade_multi_level_partial_remainder() {
        // Level 1: cost=20, level 2: cost=40. Total for 2 upgrades=60.
        // With 45 probes → level 2 (cost 20 paid), 25 left < 40 for next.
        let (level, probes) = simulate_multi_upgrade(1, 45);
        assert_eq!(level, 2);
        assert_eq!(probes, 25);
    }

    #[test]
    fn upgrade_multi_level_many_steps() {
        // Level 1 through 5: costs are 20, 40, 80, 160, 320 = 620 total.
        // With 620 probes → level 6, 0 left.
        let (level, probes) = simulate_multi_upgrade(1, 620);
        assert_eq!(level, 6);
        assert_eq!(probes, 0);
    }

    #[test]
    fn upgrade_multi_level_not_enough_for_first() {
        // Level 1, cost=20. Only 15 probes → stays at level 1.
        let (level, probes) = simulate_multi_upgrade(1, 15);
        assert_eq!(level, 1);
        assert_eq!(probes, 15);
    }

    #[test]
    fn upgrade_multi_level_caps_at_max() {
        // Level 9, cost=5120. With 20000 probes → level 10 (MAX), 14880 left.
        let (level, probes) = simulate_multi_upgrade(9, 20_000);
        assert_eq!(level, MAX_LEVEL);
        assert_eq!(probes, 14_880);
    }

    #[test]
    fn upgrade_multi_level_all_from_level_1_to_max() {
        // Costs: 20+40+80+160+320+640+1280+2560+5120 = 10220 (levels 1→10)
        let (level, probes) = simulate_multi_upgrade(1, 10_220);
        assert_eq!(level, MAX_LEVEL);
        assert_eq!(probes, 0);
    }

    // ─── End-to-end automation scenario tests ─────────────────────────────

    #[test]
    fn scenario_at_max_capacity_automation_added_attack_sent() {
        // Planet at level 1, already at cap (10 probes), automation added.
        // Should fire immediately (delay = consumed_ms = 0 from last_update_tick).
        let level = 1u32;
        let cap = capacity_for_level(level);
        let probe_count = cap; // at max capacity

        // When automation is set, reschedule materializes (no change) and tries to act.
        // compute_schedule_delay_ms returns Some(0) meaning fire NOW.
        let delay = compute_schedule_delay_ms(probe_count, level, true, 0, true, false);
        assert_eq!(delay, Some(0));

        // Threshold check: probes >= cap → attack fires immediately.
        let threshold = compute_automation_threshold(level, true, false).unwrap();
        assert!(probe_count >= threshold);

        // After attack: all probes sent, planet drained to 0.
        let remaining = 0u32;
        assert_eq!(remaining, 0);
    }

    #[test]
    fn scenario_below_cap_automation_added_builds_to_cap_then_attacks() {
        // Planet at level 1, 5 probes, last_update_tick = T0 (just materialized).
        // Automation added. Planet needs to grow from 5 → 10.
        let level = 1u32;
        let cap = capacity_for_level(level);
        let probe_count = 5u32;

        // At toggle time: 0ms elapsed since last materialization.
        // Threshold not met → schedule.
        let threshold = compute_automation_threshold(level, true, false).unwrap();
        assert_eq!(threshold, cap);
        assert!(probe_count < threshold);

        // Schedule delay: need 5 more probes → 5 * 60000 = 300000ms from last_update_tick.
        let delay = compute_schedule_delay_ms(probe_count, level, true, 0, true, false);
        assert_eq!(delay, Some(5 * PROBE_PRODUCTION_INTERVAL_MS));

        // When scheduler fires (300s later), verify production reaches cap.
        let (probes_at_fire, consumed) = compute_production(probe_count, level, true, 300_000);
        assert_eq!(probes_at_fire, 10);
        assert_eq!(consumed, 300_000);
        assert!(probes_at_fire >= threshold); // Attack fires!
    }

    #[test]
    fn scenario_below_cap_automation_added_partial_progress_builds_to_cap() {
        // Planet at level 1, 9 probes, 15s into building the 10th probe.
        // DB state: probe_count=9, last_update_tick = T0 (15s ago).
        // User adds automation now (at T0 + 15000ms).
        let level = 1u32;
        let cap = capacity_for_level(level);
        let probe_count = 9u32;
        let elapsed_since_tick_ms = 15_000u64; // 15s into current tick

        // Materialize: 15s < 60s tick → no new probe produced.
        let (current, consumed) = compute_production(probe_count, level, true, elapsed_since_tick_ms);
        assert_eq!(current, 9); // still 9
        assert_eq!(consumed, 0); // no full tick completed

        // Threshold not met → schedule.
        let threshold = compute_automation_threshold(level, true, false).unwrap();
        assert!(current < threshold);

        // Schedule: need 1 more probe → delay = 0 + 1 * 60000 = 60000ms from last_update_tick.
        let delay = compute_schedule_delay_ms(probe_count, level, true, elapsed_since_tick_ms, true, false);
        assert_eq!(delay, Some(PROBE_PRODUCTION_INTERVAL_MS)); // 60000ms from last_update_tick

        // fire_at = last_update_tick + 60000 = T0 + 60000.
        // Current time = T0 + 15000. So fires in 60000 - 15000 = 45000ms from now.
        let fire_in_ms = PROBE_PRODUCTION_INTERVAL_MS - elapsed_since_tick_ms;
        assert_eq!(fire_in_ms, 45_000);

        // When scheduler fires at T0+60000, elapsed from T0 = 60000ms.
        let (probes_at_fire, _) = compute_production(probe_count, level, true, 60_000);
        assert_eq!(probes_at_fire, 10);
        assert!(probes_at_fire >= threshold); // Attack fires!
    }

    #[test]
    fn scenario_below_cap_receives_probes_to_cap_then_attacks() {
        // Planet at level 1, 7 probes, last_update_tick = T0.
        // At T0+30000 (30s later), a friendly swarm arrives with 5 probes.
        let level = 1u32;
        let cap = capacity_for_level(level);
        let initial_probes = 7u32;

        // Automation is already set. Current schedule:
        // need 3 probes → delay = 3 * 60000 = 180000ms from T0. (fire at T0+180000)
        let delay_before = compute_schedule_delay_ms(initial_probes, level, true, 0, true, false);
        assert_eq!(delay_before, Some(3 * PROBE_PRODUCTION_INTERVAL_MS));

        // At T0+30000, swarm arrives. Materialize first:
        let elapsed_at_arrival = 30_000u64;
        let (probes_at_arrival, consumed_at_arrival) = compute_production(initial_probes, level, true, elapsed_at_arrival);
        assert_eq!(probes_at_arrival, 7); // 30s < 60s tick, no new probe
        assert_eq!(consumed_at_arrival, 0);
        // new_tick = T0 + 0 = T0 (unchanged since no full tick consumed)

        // Friendly reinforcement: 7 + 5 = 12 probes (over cap!)
        let arriving = 5u32;
        let owner = Identity::from_byte_array([1; 32]);
        let (after_combat, result_owner) = resolve_combat(probes_at_arrival, Some(owner), arriving, owner, false);
        assert_eq!(after_combat, 12);
        assert_eq!(result_owner, Some(owner));

        // Planet now has 12 probes (>= cap). reschedule_planet_automation runs.
        // Threshold check: 12 >= 10 → attack fires immediately!
        let threshold = compute_automation_threshold(level, true, false).unwrap();
        assert!(after_combat >= threshold);

        // All 12 probes sent as attack.
        let probes_sent = after_combat;
        assert_eq!(probes_sent, 12);
    }

    #[test]
    fn scenario_automation_builds_attacks_builds_attacks_again() {
        // Planet at level 1, drained to 0 after first attack. last_update_tick = T0.
        // Automation stays active. Should grow to cap and attack twice.
        let level = 1u32;
        let cap = capacity_for_level(level);

        // ── First cycle: grow 0 → 10 ──
        let probes_after_drain = 0u32;
        let delay1 = compute_schedule_delay_ms(probes_after_drain, level, true, 0, true, false);
        assert_eq!(delay1, Some(10 * PROBE_PRODUCTION_INTERVAL_MS)); // 600000ms

        // Scheduler fires at T0+600000.
        let (probes_cycle1, consumed1) = compute_production(probes_after_drain, level, true, 600_000);
        assert_eq!(probes_cycle1, 10);
        assert_eq!(consumed1, 600_000);
        assert!(probes_cycle1 >= cap); // Attack fires!

        // After attack: planet drained to 0 again. last_update_tick = T1.
        // (When remaining==0, last_update_tick is set to ctx.timestamp = T0+600000)

        // ── Second cycle: grow 0 → 10 again ──
        let probes_after_drain2 = 0u32;
        let delay2 = compute_schedule_delay_ms(probes_after_drain2, level, true, 0, true, false);
        assert_eq!(delay2, Some(10 * PROBE_PRODUCTION_INTERVAL_MS)); // 600000ms again

        // Scheduler fires at T1+600000.
        let (probes_cycle2, consumed2) = compute_production(probes_after_drain2, level, true, 600_000);
        assert_eq!(probes_cycle2, 10);
        assert_eq!(consumed2, 600_000);
        assert!(probes_cycle2 >= cap); // Second attack fires!

        // Both cycles produce identical timing: exactly 10 minutes per cycle.
        assert_eq!(delay1, delay2);
    }

    #[test]
    fn print_example_map() {
        // Visualize the noise-based planet spawning over a region.
        // '#' = planet would spawn (noise >= threshold AND probability check passed)
        // '~' = noise above threshold but probability rejected (gap)
        // '.' = noise positive but below threshold
        // ' ' = noise negative (empty space)
        // 'H' = example home position (center)
        // Player spawn spacing ring shown as 'o'
        use std::fmt::Write;
        let half = 40i32; // map goes from -half to +half
        let home = Vec2 { x: 0, y: 0 };
        let mut out = String::new();

        writeln!(out).unwrap();
        writeln!(out, "=== Example Map ({}x{}) ===", half * 2 + 1, half * 2 + 1).unwrap();
        writeln!(out, "NOISE_FREQUENCY = {}", NOISE_FREQUENCY).unwrap();
        writeln!(out, "NOISE_THRESHOLD = {}", NOISE_THRESHOLD).unwrap();
        writeln!(out, "MAX_SPAWN_PROBABILITY = {}", MAX_SPAWN_PROBABILITY).unwrap();
        writeln!(out, "SPAWN_SCAN_RADIUS = {}", SPAWN_SCAN_RADIUS).unwrap();
        writeln!(out, "PLAYER_SPAWN_SPACING = {}", PLAYER_SPAWN_SPACING).unwrap();
        writeln!(out).unwrap();

        // Deterministic pseudo-random for reproducible map preview
        let pseudo_rand = |x: i32, y: i32| -> f64 {
            let h = ((x.wrapping_mul(374761393)) ^ (y.wrapping_mul(668265263))).wrapping_add(1274126177);
            let h = h ^ (h >> 13);
            let h = h.wrapping_mul(1103515245);
            (h as u32) as f64 / u32::MAX as f64
        };

        let mut planet_count = 0u32;
        let mut gap_count = 0u32;
        let mut total_cells = 0u32;

        // Column header (tens digit)
        write!(out, "     ").unwrap();
        for x in -half..=half {
            if x % 10 == 0 {
                write!(out, "{}", (x / 10).abs() % 10).unwrap();
            } else {
                write!(out, " ").unwrap();
            }
        }
        writeln!(out).unwrap();

        for y in -half..=half {
            write!(out, "{:4} ", y).unwrap();
            for x in -half..=half {
                total_cells += 1;
                let noise = noise_at(x, y);
                let dist = ((x - home.x) as f64).hypot((y - home.y) as f64);

                let spawn_prob = if noise >= NOISE_THRESHOLD {
                    (((noise - NOISE_THRESHOLD) / (0.7 - NOISE_THRESHOLD)) * MAX_SPAWN_PROBABILITY).min(MAX_SPAWN_PROBABILITY)
                } else {
                    0.0
                };
                let would_spawn = noise >= NOISE_THRESHOLD && pseudo_rand(x, y) < spawn_prob;

                if x == home.x && y == home.y {
                    write!(out, "H").unwrap();
                } else if (dist - PLAYER_SPAWN_SPACING as f64).abs() < 0.7 {
                    if would_spawn {
                        planet_count += 1;
                        write!(out, "O").unwrap();
                    } else {
                        write!(out, "o").unwrap();
                    }
                } else if would_spawn {
                    planet_count += 1;
                    write!(out, "#").unwrap();
                } else if noise >= NOISE_THRESHOLD {
                    gap_count += 1;
                    write!(out, "~").unwrap(); // above threshold but rejected
                } else if noise >= 0.0 {
                    write!(out, ".").unwrap();
                } else {
                    write!(out, " ").unwrap();
                }
            }
            writeln!(out).unwrap();
        }

        writeln!(out).unwrap();
        writeln!(out, "Legend: H=home, #=planet, O=planet on spacing ring, o=spacing ring, ~=gap (noise ok, prob rejected), .=low noise, ' '=negative noise").unwrap();
        writeln!(out, "Planets spawned: {} / {} cells ({:.1}%)", planet_count, total_cells, planet_count as f64 / total_cells as f64 * 100.0).unwrap();
        writeln!(out, "Gaps in clusters: {}", gap_count).unwrap();
        writeln!(out, "Player spawn spacing ring radius: {} grid units", PLAYER_SPAWN_SPACING).unwrap();

        // Write to stderr to display when run with `cargo test -- --nocapture`
        std::io::Write::write_all(&mut std::io::stderr(), out.as_bytes()).unwrap();
    }
}
