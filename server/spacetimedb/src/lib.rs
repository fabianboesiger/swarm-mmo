use std::collections::{HashMap, HashSet};
use spacetimedb::rand::Rng;
use spacetimedb::{reducer, table, Identity, ReducerContext, ScheduleAt, SpacetimeType, Table, TimeDuration, Timestamp};

#[derive(SpacetimeType, Clone, Debug, PartialEq)]
pub struct Vec2 {
    pub x: i32,
    pub y: i32,
}

const PROBE_PRODUCTION_INTERVAL_MS: u64 = balance::PROBE_PRODUCTION_INTERVAL_MS;
const MAX_LEVEL: u32 = balance::MAX_LEVEL;
/// Ordinary probes consumed per super-probe when a planet swarm attacks a sun.
/// Conversion happens on arrival; any sub-`SUPERPROBE_COST` remainder is lost.
const SUPERPROBE_COST: u32 = balance::SUPERPROBE_COST;
/// Super-probe garrison at which an automated sun relaunches at its target.
const SUN_ATTACK_AUTO_THRESHOLD: u32 = balance::SUN_ATTACK_AUTO_THRESHOLD;
const SUN_SMALL_SEND_THRESHOLD: u32 = balance::SUN_SMALL_SEND_THRESHOLD;
/// Default probe count at which planet attack-automation fires (it then sends
/// everything). Players may override this per-automation within
/// `[ATTACK_AUTOMATION_THRESHOLD_MIN, ATTACK_AUTOMATION_THRESHOLD_MAX]`. Mirrors the
/// `AttackAutomation::threshold` default; now only referenced from tests that
/// exercise the default-threshold behavior.
#[allow(dead_code)]
const ATTACK_AUTOMATION_THRESHOLD: u32 = balance::ATTACK_AUTOMATION_THRESHOLD;
const ATTACK_AUTOMATION_THRESHOLD_MIN: u32 = balance::ATTACK_AUTOMATION_THRESHOLD_MIN;
const ATTACK_AUTOMATION_THRESHOLD_MAX: u32 = balance::ATTACK_AUTOMATION_THRESHOLD_MAX;
/// Threshold range for the "tiered" attack automations whose payload converts 100:1
/// into the next unit on arrival — planet→sun (probes → super-probes) and sun→black-hole
/// (super-probes → megaprobes). The floor is one full conversion (anything less arrives
/// as zero and is wasted); the ceiling is 100 of the next tier.
const TIERED_ATTACK_AUTOMATION_THRESHOLD_MIN: u32 = balance::TIERED_ATTACK_AUTOMATION_THRESHOLD_MIN;
const TIERED_ATTACK_AUTOMATION_THRESHOLD_MAX: u32 = balance::TIERED_ATTACK_AUTOMATION_THRESHOLD_MAX;
/// The shortest gap allowed between two firings of the same attack automation (a planet
/// relay or a sun relay). Bounds a burst of arrivals from chain-firing one faster than its
/// own threshold implies — a planet's level floor already bounds its steady-state rate,
/// this bounds a burst; a sun relay has no production rate to bound a burst against at
/// all, so this is its only floor. Upgrade automation has no such gap: its cost already
/// grows faster (as `level²`) than production does (linear in level).
const AUTOMATION_MIN_FIRE_INTERVAL_MS: u64 = balance::AUTOMATION_MIN_FIRE_INTERVAL_MS;
/// Super-probes consumed per megaprobe when a sun swarm attacks a black hole.
/// Conversion happens on arrival; any sub-`MEGAPROBE_COST` remainder is lost.
const MEGAPROBE_COST: u32 = balance::MEGAPROBE_COST;
/// Megaprobe garrison the black hole's owner needs before they may collapse it.
/// Mirrored client-side as `BLACK_HOLE_COLLAPSE_THRESHOLD` in client/src/constants.ts.
const BLACK_HOLE_COLLAPSE_THRESHOLD: u32 = balance::BLACK_HOLE_COLLAPSE_THRESHOLD;
/// Percent of a galaxy's suns the collapser (or a clan ally) must hold before its black
/// hole may be collapsed. 100 = every single sun; lower values make it a supermajority
/// rule (the requirement always rounds UP — see `required_friendly_suns_at_pct`).
/// Unowned/neutral suns never count as held.
///
/// This is what makes a collapse a *self*-collapse: you cannot destroy a galaxy you have
/// not already conquered, so there is no way to farm prestige off someone else's galaxy
/// from the safety of your own. It is an integer percent rather than an `f64` so the
/// TypeScript mirror reproduces it exactly.
///
/// Watch this after deploy: if live data shows the win never fires because a single
/// enemy or forgotten neutral sun always blocks it, lowering this to ~90 is the
/// one-constant fix. Mirrored as `COLLAPSE_SUN_CONTROL_PCT` in client/src/constants.ts.
const COLLAPSE_SUN_CONTROL_PCT: u32 = balance::COLLAPSE_SUN_CONTROL_PCT;
/// What each body is worth when measuring how claimed a galaxy is (`owned_fraction_of`), which
/// sets spawn occupancy (`GALAXY_OCCUPANCY_FULL`, `GALAXY_PREP_THRESHOLD`). A galaxy holds
/// ~7'250 planets, ~150 suns and exactly one black hole, so at these weights the black hole
/// alone is ~82% of a galaxy, the suns ~12% and every planet together ~6%.
///
/// That concentration is why the spawn caps sit so low. The spawn ring holds no black hole and
/// about a fifth of the bodies, so crowding it end to end moves this number by under four
/// percent, where taking the core moves it by eighty. Anything asking "has this galaxy been
/// won" should read the black hole's owner instead of thresholding this — see
/// `is_free_open_galaxy`, which used to do the latter and meant the former.
const PLANET_CLAIM_WEIGHT: u64 = balance::PLANET_CLAIM_WEIGHT;
const SUN_CLAIM_WEIGHT: u64 = balance::SUN_CLAIM_WEIGHT;
const BLACK_HOLE_CLAIM_WEIGHT: u64 = balance::BLACK_HOLE_CLAIM_WEIGHT;
/// How long a freshly created galaxy is closed to outside attack: `Galaxy.cross_loss_pct`
/// stays at 100 (refused outright, see `border_toll`) until this much time has passed since
/// `Galaxy.created_at`. After that, the toll starts falling at `BORDER_TOLL_DECAY_PCT_PER_DAY`
/// per day (see `galaxy_border_toll`). Mirrored as `GALAXY_GRACE_PERIOD_MS` in
/// client/src/constants.ts (used to render the countdown on the black hole, the drag ring,
/// and the zoomed-out disk view).
const GALAXY_GRACE_PERIOD_MS: u64 = balance::GALAXY_GRACE_PERIOD_DAYS * 24 * 3_600_000;
/// How many percentage points the border toll falls per day once grace ends, down to 0.
/// See `galaxy_border_toll`.
const BORDER_TOLL_DECAY_PCT_PER_DAY: u32 = balance::BORDER_TOLL_DECAY_PCT_PER_DAY;
/// The toll at which a galaxy is not merely expensive to reach but closed: `border_toll`
/// refuses every launch from outside at this value, and `launch_spec` refuses to price one.
///
/// Load-bearing beyond the refusal, because it is also how the module tells the two kinds of
/// galaxy apart without a column: a galaxy carrying exactly this toll is sheltering the
/// players who spawned into it (`accepts_spawns`), and anything below it is a galaxy an
/// outsider can reach (`is_free_open_galaxy`). Those two are complements, so every ready
/// galaxy is exactly one of them.
const UNREACHABLE_LOSS_PCT: u32 = balance::UNREACHABLE_LOSS_PCT;
/// Galaxy ages (days) the wiki's border-toll table has a row for. Lives beside the decay
/// rate rather than in the test module so that retuning it and re-reading what the prose
/// promises are the same edit; `border_toll_fixture_is_current` turns these into
/// shared/fixtures/border-toll.json, which the TypeScript prose is pinned against. Nothing in the
/// running module reads it, hence the gate.
#[cfg(test)]
const BORDER_TOLL_WIKI_DAYS: [u32; 6] = balance::BORDER_TOLL_WIKI_DAYS;
/// Galaxy age at which the toll reaches 0 and the galaxy is as cheap to reach as any
/// other: the grace period plus however many days the decay needs to walk 100 points down.
/// Derived from the same two leaves `galaxy_border_toll` reads, never typed as 13.
///
/// Load-bearing for two things beyond documentation. `migrate_legacy_galaxy_creation_dates`
/// dates undated galaxies from here, and `black_hole_instability_starts_after_the_toll_is_gone`
/// pins it below `BLACK_HOLE_INSTABILITY_MS` — the instability countdown replaces the toll
/// on the black hole's label, so a galaxy that turned unstable while still paying a toll
/// would have two things to say in one spot.
const BORDER_TOLL_OPEN_MS: u64 =
    GALAXY_GRACE_PERIOD_MS + (100 / BORDER_TOLL_DECAY_PCT_PER_DAY) as u64 * 24 * 3_600_000;
/// How long after `Galaxy.created_at` its black hole turns unstable and starts eating its
/// own megaprobe garrison (`megaprobes_consumed_by`). A galaxy has no other end: reaching 0
/// destroys it and pays nobody, which is what gives one a lifespan of roughly a month.
/// Mirrored as `BLACK_HOLE_INSTABILITY_MS` in client/src/constants.ts, which renders the
/// two countdowns.
const BLACK_HOLE_INSTABILITY_MS: u64 = balance::BLACK_HOLE_INSTABILITY_DAYS * 24 * 3_600_000;
/// Megaprobes an unstable black hole eats per day at the moment it turns unstable, before
/// any doubling. See `megaprobe_consumption_rate_per_day`.
const BLACK_HOLE_CONSUMPTION_START_PER_DAY: u64 = balance::BLACK_HOLE_CONSUMPTION_START_PER_DAY;
/// How often that rate doubles, in hours. The one dial on how long a galaxy lives.
const BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS: u64 = balance::BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS;
/// Hours of instability past which the curve stops being evaluated and simply reports more
/// than any garrison could be.
///
/// 34 doublings puts the cumulative at 2.5 x 10^10 megaprobes against a `u32` garrison
/// capped at 4.3 x 10^9, so nothing real lives out here. The clamp exists so the shifts
/// below cannot overflow on a galaxy older than the server, and so every intermediate stays
/// inside the 2^53 the TypeScript mirror holds exactly.
const BLACK_HOLE_CONSUMPTION_MAX_HOURS: u64 = 34 * BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS;
/// Days-unstable the wiki's consumption table has a row for. Same reasoning as
/// `BORDER_TOLL_WIKI_DAYS`: it lives beside the curve so retuning it and re-reading the
/// prose are one edit, and nothing in the running module reads it.
#[cfg(test)]
const BLACK_HOLE_INSTABILITY_WIKI_DAYS: [u32; 7] = balance::BLACK_HOLE_INSTABILITY_WIKI_DAYS;
/// Planets a galaxy's disk holds, near enough. Only `full_disk_lifetime_days` reads it.
const GALAXY_DISK_PLANET_ESTIMATE: u32 = balance::GALAXY_DISK_PLANET_ESTIMATE;
/// Empty gap (grid units) between two galaxy disks — one galaxy diameter of void.
/// Sized so `GALAXY_MIN_SEPARATION` lands at 2 diameters; see there.
const GALAXY_MARGIN: i32 = balance::GALAXY_MARGIN;
/// Minimum distance between two galaxy centers. Being `2*GALAXY_RADIUS + GALAXY_MARGIN`,
/// it guarantees the disks never overlap (mirrors `SUN_MIN_SEPARATION`). At 1024 GU the
/// void between galaxies is the main brake on intergalactic aggression, since travel time
/// is linear in distance (~4 h 20 min at best rim speed) and a crossing swarm also pays
/// the target galaxy's border toll at launch.
const GALAXY_MIN_SEPARATION: i32 = 2 * GALAXY_RADIUS + GALAXY_MARGIN;
/// A joining player triggers a brand-new galaxy when no existing galaxy has a smaller
/// claimed fraction (`owned_fraction_of`) than this.
///
/// Scaled to the SPAWN RING rather than to the disk. Spawns only ever land in the outer ring,
/// which holds about a fifth of a galaxy's bodies — half its area, but density thins toward
/// the rim, and `measure_the_rings_share_of_a_galaxy` measures the difference. Weighted
/// against the whole disk, a ring claimed end to end still comes to under 4% of the galaxy, so
/// a cap set at disk scale never fired on ring crowding at all: joining players were sent into
/// galaxies whose ring had no room left, landed hemmed in with nowhere to expand, and quit.
/// This is the fraction a galaxy reads when half its ring is claimed, which
/// `half_a_claimed_ring_is_the_occupancy_cap` pins.
///
/// The fraction is still weighted over the whole disk, so core activity moves it too: a galaxy
/// whose black hole has been taken is past this on the black hole alone. That is wanted — a
/// galaxy somebody has won should stop taking newcomers — but it does mean the number reads
/// "somebody is established here", not strictly "the ring is full".
const GALAXY_OCCUPANCY_FULL: f64 = 0.02;
/// The galaxy-capacity maintenance loop pre-emptively spins up a fresh galaxy once the
/// readiest existing galaxy passes this claimed fraction — comfortably below
/// GALAXY_OCCUPANCY_FULL so the new galaxy has usually finished generating (and become
/// spawnable) before the current one fills up. Keeps joins from ever hitting the
/// "world is being generated" wait during normal play. A galaxy that loses its black hole
/// crosses this in one step, so the replacement is provisioned as soon as a core falls.
///
/// Holds the same 0.7 ratio to GALAXY_OCCUPANCY_FULL it has always had. The two move together
/// or they invert, and an inverted pair would provision the replacement only after the current
/// galaxy had already stopped taking spawns — which is what
/// `the_prep_threshold_stays_below_the_occupancy_cap` refuses.
const GALAXY_PREP_THRESHOLD: f64 = 0.014;
/// How often the galaxy-capacity maintenance reducer re-checks whether a new galaxy is
/// needed.
///
/// The check is not cheap — it walks every planet of every ready galaxy
/// (`ready_galaxy_fractions`) and, below GALAXY_PREP_THRESHOLD, also builds the spawn
/// rejection grids for one galaxy at a time (`galaxy_has_spawn_room`). It runs whether or
/// not anyone is online, so the interval is the whole idle cost of the world: at 2 s that
/// was 43k transactions and 43k full planet walks a day to answer a question that changes
/// a few times a week.
///
/// The ceiling is set by the client's join retry budget, not by the game: a player who
/// finds no spawn room retries every GUEST_RETRY_MS for GUEST_MAX_RETRIES (~80 s, see
/// client/src/App.tsx), and the retry can only succeed once this loop has noticed and
/// provisioned a galaxy. Worst case here is one full interval to notice plus a couple of
/// seconds to generate, so 30 s leaves the retry window roughly half spare. Raising it
/// further means raising GUEST_MAX_RETRIES with it.
///
/// Ordinary play should not reach that path: GALAXY_PREP_THRESHOLD provisions the next galaxy
/// while the current one's ring still has room. It is a backstop rather than a guarantee,
/// because a ring can be exhausted by scattered ownership faster than the claimed fraction
/// rises (`measure_where_the_ring_runs_out_of_spawn_room` sweeps both patterns), which is why
/// `needs_new_galaxy` also fires on `!spawn_available()` regardless of the fraction.
const GALAXY_MAINTENANCE_INTERVAL_MS: u64 = 30_000;
/// How often every base is settled. Shorter than a production interval, so a base is paid
/// and removed within a tick of becoming due rather than a tick after.
const BASE_MAINTENANCE_INTERVAL_MS: u64 = 30_000;
const PLAYER_SPAWN_SPACING: i32 = 24; // grid units
// A new player must not spawn within this many grid units of any planet already
// owned by another player. The home-spacing check above only guards a player's
// single home tile, but an established ("huge") player owns planets spread far
// from their home — newcomers kept landing inside that territory, with no room
// to compete, and quit. This carves out an enemy-free bubble for every spawn.
//
// Deliberately larger than PLAYER_SPAWN_SPACING: the complaint is about established
// territory, not about other newcomers, so enemy proximity should bite harder than
// the spacing between two fresh homes. The ceiling is that the exclusion AREA grows
// with the square of the radius while only about three bubbles fit across the ring's
// ~75 GU width, so raising this trades "newcomers land with room to grow" against
// "newcomers land at all". `measure_where_the_ring_runs_out_of_spawn_room` measures
// that trade; at 28 a ring owned in estates still has hundreds of clear candidates at
// half claimed, while a ring owned in scattered single planets runs out near a quarter.
const SPAWN_ENEMY_CLEAR_RADIUS: i32 = 28;
/// How far from a galaxy's centre `homes_near_galaxy` reads player homes. A spawn candidate
/// lies within GALAXY_RADIUS of the centre and a home rejects one only within
/// PLAYER_SPAWN_SPACING, so nothing beyond the sum can affect the search.
/// `a_home_outside_the_search_window_never_rejects_a_candidate` holds this against the
/// rejection grid itself, so shrinking it fails a test rather than silently spawning
/// players on top of each other.
const SPAWN_HOME_SEARCH_REACH: i32 = GALAXY_RADIUS + PLAYER_SPAWN_SPACING;
const NOISE_FREQUENCY: f64 = 0.1;   // controls cluster size,  lower = larger clusters, higher = smaller tighter clusters
const MAX_SPAWN_PROBABILITY: f64 = 0.5; // cap spawn chance even in densest cluster cores to create gaps

// ── Galaxy generation ─────────────────────────────────────────────────────────
// The world is a finite spiral galaxy, generated up front (see process_galaxy_gen):
// dense core thinning into spiral arms toward the rim. GALAXY_RADIUS is THE scale
// knob — everything that scales with the galaxy is derived from it.
const GALAXY_RADIUS: i32 = balance::GALAXY_RADIUS; // disk radius (grid units); hard cutoff
const GALAXY_RADIAL_SCALE_FRAC: f64 = 0.4;  // exp falloff scale = frac * GALAXY_RADIUS
const GALAXY_ARMS_MIN: u32 = 3;             // arm count is picked from world_seed in [MIN, MAX]
const GALAXY_ARMS_MAX: u32 = 7;
// Spiral arms follow a logarithmic spiral with a constant pitch angle (as real galaxies
// do), using the SKIRT spiral-arm perturbation: ridge ∝ sin^(2N)[ (m/2)(ln(r/r0)/tan p − θ) ].
const GALAXY_ARM_PITCH_TAN: f64 = 0.30;     // tan(pitch angle); ~16.7° — smaller = more tightly wound
const GALAXY_ARM_INNER_RADIUS: f64 = 40.0;  // r0 reference radius for the log spiral (grid units)
const GALAXY_ARM_WINDING_N: i32 = 2;        // arm sharpness exponent N; higher = narrower arms
const GALAXY_ARM_FLOOR: f64 = 0.05;         // residual density between arms (0..1)
const GALAXY_BULGE_SCALE_FRAC: f64 = 0.14;  // central-bulge scale = frac * GALAXY_RADIUS (brightens/fills the core)
const GALAXY_MIN_DENSITY: f64 = 0.02;       // below this a cell stays empty — carves arm gaps & voids (low enough to keep arm tips dense)
// New players spawn ONLY within the outer "spawn ring": radius >= frac * GALAXY_RADIUS.
// This same radius is where neutral-planet probe counts stop being flat: probes hold at
// their low rim values across the whole ring and only start ramping toward the core INSIDE
// it (see `initial_neutral_probe_count` / `core_proximity`). So the spawn ring reaches
// inward exactly to where neutral defenses begin to climb — a single knob for both. Swarm
// speed is likewise flat across this outer band.
// frac = 1/√2 makes the ring exactly half the disk area (treating the galaxy as a circle):
// ring_area / disk_area = (R² − (frac·R)²) / R² = 1 − frac² = 1 − ½ = ½.
const GALAXY_SPAWN_MIN_RADIUS_FRAC: f64 = balance::GALAXY_SPAWN_MIN_RADIUS_FRAC;
const NEUTRAL_PROBE_RIM_MIN: u32 = balance::NEUTRAL_PROBE_RIM_MIN; // initial neutral probe lower bound at the galaxy rim
const NEUTRAL_PROBE_CORE_MIN: u32 = balance::NEUTRAL_PROBE_CORE_MIN; // initial neutral probe lower bound at the core (0,0)
const NEUTRAL_PROBE_RIM_MAX: u32 = balance::NEUTRAL_PROBE_RIM_MAX; // initial neutral probe upper bound at the galaxy rim
const NEUTRAL_PROBE_CORE_MAX: u32 = balance::NEUTRAL_PROBE_CORE_MAX; // initial neutral probe upper bound at the core (0,0)
// Suns follow the SAME density field as planets (denser core, along the arms), just rarer:
// per cell, a sun spawns with probability galaxy_density * SUN_DENSITY_FACTOR. SUN_HASH_SALT
// makes the sun roll independent of the planet roll.
const SUN_DENSITY_FACTOR: f64 = 0.04;       // sun candidates per planet-density unit (then thinned by SUN_MIN_SEPARATION)
const SUN_HASH_SALT: u64 = 0x53554E5F53414C54;
const GALAXY_GEN_BAND_ROWS: i32 = 16;       // rows of the disk generated per scheduled tick
const GALAXY_GEN_TICK_MS: u64 = 50;         // delay between generation bands
const GUEST_DECAY_NEVER_ACTIVE_MS: u64 = 3_600_000; // 1 hour
const GUEST_DECAY_INACTIVE_MS: u64 = 7 * 24 * 3_600_000; // 7 days
const GUEST_DECAY_CHECK_INTERVAL_MS: u64 = 3_600_000; // 1 hour

// ── Meteorites ────────────────────────────────────────────────────────────────
// A meteorite is a temporary planet that pays whoever holds it when it expires. It is
// one of three in-world credit sources, alongside the tutorial quests
// (QUEST_REWARD_CREDITS) and referrals (REFERRAL_REWARD_CREDITS). Placement is uniform
// over the whole disk and the garrison comes from `initial_neutral_probe_count`, so a rim
// meteorite costs 1-5 probes and a core one up to 1000.
const METEORITE_SPAWN_INTERVAL_MS: u64 = balance::METEORITE_SPAWN_INTERVAL_MINUTES * 60 * 1000;
const METEORITE_LIFETIME_MS: u64 = balance::METEORITE_LIFETIME_MINUTES * 60 * 1000;
const METEORITE_REWARD_CREDITS: u64 = balance::METEORITE_REWARD_CREDITS;
/// Steady state is LIFETIME/INTERVAL = 3 per galaxy; the cap is only a drift guard.
const METEORITE_MAX_PER_GALAXY: usize = 6;
/// Placement is rejection-sampled against occupied cells. A galaxy is mostly empty
/// space, so this many tries effectively never runs out.
const METEORITE_PLACEMENT_ATTEMPTS: u32 = 32;

// Sun constants
const SUN_RADIUS: i32 = balance::SUN_RADIUS;
// Minimum distance between two suns. Set above 2*SUN_RADIUS so two suns' influence radii
// never overlap, which keeps generation from clustering them. It is no longer what makes
// the tech gate non-stacking: a base projects the same gate with no spacing rule at all, so
// a body can stand in several radii at once. Non-stacking is `pos_near_friendly_sun`
// returning a bool — one radius and four give the same answer — not geometry.
const SUN_MIN_SEPARATION: i32 = 2 * SUN_RADIUS + 1;

/// The widest influence any base can project, and therefore the x-band a `bases_in_radius`
/// scan has to open: a row's own radius is not known until the row is read, so the band is
/// sized for the widest reach either rule set allows: a legacy base at MAX_LEVEL, or the
/// last step of the radius line (12, up from the legacy 10). Pinned against `base_reach` by
/// `the_band_is_as_wide_as_the_tallest_base_reaches` in tests.rs — if the two ever disagree,
/// bases go silently missing from the tech gate with no error anywhere.
const MAX_BASE_RADIUS: i32 = {
    let legacy = MAX_LEVEL as i32 * balance::BASE_RADIUS_PER_LEVEL;
    let built = base_modules::max_module_radius();
    if legacy > built { legacy } else { built }
};
const SUN_PRODUCTION_INTERVAL_MS: u64 = 60_000;
/// How many tech upgrade types exist. The wire ids are `0..TECH_COUNT`, so this is both the
/// width of the `player_tech` mirror and the bound `upgrade_player_tech` validates against.
///
/// Not a balance leaf: it is not a number anyone tunes, it is the length of a list that only
/// changes when code is added to read a new one.
const TECH_COUNT: usize = 21;

// Wire ids of the techs (`PlayerUpgrade.upgrade_type`). Never renumber one: the id is stored
// in every `player_upgrade` row and sent by every client. New techs are appended.
const TECH_VELOCITY: u8 = 0;
const TECH_CONSTRUCTION: u8 = 1;
const TECH_DEFENSE: u8 = 2;
const TECH_TOUGHNESS: u8 = 3;
const TECH_CONVERSION: u8 = 4;
const TECH_ASSAULT: u8 = 5;
const TECH_SALVAGE: u8 = 6;
const TECH_NAVIGATION: u8 = 7;
const TECH_TERRAFORMING: u8 = 8;
const TECH_REFINING: u8 = 9;
const TECH_BOMBARD: u8 = 10;
const TECH_RAMPARTS: u8 = 11;
const TECH_EXPRESS: u8 = 12;
const TECH_HABITAT: u8 = 13;
const TECH_SIPHON: u8 = 14;
const TECH_STAGING: u8 = 15;
const TECH_BREACH: u8 = 16;
const TECH_BUNKER: u8 = 17;
const TECH_SHIELD: u8 = 18;
const TECH_ACCELERATOR: u8 = 19;
const TECH_INTERDICTOR: u8 = 20;
const _: () = assert!(TECH_INTERDICTOR as usize + 1 == TECH_COUNT);

const MAX_UPGRADE_LEVEL: u32 = balance::MAX_UPGRADE_LEVEL;
const UPGRADE_COST_PER_LEVEL: u64 = balance::UPGRADE_COST_PER_LEVEL;

// Premium-currency ("credits") prices. Credits are bought with real money via
// one-time Stripe Checkout (see client/server.ts) and spent on cosmetics and
// upgrade re-specs. All tunable.
/// Credits charged to reset (re-spec) all of a player's tech upgrades at once.
const UPGRADE_RESET_COST_CREDITS: u64 = balance::UPGRADE_RESET_COST_CREDITS;
/// Credits charged to refund one tech, every level of it. Only a tech nothing below it
/// depends on can be refunded; see `refund_blocker`.
const TECH_REFUND_COST_CREDITS: u64 = balance::TECH_REFUND_COST_CREDITS;
/// Credits charged per player-initiated recolor. The free spawn color is exempt.
const SET_COLOR_COST_CREDITS: u64 = balance::SET_COLOR_COST_CREDITS;

// ── Referral links ────────────────────────────────────────────────────────────
// A player shares `https://www.swarm-mmo.com/?ref=<code>`. Whoever follows it and
// creates a brand-new account is attributed to them, and once that account has earned
// REFERRAL_QUALIFY_TOTAL_ENERGY lifetime energy the referrer is paid.
/// Lifetime energy an invited player must earn before their referrer is paid. Sun income
/// is `sun_energy_per_tick` (1 + collapse_count) per owned sun per
/// SUN_PRODUCTION_INTERVAL_MS, so at prestige 0 with one sun this is 1000 minutes of
/// holding it. That cost is the whole anti-farming defence, which is why there is no cap
/// on how many invites one account may be paid for.
/// Mirrored client-side as REFERRAL_QUALIFY_TOTAL_ENERGY in client/src/constants.ts.
const REFERRAL_QUALIFY_TOTAL_ENERGY: u64 = balance::REFERRAL_QUALIFY_TOTAL_ENERGY;
/// Credits paid to the referrer when an invited player qualifies.
/// Mirrored client-side as REFERRAL_REWARD_CREDITS in client/src/constants.ts.
const REFERRAL_REWARD_CREDITS: u64 = balance::REFERRAL_REWARD_CREDITS;
/// Times the reward an invite pays when its invitee joined during a social media campaign.
/// Mirrored client-side as REFERRAL_CAMPAIGN_MULTIPLIER in client/src/constants.ts.
const REFERRAL_CAMPAIGN_MULTIPLIER: u8 = balance::REFERRAL_CAMPAIGN_MULTIPLIER;
/// How often `process_referral_rewards` re-checks the unpaid referrals.
const REFERRAL_CHECK_INTERVAL_MS: u64 = 60_000;
/// Length of a generated invite code. With a 32-glyph alphabet, 6 characters is 1.07e9
/// codes — collisions are handled by retry in `generate_referral_code` regardless.
/// Mirrored client-side as REFERRAL_CODE_LEN in client/src/constants.ts.
const REFERRAL_CODE_LEN: usize = balance::REFERRAL_CODE_LEN;
/// No I, O, 0 or 1: a code gets read aloud and retyped.
/// Mirrored client-side by the character class in `isValidReferralCode`.
const REFERRAL_CODE_ALPHABET: &[u8] = balance::REFERRAL_CODE_ALPHABET;

// ── Tutorial quests ───────────────────────────────────────────────────────────
// Five one-off objectives that walk a new player through taking a planet, taking a few
// more, moving probes between their own planets, upgrading one and taking a sun. Completion
// is stored in `player_quest` and evaluated server-side (see `evaluate_quests`); each pays
// QUEST_REWARD_CREDITS once per account. Listed in the order the player meets them.
// Mirrored client-side as QUESTS in client/src/quests.ts.
const QUEST_CONQUER_PLANET: u8 = balance::QUEST_CONQUER_PLANET;
const QUEST_EXPAND: u8 = balance::QUEST_EXPAND;
const QUEST_GATHER: u8 = balance::QUEST_GATHER;
const QUEST_UPGRADE_PLANET: u8 = balance::QUEST_UPGRADE_PLANET;
const QUEST_CONQUER_SUN: u8 = balance::QUEST_CONQUER_SUN;
const QUEST_KINDS: [u8; 5] =
    [QUEST_CONQUER_PLANET, QUEST_EXPAND, QUEST_GATHER, QUEST_UPGRADE_PLANET, QUEST_CONQUER_SUN];
/// Credits paid for each quest. Mirrored client-side as QUEST_REWARD_CREDITS in
/// client/src/constants.ts.
const QUEST_REWARD_CREDITS: u64 = balance::QUEST_REWARD_CREDITS;
/// Planets a player must own for QUEST_CONQUER_PLANET: their home planet plus one taken.
const QUEST_CONQUER_PLANET_COUNT: u32 = balance::QUEST_CONQUER_PLANET_COUNT;
/// Planets a player must own for QUEST_EXPAND.
const QUEST_EXPAND_PLANET_COUNT: u32 = balance::QUEST_EXPAND_PLANET_COUNT;
/// Planet level that completes QUEST_UPGRADE_PLANET.
const QUEST_UPGRADE_PLANET_LEVEL: u32 = balance::QUEST_UPGRADE_PLANET_LEVEL;

/// Credit price of a skin (animation), keyed by animation id. Index 0 ("None")
/// is free and never purchased. Tunable per skin.
fn skin_price_credits(animation_id: u8) -> u64 {
    balance::skin_price_credits(animation_id)
}

/// Number of available entity animation styles (must match the client
/// `ANIMATIONS` registry length). Index 0 is "None"; non-zero styles are
/// purchased with credits. Bump this when adding a new style.
const ANIMATION_COUNT: u8 = balance::ANIMATION_COUNT;

/// Credit price of a particle effect, keyed by effect id. Index 0 ("None") is
/// free and never purchased. Tunable per effect.
fn particle_effect_price_credits(effect_id: u8) -> u64 {
    balance::particle_effect_price_credits(effect_id)
}

/// Number of available particle effects (must match the client
/// `PARTICLE_EFFECTS` registry length). Index 0 is "None"; non-zero effects are
/// purchased with credits. Bump this when adding a new effect.
const PARTICLE_EFFECT_COUNT: u8 = balance::PARTICLE_EFFECT_COUNT;

// ── Feature subscriptions ─────────────────────────────────────────────────────
// Unlike skins (owned forever, tracked in `player_unlock`), a feature is rented
// for a fixed period. Access is a timestamp comparison at call time, so there is
// no expiry job: a lapsed row simply stops granting access, and it keeps the
// record that this player once paid. The Command Center offers two plans, a
// month and a single day, both extending the same `FeatureSubscription` row.
/// `FeatureSubscription.feature_id` for the Command Center panel.
const FEATURE_COMMAND_CENTER: u32 = balance::FEATURE_COMMAND_CENTER;
/// The Command Center CPU regen boost, the one `boost` kind so far.
const BOOST_CPU_REGEN: u8 = balance::BOOST_CPU_REGEN;
/// Credits charged for the month plan. Mirrored client-side as
/// `COMMAND_CENTER_COST_CREDITS` in client/src/constants.ts.
const COMMAND_CENTER_COST_CREDITS: u64 = balance::COMMAND_CENTER_COST_CREDITS;
/// Days granted by the month plan. Mirrored client-side as `COMMAND_CENTER_PERIOD_DAYS`.
const COMMAND_CENTER_PERIOD_DAYS: u64 = balance::COMMAND_CENTER_PERIOD_DAYS;
/// Credits charged for the single-day plan. Mirrored client-side as
/// `COMMAND_CENTER_DAY_COST_CREDITS`.
const COMMAND_CENTER_DAY_COST_CREDITS: u64 = balance::COMMAND_CENTER_DAY_COST_CREDITS;
/// Days granted by the single-day plan. Mirrored client-side as
/// `COMMAND_CENTER_DAY_PERIOD_DAYS`.
const COMMAND_CENTER_DAY_PERIOD_DAYS: u64 = balance::COMMAND_CENTER_DAY_PERIOD_DAYS;
const SUBSCRIPTION_PERIOD_MS_PER_DAY: u64 = 24 * 60 * 60 * 1000;

// ── Command Center CPU ────────────────────────────────────────────────────────
//
// A command applies one action to every body that matches it, so the panel's reach
// grows with the empire while a click stays a click. CPU is what a batch spends: a
// per-player pool, charged per body the action actually changes, priced per action so
// taking unclaimed ground costs more than setting a flag. The pool refills on its own,
// which is what turns "how often can I sweep" into a real question.
//
// Mirrored client-side in client/src/commandCenter.ts, and pinned against drift by
// shared/fixtures/cpu-costs.json.

/// A full pool.
const CPU_MAX: u32 = balance::CPU_MAX;
/// Points regained per minute. `CPU_MAX / CPU_REGEN_PER_MIN` = 250 minutes from empty
/// to full.
const CPU_REGEN_PER_MIN: u32 = balance::CPU_REGEN_PER_MIN;
/// Milliseconds per regained point. The pool advances in whole points, so this is the
/// unit `apply_cpu_regen` consumes and the remainder it preserves.
const CPU_REGEN_INTERVAL_MS: u64 = 60_000 / CPU_REGEN_PER_MIN as u64;

// ── Burst-rate meter (anti-bot) ────────────────────────────────────────────────
//
// A per-account budget of reducer CALLS, spent one token per world-changing call and
// refilled on a timer. It exists because nothing else caps how fast a client may call a
// reducer: the Express layer's `express-rate-limit` never sees the WebSocket path, and a
// script holding a valid token could call `launch_swarm` as fast as the socket allowed.
//
// This is NOT the Command Center's CPU pool and shares no state or code with it. CPU is a
// priced gameplay mechanic — players rent it, the wiki quotes its numbers, and
// `action_cpu_cost` is a balance table. This is an abuse guard whose numbers get tuned
// against live traffic. Its arithmetic is `rate_bucket`'s, shared with the chat cooldown
// and the per-kind buckets in `player_rate_meter`, and deliberately not with
// `apply_cpu_regen`: folding CPU in would mean every future tightening of the anti-bot
// budget silently re-prices a rented feature, and vice versa.
//
// A batch is one call. `run_command` pays a single token for the Apply no matter how many
// bodies it touches, and its continuations pay nothing at all (see `allow_action`).
//
// What it counts is actions that LANDED. A reducer that charges a token and then rejects the
// call rolls the charge back with the rest of its transaction, so a refused action is free —
// see the rollback note on `allow_action` for why that is the intended reading and not a
// hole to plug.

/// Calls a player may fire back to back before the gate bites. Sized so no single human
/// gesture can reach it: the bulk reducers mean the largest gesture in the game is one call.
const ACTION_BUDGET_MAX: u32 = 50;
/// Milliseconds per regained token — 2 calls/s sustained, a full bucket in 25 s from
/// empty. The bucket advances in whole tokens, so this is the unit `apply_action_regen`
/// consumes and the remainder it preserves.
const ACTION_REGEN_INTERVAL_MS: u64 = 500;
/// How long actions are refused after the 1st, 2nd, 3rd and 4th-or-later trip.
const ACTION_LOCKOUT_MS: [u64; 4] = [5_000, 30_000, 120_000, 600_000];
/// A player whose last trip is older than this starts the ladder again at the first step,
/// so one bad afternoon does not follow an honest account around forever.
const ACTION_VIOLATION_DECAY_MS: u64 = 3_600_000;

/// Bodies one bulk reducer call may act on. Matches `COMMAND_BATCH_SIZE`, the per-
/// transaction write budget the Command Center already proved out; the client chunks a
/// larger selection into several calls.
const BULK_MAX_BODIES: usize = balance::BULK_MAX_BODIES;
/// What a call refused as `RateDecision::Short` returns.
const ACTION_SHORT_ERR: &str = "Too many actions at once. Wait a few seconds and try again.";

// Log type constants (must match client-side LOG_TYPE_* values)
const LOG_TYPE_ATTACKED: &str = balance::LOG_TYPE_ATTACKED;
const LOG_TYPE_BASE_RAISED: &str = balance::LOG_TYPE_BASE_RAISED;
const LOG_TYPE_BASE_LOST: &str = balance::LOG_TYPE_BASE_LOST;
const LOG_TYPE_BASE_EXPIRED: &str = balance::LOG_TYPE_BASE_EXPIRED;
const LOG_TYPE_BASE_MODULE: &str = balance::LOG_TYPE_BASE_MODULE;
const LOG_TYPE_CLAN_MARKER: &str = balance::LOG_TYPE_CLAN_MARKER;
const LOG_TYPE_CONQUERED: &str = balance::LOG_TYPE_CONQUERED;
const LOG_TYPE_LOST: &str = balance::LOG_TYPE_LOST;
const LOG_TYPE_CLAN_INVITE: &str = balance::LOG_TYPE_CLAN_INVITE;
const LOG_TYPE_CLAN_JOINED: &str = balance::LOG_TYPE_CLAN_JOINED;
const LOG_TYPE_CLAN_KICKED: &str = balance::LOG_TYPE_CLAN_KICKED;
const MAX_CLAN_NAME_LENGTH: usize = balance::MAX_CLAN_NAME_LENGTH;
const MAX_CLAN_MEMBERS: usize = balance::MAX_CLAN_MEMBERS;
/// Clan member roles. The owner is identified by `Clan.leader`, not by a role.
const CLAN_ROLE_MEMBER: u8 = balance::CLAN_ROLE_MEMBER;
const CLAN_ROLE_LEADER: u8 = balance::CLAN_ROLE_LEADER;
const LOG_TYPE_SUPPORTED: &str = balance::LOG_TYPE_SUPPORTED;
const LOG_TYPE_SUN_ATTACKED: &str = balance::LOG_TYPE_SUN_ATTACKED;
const LOG_TYPE_SUN_CONQUERED: &str = balance::LOG_TYPE_SUN_CONQUERED;
const LOG_TYPE_SUN_LOST: &str = balance::LOG_TYPE_SUN_LOST;
const LOG_TYPE_SUN_SUPPORTED: &str = balance::LOG_TYPE_SUN_SUPPORTED;
const LOG_TYPE_INCOMING: &str = balance::LOG_TYPE_INCOMING;
const LOG_TYPE_SUN_INCOMING: &str = balance::LOG_TYPE_SUN_INCOMING;
// Black-hole combat. A black hole is the win objective, so losing one has to be as
// legible as losing a planet — these were the only fights in the game that told nobody.
const LOG_TYPE_BH_ATTACKED: &str = balance::LOG_TYPE_BH_ATTACKED;
const LOG_TYPE_BH_CONQUERED: &str = balance::LOG_TYPE_BH_CONQUERED;
const LOG_TYPE_BH_LOST: &str = balance::LOG_TYPE_BH_LOST;
const LOG_TYPE_BH_SUPPORTED: &str = balance::LOG_TYPE_BH_SUPPORTED;
const LOG_TYPE_BH_INCOMING: &str = balance::LOG_TYPE_BH_INCOMING;
/// Written to the owner of a black hole the moment its galaxy turns
/// `BLACK_HOLE_INSTABILITY_DAYS` old and it starts eating its own garrison, and again when
/// that garrison runs out and takes the galaxy with it. A galaxy vanishing is the largest
/// thing that can happen to a player's holdings, so it does not happen silently.
const LOG_TYPE_BH_UNSTABLE: &str = balance::LOG_TYPE_BH_UNSTABLE;
const LOG_TYPE_BH_COLLAPSED: &str = balance::LOG_TYPE_BH_COLLAPSED;
/// One line per Command Center run, summarizing what the batch touched.
const LOG_TYPE_COMMAND: &str = balance::LOG_TYPE_COMMAND;
const LOG_TYPE_WATCH: &str = balance::LOG_TYPE_WATCH;
/// Written to the holder of a meteorite when its hour is up and the credit is paid.
const LOG_TYPE_METEORITE: &str = balance::LOG_TYPE_METEORITE;
/// Written to a referrer when somebody they invited crosses the energy bar and the
/// credits are paid.
const LOG_TYPE_REFERRAL: &str = balance::LOG_TYPE_REFERRAL;
/// Written to the giver when they hand a body to a clanmate, and to the recipient as
/// `LOG_TYPE_RECEIVED`. One pair for all three body kinds; which body moved is carried by
/// the detail, and the entry pans to the body's position like every other spatial log.
const LOG_TYPE_GAVE: &str = balance::LOG_TYPE_GAVE;
const LOG_TYPE_RECEIVED: &str = balance::LOG_TYPE_RECEIVED;
const LOG_TYPE_TECH_REFUND: &str = balance::LOG_TYPE_TECH_REFUND;

#[table(accessor = player, public)]
pub struct Player {
    #[primary_key]
    pub identity: Identity,
    pub username: String,
    #[index(btree)]
    pub username_lower: String,
    pub color: u16,
    #[index(btree)]
    pub home_x: i32,
    pub home_y: i32,
    #[index(btree)]
    pub eliminated: bool,
    pub verified: bool,

    /// Retired. Capture counts now live on `PlayerScore`, because rewriting them here
    /// rewrote a row every client is subscribed to (`SELECT * FROM player WHERE
    /// eliminated = false`) on every ownership change in the game, not once a minute per
    /// sun owner like `total_energy` — capture is the core game loop. This column keeps
    /// whatever it last held; dropping it in place is a schema change SpacetimeDB
    /// refuses, and replacing `player` — the most central public table — for two dead
    /// scalars is not worth the copy. See `total_energy` just below for the same
    /// reasoning the first time it was applied.
    ///
    /// Still READ, in one place each: `planet_count_of` / `sun_count_of` fall back to
    /// these when a player has no `player_score` row yet, which is every pre-migration
    /// player until `migrate_player_counts_split` runs. Nothing writes them any more, so
    /// they can only go stale downwards, and the fallback is only consulted when there is
    /// nothing newer.
    pub planet_count: u32,
    pub sun_count: u32,

    /// Cosmetic animation style applied to this player's entities. 0 = none;
    /// non-zero styles are owned via `PlayerUnlock`. Indexes the client `ANIMATIONS` registry.
    pub animation: u8,

    /// Retired. Lifetime energy now lives on `PlayerScore`, because writing it here
    /// rewrote a row every client is subscribed to, once a minute per sun owner. This
    /// column keeps whatever it last held: dropping it in place is a schema change
    /// SpacetimeDB refuses, and replacing `player` — the most central public table —
    /// for one dead scalar is not worth the copy (the smaller tables that could afford
    /// it were renamed and rebuilt instead; see `migrations.rs`).
    ///
    /// Still READ, in one place: `total_energy_of` falls back to it when a player has no
    /// `player_score` row yet, which is every pre-split player until `migration_update`
    /// runs or their next sun payout. Nothing writes it any more, so it can only go stale
    /// downwards, and the fallback is only consulted when there is nothing newer.
    pub total_energy: u64,

    /// Galaxies this player has collapsed (prestige). Permanently raises their per-sun
    /// energy income to `1 + collapse_count` per production tick (`sun_energy_per_tick`)
    /// — this is the entire reward for a win; collapsing grants no energy directly.
    /// Public so the leaderboard and player card can show it. Survives respawn,
    /// elimination and `reset_world`, like energy and tech.
    ///
    /// `#[default(0)]` is required by SpacetimeDB to add a column to an existing
    /// table without a manual migration — it backfills every pre-existing row, which
    /// is exactly the value a player who has never collapsed should have.
    #[default(0)]
    pub collapse_count: u32,

    /// Cosmetic particle effect layered on top of `animation`, applied to the
    /// individual particles of whichever style is equipped (e.g. a glow around each
    /// dot). 0 = none; non-zero effects are owned via `PlayerUnlock` (`item_kind` 1).
    /// Indexes the client `PARTICLE_EFFECTS` registry.
    #[default(0)]
    pub particle_effect: u8,
}

/// Owner-only companion to `Player`. These fields are read only for the caller's
/// own row and are never needed to render another player, so each client
/// subscribes to just its own row (`WHERE identity = <self>`) — exactly the
/// owner-scoped pattern already used by `game_log` / `player_upgrade`. Because no
/// client subscribes to the whole table, an update to one row fans out only to
/// that single owning client, never to the `SELECT * FROM player WHERE
/// eliminated = false` subscribers. Moving the churny writes here (the 60 s
/// `touch_active` heartbeat, energy/credits spend, unread markers) is what stops
/// the public `player` row from re-broadcasting to everyone.
///
/// `public` (not private) is required: SpacetimeDB clients cannot subscribe to a
/// truly private table at all. It is `public` so the owning client CAN subscribe;
/// what stops every OTHER client from reading it too is the row-level security rule
/// in `rls.rs` (`PLAYER_PRIVATE_OWN` / `PLAYER_PRIVATE_LINKED`), not the client's own
/// `WHERE` clause.
#[table(accessor = player_private, public)]
pub struct PlayerPrivate {
    #[primary_key]
    pub identity: Identity,
    pub last_active: Timestamp,
    pub has_interacted: bool,
    pub last_seen_log_id: u64,
    pub email_unsubscribed: bool,
    pub last_seen_chat_id: u64,
    pub last_seen_clan_chat_id: u64,
    /// Energy earned from owned suns (1 per sun per production tick). Spent on
    /// individual tech upgrades (see `PlayerUpgrade` / `upgrade_player_tech`).
    pub energy: u64,
    /// Premium currency balance. Bought with real money (one-time Stripe
    /// Checkout, granted by `grant_credits`) and spent on skins, recolors, and
    /// upgrade re-specs.
    pub credits: u64,
    /// Language the player reads the game in, as a BCP 47 tag.
    ///
    /// Only the asynchronous emails need this: everything rendered in the browser reads
    /// the locale from the client, but the new-galaxy announcement is composed with no
    /// request in scope, so the preference has to be stored.
    ///
    /// `None` means unset, and unset means English.
    ///
    /// Option rather than String because the default has to be const-evaluable for
    /// SpacetimeDB to backfill existing rows at publish time, and an empty String is not
    /// (it allocates). `None` is, so this column is self-migrating and the publish scripts
    /// never need `--clear-database`.
    #[default(None::<String>)]
    pub locale: Option<String>,

    /// Command Center CPU as of `cpu_tick_ms`. Materialized lazily on spend rather than
    /// by a scheduled loop, the same way a planet's probes are: a per-player regen job
    /// would rewrite every private row every minute to move a number nobody is looking
    /// at. `cpu_available` is what turns the stored pair into the value now.
    #[default(0u32)]
    pub cpu: u32,
    /// Millis since the epoch that `cpu` is stamped at. Zero reads as an elapsed of all
    /// of time, which clamps to a full pool — so the column default hands every existing
    /// player a full bar and a new one starts full too, with no migration.
    ///
    /// The literal is suffixed because SpacetimeDB encodes the default from the literal's
    /// inferred type: a bare `0` is serialized as four bytes and the schema extractor then
    /// rejects the column with "data too short for u64".
    #[default(0u64)]
    pub cpu_tick_ms: u64,
}

/// Lifetime energy earned, split out of `player` for the same reason `PlayerPrivate` was:
/// to keep a column that changes on a timer off a row the whole world is subscribed to.
///
/// `player` is public and every client holds `SELECT * FROM player WHERE eliminated =
/// false`, so writing `total_energy` there fanned one full player row — two strings and
/// ten scalars — out to every connected client every SUN_PRODUCTION_INTERVAL_MS, once per
/// sun owner. That is owners x clients messages a minute for a number nothing but the
/// leaderboard reads, and on the receiving side it drove a rebuild of the client's whole
/// player map on every event.
///
/// Unlike the other owner-scoped tables here, a client subscribes to ALL of this one, but
/// only while the leaderboard panel is open (`setLeaderboardSubscription`). Ranking needs
/// everyone's number; nothing else on screen needs any of them.
///
/// Monotonic, like the column it replaces: never decremented, survives respawn,
/// elimination and `reset_world`, and a tech re-spec must never inflate it.
///
/// A missing row reads as zero — see `total_energy_of`, which falls back to the retired
/// column so a player who has earned nothing since the split still ranks correctly.
///
/// `planet_count` and `sun_count` moved here from `player` for the same reason
/// `total_energy` did: capture is the core game loop, and rewriting a column on the
/// public `player` row broadcasts a full row to every connected client on every capture,
/// not once a minute per sun owner but on every ownership change in the game. See
/// `Player.planet_count` for the retired column and `planet_count_of` / `sun_count_of`
/// for the same read-through fallback `total_energy_of` uses.
///
/// Declared last, with `#[default(0)]`, so adding them is a non-breaking migration; see
/// `Galaxy.created_at` for why a column added in the middle will not publish. Existing
/// rows are then corrected by `migrate_player_counts_split`.
#[table(accessor = player_score, public)]
pub struct PlayerScore {
    #[primary_key]
    pub identity: Identity,
    pub total_energy: u64,
    #[default(0)]
    pub planet_count: u32,
    #[default(0)]
    pub sun_count: u32,
}

/// Burst-rate meter, one row per account, keyed on the PRIMARY identity so a player on
/// three linked devices shares one budget instead of getting three.
///
/// Deliberately its own table rather than four more columns on `PlayerPrivate` beside
/// `cpu`. Two reasons: this is abuse bookkeeping and not a balance number, and every
/// world-changing call writes it, so keeping it off the private row stops a per-action
/// write from re-broadcasting energy and credits to the owning client.
///
/// `public` for the same reason every owner-scoped table here is: SpacetimeDB clients
/// cannot subscribe to a truly private table at all, and the client needs
/// `locked_until_ms` to tell the player why their clicks stopped landing. Scoped to the
/// owner by the row-level security rule in `rls.rs`, like `player_private` and `game_log`.
///
/// A missing row means a full bucket. Because this table is new rather than four columns
/// grafted onto an existing one, nothing has to be backfilled and no column needs a
/// `#[default(...)]`: `action_meter` constructs a fresh row at `ACTION_BUDGET_MAX`
/// explicitly, instead of leaning on the "zero tick reads as full" trick `cpu` is stuck
/// with.
///
/// NOT cleared by elimination, respawn, `restart_player` or `reset_world`, and that is
/// deliberate — a botter must not be able to wipe their own violation history by pressing
/// Restart. Do not add it to `release_player_assets`.
#[table(accessor = player_action_meter, public)]
pub struct PlayerActionMeter {
    #[primary_key]
    pub identity: Identity,
    /// Tokens left as of `tick_ms`. Materialized lazily on spend, like `cpu`.
    pub tokens: u32,
    /// Millis since the epoch that `tokens` is stamped at.
    pub tick_ms: u64,
    /// Trips of the gate, escalating the lockout through `ACTION_LOCKOUT_MS`. Decays back
    /// to zero after `ACTION_VIOLATION_DECAY_MS` of good behaviour.
    pub violations: u32,
    /// Millis since the epoch until which every gated reducer refuses this account. Zero
    /// means not locked out.
    pub locked_until_ms: u64,
    /// Millis since the epoch of the most recent trip, for the decay above.
    pub last_trip_ms: u64,
}

impl PlayerActionMeter {
    pub(crate) fn state(&self) -> rate_bucket::MeterState {
        rate_bucket::MeterState {
            tokens: self.tokens,
            tick_ms: self.tick_ms,
            violations: self.violations,
            locked_until_ms: self.locked_until_ms,
            last_trip_ms: self.last_trip_ms,
        }
    }

    pub(crate) fn with_state(self, s: rate_bucket::MeterState) -> Self {
        PlayerActionMeter {
            tokens: s.tokens,
            tick_ms: s.tick_ms,
            violations: s.violations,
            locked_until_ms: s.locked_until_ms,
            last_trip_ms: s.last_trip_ms,
            ..self
        }
    }
}

/// Per-kind rate buckets, one row per account and `RATE_BUCKET_*` kind, for actions that
/// are cheap to issue and expensive to host: the small-swarm allowance and unsolicited
/// pact notifications (`rate_bucket::bucket_spec`). Each bucket affects only its own kind,
/// except the held-send bucket, whose trips lock out the burst-rate gate.
/// Only the held-send bucket uses `violations` / `last_trip_ms` (and `last_spend_ms`); the
/// others leave them at zero. Rows of the retired `RATE_BUCKET_SMALL_SEND` may still exist;
/// nothing reads them.
///
/// The swarm and held-send buckets are spent from manual sends only. The notification
/// bucket is spent against the recipient, independently of the sender's action budget.
///
/// `public` and scoped to the owner by `rls.rs`, like `player_action_meter`, so the client
/// can show why a send did nothing. A missing row means a full bucket.
///
/// NOT cleared by elimination, respawn, `restart_player` or `reset_world`, for the same
/// reason as `PlayerActionMeter`: a botter must not wipe their history by pressing Restart.
#[table(
    accessor = player_rate_meter,
    public,
    index(accessor = rate_meter_by_owner_bucket, btree(columns = [identity, bucket]))
)]
pub struct PlayerRateMeter {
    #[primary_key]
    #[auto_inc]
    pub id: u64,
    /// The account's primary identity.
    pub identity: Identity,
    /// Which bucket: a `RATE_BUCKET_*` value.
    pub bucket: u8,
    pub tokens: u32,
    pub tick_ms: u64,
    pub violations: u32,
    pub locked_until_ms: u64,
    pub last_trip_ms: u64,
    /// Millis since the epoch of the last spend, for a bucket that charges at most once per
    /// second (`RATE_BUCKET_HELD_SEND`). Zero means never; every other bucket leaves it at
    /// zero, which is also what rows from before the column existed read.
    #[default(0u64)]
    pub last_spend_ms: u64,
}

impl PlayerRateMeter {
    pub(crate) fn new(identity: Identity, bucket: u8, s: rate_bucket::MeterState) -> Self {
        PlayerRateMeter {
            id: 0,
            identity,
            bucket,
            tokens: s.tokens,
            tick_ms: s.tick_ms,
            violations: s.violations,
            locked_until_ms: s.locked_until_ms,
            last_trip_ms: s.last_trip_ms,
            last_spend_ms: 0,
        }
    }

    pub(crate) fn state(&self) -> rate_bucket::MeterState {
        rate_bucket::MeterState {
            tokens: self.tokens,
            tick_ms: self.tick_ms,
            violations: self.violations,
            locked_until_ms: self.locked_until_ms,
            last_trip_ms: self.last_trip_ms,
        }
    }

    /// The row with its bucket columns replaced; `id` and `last_spend_ms` are kept.
    pub(crate) fn with_state(self, s: rate_bucket::MeterState) -> Self {
        PlayerRateMeter {
            tokens: s.tokens,
            tick_ms: s.tick_ms,
            violations: s.violations,
            locked_until_ms: s.locked_until_ms,
            last_trip_ms: s.last_trip_ms,
            ..self
        }
    }
}

/// Canonical name `player_email2`: the original `player_email` carried a retired `token`
/// column, and dropping a column in place is a schema change SpacetimeDB refuses without
/// `--delete-data`. The rows were copied over by `migrate_player_email_split`; see
/// `migrations.rs` for the retired source table until the deploy after that removes it.
#[table(accessor = player_email2, name = "player_email2", private)]
pub struct PlayerEmail {
    #[primary_key]
    pub identity: Identity,
    pub email: String,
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

/// Maps a client-supplied browser fingerprint to the guest account created on
/// that device. Enforces "one guest account per fingerprint": `play_as_guest`
/// refuses to create a second guest for a fingerprint that already owns a live
/// player. Private — clients never read other devices' fingerprints.
///
/// A match is never proof of ownership, so it grants nothing: the device is refused and
/// asked for an email rather than being linked to the account it matched (see `guest_entry`).
#[table(accessor = guest_fingerprint, private)]
pub struct GuestFingerprint {
    #[primary_key]
    pub fingerprint: String,
    /// Indexed so a guest's rows can be counted and dropped without a table scan.
    #[index(btree)]
    pub identity: Identity,
}

/// Fingerprints one guest may hold. A real guest has one and picks up another only when the
/// browser's changes; without a cap, resuming with a fresh made-up fingerprint on every call
/// added a permanent row each time.
const MAX_FINGERPRINTS_PER_GUEST: usize = 4;

/// How many guest accounts one client address has created in its current window. Enforces
/// GUEST_CREATIONS_PER_IP_PER_DAY in `play_as_guest`; see `creation_quota_step` for the window.
///
/// `ip_key` is the opaque key Express derives from the address that solved the browser check
/// (see `HumanAttestation.ip_key`), never the address itself. A stale row is reset in place by
/// the next creation from that address, and `sweep_expired_rows` deletes it once its window has
/// passed, since by then it means the same as no row.
#[table(accessor = guest_creation_quota, private)]
pub struct GuestCreationQuota {
    #[primary_key]
    pub ip_key: String,
    pub window_start: Timestamp,
    pub count: u32,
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

/// Per-player log subscription preferences, keyed by primary identity.
///
/// `disabled_types` is a comma-separated list of `log_type` values the player has
/// unsubscribed from. Suppressed types are never written to `game_log` (see
/// `insert_log`), so they neither appear in the Logs panel nor trigger a push
/// notification. No row → every type subscribed (the default).
#[table(accessor = log_preference, public)]
pub struct LogPreference {
    #[primary_key]
    pub identity: Identity,
    pub disabled_types: String,
}

/// Maps a device identity to the canonical "primary" identity of an account.
///
/// A player may sign in on multiple devices via email verification. Each device
/// keeps its own distinct SpacetimeDB identity (derived from its auth token),
/// but every game action resolves to the account's primary identity through
/// `acting_identity`. Public so each client can read its own link row (filtered
/// by `identity`) to learn which identity owns its assets for subscriptions.
///
/// Deliberately carries NO row-level security rule of its own, unlike its neighbours — see
/// the long comment in `rls.rs` where `IDENTITY_LINK_OWN` would otherwise be. Every one of
/// the ten `_LINKED` rules that join INTO this table stopped applying as soon as this table
/// had a rule of its own too, verified against a live server. This table therefore stays
/// exactly as exposed as it always was: `primary_identity` is a public column and a client
/// can enumerate device-to-primary links by reading the table whole. Not made worse by this
/// file; the ten tables that DO scope correctly for a linked second device are worth it.
#[table(accessor = identity_link, public)]
pub struct IdentityLink {
    #[primary_key]
    pub identity: Identity,
    #[index(btree)]
    pub primary_identity: Identity,
}

#[table(accessor = planet, public, index(accessor = planet_pos, btree(columns = [position_x, position_y])))]
pub struct Planet {
    #[primary_key]
    #[auto_inc]
    pub planet_id: u64,
    /// Deliberately NOT indexed. SpacetimeDB cannot index-filter an `Option` column
    /// (`owner_id().filter(&Some(id))` does not compile) and its SQL cannot compare one
    /// either, so a btree here is unreachable from both Rust and every subscription —
    /// which is the whole reason `owner_key` below exists. It carried one for a while, at
    /// a 33-byte key per planet in memory and in every snapshot, serving nothing.
    pub owner_id: Option<Identity>,
    /// Position is indexed by the `planet_pos` composite above, not per column. A btree on
    /// `(position_x, position_y)` answers everything a btree on `(position_x)` can — a
    /// leading-column range is a prefix scan, which is the shape the index primitive takes
    /// — and answers an exact cell as a point lookup, which the single column cannot.
    pub position_x: i32,
    pub position_y: i32,
    /// Low 32 bits of the garrison; `probe_count_hi` holds the rest. Read and write it only
    /// through `probes()` / `with_probes()`; see `join_units` for why it is split.
    pub probe_count: u32,
    pub level: u32,
    pub last_update_tick: Timestamp,
    /// Galaxy this planet belongs to.
    #[index(btree)]
    pub galaxy_id: u64,
    /// Mirror of `owner_id` with `Identity::ZERO` standing in for `None`, so a client
    /// can subscribe to just its own planets. It exists only because SpacetimeDB SQL
    /// cannot compare an `Option` column at all: `WHERE owner_id = x'..'` is rejected
    /// outright. Never read this for game logic — `owner_id` is the truth. Kept in step
    /// by `put_planet` / `insert_planet`, the only writers of this table.
    ///
    /// Declared last, with a default, so adding it is a non-breaking migration; existing
    /// rows are then corrected by `migrate_backfill_owner_key`.
    #[index(btree)]
    #[default(Identity::ZERO)]
    pub owner_key: Identity,
    /// High 32 bits of the garrison; see `probe_count`. 0 is exact for every row written
    /// before it existed, since those all fit in the low word.
    #[default(0u32)]
    pub probe_count_hi: u32,
}

#[table(accessor = swarm, public, index(accessor = swarm_source, btree(columns = [source_x, source_y])), index(accessor = swarm_target, btree(columns = [target_x, target_y])))]
pub struct Swarm {
    #[primary_key]
    #[auto_inc]
    pub swarm_id: u64,
    #[index(btree)]
    pub owner_id: Identity,
    /// Endpoints are indexed by the `swarm_source` / `swarm_target` composites above, not
    /// per column; see `Planet.position_x` for why the composite is the whole story.
    pub source_x: i32,
    pub source_y: i32,
    pub target_x: i32,
    pub target_y: i32,
    /// Indexed for the "under attack" lookup, and so the client can subscribe to
    /// swarms inbound at its own planets with a join rather than by position.
    #[index(btree)]
    pub target_planet_id: u64,
    pub probe_count: u32,
    pub launch_time: Timestamp,
    pub arrival_time: Timestamp,
    /// Non-zero when this swarm targets a sun instead of a planet. On arrival its
    /// probes convert at SUPERPROBE_COST:1 into super-probes and fight the sun.
    /// 0 = "targets a planet". Indexed for the same reason as `target_planet_id`.
    #[index(btree)]
    pub target_sun_id: u64,
    /// Non-zero when this swarm targets a base, to capture or to reinforce it. Like a
    /// sun-bound swarm it carries probes and converts at SUPERPROBE_COST on arrival, since
    /// a base's garrison is in super-probes. Indexed for the same reason as the other two
    /// target columns.
    ///
    /// Declared last, with a default, so adding it is a non-breaking migration; see
    /// `Galaxy.created_at` for why a column added in the middle will not publish.
    #[index(btree)]
    #[default(0)]
    pub target_base_id: u64,
    /// Non-zero when this swarm targets a comet. A comet's garrison is in probes, like a
    /// planet's, so nothing converts on arrival: this is an ordinary planet fight that
    /// happens to be against a body on its own table. Indexed like the others.
    #[index(btree)]
    #[default(0)]
    pub target_meteorite_id: u64,
    /// High 32 bits of the payload; see `Planet.probe_count_hi`.
    #[default(0u32)]
    pub probe_count_hi: u32,
}

#[table(accessor = swarm_arrival_schedule, scheduled(process_swarm_arrival))]
pub struct SwarmArrivalSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    pub swarm_id: u64,
}

/// Balance scalars, generated from shared/balance.json. Every value below that reads
/// `balance::X` is authored there and nowhere else; the doc comment stays here.
mod balance;
/// The promotion calendar: pack sales and double-invite campaigns.
mod promo;
/// Generates `balance.rs` from the same JSON, and fails while it is stale.
#[cfg(test)]
mod balance_codegen;
mod launch_spec;
mod base_modules;
mod migrations;
/// Game logs and chat: the per-player event log, global chat, and per-clan chat.
mod chat;
/// Server-facing auth plumbing: service identity, credit grants, attestation, email
/// verification, and web push. Called only from client/server.ts, never from another
/// reducer in this crate.
mod auth;
/// The Command Center: saved queries over the caller's own bodies, run once, saved as
/// a preset, or scheduled to continue across many bodies.
mod command;
/// Clan reducers: create, invite, join, leave, manage roles, disband. Named
/// `clan_ops` because `clan` is already the accessor trait `#[table(accessor = clan)]`
/// generates.
mod clan_ops;
/// Row-level security: which rows of a `public` table each connected identity may read.
/// See its own doc comment for what is and is not covered and why.
mod rls;
/// Moderators: bans, mutes, warnings, name and automation resets, removal.
mod moderation;
#[allow(unused_imports)]
mod rate_bucket;
#[allow(unused_imports)]
use moderation::*;
#[allow(unused_imports)]
use chat::*;
#[allow(unused_imports)]
use auth::*;
#[allow(unused_imports)]
use command::*;
#[allow(unused_imports)]
use clan_ops::*;

use base_modules::{
    add_field_effect, after_jump, before_jump, field_bonus, field_effect_applies, field_mult,
    fit_defence_pct, fit_energy_per_tick, fit_has_shipyard, fit_radius, has_field_effect,
    jump_check, jump_loss_pct, max_module_radius, next_step, open_fit, stack_field_bonuses,
    BaseFit, BaseLine, FieldEffect, Fit, GateFacts, LEGACY_MODULES,
};
use launch_spec::{
    arriving_units, loss_free_payload, small_send_threshold, payload_floor, payload_to_deliver,
    planet_relay_firing_threshold, planet_relay_threshold_range, relay_firing_threshold,
    relay_targets_upper_tier, relay_threshold_range, same_tier, unit_cost, LaunchKind,
};

#[table(accessor = attack_automation, public)]
pub struct AttackAutomation {
    #[primary_key]
    pub source_planet_id: u64,
    #[index(btree)]
    pub owner_id: Identity,
    pub target_planet_id: u64,
    /// Non-zero when this planet auto-attacks a sun instead of a planet. A planet
    /// has one auto-target: setting a sun target clears any planet target and
    /// vice-versa (the row's PK is `source_planet_id`).
    pub target_sun_id: u64,
    /// Probe count at which this automation fires (player-configurable, 10..=1000).
    pub threshold: u32,
    /// Non-zero when this planet relays into a base instead of a planet or sun. A base
    /// carries no automation of its own, so a relay pointed at one is how it gets fed;
    /// with a network of them and no other mechanism, this is not optional.
    ///
    /// A planet still has exactly one auto-target: setting any of the three clears the
    /// other two. Declared last with a default, as a non-breaking migration.
    #[index(btree)]
    #[default(0)]
    pub target_base_id: u64,
    /// When this automation last fired, or `UNIX_EPOCH` if it never has. Gates firing to
    /// at most once per `AUTOMATION_MIN_FIRE_INTERVAL_MS` — see `reschedule_planet_automation`
    /// — so a burst of arrivals cannot chain-fire it faster than its own level floor
    /// implies. `UNIX_EPOCH` is the correct default for every pre-existing row, not merely
    /// a safe one: "never fired" is exactly the state that lets an automation already
    /// running in production fire on its next opportunity, with no delay imposed by the
    /// migration itself. Declared last with a default, as a non-breaking migration.
    #[default(Timestamp::UNIX_EPOCH)]
    pub last_fired_at: Timestamp,
}

/// When a cleared relay last fired, kept only while its firing gap is still running.
///
/// Clearing a relay deletes its row and the `last_fired_at` with it, so clearing and
/// re-setting it used to make it fire again at once: two bulk calls re-fired up to 200
/// relays, with no regard for `AUTOMATION_MIN_FIRE_INTERVAL_MS`. The clear paths park the
/// timestamp here and the set paths take it back. Keyed by `NamedBody::key`, so a planet
/// and a sun sharing an id never collide. Private: nothing on the client reads it.
#[table(accessor = relay_cooldown)]
pub struct RelayCooldown {
    #[primary_key]
    pub body_key: u64,
    pub last_fired_at: Timestamp,
}

/// Park a cleared relay's `last_fired_at`, if its firing gap has not run out yet. One that
/// has is no different from a relay that never fired, so nothing is written for it.
fn park_relay_cooldown(ctx: &ReducerContext, body: NamedBody, last_fired_at: Timestamp) {
    if ctx.timestamp >= cooldown_clears_at(last_fired_at) {
        return;
    }
    let body_key = body.key();
    ctx.db.relay_cooldown().body_key().delete(body_key);
    ctx.db.relay_cooldown().insert(RelayCooldown { body_key, last_fired_at });
}

/// The `last_fired_at` a relay being set on `body` starts from: the later of its current
/// row's (`existing`) and whatever a clear parked, which is removed here.
fn resume_relay_cooldown(ctx: &ReducerContext, body: NamedBody, existing: Option<Timestamp>) -> Timestamp {
    let body_key = body.key();
    let parked = ctx.db.relay_cooldown().body_key().find(body_key).map(|r| r.last_fired_at);
    if parked.is_some() {
        ctx.db.relay_cooldown().body_key().delete(body_key);
    }
    existing.unwrap_or(Timestamp::UNIX_EPOCH).max(parked.unwrap_or(Timestamp::UNIX_EPOCH))
}

#[table(accessor = upgrade_automation, public)]
pub struct UpgradeAutomation {
    #[primary_key]
    pub planet_id: u64,
    #[index(btree)]
    pub owner_id: Identity,
}

/// The one `service_config` row's key. Written once by `init`, read by `require_service`.
const SERVICE_CONFIG_KEY: &str = "service";

#[table(accessor = service_config, private)]
pub struct ServiceConfig {
    #[primary_key]
    pub key: String,
    pub service_identity: Identity,
}

/// One row per fully-processed Stripe checkout session. The webhook can be
/// delivered more than once (Stripe guarantees at-least-once), so `grant_credits`
/// records the session id and no-ops on any redelivery — a purchase is granted
/// exactly once. Private: clients never read it.
#[table(accessor = processed_purchase, private)]
pub struct ProcessedPurchase {
    #[primary_key]
    pub session_id: String,
    pub timestamp: Timestamp,
}

/// One row per completed one-time data migration, keyed by a stable name.
///
/// `migration_update` runs on EVERY deploy (see scripts/publish-*.sh), so historically
/// each migration had to be "self-draining" — it deleted the source rows it read. A
/// migration that cannot drain (because players immediately recreate the state it
/// touched) guards itself with `migration_done` / `mark_migration_done` instead.
///
/// For the tech re-pricings this row does double duty: the quadratic and the depth
/// re-pricing markers are also the switches that select the live tech cost curve (see
/// `live_tech_curve`). That is
/// deliberate — it collapses "has the migration run?" and "which prices are live?" into
/// one fact, so they can never disagree. Private: clients never read it.
#[table(accessor = applied_migration, private)]
pub struct AppliedMigration {
    #[primary_key]
    pub name: String,
    pub applied_at: Timestamp,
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

/// Drives the periodic galaxy-capacity check (`process_galaxy_maintenance`). A single
/// repeating row at GALAXY_MAINTENANCE_INTERVAL_MS, armed by `ensure_world_loops`.
/// Drives the base sweep. A single repeating row at BASE_MAINTENANCE_INTERVAL_MS.
///
/// Deliberately its OWN loop rather than a few lines inside `process_galaxy_maintenance`.
/// That reducer already walks every planet of every ready galaxy, and the number of bases is
/// player-driven and unbounded; bolting an uncapped second scan onto it would put both under
/// one execution budget, and a reducer that runs out rolls back its whole transaction. The
/// border tolls, the black-hole consumption and galaxy creation all live in that tick, and
/// none of them should be able to stop because somebody raised too many bases.
#[table(accessor = base_maintenance_schedule, scheduled(process_base_maintenance))]
pub struct BaseMaintenanceSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
}

/// How far a base's energy payout has got since its anchor (`Base.superprobes` at
/// `Base.last_update_tick`). Private on purpose: the maintenance sweep moves it once a
/// minute per supplied base, which is exactly the churn that used to be a public `base`
/// row rewrite broadcast to every client.
///
/// Read only through `base_ticks_owed`, which measures both ends from the base's CURRENT
/// anchor, so a row left behind by a re-anchor (`paid_through_ms` below the new anchor)
/// owes nothing rather than something. A missing row means nothing has been paid since the
/// anchor. `settle_base` deletes the row whenever it moves the anchor, and `remove_base`
/// with the base.
#[table(accessor = base_payout)]
pub struct BasePayout {
    #[primary_key]
    pub base_id: u64,
    pub paid_through_ms: u64,
}

#[table(accessor = galaxy_maintenance_schedule, scheduled(process_galaxy_maintenance))]
pub struct GalaxyMaintenanceSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
}



/// A galaxy: a spiral disk of radius GALAXY_RADIUS centered at (center_x, center_y),
/// with one black hole at its center. The whole world is many of these, placed so their
/// disks never overlap (see `create_galaxy`). Each carries its own generation `seed`.
#[table(accessor = galaxy, public)]
pub struct Galaxy {
    #[primary_key]
    #[auto_inc]
    pub galaxy_id: u64,
    pub center_x: i32,
    pub center_y: i32,
    /// Per-galaxy spiral seed (deterministic layout). Was `GameState.world_seed`.
    pub seed: u64,
    /// Up-front generation finished — players may spawn here.
    pub ready: bool,
    /// Percentage of a swarm destroyed at this galaxy's border. `UNREACHABLE_LOSS_PCT` means
    /// unreachable: no launch from outside is accepted at all.
    ///
    /// This is the galaxy's STATE, not a function of its age. Age only sets the ceiling
    /// (`galaxy_border_toll`): a galaxy created to shelter spawns starts at
    /// `UNREACHABLE_LOSS_PCT`, holds there for `GALAXY_GRACE_PERIOD_MS` after `created_at`
    /// and then falls `BORDER_TOLL_DECAY_PCT_PER_DAY` per day to 0, while a galaxy created
    /// open (`GalaxyKind::Open`) starts at 0 and stays there for life, conquest included,
    /// because every writer goes through `next_border_toll`. Which of the two a galaxy is is
    /// read back off this column and nowhere else: `accepts_spawns` and
    /// `is_free_open_galaxy`.
    ///
    /// The resolved percentage is stored rather than recomputed from `created_at` on every
    /// read, and that is what makes the client able to show it: it already subscribes to
    /// this column in full (`SELECT * FROM galaxy`).
    ///
    /// Written only by `process_galaxy_maintenance` (plus the service-only `age_galaxy` and
    /// one migration), so it is at most GALAXY_MAINTENANCE_INTERVAL_MS stale. The default is
    /// the legacy flat toll, which is harmless under the clamp: rows that predate
    /// `created_at` are dated past a zero toll by `migrate_legacy_galaxy_creation_dates` and
    /// land at 0 either way, and any row that has seen one refresh already holds exactly
    /// what its age implies.
    #[default(90u32)]
    pub cross_loss_pct: u32,
    /// When this galaxy was created (`create_galaxy`), which is what `cross_loss_pct`'s
    /// grace period and decay count from.
    ///
    /// Appended at the END of the table on purpose. SpacetimeDB auto-migrates a new column
    /// added last; putting one in the middle reads as a column REORDER, which it refuses to
    /// publish without a hand-written migration. Keep new columns here.
    ///
    /// Existing rows default to `Timestamp::UNIX_EPOCH`, which reads as "created long ago"
    /// and so correctly skips the grace period for every galaxy that predates it.
    #[default(Timestamp::UNIX_EPOCH)]
    pub created_at: Timestamp,
}

/// The contested garrison at a galaxy's center. Fed by super-probe swarms that convert
/// MEGAPROBE_COST:1 into megaprobes on arrival; combat flips ownership like a sun. When
/// its owner holds BLACK_HOLE_COLLAPSE_THRESHOLD megaprobes they may collapse the galaxy.
#[table(accessor = black_hole, public, index(accessor = black_hole_pos, btree(columns = [position_x, position_y])))]
pub struct BlackHole {
    #[primary_key]
    pub galaxy_id: u64,
    /// Position is indexed by the `black_hole_pos` composite above, the same shape as
    /// `planet_pos` / `sun_pos` / `base_pos` / `meteorite_pos` — a point lookup on the exact
    /// cell, which is what `cell_occupied` needs. One row per galaxy, but the comet-spawn
    /// path probes this once per placement attempt across every ready galaxy, so a linear
    /// scan here would be O(attempts x galaxies), not O(attempts).
    pub position_x: i32, // = galaxy center
    pub position_y: i32,
    pub owner_id: Option<Identity>,
    pub probe_count: u32, // megaprobe garrison
    /// Megaprobes this black hole's own instability has eaten so far, lifetime total.
    ///
    /// The consumption curve is keyed to the GALAXY's age, not to how long the garrison has
    /// been standing (`megaprobes_consumed_by`), so a tick cannot just subtract a rate: at
    /// one megaprobe a day a 30 s tick owes 0.0003 of one and every tick would truncate to
    /// nothing forever. Storing the running total instead lets `consume_unstable_black_holes`
    /// apply exactly the increment the curve owes since it last looked, which also makes the
    /// pass idempotent and leaves a refilled garrison on the same clock as an untouched one.
    ///
    /// Appended at the END of the table, for the reason `Galaxy.created_at` spells out: a
    /// column added last auto-migrates, one inserted in the middle reads as a reorder and
    /// will not publish. Keep new columns here.
    #[default(0u64)]
    pub consumed_megaprobes: u64,
    /// High 32 bits of the garrison; see `Planet.probe_count_hi`.
    #[default(0u32)]
    pub probe_count_hi: u32,
}

/// A temporary planet worth METEORITE_REWARD_CREDITS to whoever owns it at `expires_at`.
///
/// Player-facing name: comet. `meteorite` throughout the code, which is the older name;
/// renaming the table and renaming its shape in one change would make the diff unreadable.
///
/// Its own table since bases made that the house pattern. It used to be an ordinary
/// `planet` row plus a marker carrying the deadline, which meant six rules about comets
/// lived as `if` branches inside functions about planets: produces nothing, cannot be
/// upgraded, cannot be gifted, does not count toward `planet_count`, cannot be a spawn
/// home, and refuses two Command Center actions. A comet is simply not a planet now, so
/// none of those functions has to remember it.
///
/// Two of those rules became absent columns rather than branches. There is no `level`,
/// because a comet cannot be upgraded, and no `last_update_tick`, because it produces
/// nothing and its garrison only ever moves through combat.
///
/// Subscribed whole, unlike planets, which the client takes one viewport chunk at a time
/// and drops below galaxy zoom. That is the only reason anyone finds a comet inside its
/// hour.
///
/// Canonical name `meteorite2`: the primary key changed from `planet_id` to its own
/// sequence, which SpacetimeDB cannot apply in place. See `migrations.rs`.
#[table(accessor = meteorite2, name = "meteorite2", public,
        index(accessor = meteorite_pos, btree(columns = [position_x, position_y])))]
pub struct Meteorite {
    #[primary_key]
    #[auto_inc]
    pub meteorite_id: u64,
    /// Deliberately NOT indexed, for the reason `Planet.owner_id` spells out: SpacetimeDB
    /// cannot index-filter an `Option`. `owner_key` below is the subscribable mirror.
    pub owner_id: Option<Identity>,
    #[index(btree)]
    pub owner_key: Identity,
    #[index(btree)]
    pub galaxy_id: u64,
    /// Indexed by the `meteorite_pos` composite above, not per column; see
    /// `Planet.position_x`.
    pub position_x: i32,
    pub position_y: i32,
    /// PROBES, like a planet's. Unlike a base, nothing about a comet changes unit.
    pub probe_count: u32,
    pub expires_at: Timestamp,
    /// High 32 bits of the garrison; see `Planet.probe_count_hi`.
    #[default(0u32)]
    pub probe_count_hi: u32,
}

/// Drives meteorite spawning. A single repeating row at METEORITE_SPAWN_INTERVAL_MS
/// (armed by `ensure_world_loops`); each tick seeds one meteorite per ready galaxy.
#[table(accessor = meteorite_spawn_schedule, scheduled(process_meteorite_spawn))]
pub struct MeteoriteSpawnSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
}

/// One-shot per comet, fired at its `expires_at` to pay out and remove it.
///
/// Canonical name `meteorite_expiry_schedule2`: the key it carries changed from a planet id
/// to the comet's own id, and 2.8.3 refuses that as a column removal on a live table. A
/// scheduled table also cannot have its schedule taken off or repointed, so the original
/// name stays bound to a stub reducer in `migrations.rs` until a later deploy drops it once
/// it is empty. Same treatment `sun_production_schedule` had.
#[table(accessor = meteorite_expiry_schedule2, name = "meteorite_expiry_schedule2", scheduled(process_meteorite_expiry_v2))]
pub struct MeteoriteExpirySchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    #[index(btree)]
    pub meteorite_id: u64,
}

/// A player's shareable invite code, the `<code>` in `.../?ref=<code>`. Same shape as
/// `guest_fingerprint`: the opaque token is the primary key, because that is the lookup
/// redemption performs, and the account it resolves to is an indexed column.
///
/// Issued on demand by `ensure_referral_code` rather than at account creation. Most
/// players never open the invite UI, so most accounts never need a row, and generating
/// lazily also means the deploy needs no backfill for existing accounts.
///
/// Codes are never rotated. A link outlives the session that created it — it sits in
/// somebody's chat history — so reissuing one would silently break every copy already
/// shared.
///
/// `private`, not `public`: a code is only useful if nobody but its owner can read it off
/// the wire and redeem harvested codes for themselves. The owner reads their code through
/// the `/api/invite-code` Express route instead, which resolves the caller from their
/// SpacetimeDB token and queries this table with the service account's own access.
///
/// This predates row-level security (see `rls.rs`), which is now available and would let
/// this table become `public` plus an owner-scoped rule, retiring the Express route. Left
/// as `private` for now — this file is not the place to also change the client's referral
/// panel and an HTTP contract.
///
/// Canonical name `referral_code2`: renamed to drop a dead `created_at` column; see the
/// note in `migrations.rs`.
#[table(accessor = referral_code2, name = "referral_code2", private)]
pub struct ReferralCode {
    #[primary_key]
    pub code: String,
    #[index(btree)]
    pub identity: Identity,
}

/// One row per invited player, written by the brand-new-account branch of
/// `play_as_guest_inner` when the client arrives carrying a valid code.
///
/// The invitee is the primary key. That single fact carries three invariants: a player is
/// referred at most once ever, the relationship cannot be re-attributed later, and the
/// payout has a natural idempotency marker with nowhere else to hide.
///
/// `paid` is indexed because `process_referral_rewards` sweeps this table every minute
/// and only ever wants the unpaid rows. Without the index that sweep would scan a table
/// which only ever grows; with it, the cost tracks the pending set, which drains as
/// rewards land. `Player.eliminated` carries a btree index for the same reason.
///
/// `private`, not `public`, for the same reason as `referral_code2` above: this table
/// records who invited whom, and a `public` table is readable by any client in full, not
/// just the rows a well-behaved query asks for. A referrer counts their own invites
/// through the `/api/invite-code` Express route.
///
/// Canonical name `referral2`: renamed to drop a dead `created_at` column; see the note
/// in `migrations.rs`.
#[table(accessor = referral2, name = "referral2", private)]
pub struct Referral {
    #[primary_key]
    pub invitee: Identity,
    #[index(btree)]
    pub referrer: Identity,
    #[index(btree)]
    pub paid: bool,
    /// Times REFERRAL_REWARD_CREDITS this invite pays, fixed when the row is written:
    /// REFERRAL_CAMPAIGN_MULTIPLIER if the invitee joined during an invite campaign,
    /// otherwise 1. Every row older than the column predates the campaigns, so 1 is the
    /// correct backfill.
    #[default(1u8)]
    pub reward_multiplier: u8,
}

/// Drives `process_referral_rewards`. A single repeating row at REFERRAL_CHECK_INTERVAL_MS,
/// the same shape as `meteorite_spawn_schedule`.
#[table(accessor = referral_check_schedule, scheduled(process_referral_rewards))]
pub struct ReferralCheckSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
}

/// Scheduled driver that generates one galaxy a horizontal band at a time so a single
/// reducer never has to evaluate the whole disk (which would blow the energy budget).
#[table(accessor = galaxy_gen_schedule, scheduled(process_galaxy_gen))]
pub struct GalaxyGenSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    /// Next LOCAL row (y, relative to the galaxy center) to process; advances by
    /// GALAXY_GEN_BAND_ROWS each tick.
    pub next_y: i32,
    /// Galaxy being generated.
    pub galaxy_id: u64,
}

const MAX_LOGS_PER_PLAYER: usize = balance::MAX_LOGS_PER_PLAYER;
const LOG_GROUP_WINDOW_MS: u64 = balance::LOG_GROUP_WINDOW_MS;
const MAX_CHAT_MESSAGES: usize = 100;
const MAX_CLAN_CHAT_MESSAGES: usize = 100;
const MAX_CHAT_MESSAGE_LENGTH: usize = balance::MAX_CHAT_MESSAGE_LENGTH;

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

/// Chat cooldown state, one row per account (primary identity), shared by global and clan
/// chat. A token bucket of `CHAT_BURST_MAX` messages refilled one per `CHAT_REGEN_MS`, plus
/// the previous message for duplicate rejection. A missing row means a full bucket.
///
/// Private: the client only maps the `ERR_CHAT_*` refusal codes to a message, and nothing
/// here needs to reach any other player. Not cleared by restart or elimination, like
/// `PlayerActionMeter`.
#[table(accessor = chat_rate, private)]
#[derive(Clone, Debug, PartialEq)]
pub struct ChatRate {
    #[primary_key]
    pub identity: Identity,
    /// Messages left as of `tick_ms`.
    pub tokens: u32,
    /// Millis since the epoch that `tokens` is stamped at.
    pub tick_ms: u64,
    /// The cleaned text of the last accepted message, lowercased.
    pub last_content: String,
    /// Millis since the epoch of the last accepted message.
    pub last_sent_ms: u64,
}

/// Row id of the `chat_head` singleton. The table holds exactly this one row.
const CHAT_HEAD_ID: u64 = 0;

/// The newest global chat message, as two scalars.
///
/// Exists so a client can render the unread dot without holding `chat_message`. The
/// hundred-message backlog is two strings per row and every client used to carry all of it
/// for the whole session, to answer one question: is there something in there I have not
/// read? That question needs only the newest id and who sent it, so the backlog itself now
/// streams only while the chat panel is open.
///
/// "Unread" is `latest_message_id > last_seen_chat_id && latest_sender != me`. Reading only
/// the newest message would miss an older unread one if the newest were mine — but sending
/// a global message requires the chat panel open on the global tab, and that is exactly
/// what fires `mark_chat_seen`. So a newest-message-is-mine state always comes with
/// `last_seen_chat_id` already caught up, and the two rules agree.
#[table(accessor = chat_head, public)]
pub struct ChatHead {
    #[primary_key]
    pub id: u64,
    pub latest_message_id: u64,
    pub latest_sender: Identity,
}

#[table(accessor = clan_chat_message, public)]
pub struct ClanChatMessage {
    #[primary_key]
    #[auto_inc]
    pub message_id: u64,
    #[index(btree)]
    pub clan_id: u64,
    #[index(btree)]
    pub sender_identity: Identity,
    pub sender_name: String,
    pub content: String,
    pub timestamp: Timestamp,
}

/// Canonical name `game_log2`: renamed to drop a dead `planet_id` column (the client
/// focuses a log entry via `planet_x`/`planet_y`); see the note in `migrations.rs`.
#[table(accessor = game_log2, name = "game_log2", public)]
pub struct GameLog {
    #[primary_key]
    #[auto_inc]
    pub log_id: u64,
    #[index(btree)]
    pub player_id: Identity,
    pub log_type: String,
    pub planet_x: i32,
    pub planet_y: i32,
    /// Time of the latest event the row stands for; moved forward when a repeat is merged in.
    pub timestamp: Timestamp,
    pub detail: String,
    /// Who caused the event, for grouping repeats (see `insert_log_from`). `Identity::ZERO`
    /// for rows that never group, which is also what every row written before grouping
    /// existed reads as, so none of them is ever merged into.
    #[default(Identity::ZERO)]
    pub actor: Identity,
    /// How many events this row stands for. 1 unless repeats were merged into it; every
    /// pre-existing row was exactly one event.
    #[default(1u32)]
    pub event_count: u32,
}

/// Canonical name `clan2`: renamed to drop a dead `timestamp` column; see the note in
/// `migrations.rs`.
#[table(accessor = clan2, name = "clan2", public)]
pub struct Clan {
    #[primary_key]
    #[auto_inc]
    pub clan_id: u64,
    pub name: String,
    #[index(btree)]
    pub name_lower: String,
    pub leader: Identity,
}

/// Per-player tech upgrades, one row per (player, type); the ids are the `TECH_*`
/// constants (0-8 probe techs, 9-12 base techs, 13-20 field effects). Probe techs act on the
/// owner's planets and swarms everywhere, base techs on the owner's bases only.
/// Upgrades are bought and owned by individual players using their own `Player.energy`.
///
/// `private`: the source of truth for `PlayerTech` (below), which is what the client
/// actually subscribes to. Nothing in the browser ever reads this table directly, so unlike
/// its neighbours it needs no row-level security rule in `rls.rs` — private already means
/// nobody but the owner (the service account) can read it.
#[table(accessor = player_upgrade, private)]
pub struct PlayerUpgrade {
    #[primary_key]
    #[auto_inc]
    pub upgrade_id: u64,
    #[index(btree)]
    pub player_id: Identity,
    pub upgrade_type: u8,
    pub level: u32,
}

/// The same levels as `PlayerUpgrade`, one row per player instead of one per type.
///
/// Exists purely to shrink what every client holds. Combat and travel previews need OTHER
/// players' tech levels — a defence level changes what an attack is predicted to do — so
/// this is the one owner-shaped table a client subscribes to in full. In the
/// row-per-upgrade shape that is a row per level per player, each repeating a 32-byte
/// `Identity` and paying a row's overhead, for one small integer: ~45 bytes per level, times
/// every player, on every client, for the whole session. Here it is one row of `u8`s.
///
/// `u8` per level because `MAX_UPGRADE_LEVEL` is 100. Widen the column, not the clamp, if
/// that ever goes above 255.
///
/// `PlayerUpgrade` remains the source of truth and keeps its `upgrade_id` identity and
/// re-spec bookkeeping; this is a derived mirror, rebuilt wholesale by `put_player_tech`
/// rather than incremented, so it cannot drift. Dropping the old table is not possible
/// without `--delete-data`, which the publish scripts refuse, so it simply stops being
/// subscribed.
///
/// A row exists iff the player has at least one non-zero level; readers treat a missing
/// row as all-zeroes. Carrying all-zero rows would put one on the wire for every account
/// that never touches the tech panel, which is the cost this table exists to avoid.
#[table(accessor = player_tech, public)]
pub struct PlayerTech {
    #[primary_key]
    pub player_id: Identity,
    pub velocity: u8,
    pub construction: u8,
    pub defense: u8,
    pub toughness: u8,
    pub conversion: u8,
    /// The four techs added after this table shipped. Declared last, each with a
    /// `#[default(0)]`, so adding them is a non-breaking migration: SpacetimeDB backfills
    /// every pre-existing row rather than refusing to publish without `--delete-data`, and 0
    /// is exactly the level a player who has never bought one should read at.
    ///
    /// `migrate_backfill_player_tech` then recomputes the whole row from `player_upgrade`,
    /// so a player who somehow held a level before the column existed is corrected too.
    #[default(0)]
    pub assault: u8,
    #[default(0)]
    pub salvage: u8,
    #[default(0)]
    pub navigation: u8,
    #[default(0)]
    pub terraforming: u8,
    /// The base techs and field effects of the tech-tree redesign, same reasoning as the
    /// four above: declared last, each `#[default(0)]`, which is the level every existing
    /// player holds.
    #[default(0)]
    pub refining: u8,
    #[default(0)]
    pub bombard: u8,
    #[default(0)]
    pub ramparts: u8,
    #[default(0)]
    pub express: u8,
    #[default(0)]
    pub habitat: u8,
    #[default(0)]
    pub siphon: u8,
    #[default(0)]
    pub staging: u8,
    #[default(0)]
    pub breach: u8,
    #[default(0)]
    pub bunker: u8,
    #[default(0)]
    pub shield: u8,
    #[default(0)]
    pub accelerator: u8,
    #[default(0)]
    pub interdictor: u8,
}

/// Cosmetic items a player owns (bought with credits): skins (animations), particle
/// effects and paid emotes, distinguished by `item_kind`. Free emotes have no row.
#[table(accessor = player_unlock, public)]
pub struct PlayerUnlock {
    #[primary_key]
    #[auto_inc]
    pub unlock_id: u64,
    #[index(btree)]
    pub player_id: Identity,
    /// 0 = animation/skin, 1 = particle effect, 2 = emote (`ITEM_KIND_EMOTE`).
    pub item_kind: u8,
    /// Item id within its kind: matches the client `ANIMATIONS` registry for kind 0,
    /// `PARTICLE_EFFECTS` for kind 1, or `EMOTES` for kind 2.
    pub item_id: u32,
}

/// Tutorial quests a player has completed. One row per (player, quest_kind).
///
/// Completion is stored rather than derived on the client: the client's planet cache is a
/// viewport window (see the chunk subscriptions in `client/src/db.ts`), so a client-side
/// check flips back to "not done" as soon as the camera moves away from the player's own
/// planets. Rows are only ever inserted, never deleted — each quest pays
/// `QUEST_REWARD_CREDITS` once per account, so `restart_player` and `reset_world` leave them
/// alone, the same way they leave credits and tech alone. `skip_tutorial` also writes them,
/// and pays nothing for the quests it records.
///
/// Canonical name `player_quest2`: renamed to drop a dead `completed_at` column; see the
/// note in `migrations.rs`.
#[table(accessor = player_quest2, name = "player_quest2", public)]
pub struct PlayerQuest {
    #[primary_key]
    #[auto_inc]
    pub quest_row_id: u64,
    #[index(btree)]
    pub player_id: Identity,
    /// See the `QUEST_*` constants: 0 = conquer a planet, 1 = upgrade a planet, 2 = conquer a sun,
    /// 3 = expand, 4 = gather.
    pub quest_kind: u8,
}

/// Time-limited feature access bought with credits. One row per (player, feature);
/// renewing before expiry extends the existing period rather than restarting it, so
/// a player never loses paid days by renewing early.
///
/// Public like `player_unlock`, and read client-side to lock/unlock the feature's UI.
/// The client mirror is advisory only — every gated reducer re-checks via
/// `require_feature`.
#[table(accessor = feature_subscription, public)]
pub struct FeatureSubscription {
    #[primary_key]
    #[auto_inc]
    pub subscription_id: u64,
    #[index(btree)]
    pub player_id: Identity,
    /// See the `FEATURE_*` constants. 1 = Command Center.
    pub feature_id: u32,
    /// Access lasts while this is strictly in the future. `sweep_expired_rows` deletes the
    /// row hourly once it has run out; renewing then starts a new period, as it would anyway.
    pub expires_at: Timestamp,
}

/// A temporary boost bought with credits. One row per (player, kind), the invariant
/// `buy_boost` maintains; buying again while it runs extends `expires_at` rather than
/// adding a second row, so a boost never stacks. The kinds and what each costs and does
/// are the `boost` catalogue in shared/balance.json (`BOOSTS`).
///
/// Public and scoped to its owner by `rls.rs`, like `feature_subscription`: the panel
/// reads it to show the boost and to mirror the boosted regen. Advisory there; the server
/// reads the row itself wherever the boost applies.
#[table(accessor = player_boost, public)]
pub struct PlayerBoost {
    #[primary_key]
    #[auto_inc]
    pub boost_id: u64,
    #[index(btree)]
    pub player_id: Identity,
    /// One of the `BOOST_*` kinds.
    pub kind: u8,
    /// Millis since the epoch; active while this is strictly in the future. An expired row
    /// is deleted by `sweep_expired_rows` within the hour. Millis
    /// rather than a `Timestamp`, like `cpu_tick_ms` and the preset timer columns, since
    /// the regen arithmetic that reads it works in millis.
    pub expires_ms: u64,
}

/// One row per ACCOUNT recording the last passed Cloudflare Turnstile check.
///
/// Keyed on the PRIMARY identity, never the device identity. A linked second device that
/// attested into its own row would write somewhere nothing reads — the same bug
/// `grant_credits` and the push-subscription cache both carry comments about.
///
/// Private: the client learns its attestation state over HTTP from Express (which verifies
/// the Turnstile token in the first place), so nothing subscribes to this table.
///
/// Expiry is checked against `ctx.timestamp` at the gate. A row that has run out is
/// indistinguishable from one that was never written, so `sweep_expired_rows` deletes it
/// hourly to keep the table from growing with every account that ever solved a check.
///
/// Canonical name `human_attestation2`: renamed to drop a dead `verified_at` column; see
/// the note in `migrations.rs`.
#[table(accessor = human_attestation2, name = "human_attestation2", private)]
pub struct HumanAttestation {
    #[primary_key]
    pub identity: Identity,
    /// Interactive actions are allowed while this is strictly in the future.
    pub expires_at: Timestamp,
    /// Opaque key for the client address that passed the check, written by Express
    /// (`record_attestation_from`) and charged by `play_as_guest` when the attestation is
    /// spent on a new guest account. Empty on a row written by the legacy
    /// `record_attestation`, which a new guest is refused on until it solves again, so an
    /// attestation from before the cap existed cannot skip it.
    #[default("")]
    pub ip_key: String,
}

/// Whether the browser check is enforced, as one row keyed `"attestation"`.
///
/// The switch lives in the database rather than in the module binary so that turning
/// enforcement off is a Railway variable change plus a restart, not a republish. Express
/// pushes the current value on every service connect (see `set_attestation_enforcement`),
/// derived from whether `TURNSTILE_SECRET_KEY` is configured.
///
/// A MISSING ROW MEANS NOT ENFORCING, and that default is load-bearing: a freshly published
/// database — every local dev database and the e2e test database — has no row, so the gate
/// is inert until something deliberately turns it on. Without that, the whole Playwright
/// suite would have to solve a captcha to spawn.
#[table(accessor = attestation_config, private)]
pub struct AttestationConfig {
    #[primary_key]
    pub key: String,
    pub enforce: bool,
}

/// Canonical name `clan_member2`: renamed to drop a dead `timestamp` column; see the note
/// in `migrations.rs`.
#[table(accessor = clan_member2, name = "clan_member2", public)]
pub struct ClanMember {
    #[primary_key]
    #[auto_inc]
    pub member_id: u64,
    #[index(btree)]
    pub clan_id: u64,
    #[index(btree)]
    pub player_id: Identity,
    /// Member rank within the clan: 0 = member, 1 = leader. The clan owner is
    /// identified by `Clan.leader` and is not represented here.
    pub role: u8,
}

/// Canonical name `clan_invite2`: renamed to drop a dead `timestamp` column; see the note
/// in `migrations.rs`.
#[table(accessor = clan_invite2, name = "clan_invite2", public)]
pub struct ClanInvite {
    #[primary_key]
    #[auto_inc]
    pub invite_id: u64,
    #[index(btree)]
    pub clan_id: u64,
    #[index(btree)]
    pub to_player: Identity,
    pub from_player: Identity,
}

// ── Sun tables ────────────────────────────────────────────────────────────────

/// Canonical name `sun2`: renamed to drop a dead `last_update_tick` column (the sun
/// garrison is fed only by combat; there is no production timer to materialize); see the
/// note in `migrations.rs`. Rows were renumbered by `migrate_sun_split`, which also
/// rewrote every stored `sun_id` reference.
#[table(accessor = sun2, name = "sun2", public, index(accessor = sun_pos, btree(columns = [position_x, position_y])))]
pub struct Sun {
    #[primary_key]
    #[auto_inc]
    pub sun_id: u64,
    /// Indexed by the `sun_pos` composite above, not per column; see `Planet.position_x`.
    pub position_x: i32,
    pub position_y: i32,
    pub owner_id: Option<Identity>,
    pub probe_count: u32,
    /// Galaxy this sun belongs to.
    #[index(btree)]
    pub galaxy_id: u64,
    /// Mirror of `owner_id`; see `Planet.owner_key`. Written only by `put_sun` /
    /// `insert_sun`, and declared last with a default for the same migration reason.
    #[index(btree)]
    #[default(Identity::ZERO)]
    pub owner_key: Identity,
    /// High 32 bits of the garrison; see `Planet.probe_count_hi`.
    #[default(0u32)]
    pub probe_count_hi: u32,
}

/// Canonical name `sun_swarm2`: renamed to drop a dead `source_sun_id` column (arrival
/// resolves by target, and the client draws from `source_x`/`source_y`); see the note in
/// `migrations.rs`.
#[table(accessor = sun_swarm2, name = "sun_swarm2", public, index(accessor = sun_swarm_source, btree(columns = [source_x, source_y])), index(accessor = sun_swarm_target, btree(columns = [target_x, target_y])))]
pub struct SunSwarm {
    #[primary_key]
    #[auto_inc]
    pub swarm_id: u64,
    #[index(btree)]
    pub owner_id: Identity,
    /// Endpoints are indexed by the `sun_swarm_source` / `sun_swarm_target` composites
    /// above, not per column; see `Planet.position_x`.
    pub source_x: i32,
    pub source_y: i32,
    pub target_x: i32,
    pub target_y: i32,
    /// Indexed for the "under attack" lookup. Carries the target GALAXY id when
    /// `target_black_hole` is set, so every read must check that flag first.
    #[index(btree)]
    pub target_sun_id: u64,
    pub probe_count: u32,
    pub launch_time: Timestamp,
    pub arrival_time: Timestamp,
    /// When true the swarm targets a galaxy's black hole (at target_x/target_y),
    /// not a sun; arriving super-probes convert MEGAPROBE_COST:1 into megaprobes.
    pub target_black_hole: bool,
    /// High 32 bits of the payload; see `Planet.probe_count_hi`.
    #[default(0u32)]
    pub probe_count_hi: u32,
    /// Launched from one of the owner's bases (a Shipyard launch or a Warp Gate jump), so the
    /// owner's Bombard scales it in combat on arrival. False for every swarm a sun launched,
    /// which is what every row that predates the column was.
    #[default(false)]
    pub from_base: bool,
    /// Nonzero for a base relay's swarm (`BaseRelayAutomation`): it lands on this base, and
    /// `target_sun_id` is 0. Checked before `target_black_hole` and `target_sun_id`. 0 for
    /// every row that predates the column, none of which aimed at a base.
    #[default(0u64)]
    #[index(btree)]
    pub target_base_id: u64,
}

#[table(accessor = sun_swarm_arrival_schedule, scheduled(process_sun_swarm_arrival))]
pub struct SunSwarmArrivalSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    pub swarm_id: u64,
}

/// Drives the sun energy payout. A single repeating row at SUN_PRODUCTION_INTERVAL_MS,
/// armed by `ensure_world_loops`; each tick pays every sun owner once.
///
/// Canonical name `sun_production_schedule2`: renamed to drop the retired `sun_id` column
/// (this table used to hold one row per owned sun); see the note in `migrations.rs`.
#[table(accessor = sun_production_schedule2, name = "sun_production_schedule2", scheduled(process_sun_production_v2))]
pub struct SunProductionSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
}

#[table(accessor = sun_attack_automation, public)]
pub struct SunAttackAutomation {
    #[primary_key]
    pub source_sun_id: u64,
    #[index(btree)]
    pub owner_id: Identity,
    pub target_sun_id: u64,
    /// When true the relay targets a galaxy's black hole (target_sun_id holds the
    /// target galaxy_id) and fires at `threshold` super-probes.
    pub target_black_hole: bool,
    /// Super-probe count at which the relay fires, picked by the player within
    /// `relay_threshold_range` for its pairing: from a full conversion up for a black-hole
    /// relay, from a single super-probe up for a sun→sun one, both raised in proportion to
    /// the border toll when the relay crosses a galaxy border.
    pub threshold: u32,
    /// When this relay last fired, or `UNIX_EPOCH` if it never has. See
    /// `AttackAutomation.last_fired_at`, which this mirrors. Declared last with a default,
    /// as a non-breaking migration.
    #[default(Timestamp::UNIX_EPOCH)]
    pub last_fired_at: Timestamp,
}

/// Wakes a sun relay whose firing was held back by `AUTOMATION_MIN_FIRE_INTERVAL_MS` alone.
///
/// A planet relay needs nothing like this: its planet produces, so the scheduler always has
/// a future time to aim at and the cooldown only pushes that time out. A sun produces
/// nothing — its garrison moves only when a swarm lands — so a relay sitting above its
/// threshold inside its cooldown has nothing at all to wake it, and would hold a full
/// garrison until the next arrival happened along. That is a standing order stopping
/// silently, which is why this exists rather than being left to the next combat event.
///
/// At most one row per sun, armed only in that one case and cleared whenever the relay is
/// re-evaluated for any reason — see `reschedule_sun_automation`, which owns both ends.
#[table(accessor = sun_automation_schedule, scheduled(process_sun_automation))]
pub struct SunAutomationSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    #[index(btree)]
    pub source_sun_id: u64,
}

/// A base's standing order to pass super-probes on to another base of its owner's or of an
/// ally's: whenever the garrison holds more than `threshold`, the excess flies to
/// `target_base_id` (`reschedule_base_automation`). The source keeps `threshold`, so a relay
/// never empties the base it runs on. Needs no Shipyard; the swarm flies like a Shipyard
/// launch (rim speed in the void, border tolls, the owner's Express).
///
/// Cleared when the source changes hands (`put_base`) or is removed (`remove_base`), and
/// when the target is gone or no longer friendly at the next evaluation.
#[table(accessor = base_relay_automation, public)]
pub struct BaseRelayAutomation {
    #[primary_key]
    pub source_base_id: u64,
    #[index(btree)]
    pub owner_id: Identity,
    #[index(btree)]
    pub target_base_id: u64,
    /// Super-probes the source keeps; only what is above it is sent.
    pub threshold: u32,
    /// When this relay last fired, `UNIX_EPOCH` if never; see `AttackAutomation.last_fired_at`.
    pub last_fired_at: Timestamp,
}

/// Wakes a base relay held back by `AUTOMATION_MIN_FIRE_INTERVAL_MS` alone, for the reason
/// `SunAutomationSchedule` exists: a base's garrison only grows when something lands, so
/// nothing else would re-evaluate it. At most one row per base, owned by
/// `reschedule_base_automation`.
#[table(accessor = base_automation_schedule, scheduled(process_base_automation))]
pub struct BaseAutomationSchedule {
    #[primary_key]
    #[auto_inc]
    pub scheduled_id: u64,
    pub scheduled_at: ScheduleAt,
    #[index(btree)]
    pub source_base_id: u64,
}

/// A player-raised refinery outside every galaxy, and the only body a player builds rather
/// than finds. Marking a free cell raises one owned by the marker, at level 1 and holding
/// no super-probes: DORMANT (`base_is_dormant`), paying and projecting nothing until its
/// owner supplies it. Taking one off the map is an ordinary attack, so an empty base falls
/// to a single super-probe.
///
/// Its own table rather than a `planet` row wearing a marker, because its garrison is in
/// SUPER-PROBES. Putting that in `Planet.probe_count` would leave every read of that column
/// in this module silently reading the wrong unit, with nothing at the type level to catch
/// it. Sun-like in what it holds and what it pays, planet-like in having levels; unlike
/// either, it carries no automation of its own. No probe tech applies TO a base: it takes no
/// Terraforming discount on its upgrades and no Defense or Toughness in combat. Its owner's
/// base techs do (Refining, Bombard, Ramparts, Express). Its radius counts as friendly
/// influence for the Command Center's location filters (`pos_near_friendly_sun`).
///
/// No `galaxy_id`: a base belongs to no galaxy. `destroy_galaxy` filters `planet` and `sun2`
/// and never sees this table, which is the whole of "a base outlives the galaxy it sits in".
#[table(accessor = base, public, index(accessor = base_pos, btree(columns = [position_x, position_y])))]
pub struct Base {
    #[primary_key]
    #[auto_inc]
    pub base_id: u64,
    /// Deliberately NOT indexed, for the reason `Planet.owner_id` spells out: SpacetimeDB
    /// cannot index-filter an `Option`. `owner_key` below is the subscribable mirror.
    pub owner_id: Option<Identity>,
    /// Indexed by the `base_pos` composite above, not per column; see `Planet.position_x`.
    pub position_x: i32,
    pub position_y: i32,
    /// SUPER-PROBES, not probes. The column name is the point: this is what the marker-table
    /// design would have overloaded.
    pub superprobes: u32,
    /// 1..=MAX_LEVEL. Sets both the upkeep burned and the energy paid; the payout grows
    /// faster than the upkeep, see `base_energy_per_tick`.
    pub level: u32,
    pub last_update_tick: Timestamp,
    /// Who raised this cell, kept after capture for the log trail, and read by the
    /// migration that handed the old neutral bases back to their raisers.
    #[index(btree)]
    pub raised_by: Identity,
    pub raised_at: Timestamp,
    /// Mirror of `owner_id`; see `Planet.owner_key`. Written only by `put_base` /
    /// `insert_base`.
    #[index(btree)]
    pub owner_key: Identity,
    /// High 32 bits of `superprobes`; see `Planet.probe_count_hi`. Read and write the pair
    /// only through `units()` / `with_units()`.
    #[default(0u32)]
    pub superprobes_hi: u32,
    /// What the base has built, four 2-bit step indices; see `base_modules`. Defaulted to
    /// `LEGACY_MODULES` (0xFFFF), which is the whole migration: every base that existed
    /// before modules reads as legacy and keeps the per-level rules until its owner's first
    /// build. A newly raised base starts at 0, nothing built.
    #[default(0xFFFFu16)]
    pub modules: u16,
    /// The field effects built here, one bit per effect (bit = tech id - TECH_HABITAT; see
    /// `base_modules::FieldEffect`). Defaulted to 0: no base had one before the column.
    /// Nonzero only on a base under the module rules (`modules != LEGACY_MODULES`), which
    /// `put_base` asserts.
    #[default(0u16)]
    pub extra_modules: u16,
}

impl Base {
    /// What this base runs on: legacy rules, or a built fit.
    pub(crate) fn fit(&self) -> BaseFit {
        BaseFit::from_modules(self.modules)
    }
}

/// Stand-in for `None` in the `owner_key` mirror columns. The all-zero identity is not
/// reachable by any real account, so it can never collide with a player's own key.
fn unowned_key() -> Identity {
    Identity::ZERO
}

fn owner_key_of(owner: Option<Identity>) -> Identity {
    owner.unwrap_or_else(unowned_key)
}

/// A garrison or payload as stored: two `u32` columns, low and high word.
///
/// Every unit count is a `u64` in the logic, but the columns were `u32` once, and
/// SpacetimeDB cannot change a column's type in place. Appending the high word as a new
/// column, defaulted to 0, keeps every existing row exact with no migration, and leaves
/// nothing to backfill in the gap between a publish and `migration_update`. Read and write
/// the pair only through `probes()` / `with_probes()` (`units()` / `with_units()` on a
/// base); a stray read of the raw `u32` fails to compile at its first `u64` use.
pub(crate) fn join_units(lo: u32, hi: u32) -> u64 {
    (u64::from(hi) << 32) | u64::from(lo)
}

/// Inverse of `join_units`: `(lo, hi)`.
pub(crate) fn split_units(n: u64) -> (u32, u32) {
    (n as u32, (n >> 32) as u32)
}

macro_rules! probe_garrison {
    ($($table:ty),* $(,)?) => {$(
        impl $table {
            /// The whole count; see `join_units`.
            pub(crate) fn probes(&self) -> u64 {
                join_units(self.probe_count, self.probe_count_hi)
            }
            /// This row holding `n`; see `join_units`.
            pub(crate) fn with_probes(self, n: u64) -> Self {
                let (probe_count, probe_count_hi) = split_units(n);
                Self { probe_count, probe_count_hi, ..self }
            }
        }
    )*};
}
probe_garrison!(Planet, Swarm, Meteorite, Sun, SunSwarm, BlackHole);

impl Base {
    /// The whole super-probe garrison; see `join_units`.
    pub(crate) fn units(&self) -> u64 {
        join_units(self.superprobes, self.superprobes_hi)
    }
    /// This base holding `n` super-probes; see `join_units`.
    pub(crate) fn with_units(self, n: u64) -> Self {
        let (superprobes, superprobes_hi) = split_units(n);
        Self { superprobes, superprobes_hi, ..self }
    }
}

// The ONLY eight writers of the planet, sun, base and comet tables. Everything else calls these, so
// the `owner_key` mirror cannot drift from `owner_id` no matter which code path flips
// ownership. A grep for `planet().planet_id().update` or `sun2().insert` (and friends)
// should find nothing but these.
fn put_planet(ctx: &ReducerContext, planet: Planet) {
    drop_stale_emotes(ctx, EMOTE_KIND_PLANET, planet.planet_id, planet.owner_id);
    ctx.db.planet().planet_id().update(Planet {
        owner_key: owner_key_of(planet.owner_id),
        ..planet
    });
}

fn insert_planet(ctx: &ReducerContext, planet: Planet) -> Planet {
    ctx.db.planet().insert(Planet {
        owner_key: owner_key_of(planet.owner_id),
        ..planet
    })
}

fn put_sun(ctx: &ReducerContext, sun: Sun) {
    drop_stale_emotes(ctx, EMOTE_KIND_SUN, sun.sun_id, sun.owner_id);
    ctx.db.sun2().sun_id().update(Sun {
        owner_key: owner_key_of(sun.owner_id),
        ..sun
    });
}

fn insert_sun(ctx: &ReducerContext, sun: Sun) -> Sun {
    ctx.db.sun2().insert(Sun {
        owner_key: owner_key_of(sun.owner_id),
        ..sun
    })
}

fn put_meteorite(ctx: &ReducerContext, meteorite: Meteorite) {
    drop_stale_emotes(ctx, EMOTE_KIND_METEORITE, meteorite.meteorite_id, meteorite.owner_id);
    ctx.db.meteorite2().meteorite_id().update(Meteorite {
        owner_key: owner_key_of(meteorite.owner_id),
        ..meteorite
    });
}

fn insert_meteorite(ctx: &ReducerContext, meteorite: Meteorite) -> Meteorite {
    ctx.db.meteorite2().insert(Meteorite {
        owner_key: owner_key_of(meteorite.owner_id),
        ..meteorite
    })
}

fn put_base(ctx: &ReducerContext, base: Base) {
    assert!(
        base.extra_modules == 0 || base.modules != LEGACY_MODULES,
        "base {} carries field effects under the legacy rules", base.base_id,
    );
    // The old row, read for the questions only this function is positioned to ask: did
    // this write change what the base does to planet PRODUCTION around it (Habitat, Siphon),
    // and did it change hands? Most writes are `settle_base` moving only `superprobes` and
    // `last_update_tick`, and most bases carry no production field effect, so the common
    // call costs one point lookup and stops there.
    let old = ctx.db.base().base_id().find(base.base_id);
    let before = old.as_ref().and_then(|b| production_field(ctx, b));
    let after = production_field(ctx, &base);
    // The union of the two reaches: a capture, a drain or a resupply changes one end or the
    // other. Positions never move, so one pass at the wider of the two is the whole set.
    let radius = before.map_or(0, |(_, r, _)| r).max(after.map_or(0, |(_, r, _)| r));
    if before != after {
        // At the rate the planets earned at, which the base row still standing gives.
        settle_planets_near(ctx, base.position_x, base.position_y, radius);
    }
    if old.as_ref().is_some_and(|o| o.owner_id != base.owner_id) {
        // A standing order spends the garrison; it must not pass to whoever holds it next.
        drop_base_relay(ctx, base.base_id);
    }
    drop_stale_emotes(ctx, EMOTE_KIND_BASE, base.base_id, base.owner_id);
    ctx.db.base().base_id().update(Base {
        owner_key: owner_key_of(base.owner_id),
        ..base
    });
    if before != after {
        reschedule_planets_near_base(ctx, base.position_x, base.position_y, radius);
    }
}

fn insert_base(ctx: &ReducerContext, base: Base) -> Base {
    let inserted = ctx.db.base().insert(Base {
        owner_key: owner_key_of(base.owner_id),
        ..base
    });
    // Never fires today: `raise_base` is the only caller and raises a dormant base with
    // nothing built. Here so the rule is "every writer of this table keeps production in
    // sync" with no exception for a future base that is born supplied to fall through.
    if let Some((_, radius, _)) = production_field(ctx, &inserted) {
        reschedule_planets_near_base(ctx, inserted.position_x, inserted.position_y, radius);
    }
    inserted
}

/// The only updater of the black hole table. It has no `owner_key` mirror to keep in sync,
/// but an ownership change still has to take its owner's emote with it, as `put_planet`
/// and the other writers above do.
fn put_black_hole(ctx: &ReducerContext, black_hole: BlackHole) {
    drop_stale_emotes(ctx, EMOTE_KIND_BLACK_HOLE, black_hole.galaxy_id, black_hole.owner_id);
    ctx.db.black_hole().galaxy_id().update(black_hole);
}

/// Find `planet_id`, verifying it exists and belongs to `sender`. Centralizes the
/// find-then-check-ownership guard that opened every reducer taking a planet as an
/// actor's own — a swarm's source, a relay's source, the planet being upgraded.
/// `not_found` and `not_owned` are the two error strings verbatim, since callers word
/// them slightly differently depending on the planet's role (e.g. "Source planet not
/// found" / "You don't own the source planet" vs. "Planet not found" / "You don't own
/// this planet").
fn require_own_planet(
    ctx: &ReducerContext,
    sender: Identity,
    planet_id: u64,
    not_found: &str,
    not_owned: &str,
) -> Result<Planet, String> {
    let planet = ctx.db.planet().planet_id().find(planet_id)
        .ok_or_else(|| not_found.to_string())?;
    if planet.owner_id != Some(sender) {
        return Err(not_owned.to_string());
    }
    Ok(planet)
}

/// The sun counterpart of `require_own_planet`. See it for why the messages are passed
/// in rather than fixed.
fn require_own_sun(
    ctx: &ReducerContext,
    sender: Identity,
    sun_id: u64,
    not_found: &str,
    not_owned: &str,
) -> Result<Sun, String> {
    let sun = ctx.db.sun2().sun_id().find(sun_id)
        .ok_or_else(|| not_found.to_string())?;
    if sun.owner_id != Some(sender) {
        return Err(not_owned.to_string());
    }
    Ok(sun)
}

fn distance_grid_units(ax: i32, ay: i32, bx: i32, by: i32) -> f64 {
    let dx = (bx - ax) as f64;
    let dy = (by - ay) as f64;
    (dx * dx + dy * dy).sqrt()
}

/// Probes produced per production tick (one minute at base speed) for a planet of
/// this level: level L produces L probes/min. There is no capacity — counts grow
/// without bound. A neutral (level-0 / unowned) body produces nothing.
fn production_per_tick(level: u32) -> u32 {
    level
}

/// Super-probes a base burns per `PROBE_PRODUCTION_INTERVAL_MS`: its level, the planet
/// production curve read as a cost instead of an output.
fn base_upkeep_per_tick(level: u32) -> u32 {
    production_per_tick(level)
}

/// Energy a LEGACY base pays per tick at `level`: `level * (DIVISOR + level) / DIVISOR` times
/// BASE_ENERGY_PER_LEVEL, floored. It grows faster than `base_upkeep_per_tick`, so level
/// buys efficiency as well as throughput — at the defaults a level-10 base eats ten and
/// pays twenty, while levels 1 to 3 pay exactly what they burn. That is what makes the
/// upgrade ladder worth climbing now that raising a base costs nothing. Mirrored
/// client-side as `baseEnergyPerTick`, pinned by `shared/fixtures/base-economy.json`.
fn base_energy_per_tick(level: u32) -> u64 {
    let divisor = balance::BASE_ENERGY_LEVEL_DIVISOR as u64;
    assert!(divisor > 0, "BASE_ENERGY_LEVEL_DIVISOR must be nonzero");
    let level = level as u64;
    level * balance::BASE_ENERGY_PER_LEVEL as u64 * (divisor + level) / divisor
}

/// An owned base holding no super-probes: freshly raised, or run dry. It burns nothing,
/// pays nothing and projects nothing, keeps its level, and stays on its cell until its
/// owner supplies it or somebody takes it. A NEUTRAL base at zero is not dormant; it is
/// removed (`settle_base`) once no swarm is flying at it, which is what still clears an
/// abandoned base's cell.
fn base_is_dormant(base: &Base) -> bool {
    base.owner_id.is_some() && base.units() == 0
}

/// A neutral base holding nothing: an abandoned or released site that `remove_base` clears
/// as soon as no swarm is flying at it. Until then the first swarm to land takes it.
fn neutral_base_is_empty(base: &Base) -> bool {
    base.owner_id.is_none() && base.units() == 0
}

/// Whether a dormant base has sat empty long enough to be removed. `dormant_since_ms` is
/// its `last_update_tick`: the raise for a base never supplied, the moment it ran dry for
/// one that was, and resupplying moves it on, so the clock restarts with every delivery.
/// Without this a base raised far out in the void would hold its owner's one empty-base
/// slot forever.
fn base_dormant_expired(dormant_since_ms: u64, now_ms: u64) -> bool {
    now_ms.saturating_sub(dormant_since_ms) >= balance::BASE_DORMANT_EXPIRY_HOURS * 3_600_000
}

/// Grid units a base projects its owner's tech gate over: its level times
/// BASE_RADIUS_PER_LEVEL, so a level-10 base reaches a quarter further than a sun's
/// SUN_RADIUS of 8. Mirrored client-side as `baseRadius` in client/src/constants.ts.
///
/// Clamped at MAX_LEVEL rather than trusting the column, because MAX_BASE_RADIUS is a hard
/// bound on the `bases_in_radius` scan band: a row somehow carrying a higher level must
/// produce a SHORT radius, not one that reaches past the band and goes invisible.
fn base_radius(level: u32) -> i32 {
    level.min(MAX_LEVEL) as i32 * balance::BASE_RADIUS_PER_LEVEL
}

/// Energy a supplied base running on `fit` pays per upkeep tick: the legacy curve for a
/// legacy base, the energy line's step otherwise (0 with nothing on it). `fit` is
/// `base_effective_fit` everywhere energy is paid. Mirrored client-side as `baseEnergyFor`
/// in client/src/baseModules.ts.
fn base_energy_for(base: &Base, fit: BaseFit) -> u64 {
    fit_energy_per_tick(fit, base_energy_per_tick(base.level))
}

/// How far a base running on `fit` reaches when it projects at all: its level for a legacy
/// base, the radius line's step otherwise, 0 with nothing there. Whether it projects is
/// `base_projection`'s question. Never past MAX_BASE_RADIUS.
fn base_reach(base: &Base, fit: BaseFit) -> i32 {
    fit_radius(fit, base_radius(base.level)).min(MAX_BASE_RADIUS)
}

/// Every tech level `player` holds, indexed by tech id, in one scan of their rows.
fn tech_levels(ctx: &ReducerContext, player: Identity) -> [u32; TECH_COUNT] {
    let mut levels = [0u32; TECH_COUNT];
    for u in ctx.db.player_upgrade().player_id().filter(player) {
        if let Some(l) = levels.get_mut(u.upgrade_type as usize) {
            *l = u.level;
        }
    }
    levels
}

/// The base-line steps `owner`'s tech has opened.
fn owner_open_fit(ctx: &ReducerContext, owner: Identity) -> Fit {
    let levels = tech_levels(ctx, owner);
    open_fit(|t| levels[t as usize])
}

/// The fit a base actually runs on: what is built, capped at its owner's open steps, and
/// nothing at all for a neutral base (`BaseFit::effective`). Legacy bases keep their legacy
/// rules. Every read of a line step that DOES something goes through here; what is BUILT
/// (slots, the next step) reads `base.fit()`.
fn base_effective_fit(ctx: &ReducerContext, base: &Base) -> BaseFit {
    fit_under(Rules::Live, base, || base.owner_id.map(|o| owner_open_fit(ctx, o)))
}

/// Whether a base of `level` standing at (bx, by) covers (x, y). The per-row test
/// `bases_in_radius` applies after its index band has narrowed the candidates, split out so
/// the band's "wide enough" claim is testable without a `ReducerContext`.
fn base_covers(level: u32, bx: i32, by: i32, x: i32, y: i32) -> bool {
    distance_grid_units(bx, by, x, y) <= base_radius(level) as f64
}

/// A base's drain over `elapsed_ms`: what it has left, the whole ticks it actually ran, and
/// the milliseconds those ticks consumed.
///
/// A base that empties partway through the window ran only the ticks it could afford, and
/// that is exactly what it is owed energy for — paying for wall-clock elapsed would mint
/// energy out of super-probes that were never there. Unlike a planet, a base drains whether
/// or not it is owned: an owned base that runs dry goes dormant, and a neutral one (a
/// released player's) is removed once nothing is flying at it, which stops an abandoned one sitting on its cell forever.
///
/// Pure: no DB, no Timestamp. `upkeep` of 0 would never empty, so it is treated as 1; no
/// live level produces it (`level` is 1..=MAX_LEVEL) but the guard keeps the loop bounded.
fn base_drain(superprobes: u64, upkeep: u32, elapsed_ms: u64, interval_ms: u64) -> (u64, u64, u64) {
    if interval_ms == 0 {
        return (superprobes, 0, 0);
    }
    let upkeep = upkeep.max(1) as u64;
    let elapsed_ticks = elapsed_ms / interval_ms;
    // Ticks it can pay for, which is what caps the payout when the garrison runs out.
    let affordable = superprobes as u64 / upkeep;
    if elapsed_ticks > 0 && affordable == 0 {
        // A garrison too small to buy even one tick. "Runs out" has to mean "can no longer
        // pay its upkeep", not "reaches exactly zero": a level-3 base left holding 2 after
        // combat can never afford a tick, and treating that as "nothing elapsed" would
        // freeze it forever — never paying and never going dormant, which for a neutral base
        // means holding its cell against galaxy generation. The dregs are burned, and the
        // caller turns the empty base dormant or removes it.
        return (0, 0, elapsed_ticks * interval_ms);
    }
    let ticks_run = elapsed_ticks.min(affordable);
    // Safe by construction: ticks_run <= affordable = superprobes / upkeep, so
    // ticks_run * upkeep <= superprobes. The assertion states the invariant rather than
    // trusting the reader to re-derive it from the two lines above.
    debug_assert!(ticks_run * upkeep <= superprobes);
    let burned = ticks_run * upkeep;
    (superprobes - burned, ticks_run, ticks_run * interval_ms)
}

/// `base_drain` as a run of settles leaves it, rather than a single one: a remainder too
/// small to buy the next tick is spent once that tick falls due.
///
/// A single `base_drain` holds such a remainder (7 at 3 per tick keeps 1), and while the
/// sweep settled every base, the NEXT settle drained that 1 from the moved anchor and burned
/// it. Now that the anchor stays put between events, that second step has to happen here, or
/// the base would never go dormant.
fn base_drain_settled(superprobes: u64, upkeep: u32, elapsed_ms: u64, interval_ms: u64) -> (u64, u64, u64) {
    let (left, ticks, consumed) = base_drain(superprobes, upkeep, elapsed_ms, interval_ms);
    if left == 0 {
        return (left, ticks, consumed);
    }
    let (after, _, rest) = base_drain(left, upkeep, elapsed_ms - consumed, interval_ms);
    if after == 0 { (0, ticks, consumed + rest) } else { (left, ticks, consumed) }
}

/// What the maintenance sweep does with a supplied base, decided from its anchor and ledger.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum BaseSweep {
    /// It has run dry: settle it, which pays its last ticks and turns it dormant or removes it.
    Settle,
    /// Pay this many ticks and move the ledger, leaving the row alone.
    Pay(u64),
    /// No whole tick owed since the last payout.
    Idle,
}

fn base_sweep_action(superprobes: u64, level: u32, anchor_ms: u64, paid_ms: u64, now_ms: u64) -> BaseSweep {
    let (left, _, _) = base_drain_settled(
        superprobes,
        base_upkeep_per_tick(level),
        now_ms.saturating_sub(anchor_ms),
        PROBE_PRODUCTION_INTERVAL_MS,
    );
    if left == 0 {
        return BaseSweep::Settle;
    }
    match base_ticks_owed(superprobes, level, anchor_ms, paid_ms, now_ms) {
        0 => BaseSweep::Idle,
        ticks => BaseSweep::Pay(ticks),
    }
}

/// Whole upkeep ticks a base anchored at `anchor_ms` with `superprobes` has run by `at_ms`.
/// Monotone in `at_ms`, and 0 for any `at_ms` at or before the anchor.
fn base_ticks_at(superprobes: u64, level: u32, anchor_ms: u64, at_ms: u64) -> u64 {
    base_drain(
        superprobes,
        base_upkeep_per_tick(level),
        at_ms.saturating_sub(anchor_ms),
        PROBE_PRODUCTION_INTERVAL_MS,
    ).1
}

/// Ticks a base has run between `paid_ms` and `now_ms`, both measured from the same anchor,
/// so this is exactly what is still owed whatever the anchor's history: a `paid_ms` from
/// before the last re-anchor counts as nothing paid under the new one.
fn base_ticks_owed(superprobes: u64, level: u32, anchor_ms: u64, paid_ms: u64, now_ms: u64) -> u64 {
    base_ticks_at(superprobes, level, anchor_ms, now_ms)
        .saturating_sub(base_ticks_at(superprobes, level, anchor_ms, paid_ms))
}

/// Energy a single owned sun grants its owner per `SUN_PRODUCTION_INTERVAL_MS` tick:
/// a base 1, plus 1 for every galaxy the owner has collapsed (`Player.collapse_count`).
///
/// This is the whole prestige mechanic and the whole reward for a win — collapsing
/// grants no energy directly, it raises this rate forever instead. Mirrored client-side
/// as `sunEnergyPerTick` in client/src/constants.ts.
fn sun_energy_per_tick(collapse_count: u32) -> u64 {
    1 + collapse_count as u64
}

/// Energy one owner earns in a single tick: their per-sun rate times the suns they hold.
///
/// `process_sun_production` pays this once per owner, where it used to pay
/// `sun_energy_per_tick` once per sun. The two agree by construction, which is the point —
/// batching the payout must not change what anyone earns.
fn sun_energy_for_owner(suns: u32, collapse_count: u32) -> u64 {
    suns as u64 * sun_energy_per_tick(collapse_count)
}

/// Probes required to upgrade a planet FROM `current_level` to the next: 100·L².
/// (L1→100, L2→400, L3→900, …)
///
/// NOT the tech curve. `tech_step_cost_quadratic` below produces the same sequence
/// 100, 400, 900, … but indexed one level apart and priced in energy, not probes.
fn upgrade_cost(current_level: u32) -> u32 {
    balance::PLANET_UPGRADE_COST_PER_LEVEL * current_level * current_level
}

/// Pure math: `base` after the Terraforming tech takes `TECH_TERRAFORMING_PER_LEVEL·level` off it.
///
/// Floored at one probe, so a discount can never make a level free — except at a base of 0,
/// which is `upgrade_cost(0)` and means "no level to buy" rather than "a free one". Turning
/// that into 1 would invent a purchase.
fn upgrade_cost_at_terraforming(base: u32, level: u32) -> u32 {
    if base == 0 {
        return 0;
    }
    let level = level.min(MAX_UPGRADE_LEVEL);
    (((base as f64) * (1.0 - balance::TECH_TERRAFORMING_PER_LEVEL * level as f64)).round() as u32)
        .max(1)
}

/// Pure math: how many levels `probes` buys from `level` in one go, and what is left.
///
/// Levels are bought in order while the next one is affordable, up to `MAX_LEVEL`. `cost`
/// prices a level FROM the given one, so it carries whatever discount applies.
fn buy_levels(level: u32, probes: u64, cost: impl Fn(u32) -> u32) -> (u32, u64) {
    let mut level = level;
    let mut probes = probes;
    while level < MAX_LEVEL {
        let c = u64::from(cost(level));
        if probes < c {
            break;
        }
        probes -= c;
        level += 1;
    }
    (level, probes)
}

/// Probes a level FROM `current_level` costs a planet held by `owner`, after the owner's
/// Terraforming. An unowned planet pays the full price.
fn upgrade_cost_for(
    ctx: &ReducerContext,
    current_level: u32,
    owner: Option<Identity>,
) -> u32 {
    let base = upgrade_cost(current_level);
    match owner {
        Some(owner) => {
            upgrade_cost_at_terraforming(base, get_player_upgrade_level(ctx, owner, TECH_TERRAFORMING))
        }
        None => base,
    }
}

// ── Tech upgrade pricing ──────────────────────────────────────────────────────
// Three curves have been live in turn, and each stays here for as long as a database may
// still hold levels bought at it:
//
// - `TechCurve::Linear`: 100·(L+1), x10 for a field effect. Live until the quadratic
//   re-pricing migration (`MIGRATION_TECH_QUADRATIC`).
// - `TechCurve::Flat`: 100·(L+1)², x10 for a field effect. Live from there until the
//   depth re-pricing migration (`MIGRATION_TECH_DEPTH_PRICING`).
// - `TechCurve::Depth`: 100·(L+1)² times a multiplier by where the tech sits in the tree.
//   Live after that.
//
// Which is live is decided by the migration markers; see `live_tech_curve` and the
// `AppliedMigration` doc comment for why the marker is the switch.
//
// Everything here is pure so the module's `mod tests` can cover it; tests cannot build
// a `ReducerContext`, so only the thin selectors take one.
//
// Every level is clamped to MAX_UPGRADE_LEVEL before the arithmetic. Release builds
// have no overflow-checks, and the cumulative is cubic in the level, so an out-of-range
// value would wrap silently into an arbitrary energy grant.

/// Energy to buy the tech step FROM `level` to `level + 1` under the quadratic curve:
/// 100·(L+1)² → 100, 400, 900, 1600, … 1,000,000 at level 99. Always a multiple of 100.
fn tech_step_cost_quadratic(level: u32) -> u64 {
    let n = (level.min(MAX_UPGRADE_LEVEL) as u64) + 1;
    UPGRADE_COST_PER_LEVEL * n * n
}

/// Total energy spent reaching `level` from 0 under the quadratic curve:
/// sum_{k=1..L} 100·k² = 100·L(L+1)(2L+1)/6. Always a multiple of 100.
///
/// The division is exact for every L: one of L, L+1 is even, and L mod 3 picks out
/// whichever of L, 2L+1, L+1 is divisible by 3. Largest intermediate at L=100 is
/// 100·100·101·201 = 203,010,000, so u64 has room to spare.
fn tech_cumulative_quadratic(level: u32) -> u64 {
    let l = level.min(MAX_UPGRADE_LEVEL) as u64;
    UPGRADE_COST_PER_LEVEL * (l * (l + 1) * (2 * l + 1) / 6)
}

/// Which tech price curve a step is charged, and a re-spec refunded, at.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum TechCurve {
    /// FROZEN: linear, before the quadratic re-pricing.
    Linear,
    /// FROZEN: quadratic, x10 for a field effect, before the depth re-pricing.
    Flat,
    /// Live: quadratic times the tech's depth multiplier.
    Depth,
}

/// What a tech's depth-priced multiplier is keyed by.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum TechPriceTier {
    /// A probe or base tech, by its number of prerequisite edges from the root:
    /// `TECH_COST_MULT_BY_DEPTH[d]`.
    Depth(usize),
    /// A helper field effect: `FIELD_HELPER_COST_MULT`.
    Helper,
    /// A hinderer field effect: `FIELD_HINDERER_COST_MULT`.
    Hinderer,
}

/// Prerequisite edges between `upgrade_type` and the root: 0 for Construction, 1 for a
/// chain's first tech, 2 for its second, 3 for its base tech.
fn tech_depth(upgrade_type: u8) -> usize {
    let mut depth = 0;
    let mut tech = upgrade_type;
    while let Some(&(parent, _)) = tech_prerequisites(tech).first() {
        depth += 1;
        assert!(depth <= TECH_COUNT, "tech {upgrade_type}'s prerequisites form a cycle");
        tech = parent;
    }
    depth
}

/// Where `upgrade_type` is priced in the tree. `None` for an id that is not a tech.
pub(crate) fn tech_price_tier(upgrade_type: u8) -> Option<TechPriceTier> {
    match tech_kind(upgrade_type)? {
        TechKind::FieldEffect => FieldEffect::from_tech(upgrade_type).map(|fx| {
            if fx.is_hinderer() { TechPriceTier::Hinderer } else { TechPriceTier::Helper }
        }),
        TechKind::Probe | TechKind::Base => Some(TechPriceTier::Depth(tech_depth(upgrade_type))),
    }
}

/// A cost multiplier from `balance.json` in quarters. Every multiplier is a multiple of
/// 0.25, which is what lets prices stay exact integers: see `quarter_price`.
fn cost_mult_quarters(mult: f64) -> u64 {
    let quarters = mult * 4.0;
    assert!(
        quarters >= 0.0 && quarters <= 1_000_000.0 && quarters.fract() == 0.0,
        "tech cost multiplier {mult} is not a multiple of 0.25",
    );
    quarters as u64
}

/// The depth-priced multiplier of `upgrade_type`, in quarters. An id that is not a tech is
/// priced at 1 (4 quarters): only a row left behind by a removed type can carry one, and a
/// re-spec must not panic on it.
fn tech_cost_quarters(upgrade_type: u8) -> u64 {
    let mult = match tech_price_tier(upgrade_type) {
        Some(TechPriceTier::Depth(d)) => *balance::TECH_COST_MULT_BY_DEPTH
            .get(d)
            .unwrap_or_else(|| panic!("no TECH_COST_MULT_BY_DEPTH entry for depth {d}")),
        Some(TechPriceTier::Helper) => balance::FIELD_HELPER_COST_MULT,
        Some(TechPriceTier::Hinderer) => balance::FIELD_HINDERER_COST_MULT,
        None => 1.0,
    };
    cost_mult_quarters(mult)
}

/// `quadratic` (a multiple of 100) times `quarters / 4`, exactly.
fn quarter_price(quadratic: u64, quarters: u64) -> u64 {
    let scaled = quadratic * quarters;
    assert!(scaled % 4 == 0, "{quadratic} x {quarters} quarters is not a whole price");
    scaled / 4
}

/// Energy for the depth-priced step of `upgrade_type` FROM `level`.
/// Mirrored client-side as `techStepCost`; pinned by `shared/fixtures/tech-tree.json`.
fn tech_step_cost_of(upgrade_type: u8, level: u32) -> u64 {
    quarter_price(tech_step_cost_quadratic(level), tech_cost_quarters(upgrade_type))
}

/// Total depth-priced energy to reach `level` of `upgrade_type`: the sum of
/// `tech_step_cost_of` over every step below it, exactly, since each step is a whole
/// number. Largest value is 40 x 33.835M at level 100, far inside u64.
/// Mirrored client-side as `techCumulativeCost`.
fn tech_cumulative_of(upgrade_type: u8, level: u32) -> u64 {
    quarter_price(tech_cumulative_quadratic(level), tech_cost_quarters(upgrade_type))
}

/// FROZEN: the multiplier the flat and linear curves applied, 10 for a field effect and 1
/// otherwise. A code constant rather than a balance leaf on purpose: it describes what
/// players paid, and retuning it would change refunds for levels already bought.
const FLAT_FIELD_EFFECT_COST_MULT: u64 = 10;

/// FROZEN: see `FLAT_FIELD_EFFECT_COST_MULT`.
fn flat_tech_cost_mult(upgrade_type: u8) -> u64 {
    match tech_kind(upgrade_type) {
        Some(TechKind::FieldEffect) => FLAT_FIELD_EFFECT_COST_MULT,
        _ => 1,
    }
}

/// FROZEN historical step: the quadratic step x10 for a field effect, x1 otherwise, which
/// is what tech cost between the quadratic and the depth re-pricing. Live only until the
/// depth migration runs, and read by the two migrations that refund levels bought at it.
/// Never update this to track the live curve. Delete both `flat_*` functions once every
/// database is confirmed migrated.
fn flat_tech_step_cost(upgrade_type: u8, level: u32) -> u64 {
    tech_step_cost_quadratic(level) * flat_tech_cost_mult(upgrade_type)
}

/// FROZEN historical cumulative: the sum of `flat_tech_step_cost` below `level`. This is
/// the figure the tree reset and the depth re-pricing migrations refund.
fn flat_tech_cumulative(upgrade_type: u8, level: u32) -> u64 {
    tech_cumulative_quadratic(level) * flat_tech_cost_mult(upgrade_type)
}

/// FROZEN historical curve: the linear step cost 100·(L+1) that tech used before the
/// quadratic re-pricing. Live only until the re-pricing migration runs, and read by
/// nothing else afterwards. Never update this to track the live curve — the migration's
/// refund depends on it describing what players actually paid. Delete both `legacy_*`
/// functions once production is confirmed migrated.
fn legacy_tech_step_cost(level: u32) -> u64 {
    UPGRADE_COST_PER_LEVEL * (level.min(MAX_UPGRADE_LEVEL) as u64 + 1)
}

/// FROZEN historical cumulative: sum_{k=1..L} 100·k = 100·L(L+1)/2. See
/// `legacy_tech_step_cost`. This is the figure the re-pricing migration refunds.
fn legacy_tech_cumulative(level: u32) -> u64 {
    let l = level.min(MAX_UPGRADE_LEVEL) as u64;
    UPGRADE_COST_PER_LEVEL * l * (l + 1) / 2
}

/// Energy for the step of `upgrade_type` FROM `level` under `curve`.
pub(crate) fn tech_step_cost_under(curve: TechCurve, upgrade_type: u8, level: u32) -> u64 {
    match curve {
        TechCurve::Linear => {
            legacy_tech_step_cost(level).saturating_mul(flat_tech_cost_mult(upgrade_type))
        }
        TechCurve::Flat => flat_tech_step_cost(upgrade_type, level),
        TechCurve::Depth => tech_step_cost_of(upgrade_type, level),
    }
}

/// Total energy to reach `level` of `upgrade_type` under `curve`: the sum of
/// `tech_step_cost_under` over every step below it.
pub(crate) fn tech_cumulative_under(curve: TechCurve, upgrade_type: u8, level: u32) -> u64 {
    match curve {
        TechCurve::Linear => {
            legacy_tech_cumulative(level).saturating_mul(flat_tech_cost_mult(upgrade_type))
        }
        TechCurve::Flat => flat_tech_cumulative(upgrade_type, level),
        TechCurve::Depth => tech_cumulative_of(upgrade_type, level),
    }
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

/// Sample noise at grid position, returns value in roughly [-0.7, 0.7].
/// `world_seed` shifts sampling into a different part of the noise field
/// so that each world has a unique map layout.
fn noise_at(x: i32, y: i32, world_seed: u64) -> f64 {
    // Derive a large, well-distributed (x, y) offset from the world seed.
    let h1 = world_seed.wrapping_mul(0x9E3779B97F4A7C15);
    let h1 = h1 ^ (h1 >> 30);
    let h2 = h1.wrapping_mul(0xBF58476D1CE4E5B9);
    let h2 = h2 ^ (h2 >> 27);
    let x_off = (h1 & 0x7FFF) as i32;
    let y_off = (h2 & 0x7FFF) as i32;
    perlin2d((x + x_off) as f64 * NOISE_FREQUENCY, (y + y_off) as f64 * NOISE_FREQUENCY)
}

/// Deterministic hash of a grid position to a value in [0, 1).
/// Used to decide planet spawns without randomness so that galaxy generation is fully
/// reproducible for a given seed. `world_seed` ensures a different layout each world.
fn position_hash(x: i32, y: i32, world_seed: u64) -> f64 {
    // Simple integer hash (splitmix-style) producing a uniform [0,1) value
    let mut h = (x as u64).wrapping_mul(0x9E3779B97F4A7C15)
        .wrapping_add((y as u64).wrapping_mul(0x6C62272E07BB0142))
        .wrapping_add(world_seed);
    h = (h ^ (h >> 30)).wrapping_mul(0xBF58476D1CE4E5B9);
    h = (h ^ (h >> 27)).wrapping_mul(0x94D049BB133111EB);
    h = h ^ (h >> 31);
    (h & 0x000F_FFFF_FFFF_FFFF) as f64 / 0x0010_0000_0000_0000u64 as f64
}

// ── Galaxy field (deterministic spiral density) ───────────────────────────────

/// Deterministic spiral-arm count in [GALAXY_ARMS_MIN, GALAXY_ARMS_MAX] for a world.
/// Each world (seed) looks different but is fully reproducible.
fn galaxy_arms(world_seed: u64) -> u32 {
    let mut h = world_seed.wrapping_mul(0x9E3779B97F4A7C15);
    h ^= h >> 29;
    let span = (GALAXY_ARMS_MAX - GALAXY_ARMS_MIN + 1) as u64;
    GALAXY_ARMS_MIN + (h % span) as u32
}

/// Spawn probability for a planet at (x, y) in the spiral-galaxy field, in
/// [0, MAX_SPAWN_PROBABILITY]. Dense core, thinning along `arms` spiral arms toward the
/// rim; exactly 0 outside GALAXY_RADIUS. `arms` is `galaxy_arms(world_seed)`, passed in
/// so it is computed once per generation pass.
fn galaxy_density(x: i32, y: i32, world_seed: u64, arms: u32) -> f64 {
    let r = ((x as f64) * (x as f64) + (y as f64) * (y as f64)).sqrt();
    if r > GALAXY_RADIUS as f64 {
        return 0.0;
    }
    // Dense core, exponential falloff toward the rim.
    let radial = (-r / (GALAXY_RADIAL_SCALE_FRAC * GALAXY_RADIUS as f64)).exp();
    // Spiral arms: density peaks on the arm ridges, never fully empty between them.
    let arm = if arms == 0 {
        1.0
    } else {
        let theta = (y as f64).atan2(x as f64);
        // Logarithmic-spiral phase: constant along an arm, so the ridge traces a true log
        // spiral (constant pitch angle) — the natural shape of real spiral galaxies.
        let log_spiral = (r.max(1.0) / GALAXY_ARM_INNER_RADIUS).ln() / GALAXY_ARM_PITCH_TAN;
        let s = 0.5 * (arms as f64) * (log_spiral - theta) + std::f64::consts::FRAC_PI_4;
        // sin^(2N): smooth ridges peaking along the m arms (even power handles sign).
        let ridge = s.sin().powi(2 * GALAXY_ARM_WINDING_N);
        GALAXY_ARM_FLOOR + (1.0 - GALAXY_ARM_FLOOR) * ridge
    };
    // Central bulge: a bright, filled core so the arms don't pinch to a thin point at the
    // center. It fills the inter-arm gaps near the middle and tapers off into the arms.
    let bulge = (-r / (GALAXY_BULGE_SCALE_FRAC * GALAXY_RADIUS as f64)).exp();
    let structure = arm.max(bulge);
    // Local clumping texture reuses the existing noise field. Keep its amplitude modest
    // (0.6..1.0) so it adds organic clustering without washing out the spiral arms.
    let noise01 = (0.5 + 0.5 * (noise_at(x, y, world_seed) / 0.7)).clamp(0.0, 1.0);
    let texture = 0.6 + 0.4 * noise01;
    let density = MAX_SPAWN_PROBABILITY * radial * structure * texture;
    // Carve clean gaps between arms and voids: faint cells stay empty.
    if density < GALAXY_MIN_DENSITY { 0.0 } else { density }
}

/// Per-cell sun spawn test. Suns follow the SAME density field as planets (denser core,
/// along the arms, sparse on the rim, never in inter-arm voids), just much rarer — the
/// probability is `density * SUN_DENSITY_FACTOR`. `density` is `galaxy_density(x, y, ...)`.
/// The roll uses a salted seed so it is independent of the planet roll; generation gives
/// suns precedence so a sun and a planet never share a cell.
fn galaxy_spawns_sun(x: i32, y: i32, world_seed: u64, density: f64) -> bool {
    if density <= 0.0 {
        return false; // void or outside the disk
    }
    position_hash(x, y, world_seed ^ SUN_HASH_SALT) < density * SUN_DENSITY_FACTOR
}

/// True if any existing galaxy center is within `dist` of (cx, cy). Mirrors
/// `sun_exists_within` — used to keep new galaxy disks from overlapping.
/// Whether any centre in `centers` sits within `dist` of (cx, cy).
///
/// Takes the centres rather than the context because `pick_galaxy_center` tests up to
/// 2'048 candidate points against them, and reading the `galaxy` table per candidate made
/// placing the nth galaxy cost O(n) reads two thousand times over — a bill that grew with
/// every galaxy the world had ever created. Pure, so the separation rule the layout rests
/// on is testable without a database.
fn center_within(centers: &[(i32, i32)], cx: i32, cy: i32, dist: i32) -> bool {
    let d2 = (dist as i64) * (dist as i64);
    centers.iter().any(|&(gx, gy)| {
        let dx = (gx - cx) as i64;
        let dy = (gy - cy) as i64;
        dx * dx + dy * dy < d2
    })
}

/// Pick a center for a new galaxy: scattered like suns (random roll + minimum-separation
/// rejection) so the layout looks organic, while `GALAXY_MIN_SEPARATION` guarantees disks
/// never overlap. The first galaxy is pinned to (0,0); later ones are sampled in a disk
/// that grows with the galaxy count (≈ MIN_SEP·(1+√n)) so the cluster expands outward at
/// roughly constant density. A collapsed galaxy's space is naturally reused.
fn pick_galaxy_center(ctx: &ReducerContext) -> (i32, i32) {
    // Read once for the whole search. This runs inside `create_galaxy`'s transaction and
    // nothing else inserts a galaxy while it does, so the snapshot cannot go stale.
    let centers: Vec<(i32, i32)> = ctx.db.galaxy().iter().map(|g| (g.center_x, g.center_y)).collect();
    let n = centers.len();
    // Every candidate below must also skip a cell already holding a base. The black hole
    // goes on the centre cell the instant this returns, and `process_galaxy_gen`'s base skip
    // does not cover it, because the hole is placed by `create_galaxy` before generation
    // starts. Two bodies on one cell is not corruption, but it is unclickable and looks like
    // one — and it is reachable here: a base outlives the galaxy that generated it, so the
    // last galaxy collapsing and a fresh one being provisioned right on top of a surviving
    // base is exactly the case this guards.
    let base_free = |cx: i32, cy: i32| ctx.db.base().base_pos().filter((cx, cy)).next().is_none();
    if n == 0 {
        // The first galaxy is pinned to (0,0) — but only if nothing already stands there.
        if base_free(0, 0) {
            return (0, 0);
        }
    } else {
        let mut max_r = GALAXY_MIN_SEPARATION as f64 * (1.0 + (n as f64).sqrt());
        for _round in 0..64 {
            for _ in 0..32 {
                let ang = ctx.rng().r#gen::<f64>() * std::f64::consts::TAU;
                // sqrt of a uniform sample → uniform over the disk area.
                let rr = ctx.rng().r#gen::<f64>().sqrt() * max_r;
                let cx = (rr * ang.cos()).round() as i32;
                let cy = (rr * ang.sin()).round() as i32;
                if !center_within(&centers, cx, cy, GALAXY_MIN_SEPARATION) && base_free(cx, cy) {
                    return (cx, cy);
                }
            }
            max_r += GALAXY_MIN_SEPARATION as f64;
        }
    }
    // Deterministic fallback (region pathologically crowded, or (0,0) itself is taken):
    // walk out along +x until a clear slot is found — always terminates and never overlaps
    // another galaxy or a base.
    let mut k = 1;
    loop {
        let cx = k * GALAXY_MIN_SEPARATION;
        if !center_within(&centers, cx, 0, GALAXY_MIN_SEPARATION) && base_free(cx, 0) {
            return (cx, 0);
        }
        k += 1;
    }
}

/// The two kinds of galaxy the world provisions, which differ in one thing only: whether the
/// galaxy gets a border (`Galaxy.cross_loss_pct`) at all.
///
/// A `Protected` galaxy is the ordinary one. It is born unreachable, shelters the players who
/// spawn into it for `GALAXY_GRACE_PERIOD_MS`, and then opens up as it ages.
///
/// An `Open` galaxy is born with no shield and no toll, so an established player can invade
/// it at full strength the moment it has finished generating, and it never accepts a spawn
/// (`accepts_spawns`). The world keeps one reachable, uncrowded galaxy around so there is
/// always somewhere to attack; see `galaxy_need`.
///
/// Everything else about the two is identical. In particular an `Open` galaxy ages, turns
/// unstable and dies on the same `BLACK_HOLE_INSTABILITY_MS` clock as any other, because
/// that clock reads `created_at` and knows nothing about the toll.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum GalaxyKind {
    Protected,
    Open,
}

impl GalaxyKind {
    /// The `Galaxy.cross_loss_pct` this kind is born carrying. `next_border_toll` never
    /// raises it afterwards, so this single value is the whole difference between the two.
    fn birth_toll(self) -> u32 {
        match self {
            GalaxyKind::Protected => UNREACHABLE_LOSS_PCT,
            GalaxyKind::Open => 0,
        }
    }
}

/// Create a new (not-yet-generated) galaxy: pick a non-overlapping center, seed it, place
/// its neutral black hole at the center, and kick off batched generation.
fn create_galaxy(ctx: &ReducerContext, kind: GalaxyKind) -> u64 {
    let (cx, cy) = pick_galaxy_center(ctx);
    let seed = ctx.rng().r#gen::<u64>();
    let galaxy = ctx.db.galaxy().insert(Galaxy {
        galaxy_id: 0,
        center_x: cx,
        center_y: cy,
        seed,
        ready: false,
        // A protected galaxy is held at UNREACHABLE_LOSS_PCT for GALAXY_GRACE_PERIOD_MS and
        // then relaxed as it ages; an open one starts at 0 and `next_border_toll` keeps it
        // there for life (see `refresh_border_tolls`).
        cross_loss_pct: kind.birth_toll(),
        created_at: ctx.timestamp,
    });
    ctx.db.black_hole().insert(BlackHole {
        galaxy_id: galaxy.galaxy_id,
        position_x: cx,
        position_y: cy,
        owner_id: None,
        probe_count: 0,
        probe_count_hi: 0,
        consumed_megaprobes: 0,
    }.with_probes(0));
    start_galaxy_generation_for(ctx, galaxy.galaxy_id);
    galaxy.galaxy_id
}

/// (Re)start batched generation for one galaxy: mark it not-ready, clear its pending
/// bands, and enqueue the first band at the bottom of the disk (local row -GALAXY_RADIUS).
fn start_galaxy_generation_for(ctx: &ReducerContext, galaxy_id: u64) {
    if let Some(g) = ctx.db.galaxy().galaxy_id().find(galaxy_id) {
        if g.ready {
            ctx.db.galaxy().galaxy_id().update(Galaxy { ready: false, ..g });
        }
    }
    let ids: Vec<u64> = ctx.db.galaxy_gen_schedule().iter()
        .filter(|s| s.galaxy_id == galaxy_id)
        .map(|s| s.scheduled_id)
        .collect();
    for id in ids {
        ctx.db.galaxy_gen_schedule().scheduled_id().delete(id);
    }
    ctx.db.galaxy_gen_schedule().insert(GalaxyGenSchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(ctx.timestamp + std::time::Duration::from_millis(GALAXY_GEN_TICK_MS)),
        galaxy_id,
        next_y: -GALAXY_RADIUS,
    });
}

/// Generate one horizontal band (local rows [next_y, next_y + band)) of one galaxy. Cells
/// use LOCAL coords relative to the galaxy center for the density/seed field, and bodies
/// are stored at ABSOLUTE coords tagged with `galaxy_id`. The center cell is reserved for
/// the black hole. Reschedules until the disk is covered, then marks the galaxy ready.
#[reducer]
pub fn process_galaxy_gen(ctx: &ReducerContext, job: GalaxyGenSchedule) {
    if !is_scheduler(ctx, "process_galaxy_gen") { return; }
    let Some(galaxy) = ctx.db.galaxy().galaxy_id().find(job.galaxy_id) else { return; };
    let (cx, cy) = (galaxy.center_x, galaxy.center_y);
    let seed = galaxy.seed;
    let arms = galaxy_arms(seed);

    let y_start = job.next_y;
    let y_end = (y_start + GALAXY_GEN_BAND_ROWS - 1).min(GALAXY_RADIUS);

    // Cells already holding a body this galaxy's own disk did not just generate, for this
    // band only. Generation is the one placement path with no occupancy check against
    // per-cell state, because ordinarily nothing pre-exists inside a fresh disk. Two things
    // break that: a base outlives the galaxy that raised it, and a collapsed galaxy's space
    // IS reused, so a new disk can land on a surviving base — and `spawn_meteorite` (the
    // service reducer, unlike the scheduled tick) can force a comet into a galaxy before its
    // generation finishes, landing it in a band not yet walked. Other galaxies' bodies can
    // never appear here: disks never overlap. This galaxy's own black hole is the `(0, 0)`
    // skip below, since it is placed before generation starts. Collected per band rather
    // than per cell: both tables are small next to the 513-cell-wide band, and a base or
    // comet that despawns frees its cell for the next galaxy generated here.
    let occupied_cells: HashSet<(i32, i32)> = ctx.db.base().iter()
        .filter(|b| {
            let ly = b.position_y - cy;
            ly >= y_start && ly <= y_end
        })
        .map(|b| (b.position_x, b.position_y))
        .chain(ctx.db.meteorite2().galaxy_id().filter(galaxy.galaxy_id)
            .filter(|m| {
                let ly = m.position_y - cy;
                ly >= y_start && ly <= y_end
            })
            .map(|m| (m.position_x, m.position_y)))
        .collect();

    for ly in y_start..=y_end {
        for lx in -GALAXY_RADIUS..=GALAXY_RADIUS {
            if lx == 0 && ly == 0 { continue; } // reserved for the black hole
            if occupied_cells.contains(&(cx + lx, cy + ly)) { continue; }
            let density = galaxy_density(lx, ly, seed, arms);
            if density <= 0.0 { continue; }
            let ax = cx + lx;
            let ay = cy + ly;
            // A sun rolls first, but only if no existing sun is too close — keeping all
            // suns' influence radii non-overlapping. Generation runs in a fixed order
            // (y then x ascending), so checking already-placed suns is deterministic.
            if galaxy_spawns_sun(lx, ly, seed, density)
                && !sun_exists_within(ctx, ax, ay, SUN_MIN_SEPARATION)
            {
                // Suns take precedence — a planet is never placed on this cell.
                insert_sun(ctx, Sun {
                    sun_id: 0,
                    owner_key: unowned_key(),
                    position_x: ax,
                    position_y: ay,
                    owner_id: None,
                    probe_count: 0,
                    probe_count_hi: 0,
                    galaxy_id: galaxy.galaxy_id,
                }.with_probes(initial_neutral_probe_count(ctx, ax, ay, cx, cy)));
            } else if position_hash(lx, ly, seed) < density {
                insert_planet(ctx, Planet {
                    planet_id: 0,
                    owner_key: unowned_key(),
                    owner_id: None,
                    position_x: ax,
                    position_y: ay,
                    probe_count: 0,
                    probe_count_hi: 0,
                    level: 1,
                    last_update_tick: ctx.timestamp,
                    galaxy_id: galaxy.galaxy_id,
                }.with_probes(initial_neutral_probe_count(ctx, ax, ay, cx, cy)));
            }
        }
    }

    let next_y = y_end + 1;
    if next_y > GALAXY_RADIUS {
        // Whole disk covered — open the galaxy for spawning.
        if let Some(g) = ctx.db.galaxy().galaxy_id().find(job.galaxy_id) {
            ctx.db.galaxy().galaxy_id().update(Galaxy { ready: true, ..g });
        }
    } else {
        ctx.db.galaxy_gen_schedule().insert(GalaxyGenSchedule {
            scheduled_id: 0,
            scheduled_at: ScheduleAt::Time(ctx.timestamp + std::time::Duration::from_millis(GALAXY_GEN_TICK_MS)),
            galaxy_id: job.galaxy_id,
            next_y,
        });
    }
}

/// Pick a home position for a new spawn within `galaxy_id`: a random neutral planet inside
/// that galaxy's outer spawn ring (radius >= GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS
/// from its center) that is clear of every other player — no home within PLAYER_SPAWN_SPACING
/// and no enemy-owned planet within SPAWN_ENEMY_CLEAR_RADIUS. Returns `None` when the ring
/// has no clear neutral planet; players are NEVER placed outside the ring (deeper toward the
/// core, where neutral defenses climb) — the caller provisions a fresh galaxy instead.
/// (Rejection grids stay global; other galaxies are far enough that their homes/planets never
/// fall inside these small radii.)
fn find_spawn_planet(ctx: &ReducerContext, galaxy_id: u64) -> Option<Vec2> {
    let (gcx, gcy) = galaxy_center(ctx, galaxy_id);
    let (bodies, homes) = spawn_search_inputs(ctx, galaxy_id);

    let clear_rim = clear_ring_candidates(&bodies, &homes, gcx, gcy);
    if clear_rim.is_empty() {
        return None;
    }
    // Draw from the whole list, never the first hit — see `clear_ring_candidates`.
    let idx = ctx.rng().gen_range(0..clear_rim.len());
    Some(clear_rim[idx].clone())
}

/// Whether `galaxy_id`'s ring can currently take a spawn, without building the full candidate
/// list or touching the RNG. What the maintenance tick asks; `find_spawn_planet` is what the
/// join path uses.
fn galaxy_has_spawn_room(ctx: &ReducerContext, galaxy_id: u64) -> bool {
    let (gcx, gcy) = galaxy_center(ctx, galaxy_id);
    let (bodies, homes) = spawn_search_inputs(ctx, galaxy_id);
    has_spawn_room(&bodies, &homes, gcx, gcy)
}

/// The rows both spawn searches work from: this galaxy's planets, plus the LIVE player
/// homes near enough to reject a candidate among them (`homes_near_galaxy`).
///
/// Reads only `galaxy_id`'s planets through the index rather than scanning the whole world.
/// That is equivalent because every rejection radius is tiny next to the gap between galaxies:
/// centres sit `GALAXY_MIN_SEPARATION` apart and every planet is within `GALAXY_RADIUS` of its
/// own centre, so two planets in different galaxies are at least
/// `GALAXY_MIN_SEPARATION - 2 * GALAXY_RADIUS` = 512 GU apart, against a
/// `SPAWN_ENEMY_CLEAR_RADIUS` and a `PLAYER_SPAWN_SPACING` of a few dozen GU each
/// (`galaxy_separation_exceeds_every_spawn_rejection_radius` holds the gap against both, so
/// retuning either cannot quietly invalidate this). A foreign planet could
/// never have rejected a candidate here, and `a_planet_in_another_galaxy_never_rejects_a_candidate`
/// pins that.
fn spawn_search_inputs(ctx: &ReducerContext, galaxy_id: u64) -> (Vec<SpawnBody>, Vec<(i32, i32)>) {
    let homes = blocking_homes(homes_near_galaxy(ctx, galaxy_id).into_iter());
    let bodies: Vec<SpawnBody> = ctx.db.planet().galaxy_id().filter(galaxy_id)
        .map(|p| SpawnBody {
            x: p.position_x,
            y: p.position_y,
            owned: p.owner_id.is_some(),
            in_galaxy: true,
        })
        .collect();
    (bodies, homes)
}

/// Player rows whose home is near enough to `galaxy_id` to reject a spawn candidate in it,
/// as `(eliminated, home_x, home_y)`.
///
/// Read through the `home_x` index rather than scanning `player`, for the same reason the
/// planets above are read through `galaxy_id` — and with more at stake. `player` rows are
/// never deleted, so that scan grew with every account the game had ever issued, decayed
/// guests included, and it runs on the 30 s maintenance tick once per galaxy tried, plus
/// on every join and every respawn.
///
/// The window is the galaxy's disk grown by `PLAYER_SPAWN_SPACING`, which is a superset of
/// what can matter: a candidate lies within `GALAXY_RADIUS` of the centre and a home
/// rejects one only within `PLAYER_SPAWN_SPACING` of it. It is a bounding box rather than
/// a circle, so it keeps a few homes too far away to reject anything; the distance test
/// downstream is unchanged and simply never rejects on them.
///
/// A galaxy id with no row yields nothing, which is equivalent rather than merely safe:
/// the planet read below is scoped to the same id, so there are no candidates for a home
/// to reject either way.
fn homes_near_galaxy(ctx: &ReducerContext, galaxy_id: u64) -> Vec<(bool, i32, i32)> {
    let Some(galaxy) = ctx.db.galaxy().galaxy_id().find(galaxy_id) else {
        return Vec::new();
    };
    let reach = SPAWN_HOME_SEARCH_REACH;
    ctx.db.player().home_x()
        .filter((galaxy.center_x - reach)..=(galaxy.center_x + reach))
        .filter(|p| (p.home_y - galaxy.center_y).abs() <= reach)
        .map(|p| (p.eliminated, p.home_x, p.home_y))
        .collect()
}

/// The homes a spawn candidate must keep `PLAYER_SPAWN_SPACING` clear of, out of
/// `(eliminated, home_x, home_y)` for the player rows `homes_near_galaxy` selected.
///
/// Eliminated players are dropped. Their home is not a place anybody lives: `process_guest_decay`
/// and `restart_player` release every planet they held and never touch `home_x`/`home_y`, and if
/// they do come back `respawn_player` picks them a fresh home from scratch. Keeping the stale
/// coordinate in the grid retired the spot for good — and since a decayed guest's `player` row is
/// never deleted, a galaxy accumulated these until its whole ring was blocked. It then failed
/// `find_spawn_planet` forever, however many of its planets had gone back to neutral, so the
/// maintenance tick provisioned a fresh galaxy instead of reusing it.
///
/// Split out of `spawn_search_inputs` so the exclusion is unit-testable, like
/// `countable_planets` is for meteorites: a test world's players are all live, so an
/// end-to-end test cannot tell whether this filter is applied.
fn blocking_homes(players: impl Iterator<Item = (bool, i32, i32)>) -> Vec<(i32, i32)> {
    players
        .filter(|(eliminated, _, _)| !eliminated)
        .map(|(_, x, y)| (x, y))
        .collect()
}

/// One planet as the spawn search sees it, flattened out of the `planet` table so the
/// selection logic stays pure and testable.
///
/// `owned` feeds the enemy-territory grid and is honoured for EVERY body, including ones
/// outside the galaxy being searched; `in_galaxy` gates candidacy alone. `meteorite` also
/// bars candidacy only — a meteorite is real enemy territory while it lasts, it just cannot
/// be a home.
#[derive(Clone, Copy, Debug, PartialEq)]
struct SpawnBody {
    x: i32,
    y: i32,
    owned: bool,
    in_galaxy: bool,
}

/// Every body that could be a joining player's home: inside the searched galaxy, neutral,
/// out in the spawn ring, and clear of both every existing home
/// (`PLAYER_SPAWN_SPACING`) and every owned planet (`SPAWN_ENEMY_CLEAR_RADIUS`).
///
/// Pure core of `find_spawn_planet`. It returns the WHOLE list because the caller draws from
/// it uniformly: stopping at the first hit would pile every spawn onto whichever body the
/// scan happened to reach first. `has_spawn_room` is the boolean-only counterpart, for
/// callers that only need to know whether the ring can take anyone.
///
/// Both rejection grids are built in full before any candidate is tested. Fusing the two
/// passes would let a candidate through whenever the owned planet that should have rejected
/// it sits later in `bodies` — hence the order-independence tests.
fn clear_ring_candidates(
    bodies: &[SpawnBody],
    homes: &[(i32, i32)],
    gcx: i32,
    gcy: i32,
) -> Vec<Vec2> {
    let rejection = SpawnRejection::build(bodies, homes);
    eligible_ring_bodies(bodies, gcx, gcy)
        .filter(|b| rejection.is_clear(b.x, b.y))
        .map(|b| Vec2 { x: b.x, y: b.y })
        .collect()
}

/// Whether the searched galaxy's ring can currently take a spawn at all.
///
/// Same predicate as `clear_ring_candidates`, stopping at the first clear body — `any` is
/// short-circuiting, so a galaxy with room usually costs a handful of checks instead of a
/// full pass plus a Vec. It still builds both rejection grids in full first, because a
/// candidate can be rejected by an owned planet appearing anywhere in `bodies`.
///
/// This is the only place allowed to stop early: the real spawn path draws uniformly and must
/// see every candidate. `has_spawn_room_agrees_with_the_candidate_list` pins the two together.
fn has_spawn_room(bodies: &[SpawnBody], homes: &[(i32, i32)], gcx: i32, gcy: i32) -> bool {
    let rejection = SpawnRejection::build(bodies, homes);
    eligible_ring_bodies(bodies, gcx, gcy).any(|b| rejection.is_clear(b.x, b.y))
}

/// Bodies that could be a home before the proximity rules are applied: in the searched galaxy,
/// neutral, and out in the spawn ring.
///
/// A comet used to need excluding here, because it was a planet row and a spawn could land on
/// one that vanished within the hour. Comets have their own table now, so nothing this walks
/// can be one.
fn eligible_ring_bodies<'a>(
    bodies: &'a [SpawnBody],
    gcx: i32,
    gcy: i32,
) -> impl Iterator<Item = &'a SpawnBody> + 'a {
    let spawn_min_radius = (GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS as f64).max(0.0);
    let rim_min2 = (spawn_min_radius * spawn_min_radius) as i64;
    bodies.iter().filter(move |b| {
        if !b.in_galaxy || b.owned {
            return false;
        }
        let ddx = (b.x - gcx) as i64;
        let ddy = (b.y - gcy) as i64;
        ddx * ddx + ddy * ddy >= rim_min2
    })
}

/// The two spatial grids a spawn candidate is tested against: existing player homes
/// (`PLAYER_SPAWN_SPACING`) and owned planets (`SPAWN_ENEMY_CLEAR_RADIUS`).
///
/// Both are built in full before any candidate is tested. Testing while filling would let a
/// candidate through whenever the owned planet that should have rejected it sits later in
/// `bodies` — the order-independence tests exist for exactly that.
struct SpawnRejection {
    home_cell: i32,
    homes: HashMap<(i32, i32), Vec<(i32, i32)>>,
    enemy_cell: i32,
    owned: HashMap<(i32, i32), Vec<(i32, i32)>>,
}

impl SpawnRejection {
    fn build(bodies: &[SpawnBody], homes: &[(i32, i32)]) -> Self {
        let home_cell = PLAYER_SPAWN_SPACING.max(1);
        let mut home_grid: HashMap<(i32, i32), Vec<(i32, i32)>> = HashMap::new();
        for &(hx, hy) in homes {
            let key = (hx.div_euclid(home_cell), hy.div_euclid(home_cell));
            home_grid.entry(key).or_default().push((hx, hy));
        }

        let enemy_cell = SPAWN_ENEMY_CLEAR_RADIUS.max(1);
        let mut owned_grid: HashMap<(i32, i32), Vec<(i32, i32)>> = HashMap::new();
        for b in bodies {
            if b.owned {
                let key = (b.x.div_euclid(enemy_cell), b.y.div_euclid(enemy_cell));
                owned_grid.entry(key).or_default().push((b.x, b.y));
            }
        }

        Self { home_cell, homes: home_grid, enemy_cell, owned: owned_grid }
    }

    /// No home within `PLAYER_SPAWN_SPACING` and no owned planet within
    /// `SPAWN_ENEMY_CLEAR_RADIUS`.
    fn is_clear(&self, x: i32, y: i32) -> bool {
        !self.home_within(x, y) && !self.owned_within(x, y)
    }

    fn home_within(&self, cx: i32, cy: i32) -> bool {
        let min_dist = PLAYER_SPAWN_SPACING as f64;
        Self::neighbours(&self.homes, self.home_cell, cx, cy).any(|(hx, hy)| {
            let ddx = (hx - cx) as f64;
            let ddy = (hy - cy) as f64;
            (ddx * ddx + ddy * ddy).sqrt() < min_dist
        })
    }

    fn owned_within(&self, cx: i32, cy: i32) -> bool {
        let r2 = (SPAWN_ENEMY_CLEAR_RADIUS as i64) * (SPAWN_ENEMY_CLEAR_RADIUS as i64);
        Self::neighbours(&self.owned, self.enemy_cell, cx, cy).any(|(px, py)| {
            let ddx = (px - cx) as i64;
            let ddy = (py - cy) as i64;
            ddx * ddx + ddy * ddy <= r2
        })
    }

    /// Every point in the 3x3 block of cells around (cx, cy). The cell size is the rejection
    /// radius, so nothing outside that block can be close enough to matter.
    fn neighbours<'a>(
        grid: &'a HashMap<(i32, i32), Vec<(i32, i32)>>,
        cell: i32,
        cx: i32,
        cy: i32,
    ) -> impl Iterator<Item = (i32, i32)> + 'a {
        let cell_x = cx.div_euclid(cell);
        let cell_y = cy.div_euclid(cell);
        (-1..=1).flat_map(move |dx| (-1..=1).map(move |dy| (dx, dy)))
            .filter_map(move |(dx, dy)| grid.get(&(cell_x + dx, cell_y + dy)))
            .flat_map(|bucket| bucket.iter().copied())
    }
}

/// The cells a starter pocket still has to be filled with, nearest-first, up to `wanted`
/// of them. Pure so `mod tests` — which cannot build a `ReducerContext` — can cover the two
/// rules that matter: an occupied cell is never handed back, and what comes back is ordered
/// by distance from home so the pocket grows outward rather than in scan order.
///
/// `is_free` answers for ONE cell, so the caller may back it with anything: a live
/// `cell_occupied` probe in the reducer, a fixture set in a test. The home cell itself is
/// never offered — it already holds the home planet. Candidates are distinct cells, so the
/// caller may insert them in any order or all at once; nothing here depends on the caller
/// reading its own writes back.
fn starter_cluster_cells(
    home_x: i32,
    home_y: i32,
    radius: i32,
    wanted: u32,
    is_free: impl Fn(i32, i32) -> bool,
) -> Vec<(i32, i32)> {
    let r2 = (radius * radius) as i64;
    let mut candidates: Vec<(i32, i32, i64)> = Vec::new();
    for dx in -radius..=radius {
        for dy in -radius..=radius {
            if dx == 0 && dy == 0 { continue; }
            let d2 = (dx * dx + dy * dy) as i64;
            if d2 > r2 { continue; }
            candidates.push((home_x + dx, home_y + dy, d2));
        }
    }
    // Stable: cells at equal distance tie-break on the dx-outer / dy-inner order they were
    // pushed in above. `sort_unstable_by_key` would silently change which cells a starter
    // pocket gets, with nothing to catch it.
    candidates.sort_by_key(|c| c.2);
    let mut picked = Vec::new();
    for (x, y, _) in candidates {
        if picked.len() as u32 >= wanted { break; }
        if is_free(x, y) {
            picked.push((x, y));
        }
    }
    picked
}

/// Make `pos` the owner's home planet and guarantee a fair starter pocket of neutral
/// planets around it. The galaxy is already generated, so this only claims the home tile
/// (which already exists, since spawns land on existing planets) and tops up nearby
/// neutral planets if the surrounding arm is too sparse.
///
/// Errs only if `pos` is not an existing planet AND already holds some other body — a base,
/// a comet, a sun. `find_spawn_planet` never returns such a cell today, so this is not
/// reachable in practice, but a home planet is never worth silently dropping: failing here
/// rolls back the whole join/respawn transaction so the caller retries into a different spot
/// instead of leaving a player with no home planet at all.
fn establish_home(ctx: &ReducerContext, pos: &Vec2, owner: Identity, galaxy_id: u64) -> Result<(), String> {
    let (gcx, gcy) = galaxy_center(ctx, galaxy_id);
    // Claim (or create) the home planet — never steal another player's planet.
    if let Some(existing) = ctx.db.planet().planet_pos().filter((pos.x, pos.y)).next() {
        if existing.owner_id.is_none() || existing.owner_id == Some(owner) {
            put_planet(ctx, Planet {
                owner_id: Some(owner),
                level: 1,
                last_update_tick: ctx.timestamp,
                ..existing
            }.with_probes(HOME_PLANET_START_PROBES));
        }
    } else {
        if cell_occupied(ctx, pos.x, pos.y) {
            return Err("Home cell is occupied".to_string());
        }
        insert_planet(ctx, Planet {
            planet_id: 0,
            owner_key: owner_key_of(Some(owner)),
            owner_id: Some(owner),
            position_x: pos.x,
            position_y: pos.y,
            probe_count: 0,
            probe_count_hi: 0,
            level: 1,
            last_update_tick: ctx.timestamp,
            galaxy_id,
        }.with_probes(HOME_PLANET_START_PROBES));
    }

    // Guarantee at least STARTER_CLUSTER_MIN_PLANETS neutral planets within
    // STARTER_CLUSTER_RADIUS, generating extras if the arm is sparse.
    let r = STARTER_CLUSTER_RADIUS;
    let r2 = (r * r) as i64;
    let x_min = pos.x - r;
    let x_max = pos.x + r;
    let neutral_nearby = ctx.db.planet().planet_pos()
        .filter(x_min..=x_max)
        .filter(|p| {
            if p.owner_id.is_some() { return false; }
            let dx = (p.position_x - pos.x) as i64;
            let dy = (p.position_y - pos.y) as i64;
            dx * dx + dy * dy <= r2
        })
        .count() as u32;

    if neutral_nearby < STARTER_CLUSTER_MIN_PLANETS {
        // `cell_occupied` per candidate rather than a hand-built occupied set: at most
        // (2r+1)^2 point lookups, cheaper than the `planet_pos`/`sun_pos` prefix scans this
        // replaced, and the one check that also keeps a starter planet off a base's or a
        // comet's cell — the earlier set only ever excluded planets and suns.
        let wanted = STARTER_CLUSTER_MIN_PLANETS - neutral_nearby;
        let cells = starter_cluster_cells(pos.x, pos.y, r, wanted, |x, y| !cell_occupied(ctx, x, y));
        for (x, y) in cells {
            insert_planet(ctx, Planet {
                planet_id: 0,
                owner_key: unowned_key(),
                owner_id: None,
                position_x: x,
                position_y: y,
                probe_count: 0,
                probe_count_hi: 0,
                level: 1,
                last_update_tick: ctx.timestamp,
                galaxy_id,
            }.with_probes(initial_neutral_probe_count(ctx, x, y, gcx, gcy)));
        }
    }
    Ok(())
}

/// Returns (materialized_count, new_last_update_tick).
/// The timestamp advances by exactly the consumed ticks, preserving partial progress.
fn apply_production_with_interval(planet: &Planet, now: Timestamp, interval_ms: u64, rate: u32) -> (u64, Timestamp) {
    let now_ms = now
        .to_duration_since_unix_epoch()
        .unwrap_or_default()
        .as_millis();
    let tick_ms = planet.last_update_tick
        .to_duration_since_unix_epoch()
        .unwrap_or_default()
        .as_millis();
    let (count, elapsed_consumed_ms) = compute_production_with_interval(
        planet.probes(),
        rate,
        planet.owner_id.is_some(),
        now_ms.saturating_sub(tick_ms) as u64,
        interval_ms,
    );
    if elapsed_consumed_ms == 0 {
        return (count, planet.last_update_tick);
    }
    let new_tick = planet.last_update_tick + std::time::Duration::from_millis(elapsed_consumed_ms);
    (count, new_tick)
}

/// Pure production math — no DB or Timestamp dependency, fully testable.
/// Returns (new_probe_count, consumed_ms).
#[cfg(test)]
fn compute_production(probe_count: u64, level: u32, has_owner: bool, elapsed_ms: u64) -> (u64, u64) {
    let rate = production_per_tick(level);
    compute_production_with_interval(probe_count, rate, has_owner, elapsed_ms, PROBE_PRODUCTION_INTERVAL_MS)
}

/// Pure production math with custom interval and per-tick rate.
/// There is no capacity and no decay: an owned body gains `rate` probes per elapsed
/// interval, without bound. `rate == 0` (a neutral/unowned body) produces nothing.
fn compute_production_with_interval(
    probe_count: u64,
    rate: u32,
    has_owner: bool,
    elapsed_ms: u64,
    interval_ms: u64,
) -> (u64, u64) {
    // Production (or idle) uses the production interval, which the Construction
    // upgrade may shorten.
    let ticks = elapsed_ms / interval_ms;
    if ticks == 0 {
        return (probe_count, 0);
    }
    let consumed_ms = ticks * interval_ms;
    let count = if has_owner {
        probe_count.saturating_add(ticks.saturating_mul(u64::from(rate)))
    } else {
        probe_count
    };
    (count, consumed_ms)
}

/// Command Center CPU regained by `now_ms`, and the tick that value is stamped at.
///
/// The same shape as `compute_production_with_interval` and for the same reason: the pool
/// advances in whole points and the tick advances by exactly the points consumed, so a
/// spend every few seconds does not round the remainder away and starve the regen. Once
/// the pool is full the remainder is meaningless, so the tick snaps to `now_ms` rather
/// than trailing however long the player was away.
///
/// Pure: no DB, no Timestamp. `cpu_tick_ms == 0` means "never stamped", which elapses to
/// all of time and clamps to `CPU_MAX` — the column default and `empty_player_private`
/// both lean on that to hand out a full pool without a migration.
///
/// `boost_expires_ms` is when the player's CPU regen boost ends, zero for none. The boost
/// changes the rate at most once, so the walk is at most two segments: boosted up to
/// `min(now, expiry)`, then base from the expiry on. The part of a boosted interval left
/// over at the boundary is dropped rather than converted, which the client mirrors
/// (`computeCpu`); it is under one boosted interval of regen. The pool cap is `CPU_MAX`
/// with or without a boost.
fn apply_cpu_regen(cpu: u32, cpu_tick_ms: u64, now_ms: u64, boost_expires_ms: u64) -> (u32, u64) {
    if cpu >= CPU_MAX {
        return (CPU_MAX, now_ms);
    }
    let (mut pool, mut tick) = (cpu, cpu_tick_ms);
    if boost_expires_ms > tick {
        let segment_end = now_ms.min(boost_expires_ms);
        (pool, tick) = cpu_regen_segment(pool, tick, segment_end, cpu_boost_interval_ms());
        if pool >= CPU_MAX {
            return (CPU_MAX, now_ms);
        }
        if now_ms <= boost_expires_ms {
            return (pool, tick);
        }
        tick = tick.max(boost_expires_ms);
    }
    let (pool, tick) = cpu_regen_segment(pool, tick, now_ms, CPU_REGEN_INTERVAL_MS);
    if pool >= CPU_MAX {
        return (CPU_MAX, now_ms);
    }
    (pool, tick)
}

/// Whole points regained between `tick` and `end` at one point per `interval_ms`, and the
/// tick advanced by exactly the points consumed. May exceed `CPU_MAX`; the caller clamps.
fn cpu_regen_segment(pool: u32, tick: u64, end: u64, interval_ms: u64) -> (u32, u64) {
    let gained = (end.saturating_sub(tick) / interval_ms).min(CPU_MAX as u64) as u32;
    (pool.saturating_add(gained), tick + gained as u64 * interval_ms)
}

/// Milliseconds per regained point while the CPU regen boost is active.
fn cpu_boost_interval_ms() -> u64 {
    let spec = boost_spec(BOOST_CPU_REGEN).expect("the CPU regen boost is in the catalogue");
    CPU_REGEN_INTERVAL_MS * 100 / spec.multiplier_pct as u64
}

/// CPU spendable now. The read-only half of `apply_cpu_regen`, for the gate and for
/// anything that must not write.
fn cpu_available(cpu: u32, cpu_tick_ms: u64, now_ms: u64, boost_expires_ms: u64) -> u32 {
    apply_cpu_regen(cpu, cpu_tick_ms, now_ms, boost_expires_ms).0
}

/// The burst-rate gate's numbers, as a `rate_bucket` spec.
const ACTION_SPEC: rate_bucket::BucketSpec = rate_bucket::BucketSpec {
    max: ACTION_BUDGET_MAX,
    regen_ms: ACTION_REGEN_INTERVAL_MS,
    lockouts_ms: &ACTION_LOCKOUT_MS,
    decay_ms: ACTION_VIOLATION_DECAY_MS,
};

/// Burst-rate tokens regained by `now_ms`, and the tick that value is stamped at.
///
/// Unlike the CPU pool, `tick_ms == 0` is not a "hand out a full bucket" sentinel: a fresh
/// row is constructed full by `action_meter`, so this only ever sees a real stamp.
fn apply_action_regen(tokens: u32, tick_ms: u64, now_ms: u64) -> (u32, u64) {
    rate_bucket::regen(&ACTION_SPEC, tokens, tick_ms, now_ms)
}

/// How long a lockout lasts for a player who has now tripped the gate `violations` times.
fn action_lockout_ms(violations: u32) -> u64 {
    rate_bucket::lockout_ms(&ACTION_SPEC, violations)
}

use rate_bucket::RateDecision;

/// The burst-rate gate for one call costing `cost` tokens: `rate_bucket::decide` over the
/// action meter's columns.
fn rate_decision(meter: &PlayerActionMeter, now_ms: u64, cost: u32) -> RateDecision {
    rate_bucket::decide(&ACTION_SPEC, &meter.state(), now_ms, cost)
}

/// Linear proximity-to-core factor in [0, 1] used to scale gameplay quantities toward
/// the galaxy center (cx, cy). It stays 0 throughout the outer spawn ring (radius >=
/// GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS) so the ring sees uniform rim conditions,
/// then ramps linearly to 1 at the core.
fn core_proximity(x: i32, y: i32, cx: i32, cy: i32) -> f64 {
    let dist = distance_grid_units(x, y, cx, cy);
    let ring_radius = GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS as f64;
    if ring_radius <= 0.0 {
        return 0.0;
    }
    (1.0 - dist / ring_radius).clamp(0.0, 1.0)
}

/// Initial probe count for a freshly-generated neutral planet, scaled by proximity
/// to its galaxy center (cx, cy): both the lower and upper bounds of the random roll grow
/// linearly toward the core — lower from NEUTRAL_PROBE_RIM_MIN to NEUTRAL_PROBE_CORE_MIN,
/// upper from NEUTRAL_PROBE_RIM_MAX to NEUTRAL_PROBE_CORE_MAX — so core planets are far
/// more valuable and contested. The scaling is flat at the rim values across the outer spawn
/// ring (radius >= GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS) and only ramps inside it
/// (see `core_proximity`). The roll is in `lower..=upper`.
fn initial_neutral_probe_count(ctx: &ReducerContext, x: i32, y: i32, cx: i32, cy: i32) -> u64 {
    let proximity = core_proximity(x, y, cx, cy);
    let lower = (NEUTRAL_PROBE_RIM_MIN as f64
        + (NEUTRAL_PROBE_CORE_MIN - NEUTRAL_PROBE_RIM_MIN) as f64 * proximity)
        .round() as u32;
    let upper = (NEUTRAL_PROBE_RIM_MAX as f64
        + (NEUTRAL_PROBE_CORE_MAX - NEUTRAL_PROBE_RIM_MAX) as f64 * proximity)
        .round() as u32;
    u64::from(random_u32(ctx, lower, upper))
}

/// Speed multiplier for a swarm based on the source's distance from its galaxy
/// center (cx, cy): flat 4× across the outer spawn band, then ramps down linearly to 0.25×
/// at the core (see `core_proximity`). Independent of swarm size.
fn swarm_speed_multiplier(source_x: i32, source_y: i32, cx: i32, cy: i32) -> f64 {
    let proximity = core_proximity(source_x, source_y, cx, cy);
    balance::SWARM_SPEED_RIM - balance::SWARM_SPEED_RANGE * proximity
}

/// Pure math: travel time in ms given distance in grid units and the source's
/// position relative to its galaxy center (cx, cy). Baseline is
/// `dist_gu · PROBE_PRODUCTION_INTERVAL_MS` (1 tile = 60 s); the distance-from-center
/// speed multiplier divides that, so rim swarms are fast and core swarms are slow.
fn compute_travel_time_ms(dist_gu: f64, source_x: i32, source_y: i32, cx: i32, cy: i32) -> u64 {
    (dist_gu * PROBE_PRODUCTION_INTERVAL_MS as f64
        / swarm_speed_multiplier(source_x, source_y, cx, cy)) as u64
}

/// Pure math: the border toll for a galaxy of the given age. Younger than
/// `GALAXY_GRACE_PERIOD_MS` is fully unreachable — a galaxy gets that long to settle before
/// anyone outside can invade it. After that the toll starts at 100 and falls
/// `BORDER_TOLL_DECAY_PCT_PER_DAY` points per day, floored at 0, so an old galaxy is cheap to
/// reach whatever its claimed fraction is; how claimed a galaxy is no longer affects the toll.
///
/// The decay ROUNDS UP, so the toll is the lower of the two adjacent whole percents. That is
/// what keeps `UNREACHABLE_LOSS_PCT` reserved for the grace period: truncating would hold
/// a galaxy at 100, closed, for the first 1 / BORDER_TOLL_DECAY_PCT_PER_DAY of a day after
/// its countdown had already run out. Whole-day ages land exactly either way.
///
/// The result is the CEILING for `Galaxy.cross_loss_pct`, not the value itself: a galaxy
/// created without a shield starts below this curve and stays there, so writers go through
/// `next_border_toll` rather than storing this directly.
fn galaxy_border_toll(age_ms: u64) -> u32 {
    if age_ms < GALAXY_GRACE_PERIOD_MS {
        return UNREACHABLE_LOSS_PCT;
    }
    // `ms_open` is capped before multiplying: age can be an arbitrary u64 (a galaxy older
    // than the server itself), and `100 / BORDER_TOLL_DECAY_PCT_PER_DAY` days of decay
    // already saturates the toll at 0, so nothing past that needs to survive the multiply.
    // The cap itself must not round to whole days — that would make the decay stepwise
    // instead of linear — so it is expressed in the same milliseconds the division uses.
    const DAY_MS: u64 = 24 * 3_600_000;
    let ms_to_zero = (100 / BORDER_TOLL_DECAY_PCT_PER_DAY) as u64 * DAY_MS;
    let ms_open = (age_ms - GALAXY_GRACE_PERIOD_MS).min(ms_to_zero);
    let decayed_pct = (BORDER_TOLL_DECAY_PCT_PER_DAY as u64 * ms_open).div_ceil(DAY_MS);
    UNREACHABLE_LOSS_PCT - decayed_pct.min(UNREACHABLE_LOSS_PCT as u64) as u32
}

/// The toll a galaxy should carry now: what its age implies, never above what it already
/// carries.
///
/// The clamp is invisible to an ordinary galaxy, because `galaxy_border_toll` already only
/// ever falls with age. What it buys is the other kind of galaxy: one created with a toll of
/// 0 (`GalaxyKind::Open`) is never re-shielded by a later tick, however young it still is.
/// That is what lets "has this galaxy got a shield" be answered by `Galaxy.cross_loss_pct`
/// alone, with no second column to keep in step with it.
///
/// Every writer of `cross_loss_pct` goes through here — `refresh_border_tolls`, `age_galaxy`
/// and `migrate_legacy_galaxy_creation_dates` — so a galaxy's kind cannot be changed by
/// anything short of creating it.
fn next_border_toll(age_ms: u64, current_pct: u32) -> u32 {
    galaxy_border_toll(age_ms).min(current_pct)
}

/// Fixed-point denominator the consumption rate is carried in. A doubling window's
/// interpolation is exact in twenty-fourths of a day, so cubing the hours in a day clears
/// every division below without a remainder.
///
/// Test-gated with the two rate functions under it. The running module never wants a rate —
/// `consume_unstable_black_holes` works from cumulative totals, because a rate of one a day
/// against a 30 s tick truncates to nothing. The rate is still where the curve is DEFINED, so
/// it lives here rather than in the test module: `the_consumption_curve_matches_an_hour_by_hour_sum`
/// is what ties the closed form below to it, and the wiki quotes it through the fixture.
#[cfg(test)]
const RATE_SCALE: u64 = 24 * 24 * 24;

/// Pure math: whether a galaxy of this age has an unstable black hole.
///
/// Nothing before `BLACK_HOLE_INSTABILITY_MS` is consumed and everything after it is. The
/// black hole's label switches from the border toll to a countdown at that moment, which is
/// why `BORDER_TOLL_OPEN_MS` has to come first.
fn black_hole_is_unstable(age_ms: u64) -> bool {
    age_ms >= BLACK_HOLE_INSTABILITY_MS
}

/// Pure math: megaprobes an unstable black hole eats per day, `hours_unstable` hours in,
/// carried in `RATE_SCALE`ths so the fraction inside a doubling window survives integer
/// division.
///
/// The rate starts at `BLACK_HOLE_CONSUMPTION_START_PER_DAY` and DOUBLES every
/// `BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS`. Inside a window it is LINEARLY INTERPOLATED
/// between the two powers rather than evaluated as a true `2^x`. That is deliberate:
/// `f64::powf` and JavaScript's `Math.pow` are not guaranteed to agree in the last bit, and
/// the client renders a countdown off this same curve, so a true exponential would buy a
/// flickering timer and a parity test that fails on one platform. Interpolation keeps both
/// implementations in integer arithmetic and exactly equal. The chord sits above the curve
/// it approximates, by at most 6% mid-window (2^0.5 = 1.414 against 1.5), which is nothing
/// next to a rate that doubles daily.
#[cfg(test)]
fn megaprobe_consumption_rate_scaled(hours_unstable: u64) -> u64 {
    let h = hours_unstable.min(BLACK_HOLE_CONSUMPTION_MAX_HOURS);
    let d = BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS;
    let (whole, frac) = (h / d, h % d);
    // (d + frac) / d walks from 1 at the start of a window to 2 at its end; RATE_SCALE / d
    // is exact because RATE_SCALE is a power of d.
    BLACK_HOLE_CONSUMPTION_START_PER_DAY * (1u64 << whole) * (d + frac) * (RATE_SCALE / d)
}

/// Megaprobes per day, whole. For the wiki table and the fixture; the running module reads
/// the cumulative below and never a rate.
#[cfg(test)]
fn megaprobe_consumption_rate_per_day(hours_unstable: u64) -> u64 {
    megaprobe_consumption_rate_scaled(hours_unstable) / RATE_SCALE
}

/// Pure math: total megaprobes an unstable black hole has eaten `ms_unstable` after turning
/// unstable, rounded down.
///
/// The hour-by-hour sum of `megaprobe_consumption_rate_scaled / 24`, in closed form. Every
/// whole doubling window contributes `2^k * d * (3d - 1) / 2` rate-units, so the whole
/// windows collapse to a geometric series and only the last partial one needs an arithmetic
/// series. Both halves are doubled to stay integral and the single division at the end
/// undoes it, so nothing truncates twice and the figure never runs ahead of the curve.
/// `the_consumption_curve_matches_an_hour_by_hour_sum` pins the two against each other.
///
/// Clamped at `BLACK_HOLE_CONSUMPTION_MAX_HOURS`: past there the total already exceeds any
/// `u32` garrison, which is the only fact a caller wants, and the shift would overflow.
fn megaprobes_consumed_by(ms_unstable: u64) -> u64 {
    let hours = (ms_unstable / 3_600_000).min(BLACK_HOLE_CONSUMPTION_MAX_HOURS);
    let d = BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS;
    let (whole, frac) = (hours / d, hours % d);
    let full = ((1u64 << whole) - 1) * d * (3 * d - 1);
    let partial = (1u64 << whole) * (2 * d * frac + frac * frac.saturating_sub(1));
    BLACK_HOLE_CONSUMPTION_START_PER_DAY * (full + partial) / (2 * 24 * d)
}

/// Pure math: the galaxy age, in whole days, at which a galaxy falls when every planet in its
/// disk is held at `MAX_LEVEL` and everything they produce is routed into the black hole.
///
/// The upper bound on a galaxy's life, and the one figure that says whether
/// `BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS` is tuned: a doubling period that lets perfect play
/// hold a galaxy for a year is not a lifespan. Quoted by the wiki through `balance()` and
/// pinned by the fixture, so retuning the period moves the prose.
///
/// Simulated hour by hour rather than solved, because the break-even is where an exponential
/// crosses a constant and the answer is wanted in whole days anyway.
fn full_disk_lifetime_days() -> u64 {
    let probes_per_megaprobe = SUPERPROBE_COST as u64 * MEGAPROBE_COST as u64;
    let probes_per_day = GALAXY_DISK_PLANET_ESTIMATE as u64
        * production_per_tick(MAX_LEVEL) as u64
        * (24 * 3_600_000 / PROBE_PRODUCTION_INTERVAL_MS);
    let supply_per_hour = probes_per_day / probes_per_megaprobe / 24;
    let mut garrison = 0u64;
    for hour in 0..BLACK_HOLE_CONSUMPTION_MAX_HOURS {
        garrison += supply_per_hour;
        let eaten = megaprobes_consumed_by((hour + 1) * 3_600_000)
            - megaprobes_consumed_by(hour * 3_600_000);
        if eaten > garrison {
            return balance::BLACK_HOLE_INSTABILITY_DAYS + hour / 24;
        }
        garrison -= eaten;
    }
    // Unreachable while the rate doubles: it passes any constant supply long before the clamp.
    balance::BLACK_HOLE_INSTABILITY_DAYS + BLACK_HOLE_CONSUMPTION_MAX_HOURS / 24
}

/// Pure decision: whether this tick is the one that should warn the black hole's owner that
/// their galaxy has started eating itself.
///
/// True exactly once per black hole, on the first tick where the curve owes a whole
/// megaprobe. Not on the tick where instability begins: at one megaprobe a day the curve owes
/// nothing whole for the first eighteen hours, and a predicate that fired on "nothing
/// consumed yet" alone would write the row on every 30 s tick of those hours and evict the
/// owner's whole log. `the_unstable_warning_fires_exactly_once` pins the once-only property,
/// which is the part that is easy to get wrong.
fn should_warn_unstable(consumed: u64, owed: u64) -> bool {
    owed > 0 && consumed == 0
}

/// Pure math: megaprobes this tick owes, given the running total already stored and what the
/// curve owes by now. Zero means the black hole's row would be written back exactly as it
/// stands, and so must not be written at all.
///
/// `consume_unstable_black_holes` runs every GALAXY_MAINTENANCE_INTERVAL_MS while
/// `megaprobes_consumed_by` moves only on whole hours, so 119 ticks out of every 120 come back
/// zero here. Writing on those anyway stored a byte-identical row and fanned it out to every
/// connected client, which holds `black_hole` unfiltered — the same waste
/// `refresh_border_tolls` and `write_planet_count` guard against.
///
/// `owed` is monotonic in the galaxy's age, so "owes nothing" and "the row would not change"
/// are the same condition: `probe_count` falls by exactly this much.
/// `an_unstable_black_hole_is_written_hourly_not_every_tick` pins the reduction.
fn black_hole_consumption_delta(consumed: u64, owed: u64) -> u64 {
    owed.saturating_sub(consumed)
}

/// Pure math: milliseconds until an unstable black hole's garrison reaches 0, given what its
/// instability has eaten so far and how long it has been unstable. 0 means the garrison is
/// already spent, which is the tick that destroys the galaxy.
///
/// Binary search for the first hour whose cumulative passes `consumed + garrison`. The answer
/// is an hour boundary and deliberately not interpolated inside one: `megaprobes_consumed_by`
/// only moves on whole hours, so that boundary is the moment `consume_unstable_black_holes`
/// will actually act. A finer answer would be a countdown that reads zero while the garrison
/// is still standing. The label still moves every minute, because what it renders is this
/// deadline minus a clock that keeps running.
///
/// The search is bounded rather than open-ended because the rate doubles daily: a `u32` full
/// of megaprobes is gone inside `BLACK_HOLE_CONSUMPTION_MAX_HOURS` whatever the garrison.
fn ms_until_black_hole_collapse(consumed: u64, garrison: u64, ms_unstable: u64) -> u64 {
    let target = consumed.saturating_add(garrison);
    if megaprobes_consumed_by(ms_unstable) >= target {
        return 0;
    }
    let mut hi = BLACK_HOLE_CONSUMPTION_MAX_HOURS;
    if megaprobes_consumed_by(hi * 3_600_000) < target {
        // Past the clamp, so the curve has stopped growing and cannot reach this garrison.
        // Report the clamp; nothing real gets here (see `BLACK_HOLE_CONSUMPTION_MAX_HOURS`).
        return (hi * 3_600_000).saturating_sub(ms_unstable);
    }
    // Invariant: `lo` has not passed `target` and `hi` has, so they close on the hour the
    // garrison runs out in.
    let mut lo = ms_unstable / 3_600_000;
    while hi - lo > 1 {
        let mid = lo + (hi - lo) / 2;
        if megaprobes_consumed_by(mid * 3_600_000) >= target {
            hi = mid;
        } else {
            lo = mid;
        }
    }
    (hi * 3_600_000).saturating_sub(ms_unstable)
}

/// Pure math: the size a swarm actually flies with. Crossing into another galaxy destroys
/// `loss_pct`% of the launched probes, floored; `loss_pct` is 0 for a launch that stays
/// inside one galaxy. The source pays the full `probe_count` either way — the loss is the
/// crossing, not a refund. Applied at LAUNCH, so a swarm row always carries the count that
/// will arrive and `probe_count` stays constant in flight.
///
/// Fewer than `min_payload_for(1, loss_pct)` units crossing therefore arrive as NOTHING.
/// There used to be a `.max(1)` here to avoid that, and it made the toll optional: a
/// payload of 1 arrived intact, so anyone sending one unit at a time paid nothing. Reached
/// without scripting through a sun→sun relay set at its lowest threshold, one super-probe.
/// The launch paths gate on `min_payload_for` instead, so a swarm that would vanish is
/// refused rather than silently swallowed.
fn apply_cross_galaxy_loss(probe_count: u64, loss_pct: u32) -> u64 {
    if loss_pct == 0 {
        return probe_count;
    }
    if loss_pct >= 100 {
        return 0;
    }
    // u128 intermediate: probe_count * 100 would overflow u64 past ~1.8e17.
    ((u128::from(probe_count) * u128::from(100 - loss_pct)) / 100) as u64
}

/// Pure math: the smallest payload a source must field for at least ONE unit to survive
/// the border AND convert, given a tier-up conversion costing `unit_cost` per unit.
///
/// Within a galaxy that is just `unit_cost`. Across a border the toll is taken at launch
/// and the conversion floors on arrival, so the two compound: `unit_cost` super-probes'
/// worth of probes crossing a 90% border arrives as a tenth of `unit_cost`, which converts
/// to zero and is lost outright. The launch reducers and the automation thresholds both
/// gate on this so that failure mode is unreachable.
///
/// `None` when `loss_pct` is 100: nothing survives that border at any payload, so there is
/// no floor to state and every caller refuses the launch outright.
///
/// Rounds UP: a floor one probe short of a full conversion is the bug this exists to
/// prevent. At unit_cost 100 and a 90% toll this is 1000.
///
/// Mirrored client-side as `minPayloadFor` in client/src/constants.ts.
fn min_payload_for(unit_cost: u32, loss_pct: u32) -> Option<u32> {
    if loss_pct == 0 {
        return Some(unit_cost);
    }
    if loss_pct >= 100 {
        return None;
    }
    let survive_pct = (100 - loss_pct) as u64;
    Some(((unit_cost as u64 * 100).div_ceil(survive_pct)) as u32)
}

/// The lowest legal threshold for a tier-up attack automation, given the conversion's
/// `unit_cost` and the toll at the target galaxy's border.
///
/// An automation drains its source in full on every firing, so a threshold below the
/// payload floor does not merely under-perform — it converts to zero on arrival and burns
/// the source's entire output, on a timer, forever. This is the gate that makes that
/// unreachable, at set time and again at firing time (legacy rows written before the gate
/// existed simply accumulate to the floor instead of wasting).
///
/// `None` for an unreachable target; see `min_payload_for`.
///
/// Mirrored client-side as `tieredThresholdFloor` in client/src/constants.ts.
fn tiered_threshold_floor(unit_cost: u32, loss_pct: u32) -> Option<u32> {
    Some(min_payload_for(unit_cost, loss_pct)?.max(TIERED_ATTACK_AUTOMATION_THRESHOLD_MIN))
}

/// The threshold a planet attack automation actually fires at: its stored `threshold`,
/// raised to the conversion floor when the target is a sun (probes convert 100:1 there)
/// and to the source planet's level floor (`source_level_floor`) in every case. A level-L
/// planet produces L probes/tick, so re-deriving the level floor here rather than trusting
/// it to have been enforced at set time is what keeps a planet that levels up AFTER its
/// automation was set from firing at the flat rate it was set at.
///
/// Read by both the firing check and the scheduler so the two always agree on the number
/// they are waiting for.
///
/// `None` when the target sits in a galaxy the relay cannot reach: no payload arrives as
/// anything there, so the relay holds its probes instead of launching them into a border
/// that eats them and getting itself deleted for the failure.
fn effective_planet_attack_threshold(
    ctx: &ReducerContext,
    auto: &AttackAutomation,
    source_galaxy_id: u64,
    source_level: u32,
) -> Option<u32> {
    // A target that has vanished is not an unreachable border. Leave the threshold as
    // written so the firing path reaches its own "target gone" branch and deletes the row,
    // rather than silently parking an automation that can never resolve.
    //
    // Three branches, matching the three setters exactly (`set_attack_automation`,
    // `set_planet_sun_attack_automation`, `set_planet_base_attack_automation`) rather than
    // the two this used to have. The base branch used to fall through to the planet arm,
    // which reads `target_planet_id` — always 0 on a base-bound row — and so always priced
    // one as an unreachable target. Priced here exactly as the setter prices it: a base
    // outside every galaxy (the common case) pays no toll, via the same `base_galaxy`
    // this mirrors, not the generic "target gone" fallback above.
    if auto.target_sun_id != 0 {
        let Some(target_galaxy_id) = ctx.db.sun2().sun_id().find(auto.target_sun_id).map(|s| s.galaxy_id)
        else {
            return Some(auto.threshold);
        };
        return planet_relay_firing_threshold(
            LaunchKind::PlanetSun, auto.threshold, border_toll(ctx, source_galaxy_id, target_galaxy_id), source_level,
        );
    }
    if auto.target_base_id != 0 {
        let Some(base) = ctx.db.base().base_id().find(auto.target_base_id) else {
            return Some(auto.threshold);
        };
        let raw_toll = base_galaxy(ctx, &base)
            .map_or(0, |g| border_toll(ctx, source_galaxy_id, g));
        return planet_relay_firing_threshold(LaunchKind::PlanetSun, auto.threshold, raw_toll, source_level);
    }
    // Planet→planet converts nothing, but it still takes the level floor — see
    // `source_level_floor`.
    let Some(target_galaxy_id) = ctx.db.planet().planet_id().find(auto.target_planet_id).map(|p| p.galaxy_id)
    else {
        return Some(auto.threshold);
    };
    planet_relay_firing_threshold(
        LaunchKind::PlanetPlanet, auto.threshold, border_toll(ctx, source_galaxy_id, target_galaxy_id), source_level,
    )
}

/// What every launch path says when `border_toll` comes back at 100. One string rather
/// than six so the client can key off it, and so the six paths cannot describe the same
/// rule six ways.
const UNREACHABLE_GALAXY_ERR: &str =
    "That galaxy is still within its grace period, so its border destroys everything you \
     send. Wait it out, or claim planets there by spawning, not by invading.";

/// The border toll a launch from `source_galaxy_id` into `target_galaxy_id` pays: 0 within
/// one galaxy, otherwise the target galaxy's `cross_loss_pct`. THE way the launch paths
/// price a crossing — none of them read the column directly.
///
/// Fails CLOSED at 100 (unreachable) when the target galaxy row is missing, which is what
/// a galaxy being collapsed looks like from here. Refusing a launch into a galaxy that is
/// being deleted beats charging nothing to send a swarm at rows that will not exist when
/// it lands.
/// Pure math: the toll left after the Navigation tech, `TECH_NAVIGATION_PER_LEVEL·level` off it.
///
/// A toll of `UNREACHABLE_LOSS_PCT` is returned untouched, and that guard is the whole
/// subtlety of this tech. 100 does not mean "expensive", it means CLOSED: it is what a
/// galaxy inside its spawn grace period reads, and `cross_loss_pct < 100` is the test the
/// rest of the module uses to decide a galaxy is open at all. Discounting it would let a
/// fully upgraded player raid galaxies that exist to shelter new players, and would do it by
/// quietly breaking an invariant nothing else in the toll path can see.
fn toll_at_navigation(toll: u32, level: u32) -> u32 {
    if toll >= UNREACHABLE_LOSS_PCT {
        return toll;
    }
    let level = level.min(MAX_UPGRADE_LEVEL);
    (toll as f64 * (1.0 - balance::TECH_NAVIGATION_PER_LEVEL * level as f64)).round() as u32
}

/// The toll a launch actually pays, after its owner's Navigation, wherever it launches from.
///
/// Read only by the paths that LAUNCH. The automation threshold range deliberately stays on
/// the undiscounted `border_toll`, exactly as it stays on the undiscounted conversion cost
/// and for the same reason (see `relay_threshold_range`): a standing order outlives the sun
/// that granted the bonus. The direction is safe — a smaller toll only means more survives,
/// so a payload that clears the undiscounted threshold always clears the discounted one.
fn toll_after_navigation(ctx: &ReducerContext, toll: u32, owner_id: Identity) -> u32 {
    if toll == 0 || toll >= UNREACHABLE_LOSS_PCT {
        return toll;
    }
    toll_at_navigation(toll, get_player_upgrade_level(ctx, owner_id, TECH_NAVIGATION))
}

fn border_toll(ctx: &ReducerContext, source_galaxy_id: u64, target_galaxy_id: u64) -> u32 {
    if source_galaxy_id == target_galaxy_id {
        return 0;
    }
    ctx.db.galaxy().galaxy_id().find(target_galaxy_id)
        .map_or(UNREACHABLE_LOSS_PCT, |g| g.cross_loss_pct)
}

/// The center of the galaxy a body belongs to. Falls back to (0,0) if the galaxy row
/// is missing (e.g. mid-collapse) so callers never panic.
fn galaxy_center(ctx: &ReducerContext, galaxy_id: u64) -> (i32, i32) {
    ctx.db.galaxy().galaxy_id().find(galaxy_id)
        .map(|g| (g.center_x, g.center_y))
        .unwrap_or((0, 0))
}

/// Arrival time for a swarm launched right now from `(x, y)` in `galaxy_id`, covering
/// `dist_gu` grid units. Travel time scales with the source's distance from ITS galaxy
/// center (rim = fast, core = slow); the owner's Velocity then applies on top, and for a
/// swarm launched from one of the owner's bases (`from_base`) their Express too, and the
/// Accelerator bases around the launch point and Interdictor bases around `target`, all
/// through the combined cap and all decided here, at launch. Centralizes what used to be copy-pasted at every launch site:
/// planet swarms, sun swarms, sun relay firings and black-hole strikes all compute the same
/// thing off different position/galaxy/owner triples.
fn compute_arrival_time(
    ctx: &ReducerContext,
    dist_gu: f64,
    x: i32,
    y: i32,
    galaxy_id: Option<u64>,
    owner_id: Identity,
    from_base: bool,
    target: (i32, i32),
) -> Timestamp {
    // Out in the void (a Shipyard base between galaxies) there is no centre to measure
    // from, so the swarm flies at rim speed, the fastest there is.
    let base_travel_ms = match galaxy_id {
        Some(g) => {
            let (gcx, gcy) = galaxy_center(ctx, g);
            compute_travel_time_ms(dist_gu, x, y, gcx, gcy)
        }
        None => (dist_gu * PROBE_PRODUCTION_INTERVAL_MS as f64 / balance::SWARM_SPEED_RIM) as u64,
    };
    let velocity = get_player_upgrade_level(ctx, owner_id, TECH_VELOCITY);
    let express = if from_base { get_player_upgrade_level(ctx, owner_id, TECH_EXPRESS) } else { 0 };
    let field = speed_field_mult(ctx, (x, y), target, owner_id);
    let travel_ms = (base_travel_ms as f64 / swarm_speed_mult_in_field(velocity, express, field)) as u64;
    ctx.timestamp + std::time::Duration::from_millis(travel_ms)
}

/// Pure: how much faster a swarm flies at these Velocity and Express levels, through the
/// combined cap. Express is 0 for anything not launched from a base.
#[cfg(test)]
fn swarm_speed_mult(velocity: u32, express: u32) -> f64 {
    swarm_speed_mult_in_field(velocity, express, 1.0)
}

/// Pure: `swarm_speed_mult` under a speed field multiplier `field` (Accelerator over
/// Interdictor), all three through the combined cap.
fn swarm_speed_mult_in_field(velocity: u32, express: u32, field: f64) -> f64 {
    cap_tech_mult(
        tech_bonus(balance::TECH_VELOCITY_PER_LEVEL, velocity)
            * tech_bonus(balance::TECH_EXPRESS_PER_LEVEL, express)
            * field,
    )
}

/// The clan `player` belongs to, or `None` if they are in none.
fn clan_of(ctx: &ReducerContext, player: Identity) -> Option<u64> {
    ctx.db.clan_member2().player_id().filter(player).next().map(|m| m.clan_id)
}

/// `are_allied`, but with the caller's own clan membership threaded through a memo the
/// caller owns across a whole scan. A spatial predicate like `pos_near_friendly_sun` tests
/// one body owner after another against the SAME `owner_id`, so without this every
/// candidate re-resolves `owner_id`'s membership from scratch.
///
/// Resolved lazily (`Option<Option<u64>>`, filled on first use), not eagerly up front: the
/// `body_owner == owner_id` short-circuit below is the common answer — a body standing in
/// its own owner's radius — and it must keep costing zero index probes, exactly as the
/// `a == b` check in `are_allied` does today.
fn friendly_to(
    ctx: &ReducerContext,
    owner_id: Identity,
    body_owner: Identity,
    clan: &mut Option<Option<u64>>,
) -> bool {
    if body_owner == owner_id {
        return true;
    }
    let mine = *clan.get_or_insert_with(|| clan_of(ctx, owner_id));
    match (mine, clan_of(ctx, body_owner)) {
        (Some(a), Some(b)) => a == b,
        _ => false,
    }
}

/// Check if two players are in the same clan. The un-memoized `friendly_to`, for callers
/// that ask about a single pair rather than scanning many candidates against one owner.
fn are_allied(ctx: &ReducerContext, a: Identity, b: Identity) -> bool {
    friendly_to(ctx, a, b, &mut None)
}

// ── Collapse eligibility ──────────────────────────────────────────────────────
// Split into pure functions on purpose: module tests cannot construct a
// `ReducerContext`, so anything that takes `ctx` is untestable. The reducer
// (`collapse_black_hole`) reads four facts out of the database and hands them to
// `collapse_eligibility`, which owns every rejection branch.

/// Friendly suns needed to collapse a galaxy holding `total_suns` suns, rounded UP —
/// so a 90% rule over 11 suns needs 10, not 9. `pct` is a parameter rather than read
/// straight from `COLLAPSE_SUN_CONTROL_PCT` so the rounding is testable independently
/// of whatever the constant is currently tuned to.
fn required_friendly_suns_at_pct(total_suns: u32, pct: u32) -> u32 {
    ((total_suns as u64 * pct as u64).div_ceil(100)) as u32
}

/// Friendly suns needed to collapse a galaxy of `total_suns` suns at the live setting.
/// Mirrored client-side as `requiredFriendlySuns` in client/src/constants.ts.
fn collapse_required_friendly_suns(total_suns: u32) -> u32 {
    required_friendly_suns_at_pct(total_suns, COLLAPSE_SUN_CONTROL_PCT)
}

/// The full collapse gate, as a pure decision over four facts. `friendly_suns` counts
/// only suns owned by the caller or a clan ally — neutral suns are in `total_suns` but
/// never in `friendly_suns`, so an unconquered neutral blocks a collapse exactly like an
/// enemy would.
///
/// A galaxy with no suns at all is collapsible (`required` is 0). That cannot arise from
/// generation, but it falls out of the arithmetic rather than panicking, and there is a
/// test pinning it so nobody "fixes" it into a special case.
fn collapse_eligibility(
    owns_black_hole: bool,
    megaprobes: u64,
    friendly_suns: u32,
    total_suns: u32,
) -> Result<(), String> {
    if !owns_black_hole {
        return Err("You don't own this black hole".to_string());
    }
    if megaprobes < u64::from(BLACK_HOLE_COLLAPSE_THRESHOLD) {
        return Err(format!(
            "Need {} megaprobes to collapse (have {})",
            BLACK_HOLE_COLLAPSE_THRESHOLD, megaprobes
        ));
    }
    let required = collapse_required_friendly_suns(total_suns);
    if friendly_suns < required {
        return Err(format!(
            "You and your clan must hold {} of this galaxy's {} suns (you hold {})",
            required, total_suns, friendly_suns
        ));
    }
    Ok(())
}

/// The gift gate, as a pure decision over the four facts the caller reads.
///
/// Pure and free-standing so `mod tests` — which cannot build a `ReducerContext` — can
/// cover every branch, the same split `collapse_eligibility` above uses.
///
/// Ownership is deliberately NOT a branch here. `require_own_planet` / `require_own_sun`
/// already own it and word it by role, and a black hole checks it inline against the
/// string `collapse_eligibility` uses.
///
/// Before re-enabling gifting (`GIFTING_ENABLED`), add a galaxy rule here: a clanmate who
/// lives in a galaxy still in its grace period must not be able to hand bodies there to an
/// outsider, or the gift reopens the hole `base_is_native` and `may_raise_base` close.
///
/// Branch ORDER is load-bearing and pinned by a test. The self check must come first
/// because `are_allied` short-circuits `a == b` to `true`: a player giving to themselves
/// passes the ally check, and would otherwise fall through to whatever branch happened to
/// be next.
fn gift_eligibility(
    sender: Identity,
    recipient: Identity,
    // `player` row exists AND is not eliminated. `release_player_assets` does not drop
    // clan membership, so an eliminated clanmate is still allied and would otherwise end
    // up owning a body while flagged eliminated.
    recipient_playable: bool,
    allied: bool,
) -> Result<(), String> {
    if recipient == sender {
        return Err("You already own that".to_string());
    }
    if !recipient_playable {
        return Err("Player not found".to_string());
    }
    if !allied {
        return Err("You can only give to a clanmate".to_string());
    }
    Ok(())
}

/// Pure combat resolution. Returns (resulting_probe_count, resulting_owner).
/// If attacker_owner == defender_owner or they are allied, probes are reinforcements.
fn resolve_combat(
    defender_probes: u64,
    defender_owner: Option<Identity>,
    arriving_probes: u64,
    attacker_owner: Identity,
    allied: bool,
) -> (u64, Option<Identity>) {
    if defender_owner == Some(attacker_owner) || allied {
        // Friendly reinforcement. Saturating rather than plain `+`: a black hole being
        // stockpiled toward BLACK_HOLE_COLLAPSE_THRESHOLD routes on the order of ten
        // million probes through this branch, and nothing caps a garrison, so wrapping
        // here would silently hand an attacker an empty garrison instead of a full one.
        (defender_probes.saturating_add(arriving_probes), defender_owner)
    } else if arriving_probes > defender_probes {
        // Attacker wins
        (arriving_probes - defender_probes, Some(attacker_owner))
    } else {
        // Defender holds
        (defender_probes - arriving_probes, defender_owner)
    }
}

/// Planet combat with both sides' tech applied. Only meaningful for a hostile attack;
/// friendly reinforcement falls through to the plain `resolve_combat`. A neutral capture
/// (`defender_owner` is `None`) still runs the scaled comparison: the attacker's own Assault
/// and Salvage are properties of their probes, not of the fight. Defense and Toughness are
/// forced to level 0 for a neutral target regardless of what the caller passes, since there
/// is no owner to hold them.
///
/// - **Assault** (`assault_level`) multiplies the arriving probes by
///   `1 + TECH_ASSAULT_PER_LEVEL·level`, through the combined cap.
/// - **Defense** (`defense_level`) multiplies the defender's garrison by the same shape.
/// - On a hold, **Toughness** returns `TECH_TOUGHNESS_PER_LEVEL·level` of the defender's
///   lost probes to the garrison; on a capture, **Salvage** does the same for the attacker.
///
/// At level 0 both multipliers are 1.0 and this reduces to the plain subtraction it replaced,
/// which `planet_combat_without_tech_is_a_plain_subtraction` pins.
fn resolve_planet_combat(
    defender_probes: u64,
    defender_owner: Option<Identity>,
    arriving_probes: u64,
    attacker_owner: Identity,
    allied: bool,
    defense_level: u32,
    toughness_level: u32,
    assault_level: u32,
    salvage_level: u32,
) -> (u64, Option<Identity>) {
    resolve_planet_combat_in_field(
        defender_probes, defender_owner, arriving_probes, attacker_owner, allied,
        defense_level, toughness_level, assault_level, salvage_level, 1.0, 1.0,
    )
}

/// `resolve_planet_combat` under the field effects in play: `att_field` (Staging over
/// Shield) multiplies the attacker's Assault and `def_field` (Bunker over Breach) the
/// defender's Defense, each pair through the combined cap. A neutral defender takes no
/// field multiplier either, whatever is passed.
#[allow(clippy::too_many_arguments)]
fn resolve_planet_combat_in_field(
    defender_probes: u64,
    defender_owner: Option<Identity>,
    arriving_probes: u64,
    attacker_owner: Identity,
    allied: bool,
    defense_level: u32,
    toughness_level: u32,
    assault_level: u32,
    salvage_level: u32,
    att_field: f64,
    def_field: f64,
) -> (u64, Option<Identity>) {
    // A neutral has no owner to hold Defense or Toughness, so neither ever applies to one.
    let (defense_level, toughness_level, def_field) = if defender_owner.is_none() {
        (0, 0, 1.0)
    } else {
        (defense_level, toughness_level, def_field)
    };
    resolve_scaled_combat(
        defender_probes, defender_owner, arriving_probes, attacker_owner, allied,
        cap_tech_mult(tech_bonus(balance::TECH_DEFENCE_PER_LEVEL, defense_level) * def_field),
        cap_tech_mult(tech_bonus(balance::TECH_ASSAULT_PER_LEVEL, assault_level) * att_field),
        balance::TECH_TOUGHNESS_PER_LEVEL * toughness_level.min(MAX_UPGRADE_LEVEL) as f64,
        balance::TECH_SALVAGE_PER_LEVEL * salvage_level.min(MAX_UPGRADE_LEVEL) as f64,
    )
}

/// Combat at a sun or a black hole, where no probe tech applies, with the one exception of
/// Bombard: a swarm launched from one of the attacker's bases counts
/// `1 + TECH_BOMBARD_PER_LEVEL·bombard_level` (through the combined cap) against an enemy.
/// Pass 0 for anything not launched from a base. Reinforcement is never scaled.
fn resolve_bombard_combat(
    defender: u64,
    defender_owner: Option<Identity>,
    arriving: u64,
    attacker_owner: Identity,
    allied: bool,
    bombard_level: u32,
) -> (u64, Option<Identity>) {
    if bombard_level == 0 {
        return resolve_combat(defender, defender_owner, arriving, attacker_owner, allied);
    }
    resolve_scaled_combat(
        defender, defender_owner, arriving, attacker_owner, allied,
        1.0,
        cap_tech_mult(tech_bonus(balance::TECH_BOMBARD_PER_LEVEL, bombard_level)),
        0.0,
        0.0,
    )
}

/// The scaled comparison behind `resolve_planet_combat` and `resolve_bombard_combat`.
///
/// Each side is scaled into "effective" units, the comparison is made there, and the winner's
/// survivors are divided back out by their own multiplier, capped at what they really had, so
/// a maxed attacker and a maxed defender cancel exactly. The winner then recovers
/// `toughness_share` (defender) or `salvage_share` (attacker) of its REAL losses.
#[allow(clippy::too_many_arguments)]
fn resolve_scaled_combat(
    defender_probes: u64,
    defender_owner: Option<Identity>,
    arriving_probes: u64,
    attacker_owner: Identity,
    allied: bool,
    def_mult: f64,
    att_mult: f64,
    toughness_share: f64,
    salvage_share: f64,
) -> (u64, Option<Identity>) {
    // Friendly reinforcement: no combat bonus applies to either side.
    if defender_owner == Some(attacker_owner) || allied {
        return resolve_combat(defender_probes, defender_owner, arriving_probes, attacker_owner, allied);
    }
    let effective_def = (defender_probes as f64 * def_mult).round() as u64;
    let effective_att = (arriving_probes as f64 * att_mult).round() as u64;

    if effective_att > effective_def {
        let surviving_effective = effective_att - effective_def;
        let real_surviving = ((surviving_effective as f64 / att_mult).round() as u64)
            .min(arriving_probes);
        let lost = arriving_probes - real_surviving;
        let recovered = (lost as f64 * salvage_share).round() as u64;
        (real_surviving + recovered, Some(attacker_owner))
    } else {
        let surviving_effective = effective_def - effective_att;
        let real_surviving = ((surviving_effective as f64 / def_mult).round() as u64).min(defender_probes);
        let lost = defender_probes - real_surviving;
        let recovered = (lost as f64 * toughness_share).round() as u64;
        (real_surviving + recovered, defender_owner)
    }
}

/// Combat at a base, with its defence line and its owner's Ramparts applied: the garrison
/// counts for `def_pct` percent of itself (150 for a Bastion, 300 for a Citadel, 100 with
/// nothing built), times `1 + TECH_RAMPARTS_PER_LEVEL·ramparts_level` through the combined
/// cap. The attacker's side is never scaled; no probe tech applies at a base.
///
/// Reinforcement (own or allied) short-circuits to the plain `resolve_combat`, and a
/// neutral defender counts x1 whatever is passed. A holding defender's surviving effective
/// count is divided back out, so a Citadel holding 100 against 150 keeps 50 real
/// super-probes, not 150.
///
/// Worked in basis points so Ramparts' small steps register. At `def_pct` 100 and Ramparts 0
/// this is exactly `resolve_combat`, which `base_combat_at_100_is_plain_combat` pins.
fn resolve_base_combat(
    defender: u64,
    defender_owner: Option<Identity>,
    arriving: u64,
    attacker_owner: Identity,
    allied: bool,
    def_pct: u32,
    ramparts_level: u32,
) -> (u64, Option<Identity>) {
    if defender_owner == Some(attacker_owner) || allied {
        return resolve_combat(defender, defender_owner, arriving, attacker_owner, allied);
    }
    let bp: u128 = if defender_owner.is_none() {
        10_000
    } else {
        let ramparts = cap_tech_mult(tech_bonus(balance::TECH_RAMPARTS_PER_LEVEL, ramparts_level));
        ((f64::from(def_pct.max(1)) * 100.0 * ramparts).round() as u128).max(1)
    };
    let effective_def = u128::from(defender) * bp / 10_000;
    let arriving_w = u128::from(arriving);
    if arriving_w > effective_def {
        ((arriving_w - effective_def) as u64, Some(attacker_owner))
    } else {
        let left = ((effective_def - arriving_w) * 10_000 / bp) as u64;
        (left.min(defender), defender_owner)
    }
}

/// Pure math: compute the probe threshold at which automation should fire.
/// Returns None if no automation is active or threshold is unreachable via production.
#[cfg(test)]
/// Deliberately undiscounted: this models the threshold for a planet OUTSIDE a friendly
/// sun's radius, which is the case the priority rule between the two automations is about.
/// `schedule_automation` applies Terraforming on top, and `z-tech-terraforming.spec.ts` is
/// where that half is checked, because it needs a real sun.
fn compute_automation_threshold(level: u32, has_attack: bool, has_upgrade: bool) -> Option<u32> {
    let mut threshold: Option<u32> = None;
    if has_upgrade && level < MAX_LEVEL {
        threshold = Some(upgrade_cost(level));
    }
    if has_attack {
        threshold = Some(threshold.map_or(ATTACK_AUTOMATION_THRESHOLD, |t| t.min(ATTACK_AUTOMATION_THRESHOLD)));
    }
    threshold
}

/// Pure scheduling math — computes how many ms from `last_update_tick` until
/// automation should fire. Returns None if no automation or threshold unreachable.
/// Used in tests to validate the combined production + scheduling behavior.
#[cfg(test)]
fn compute_schedule_delay_ms(
    probe_count: u64,
    level: u32,
    has_owner: bool,
    elapsed_since_tick_ms: u64,
    has_attack: bool,
    has_upgrade: bool,
) -> Option<u64> {
    let (current_probes, consumed_ms) = compute_production(probe_count, level, has_owner, elapsed_since_tick_ms);
    let Some(threshold) = compute_automation_threshold(level, has_attack, has_upgrade) else {
        return None;
    };
    let threshold = u64::from(threshold);
    if current_probes >= threshold {
        return Some(consumed_ms); // fire now (at consumed_ms offset from last_update_tick)
    }
    let probes_needed = threshold - current_probes;
    // At base speed a level-L planet makes L probes per interval, so divide the
    // shortfall by the rate (rounding up) to get the number of intervals to wait.
    let rate = production_per_tick(level).max(1);
    let ticks_needed = probes_needed.div_ceil(u64::from(rate));
    Some(consumed_ms + ticks_needed * PROBE_PRODUCTION_INTERVAL_MS)
}

/// Recount owned planets from DB and update the player's planet_count.
///
/// Meteorites are excluded: they are temporary, so counting them would make the
/// leaderboard flicker as they expire and would credit a player for holdings they cannot
/// keep.
fn recount_planets(ctx: &ReducerContext, player_id: Identity) {
    let count = countable_planets(owned_planet_ids(ctx, player_id));
    write_planet_count(ctx, player_id, count);
    // Every capture and every level change routes through here, so this is where the
    // planet-flavoured quests are checked. Runs after the write above so it reads the new count.
    evaluate_quests(ctx, player_id);
}

/// How many of `owned_ids` count toward `planet_count`: all of them except meteorites.
///
/// Split out from `recount_planets` so the exclusion is unit-testable — a test player never
/// captures a meteorite, so an end-to-end test cannot tell whether this filter is applied.
fn countable_planets(owned_ids: impl Iterator<Item = u64>) -> u32 {
    owned_ids.count() as u32
}

/// Recount owned suns for a player and update their sun_count.
fn recount_suns(ctx: &ReducerContext, player_id: Identity) {
    let count = owned_sun_ids(ctx, player_id).count() as u32;
    write_sun_count(ctx, player_id, count);
    // Outside the write's no-op guard on purpose: a player whose sun count is unchanged may
    // still have an unclaimed sun quest, which is exactly the case on the backfill path.
    evaluate_quests(ctx, player_id);
}

/// This player's planet count, wherever it currently lives: the `player_score` row once
/// `write_planet_count` has reached them, or the retired `player` column for anyone still
/// waiting on `migrate_player_counts_split`. Mirrors `total_energy_of`.
fn planet_count_of(ctx: &ReducerContext, player_id: Identity) -> u32 {
    if let Some(score) = ctx.db.player_score().identity().find(player_id) {
        return score.planet_count;
    }
    ctx.db.player().identity().find(player_id).map_or(0, |p| p.planet_count)
}

/// This player's sun count. See `planet_count_of`.
fn sun_count_of(ctx: &ReducerContext, player_id: Identity) -> u32 {
    if let Some(score) = ctx.db.player_score().identity().find(player_id) {
        return score.sun_count;
    }
    ctx.db.player().identity().find(player_id).map_or(0, |p| p.sun_count)
}

/// Write `count` to the player's `planet_count`, skipping the write when it already matches.
///
/// Lives on `player_score`, not `player`: `player` is public and every connected client
/// subscribes to it whole (`SELECT * FROM player WHERE eliminated = false`), and capture
/// — the write path here — is the core game loop over hundreds of thousands of planets, so
/// rewriting it on `player` fanned a full row out to every connected client on every
/// capture. `player_score` is subscribed only by the owner (permanently) and by whoever has
/// the player card or leaderboard open — see `PlayerScore` and `total_energy`, which moved
/// for the same reason first.
///
/// Several callers recount defensively on paths that cannot change the count — an
/// automated upgrade changes a planet's level, never who owns it — and those used to pay a
/// broadcast for an identical value even before the move; the no-op guard is what stops
/// that. Drift still self-heals, because a genuinely different count is still written.
///
/// Skips players with no `player` row at all — `recount_planets` is never called with
/// anything else, but this keeps the same safety the old direct-`player`-update version had
/// for free, rather than materializing a `player_score` row for an identity that isn't a
/// player.
fn write_planet_count(ctx: &ReducerContext, player_id: Identity, count: u32) {
    write_player_count(ctx, player_id, count, true);
}

/// Write `count` to the player's `sun_count`. Same reasoning and same guards as
/// `write_planet_count`.
fn write_sun_count(ctx: &ReducerContext, player_id: Identity, count: u32) {
    write_player_count(ctx, player_id, count, false);
}

/// Shared body of `write_planet_count` / `write_sun_count`: they differ only in which field
/// of `PlayerScore` they touch, so the seed-or-update logic lives here once. `is_planet`
/// picks the field; a closure would do the same job less legibly given `PlayerScore` is a
/// plain struct-update target rather than something with per-field lenses.
fn write_player_count(ctx: &ReducerContext, player_id: Identity, count: u32, is_planet: bool) {
    let Some(player) = ctx.db.player().identity().find(player_id) else { return };
    if let Some(score) = ctx.db.player_score().identity().find(player_id) {
        let unchanged = if is_planet { score.planet_count == count } else { score.sun_count == count };
        if unchanged {
            return;
        }
        ctx.db.player_score().identity().update(if is_planet {
            PlayerScore { planet_count: count, ..score }
        } else {
            PlayerScore { sun_count: count, ..score }
        });
        return;
    }
    // No player_score row yet: seed one from whatever this player already holds under the
    // retired columns, the same carry-across `add_total_energy` does for total_energy, so a
    // pre-migration player's other count is not reset to zero by this write.
    ctx.db.player_score().insert(PlayerScore {
        identity: player_id,
        total_energy: player.total_energy,
        planet_count: if is_planet { count } else { player.planet_count },
        sun_count: if is_planet { player.sun_count } else { count },
    });
}

/// Planet ids owned by `player_id`.
///
/// Reads the `owner_key` mirror rather than scanning the table on `owner_id`: SpacetimeDB
/// cannot index-filter an `Option` column at all (`owner_id().filter(&Some(id))` does not
/// compile), which is precisely why the mirror exists. `put_planet` / `insert_planet` are the
/// only writers of this table, so the two can never disagree.
///
/// Falls back to the full scan until `migrate_backfill_owner_key` has run. `publish` and the
/// `migration_update` call in scripts/publish-*.sh are separate transactions with a live gap
/// between them; inside that gap every pre-existing row still reads `Identity::ZERO` from the
/// column default, so an index probe would report zero holdings for everyone and persist that
/// into `planet_count`. The scan is slow but always correct, and the marker flips both paths
/// in the same transaction that fixes the data.
fn owned_planet_ids(ctx: &ReducerContext, player_id: Identity) -> Box<dyn Iterator<Item = u64> + '_> {
    if migration_done(ctx, MIGRATION_OWNER_KEY_BACKFILL) {
        Box::new(ctx.db.planet().owner_key().filter(player_id).map(|p| p.planet_id))
    } else {
        Box::new(
            ctx.db.planet().iter()
                .filter(move |p| p.owner_id == Some(player_id))
                .map(|p| p.planet_id),
        )
    }
}

/// Planet rows owned by `player_id`. Collects the ids first so the table borrow is released
/// before the per-row lookups. See `owned_planet_ids` for why this goes through the mirror.
fn owned_planets(ctx: &ReducerContext, player_id: Identity) -> Vec<Planet> {
    let ids: Vec<u64> = owned_planet_ids(ctx, player_id).collect();
    ids.into_iter()
        .filter_map(|id| ctx.db.planet().planet_id().find(id))
        .collect()
}

/// Sun ids owned by `player_id`. Mirrors `owned_planet_ids`, including the backfill fallback.
fn owned_sun_ids(ctx: &ReducerContext, player_id: Identity) -> Box<dyn Iterator<Item = u64> + '_> {
    if migration_done(ctx, MIGRATION_OWNER_KEY_BACKFILL) {
        Box::new(ctx.db.sun2().owner_key().filter(player_id).map(|s| s.sun_id))
    } else {
        Box::new(
            ctx.db.sun2().iter()
                .filter(move |s| s.owner_id == Some(player_id))
                .map(|s| s.sun_id),
        )
    }
}

/// Quest kinds `player_id` has already completed.
fn completed_quest_kinds(ctx: &ReducerContext, player_id: Identity) -> HashSet<u8> {
    ctx.db.player_quest2().player_id().filter(player_id)
        .map(|q| q.quest_kind)
        .collect()
}

/// Record `kind` as done for `player_id`, paying nothing. Returns whether it was new.
///
/// Idempotent: a kind the player already holds is a no-op. Both ways a quest gets done go
/// through here, so a recorded quest can never be recorded, or paid, a second time.
fn record_quest(ctx: &ReducerContext, player_id: Identity, kind: u8) -> bool {
    if ctx.db.player_quest2().player_id().filter(player_id).any(|q| q.quest_kind == kind) {
        return false;
    }
    ctx.db.player_quest2().insert(PlayerQuest {
        quest_row_id: 0,
        player_id,
        quest_kind: kind,
    });
    true
}

/// Record `kind` as complete for `player_id` and pay QUEST_REWARD_CREDITS, once.
fn complete_quest(ctx: &ReducerContext, player_id: Identity, kind: u8) {
    if record_quest(ctx, player_id, kind) {
        add_credits(ctx, player_id, QUEST_REWARD_CREDITS);
    }
}

/// The quests a skip records: every one not yet done, in tutorial order.
fn quests_to_skip(done: &HashSet<u8>) -> Vec<u8> {
    QUEST_KINDS.iter().copied().filter(|kind| !done.contains(kind)).collect()
}

/// Skip the tutorial: record every outstanding quest as done without paying its reward.
///
/// For a player who knows the game and wants the full top bar at once. The forfeit is
/// permanent, since a recorded quest can never pay (see `record_quest`). A player whose
/// tutorial is already done records nothing.
fn skip_tutorial_as(ctx: &ReducerContext, sender: Identity) -> Result<(), String> {
    for kind in quests_to_skip(&completed_quest_kinds(ctx, sender)) {
        record_quest(ctx, sender, kind);
    }
    Ok(())
}

/// Whether quest `kind` is satisfied by a player's holdings.
///
/// The single definition of the quest conditions, split out from `evaluate_quests` so it is
/// unit-testable without a `ReducerContext`. `max_planet_level` is a closure because only the
/// level-backed quests read it and producing it costs a scan of the player's planets — the
/// counter-backed quests must not pay for it.
///
/// QUEST_GATHER is completed by an event, a swarm landing on its owner's own planet (see
/// `process_swarm_arrival`), which holdings cannot show, so it is never satisfied here. It
/// can still close through `quests_to_complete` once a later quest is done.
fn quest_satisfied(
    kind: u8,
    planet_count: u32,
    sun_count: u32,
    max_planet_level: impl FnOnce() -> u32,
) -> bool {
    match kind {
        QUEST_CONQUER_PLANET => planet_count >= QUEST_CONQUER_PLANET_COUNT,
        QUEST_EXPAND => planet_count >= QUEST_EXPAND_PLANET_COUNT,
        QUEST_UPGRADE_PLANET => max_planet_level() >= QUEST_UPGRADE_PLANET_LEVEL,
        QUEST_CONQUER_SUN => sun_count >= 1,
        _ => false,
    }
}

/// The quests to record now, given the ones already `done` and whether each one's own
/// condition holds.
///
/// The tutorial is a sequence, so finishing a step also closes every step before it. That is
/// what keeps the checklist from reopening for an account that finished the tutorial before
/// a step was inserted ahead of its last one, and from asking a player who upgraded without
/// ever gathering to go back and gather. Walked last to first so a step closed in this pass
/// closes the ones before it in the same pass. `satisfied` is only asked about steps that
/// nothing later has already closed, so the planet scan behind it is skipped where it can be.
fn quests_to_complete(done: &HashSet<u8>, mut satisfied: impl FnMut(u8) -> bool) -> Vec<u8> {
    let mut closed = Vec::new();
    let mut later_done = false;
    for &kind in QUEST_KINDS.iter().rev() {
        if done.contains(&kind) {
            later_done = true;
        } else if later_done || satisfied(kind) {
            closed.push(kind);
            later_done = true;
        }
    }
    closed
}

/// Re-check the outstanding quests for `player_id` and complete the ones now satisfied.
///
/// Hangs off `recount_planets` and `recount_suns`, the two chokepoints every ownership and
/// level change already passes through, plus `client_connected`, which backfills accounts
/// that met a condition before quests existed.
///
/// The all-done early-out is what keeps this cheap: past the tutorial it is one index probe,
/// and the planet scan never runs.
fn evaluate_quests(ctx: &ReducerContext, player_id: Identity) {
    evaluate_quests_with(ctx, player_id, || {
        owned_planets(ctx, player_id).iter().map(|p| p.level).max().unwrap_or(0)
    });
}

/// Quest check after one planet's level went UP, without the `recount_planets` walk.
///
/// A level change cannot move `planet_count`, so recounting the empire there was pure cost:
/// O(planets owned) per upgrade, quadratic in a 200-planet bulk call, and it is what froze
/// production for ~37 s on a large empire. The only quest a level change can newly satisfy
/// is the upgrade one, and only by THIS planet reaching the threshold — any other planet that
/// already qualified was credited on its own upgrade or by the reconnect backfill
/// (`client_connected`), which still runs the full `evaluate_quests`. So the raised level
/// stands in for the empire's maximum.
fn note_planet_level_raised(ctx: &ReducerContext, player_id: Identity, new_level: u32) {
    evaluate_quests_with(ctx, player_id, || new_level);
}

/// Shared body of `evaluate_quests` and `note_planet_level_raised`: they differ only in how
/// the highest planet level is obtained, which only the upgrade quest ever asks for.
fn evaluate_quests_with(ctx: &ReducerContext, player_id: Identity, max_planet_level: impl FnOnce() -> u32) {
    let done = completed_quest_kinds(ctx, player_id);
    if QUEST_KINDS.iter().all(|kind| done.contains(kind)) {
        return;
    }
    if ctx.db.player().identity().find(player_id).is_none() {
        return;
    }
    // Read through `planet_count_of`/`sun_count_of` rather than the `player` row directly:
    // both counts live on `player_score` now (see `write_planet_count`).
    let planet_count = planet_count_of(ctx, player_id);
    let sun_count = sun_count_of(ctx, player_id);
    // `quests_to_complete` takes an `FnMut` and may ask about several kinds, but only the
    // upgrade quest reads the level, at most once; `Option::take` hands the `FnOnce` to it.
    let mut max_planet_level = Some(max_planet_level);
    let closed = quests_to_complete(&done, |kind| {
        quest_satisfied(kind, planet_count, sun_count, || {
            max_planet_level.take().map_or(0, |f| f())
        })
    });
    for kind in closed {
        complete_quest(ctx, player_id, kind);
    }
}

/// Get the clan group (player + all clan members).
fn get_alliance_group(ctx: &ReducerContext, player_id: Identity) -> Vec<Identity> {
    let Some(membership) = ctx.db.clan_member2().player_id().filter(player_id).next() else {
        return vec![player_id];
    };
    ctx.db.clan_member2().clan_id().filter(membership.clan_id)
        .map(|m| m.player_id)
        .collect()
}

/// A galaxy's suns as the collapse gate and its reward both need them.
struct GalaxySunControl {
    /// Suns held by `me` or a clan ally.
    friendly: u32,
    /// Every sun in the galaxy, neutrals and enemies included.
    total: u32,
    /// The distinct allies holding at least one of the friendly suns, sorted by identity.
    /// One entry per player however many suns they hold, which is what makes it a
    /// recipient list rather than a tally.
    friendly_owners: Vec<Identity>,
}

/// Pure core of `galaxy_sun_control`: the gate's counts and the reward's recipients from
/// one pass over the galaxy's sun owners.
///
/// Both come out of the same scan on purpose. The gate lets a clan collapse a galaxy its
/// members jointly hold, and the reward pays exactly those members, so two separate passes
/// could disagree about who counts as friendly.
fn sun_control_of(allies: &HashSet<Identity>, sun_owners: &[Option<Identity>]) -> GalaxySunControl {
    let mut friendly = 0u32;
    let mut owners: Vec<Identity> = Vec::new();
    for owner in sun_owners {
        if let Some(o) = owner.filter(|o| allies.contains(o)) {
            friendly += 1;
            owners.push(o);
        }
    }
    owners.sort();
    owners.dedup();
    GalaxySunControl { friendly, total: sun_owners.len() as u32, friendly_owners: owners }
}

/// A galaxy's sun control from `me`'s point of view. Friendly means owned by `me` or by a
/// clan ally; unowned/neutral suns count toward `total` but never toward `friendly`. Feeds
/// `collapse_eligibility` and, through `friendly_owners`, `collapse_prestige_recipients`.
///
/// Resolves the clan group ONCE via `get_alliance_group` instead of calling `are_allied`
/// per sun — the latter rescans `clan_member` twice for every sun in the galaxy, and a
/// galaxy holds ~145 of them. `get_alliance_group` returns `vec![me]` for a clanless
/// player, so self-ownership works exactly like `are_allied`'s reflexive short-circuit.
/// Its members come from `clan_member.player_id`, so every `friendly_owners` entry is
/// already an account identity and needs no `primary_identity` resolution.
///
/// The friendly/total half is mirrored client-side as `countGalaxySunControl` in
/// client/src/gameLogic.ts. `friendly_owners` deliberately is not: no UI predicts who a
/// collapse pays, and the client's sun subscription cannot be trusted to be complete
/// enough to try.
fn galaxy_sun_control(ctx: &ReducerContext, galaxy_id: u64, me: Identity) -> GalaxySunControl {
    let allies: HashSet<Identity> = get_alliance_group(ctx, me).into_iter().collect();
    let sun_owners: Vec<Option<Identity>> = ctx
        .db
        .sun2()
        .galaxy_id()
        .filter(galaxy_id)
        .map(|s| s.owner_id)
        .collect();
    sun_control_of(&allies, &sun_owners)
}

/// The name an upgrade type goes by, for the one message that has to name another tech.
///
/// The client has its own translated names; this is the fallback wording of the refusal, and
/// it is written out rather than derived so an unknown id cannot produce an empty sentence.
fn tech_name(upgrade_type: u8) -> &'static str {
    match upgrade_type {
        TECH_VELOCITY => "Velocity",
        TECH_CONSTRUCTION => "Construction",
        TECH_DEFENSE => "Defense",
        TECH_TOUGHNESS => "Toughness",
        TECH_CONVERSION => "Conversion",
        TECH_ASSAULT => "Assault",
        TECH_SALVAGE => "Salvage",
        TECH_NAVIGATION => "Navigation",
        TECH_TERRAFORMING => "Terraforming",
        TECH_REFINING => "Refining",
        TECH_BOMBARD => "Bombard",
        TECH_RAMPARTS => "Ramparts",
        TECH_EXPRESS => "Express",
        TECH_HABITAT => "Habitat",
        TECH_SIPHON => "Siphon",
        TECH_STAGING => "Staging",
        TECH_BREACH => "Breach",
        TECH_BUNKER => "Bunker",
        TECH_SHIELD => "Shield",
        TECH_ACCELERATOR => "Accelerator",
        TECH_INTERDICTOR => "Interdictor",
        _ => "an unknown upgrade",
    }
}

/// What a tech is, which decides what it costs and where it acts.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum TechKind {
    /// Acts on the owner's planets and swarms everywhere.
    Probe,
    /// Acts only on the owner's bases and what they launch.
    Base,
    /// Built onto a base and acts inside its radius. Priced at FIELD_HELPER_COST_MULT or
    /// FIELD_HINDERER_COST_MULT times the quadratic step (`tech_price_tier`).
    FieldEffect,
}

/// The kind of `upgrade_type`. `None` for an id that is not a tech.
fn tech_kind(upgrade_type: u8) -> Option<TechKind> {
    match upgrade_type {
        TECH_VELOCITY..=TECH_TERRAFORMING => Some(TechKind::Probe),
        TECH_REFINING..=TECH_EXPRESS => Some(TechKind::Base),
        TECH_HABITAT..=TECH_INTERDICTOR => Some(TechKind::FieldEffect),
        _ => None,
    }
}

/// The tech tree: what a player must already hold before they may buy the FIRST level of
/// each upgrade type, indexed by that type.
///
/// One root, Construction, and four chains off it. Each chain is two probe techs and a base
/// tech, and each of its three techs carries a field effect:
///
/// ```text
///                         Construction
///        +-------------+------+------+---------------+
///   Conversion       Assault       Defense         Velocity
///   Terraforming     Salvage       Toughness       Navigation
///   Refining         Bombard       Ramparts        Express
///
///   Habitat  <- Terraforming    Staging <- Salvage    Bunker <- Toughness   Accelerator <- Navigation
///   Siphon   <- Refining        Breach  <- Bombard    Shield <- Ramparts    Interdictor <- Express
/// ```
///
/// The levels come from `TECH_NEED_LEVELS`, by kind of edge, so a gate is never a
/// hand-typed number that can drift from its neighbours: a chain start wants [0], the next
/// step along a chain [1], and a field effect [3]. [2] is the third base-line step, which
/// gates a base module rather than a tech.
///
/// A slice rather than an `Option` because a cross-branch gate is then a data change rather
/// than a signature change; every tech has at most one parent today.
fn tech_prerequisites(upgrade_type: u8) -> &'static [(u8, u32)] {
    const START: u32 = balance::TECH_NEED_LEVELS[0];
    const STEP: u32 = balance::TECH_NEED_LEVELS[1];
    const FIELD: u32 = balance::TECH_NEED_LEVELS[3];
    match upgrade_type {
        TECH_CONSTRUCTION => &[],
        TECH_CONVERSION => &[(TECH_CONSTRUCTION, START)],
        TECH_TERRAFORMING => &[(TECH_CONVERSION, STEP)],
        TECH_REFINING => &[(TECH_TERRAFORMING, STEP)],
        TECH_ASSAULT => &[(TECH_CONSTRUCTION, START)],
        TECH_SALVAGE => &[(TECH_ASSAULT, STEP)],
        TECH_BOMBARD => &[(TECH_SALVAGE, STEP)],
        TECH_DEFENSE => &[(TECH_CONSTRUCTION, START)],
        TECH_TOUGHNESS => &[(TECH_DEFENSE, STEP)],
        TECH_RAMPARTS => &[(TECH_TOUGHNESS, STEP)],
        TECH_VELOCITY => &[(TECH_CONSTRUCTION, START)],
        TECH_NAVIGATION => &[(TECH_VELOCITY, STEP)],
        TECH_EXPRESS => &[(TECH_NAVIGATION, STEP)],
        TECH_HABITAT => &[(TECH_TERRAFORMING, FIELD)],
        TECH_SIPHON => &[(TECH_REFINING, FIELD)],
        TECH_STAGING => &[(TECH_SALVAGE, FIELD)],
        TECH_BREACH => &[(TECH_BOMBARD, FIELD)],
        TECH_BUNKER => &[(TECH_TOUGHNESS, FIELD)],
        TECH_SHIELD => &[(TECH_RAMPARTS, FIELD)],
        TECH_ACCELERATOR => &[(TECH_NAVIGATION, FIELD)],
        TECH_INTERDICTOR => &[(TECH_EXPRESS, FIELD)],
        _ => &[],
    }
}

/// The first prerequisite `player_id` does not meet for `upgrade_type`, if any.
///
/// Checked ONLY when buying level 0 to 1 — see `upgrade_player_tech`. A prerequisite is an
/// unlock condition, not a standing requirement, which is what lets the tree ship over live
/// accounts without freezing anyone mid-branch: a player who already holds levels in a tech
/// that has since gained a parent keeps buying it.
fn unmet_tech_prerequisite(
    ctx: &ReducerContext,
    player_id: Identity,
    upgrade_type: u8,
) -> Option<(u8, u32)> {
    tech_prerequisites(upgrade_type)
        .iter()
        .copied()
        .find(|&(needed, level)| get_player_upgrade_level(ctx, player_id, needed) < level)
}

/// The first tech holding levels that has `upgrade_type` as a prerequisite, if any: what
/// keeps `upgrade_type` from being refunded on its own. A prerequisite only gates a tech's
/// first level (`unmet_tech_prerequisite`), so refunding a parent under a levelled child
/// would hand back the energy the gate exists to charge. Pure over `level_of`, and walks
/// `tech_prerequisites`, so the tree is still defined in one place.
pub(crate) fn refund_blocker(level_of: impl Fn(u8) -> u32, upgrade_type: u8) -> Option<u8> {
    (0..TECH_COUNT as u8).find(|&child| {
        level_of(child) > 0
            && tech_prerequisites(child).iter().any(|&(parent, _)| parent == upgrade_type)
    })
}

/// Get a player's upgrade level for a given type; see `PlayerUpgrade` for the id list.
fn get_player_upgrade_level(ctx: &ReducerContext, player_id: Identity, upgrade_type: u8) -> u32 {
    ctx.db.player_upgrade().player_id().filter(player_id)
        .find(|u| u.upgrade_type == upgrade_type)
        .map(|u| u.level)
        .unwrap_or(0)
}

/// Collapse `(upgrade_type, level)` pairs into the mirror's columns, one per tech.
///
/// Pure so `mod tests` can cover it without a `ReducerContext`. An unknown upgrade type is
/// ignored rather than panicking: the column is a `u8` with no enum behind it, and a row
/// left by a removed type must not take the whole reducer down.
///
/// Levels are clamped, not cast. `MAX_UPGRADE_LEVEL` is 100 so this never binds today, but
/// a bare `as u8` would wrap a level above 255 to a small number and silently mis-price
/// every combat preview that reads it.
fn tech_columns(upgrades: impl Iterator<Item = (u8, u32)>) -> [u8; TECH_COUNT] {
    let mut levels = [0u32; TECH_COUNT];
    for (upgrade_type, level) in upgrades {
        if let Some(slot) = levels.get_mut(upgrade_type as usize) {
            *slot = level;
        }
    }
    levels.map(|l| l.min(u8::MAX as u32) as u8)
}

/// The same columns, read back off an existing mirror row.
///
/// Only `put_player_tech` needs it, to decide whether the row it just rebuilt differs from
/// the one already stored. Written as an array rather than a field-by-field comparison so
/// that adding a tech is one line here instead of one line in three places, the third of
/// which — the inequality chain guarding the write — fails silently when forgotten: the
/// mirror simply stops updating for that column.
fn tech_columns_of(row: &PlayerTech) -> [u8; TECH_COUNT] {
    [
        row.velocity, row.construction, row.defense, row.toughness, row.conversion, row.assault,
        row.salvage, row.navigation, row.terraforming, row.refining, row.bombard, row.ramparts,
        row.express, row.habitat, row.siphon, row.staging, row.breach, row.bunker, row.shield,
        row.accelerator, row.interdictor,
    ]
}

/// Rebuild `player_tech` for one player from `player_upgrade`.
///
/// Call after ANY write to `player_upgrade`. Deliberately a full recompute rather than an
/// increment: the mirror is then a pure function of the source table, so a caller that
/// forgets a field, or a future write path that does something unexpected, cannot leave the
/// two disagreeing. A handful of rows is nothing to re-read.
///
/// Skips the write when nothing changed. This table is subscribed by every client, so an
/// update fans the row out to all of them — the same reason `write_planet_count` guards.
fn put_player_tech(ctx: &ReducerContext, player_id: Identity) {
    let columns = tech_columns(
        ctx.db.player_upgrade().player_id().filter(player_id)
            .map(|u| (u.upgrade_type, u.level)),
    );
    let [
        velocity, construction, defense, toughness, conversion, assault, salvage, navigation,
        terraforming, refining, bombard, ramparts, express, habitat, siphon, staging, breach,
        bunker, shield, accelerator, interdictor,
    ] = columns;
    let existing = ctx.db.player_tech().player_id().find(player_id);

    // A row exists iff the player has at least one non-zero level. Most accounts never
    // buy tech, and this table is held in full by every client, so an all-zero row would
    // be pure wire cost for a value every reader already defaults to. Re-speccing back to
    // all zeroes therefore deletes rather than updates.
    if columns == [0; TECH_COUNT] {
        if existing.is_some() {
            ctx.db.player_tech().player_id().delete(player_id);
        }
        return;
    }

    let row = PlayerTech {
        player_id, velocity, construction, defense, toughness, conversion, assault, salvage,
        navigation, terraforming, refining, bombard, ramparts, express, habitat, siphon,
        staging, breach, bunker, shield, accelerator, interdictor,
    };
    match existing {
        Some(old) => {
            // Guarded: this table is subscribed by every client, so an update fans the row
            // out to all of them — the same reason `write_planet_count` compares first.
            if tech_columns_of(&old) != columns {
                ctx.db.player_tech().player_id().update(row);
            }
        }
        None => {
            ctx.db.player_tech().insert(row);
        }
    }
}

/// Stable name of the tech re-pricing migration. Also the key that flips the live tech
/// cost curve — see `tech_step_cost`. NEVER change it once deployed: the migration would
/// re-run, zeroing levels bought at the quadratic price and refunding them at the frozen
/// legacy linear price.
const MIGRATION_TECH_QUADRATIC: &str = "2026-08-tech-quadratic-reset";
/// Stable name of the tech-tree redesign reset. NEVER change it once deployed: the migration
/// would re-run and refund and zero every level bought after it.
const MIGRATION_TECH_TREE_RESET: &str = "2026-12-tech-tree-reset";
/// Stable name of the depth re-pricing reset. Also the key that flips the live tech cost
/// curve from flat to depth-priced — see `live_tech_curve`. NEVER change it once deployed:
/// the migration would re-run, zeroing levels bought at depth prices and refunding them at
/// the frozen flat price.
const MIGRATION_TECH_DEPTH_PRICING: &str = "2026-12-tech-depth-pricing";
const MIGRATION_OWNER_KEY_BACKFILL: &str = "2026-08-owner-key-backfill";
const MIGRATION_PLAYER_SCORE_SPLIT: &str = "2026-08-player-score-split";
const MIGRATION_BLACK_HOLE_INSTABILITY: &str = "2026-08-black-hole-instability";
const MIGRATION_PLAYER_COUNTS_SPLIT: &str = "2026-09-player-counts-split";
const MIGRATION_NEUTRAL_BASES_TO_RAISER: &str = "2026-09-neutral-bases-to-raiser";

/// Has a named one-time migration already been applied?
fn migration_done(ctx: &ReducerContext, name: &str) -> bool {
    ctx.db.applied_migration().name().find(&name.to_string()).is_some()
}

/// Record a named one-time migration as applied. Idempotent.
fn mark_migration_done(ctx: &ReducerContext, name: &str) {
    if migration_done(ctx, name) {
        return;
    }
    ctx.db.applied_migration().insert(AppliedMigration {
        name: name.to_string(),
        applied_at: ctx.timestamp,
    });
}

/// True once the tech re-pricing migration has run, i.e. once the quadratic curve is
/// live. Before that the module prices tech exactly as it did before this change.
///
/// This gating exists because `publish` and the `migration_update` call in
/// scripts/publish-*.sh are separate transactions with a live gap between them, during
/// which clients reconnect. Charging quadratic while legacy levels still exist would let
/// anyone call `reset_player_tech` and be refunded the quadratic cumulative for levels
/// bought at linear prices — up to 166M energy for 500 credits, and unrecoverable,
/// because the migration would then find the levels already zeroed. Gating on the marker
/// makes the gap harmless: prices flip in the same transaction that resets the levels,
/// and a failed migration degrades to "nothing changed" rather than to an open mint.
fn tech_repricing_active(ctx: &ReducerContext) -> bool {
    migration_done(ctx, MIGRATION_TECH_QUADRATIC)
}

/// The curve tech is priced at right now: linear before the quadratic re-pricing marker,
/// flat between it and the depth re-pricing marker, depth-priced after.
///
/// Gated on the markers for the reason `tech_repricing_active` gives: `publish` and the
/// `migration_update` call are separate transactions, and during the gap the levels still
/// in the database were bought at the old curve. Charging and refunding at the old curve
/// until the migration resets them keeps a re-spec refunding exactly what was charged.
fn live_tech_curve(ctx: &ReducerContext) -> TechCurve {
    if !tech_repricing_active(ctx) {
        TechCurve::Linear
    } else if migration_done(ctx, MIGRATION_TECH_DEPTH_PRICING) {
        TechCurve::Depth
    } else {
        TechCurve::Flat
    }
}

/// Energy to buy the step of `upgrade_type` FROM `level` to `level + 1` at the live curve.
fn tech_step_cost(ctx: &ReducerContext, upgrade_type: u8, level: u32) -> u64 {
    tech_step_cost_under(live_tech_curve(ctx), upgrade_type, level)
}

/// Total energy spent reaching `level` of `upgrade_type` at the live curve: what a re-spec
/// refunds. Takes the type for the same reason `tech_step_cost` does, so the refund is the
/// sum of exactly the steps that were charged.
fn tech_cumulative(ctx: &ReducerContext, upgrade_type: u8, level: u32) -> u64 {
    tech_cumulative_under(live_tech_curve(ctx), upgrade_type, level)
}

/// Collect all suns whose center lies within SUN_RADIUS grid units of (cx, cy).
/// Scans the `sun_pos` index over the x band to bound the work to a small box, then filters
/// by the exact circular distance. Centralizes the spatial-query idiom that was
/// previously copy-pasted across the module.
fn suns_in_radius(ctx: &ReducerContext, cx: i32, cy: i32) -> Vec<Sun> {
    ctx.db.sun2().sun_pos()
        .filter((cx - SUN_RADIUS)..=(cx + SUN_RADIUS))
        .filter(|s| s.position_y >= cy - SUN_RADIUS && s.position_y <= cy + SUN_RADIUS)
        .filter(|s| distance_grid_units(s.position_x, s.position_y, cx, cy) <= SUN_RADIUS as f64)
        .collect()
}

/// Collect all bases whose influence radius COVERS (cx, cy). Note the asymmetry with
/// `suns_in_radius`, which collects bodies inside a radius fixed by the caller: a base's
/// radius is its own, so this answers "which bases reach here", not "which bases are near".
///
/// The x band is opened at MAX_BASE_RADIUS, the widest any base can reach, because a row's
/// level is not known until it is read; each candidate is then measured against its OWN
/// `base_radius`. A level-1 base nine cells away is picked up by the band and dropped by
/// that second test. See `suns_in_radius` for the rest of the indexing strategy — same
/// `base_pos` btree shape as `sun_pos`, so this costs no new index.
///
/// Measured at the BUILT reach, a superset of what the base does: a caller that needs the
/// base's effect applies its owner's gating (`base_effective_fit`) to the candidates.
fn bases_in_radius(ctx: &ReducerContext, cx: i32, cy: i32) -> Vec<Base> {
    ctx.db.base().base_pos()
        .filter((cx - MAX_BASE_RADIUS)..=(cx + MAX_BASE_RADIUS))
        .filter(|b| b.position_y >= cy - MAX_BASE_RADIUS && b.position_y <= cy + MAX_BASE_RADIUS)
        .filter(|b| distance_grid_units(b.position_x, b.position_y, cx, cy) <= base_reach(b, b.fit()) as f64)
        .collect()
}

/// Whether any sun already exists strictly within `dist` grid units of (cx, cy).
/// Used during generation to keep suns spaced so their influence radii never overlap.
fn sun_exists_within(ctx: &ReducerContext, cx: i32, cy: i32, dist: i32) -> bool {
    ctx.db.sun2().sun_pos()
        .filter((cx - dist)..=(cx + dist))
        .filter(|s| (s.position_y - cy).abs() <= dist)
        .any(|s| distance_grid_units(s.position_x, s.position_y, cx, cy) < dist as f64)
}

/// Collect all planets whose center lies within `radius` grid units of (cx, cy).
/// See `suns_in_radius` for the indexing strategy.
///
/// `radius` is a parameter rather than always `SUN_RADIUS`, because a base's reach is its
/// own level: the sun callers pass `SUN_RADIUS`, and `reschedule_planets_near_base` passes
/// whatever the base in hand projects.
fn planets_in_radius(ctx: &ReducerContext, cx: i32, cy: i32, radius: i32) -> Vec<Planet> {
    ctx.db.planet().planet_pos()
        .filter((cx - radius)..=(cx + radius))
        .filter(|p| p.position_y >= cy - radius && p.position_y <= cy + radius)
        .filter(|p| distance_grid_units(p.position_x, p.position_y, cx, cy) <= radius as f64)
        .collect()
}

/// Check if a planet stands in the influence of a friendly/allied sun or base, and return
/// the planet owner's identity if so. A plain location test since the tech-tree redesign:
/// no tech effect reads it. Its readers are the Command Center's "near friendly sun"
/// filters (18/19) and the frozen pre-redesign production formula.
fn planet_near_friendly_sun(ctx: &ReducerContext, planet: &Planet, rules: Rules) -> Option<Identity> {
    let owner_id = planet.owner_id?;
    if pos_near_friendly_sun(ctx, planet.position_x, planet.position_y, owner_id, rules) {
        Some(owner_id)
    } else {
        None
    }
}

/// True if position (x, y) sits inside the influence radius of a sun or a BASE owned by
/// `owner_id` or one of their allies. The coordinate-based half of
/// `planet_near_friendly_sun`; it used to gate every tech in the module, and now gates none.
///
/// A base projects the same gate a sun does, out to `base_radius(level)`; a neutral or
/// dormant base projects nothing (`base_projection`), exactly as a neutral sun does. The bonus does not stack, and the return
/// type is the whole of why: a body standing in one radius and a body standing in a sun's
/// radius and two bases' both get `true`, so there is no arithmetic here for an overlap to
/// double. Overlap is permitted, and no raise or upgrade is ever refused for geometry —
/// unlike suns, which `SUN_MIN_SEPARATION` keeps apart at generation.
///
/// The name says "sun" and stays that way: `BodyFacts.near_friendly_sun` and the wire filter
/// ids 18/19 in shared/balance.json are pinned to it, and one vocabulary that is slightly
/// narrow beats two that disagree.
///
/// Suns are scanned first deliberately: they are the common cover and the loop returns
/// early, which keeps the base scan — a wider band over an unbounded, player-placed table
/// (see `bases_in_radius`) — off the hot path whenever a sun already answered.
///
/// `rules` picks the fit a base projects on: the live one gated by its owner's open steps,
/// or, for the frozen pre-redesign production formula, the built one with no gating
/// (`cover_projection`).
fn pos_near_friendly_sun(ctx: &ReducerContext, x: i32, y: i32, owner_id: Identity, rules: Rules) -> bool {
    let mut clan = None;
    for s in suns_in_radius(ctx, x, y) {
        if let Some(sun_owner) = s.owner_id {
            if friendly_to(ctx, owner_id, sun_owner, &mut clan) {
                return true;
            }
        }
    }
    for b in bases_in_radius(ctx, x, y) {
        let open = || b.owner_id.map(|o| owner_open_fit(ctx, o));
        if let Some((base_owner, reach)) = cover_projection(rules, &b, open) {
            if distance_grid_units(b.position_x, b.position_y, x, y) <= reach as f64
                && friendly_to(ctx, owner_id, base_owner, &mut clan)
            {
                return true;
            }
        }
    }
    false
}

/// Ordinary probes one super-probe costs a planet swarm of `owner_id` aimed at a sun: the
/// owner's Conversion discount, wherever the swarm launched from.
///
/// Read at BOTH ends: `launch_swarm_at_sun` prices its floor with it so the discount is
/// actually spendable, and `process_swarm_sun_arrival` converts with it. The two can
/// disagree if the owner re-specs mid-flight, in which case a launch between the discounted
/// and the base cost arrives as nothing; that is bounded by a single sub-SUPERPROBE_COST
/// swarm. The automation floor deliberately does NOT take the discount (see
/// `tiered_threshold_floor` at its call sites).
fn superprobe_conversion_cost(ctx: &ReducerContext, owner_id: Identity) -> u32 {
    unit_cost(LaunchKind::PlanetSun, get_player_upgrade_level(ctx, owner_id, TECH_CONVERSION))
}

/// Pure half of `superprobe_conversion_cost`: the discounted cost at `level`, never below
/// one probe. Split out so the curve is testable without a `ReducerContext`.
/// Mirrored client-side as `superProbeCostAtConversion` in client/src/constants.ts.
fn superprobe_cost_at_conversion(level: u32) -> u32 {
    let level = level.min(MAX_UPGRADE_LEVEL);
    ((SUPERPROBE_COST as f64) * (1.0 - balance::TECH_CONVERSION_PER_LEVEL * level as f64))
        .round()
        .max(1.0) as u32
}

/// `(effective_interval_ms, effective_rate)` for a planet. Construction (tech 1) shortens
/// the production interval of every planet its owner holds, wherever it stands, and the
/// Habitat and Siphon bases in range lengthen or shorten it further, all through the
/// combined cap; the per-tick rate is always the planet's base rate.
fn effective_interval_and_rate(ctx: &ReducerContext, planet: &Planet) -> (u64, u32) {
    let rate = production_per_tick(planet.level);
    let Some(owner) = planet.owner_id else {
        return (construction_interval_ms(0), rate);
    };
    let construction = get_player_upgrade_level(ctx, owner, TECH_CONSTRUCTION);
    let field = if rate == 0 {
        1.0
    } else {
        production_field_mult(ctx, planet.position_x, planet.position_y, owner)
    };
    (production_interval_ms(construction, field), rate)
}

/// Pure: the production interval at `construction` with no field effect.
/// Mirrored client-side as `constructionInterval` in client/src/constants.ts.
fn construction_interval_ms(construction: u32) -> u64 {
    production_interval_ms(construction, 1.0)
}

/// Pure: the production interval at `construction` under a production field multiplier
/// `field` (Habitat over Siphon), the two multiplied through the combined cap.
fn production_interval_ms(construction: u32, field: f64) -> u64 {
    let mult = cap_tech_mult(tech_bonus(balance::TECH_CONSTRUCTION_PER_LEVEL, construction) * field);
    (PROBE_PRODUCTION_INTERVAL_MS as f64 / mult) as u64
}

/// FROZEN: Construction's share per level before the tech-tree redesign. Read only by
/// `legacy_interval_and_rate`. Not a balance leaf: it records what players were paid under,
/// and must not move when the live value is retuned.
const LEGACY_CONSTRUCTION_PER_LEVEL: f64 = 0.005;

/// FROZEN historical production formula, as it stood before the tech-tree redesign:
/// Construction at `LEGACY_CONSTRUCTION_PER_LEVEL` per level, and only for a planet inside a
/// friendly sun or base radius. Read only by the migrations that settle a backlog earned
/// under it (`migrate_tech_quadratic_reset`, `migrate_tech_tree_reset`). Never update it to
/// track the live formula.
fn legacy_interval_and_rate(ctx: &ReducerContext, planet: &Planet) -> (u64, u32) {
    let near_owner = planet_near_friendly_sun(ctx, planet, Rules::PreRedesign);
    let construction = near_owner.map_or(0, |owner| get_player_upgrade_level(ctx, owner, TECH_CONSTRUCTION));
    (
        legacy_construction_interval_ms(construction, near_owner.is_some()),
        production_per_tick(planet.level),
    )
}

/// Pure half of `legacy_interval_and_rate`.
fn legacy_construction_interval_ms(construction: u32, near_friendly: bool) -> u64 {
    if !near_friendly {
        return PROBE_PRODUCTION_INTERVAL_MS;
    }
    (PROBE_PRODUCTION_INTERVAL_MS as f64 / (1.0 + LEGACY_CONSTRUCTION_PER_LEVEL * construction as f64)) as u64
}

/// The combined cap: a product of tech and field-effect multipliers for one quantity
/// (production rate, attack, defense, swarm speed) clamped into
/// [TECH_MULT_CAP_LO, TECH_MULT_CAP_HI]. Base lines apply outside it.
fn cap_tech_mult(product: f64) -> f64 {
    product.clamp(balance::TECH_MULT_CAP_LO, balance::TECH_MULT_CAP_HI)
}

/// `1 + per_level * level`, the multiplier every tech in the module grants at `level`.
/// Levels are clamped to MAX_UPGRADE_LEVEL first, like every other tech read.
fn tech_bonus(per_level: f64, level: u32) -> f64 {
    1.0 + per_level * level.min(MAX_UPGRADE_LEVEL) as f64
}

/// Settle the production of every planet `owner` holds up to now, at the rate in force
/// before a change to their Construction. The caller changes the level, then reschedules,
/// so the backlog is paid at the rate it was earned at.
fn settle_owned_planets(ctx: &ReducerContext, owner: Identity) {
    for planet in owned_planets(ctx, owner) {
        settle_planet(ctx, planet);
    }
}

/// Reschedule the planets `owner` holds after a change to their Construction, once
/// `settle_owned_planets` has paid the backlog.
///
/// Only a planet with an automation row or a pending schedule: for any other,
/// `reschedule_planet_automation` would only materialize production at the new rate from an
/// anchor the settle just moved, which the next lazy read does identically (whole intervals
/// from the same anchor), and then find nothing to fire or schedule.
fn reschedule_owned_planets(ctx: &ReducerContext, owner: Identity) {
    let planet_ids: Vec<u64> = owned_planets(ctx, owner).into_iter()
        .map(|p| p.planet_id)
        .filter(|&pid| needs_reschedule(
            ctx.db.upgrade_automation().planet_id().find(pid).is_some(),
            ctx.db.attack_automation().source_planet_id().find(pid).is_some(),
            ctx.db.planet_automation_schedule().planet_id().filter(pid).next().is_some(),
        ))
        .collect();
    for pid in planet_ids {
        reschedule_planet_automation(ctx, pid);
    }
}

/// Whether a settled planet's production change can matter to its automation: it has an
/// upgrade or attack automation (whose next firing moves with the rate), or a schedule
/// (which a reschedule would replace or clear).
pub(crate) fn needs_reschedule(has_upgrade_auto: bool, has_attack_auto: bool, has_schedule: bool) -> bool {
    has_upgrade_auto || has_attack_auto || has_schedule
}

/// Reschedule automation for all owned planets within a sun's radius
/// (their production interval may have changed due to boost).
fn reschedule_planets_near_sun(ctx: &ReducerContext, sun: &Sun) {
    let planet_ids: Vec<u64> = planets_in_radius(ctx, sun.position_x, sun.position_y, SUN_RADIUS)
        .into_iter()
        .filter(|p| p.owner_id.is_some())
        .map(|p| p.planet_id)
        .collect();

    for pid in planet_ids {
        reschedule_planet_automation(ctx, pid);
    }
}

/// Reschedule automation for every owned planet within `radius` grid units of (cx, cy),
/// whose production interval may have changed because a base there started or stopped
/// projecting its owner's Construction boost. The base counterpart of
/// `reschedule_planets_near_sun`.
///
/// Takes a radius rather than reading one off a `Base`, because neither caller that matters
/// can name it from a single row: a level-up has to cover the cells of BOTH levels in one
/// pass, and a base going neutral or draining out reschedules after its row no longer
/// carries the level that used to justify a wider band.
fn reschedule_planets_near_base(ctx: &ReducerContext, cx: i32, cy: i32, radius: i32) {
    if radius <= 0 {
        return;
    }
    let planet_ids: Vec<u64> = planets_in_radius(ctx, cx, cy, radius)
        .into_iter()
        .filter(|p| p.owner_id.is_some())
        .map(|p| p.planet_id)
        .collect();

    for pid in planet_ids {
        reschedule_planet_automation(ctx, pid);
    }
}

/// What a base running on `fit` projects onto the world: its owner and how far its radius
/// reaches, or `None` for a neutral or dormant base, which projects nothing exactly as a
/// neutral sun does. Read by the "near friendly sun" location filters and, through
/// `production_field`, by the field effects.
///
/// A dormant base projecting nothing is a rule, not tidiness: otherwise a base left to run
/// dry would keep a free, permanent radius. A base with nothing built (or nothing open) on
/// its radius line projects nothing either.
fn base_projection(base: &Base, fit: BaseFit) -> Option<(Identity, i32)> {
    if base.units() == 0 {
        return None;
    }
    let reach = base_reach(base, fit);
    if reach <= 0 {
        return None;
    }
    base.owner_id.map(|owner| (owner, reach))
}

/// Which rules a read of a base's effect runs under.
///
/// `Live` is the game as it is: a built line step does something only up to its owner's
/// open step (`base_effective_fit`), and the energy line pays through Refining.
/// `PreRedesign` is FROZEN at the rules before the tech-tree redesign: the built fit, no
/// gating, no Refining. Only `migrate_tech_tree_reset` and the frozen production formula
/// (`legacy_interval_and_rate`) read it, to settle a backlog earned under those rules.
/// Never update it to track the live rules.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum Rules {
    Live,
    PreRedesign,
}

/// The fit a base runs on under `rules`. `owner_open` is the owner's open steps (`None` for
/// a neutral base), asked for only under the live rules and only for a module base, so the
/// frozen path and a legacy base cost no tech read.
pub(crate) fn fit_under(rules: Rules, base: &Base, owner_open: impl FnOnce() -> Option<Fit>) -> BaseFit {
    match (rules, base.fit()) {
        (Rules::PreRedesign, fit) | (Rules::Live, fit @ BaseFit::Legacy) => fit,
        (Rules::Live, fit) => fit.effective(owner_open()),
    }
}

/// `base_projection` under `rules`: what a base projects for the "near friendly sun" test.
pub(crate) fn cover_projection(
    rules: Rules,
    base: &Base,
    owner_open: impl FnOnce() -> Option<Fit>,
) -> Option<(Identity, i32)> {
    base_projection(base, fit_under(rules, base, owner_open))
}

/// What a base does to planet production around it, for `put_base`'s diff: its owner, its
/// effective reach and its production field effects (Habitat, Siphon), or `None` when it
/// does nothing to production. Costs no table read for a base carrying neither effect.
fn production_field(ctx: &ReducerContext, base: &Base) -> Option<(Identity, i32, u16)> {
    let bits = base.extra_modules & (FieldEffect::Habitat.bit() | FieldEffect::Siphon.bit());
    if bits == 0 {
        return None;
    }
    let (owner, reach) = base_projection(base, base_effective_fit(ctx, base))?;
    Some((owner, reach, bits))
}

/// The stacked totals (`stack_field_bonuses`, 1.0 with nothing in range) of each of
/// `effects` acting on `subject` at (x, y), from every base whose radius reaches the point.
/// `actor` is the attacker, read only by Breach; see `field_effect_applies`.
///
/// A base contributes when it is owned, supplied, carries the effect, its owner holds
/// level 1 or more of it, and its EFFECTIVE radius (the owner's open radius step) reaches
/// the point. A neutral subject is never affected. One scan of the `base_pos` band at
/// `max_module_radius`, not MAX_BASE_RADIUS: a field effect needs a built radius step, so a
/// legacy base, which is what widens the general band, never carries one.
fn field_totals_at<const N: usize>(
    ctx: &ReducerContext,
    x: i32,
    y: i32,
    effects: [FieldEffect; N],
    subject: Option<Identity>,
    actor: Option<Identity>,
) -> [f64; N] {
    let mut bonuses: [Vec<f64>; N] = std::array::from_fn(|_| Vec::new());
    if subject.is_none() {
        return [1.0; N];
    }
    let mask = effects.iter().fold(0u16, |m, fx| m | fx.bit());
    let band = max_module_radius();
    for b in ctx.db.base().base_pos().filter((x - band)..=(x + band)) {
        if b.extra_modules & mask == 0 || (b.position_y - y).abs() > band || b.units() == 0 {
            continue;
        }
        let Some(owner) = b.owner_id else { continue };
        let mut reach: Option<i32> = None;
        for (i, &fx) in effects.iter().enumerate() {
            if !has_field_effect(b.extra_modules, fx)
                || !field_effect_applies(fx, owner, subject, actor, |p, q| are_allied(ctx, p, q))
            {
                continue;
            }
            let level = get_player_upgrade_level(ctx, owner, fx.tech());
            if level == 0 {
                continue;
            }
            let r = *reach.get_or_insert_with(|| base_reach(&b, base_effective_fit(ctx, &b)));
            if r <= 0 || distance_grid_units(b.position_x, b.position_y, x, y) > r as f64 {
                continue;
            }
            bonuses[i].push(field_bonus(level));
        }
    }
    bonuses.map(stack_field_bonuses)
}

/// Habitat over Siphon at a planet held by `owner`: its production field multiplier.
fn production_field_mult(ctx: &ReducerContext, x: i32, y: i32, owner: Identity) -> f64 {
    let [habitat, siphon] = field_totals_at(
        ctx, x, y, [FieldEffect::Habitat, FieldEffect::Siphon], Some(owner), None,
    );
    field_mult(habitat, siphon)
}

/// Accelerator at the launch point over Interdictor at the target point, for a swarm of
/// `owner`: its speed field multiplier, decided at launch.
fn speed_field_mult(ctx: &ReducerContext, from: (i32, i32), to: (i32, i32), owner: Identity) -> f64 {
    let [accelerator] = field_totals_at(ctx, from.0, from.1, [FieldEffect::Accelerator], Some(owner), None);
    let [interdictor] = field_totals_at(ctx, to.0, to.1, [FieldEffect::Interdictor], Some(owner), None);
    field_mult(accelerator, interdictor)
}

/// The two field multipliers of a planet fight at `at`, `(attack, defence)`: Staging at the
/// swarm's launch point over Shield where it lands, and Bunker over Breach at the defended
/// body. (1, 1) for reinforcement, which no multiplier touches.
fn planet_combat_fields(
    ctx: &ReducerContext,
    launched_from: (i32, i32),
    at: (i32, i32),
    attacker: Identity,
    defender: Option<Identity>,
    allied: bool,
) -> (f64, f64) {
    if defender == Some(attacker) || allied {
        return (1.0, 1.0);
    }
    let [staging] = field_totals_at(
        ctx, launched_from.0, launched_from.1, [FieldEffect::Staging], Some(attacker), None,
    );
    let [shield] = field_totals_at(ctx, at.0, at.1, [FieldEffect::Shield], Some(attacker), None);
    let [bunker, breach] = field_totals_at(
        ctx, at.0, at.1, [FieldEffect::Bunker, FieldEffect::Breach], defender, Some(attacker),
    );
    (field_mult(staging, shield), field_mult(bunker, breach))
}

/// Settle the production of every owned planet within `radius` of (x, y) up to now, at the
/// rate in force before a change to a base's Habitat or Siphon there. The caller changes
/// the base (or the tech behind it), then reschedules with `reschedule_planets_near_base`.
fn settle_planets_near(ctx: &ReducerContext, x: i32, y: i32, radius: i32) {
    if radius <= 0 {
        return;
    }
    for planet in planets_in_radius(ctx, x, y, radius) {
        if planet.owner_id.is_some() {
            settle_planet(ctx, planet);
        }
    }
}

/// Materialize one planet's production up to now at its current rate.
fn settle_planet(ctx: &ReducerContext, planet: Planet) {
    let (interval, rate) = effective_interval_and_rate(ctx, &planet);
    let (probes, new_tick) = apply_production_with_interval(&planet, ctx.timestamp, interval, rate);
    if new_tick != planet.last_update_tick || probes != planet.probes() {
        put_planet(ctx, Planet { last_update_tick: new_tick, ..planet }.with_probes(probes));
    }
}

/// Where `owner`'s Habitat and Siphon bases can act on production: the position and BUILT
/// reach (a superset of the effective one) of each of their bases carrying either. Settled
/// before and rescheduled after a change to the owner's tech that can move what those bases
/// do, which is the field effect's own level and the radius line's gates.
fn production_footprint(ctx: &ReducerContext, owner: Identity) -> Vec<(i32, i32, i32)> {
    field_footprint(ctx, owner, FieldEffect::Habitat.bit() | FieldEffect::Siphon.bit())
}

/// The position and BUILT reach of each of `owner`'s bases carrying any field effect in
/// `bits` (`field_reach`).
fn field_footprint(ctx: &ReducerContext, owner: Identity, bits: u16) -> Vec<(i32, i32, i32)> {
    ctx.db.base().owner_key().filter(owner)
        .filter(|b| b.owner_id == Some(owner))
        .filter_map(|b| field_reach(&b, bits))
        .collect()
}

/// Pure: where `base` can act with any field effect in `bits`, at its built reach (a
/// superset of the effective one), or `None` when it carries none of them or has no radius.
pub(crate) fn field_reach(base: &Base, bits: u16) -> Option<(i32, i32, i32)> {
    if base.extra_modules & bits == 0 {
        return None;
    }
    let r = base_reach(base, base.fit());
    (r > 0).then_some((base.position_x, base.position_y, r))
}

/// Whether a change of `upgrade_type` can move what its holder's Habitat or Siphon bases do
/// to production: the two effects themselves, and the techs that open the radius line.
fn tech_moves_production_field(upgrade_type: u8) -> bool {
    upgrade_type == TECH_HABITAT
        || upgrade_type == TECH_SIPHON
        || BaseLine::Radius.gate_techs().contains(&upgrade_type)
}

/// Where an alliance change among `players` can move planet production: the BUILT reach
/// of every Siphon base one of them owns, read BEFORE the membership write.
///
/// Since the tech-tree redesign production reads no friendly radius (Construction is
/// global), and Habitat helps only its owner, so the one alliance-dependent production
/// effect is Siphon, which spares the owner's allies. `players` is everyone whose
/// relationship to someone else in the list may change: the mover plus the clan they join
/// or leave, or every member of a disbanded clan.
///
/// Split in two halves around the write, like a tech change (`TechChangeScope`):
/// `settle_before_alliance_change` pays the backlog at the rate it was earned at, the caller
/// changes membership, then `reschedule_after_alliance_change` puts the planets on the new
/// rate. Rescheduling alone would reprice the whole unsettled backlog.
#[must_use = "pass it to reschedule_after_alliance_change once membership has changed"]
pub(crate) struct AllianceFootprint(Vec<(i32, i32, i32)>);

/// First half of an alliance change: settle every owned planet under one of `players`'
/// Siphon bases, at the old alliances. Call before the clan row write.
pub(crate) fn settle_before_alliance_change(ctx: &ReducerContext, players: &[Identity]) -> AllianceFootprint {
    let mut members: Vec<Identity> = players.to_vec();
    members.sort();
    members.dedup();
    if members.len() < 2 {
        return AllianceFootprint(Vec::new());
    }
    let footprint: Vec<(i32, i32, i32)> = members.iter()
        .flat_map(|&owner| field_footprint(ctx, owner, FieldEffect::Siphon.bit()))
        .collect();
    for &(x, y, r) in &footprint {
        settle_planets_near(ctx, x, y, r);
    }
    AllianceFootprint(footprint)
}

/// Second half of an alliance change: reschedule the planets settled by
/// `settle_before_alliance_change`, at the new alliances. Call after the clan row write.
pub(crate) fn reschedule_after_alliance_change(ctx: &ReducerContext, footprint: AllianceFootprint) {
    for (x, y, r) in footprint.0 {
        reschedule_planets_near_base(ctx, x, y, r);
    }
}

/// Minimum spacing between `last_active` refreshes. `last_active` only feeds the
/// guest-decay thresholds (1 hour / 7 days), so a one-minute granularity is more
/// than precise enough. Writing it at most once per minute avoids rewriting the
/// `player_private` row on every single player action (it now lives on the
/// owner-only table, so it no longer fans out to every connected client at all).
const ACTIVE_TOUCH_MIN_INTERVAL_MS: u64 = 60_000;

/// A zeroed `PlayerPrivate` for `id`. Used to seed the companion row for a player
/// that somehow lacks one (every player gets one in `play_as_guest`).
fn empty_player_private(id: Identity) -> PlayerPrivate {
    PlayerPrivate {
        identity: id,
        last_active: Timestamp::UNIX_EPOCH,
        has_interacted: false,
        last_seen_log_id: 0,
        email_unsubscribed: false,
        last_seen_chat_id: 0,
        last_seen_clan_chat_id: 0,
        energy: 0,
        credits: 0,
        locale: None,
        // Zero here means "full", as it does for the column default: `cpu_available`
        // measures elapsed against `cpu_tick_ms` and clamps at `CPU_MAX`.
        cpu: 0,
        cpu_tick_ms: 0,
    }
}

/// Read a player's private fields WITHOUT mutating anything. Returns None only if
/// the player itself does not exist. Use this for reads and for any scan that must
/// not create rows as a side effect.
fn effective_private(ctx: &ReducerContext, id: Identity) -> Option<PlayerPrivate> {
    if let Some(pp) = ctx.db.player_private().identity().find(id) {
        return Some(pp);
    }
    ctx.db.player().identity().find(id).map(|p| empty_player_private(p.identity))
}

/// Read-or-seed the `player_private` row: if missing, insert a zeroed one. Returns
/// None only if the player does not exist. Call before any private-field WRITE so
/// `update()` always targets an existing row.
fn get_private_seeded(ctx: &ReducerContext, id: Identity) -> Option<PlayerPrivate> {
    if let Some(pp) = ctx.db.player_private().identity().find(id) {
        return Some(pp);
    }
    let p = ctx.db.player().identity().find(id)?;
    Some(ctx.db.player_private().insert(empty_player_private(p.identity)))
}

/// Seed-if-missing, mutate via `f`, then persist. No-op if the player is absent.
/// The single ergonomic entry point for every private-field mutation.
fn update_private<F: FnOnce(&mut PlayerPrivate)>(ctx: &ReducerContext, id: Identity, f: F) {
    if let Some(mut pp) = get_private_seeded(ctx, id) {
        f(&mut pp);
        ctx.db.player_private().identity().update(pp);
    }
}

/// A player's lifetime energy, the number the leaderboard ranks on.
///
/// Falls back to the retired `Player.total_energy` when there is no `player_score` row.
/// That covers every player from the moment the split is published until either
/// `migration_update` backfills them or their next sun payout seeds the row, and the two
/// can land in either order — `publish` and the `migration_update` call in
/// `scripts/publish-*.sh` are separate transactions with a live gap between them.
fn total_energy_of(ctx: &ReducerContext, player_id: Identity) -> u64 {
    if let Some(score) = ctx.db.player_score().identity().find(player_id) {
        return score.total_energy;
    }
    ctx.db.player().identity().find(player_id).map_or(0, |p| p.total_energy)
}

/// Credit lifetime energy, creating the row on a player's first income since the split.
///
/// The insert carries the retired column across rather than starting from `gain`. Without
/// that, a sun payout landing in the gap before `migration_update` would write a row
/// holding one tick's worth, and the backfill — which skips players that already have a
/// row, because by then it cannot tell a seeded row from an earned one — would leave it
/// there. A player's whole history would read as one minute of income.
fn add_total_energy(ctx: &ReducerContext, player_id: Identity, gain: u64) {
    if let Some(score) = ctx.db.player_score().identity().find(player_id) {
        ctx.db.player_score().identity().update(PlayerScore {
            total_energy: score.total_energy.saturating_add(gain),
            ..score
        });
        return;
    }
    let player = ctx.db.player().identity().find(player_id);
    let legacy_energy = player.as_ref().map_or(0, |p| p.total_energy);
    // Carry the OTHER retired columns across too, for the same reason: this seeds the row
    // once, so whichever of total_energy/planet_count/sun_count reaches it first must not
    // reset the others to zero for whoever asks next.
    ctx.db.player_score().insert(PlayerScore {
        identity: player_id,
        total_energy: legacy_energy.saturating_add(gain),
        planet_count: player.as_ref().map_or(0, |p| p.planet_count),
        sun_count: player.as_ref().map_or(0, |p| p.sun_count),
    });
}

/// Add credits to a player's balance. Every payout in the game goes through here, so
/// `saturating_add` is stated once rather than at each site.
///
/// `id` must be an ACCOUNT identity. A player logged in on a second device acts under an
/// alias whose own private row is discarded on log-in, so a caller holding a device
/// identity resolves it with `primary_identity` first.
fn add_credits(ctx: &ReducerContext, id: Identity, amount: u64) {
    update_private(ctx, id, |pp| pp.credits = pp.credits.saturating_add(amount));
}

/// Update last_active timestamp for a player (marks them as active).
fn touch_active(ctx: &ReducerContext, player_id: Identity) {
    if let Some(pp) = effective_private(ctx, player_id) {
        let now_ms = ctx.timestamp
            .to_duration_since_unix_epoch()
            .unwrap_or_default()
            .as_millis() as u64;
        let last_ms = pp.last_active
            .to_duration_since_unix_epoch()
            .unwrap_or_default()
            .as_millis() as u64;
        let stale = now_ms.saturating_sub(last_ms) >= ACTIVE_TOUCH_MIN_INTERVAL_MS;
        // The first-ever interaction must flip `has_interacted`; otherwise only
        // refresh `last_active` once it has gone stale, so a burst of actions no
        // longer rewrites the (owner-only) private row every time.
        if !pp.has_interacted || stale {
            update_private(ctx, player_id, |p| {
                p.last_active = ctx.timestamp;
                p.has_interacted = true;
            });
        }
    }
}

/// The caller's burst meter, or a fresh full-bucket row if they have never had one.
/// Not inserted here: an account that never trips the gate never needs a row at all, and
/// `put_action_meter` is what persists one on the first spend.
fn action_meter(ctx: &ReducerContext, id: Identity) -> PlayerActionMeter {
    ctx.db.player_action_meter().identity().find(id).unwrap_or(PlayerActionMeter {
        identity: id,
        tokens: ACTION_BUDGET_MAX,
        tick_ms: timestamp_ms(ctx.timestamp),
        violations: 0,
        locked_until_ms: 0,
        last_trip_ms: 0,
    })
}

/// Insert-or-update, so callers never branch on whether the row already existed.
fn put_action_meter(ctx: &ReducerContext, row: PlayerActionMeter) {
    if ctx.db.player_action_meter().identity().find(row.identity).is_some() {
        ctx.db.player_action_meter().identity().update(row);
    } else {
        ctx.db.player_action_meter().insert(row);
    }
}

/// Charge one token against the caller's burst budget. `false` means the caller is being
/// throttled and the reducer must stop — by returning `Ok(())`, **not** an `Err`.
///
/// That is the load-bearing detail of this whole mechanism. A reducer that returns `Err`
/// rolls its entire transaction back, and the escalation this function just wrote would roll
/// back with it: `violations` would never climb, `locked_until_ms` would never persist, and
/// the gate would re-decide from scratch on every call — an escalating lockout that can
/// never escalate. So both branches here commit, and a refused call looks to the caller like
/// a reducer that ran and did nothing.
///
/// The player is not left guessing: the client subscribes to its own meter row and shows a
/// countdown from `locked_until_ms`. That is also why the table is `public`.
///
/// The same rollback rule cuts the other way on the spend, and it is worth being plain
/// about because it decides what this gate actually measures. When a reducer charges a
/// token and THEN rejects the call on its own merits — "Not enough probes", "You don't own
/// this planet" — its `Err` rolls the token back with everything else. So the budget counts
/// actions that LANDED, not calls that were made, and a script hammering calls the game
/// refuses anyway pays nothing here. That is the intended trade: what the gate is protecting
/// is the rate at which one account can change the world, and a rejected call changes
/// nothing. Raw request volume is the host's problem, not this module's, and a reducer
/// cannot write anything that survives its own rollback.
///
/// Call this from the `#[reducer]` entry point and NEVER from a shared `*_as` helper. The
/// helpers are how `run_command` and the automation schedulers reach the world, and a gate
/// down there would cap every Command Center batch at `ACTION_BUDGET_MAX` bodies.
fn allow_action(ctx: &ReducerContext, actor: Identity) -> bool {
    // A 1-token call is never `Short`: any token left covers it.
    allow_action_cost(ctx, actor, 1).unwrap_or(false)
}

/// `allow_action` for a call that spends `cost` tokens at once. `Err` when the bucket holds
/// some tokens but not enough: nothing was written, so the rollback the `Err` causes costs
/// nothing, and the player sees why the call did nothing.
fn allow_action_cost(ctx: &ReducerContext, actor: Identity, cost: u32) -> Result<bool, String> {
    let meter = action_meter(ctx, actor);
    let now_ms = timestamp_ms(ctx.timestamp);
    let decision = rate_decision(&meter, now_ms, cost);
    if let Some(next) = rate_bucket::next_state(&meter.state(), &decision, now_ms) {
        put_action_meter(ctx, meter.with_state(next));
    }
    Ok(match decision {
        RateDecision::Allow { .. } => true,
        RateDecision::Locked => false,
        RateDecision::Short => return Err(ACTION_SHORT_ERR.to_string()),
        RateDecision::Trip { violations, .. } => {
            // The only forensic record of a trip, and what the numbers get tuned against.
            log::warn!(
                "burst-rate gate tripped by {} (violation {}, locked out for {} ms)",
                actor.to_hex().to_string(),
                violations,
                action_lockout_ms(violations),
            );
            false
        }
    })
}

/// Pause every gated action of `actor` for `lockout_ms`, through the burst-rate gate's
/// `locked_until_ms` so the client shows the same countdown. Does not count as a trip of the
/// gate and does not move its ladder. For a pattern the gate's own count cannot see
/// (`rate_bucket::record_held_send`). The caller must commit, or the lockout rolls back.
pub(crate) fn lock_out_actions(ctx: &ReducerContext, actor: Identity, lockout_ms: u64) {
    let meter = action_meter(ctx, actor);
    let next = rate_bucket::locked_out(&meter.state(), timestamp_ms(ctx.timestamp), lockout_ms);
    put_action_meter(ctx, meter.with_state(next));
}

/// `allow_action` for a read that should never cost the player a lockout: takes one token if
/// there is one and otherwise refuses, without counting a violation. For the Command Center
/// preview, which walks up to `COMMAND_PREVIEW_SCAN_LIMIT` bodies per call and used to be
/// free to repeat as fast as the socket allowed.
pub(crate) fn allow_read_action(ctx: &ReducerContext, actor: Identity) -> bool {
    let meter = action_meter(ctx, actor);
    match rate_decision(&meter, timestamp_ms(ctx.timestamp), 1) {
        RateDecision::Allow { tokens, tick_ms } => {
            put_action_meter(ctx, PlayerActionMeter { tokens, tick_ms, ..meter });
            true
        }
        RateDecision::Locked | RateDecision::Short | RateDecision::Trip { .. } => false,
    }
}

fn random_u32(ctx: &ReducerContext, min: u32, max: u32) -> u32 {
    ctx.rng().gen_range(min..=max)
}

fn generate_color(ctx: &ReducerContext) -> u16 {
    ctx.rng().gen_range(0u16..360)
}

// Guaranteed starter cluster: every player spawn force-creates at least this many
// neutral planets within STARTER_CLUSTER_RADIUS of the home, regardless of the
// world's noise terrain. This decouples spawning from finding good pre-existing
// terrain — a player can land in genuinely empty space, far from everyone, and
// still get a fair, capturable starting area.
const STARTER_CLUSTER_RADIUS: i32 = 5;
const STARTER_CLUSTER_MIN_PLANETS: u32 = 6;
/// Probes a home planet starts with, enough to take a rim neutral (1-5 probes) without
/// waiting out a production tick. Nothing to do with capacity — there has been none since
/// probe counts became unbounded.
const HOME_PLANET_START_PROBES: u64 = 10;

// ── World loops ───────────────────────────────────────────────────────────────
//
// The four loops below tick forever at a fixed period, and none of them cares which
// tick it is on. They are `ScheduleAt::Interval` rows: the scheduler keeps the row and
// re-fires it, so a tick costs nothing but the reducer call.
//
// They used to be `ScheduleAt::Time` one-shots that each reducer re-armed before
// returning. That works, but a one-shot row is consumed when it fires, so every tick
// wrote two rows to the commitlog (the delete and the fresh insert) on top of whatever
// the tick itself did. The commitlog is what the database's resident footprint tracks,
// and these loops run whether or not anyone is online, so it was pure idle cost.
//
// Per-body schedules (`planet_automation_schedule`, `swarm_arrival_schedule`, …) stay
// one-shot: they fire at a computed moment, not on a period, and they are created and
// cancelled as bodies change hands.

/// The repeating `ScheduleAt` for a world loop that ticks every `ms`.
fn every_ms(ms: u64) -> ScheduleAt {
    ScheduleAt::Interval(TimeDuration::from_duration(std::time::Duration::from_millis(ms)))
}

/// Bring one world-loop schedule table to exactly one row carrying `$interval`.
///
/// Idempotent, which is what lets every entry point below call it unconditionally. It is
/// also the upgrade path off the old one-shot rows: a `ScheduleAt::Time` row does not
/// match the wanted interval, so it is deleted and replaced. Without that, the first
/// deploy after the switch would let the pending one-shot fire into a reducer that no
/// longer re-arms it, and the loop would stop for good.
///
/// A macro rather than one function per loop: each schedule table is its own type, with
/// its own accessor and row struct, and nothing generic spans them. Trailing
/// `field: value` pairs fill in any column beyond the two every schedule table has.
macro_rules! ensure_loop {
    ($ctx:expr, $table:ident, $row:ident, $interval:expr $(, $field:ident: $value:expr)* $(,)?) => {{
        let want = $interval;
        let rows: Vec<(u64, ScheduleAt)> = $ctx.db.$table().iter()
            .map(|s| (s.scheduled_id, s.scheduled_at))
            .collect();
        let keep = rows.iter().find(|(_, at)| *at == want).map(|(id, _)| *id);
        for (id, _) in rows.iter().filter(|(id, _)| Some(*id) != keep) {
            $ctx.db.$table().scheduled_id().delete(*id);
        }
        if keep.is_none() {
            $ctx.db.$table().insert($row { scheduled_id: 0, scheduled_at: want $(, $field: $value)* });
        }
    }};
}

/// Arm every fixed-period world loop, replacing any row that does not match the current
/// interval. Called from `init` (fresh database), from `migration_update` (every deploy,
/// which is how an already-running database picks up a loop it has never had or an
/// interval that has changed) and from `reset_world`.
fn ensure_world_loops(ctx: &ReducerContext) {
    ensure_loop!(ctx, guest_decay_schedule, GuestDecaySchedule, every_ms(GUEST_DECAY_CHECK_INTERVAL_MS));
    ensure_loop!(ctx, galaxy_maintenance_schedule, GalaxyMaintenanceSchedule, every_ms(GALAXY_MAINTENANCE_INTERVAL_MS));
    ensure_loop!(ctx, base_maintenance_schedule, BaseMaintenanceSchedule, every_ms(BASE_MAINTENANCE_INTERVAL_MS));
    ensure_loop!(ctx, meteorite_spawn_schedule, MeteoriteSpawnSchedule, every_ms(METEORITE_SPAWN_INTERVAL_MS));
    ensure_loop!(ctx, referral_check_schedule, ReferralCheckSchedule, every_ms(REFERRAL_CHECK_INTERVAL_MS));
    ensure_loop!(ctx, sun_production_schedule2, SunProductionSchedule, every_ms(SUN_PRODUCTION_INTERVAL_MS));
}

#[reducer(init)]
pub fn init(ctx: &ReducerContext) {
    // The publisher is the service. `init` runs as the identity that created the database,
    // which is the same token Express connects with (entrypoint.sh publishes with
    // SPACETIMEDB_TOKEN; the e2e harness hands Express the owner token). Recording it here
    // leaves no window after a fresh publish in which an arbitrary client could claim the
    // role first; `register_service` only confirms it.
    ctx.db.service_config().insert(ServiceConfig {
        key: SERVICE_CONFIG_KEY.to_string(),
        service_identity: ctx.sender(),
    });
    ensure_world_loops(ctx);
    // Create the first galaxy (centered at the origin); it generates in batched bands.
    // Protected, because a world nobody can spawn into is not a world; the open galaxy the
    // invariant asks for arrives on the first `process_galaxy_maintenance` tick after this
    // one has finished generating.
    create_galaxy(ctx, GalaxyKind::Protected);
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

const MAX_FINGERPRINT_LEN: usize = 64;

/// Validate and normalize a client-supplied fingerprint.
///
/// Returns `None` when the fingerprint is missing or malformed (e.g. a privacy
/// browser blocked fingerprinting). A `None` fingerprint used to bypass the
/// one-guest-per-device cap, which made a browser that blocks fingerprinting the
/// cheapest way to farm guests; it now refuses the guest instead and the player is
/// asked for an email (see `guest_entry`).
fn sanitize_fingerprint(fingerprint: &str) -> Option<String> {
    let fp = fingerprint.trim();
    if fp.is_empty() || fp.len() > MAX_FINGERPRINT_LEN {
        return None;
    }
    if !fp.chars().all(|c| c.is_ascii_alphanumeric()) {
        return None;
    }
    Some(fp.to_string())
}

/// Validate and normalize a client-supplied `?ref=` value: trim, uppercase, then require
/// exactly REFERRAL_CODE_LEN characters drawn from REFERRAL_CODE_ALPHABET.
///
/// Returns `None` rather than an error, like `sanitize_fingerprint`, because every caller
/// must ignore a bad value rather than fail. A mistyped or stale invite link must never
/// stop somebody from starting to play.
///
/// Uppercasing is what makes the link case-insensitive; `generate_referral_code` only ever
/// emits uppercase, so the round trip is exact.
/// Mirrored client-side as `isValidReferralCode` in client/src/constants.ts.
fn sanitize_referral_code(code: &str) -> Option<String> {
    let c = code.trim().to_ascii_uppercase();
    if c.len() != REFERRAL_CODE_LEN {
        return None;
    }
    if !c.bytes().all(|b| REFERRAL_CODE_ALPHABET.contains(&b)) {
        return None;
    }
    Some(c)
}

/// Map alphabet indices to a code. Split out from `generate_referral_code` so the
/// alphabet's properties and the round trip through `sanitize_referral_code` can be
/// tested without a `ReducerContext`, which `mod tests` cannot build.
fn referral_code_from_indices(indices: &[usize]) -> String {
    indices
        .iter()
        .map(|&i| REFERRAL_CODE_ALPHABET[i % REFERRAL_CODE_ALPHABET.len()] as char)
        .collect()
}

/// Whether a recorded referral is ready to pay out. Lifetime energy is the only bar.
///
/// Lifetime energy (`total_energy_of`, on `PlayerScore`) is monotonic and survives
/// respawn, so once this is true it stays true; `paid` is what makes the payout
/// exactly-once. Splitting the test out of `settle_referral` is what lets `mod tests`
/// cover the rule itself.
///
/// Deliberately does NOT test either side's verification. Unlike a Stripe grant, a
/// referral reward is paid to guests too — see `settle_referral` for why.
fn referral_payable(paid: bool, invitee_total_energy: u64) -> bool {
    !paid && invitee_total_energy >= REFERRAL_QUALIFY_TOTAL_ENERGY
}

/// The reward multiplier for an invitee who joins while `campaign` runs (or not).
fn referral_multiplier(campaign: Option<&promo::Active>) -> u8 {
    if campaign.is_some() { REFERRAL_CAMPAIGN_MULTIPLIER } else { 1 }
}

/// Credits a referral row pays once it qualifies.
fn referral_reward(reward_multiplier: u8) -> u64 {
    REFERRAL_REWARD_CREDITS.saturating_mul(u64::from(reward_multiplier))
}

/// What `play_as_guest` should do for the calling identity. Pure so the whole policy can be
/// covered by `mod tests`, which cannot build a `ReducerContext`.
///
/// `fp_owned_by_other` means the device fingerprint is already recorded against a *different*
/// identity whose player row still exists. That used to alias this device onto that account
/// (see `RequireAccount` below for why it no longer does).
#[derive(Debug, PartialEq, Eq)]
enum GuestEntry {
    /// The caller already has a live player: nothing to create.
    Resume,
    /// The caller has a player row but was eliminated.
    Respawn,
    /// Create a fresh account for the caller.
    Create,
    /// No account for the caller and no usable fingerprint, so the one-guest-per-device cap
    /// cannot be applied. Refused rather than waved through: a browser that blocks
    /// fingerprinting would otherwise be one guest per storage clear, which is the cheapest
    /// way to farm accounts there is.
    RequireAccount,
    /// No account for the caller, and the fingerprint belongs to somebody else's live
    /// account. A `visitorId` is a fuzzy hash of device characteristics, so two devices of
    /// the same model and build collide routinely; handing over the account on a match would
    /// mean handing a stranger the empire, the credits and the email settings. Verifying an
    /// email is the only proof of ownership, so that is what is asked for.
    DeviceTaken,
}

fn guest_entry(
    has_player: bool,
    eliminated: bool,
    has_email: bool,
    fp_present: bool,
    fp_owned_by_other: bool,
) -> GuestEntry {
    if has_player {
        return if eliminated { GuestEntry::Respawn } else { GuestEntry::Resume };
    }
    // A verified address is proof of an identity, so the device cap does not apply: the cost
    // of another account is another mailbox. This is also what makes the two refusals below
    // recoverable — the player registers and comes back through here.
    if has_email {
        return GuestEntry::Create;
    }
    if !fp_present {
        return GuestEntry::RequireAccount;
    }
    if fp_owned_by_other {
        return GuestEntry::DeviceTaken;
    }
    GuestEntry::Create
}

/// Refusals from `play_as_guest`, in English rather than as catalogue keys: the app is an
/// installable PWA, so a bundle that predates this can only show what the server sent, and a
/// raw key would be gibberish on screen. The current client matches the marker substrings and
/// shows its own translated copy instead (`GUEST_BLOCKED` in client/src/App.tsx, kept in step
/// by `both_refusals_carry_their_marker`).
const GUEST_NEEDS_ACCOUNT_MARKER: &str = "cannot start a guest session";
const GUEST_DEVICE_TAKEN_MARKER: &str = "already has a guest account";
const GUEST_NEEDS_ACCOUNT_ERR: &str =
    "Account required: this device cannot start a guest session.";
const GUEST_DEVICE_TAKEN_ERR: &str =
    "Account required: this device already has a guest account.";
const GUEST_NETWORK_LIMIT_MARKER: &str = "too many guest accounts";
const GUEST_NETWORK_LIMIT_ERR: &str =
    "Account required: this network has created too many guest accounts today.";

/// Length of one per-address creation window.
const GUEST_CREATION_WINDOW_MS: i64 = 24 * 60 * 60 * 1000;

/// Whether a guest-creation window that opened at `start` has run out by `now`. A row past
/// it counts for nothing: the next creation starts a fresh window over it.
pub(crate) fn creation_quota_window_passed(start: Timestamp, now: Timestamp, window_ms: i64) -> bool {
    now.to_micros_since_unix_epoch() - start.to_micros_since_unix_epoch() >= window_ms * 1000
}

/// Charge one guest creation against an address's quota.
///
/// `prev` is the address's current `(window_start, count)`, if it has one. Returns the row to
/// store, or `None` when the address has used up `cap` within its window. A window opens at
/// the first creation and lasts `window_ms`; the first creation after it closes opens a new one.
/// Pure so the whole rule is covered by `mod tests`.
fn creation_quota_step(
    prev: Option<(Timestamp, u32)>,
    now: Timestamp,
    cap: u32,
    window_ms: i64,
) -> Option<(Timestamp, u32)> {
    match prev {
        Some((start, count)) if !creation_quota_window_passed(start, now, window_ms) => {
            (count < cap).then_some((start, count + 1))
        }
        _ => (cap > 0).then_some((now, 1)),
    }
}

/// Spend one guest creation from the address that attested `id`, or refuse it.
///
/// Only called for a brand-new unverified guest while enforcement is on, after
/// `require_attested` has passed, so the attestation row exists. Runs inside the creating
/// transaction: if the spawn fails afterwards, the charge rolls back with it.
fn charge_guest_creation(ctx: &ReducerContext, id: Identity) -> Result<(), String> {
    let ip_key = ctx.db.human_attestation2().identity().find(id)
        .map(|a| a.ip_key)
        .unwrap_or_default();
    if ip_key.is_empty() {
        // Attested through the legacy reducer, which carries no address. Asking for a fresh
        // check routes it through `record_attestation_from`.
        return Err(ERR_HUMAN_CHECK.to_string());
    }
    let existing = ctx.db.guest_creation_quota().ip_key().find(&ip_key);
    let Some((window_start, count)) = creation_quota_step(
        existing.as_ref().map(|q| (q.window_start, q.count)),
        ctx.timestamp,
        crate::balance::GUEST_CREATIONS_PER_IP_PER_DAY,
        GUEST_CREATION_WINDOW_MS,
    ) else {
        return Err(GUEST_NETWORK_LIMIT_ERR.to_string());
    };
    let row = GuestCreationQuota { ip_key, window_start, count };
    if existing.is_some() {
        ctx.db.guest_creation_quota().ip_key().update(row);
    } else {
        ctx.db.guest_creation_quota().insert(row);
    }
    Ok(())
}

/// Upsert the fingerprint -> guest-identity mapping used by the per-device cap.
///
/// Guests only. The fingerprint exists for one purpose, capping guest creation per device,
/// and a verified address is the proof of identity that makes the cap unnecessary. So a
/// verified account never holds a fingerprint: none is recorded for it here (every caller
/// checks), and the rows a guest held are dropped the moment it verifies or logs into an
/// account (`forget_guest_fingerprints`). The cost is that a verified player whose token is
/// gone arrives as a free device and is given a guest rather than told to log in; logging
/// in from the User panel then discards that guest and recovers the account.
///
/// A mapping that points at a different identity whose player row still exists is left
/// alone. Overwriting it would let a colliding device take the first owner's slot, and the
/// slot is the whole cap: the first guest on a device keeps it until that guest is gone.
fn record_guest_fingerprint(ctx: &ReducerContext, fingerprint: &str, identity: Identity) {
    match ctx.db.guest_fingerprint().fingerprint().find(&fingerprint.to_string()) {
        Some(row) => {
            if row.identity != identity
                && ctx.db.player().identity().find(row.identity).is_none()
            {
                ctx.db.guest_fingerprint().fingerprint().update(GuestFingerprint {
                    identity,
                    ..row
                });
            }
        }
        None => {
            if ctx.db.guest_fingerprint().identity().filter(identity).count() >= MAX_FINGERPRINTS_PER_GUEST {
                return;
            }
            ctx.db.guest_fingerprint().insert(GuestFingerprint {
                fingerprint: fingerprint.to_string(),
                identity,
            });
        }
    }
}

/// Drop every fingerprint row pointing at `identity`. Called when a guest stops being one:
/// it verified an address, or it logged into an account and was discarded.
pub(crate) fn forget_guest_fingerprints(ctx: &ReducerContext, identity: Identity) {
    let rows: Vec<String> = ctx.db.guest_fingerprint().identity().filter(identity)
        .map(|gf| gf.fingerprint)
        .collect();
    for fingerprint in rows {
        ctx.db.guest_fingerprint().fingerprint().delete(&fingerprint);
    }
}

#[reducer(client_connected)]
pub fn client_connected(ctx: &ReducerContext) {
    // Players must explicitly call play_as_guest or log in — no spawning happens here.
    //
    // But `init` only runs on a fresh publish, so upgrading an already-running database
    // never re-seeds newly added schedules. Re-arm every world loop so a fix takes effect
    // on the live world (which may be deadlocked with every galaxy full) without a data
    // wipe. `migration_update` does this on each deploy too; this is the belt-and-braces
    // path for a database that somehow missed it. Idempotent, and it commits on its own,
    // so — unlike create_galaxy inside the erroring resolve_spawn path — it persists.
    ensure_world_loops(ctx);

    // Backfill quests. Accounts that already held a planet, a level-2 planet or a sun before
    // quests existed never trigger a recount on their own, so without this they would sit on
    // an unclaimed quest until their holdings happened to change. `evaluate_quests` is
    // idempotent and early-outs once all of them are done, so this costs one index probe per
    // connection thereafter.
    evaluate_quests(ctx, primary_identity(ctx, ctx.sender()));
}

/// Release all assets owned by a player: planets, suns and black holes become neutral,
/// keeping their probe counts, while swarms and automations are deleted.
/// Resolve the caller's effective ("primary") identity.
///
/// Device identities that have been linked to an account via email
/// verification resolve to the account's primary identity; unlinked identities
/// resolve to themselves. Use this instead of `ctx.sender()` in every
/// player-action reducer so a player sees the same world on every device.
/// Resolve any (possibly device-alias) identity to its account's primary identity.
/// Device identities linked via email verification resolve to the account's primary;
/// unlinked identities resolve to themselves. Use this for service reducers that
/// receive a device identity but must act on the account (the counterpart to
/// `acting_identity`, which does the same for `ctx.sender()`).
fn primary_identity(ctx: &ReducerContext, id: Identity) -> Identity {
    match ctx.db.identity_link().identity().find(id) {
        Some(link) => link.primary_identity,
        None => id,
    }
}

fn acting_identity(ctx: &ReducerContext) -> Identity {
    primary_identity(ctx, ctx.sender())
}

/// Parse a hex-encoded identity, mapping the error to a user-facing string.
/// Centralizes the `Identity::from_hex(..).map_err(..)` idiom used by every
/// service reducer that receives an identity as a hex string argument.
fn parse_identity(hex: &str) -> Result<Identity, String> {
    Identity::from_hex(hex).map_err(|_| "Invalid identity hex".to_string())
}

/// Assert the caller is the registered `service` identity, returning it on success.
/// The single authorization gate for every service-only reducer (Stripe webhook,
/// email verification, push registration, world reset, …).
fn require_service(ctx: &ReducerContext) -> Result<Identity, String> {
    let sender = ctx.sender();
    let service = ctx.db.service_config().key().find(&SERVICE_CONFIG_KEY.to_string())
        .ok_or("Service not configured")?;
    if service.service_identity != sender {
        return Err("Not authorized".to_string());
    }
    Ok(sender)
}

/// Assert that a scheduled reducer was invoked by the scheduler and not by anyone else.
///
/// The `process_*` reducers pay out credits, mint energy and resolve swarms on the
/// scheduler's authority, and the SDK documents them as ordinary reducers that "may still
/// be called by clients" (`spacetimedb::reducer`, "Restricting scheduled reducers"),
/// recommending exactly this check. On 2.2 the host is stricter than that doc suggests: an
/// ordinary player is refused before the module sees the call, with "no such reducer" over
/// the WebSocket and a 404 over `/v1/database/../call/..`. The database owner is not, and
/// their call does reach the module.
///
/// So this closes the owner-shaped hole today and the client-shaped one if a later host
/// version opens it. `ctx.identity()` is the module's own identity, which only the
/// scheduler ever presents as the sender.
///
/// Every `process_*` reducer returns `()`, so callers log and return rather than erroring.
fn is_scheduler(ctx: &ReducerContext, reducer: &str) -> bool {
    let sender = ctx.sender();
    if sender == ctx.identity() {
        return true;
    }
    log::warn!("{}: refused direct call from {}", reducer, sender.to_hex());
    false
}

/// Premium actions — spending or receiving credits, buying/applying cosmetics —
/// require a verified (signed-up) account. Guests are deliberately barred from
/// holding ANY premium value. That invariant is what makes logging into an
/// existing account lossless: `verify_email` discards the device's guest on
/// log-in, and because a guest can never own credits or cosmetics there is never
/// any paid content to merge or lose (this eliminates the old account-link data
/// loss). Returns the verified `Player` on success.
fn require_verified_player(ctx: &ReducerContext, id: Identity) -> Result<Player, String> {
    let player = ctx.db.player().identity().find(id).ok_or("Player not found")?;
    if !player.verified {
        return Err("Verify your email to use premium features".to_string());
    }
    Ok(player)
}

/// Is this identity a signed-up account rather than a guest?
///
/// A missing player counts as unverified: the caller is deciding whether to grant
/// something, and nothing is the right answer for an identity with no player behind it.
/// Split out of `require_verified_player` so gates that are not about premium value —
/// clans, see `clan_ops::require_verified_for_clan` — can reuse the predicate without
/// inheriting its message.
pub(crate) fn player_is_verified(ctx: &ReducerContext, id: Identity) -> bool {
    ctx.db.player().identity().find(id).is_some_and(|p| p.verified)
}

/// The active subscription row for `feature_id`, if any — expired or not.
/// One row per (player, feature) is the invariant `buy_*` maintains.
fn find_subscription(ctx: &ReducerContext, id: Identity, feature_id: u32) -> Option<FeatureSubscription> {
    ctx.db.feature_subscription().player_id().filter(&id)
        .find(|s| s.feature_id == feature_id)
}

/// Gate for a rented feature: a verified account holding an unexpired subscription.
/// Note the guest reaper needs no matching change — it returns early on
/// `p.verified`, and a subscriber is always verified.
fn require_feature(ctx: &ReducerContext, id: Identity, feature_id: u32) -> Result<(), String> {
    require_verified_player(ctx, id)?;
    match find_subscription(ctx, id, feature_id) {
        Some(s) if s.expires_at > ctx.timestamp => Ok(()),
        _ => Err("Command Center subscription expired".to_string()),
    }
}

/// Refusal code for a missing or lapsed browser check.
///
/// Deliberately a stable machine-readable token rather than a sentence: the client matches
/// on it to re-solve and retry, and the landing screen renders `guestError` verbatim, so a
/// prose message here would reach players untranslated. The client maps this to
/// `attest.required` in every locale.
const ERR_HUMAN_CHECK: &str = "human_check_required";

/// How long one passed check is good for, and the bounds `record_attestation` clamps into.
/// Express proposes the TTL; the module owns its own invariants, so a misconfigured
/// environment variable cannot mint a year-long pass.
const ATTESTATION_TTL_MIN_MS: u64 = 60_000;
const ATTESTATION_TTL_MAX_MS: u64 = 24 * 60 * 60 * 1000;

/// Whether enforcement is switched on. A missing row means off — see `AttestationConfig`.
fn attestation_enforced(ctx: &ReducerContext) -> bool {
    ctx.db.attestation_config().key().find(&"attestation".to_string())
        .map(|c| c.enforce)
        .unwrap_or(false)
}

/// Actions a person takes RIGHT NOW require a recent browser check.
///
/// Production, automation and every `process_*` schedule sit outside this on purpose: a
/// lapsed check must never stop a swarm landing, a planet upgrading itself, or a payout
/// settling while the player is away. Only the reducers a human invokes are gated, and
/// only the ones that create or destroy value — the `clear_*` automation reducers stay
/// open so a player can always switch things off.
///
/// `id` must already be the primary identity (i.e. `acting_identity(ctx)`), or a linked
/// second device is refused for an attestation its own account holds.
fn require_attested(ctx: &ReducerContext, id: Identity) -> Result<(), String> {
    if !attestation_enforced(ctx) {
        return Ok(());
    }
    let fresh = ctx.db.human_attestation2().identity().find(id)
        .is_some_and(|a| attestation_fresh(a.expires_at, ctx.timestamp));
    if fresh {
        return Ok(());
    }
    Err(ERR_HUMAN_CHECK.to_string())
}

/// End `id`'s browser check now, so its next gated action asks for a new one. A missing row
/// is left missing: there is nothing to end.
pub(crate) fn expire_attestation(ctx: &ReducerContext, id: Identity) {
    if let Some(a) = ctx.db.human_attestation2().identity().find(id) {
        ctx.db.human_attestation2().identity().update(HumanAttestation { expires_at: ctx.timestamp, ..a });
    }
}

/// Pure so the expiry boundary is testable without a `ReducerContext`.
/// Strictly-in-the-future, matching how `require_feature` reads `FeatureSubscription`.
fn attestation_fresh(expires_at: Timestamp, now: Timestamp) -> bool {
    expires_at > now
}

/// The full gate for a human-initiated action: prove a recent browser check, then spend a
/// token from the action budget.
///
/// The two halves fail differently, on purpose. A missing browser check returns `Err`, so
/// the client sees `human_human_check_required`, re-solves and retries — a silent no-op
/// there would look like the game ignoring the input. An exhausted budget still returns
/// `Ok(false)` and the caller still commits, for the rollback reason `allow_action`
/// documents at length.
///
/// The attestation check comes first so that a call refused for a missing check does not
/// also burn a budget token.
///
/// Same call-site rule as `allow_action`: use this from the `#[reducer]` entry point and
/// NEVER from a shared `*_as` helper, or `run_command` batches and the automation
/// schedulers would be gated per body.
fn allow_player_action(ctx: &ReducerContext, actor: Identity) -> Result<bool, String> {
    require_not_banned(ctx, actor)?;
    require_attested(ctx, actor)?;
    Ok(allow_action(ctx, actor))
}

/// Emits a `#[reducer]` entry point with the standard player-action gate: resolve the
/// acting identity, run `allow_player_action` (attestation + rate budget), and forward
/// to `$inner` with `sender` prepended. This is the shape shared by every player-facing
/// reducer that has a `*_as` sibling — see the `_as` functions' own doc comments for why
/// the gate belongs at this boundary and never one level deeper (the Command Center's
/// slices, its scheduled continuations, and the bulk reducers all reach the world
/// through the `_as` helpers directly, so a gate down there would cap a whole batch at
/// `ACTION_BUDGET_MAX` bodies).
macro_rules! player_reducer {
    ($(#[$meta:meta])* pub fn $name:ident($($param:ident : $ty:ty),* $(,)?) => $inner:ident) => {
        $(#[$meta])*
        #[reducer]
        pub fn $name(ctx: &ReducerContext, $($param: $ty),*) -> Result<(), String> {
            let sender = acting_identity(ctx);
            if !allow_player_action(ctx, sender)? { return Ok(()); }
            $inner(ctx, sender, $($param),*)
        }
    };
}

/// `player_reducer!` for a manual send: after the standard gate, a send below the
/// small-send threshold of `kind` that creates a new swarm uses one point of the small-swarm
/// allowance (`rate_bucket::single_send_charge`). `count` names the parameter holding the
/// payload. For a planet source, `merge_from` / `merge_into` name the source and the
/// `mergeable_swarm` target tuple, so a send that joins a swarm in flight stays free, as it
/// does in `launch_swarm_bulk`; sun and base swarms never merge and leave them out.
///
/// A send held back returns `Ok(())`, not `Err`: an `Err` would roll back the action-gate
/// token it spent, and a script hammering a used-up allowance must still pay for its calls.
/// The client reads the same allowance and says so before sending.
///
/// The Command Center, the bulk reducers and relay firings reach the same `*_as` helper
/// directly and do their own charging (or none, for relays).
macro_rules! send_reducer {
    (
        kind = $kind:expr, count = $count:ident, merge_from = $from:ident, merge_into = $into:expr;
        $(#[$meta:meta])* pub fn $name:ident($($param:ident : $ty:ty),* $(,)?) => $inner:ident
    ) => {
        $(#[$meta])*
        #[reducer]
        pub fn $name(ctx: &ReducerContext, $($param: $ty),*) -> Result<(), String> {
            let sender = acting_identity(ctx);
            if !allow_player_action(ctx, sender)? { return Ok(()); }
            let small = rate_bucket::is_small_send($kind, $count);
            let merges = small && command::planet_send_merges(ctx, sender, $from, $into);
            send_reducer!(@charged ctx, sender, small, merges, $inner($($param),*))
        }
    };
    (
        kind = $kind:expr, count = $count:ident;
        $(#[$meta:meta])* pub fn $name:ident($($param:ident : $ty:ty),* $(,)?) => $inner:ident
    ) => {
        $(#[$meta])*
        #[reducer]
        pub fn $name(ctx: &ReducerContext, $($param: $ty),*) -> Result<(), String> {
            let sender = acting_identity(ctx);
            if !allow_player_action(ctx, sender)? { return Ok(()); }
            let small = rate_bucket::is_small_send($kind, $count);
            send_reducer!(@charged ctx, sender, small, false, $inner($($param),*))
        }
    };
    (@charged $ctx:ident, $sender:ident, $small:ident, $merges:expr, $inner:ident($($arg:ident),*)) => {{
        let left = if $small { rate_bucket::small_swarms_left($ctx, $sender) } else { 0 };
        match rate_bucket::single_send_charge($small, $merges, left) {
            None => {
                log::info!("{}: held back a small send (small-swarm allowance)", $sender.to_hex());
                rate_bucket::record_held_send($ctx, $sender);
                Ok(())
            }
            Some(charged) => {
                $inner($ctx, $sender, $($arg),*)?;
                if charged { rate_bucket::spend_small_swarms($ctx, $sender, 1); }
                Ok(())
            }
        }
    }};
}

/// The `allow_action`-only counterpart of `player_reducer!`, for the handful of
/// reducers that skip attestation — clearing an automation costs the world nothing to
/// abuse, so it only pays the rate budget.
macro_rules! rate_limited_reducer {
    ($(#[$meta:meta])* pub fn $name:ident($($param:ident : $ty:ty),* $(,)?) => $inner:ident) => {
        $(#[$meta])*
        #[reducer]
        pub fn $name(ctx: &ReducerContext, $($param: $ty),*) -> Result<(), String> {
            let sender = acting_identity(ctx);
            if !allow_action(ctx, sender) { return Ok(()); }
            $inner(ctx, sender, $($param),*)
        }
    };
}

/// Clamp a caller-proposed TTL into the range the module is willing to honour.
/// Emotes: a glyph a player pins on one of their own bodies for a few minutes. Declared
/// here rather than with the other modules near the top because it uses
/// `player_reducer!` and `rate_limited_reducer!`, and a `macro_rules!` macro is only in
/// scope textually below its definition.
mod emote;
#[allow(unused_imports)]
use emote::*;
/// Body names. Declared here for the same reason as `emote`: it uses `player_reducer!`.
mod body_name;
#[allow(unused_imports)]
use body_name::*;
/// Starred bodies. Declared after `body_name`, whose `NamedBody` it uses.
mod body_star;
#[allow(unused_imports)]
use body_star::*;
/// Clan markers. Declared here for the same reason as `emote`.
mod clan_marker;
#[allow(unused_imports)]
use clan_marker::*;
/// Non-aggression pacts between clans. Declared here for the same reason as `emote`.
mod nap;
#[allow(unused_imports)]
use nap::*;
/// The research queue, a Command Center perk: tech levels lined up and bought as energy
/// comes in. Declared here with the others that sit below the reducer macros.
mod research_queue;
#[allow(unused_imports)]
use research_queue::*;

// Rate budget only, no attestation: a skip changes nothing in the world, it only records
// quests as done and gives up their rewards.
rate_limited_reducer!(pub fn skip_tutorial() => skip_tutorial_as);

/// Pure, so the clamp is testable directly.
fn clamp_attestation_ttl(ttl_ms: u64) -> u64 {
    ttl_ms.clamp(ATTESTATION_TTL_MIN_MS, ATTESTATION_TTL_MAX_MS)
}

/// Discard a device's guest account when it logs into an existing account, moving its
/// credits to `into` (the account being logged into).
///
/// A guest holds throwaway world state and no cosmetics, but since meteorites pay guests
/// (`process_meteorite_expiry`) it CAN hold credits — the one thing here worth real
/// money, and the one thing a player would notice vanishing. Sweeping it into `into` is
/// what keeps this operation lossless; the transfer lives in this function rather than at
/// the call site so it cannot be forgotten. The device's guest-fingerprint mapping follows
/// the credits for the same reason: the device now belongs to `into`. Everything else —
/// world assets, clan membership/leadership, pending invites, private account rows — is
/// released or deleted so no orphaned references to `identity` remain.
fn discard_guest_account(ctx: &ReducerContext, identity: Identity, into: Identity) {
    // Move any credits earned as a guest before the private row is deleted below.
    if identity != into {
        let carried = effective_private(ctx, identity).map_or(0, |pp| pp.credits);
        if carried > 0 {
            add_credits(ctx, into, carried);
            log::info!(
                "discard_guest_account: carried {} credits from {} to {}",
                carried, identity.to_hex().to_string(), into.to_hex().to_string()
            );
        }
    }

    // Move completed quests to `into` rather than deleting them. The guest's credits went
    // across above, so a quest deleted here would be re-earned and paid a second time the
    // next time `evaluate_quests` runs. Kinds `into` already holds are dropped instead.
    if identity != into {
        let quest_rows: Vec<(u64, u8)> = ctx.db.player_quest2().player_id().filter(identity)
            .map(|q| (q.quest_row_id, q.quest_kind))
            .collect();
        let target_kinds = completed_quest_kinds(ctx, into);
        for (row_id, kind) in quest_rows {
            match ctx.db.player_quest2().quest_row_id().find(row_id) {
                Some(q) if !target_kinds.contains(&kind) => {
                    ctx.db.player_quest2().quest_row_id().update(PlayerQuest { player_id: into, ..q });
                }
                _ => {
                    ctx.db.player_quest2().quest_row_id().delete(row_id);
                }
            }
        }
    }

    // Hand this account's invites to `into`, for the same reason the credits move: it is
    // the same human, and a link they shared as a guest keeps paying them.
    //
    // Re-pointing can produce a self-referral — A invites B, then A logs into B's account
    // — so drop those rows rather than create one. Every other referral invariant assumes
    // `referrer != invitee`.
    let as_referrer: Vec<Referral> = ctx.db.referral2().referrer().filter(identity).collect();
    for r in as_referrer {
        if r.invitee == into {
            ctx.db.referral2().invitee().delete(r.invitee);
        } else {
            ctx.db.referral2().invitee().update(Referral { referrer: into, ..r });
        }
    }

    // Hand held comets to `into` too, so they still pay the same human when they expire
    // (`process_meteorite_expiry_v2`) instead of being released with the planets below.
    if identity != into {
        let comets: Vec<Meteorite> = ctx.db.meteorite2().owner_key().filter(identity).collect();
        for comet in comets {
            put_meteorite(ctx, Meteorite { owner_id: Some(into), ..comet });
        }
    }

    // Everything worth keeping has moved to `into`; the rest goes.
    purge_player_rows(ctx, identity);
}

/// Delete an account's whole row family: world assets are released, then every row keyed
/// to `identity` is removed, so nothing is left behind that only costs memory.
///
/// Callers own what must survive the account. `discard_guest_account` moves credits,
/// quests and the invites it issued to the account being logged into first;
/// `purge_decayed_guest` only reaches here for a guest holding neither credits nor
/// invites. Rows where `identity` is a referrer are therefore not touched here, and
/// neither are `identity_link` rows, which the login path re-points itself.
fn purge_player_rows(ctx: &ReducerContext, identity: Identity) {
    // Release world assets (planets, swarms, suns, automations).
    release_player_assets(ctx, identity);

    // Clean up clan membership / leadership.
    leave_clan_rows(ctx, identity);

    // Remove any invites addressed to or sent by this identity.
    let invites: Vec<u64> = ctx.db.clan_invite2().iter()
        .filter(|inv| inv.to_player == identity || inv.from_player == identity)
        .map(|inv| inv.invite_id)
        .collect();
    for id in invites {
        ctx.db.clan_invite2().invite_id().delete(id);
    }

    // Remove private account rows for this device identity. `log_preference` is keyed by
    // identity like the other two and is never rewritten once set, so a row left here
    // would outlive its player forever, and a later account that somehow reused the
    // identity would inherit its mutes.
    ctx.db.player_email2().identity().delete(identity);
    ctx.db.pending_verification().identity().delete(identity);
    ctx.db.log_preference().identity().delete(identity);
    delete_player_body_stars(ctx, identity);

    // Saved Command Center queries, for the same reason: they are keyed to an identity
    // that no longer has a player behind it.
    let stale_presets: Vec<u64> = ctx.db.command_preset().owner_id().filter(identity)
        .map(|p| p.preset_id)
        .collect();
    for id in stale_presets {
        command::clear_preset_schedule(ctx, id);
        ctx.db.command_preset().preset_id().delete(id);
    }
    clear_research_queue_of(ctx, identity);

    // The guest's fingerprint rows go with it. `into` is a verified account, and verified
    // accounts hold no fingerprint (see `record_guest_fingerprint`), so the rows are
    // dropped rather than re-pointed. The device is free afterwards: without its token it
    // gets a guest, and logging in from the panel brings it back here.
    forget_guest_fingerprints(ctx, identity);

    // Remove this player's individual tech upgrades, and the mirror row derived from them.
    let player_upgrades: Vec<u64> = ctx.db.player_upgrade().player_id().filter(identity)
        .map(|u| u.upgrade_id)
        .collect();
    for id in player_upgrades {
        ctx.db.player_upgrade().upgrade_id().delete(id);
    }
    ctx.db.player_tech().player_id().delete(identity);

    // Remove any cosmetic unlocks. A guest cannot own any (purchases require a
    // verified account), so this is normally a no-op — kept so a row can never be
    // orphaned against the deleted player.
    let player_unlocks: Vec<u64> = ctx.db.player_unlock().player_id().filter(identity)
        .map(|u| u.unlock_id)
        .collect();
    for id in player_unlocks {
        ctx.db.player_unlock().unlock_id().delete(id);
    }

    // Quests `discard_guest_account` did not move to another account are deleted.
    let quest_rows: Vec<u64> = ctx.db.player_quest2().player_id().filter(identity)
        .map(|q| q.quest_row_id)
        .collect();
    for id in quest_rows {
        ctx.db.player_quest2().quest_row_id().delete(id);
    }

    // Remove this identity's push subscriptions so no orphaned rows remain pointing at it.
    let push_subs: Vec<u64> = ctx.db.push_subscription().identity().filter(identity)
        .map(|s| s.sub_id)
        .collect();
    for id in push_subs {
        ctx.db.push_subscription().sub_id().delete(id);
    }

    // Void an unpaid invite naming this identity as the *invitee*. Somebody who owns
    // another account was not a new player, so it must not pay out. A paid row is kept:
    // deleting it would make the payout re-triggerable if the row were ever recreated.
    if let Some(r) = ctx.db.referral2().invitee().find(identity) {
        if !r.paid {
            ctx.db.referral2().invitee().delete(identity);
        }
    }

    // A code issued to this identity dies with it. Any link already shared stops
    // resolving, which is correct — the account behind it is gone.
    let codes: Vec<String> = ctx.db.referral_code2().identity().filter(identity)
        .map(|c| c.code)
        .collect();
    for code in codes {
        ctx.db.referral_code2().code().delete(code);
    }

    // The player's log, leaderboard row and paid-feature rows. A log or score row left
    // behind outlives its player forever and still costs memory in every snapshot, and an
    // expired feature or boost row means nothing without the player it was bought for.
    let logs: Vec<u64> = ctx.db.game_log2().player_id().filter(identity)
        .map(|l| l.log_id)
        .collect();
    for id in logs {
        ctx.db.game_log2().log_id().delete(id);
    }
    ctx.db.player_score().identity().delete(identity);
    let features: Vec<u64> = ctx.db.feature_subscription().player_id().filter(&identity)
        .map(|f| f.subscription_id)
        .collect();
    for id in features {
        ctx.db.feature_subscription().subscription_id().delete(id);
    }
    let boosts: Vec<u64> = ctx.db.player_boost().player_id().filter(&identity)
        .map(|b| b.boost_id)
        .collect();
    for id in boosts {
        ctx.db.player_boost().boost_id().delete(id);
    }
    // The action meter is abuse bookkeeping that must survive anything the player can
    // trigger themselves (see `PlayerActionMeter`), so a row carrying a violation stays.
    // A clean one equals a missing one, a full bucket, and goes with the player.
    if ctx.db.player_action_meter().identity().find(identity).is_some_and(|m| m.violations == 0) {
        ctx.db.player_action_meter().identity().delete(identity);
    }
    // The per-bucket meters follow the same rule.
    let clean_meters: Vec<u64> = ctx.db.player_rate_meter().rate_meter_by_owner_bucket().filter(identity)
        .filter(|m| m.violations == 0)
        .map(|m| m.id)
        .collect();
    for id in clean_meters {
        ctx.db.player_rate_meter().id().delete(id);
    }
    ctx.db.chat_rate().identity().delete(identity);

    // Moderation rows only this player reads or that count against them. Reports they
    // filed about others stay: those concern someone else and expire on their own.
    let warnings: Vec<u64> = ctx.db.mod_warning().target().filter(identity)
        .map(|w| w.warning_id)
        .collect();
    for id in warnings {
        ctx.db.mod_warning().warning_id().delete(id);
    }
    ctx.db.report_quota().reporter().delete(identity);

    // Finally remove the player row and its owner-only companion.
    ctx.db.player().identity().delete(identity);
    ctx.db.player_private().identity().delete(identity);
}

/// Take a player out of their clan, disbanding it if they led it.
fn leave_clan_rows(ctx: &ReducerContext, identity: Identity) {
    if let Some(membership) = ctx.db.clan_member2().player_id().filter(identity).next() {
        let clan_id = membership.clan_id;
        match ctx.db.clan2().clan_id().find(clan_id) {
            Some(clan) if clan.leader == identity => {
                // Disband the clan this identity led.
                clan_ops::disband_clan_rows(ctx, clan_id);
            }
            _ => {
                let footprint = settle_before_alliance_change(ctx, &get_alliance_group(ctx, identity));
                ctx.db.clan_member2().member_id().delete(membership.member_id);
                reschedule_after_alliance_change(ctx, footprint);
            }
        }
    }
}

fn release_player_assets(ctx: &ReducerContext, player_id: Identity) {
    let old_planets: Vec<u64> = owned_planet_ids(ctx, player_id).collect();
    for pid in old_planets {
        if let Some(planet) = ctx.db.planet().planet_id().find(pid) {
            put_planet(ctx, Planet {
                owner_id: None,
                ..planet
            });
        }
    }
    // Bases go neutral rather than being removed. They keep draining (upkeep does not need
    // an owner), and a neutral base at zero is removed once no swarm is flying at it, so an
    // abandoned one clears its own cell without anyone having to sweep it; a dormant one
    // goes on the next settle.
    let old_bases: Vec<u64> = ctx.db.base().owner_key().filter(player_id)
        .map(|b| b.base_id)
        .collect();
    for bid in old_bases {
        if let Some(base) = ctx.db.base().base_id().find(bid) {
            put_base(ctx, Base { owner_id: None, ..base });
        }
    }
    // Comets go neutral with their garrison, so one nobody retakes pays nobody.
    let old_comets: Vec<Meteorite> = ctx.db.meteorite2().owner_key().filter(player_id).collect();
    for comet in old_comets {
        put_meteorite(ctx, Meteorite { owner_id: None, ..comet });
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
    // Release suns: set owner_id to None, keeping their probe_count intact.
    let old_suns: Vec<u64> = owned_sun_ids(ctx, player_id).collect();
    for sid in old_suns {
        if let Some(sun) = ctx.db.sun2().sun_id().find(sid) {
            put_sun(ctx, Sun {
                owner_id: None,
                ..sun
            });
        }
    }
    // Release black holes, on the same terms as suns. Combat used to be the only writer
    // of `black_hole.owner_id`, so a black hole held by a player who was then discarded
    // (`discard_guest_account`) or decayed (`process_guest_decay`) stayed owned by an
    // identity with no `player` row: it drew in no colour, reported "Unknown" as its
    // holder, and could never be collapsed by anyone, because only its owner may collapse
    // it. Nothing but a fresh conquest could free it.
    //
    // The garrison is kept too, for the reason it is on a sun: a released body keeps the
    // probes it already has, so a player abandoning a black hole doesn't hand the next
    // conqueror an empty shell.
    let old_black_holes: Vec<u64> = ctx.db.black_hole().iter()
        .filter(|b| b.owner_id == Some(player_id))
        .map(|b| b.galaxy_id)
        .collect();
    for gid in old_black_holes {
        if let Some(bh) = ctx.db.black_hole().galaxy_id().find(gid) {
            put_black_hole(ctx, BlackHole {
                owner_id: None,
                ..bh
            });
        }
    }
    // The player no longer owns any planets or suns; refresh both cached counts so they
    // don't stay frozen at the pre-release value (otherwise the win condition and the
    // "owned planets"/"owned suns" totals over-count released/respawned players).
    //
    // `recount_planets` belongs here for the same reason `recount_suns` always did. Without
    // it a voluntary `restart_player` left `planet_count` reading its pre-restart value
    // while the planet rows themselves were already neutral — the only place the cached
    // count and the ownership tables disagreed.
    recount_planets(ctx, player_id);
    recount_suns(ctx, player_id);
    // Delete sun swarms owned by the player
    let old_sun_swarms: Vec<u64> = ctx.db.sun_swarm2().owner_id().filter(player_id)
        .map(|s| s.swarm_id)
        .collect();
    for sid in old_sun_swarms {
        ctx.db.sun_swarm2().swarm_id().delete(sid);
    }
    // Delete sun attack automations owned by the player
    let old_sun_attacks: Vec<u64> = ctx.db.sun_attack_automation().owner_id().filter(player_id)
        .map(|a| a.source_sun_id)
        .collect();
    for id in old_sun_attacks {
        ctx.db.sun_attack_automation().source_sun_id().delete(id);
    }
    // And their base relays. Their bases went neutral above (if this path releases them),
    // which already took each relay down in `put_base`; this catches any left over.
    let old_base_relays: Vec<u64> = ctx.db.base_relay_automation().owner_id().filter(player_id)
        .map(|a| a.source_base_id)
        .collect();
    for id in old_base_relays {
        drop_base_relay(ctx, id);
    }
}

/// Spawn a new guest player. Called explicitly by the client when the user
/// chooses to play as a guest from the landing screen.
/// Pure core of `galaxy_owned_fraction`: the share of a galaxy that is claimed, with each
/// body weighted by what it costs to take (`PLANET_CLAIM_WEIGHT` and friends). A galaxy with
/// nothing in it → 0.0.
///
/// Weighting rather than counting heads is what makes the number mean "how much of this
/// galaxy is really held". Planets are numerous and cheap, the black hole is singular and
/// expensive; counting them one for one let a galaxy whose every sun and its core had fallen
/// still read as untouched. Everything downstream — the border toll, and through
/// GALAXY_OCCUPANCY_FULL the spawn placement — moves with it.
///
/// The weights multiply in u64. A galaxy tops out near 122'250 weighted points, so nothing
/// here is near an overflow.
fn owned_fraction_of(
    owned_planets: u64, total_planets: u64,
    owned_suns: u64, total_suns: u64,
    owned_holes: u64, total_holes: u64,
) -> f64 {
    let weigh = |planets: u64, suns: u64, holes: u64| {
        planets * PLANET_CLAIM_WEIGHT + suns * SUN_CLAIM_WEIGHT + holes * BLACK_HOLE_CLAIM_WEIGHT
    };
    let total = weigh(total_planets, total_suns, total_holes);
    if total == 0 {
        return 0.0;
    }
    weigh(owned_planets, owned_suns, owned_holes) as f64 / total as f64
}

/// Weighted fraction of a galaxy that is owned by some player (0.0 = everything neutral,
/// 1.0 = fully claimed), counting planets, suns and the black hole. Empty galaxy → 0.0.
fn galaxy_owned_fraction(ctx: &ReducerContext, galaxy_id: u64) -> f64 {
    // Comets are not capacity and never were; they used to need excluding here because they
    // were planet rows. Their own table means this walk cannot see one.
    let mut total_planets = 0u64;
    let mut owned_planets = 0u64;
    for p in ctx.db.planet().galaxy_id().filter(galaxy_id) {
        total_planets += 1;
        if p.owner_id.is_some() { owned_planets += 1; }
    }
    let mut total_suns = 0u64;
    let mut owned_suns = 0u64;
    for s in ctx.db.sun2().galaxy_id().filter(galaxy_id) {
        total_suns += 1;
        if s.owner_id.is_some() { owned_suns += 1; }
    }
    // Exactly one per galaxy, keyed by galaxy_id, so this is a primary-key lookup rather
    // than a scan. `None` only during generation, before `create_galaxy` has inserted it.
    let (total_holes, owned_holes) = match ctx.db.black_hole().galaxy_id().find(galaxy_id) {
        Some(bh) => (1, if bh.owner_id.is_some() { 1 } else { 0 }),
        None => (0, 0),
    };
    owned_fraction_of(
        owned_planets, total_planets,
        owned_suns, total_suns,
        owned_holes, total_holes,
    )
}

/// Whether a ready galaxy will take a spawn.
///
/// A galaxy accepts new players for exactly as long as no outsider can reach it: the test is
/// `== UNREACHABLE_LOSS_PCT` rather than a threshold, because that is the precise value
/// `border_toll` refuses a crossing at. So nobody is ever placed in a galaxy that is already
/// invadable at some fraction of full strength, and a galaxy created open (born at 0) is
/// never a spawn target at any age.
///
/// Complement of `is_free_open_galaxy` on the toll, so every ready galaxy is exactly one of
/// "shelters spawns" and "can be invaded".
fn accepts_spawns(cross_loss_pct: u32) -> bool {
    cross_loss_pct == UNREACHABLE_LOSS_PCT
}

/// Whether a ready galaxy is the free, unprotected galaxy the world must always have: one an
/// outsider can reach whose core nobody has taken yet.
///
/// Takes the black hole's owner rather than a claimed fraction. It used to compare
/// `owned_fraction_of` against the same cap spawning used, but that was a boolean wearing a
/// threshold: at these weights every planet and every sun of a galaxy together come to 0.182,
/// so nothing except the black hole could ever carry the fraction past 0.5, and the comparison
/// had exactly one decisive input. Reading it directly says what the rule is, and costs a
/// primary-key lookup where the fraction walked every planet and sun in the disk.
fn is_free_open_galaxy(cross_loss_pct: u32, core_taken: bool) -> bool {
    cross_loss_pct < UNREACHABLE_LOSS_PCT && !core_taken
}

/// Whether somebody owns `galaxy_id`'s black hole — the one body that decides whether a galaxy
/// has been won.
///
/// A galaxy with no black hole row reads as untaken. That is unreachable for the ready
/// galaxies this is asked about (`create_galaxy` inserts the hole before generation even
/// starts, and `ready` is only set once the disk is finished), and treating a coreless galaxy
/// as still winnable is the harmless direction if it ever stops being unreachable.
fn black_hole_taken(ctx: &ReducerContext, galaxy_id: u64) -> bool {
    ctx.db.black_hole().galaxy_id().find(galaxy_id)
        .is_some_and(|bh| bh.owner_id.is_some())
}

/// Ready galaxies that accept spawns and are still under `GALAXY_OCCUPANCY_FULL`, ordered by
/// owned-fraction ascending (emptiest first) so joining players fill the readiest galaxy
/// first.
fn spawnable_galaxies_by_room(ctx: &ReducerContext) -> Vec<u64> {
    spawnable_ordered(&spawn_galaxy_fractions(ctx))
}

/// `(galaxy_id, cross_loss_pct)` for every ready galaxy, in `galaxy().iter()` order. Two
/// columns off the row; no disk is walked. This is how the maintenance tick sorts galaxies
/// into the two kinds before paying for anything.
fn ready_galaxy_tolls(ctx: &ReducerContext) -> Vec<(u64, u32)> {
    ctx.db.galaxy().iter()
        .filter(|g| g.ready)
        .map(|g| (g.galaxy_id, g.cross_loss_pct))
        .collect()
}

/// `(galaxy_id, owned_fraction)` for every ready galaxy that accepts spawns, in
/// `galaxy().iter()` order — the one input both the spawnable ordering and the prep threshold
/// are derived from, so the walk is paid for once.
///
/// Deliberately walks ONLY the galaxies that can still take a spawn. Nothing reads the owned
/// fraction of a galaxy whose shield has lapsed except `free_open_galaxy_exists`, which does
/// its own short-circuiting walk over exactly the galaxies this one skips, and walking a disk
/// is the most expensive thing the maintenance tick does.
fn spawn_galaxy_fractions(ctx: &ReducerContext) -> Vec<(u64, f64)> {
    ready_galaxy_tolls(ctx).into_iter()
        .filter(|(_, pct)| accepts_spawns(*pct))
        .map(|(galaxy_id, _)| (galaxy_id, galaxy_owned_fraction(ctx, galaxy_id)))
        .collect()
}

/// Whether the world still has a free galaxy an outsider can reach.
///
/// Short-circuits on the first one, so the common case is a single disk walk: in a settled
/// world the oldest galaxy is both reachable and far from full, and it is the first thing
/// `galaxy().iter()` yields.
fn free_open_galaxy_exists(ctx: &ReducerContext) -> bool {
    ready_galaxy_tolls(ctx).into_iter()
        .filter(|(_, pct)| !accepts_spawns(*pct))
        .any(|(galaxy_id, pct)| is_free_open_galaxy(pct, black_hole_taken(ctx, galaxy_id)))
}

/// Pure core of `spawnable_galaxies_by_room`: drop the galaxies at or over capacity, then
/// order the rest emptiest first.
///
/// The sort is stable, so galaxies tied on occupancy keep the order they came in — the order
/// `galaxy().iter()` yields. `resolve_spawn` takes the first entry with ring room, so an
/// unstable sort would shuffle joining players between equally empty galaxies for no reason.
fn spawnable_ordered(fracs: &[(u64, f64)]) -> Vec<u64> {
    let mut ready: Vec<(u64, f64)> = fracs.iter()
        .copied()
        .filter(|(_, frac)| *frac < GALAXY_OCCUPANCY_FULL)
        .collect();
    ready.sort_by(|a, b| a.1.partial_cmp(&b.1).unwrap_or(std::cmp::Ordering::Equal));
    ready.into_iter().map(|(id, _)| id).collect()
}

/// Owned fraction of the emptiest ready galaxy, or `None` when none is ready.
fn readiest_fraction(fracs: &[f64]) -> Option<f64> {
    fracs.iter().fold(None, |acc: Option<f64>, f| Some(acc.map_or(*f, |a: f64| a.min(*f))))
}

/// Whether the world should provision a fresh galaxy: when there are none, when the emptiest
/// is filling past the prep threshold (so a spawnable galaxy is ready before the current one
/// fills up), or when no existing ring can currently take a spawn.
///
/// `spawn_available` is a closure, not a bool, because answering it means searching galaxies
/// for a clear ring planet — the most expensive thing the maintenance tick does. Past the prep
/// threshold the answer cannot change the outcome, and `||` short-circuits, so it is never
/// computed there.
fn needs_new_galaxy(readiest: Option<f64>, spawn_available: impl FnOnce() -> bool) -> bool {
    match readiest {
        None => true,
        Some(frac) => frac >= GALAXY_PREP_THRESHOLD || !spawn_available(),
    }
}

/// Which kind of galaxy, if any, the world is short of.
///
/// Two standing invariants: somewhere for a joining player to spawn, and one free galaxy an
/// outsider can reach so an established player always has something to attack. The second is
/// usually met by an ordinary galaxy whose shield has lapsed; only when every free galaxy is
/// still sheltering spawns does the world have to create one open (`GalaxyKind::Open`).
///
/// The spawn side wins when both are missing, and the ordering is not arbitrary: only one
/// galaxy generates at a time, and a world with nothing accepting spawns turns every join
/// into the client's retry loop (GUEST_MAX_RETRIES x GUEST_RETRY_MS, ~80 s, see
/// client/src/App.tsx) and parks new players on the landing screen. A missing attack target
/// costs an established player one maintenance tick.
///
/// Both probes are closures for the same reason `needs_new_galaxy`'s already is: each walks
/// disks, and neither answer can change the outcome once the branch above it has decided.
fn galaxy_need(
    readiest: Option<f64>,
    spawn_available: impl FnOnce() -> bool,
    open_available: impl FnOnce() -> bool,
) -> Option<GalaxyKind> {
    if needs_new_galaxy(readiest, spawn_available) {
        return Some(GalaxyKind::Protected);
    }
    if !open_available() {
        return Some(GalaxyKind::Open);
    }
    None
}

/// Resolve both the galaxy and the home position a joining player should spawn at: the
/// emptiest under-capacity galaxy that still shelters spawns (`accepts_spawns`) and has a
/// clear planet inside its spawn ring, and a random such planet within it. A galaxy an
/// outsider can already reach is never offered, so a new or restarting player always lands
/// somewhere no swarm from another galaxy can follow them into yet. Because spawns are
/// confined to the ring (see
/// `find_spawn_planet`), a galaxy whose ring is saturated is skipped even if it is under
/// capacity. When no galaxy can currently accept a ring spawn, signal the caller to retry —
/// a fresh galaxy is provisioned out of band by `process_galaxy_maintenance` (which commits;
/// creating one here would be rolled back with the erroring reducer).
fn resolve_spawn(ctx: &ReducerContext) -> Result<(u64, Vec2), String> {
    for galaxy_id in spawnable_galaxies_by_room(ctx) {
        if let Some(pos) = find_spawn_planet(ctx, galaxy_id) {
            return Ok((galaxy_id, pos));
        }
    }
    Err("The world is being generated — try again in a moment".to_string())
}

/// Apply what every unstable black hole's instability owes since the last tick, and destroy
/// one galaxy whose garrison has run out.
///
/// A galaxy's black hole turns unstable `BLACK_HOLE_INSTABILITY_MS` after it was created and
/// then eats its own megaprobes on an accelerating curve (`megaprobes_consumed_by`). Reaching
/// 0 removes the galaxy through `destroy_galaxy`, so nobody is paid — a galaxy is either won
/// or lost to the clock, and this is the losing path. A black hole nobody ever garrisoned is
/// already at 0, so it takes this branch on its first unstable tick, which is what gives an
/// unclaimed galaxy a lifespan of exactly `BLACK_HOLE_INSTABILITY_MS`.
///
/// AT MOST ONE galaxy is destroyed per tick, mirroring the one-galaxy-at-a-time rule in
/// `process_galaxy_maintenance` below and for the same reason: a removal walks and deletes
/// every planet and sun in the disk, and `migrate_legacy_galaxy_creation_dates` deliberately
/// puts every pre-dating galaxy on one clock, so a synchronised wave has to drain across
/// ticks rather than land in a single transaction. The rest keep their place in the queue and
/// go on the following ticks; nothing about them changes while they wait, since a garrison
/// that has already run out cannot run out further.
fn consume_unstable_black_holes(ctx: &ReducerContext) {
    // Snapshot before mutating: never write a table while iterating it.
    let galaxies: Vec<(u64, Timestamp)> = ctx.db.galaxy().iter()
        .filter(|g| g.ready)
        .map(|g| (g.galaxy_id, g.created_at))
        .collect();
    let now_ms = timestamp_ms(ctx.timestamp);

    let mut doomed: Option<u64> = None;
    for (galaxy_id, created_at) in galaxies {
        let age_ms = now_ms.saturating_sub(timestamp_ms(created_at));
        if !black_hole_is_unstable(age_ms) {
            continue;
        }
        let Some(bh) = ctx.db.black_hole().galaxy_id().find(galaxy_id) else { continue };
        let ms_unstable = age_ms - BLACK_HOLE_INSTABILITY_MS;
        let owed = megaprobes_consumed_by(ms_unstable);
        let delta = black_hole_consumption_delta(bh.consumed_megaprobes, owed);

        if delta >= bh.probes() as u64 {
            // The garrison is spent. Take the first such galaxy and leave the rest queued.
            if doomed.is_none() {
                doomed = Some(galaxy_id);
            }
            continue;
        }

        // Nothing owed since the last look, so the update below would write the row back
        // exactly as it stands. Cannot swallow the warning that follows:
        // `should_warn_unstable` wants `owed > 0` against nothing consumed yet, which is a
        // non-zero delta by construction.
        if delta == 0 {
            continue;
        }

        let remaining = bh.probes() - delta;

        // Warn the owner once, on the tick that first takes a megaprobe off them. They are
        // also the only player who can act on it, and a neutral black hole has nobody to tell.
        if should_warn_unstable(bh.consumed_megaprobes, owed) {
            if let Some(owner) = bh.owner_id {
                // Hours what is left after this tick buys. A snapshot, like every other log
                // row, and the one number that says whether to ship megaprobes today or next
                // week. Computed from the post-tick state so it matches the countdown the
                // black hole's own label will be showing a moment later.
                let hours_left =
                    ms_until_black_hole_collapse(owed, remaining, ms_unstable) / 3_600_000;
                insert_log(
                    ctx, owner, LOG_TYPE_BH_UNSTABLE, bh.position_x, bh.position_y,
                    log_detail("log.blackHoleUnstable", &[&hours_left.to_string()]),
                );
            }
        }

        put_black_hole(ctx, BlackHole {
            consumed_megaprobes: owed,
            ..bh
        }.with_probes(remaining));
    }

    if let Some(galaxy_id) = doomed {
        if let Some(bh) = ctx.db.black_hole().galaxy_id().find(galaxy_id) {
            if let Some(owner) = bh.owner_id {
                insert_log(
                    ctx, owner, LOG_TYPE_BH_COLLAPSED, bh.position_x, bh.position_y,
                    log_detail("log.blackHoleCollapsed", &[]),
                );
            }
        }
        log::info!("galaxy {} collapsed on its own instability, paying nobody", galaxy_id);
        destroy_galaxy(ctx, galaxy_id);
    }
}

/// Bring every ready galaxy's `cross_loss_pct` up to date, and it is the only thing that
/// does in steady state — for both kinds of galaxy. A protected galaxy walks down the age
/// curve; a galaxy created open is held at 0 by `next_border_toll`, which never raises a
/// toll, so this is also what keeps it open for life.
///
/// Only writes rows whose toll actually moved. `galaxy` is public and every connected
/// client subscribes to all of it, so an unconditional update would fan every galaxy row
/// out to the whole world every GALAXY_MAINTENANCE_INTERVAL_MS for a number that changes a
/// few times a day — the same reason `write_planet_count` compares before writing. An open
/// galaxy is already at its floor, so it costs no writes at all after the first tick.
fn refresh_border_tolls(ctx: &ReducerContext) {
    let ready_ids: Vec<u64> = ctx.db.galaxy().iter().filter(|g| g.ready).map(|g| g.galaxy_id).collect();
    for galaxy_id in ready_ids {
        let Some(galaxy) = ctx.db.galaxy().galaxy_id().find(galaxy_id) else { continue };
        let age_ms = timestamp_ms(ctx.timestamp).saturating_sub(timestamp_ms(galaxy.created_at));
        let pct = next_border_toll(age_ms, galaxy.cross_loss_pct);
        if galaxy.cross_loss_pct == pct {
            continue;
        }
        ctx.db.galaxy().galaxy_id().update(Galaxy { cross_loss_pct: pct, ..galaxy });
    }
}

/// Ensure there is always a galaxy players can spawn into, and always one free galaxy an
/// outsider can reach. Galaxy creation lives here — in a reducer that COMMITS — rather than
/// in `resolve_spawn`, whose Err return would roll back the creation. Runs on the schedule
/// set up by `schedule_galaxy_maintenance`.
#[reducer]
pub fn process_base_maintenance(ctx: &ReducerContext, _job: BaseMaintenanceSchedule) {
    if !is_scheduler(ctx, "process_base_maintenance") { return; }
    // This loop PAYS bases, so it is load-bearing for the economy rather than housekeeping.
    //
    // It does not rewrite them. `base` is subscribed whole by every client, and a client
    // already counts the garrison down from the row's anchor (`baseSuperprobesNow`), so a
    // row rewritten once a minute only to move that anchor was a broadcast per supplied
    // base per minute carrying nothing new. The payout ledger is private (`BasePayout`), and
    // the row is written only when the base runs dry, which a client cannot see coming as
    // a change of dormancy and tech radius.
    //
    // Snapshotted first because `settle_base` may delete the row it is looking at.
    let now_ms = timestamp_ms(ctx.timestamp);
    let (dormant, bases): (Vec<Base>, Vec<Base>) = ctx.db.base().iter().partition(base_is_dormant);
    for base in dormant {
        if !base_dormant_expired(timestamp_ms(base.last_update_tick), now_ms) { continue; }
        if let Some(owner_id) = base.owner_id {
            insert_log(
                ctx, owner_id, LOG_TYPE_BASE_EXPIRED,
                base.position_x, base.position_y,
                log_detail("log.baseExpired", &[]),
            );
        }
        discard_base(ctx, base);
    }
    let mut gains: HashMap<Identity, u64> = HashMap::new();
    let mut refining: HashMap<Identity, u32> = HashMap::new();
    let mut open_fits: HashMap<Identity, Fit> = HashMap::new();
    for base in bases {
        let ledger = ctx.db.base_payout().base_id().find(base.base_id);
        let paid_ms = ledger.as_ref().map_or(0, |p| p.paid_through_ms);
        match base_sweep_action(
            base.units(), base.level, timestamp_ms(base.last_update_tick), paid_ms, now_ms,
        ) {
            BaseSweep::Settle => settle_base(ctx, base.base_id),
            BaseSweep::Idle => {}
            BaseSweep::Pay(ticks) => {
                // A neutral base drains and pays nobody, so it has no ledger to move either.
                let Some(owner_id) = base.owner_id else { continue };
                // The same payout `settle_base` computes, with the owner's Refining and open
                // steps memoised across their bases for this sweep.
                let gain = base_payout(
                    Rules::Live,
                    &base,
                    ticks,
                    || *refining.entry(owner_id)
                        .or_insert_with(|| get_player_upgrade_level(ctx, owner_id, TECH_REFINING)),
                    || Some(*open_fits.entry(owner_id).or_insert_with(|| owner_open_fit(ctx, owner_id))),
                );
                *gains.entry(owner_id).or_insert(0) += gain;
                let row = BasePayout { base_id: base.base_id, paid_through_ms: now_ms };
                if ledger.is_some() {
                    ctx.db.base_payout().base_id().update(row);
                } else {
                    ctx.db.base_payout().insert(row);
                }
            }
        }
    }
    // One write per owner rather than per base, as `process_sun_production_v2` does.
    // Sorted so the write order does not depend on `HashMap` iteration order.
    let mut gains: Vec<(Identity, u64)> = gains.into_iter().collect();
    gains.sort_by_key(|(id, _)| *id);
    for (owner_id, gain) in gains {
        pay_energy(ctx, owner_id, gain);
    }
}

/// Energy `ticks` of `base`'s running pay its owner under `rules`: the effective energy
/// step and Refining live, the built step with no Refining before the redesign. The two
/// closures are the owner's Refining level and open steps, read only when the live rules
/// need them.
pub(crate) fn base_payout(
    rules: Rules,
    base: &Base,
    ticks: u64,
    refining: impl FnOnce() -> u32,
    owner_open: impl FnOnce() -> Option<Fit>,
) -> u64 {
    let energy = ticks * base_energy_for(base, fit_under(rules, base, owner_open));
    match rules {
        Rules::Live => refined_energy(energy, refining()),
        Rules::PreRedesign => energy,
    }
}

/// Pure: `energy` a base pays after its owner's Refining adds
/// `TECH_REFINING_PER_LEVEL·level` to it, floored. Not under the combined cap, which covers
/// production rate, attack, defense and speed only.
fn refined_energy(energy: u64, refining_level: u32) -> u64 {
    let bp = (tech_bonus(balance::TECH_REFINING_PER_LEVEL, refining_level) * 10_000.0).round() as u64;
    energy.saturating_mul(bp) / 10_000
}

/// Credit `gain` energy to `owner_id`, both the spendable balance and the lifetime score.
///
/// Mirrors `process_sun_production_v2`, including what it does NOT touch: the `player` row
/// stays put, so a payout does not broadcast a full row to every connected client.
fn pay_energy(ctx: &ReducerContext, owner_id: Identity, gain: u64) {
    if gain == 0 {
        return;
    }
    add_total_energy(ctx, owner_id, gain);
    update_private(ctx, owner_id, |pp| pp.energy += gain);
}

#[reducer]
pub fn process_galaxy_maintenance(ctx: &ReducerContext, _job: GalaxyMaintenanceSchedule) {
    if !is_scheduler(ctx, "process_galaxy_maintenance") { return; }
    // FIRST, ahead of everything below. This can remove a galaxy, and the spawn-room check
    // reaches `galaxy_center`, which falls back to (0, 0) for a galaxy that no longer
    // exists — it would answer the spawn-room question about empty space. Going first also
    // means the "is any galaxy still generating" guard below sees the replacement galaxy
    // that `destroy_galaxy`'s last-one-standing backstop may have just provisioned, so this
    // tick cannot create a second.
    consume_unstable_black_holes(ctx);
    // Ahead of both walks below, because both sort galaxies by `cross_loss_pct`: a galaxy
    // whose shield lapsed on this tick has to already read below UNREACHABLE_LOSS_PCT, or it
    // is counted as a spawn target for one more interval and is missed as an attack target
    // for the same one. Nothing here needs occupancy — the toll is purely a function of age
    // and what the row already carries.
    refresh_border_tolls(ctx);
    // Ahead of the generation bail below, so the lines keep up while a galaxy generates.
    refresh_galaxy_routes(ctx);
    // Only ever generate one galaxy at a time; wait for the in-flight one to finish. Bailing
    // here rather than wrapping the decision keeps the planet walks off a tick that cannot
    // act on them, and it is what stops a second open galaxy being created: the one this
    // tick's predecessor made is still `ready = false`, so it is in neither walk yet.
    if ctx.db.galaxy().iter().any(|g| !g.ready) {
        return;
    }
    // One walk of the planet table over the galaxies that still accept spawns, feeding both
    // the emptiest-fraction check and the spawnable ordering. This runs every
    // GALAXY_MAINTENANCE_INTERVAL_MS whether or not anyone is online, so it is worth not
    // doing twice.
    let fracs = spawn_galaxy_fractions(ctx);
    let readiest = readiest_fraction(&fracs.iter().map(|(_, f)| *f).collect::<Vec<f64>>());
    // At most one galaxy per tick, so a world short of both kinds serves the spawn side now
    // and the attack target on the next tick. Both checks are closures because each walks
    // disks: past the prep threshold we already know a galaxy is needed, and the ring check
    // is by far the most expensive part of this tick — so only ask when the answer can
    // matter. A galaxy that can currently accept a ring spawn means "under capacity AND with
    // a clear planet in its spawn ring": spawns are confined to the ring, so a saturated ring
    // means no room even below the occupancy cap, mirroring what a joining player sees.
    if let Some(kind) = galaxy_need(
        readiest,
        || spawnable_ordered(&fracs).into_iter().any(|id| galaxy_has_spawn_room(ctx, id)),
        || free_open_galaxy_exists(ctx),
    ) {
        create_galaxy(ctx, kind);
    }
}

// ── Galaxy routes ─────────────────────────────────────────────────────────────

/// One line on the galaxy-disk map: at least one swarm of `owner_id`'s, of any tier, is in
/// flight from `from` to `to` at a body `target_owner` holds. Carries no count or tier. An
/// endpoint is a galaxy's centre, or for a base standing in the void the base's own cell, so
/// staging a fleet just outside someone's disk still draws a line.
///
/// Rebuilt by `refresh_galaxy_routes` on the maintenance tick, and written only when a line
/// appears or disappears: however many of one sender's swarms share a route, a client
/// receives one insert when it lights and one delete when it goes dark. Senders sharing a
/// pair of endpoints get a row each; measured on production, that split no route at all.
#[table(accessor = galaxy_route, public)]
pub struct GalaxyRoute {
    #[primary_key]
    #[auto_inc]
    pub route_id: u64,
    pub from_x: i32,
    pub from_y: i32,
    pub to_x: i32,
    pub to_y: i32,
    /// Who sent the swarms. Rows from before the column read `Identity::ZERO`, which no
    /// fleet has, so the first tick after the upgrade deletes them and inserts the real ones.
    #[default(Identity::ZERO)]
    pub owner_id: Identity,
    /// Who holds the bodies they are aimed at when the route was last refreshed, `None` for
    /// neutral. Part of the route's key, so a capture mid-flight swaps the row on the next
    /// tick rather than leaving it stale.
    #[default(None::<Identity>)]
    pub target_owner: Option<Identity>,
}

/// What makes two swarms share a galaxy-disk line: from, to, sender, target holder.
type GalaxyRouteKey = (i32, i32, i32, i32, Identity, Option<Identity>);

/// Pure: the line a swarm draws on the galaxy-disk map, or `None` for a move inside one
/// galaxy. `target_owner` is only called when there is a line, so the tick looks up a
/// target's holder for the few swarms crossing between galaxies and not for the rest.
fn galaxy_route_key(
    centres: &[(i32, i32)], sx: i32, sy: i32, tx: i32, ty: i32, owner: Identity,
    target_owner: impl FnOnce() -> Option<Identity>,
) -> Option<GalaxyRouteKey> {
    galaxy_route_of(centres, sx, sy, tx, ty)
        .map(|(fx, fy, tx, ty)| (fx, fy, tx, ty, owner, target_owner()))
}

/// Who holds the body a planet swarm is aimed at. Exactly one target column is set; a
/// planet is the one with no column of its own to check.
fn swarm_target_owner(ctx: &ReducerContext, s: &Swarm) -> Option<Identity> {
    if s.target_meteorite_id != 0 {
        ctx.db.meteorite2().meteorite_id().find(s.target_meteorite_id).and_then(|m| m.owner_id)
    } else if s.target_base_id != 0 {
        ctx.db.base().base_id().find(s.target_base_id).and_then(|b| b.owner_id)
    } else if s.target_sun_id != 0 {
        ctx.db.sun2().sun_id().find(s.target_sun_id).and_then(|t| t.owner_id)
    } else {
        ctx.db.planet().planet_id().find(s.target_planet_id).and_then(|p| p.owner_id)
    }
}

/// As `swarm_target_owner`, for a sun swarm. A base is checked first, and a black hole is
/// keyed by the galaxy id `target_sun_id` carries when `target_black_hole` is set.
fn sun_swarm_target_owner(ctx: &ReducerContext, s: &SunSwarm) -> Option<Identity> {
    if s.target_base_id != 0 {
        ctx.db.base().base_id().find(s.target_base_id).and_then(|b| b.owner_id)
    } else if s.target_black_hole {
        ctx.db.black_hole().galaxy_id().find(s.target_sun_id).and_then(|b| b.owner_id)
    } else {
        ctx.db.sun2().sun_id().find(s.target_sun_id).and_then(|t| t.owner_id)
    }
}

/// Pure: where a swarm endpoint at `(x, y)` lands on the galaxy-disk map. Inside a disk it
/// snaps to that galaxy's centre; outside every disk, a base in the void, it stays put.
fn route_endpoint(centres: &[(i32, i32)], x: i32, y: i32) -> (i32, i32) {
    centres.iter().copied().find(|&(cx, cy)| disk_contains(cx, cy, x, y)).unwrap_or((x, y))
}

/// Pure: the route a swarm from `(sx, sy)` to `(tx, ty)` draws, or `None` when both ends land
/// on the same point, which is every move inside one galaxy.
fn galaxy_route_of(centres: &[(i32, i32)], sx: i32, sy: i32, tx: i32, ty: i32) -> Option<(i32, i32, i32, i32)> {
    let from = route_endpoint(centres, sx, sy);
    let to = route_endpoint(centres, tx, ty);
    (from != to).then_some((from.0, from.1, to.0, to.1))
}

/// Bring `galaxy_route` in line with the swarms in flight right now. One walk of both swarm
/// tables, then only the difference is written, so a quiet tick writes nothing.
fn refresh_galaxy_routes(ctx: &ReducerContext) {
    // Collected once: the galaxy table holds a handful of rows, so a scan per endpoint is
    // cheaper than any index over it.
    let centres: Vec<(i32, i32)> = ctx.db.galaxy().iter().map(|g| (g.center_x, g.center_y)).collect();
    let mut wanted: HashSet<GalaxyRouteKey> = HashSet::new();
    for s in ctx.db.swarm().iter() {
        wanted.extend(galaxy_route_key(&centres, s.source_x, s.source_y, s.target_x, s.target_y, s.owner_id,
            || swarm_target_owner(ctx, &s)));
    }
    for s in ctx.db.sun_swarm2().iter() {
        wanted.extend(galaxy_route_key(&centres, s.source_x, s.source_y, s.target_x, s.target_y, s.owner_id,
            || sun_swarm_target_owner(ctx, &s)));
    }
    // Snapshot before mutating: never write a table while iterating it.
    let existing: Vec<GalaxyRoute> = ctx.db.galaxy_route().iter().collect();
    for row in existing {
        // `remove` both keeps a live route and marks it as already present.
        if !wanted.remove(&(row.from_x, row.from_y, row.to_x, row.to_y, row.owner_id, row.target_owner)) {
            ctx.db.galaxy_route().route_id().delete(row.route_id);
        }
    }
    for (from_x, from_y, to_x, to_y, owner_id, target_owner) in wanted {
        ctx.db.galaxy_route().insert(GalaxyRoute { route_id: 0, from_x, from_y, to_x, to_y, owner_id, target_owner });
    }
}

// ── Meteorites ────────────────────────────────────────────────────────────────

/// Pure math: an area-uniform point in a disk of `radius`, from two rolls in [0, 1).
/// `u1.sqrt()` is what makes it uniform over AREA — using `u1` directly would pile
/// meteorites into the core, where the garrison is 200-1000 probes and nobody could
/// take them.
fn disk_offset_from_rolls(u1: f64, u2: f64, radius: i32) -> (i32, i32) {
    let r = u1.clamp(0.0, 1.0).sqrt() * radius as f64;
    let theta = u2.clamp(0.0, 1.0) * std::f64::consts::TAU;
    // `round` can land one unit outside the disk at the rim; clamp back so the result
    // always satisfies dx² + dy² <= radius².
    let mut dx = (r * theta.cos()).round() as i32;
    let mut dy = (r * theta.sin()).round() as i32;
    while dx * dx + dy * dy > radius * radius {
        dx -= dx.signum();
        dy -= dy.signum();
    }
    (dx, dy)
}

/// Whether a body already stands on the exact cell (x, y): a planet, a sun, a base, a
/// comet, or a black hole. Every placement path — galaxy generation, galaxy centre
/// selection, comet spawning, base raising, the starter cluster — must answer this the
/// same way, or two bodies end up sharing a cell. A point lookup on each position index,
/// including `black_hole_pos` — every column pair is in the key, so nothing is filtered
/// in Rust.
fn cell_occupied(ctx: &ReducerContext, x: i32, y: i32) -> bool {
    ctx.db.planet().planet_pos().filter((x, y)).next().is_some()
        || ctx.db.sun2().sun_pos().filter((x, y)).next().is_some()
        || ctx.db.base().base_pos().filter((x, y)).next().is_some()
        || ctx.db.meteorite2().meteorite_pos().filter((x, y)).next().is_some()
        || ctx.db.black_hole().black_hole_pos().filter((x, y)).next().is_some()
}

/// The galaxy whose disk contains `(x, y)`, or `None` out in deep space.
///
/// A base belongs to no galaxy, so a base-bound launch has no `galaxy_id` to compare
/// against and `border_toll` would fail closed at 100 on the missing row. This answers the
/// geometric question instead: which disk is the target cell standing in. The galaxy table
/// holds a handful of rows, so the scan is cheaper than the index probe it replaces.
fn galaxy_containing(ctx: &ReducerContext, x: i32, y: i32) -> Option<u64> {
    galaxy_row_containing(ctx, x, y).map(|g| g.galaxy_id)
}

/// The galaxy row whose disk contains `(x, y)`; see `galaxy_containing`.
fn galaxy_row_containing(ctx: &ReducerContext, x: i32, y: i32) -> Option<Galaxy> {
    ctx.db.galaxy().iter().find(|g| disk_contains(g.center_x, g.center_y, x, y))
}

/// Pure: whether `(x, y)` lies on the galaxy disk centred at `(cx, cy)`, rim included.
/// Widened before subtracting, since two i32 coordinates can be further apart than an i32
/// holds, and boxed before squaring, since that distance squared does not fit an i64.
fn disk_contains(cx: i32, cy: i32, x: i32, y: i32) -> bool {
    let r = GALAXY_RADIUS as i64;
    let dx = x as i64 - cx as i64;
    let dy = y as i64 - cy as i64;
    dx.abs() <= r && dy.abs() <= r && dx * dx + dy * dy <= r * r
}

/// Whether a base raised at `raised_at_ms` counts as standing in a galaxy created at
/// `galaxy_created_at_ms`: only if the galaxy already existed when the base went up.
///
/// A base outlives the galaxy it stood in, and a new disk can be generated right over a base
/// standing in the void. Counting such a base as inside the newcomer would let whoever
/// planted it launch at the new galaxy's suns toll-free while its border is still closed to
/// everyone else, which is how galaxy 28915 was raided in its grace period.
fn base_is_native(raised_at_ms: u64, galaxy_created_at_ms: u64) -> bool {
    raised_at_ms >= galaxy_created_at_ms
}

/// The galaxy a base at `(x, y)` raised at `raised_at` counts as standing in, for every
/// border toll a base pays or charges: the disk containing it if the base is native to it
/// (`base_is_native`), otherwise `None`, the void. Never `galaxy_containing` for a base.
fn base_galaxy_at(ctx: &ReducerContext, x: i32, y: i32, raised_at: Timestamp) -> Option<u64> {
    galaxy_row_containing(ctx, x, y)
        .filter(|g| base_is_native(timestamp_ms(raised_at), timestamp_ms(g.created_at)))
        .map(|g| g.galaxy_id)
}

/// `base_galaxy_at` for a base row.
fn base_galaxy(ctx: &ReducerContext, base: &Base) -> Option<u64> {
    base_galaxy_at(ctx, base.position_x, base.position_y, base.raised_at)
}

/// Place one meteorite on a free cell of `galaxy`, alive for `lifetime_ms`, and arm its
/// expiry. Returns the new planet id, or `None` if the galaxy is already at
/// METEORITE_MAX_PER_GALAXY or every sampled cell was taken.
///
/// The body is a plain neutral level-1 planet with the standard garrison for its
/// distance from the core (`initial_neutral_probe_count`) — the same roll galaxy
/// generation uses, which is what makes rim meteorites free money and core ones a fight.
fn try_spawn_meteorite(ctx: &ReducerContext, galaxy: &Galaxy, lifetime_ms: u64) -> Option<u64> {
    if ctx.db.meteorite2().galaxy_id().filter(galaxy.galaxy_id).count() >= METEORITE_MAX_PER_GALAXY {
        return None;
    }
    let (cx, cy) = (galaxy.center_x, galaxy.center_y);
    for _ in 0..METEORITE_PLACEMENT_ATTEMPTS {
        let (dx, dy) = disk_offset_from_rolls(
            ctx.rng().gen_range(0.0..1.0),
            ctx.rng().gen_range(0.0..1.0),
            GALAXY_RADIUS,
        );
        if dx == 0 && dy == 0 {
            continue; // reserved for the black hole
        }
        let (ax, ay) = (cx + dx, cy + dy);
        if cell_occupied(ctx, ax, ay) {
            continue;
        }
        let expires_at = ctx.timestamp + std::time::Duration::from_millis(lifetime_ms);
        let meteorite = insert_meteorite(ctx, Meteorite {
            meteorite_id: 0,
            owner_id: None,
            owner_key: unowned_key(), // `insert_meteorite` derives it from `owner_id` anyway
            galaxy_id: galaxy.galaxy_id,
            position_x: ax,
            position_y: ay,
            // The same roll galaxy generation uses, which is what makes rim comets free
            // money and core ones a fight.
            probe_count: 0,
            probe_count_hi: 0,
            expires_at,
        }.with_probes(initial_neutral_probe_count(ctx, ax, ay, cx, cy)));
        ctx.db.meteorite_expiry_schedule2().insert(MeteoriteExpirySchedule {
            scheduled_id: 0,
            scheduled_at: ScheduleAt::Time(expires_at),
            meteorite_id: meteorite.meteorite_id,
        });
        return Some(meteorite.meteorite_id);
    }
    log::warn!(
        "try_spawn_meteorite: no free cell in galaxy {} after {} attempts",
        galaxy.galaxy_id, METEORITE_PLACEMENT_ATTEMPTS
    );
    None
}

/// Seed one meteorite in every ready galaxy. With a 60 min lifetime and a 15 min interval
/// each galaxy settles at four live meteorites.
#[reducer]
pub fn process_meteorite_spawn(ctx: &ReducerContext, _job: MeteoriteSpawnSchedule) {
    if !is_scheduler(ctx, "process_meteorite_spawn") { return; }
    let galaxies: Vec<Galaxy> = ctx.db.galaxy().iter().filter(|g| g.ready).collect();
    for galaxy in galaxies {
        try_spawn_meteorite(ctx, &galaxy, METEORITE_LIFETIME_MS);
    }
}

/// Materialize a base's drain into its row, pay its owner whatever the sweep has not yet
/// paid, and turn it dormant (owned) or remove it (neutral) if it has run out.
///
/// THE ONLY path allowed to advance a base's `last_update_tick` while it holds super-probes.
/// A drain applied anywhere else is upkeep that never became energy, so every caller that
/// is about to change a base settles it first: arrival, capture, upgrade, gifting. The
/// maintenance sweep does NOT settle a base that is still running, it only pays it
/// (`base_sweep_action`); it settles one that has run dry. The one other writer of the
/// tick is `apply_base_combat`, which restarts the clock when a dormant base is supplied,
/// so the time it stood empty is never charged.
///
/// Moving the anchor clears the base's `BasePayout` row: every tick up to the new anchor is
/// paid here, and the ticks after it are counted afresh from it.
///
/// A neutral base drains like any other but pays nobody, and is removed at zero, which is
/// what clears an abandoned site off its cell instead of leaving it there forever.
fn settle_base(ctx: &ReducerContext, base_id: u64) {
    settle_base_under(ctx, base_id, Rules::Live);
}

/// `settle_base`, paying the unpaid ticks under `rules`. Only `migrate_tech_tree_reset`
/// passes `Rules::PreRedesign`, to pay a backlog earned before the gates existed.
fn settle_base_under(ctx: &ReducerContext, base_id: u64, rules: Rules) {
    let Some(base) = ctx.db.base().base_id().find(base_id) else { return };
    if base_is_dormant(&base) {
        return; // burns nothing, pays nothing; nothing to write
    }
    let now_ms = timestamp_ms(ctx.timestamp);
    let tick_ms = timestamp_ms(base.last_update_tick);
    let elapsed = now_ms.saturating_sub(tick_ms);

    let (remaining, ticks_run, consumed_ms) = base_drain_settled(
        base.units(),
        base_upkeep_per_tick(base.level),
        elapsed,
        PROBE_PRODUCTION_INTERVAL_MS,
    );
    if ticks_run == 0 && remaining > 0 {
        return; // nothing whole elapsed; leave the tick where it is
    }
    // Falling through with ticks_run == 0 means the garrison was ALREADY zero (a neutral base
    // here, since a dormant one returned above) or too small to buy one tick.

    // Only the ticks the sweep has not paid yet: `ticks_run` counts from the anchor, and the
    // ledger may already cover some of them.
    let ledger = ctx.db.base_payout().base_id().find(base_id);
    let paid_ms = ledger.as_ref().map_or(0, |p| p.paid_through_ms);
    if let Some(owner_id) = base.owner_id {
        let ticks = base_ticks_owed(base.units(), base.level, tick_ms, paid_ms, now_ms);
        let refining = || get_player_upgrade_level(ctx, owner_id, TECH_REFINING);
        let open = || Some(owner_open_fit(ctx, owner_id));
        pay_energy(ctx, owner_id, base_payout(rules, &base, ticks, refining, open));
    }
    if ledger.is_some() {
        ctx.db.base_payout().base_id().delete(base_id);
    }

    if remaining == 0 && base.owner_id.is_none() {
        remove_base(ctx, base_id);
        return;
    }
    if remaining == 0 {
        if let Some(owner_id) = base.owner_id {
            insert_log(
                ctx, owner_id, LOG_TYPE_BASE_LOST,
                base.position_x, base.position_y,
                log_detail("log.baseLost", &[]),
            );
        }
    }
    // An owned base that just ran dry is written with 0 and is dormant from here on;
    // `put_base` sees its projection end and reschedules the planets it covered.
    put_base(ctx, Base {
        // Advance by the ticks actually consumed, not to `now`, so the sub-interval
        // remainder carries over exactly as it does for a planet.
        last_update_tick: base.last_update_tick + std::time::Duration::from_millis(consumed_ms),
        ..base
    }.with_units(remaining));
}

/// Remove a NEUTRAL base and everything that pointed at it, mirroring
/// `remove_meteorite_body`. An owned base is never removed: at zero it goes dormant
/// (`base_is_dormant`), so this only ever runs on a released player's base that has drained
/// away, or on one a migration has no owner for. Asserted, because removing an owned base
/// would silently take a player's body and eat their resupply.
///
/// Unlike a meteorite, a base is NOT removed while any swarm is still flying at it: the row
/// stays, neutral and empty, and the first swarm to land takes it (`apply_base_combat`).
/// Deleting the inbound swarms instead let an owner under attack empty the base and abandon
/// it, and the attacker's whole payload vanished. The removal is retried when the last
/// swarm lands (`land_swarm_on_base`) and by every
/// maintenance sweep, which settles a neutral empty base.
fn remove_base(ctx: &ReducerContext, base_id: u64) {
    let base = ctx.db.base().base_id().find(base_id);
    assert!(
        base.as_ref().is_none_or(|b| b.owner_id.is_none()),
        "remove_base called on an owned base {base_id}",
    );
    if ctx.db.swarm().target_base_id().filter(base_id).next().is_some()
        || ctx.db.sun_swarm2().target_base_id().filter(base_id).next().is_some()
    {
        return;
    }

    // Its own relay, and every base relay aimed at it.
    drop_base_relay(ctx, base_id);
    let relays_in: Vec<u64> = ctx.db.base_relay_automation().target_base_id().filter(base_id)
        .map(|a| a.source_base_id)
        .collect();
    for source_id in relays_in {
        drop_base_relay(ctx, source_id);
    }

    let stale_sources: Vec<u64> = ctx.db.attack_automation().target_base_id().filter(base_id)
        .map(|a| a.source_planet_id)
        .collect();
    for source_id in stale_sources {
        ctx.db.attack_automation().source_planet_id().delete(source_id);
        // The source keeps producing and its pending schedule was sized for the automation
        // just removed — re-evaluate so the timer matches reality.
        reschedule_planet_automation(ctx, source_id);
    }

    delete_emotes_for(ctx, EMOTE_KIND_BASE, base_id);
    delete_body_name(ctx, NamedBody::Base(base_id));
    ctx.db.base_payout().base_id().delete(base_id);
    ctx.db.base().base_id().delete(base_id);
    // Nothing to reschedule around it: only a neutral base is removed, and a neutral base
    // runs on nothing (`base_effective_fit`), so its field effects stopped when it went
    // neutral, in `put_base`.
}

/// Remove a meteorite's body and everything that pointed at it: its own automations and
/// pending schedules, plus `attack_automation` rows ELSEWHERE that were relaying into it
/// (their target row is about to vanish, so they could never fire again and would keep
/// drawing a live arrow to nothing). The narrow-scope twin of the per-planet cleanup in
/// `collapse_galaxy`.
///
/// In-flight swarms aimed at the body go too. `process_swarm_arrival` would discard them
/// on arrival anyway, but a swarm launched just before the timer ran out would keep flying
/// for minutes toward a planet that is no longer on the map — visible to its owner and
/// counted by `planet_under_attack` the whole way. Dropping them here makes the attack
/// vanish with the meteorite. Their arrival jobs are left to fire and no-op on the missing
/// row: `swarm_arrival_schedule` has no index on `swarm_id`, so clearing them would cost a
/// full scan of every pending arrival in the world.
fn remove_meteorite_body(ctx: &ReducerContext, meteorite_id: u64) {
    // A comet is not a planet, so there is no planet row, no automation ON it and no
    // production schedule to clear: those three sweeps went away with the marker table.
    // Nor can anything relay AT one — `set_attack_automation` names a planet id, and a comet
    // is no longer a planet, so the refusal that used to sit in that setter is now
    // structurally impossible rather than enforced. Inbound swarms are all that is left.
    let inbound: Vec<u64> = ctx.db.swarm().target_meteorite_id().filter(meteorite_id)
        .map(|s| s.swarm_id)
        .collect();
    for swarm_id in inbound {
        ctx.db.swarm().swarm_id().delete(swarm_id);
    }

    delete_emotes_for(ctx, EMOTE_KIND_METEORITE, meteorite_id);
    ctx.db.meteorite2().meteorite_id().delete(meteorite_id);
}

/// Pay out a meteorite and remove it. Whoever owns the body at this moment gets
/// METEORITE_REWARD_CREDITS; a meteorite nobody took (or that was released back to
/// neutral when its holder restarted or decayed) simply pays nobody.
///
/// Deliberately NOT gated on `require_verified_player`, unlike every other path that
/// touches credits. Meteorites are the game's only free credit income and gating them on
/// a linked email would put the one thing a guest can earn behind the sign-up. A guest
/// can hold the credits but still cannot spend them — every spend reducer keeps its own
/// verified check — so the balance is what prompts them to link an email. See
/// `process_guest_decay` and the log-in path in `verify_email` for the two invariants
/// this decision changed.
#[reducer]
pub fn process_meteorite_expiry_v2(ctx: &ReducerContext, job: MeteoriteExpirySchedule) {
    if !is_scheduler(ctx, "process_meteorite_expiry_v2") { return; }
    let Some(meteorite) = ctx.db.meteorite2().meteorite_id().find(job.meteorite_id) else {
        return; // already collapsed away with its galaxy, or reset
    };
    if let Some(owner) = meteorite.owner_id {
        // Credit the ACCOUNT, not the device: a player logged in on a second device
        // holds bodies under an alias identity whose own private row is discarded.
        let account = primary_identity(ctx, owner);
        add_credits(ctx, account, METEORITE_REWARD_CREDITS);
        insert_log(
            ctx, account, LOG_TYPE_METEORITE,
            meteorite.position_x, meteorite.position_y,
            log_detail("log.meteorite", &[&METEORITE_REWARD_CREDITS.to_string()]),
        );
    }
    remove_meteorite_body(ctx, job.meteorite_id);
}

/// Service-only: force a meteorite into `galaxy_id` now, outside the spawn cadence, with
/// `lifetime_ms` to live (0 = the standard METEORITE_LIFETIME_MS). Lets an operator run a
/// shower or a short-fuse event, and lets the e2e suite watch a full spawn-to-payout cycle
/// without waiting an hour. Gated because meteorites mint credits.
///
/// Requires `ready`, like `process_meteorite_spawn`. Without it a comet could land in a band
/// `process_galaxy_gen` has not walked yet, and that band's own occupancy check does not
/// (cannot) know about a comet placed after the band's snapshot was taken — the next
/// generation tick would then drop a planet or sun on top of it.
#[reducer]
pub fn spawn_meteorite(ctx: &ReducerContext, galaxy_id: u64, lifetime_ms: u64) -> Result<(), String> {
    require_service(ctx)?;
    let galaxy = ctx.db.galaxy().galaxy_id().find(galaxy_id)
        .ok_or("No such galaxy")?;
    if !galaxy.ready {
        return Err("Galaxy is still generating".to_string());
    }
    let lifetime = if lifetime_ms == 0 { METEORITE_LIFETIME_MS } else { lifetime_ms };
    match try_spawn_meteorite(ctx, &galaxy, lifetime) {
        Some(_) => Ok(()),
        None => Err("Could not place a meteorite in that galaxy".to_string()),
    }
}

/// Service-only: backdate `galaxy_id` so it reads as `age_ms` old.
///
/// Exists for the reason `spawn_meteorite`'s `lifetime_ms` override does. A galaxy's clock
/// runs in days — three to the end of grace, thirteen to a toll of zero, fourteen to an
/// unstable black hole — and none of that is reachable from a test that has to finish inside
/// a minute. Also the operator's tool for retiring a galaxy: aging one past
/// `BLACK_HOLE_INSTABILITY_MS` hands it to `consume_unstable_black_holes`.
///
/// The toll is refreshed here rather than left to the next maintenance tick, so the galaxy is
/// consistent the instant this returns and a caller can assert on it without waiting. It goes
/// through `next_border_toll` like every other writer, so ageing cannot change which kind of
/// galaxy this is: a galaxy created open stays open however young this makes it read, and no
/// amount of ageing hands it back a shield.
///
/// An `age_ms` at or beyond the current unix time writes `Timestamp::UNIX_EPOCH` exactly.
/// That is the guard against subtracting more than the timestamp holds, and it is also the
/// only way to reproduce a galaxy that predates the `created_at` column: those rows carry the
/// column default, and `migrate_legacy_galaxy_creation_dates` selects on that exact value,
/// which nothing approximate can match. SQL cannot write a `Timestamp` from an integer
/// literal, so a test has no other route to it.
#[reducer]
pub fn age_galaxy(ctx: &ReducerContext, galaxy_id: u64, age_ms: u64) -> Result<(), String> {
    require_service(ctx)?;
    let galaxy = ctx.db.galaxy().galaxy_id().find(galaxy_id).ok_or("No such galaxy")?;
    let created_at = if age_ms >= timestamp_ms(ctx.timestamp) {
        Timestamp::UNIX_EPOCH
    } else {
        ctx.timestamp - std::time::Duration::from_millis(age_ms)
    };
    ctx.db.galaxy().galaxy_id().update(Galaxy {
        created_at,
        cross_loss_pct: next_border_toll(age_ms, galaxy.cross_loss_pct),
        ..galaxy
    });
    log::info!("age_galaxy: galaxy {} now reads {} ms old", galaxy_id, age_ms);
    Ok(())
}

/// Service-only: hand `sun_id` to `owner_hex` with a garrison of `probe_count`.
///
/// Exists for the same reason `spawn_meteorite` does. A sun is tens of grid units from any
/// spawn point, and a swarm crosses one unit in 15 s at the rim, so taking a sun the honest
/// way is upwards of ten minutes — which puts every sun-sourced interaction (the relay dial,
/// black-hole launches, sun automation) out of reach of an end-to-end test. Resolving the
/// arrival that a capture would have resolved leaves the sun in exactly the state a conquest
/// leaves it in, including the sun counts and the neighbours' production boost.
///
/// The garrison is cleared before combat so the grant cannot be refused by whoever holds the
/// sun; `probe_count` is what the new owner ends up with, and a grant of nothing would flip
/// no ownership at all, so it is floored at one.
#[reducer]
pub fn grant_sun(
    ctx: &ReducerContext,
    sun_id: u64,
    owner_hex: String,
    probe_count: u64,
) -> Result<(), String> {
    require_service(ctx)?;
    let owner = primary_identity(ctx, parse_identity(&owner_hex)?);
    let sun = ctx.db.sun2().sun_id().find(sun_id).ok_or("No such sun")?;
    apply_sun_combat(
        ctx,
        Sun { owner_id: None, ..sun }.with_probes(0),
        owner,
        probe_count.max(1),
        0,
    );
    Ok(())
}

/// Ceiling on one `grant_planets` call. Not a balance figure, since nothing in the game reads
/// it, just a bound on how many rows one transaction rewrites. A galaxy holds a few thousand
/// planets, so this is already more than a test has any reason to ask for.
const GRANT_PLANETS_MAX: u32 = 2000;

/// Service-only: hand the `count` unowned planets nearest `owner_hex`'s home to that player,
/// each with a garrison of `probe_count`.
///
/// Exists for the same reason `grant_sun` does, one tier down. Taking a planet honestly costs a
/// swarm and its travel time, so a test that needs a large empire (a multi-hundred selection, a
/// bulk send that spans several `BULK_MAX_BODIES` chunks) cannot build one by playing. SQL is
/// no way round it either: `owner_id` is an `Option<Identity>`, which SpacetimeDB SQL cannot
/// write, and setting the `owner_key` mirror alone would leave the two disagreeing.
///
/// Nearest-to-home rather than anywhere in the galaxy, so the grant lands in one region a
/// camera can frame. Meteorites are skipped: they expire within the hour and cannot be
/// upgraded or automated, so an empire seeded with them would behave unlike a real one.
#[reducer]
pub fn grant_planets(
    ctx: &ReducerContext,
    owner_hex: String,
    count: u32,
    probe_count: u64,
) -> Result<(), String> {
    require_service(ctx)?;
    let owner = primary_identity(ctx, parse_identity(&owner_hex)?);
    let player = ctx.db.player().identity().find(owner).ok_or("No such player")?;
    if count == 0 {
        return Err("Nothing to grant".to_string());
    }
    if count > GRANT_PLANETS_MAX {
        return Err(format!("At most {GRANT_PLANETS_MAX} planets per call"));
    }
    // Distance is squared and in i64: a galaxy spans hundreds of grid units, so the square of
    // one edge-to-edge separation overflows i32.
    let home_dist2 = |p: &Planet| -> i64 {
        let dx = (p.position_x - player.home_x) as i64;
        let dy = (p.position_y - player.home_y) as i64;
        dx * dx + dy * dy
    };
    let mut candidates: Vec<(i64, u64)> = ctx.db.planet().iter()
        .filter(|p| p.owner_id.is_none())
        .map(|p| (home_dist2(&p), p.planet_id))
        .collect();
    candidates.sort_unstable();
    candidates.truncate(count as usize);
    let granted = candidates.len();
    for (_, planet_id) in candidates {
        let planet = match ctx.db.planet().planet_id().find(planet_id) {
            Some(p) => p,
            None => continue,
        };
        put_planet(ctx, Planet {
            owner_id: Some(owner),
            last_update_tick: ctx.timestamp,
            ..planet
        }.with_probes(probe_count));
    }
    // Once for the whole grant rather than per planet: it rewrites the count and re-evaluates
    // the quests, neither of which wants doing a thousand times.
    recount_planets(ctx, owner);
    log::info!(
        "grant_planets: gave {} planets to {}",
        granted,
        owner.to_hex().to_string(),
    );
    Ok(())
}

/// Service-only: hand a specific base to `owner_hex`, with `superprobes` left standing.
///
/// Exists for the same reason `grant_sun` does: `Base.owner_id` is an `Option<Identity>`,
/// which SQL can neither write nor filter, so a test that needs an OWNED base has to win one
/// the way a player does — raise it, then capture it with a real swarm — unless this exists.
/// Routes through `apply_base_combat`, the real capture path, rather than writing the row
/// directly, so a granted base pays the same settle-first rule a live capture does.
#[reducer]
pub fn grant_base(
    ctx: &ReducerContext,
    base_id: u64,
    owner_hex: String,
    superprobes: u64,
) -> Result<(), String> {
    require_service(ctx)?;
    let owner = primary_identity(ctx, parse_identity(&owner_hex)?);
    let base = ctx.db.base().base_id().find(base_id).ok_or("No such base")?;
    // Forced neutral with a stub of ONE super-probe and a fresh clock, so the grant is a
    // capture from nobody whatever state the base was in (dormant, someone else's). Not
    // zero: `apply_base_combat` settles first, and a NEUTRAL base at zero is removed. The
    // fresh clock keeps the settle from burning the stub for time the base stood before.
    // The capture arrives one over what was asked for, so the stub cancels out and the
    // base ends up holding exactly `superprobes`.
    put_base(ctx, Base {
        owner_id: None,
        last_update_tick: ctx.timestamp,
        ..base
    }.with_units(1));
    apply_base_combat_at(ctx, base_id, owner, superprobes.max(1) + 1, Some(100));
    Ok(())
}

/// Service-only: hand a specific comet to `owner_hex`, with `probe_count` left standing.
///
/// Same rationale as `grant_base`. Routes through `apply_meteorite_combat` as a synthetic
/// capture, so the owner's Assault and Salvage apply to it; a grant that needs a plain
/// garrison should not give the owner either.
#[reducer]
pub fn grant_meteorite(
    ctx: &ReducerContext,
    meteorite_id: u64,
    owner_hex: String,
    probe_count: u64,
) -> Result<(), String> {
    require_service(ctx)?;
    let owner = primary_identity(ctx, parse_identity(&owner_hex)?);
    let meteorite = ctx.db.meteorite2().meteorite_id().find(meteorite_id).ok_or("No such meteorite")?;
    put_meteorite(ctx, Meteorite { owner_id: None, ..meteorite }.with_probes(0));
    apply_meteorite_combat(ctx, meteorite_id, owner, probe_count.max(1));
    Ok(())
}

/// Service-only: hand a galaxy's black hole to `owner_hex`, with `megaprobes` left standing.
///
/// The one body no test can otherwise reach at all: `BlackHole.owner_id` is an
/// `Option<Identity>` with no `owner_key` mirror, and winning one legitimately costs
/// BLACK_HOLE_COLLAPSE_THRESHOLD megaprobes of real production. Routes through
/// `apply_black_hole_combat`, the real capture path.
#[reducer]
pub fn grant_black_hole(
    ctx: &ReducerContext,
    galaxy_id: u64,
    owner_hex: String,
    megaprobes: u64,
) -> Result<(), String> {
    require_service(ctx)?;
    let owner = primary_identity(ctx, parse_identity(&owner_hex)?);
    let bh = ctx.db.black_hole().galaxy_id().find(galaxy_id).ok_or("No such black hole")?;
    put_black_hole(ctx, BlackHole { owner_id: None, ..bh }.with_probes(0));
    apply_black_hole_combat(ctx, galaxy_id, owner, megaprobes.max(1), 0);
    Ok(())
}

/// Planet ids that are meteorites, for the counters that must ignore them. The table
/// holds a handful of rows per galaxy, so one set beats an index lookup per planet.

// ── Referral links ────────────────────────────────────────────────────────────

/// Allocate a code no account holds yet. Mirrors `generate_guest_username` for the RNG
/// idiom. Returns `None` if every attempt collided, which at 1.07e9 codes means
/// something is badly wrong rather than that the space is full — the caller surfaces it
/// as an error instead of inserting a duplicate.
fn generate_referral_code(ctx: &ReducerContext) -> Option<String> {
    for _ in 0..8 {
        let indices: Vec<usize> = (0..REFERRAL_CODE_LEN)
            .map(|_| ctx.rng().gen_range(0..REFERRAL_CODE_ALPHABET.len()))
            .collect();
        let code = referral_code_from_indices(&indices);
        if ctx.db.referral_code2().code().find(&code).is_none() {
            return Some(code);
        }
    }
    None
}

/// Create this player's invite code if they have none, then no-op. Called by the invite
/// section of the Customize panel when it opens.
///
/// Deliberately NOT gated on `require_verified_player`, unlike every reducer that *spends*
/// credits. Anybody may share a link and anybody may be paid for it, the same call this
/// module already makes for meteorites (`process_meteorite_expiry`). Gating the link on a
/// linked email would put the growth mechanic behind the sign-up it is meant to drive.
#[reducer]
pub fn ensure_referral_code(ctx: &ReducerContext) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if ctx.db.player().identity().find(sender).is_none() {
        return Err("Player not found".to_string());
    }
    if ctx.db.referral_code2().identity().filter(sender).next().is_some() {
        return Ok(());
    }
    let code = generate_referral_code(ctx).ok_or("Could not allocate an invite code")?;
    ctx.db.referral_code2().insert(ReferralCode {
        code,
        identity: sender,
    });
    Ok(())
}

/// Attribute a brand-new account to the owner of `code`.
///
/// Every rejection is a silent no-op. This runs inside the spawn path, and a stale,
/// mistyped or self-referring link must never stop somebody from entering the game.
fn record_referral(ctx: &ReducerContext, invitee: Identity, code: &str) {
    let Some(code) = sanitize_referral_code(code) else { return; };
    let Some(row) = ctx.db.referral_code2().code().find(&code) else { return; };
    // The code row records whichever identity owned it at issue time. Resolve it the way
    // every other cross-account path does, so an owner who has since logged in on another
    // device is still the one credited.
    let referrer = primary_identity(ctx, row.identity);
    if referrer == invitee {
        return;
    }
    if ctx.db.player().identity().find(referrer).is_none() {
        return;
    }
    // The invitee is brand new, so a row can only exist if two calls raced; the primary
    // key would reject the second insert anyway.
    if ctx.db.referral2().invitee().find(invitee).is_some() {
        return;
    }
    let now_ms = ctx.timestamp.to_micros_since_unix_epoch() / 1000;
    ctx.db.referral2().insert(Referral {
        invitee,
        referrer,
        paid: false,
        reward_multiplier: referral_multiplier(promo::active_invite_campaign(now_ms).as_ref()),
    });
}

/// Pay out one referral if its invitee has crossed the energy bar. No-ops when the row is
/// already paid, when either player row is gone, or when the bar is still outstanding.
///
/// Deliberately NOT gated on `require_verified_player`, following
/// `process_meteorite_expiry`: a guest can be paid, and holding a balance they cannot
/// spend yet is what prompts them to link an email. The two invariants that decision
/// changed are already handled — `discard_guest_account` carries a guest's credits into
/// the account it merges with, and `process_guest_decay` no longer treats a balance as
/// proof of purchase.
fn settle_referral(ctx: &ReducerContext, row: Referral) {
    // Both sides may have become aliases since the row was written.
    let invitee = primary_identity(ctx, row.invitee);
    let referrer = primary_identity(ctx, row.referrer);
    if ctx.db.player().identity().find(invitee).is_none() {
        return;
    }
    if ctx.db.player().identity().find(referrer).is_none() {
        return;
    }
    if !referral_payable(row.paid, total_energy_of(ctx, invitee)) {
        return;
    }

    // Mark first: a row that pays twice is worse than one that pays late, and both writes
    // land in the same transaction anyway.
    let reward = referral_reward(row.reward_multiplier);
    ctx.db.referral2().invitee().update(Referral { paid: true, ..row });
    add_credits(ctx, referrer, reward);

    // The forensic record. `game_log` prunes to MAX_LOGS_PER_PLAYER, so it is not an
    // audit trail; this line is.
    log::info!(
        "settle_referral: paid {} credits to {} for {}",
        reward,
        referrer.to_hex().to_string(),
        invitee.to_hex().to_string(),
    );

    // Strictly after the grant, and never gating it: `insert_log` returns early when the
    // player has unsubscribed from this type, which must cost them the notification and
    // not the credits. Home coordinates rather than (0,0) because the Logs panel treats
    // any non-clan log as spatial and pans to it on click; (0,0) would throw the camera
    // out to the world origin.
    let referrer_home = ctx.db.player().identity().find(referrer)
        .map(|p| (p.home_x, p.home_y))
        .unwrap_or((0, 0));
    insert_log(
        ctx, referrer, LOG_TYPE_REFERRAL,
        referrer_home.0, referrer_home.1,
        log_detail(
            "log.referral",
            &[
                &username_for_identity(ctx, invitee),
                &REFERRAL_QUALIFY_TOTAL_ENERGY.to_string(),
                &reward.to_string(),
            ],
        ),
    );
}

/// Periodic reducer: pay out every referral whose invitee has crossed the energy bar.
///
/// A sweep rather than a hook in `process_sun_production`. That reducer fires once per
/// owned sun per SUN_PRODUCTION_INTERVAL_MS across the whole world, so a referral lookup
/// there would tax the hot path forever, for every established player, to catch an event
/// that happens once in an account's life. Here the cost tracks the *unpaid* set via the
/// `paid` index, which drains as rewards land, and the qualification rule can be retuned
/// without touching anything on the production path.
#[reducer]
pub fn process_referral_rewards(ctx: &ReducerContext, _job: ReferralCheckSchedule) {
    if !is_scheduler(ctx, "process_referral_rewards") { return; }
    // Snapshot before mutating: never write a table while iterating it.
    let pending: Vec<Referral> = ctx.db.referral2().paid().filter(false).collect();
    for row in pending {
        settle_referral(ctx, row);
    }
}

/// Respawn an eliminated player in-place: pick a galaxy, release leftover assets,
/// reset transient state, and re-establish a home planet. Preserves identity,
/// username, color, verified, credits, etc.
fn respawn_player(ctx: &ReducerContext, p: Player) -> Result<(), String> {
    let sender = p.identity;
    // Release any leftover assets (planets, swarms, automations) first, so the freed planets
    // don't count against this player's own respawn — neither toward galaxy occupancy nor as
    // enemy territory blocking a spawn-ring spot.
    release_player_assets(ctx, sender);
    // Pick a galaxy with a free spawn-ring spot and the home position within it;
    // retry-on-generating handled inside. (On Err the whole reducer rolls back, including the
    // release above, leaving the player untouched to retry.)
    let (galaxy_id, home_pos) = resolve_spawn(ctx)?;
    // Re-read for the same reason `restart_player` does: the caller's `p` predates
    // `release_player_assets`, which recounted this row. Spreading `p` would put the
    // pre-release `sun_count` back — `planet_count` was already being overridden explicitly,
    // but `sun_count` silently survived, leaving a respawned player counting suns they no
    // longer hold toward the win condition.
    let p = ctx.db.player().identity().find(sender).unwrap_or(p);
    // Respawn in-place, preserving username, color, verified, credits, etc.
    ctx.db.player().identity().update(Player {
        eliminated: false,
        home_x: home_pos.x,
        home_y: home_pos.y,
        planet_count: 0,
        ..p
    });
    update_private(ctx, sender, |pp| {
        pp.last_active = ctx.timestamp;
        pp.has_interacted = false;
        // The read markers stay: logs and chat outlive a restart, and rewinding the markers
        // would show everything already read as new.
    });
    establish_home(ctx, &home_pos, sender, galaxy_id)?;
    recount_planets(ctx, sender);
    Ok(())
}

/// Legacy entry point, kept at its exact arity so a client bundle that predates referral
/// links keeps working after a publish. The app is an installable PWA with a service
/// worker, so a cached bundle can outlive a deploy; if this signature changed in place,
/// such a client's spawn call would fail on an argument error and park the user on the
/// guest-error screen. The current client always calls `play_as_guest_referred`.
#[reducer]
pub fn play_as_guest(ctx: &ReducerContext, fingerprint: String) -> Result<(), String> {
    play_as_guest_inner(ctx, fingerprint, String::new())
}

/// `referral_code` is the `?ref=` value the client captured on landing, or empty when the
/// player did not arrive on an invite link. Empty-string-as-absent follows `grant_credits`
/// and its `session_id`.
#[reducer]
pub fn play_as_guest_referred(
    ctx: &ReducerContext,
    fingerprint: String,
    referral_code: String,
) -> Result<(), String> {
    play_as_guest_inner(ctx, fingerprint, referral_code)
}

fn play_as_guest_inner(
    ctx: &ReducerContext,
    fingerprint: String,
    referral_code: String,
) -> Result<(), String> {
    let sender = acting_identity(ctx);
    let fp = sanitize_fingerprint(&fingerprint);
    let player = ctx.db.player().identity().find(sender);
    // Doubles as the verified flag on the row created below, for the login-before-play case.
    let already_verified = ctx.db.player_email2().identity().find(sender).is_some();
    // Whether the device fingerprint is spoken for by another account that still exists.
    let fp_owned_by_other = fp.as_ref().is_some_and(|fp| {
        ctx.db.guest_fingerprint().fingerprint().find(&fp.to_string())
            .is_some_and(|row| {
                row.identity != sender
                    && ctx.db.player().identity().find(primary_identity(ctx, row.identity)).is_some()
            })
    });

    match guest_entry(
        player.is_some(),
        player.as_ref().is_some_and(|p| p.eliminated),
        already_verified,
        fp.is_some(),
        fp_owned_by_other,
    ) {
        GuestEntry::Resume => {
            // Keep this device's mapping fresh so the cap also protects guests that were
            // created before fingerprinting existed. Guests only: see `record_guest_fingerprint`.
            if let (Some(fp), Some(p)) = (&fp, &player) {
                if !p.verified {
                    record_guest_fingerprint(ctx, fp, sender);
                }
            }
            return Ok(());
        }
        GuestEntry::Respawn => {
            if let (Some(fp), Some(p)) = (&fp, &player) {
                if !p.verified {
                    record_guest_fingerprint(ctx, fp, sender);
                }
            }
            // A banned (or removed, hence eliminated) player stays where they are.
            require_not_banned(ctx, sender)?;
            // Unreachable: `Respawn` is only returned when the row exists. An `Err` rather
            // than an unwrap, because a panic takes the whole WASM instance down.
            let Some(p) = player else { return Err("Player not found".to_string()) };
            return respawn_player(ctx, p);
        }
        GuestEntry::RequireAccount => return Err(GUEST_NEEDS_ACCOUNT_ERR.to_string()),
        GuestEntry::DeviceTaken => return Err(GUEST_DEVICE_TAKEN_ERR.to_string()),
        GuestEntry::Create => {}
    }

    // A device a removed player used gets no new guest.
    if fp.as_ref().is_some_and(|fp| fingerprint_banned(ctx, fp)) {
        return Err(ERR_BANNED.to_string());
    }

    // Only a brand-new ACCOUNT needs a browser check. Every branch above has returned by
    // now — resume, respawn and device-alias all reach a world without one — so a player
    // coming back is never challenged, and the check costs a solve exactly once, at the
    // moment an identity is minted. That is the point of gating here rather than at the top
    // of the reducer: it prices automated account creation without putting a captcha in
    // front of someone reopening the tab.
    require_attested(ctx, sender)?;
    // The browser check prices one account per solve; the per-address cap is what stops one
    // address from buying a fleet of them. A verified address is exempt, as it is from the
    // device cap in `guest_entry`.
    if attestation_enforced(ctx) && !already_verified {
        charge_guest_creation(ctx, sender)?;
    }

    // Brand-new device with no player yet: pick a galaxy with a free spawn-ring spot and the
    // home position within it (retry-on-generating handled inside).
    let (galaxy_id, home_pos) = resolve_spawn(ctx)?;

    let color = generate_color(ctx);
    let username = generate_guest_username(ctx);
    let username_lower = username.to_lowercase();
    ctx.db.player().insert(Player {
        identity: sender,
        username,
        username_lower,
        color,
        home_x: home_pos.x,
        home_y: home_pos.y,
        eliminated: false,
        verified: already_verified,
        planet_count: 0,
        sun_count: 0,
        animation: 0,
        total_energy: 0,
        collapse_count: 0,
        particle_effect: 0,
    });
    // Owner-only companion row holding the private, churny fields.
    ctx.db.player_private().insert(PlayerPrivate {
        identity: sender,
        last_active: ctx.timestamp,
        has_interacted: false,
        last_seen_log_id: 0,
        email_unsubscribed: false,
        last_seen_chat_id: 0,
        last_seen_clan_chat_id: 0,
        energy: 0,
        credits: 0,
        locale: None,
        // Zero reads as a full pool; see `PlayerPrivate.cpu_tick_ms`.
        cpu: 0,
        cpu_tick_ms: 0,
    });
    establish_home(ctx, &home_pos, sender, galaxy_id)?;
    recount_planets(ctx, sender);

    // Record this device's fingerprint so future guest creations are capped. Only for a
    // guest: an account created with a verified address (login before play) is not one,
    // and verified accounts hold no fingerprint (see `record_guest_fingerprint`).
    if let Some(ref fp) = fp {
        if !already_verified {
            record_guest_fingerprint(ctx, fp, sender);
        }
    }

    // Attribution happens only here, in the brand-new-account branch. Every other outcome of
    // `guest_entry` has returned by now, so a resumed or respawned player can never be
    // attributed, or re-attributed, to a referrer.
    record_referral(ctx, sender, &referral_code);

    Ok(())
}

/// Voluntarily restart: release everything the player holds and respawn them on a fresh
/// home, in one transaction.
///
/// This used to eliminate the player and leave the respawn to the next `play_as_guest`,
/// which dropped them on the entry screen with a PLAY button. Players read that as being
/// logged out. `respawn_player` is the same release plus the new home, so the player never
/// exists in an eliminated state and never leaves the game screen. A "being generated"
/// refusal from `resolve_spawn` rolls the whole thing back, holdings included, and the
/// client retries it the way entry does.
///
/// The meter row itself is untouched by a restart on purpose (see `PlayerActionMeter`).
#[reducer]
pub fn restart_player(ctx: &ReducerContext) -> Result<(), String> {
    let sender = acting_identity(ctx);
    require_not_banned(ctx, sender)?;
    if !allow_action(ctx, sender) {
        return Err("Too many actions in a row. Wait a moment and try again.".to_string());
    }
    let Some(player) = ctx.db.player().identity().find(sender) else {
        return Err("Player not found".to_string());
    };
    respawn_player(ctx, player)
}

#[reducer(client_disconnected)]
pub fn client_disconnected(_ctx: &ReducerContext) {}

/// Schedule the next guest decay check.
/// Periodic reducer: decay inactive guest players into unmanned planets.
/// - Never interacted: decay after 1 hour
/// - Previously active: decay after 7 days of inactivity
#[reducer]
pub fn process_guest_decay(ctx: &ReducerContext, _job: GuestDecaySchedule) {
    if !is_scheduler(ctx, "process_guest_decay") { return; }
    decay_guests(ctx);
}

/// Service-only: run one guest-decay pass now, exactly as the hourly loop does.
///
/// Exists for the reason `age_galaxy` does: the loop runs hourly and `process_guest_decay`
/// refuses every caller but the scheduler, so without this no end-to-end test could see a
/// guest decay. Pair it with `age_player_activity` to make an account read as inactive.
#[reducer]
pub fn run_guest_decay(ctx: &ReducerContext) -> Result<(), String> {
    require_service(ctx)?;
    decay_guests(ctx);
    Ok(())
}

/// Service-only: backdate `player_hex`'s last activity so it reads `age_ms` ago, and mark
/// whether it ever interacted. A test's only route to an inactive account: SQL cannot write
/// a `Timestamp` from an integer literal.
#[reducer]
pub fn age_player_activity(
    ctx: &ReducerContext,
    player_hex: String,
    age_ms: u64,
    has_interacted: bool,
) -> Result<(), String> {
    require_service(ctx)?;
    let id = primary_identity(ctx, parse_identity(&player_hex)?);
    let pp = get_private_seeded(ctx, id).ok_or("No such player")?;
    let last_active = if age_ms >= timestamp_ms(ctx.timestamp) {
        Timestamp::UNIX_EPOCH
    } else {
        ctx.timestamp - std::time::Duration::from_millis(age_ms)
    };
    ctx.db.player_private().identity().update(PlayerPrivate { last_active, has_interacted, ..pp });
    Ok(())
}

/// One guest-decay pass: release or delete every unverified account that has gone quiet,
/// then sweep expired rows. Shared by the hourly loop and `run_guest_decay`.
fn decay_guests(ctx: &ReducerContext) {
    let now_ms = ctx.timestamp
        .to_duration_since_unix_epoch()
        .unwrap_or_default()
        .as_millis() as u64;

    // Every unverified account that has gone quiet, and what to do with it. Eliminated ones
    // are included on purpose: a guest knocked out and never back is just as abandoned, and
    // the ones decayed before purging existed are cleared from here too, a batch per run.
    //
    // Deliberately NOT a credit-balance check for releasing. Meteorites pay guests
    // (`process_meteorite_expiry`), so a balance no longer implies a purchase, and treating
    // it as one would make any guest who ever won a meteorite unreapable. A balance does
    // stop the row from being deleted, though: see `guest_decay_verdict`.
    let verdicts: Vec<(Identity, GuestDecay)> = ctx.db.player().iter()
        .filter(|p| !p.verified)
        .filter_map(|p| {
            // Private fields (last_active / has_interacted) live on the companion
            // table; read them without mutating (this is a scan, it must not create
            // rows).
            let pp = effective_private(ctx, p.identity)?;
            let last_ms = pp.last_active
                .to_duration_since_unix_epoch()
                .unwrap_or_default()
                .as_millis() as u64;
            let verdict = guest_decay_verdict(GuestDecayFacts {
                verified: p.verified,
                eliminated: p.eliminated,
                owns_unlock: ctx.db.player_unlock().player_id().filter(&p.identity).next().is_some(),
                inactive: guest_inactive(pp.has_interacted, now_ms.saturating_sub(last_ms)),
                credits: pp.credits,
                is_referrer: ctx.db.referral2().referrer().filter(p.identity).next().is_some(),
                moderated: ctx.db.sanction().identity().find(p.identity).is_some()
                    || ctx.db.mod_report().target().filter(p.identity).next().is_some(),
            });
            (verdict != GuestDecay::Keep).then_some((p.identity, verdict))
        })
        .take(GUEST_DECAY_BATCH)
        .collect();

    let (mut released, mut purged) = (0u32, 0u32);
    for (guest_id, verdict) in verdicts {
        match verdict {
            GuestDecay::Keep => {}
            GuestDecay::Release => {
                // `release_player_assets` recounts both planets and suns itself.
                release_player_assets(ctx, guest_id);
                if let Some(player) = ctx.db.player().identity().find(guest_id) {
                    ctx.db.player().identity().update(Player {
                        eliminated: true,
                        ..player
                    });
                }
                released += 1;
            }
            GuestDecay::Purge => {
                purge_decayed_guest(ctx, guest_id);
                purged += 1;
            }
        }
    }
    if released + purged > 0 {
        log::info!("guest decay: released {} and purged {} quiet guest(s)", released, purged);
    }

    sweep_expired_rows(ctx);
}

/// Most guests one `process_guest_decay` run acts on. A purge deletes a few dozen rows, so
/// this keeps one run short; the thousands decayed before purging existed clear over a few
/// hourly runs instead of in one long transaction. Ordinary decay is far below it.
const GUEST_DECAY_BATCH: usize = 500;

/// Whether an unverified account has been quiet long enough to decay: an hour if it never
/// did anything, a week otherwise.
pub(crate) fn guest_inactive(has_interacted: bool, elapsed_ms: u64) -> bool {
    if has_interacted {
        elapsed_ms >= GUEST_DECAY_INACTIVE_MS
    } else {
        elapsed_ms >= GUEST_DECAY_NEVER_ACTIVE_MS
    }
}

/// What `process_guest_decay` does with one account.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum GuestDecay {
    /// Leave it alone: verified, paying, still active, or already released.
    Keep,
    /// Release its world assets and mark it eliminated, but keep the account: it holds
    /// credits or has invited someone, and both outlive a quiet spell.
    Release,
    /// Delete the account outright (`purge_decayed_guest`).
    Purge,
}

/// The facts `guest_decay_verdict` decides on, read from the player's rows.
#[derive(Debug, Clone, Copy)]
pub(crate) struct GuestDecayFacts {
    pub verified: bool,
    pub eliminated: bool,
    /// Owns any cosmetic unlock, which only a verified purchase can give.
    pub owns_unlock: bool,
    /// `guest_inactive` for this account.
    pub inactive: bool,
    pub credits: u64,
    /// Is the referrer on any `referral2` row, paid or not.
    pub is_referrer: bool,
    /// Carries a ban or mute (`sanction`) or is the target of an open report. A removed
    /// player's row is kept on purpose so the ban stays attached and the name reserved
    /// (`moderation::remove_player`), and a report needs its target to still exist.
    pub moderated: bool,
}

/// Pure core of `process_guest_decay`. A quiet guest is deleted unless it holds something a
/// returning player would miss, credits or invites that may still pay out, or is under
/// moderation. Those are only released, as every decayed guest was before, and once
/// released there is nothing more to do with them.
pub(crate) fn guest_decay_verdict(f: GuestDecayFacts) -> GuestDecay {
    if f.verified || f.owns_unlock || !f.inactive {
        return GuestDecay::Keep;
    }
    if f.credits > 0 || f.is_referrer || f.moderated {
        return if f.eliminated { GuestDecay::Keep } else { GuestDecay::Release };
    }
    GuestDecay::Purge
}

/// Delete a decayed guest and every row it left. Its token, if it ever comes back, finds no
/// player and goes through guest creation like a new device.
///
/// On top of `purge_player_rows`, which the login path shares, this removes the account's
/// `identity_link` rows: its own and those of devices aliased to it, which would otherwise
/// resolve to an account that no longer exists.
fn purge_decayed_guest(ctx: &ReducerContext, identity: Identity) {
    purge_player_rows(ctx, identity);
    let aliases: Vec<Identity> = ctx.db.identity_link().primary_identity().filter(identity)
        .map(|l| l.identity)
        .collect();
    for id in aliases {
        ctx.db.identity_link().identity().delete(id);
    }
    ctx.db.identity_link().identity().delete(identity);
}

/// Delete rows that have run out, in tables where an expired row and a missing one mean
/// the same thing, so nothing reads a difference. Each of these used to wait for its
/// owner's next purchase or check to be overwritten, which for an account that never came
/// back was never.
fn sweep_expired_rows(ctx: &ReducerContext) {
    let now = ctx.timestamp;
    let now_ms = timestamp_ms(now);

    let attestations: Vec<Identity> = ctx.db.human_attestation2().iter()
        .filter(|a| a.expires_at <= now)
        .map(|a| a.identity)
        .collect();
    for id in attestations {
        ctx.db.human_attestation2().identity().delete(id);
    }

    let pending: Vec<Identity> = ctx.db.pending_verification().iter()
        .filter(|v| v.expires_at <= now)
        .map(|v| v.identity)
        .collect();
    for id in pending {
        ctx.db.pending_verification().identity().delete(id);
    }

    let features: Vec<u64> = ctx.db.feature_subscription().iter()
        .filter(|f| f.expires_at <= now)
        .map(|f| f.subscription_id)
        .collect();
    for id in features {
        ctx.db.feature_subscription().subscription_id().delete(id);
    }

    let boosts: Vec<u64> = ctx.db.player_boost().iter()
        .filter(|b| b.expires_ms <= now_ms)
        .map(|b| b.boost_id)
        .collect();
    for id in boosts {
        ctx.db.player_boost().boost_id().delete(id);
    }

    // A quota row whose window has passed is reset in place by the next creation from its
    // address (`creation_quota_step`), which is exactly what a missing row gets.
    let quotas: Vec<String> = ctx.db.guest_creation_quota().iter()
        .filter(|q| creation_quota_window_passed(q.window_start, now, GUEST_CREATION_WINDOW_MS))
        .map(|q| q.ip_key)
        .collect();
    for key in quotas {
        ctx.db.guest_creation_quota().ip_key().delete(key);
    }

    // A parked relay timestamp is read back only when a relay is set on that body again.
    let cooldowns: Vec<u64> = ctx.db.relay_cooldown().iter()
        .filter(|r| cooldown_clears_at(r.last_fired_at) <= now)
        .map(|r| r.body_key)
        .collect();
    for key in cooldowns {
        ctx.db.relay_cooldown().body_key().delete(key);
    }
}

/// Shared logic for upgrading a planet. Used by both manual `upgrade_planet`
/// and the automated upgrade in `try_run_planet_automation`.
/// Assumes caller has already validated ownership and computed current_probes/new_tick.
/// Returns Err if the upgrade is impossible (a meteorite, max level, or insufficient probes).
// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn do_upgrade_planet(
    ctx: &ReducerContext,
    planet: Planet,
    current_probes: u64,
    new_tick: Timestamp,
    owner: Option<Identity>,
) -> Result<(), String> {
    // A meteorite produces nothing and takes its body with it inside the hour, so a level
    // bought on one buys nothing at all: the probes are spent, the production they would
    // pay for stays at zero, and the planet is gone before the garrison could be spent
    // elsewhere. Reinforcing one is still fine — that is how it is held to the payout.
    if planet.level >= MAX_LEVEL {
        return Err("Planet is already at max level".to_string());
    }
    let cost = upgrade_cost_for(ctx, planet.level, owner);
    if current_probes < u64::from(cost) {
        return Err(format!("Not enough probes. Need {} but have {}", cost, current_probes));
    }
    put_planet(ctx, Planet {
        level: planet.level + 1,
        last_update_tick: new_tick,
        ..planet
    }.with_probes(current_probes - u64::from(cost)));
    Ok(())
}

/// How recent an in-flight swarm from the same source to the same target must be for a new
/// launch to join it rather than fly on its own. Long enough to swallow a script's burst,
/// far shorter than any flight, so the merged probes land only seconds early.
const SWARM_MERGE_WINDOW_MS: u64 = 5_000;

/// The in-flight swarm a new launch should join, if any: same owner, same source cell
/// (the caller filters candidates by it), same target, launched within `window_ms` of
/// `now_ms`. Pure, so `mod tests` covers it without a `ReducerContext`.
///
/// `targets` is `(planet, sun, base, meteorite)`, the four id columns a swarm carries.
pub(crate) fn mergeable_swarm(
    candidates: impl Iterator<Item = Swarm>,
    owner_id: Identity,
    targets: (u64, u64, u64, u64),
    now_ms: u64,
    window_ms: u64,
) -> Option<Swarm> {
    candidates.into_iter().find(|s| {
        s.owner_id == owner_id
            && (s.target_planet_id, s.target_sun_id, s.target_base_id, s.target_meteorite_id) == targets
            && now_ms.saturating_sub(timestamp_ms(s.launch_time)) <= window_ms
            && timestamp_ms(s.arrival_time) > now_ms
    })
}

/// Shared logic for launching a swarm from a planet. Used by both manual `launch_swarm`
/// and the automated attack in `try_run_planet_automation`.
/// Assumes caller has already validated ownership and computed current_probes/new_tick.
/// Returns Err if the launch is impossible (e.g. an empty swarm).
// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn do_launch_swarm(
    ctx: &ReducerContext,
    owner_id: Identity,
    source: Planet,
    target_planet_id: u64,
    target_sun_id: u64,
    target_base_id: u64,
    target_meteorite_id: u64,
    target_x: i32,
    target_y: i32,
    probe_count: u64,
    current_probes: u64,
    new_tick: Timestamp,
) -> Result<(), String> {
    let source_x = source.position_x;
    let source_y = source.position_y;
    let dist_gu = distance_grid_units(source_x, source_y, target_x, target_y);
    if probe_count < 1 {
        return Err("Cannot launch an empty swarm".to_string());
    }
    nap::refuse_launch(ctx, owner_id, nap::swarm_target_owner(ctx, target_planet_id, target_sun_id, target_base_id, target_meteorite_id))?;

    // Leaving the source's galaxy destroys the target galaxy's toll at the border. The
    // planet is still debited the full `probe_count`; only `launched` ever reaches the
    // target.
    let target_galaxy_id = if target_sun_id != 0 {
        ctx.db.sun2().sun_id().find(target_sun_id).map(|s| s.galaxy_id)
    } else if target_base_id != 0 {
        // A base belongs to no galaxy, so it pays the toll of the disk it is native to, and
        // none out in deep space or in a disk generated around it. See `base_galaxy`.
        ctx.db.base().base_id().find(target_base_id).and_then(|b| base_galaxy(ctx, &b))
    } else if target_meteorite_id != 0 {
        ctx.db.meteorite2().meteorite_id().find(target_meteorite_id).map(|m| m.galaxy_id)
    } else {
        ctx.db.planet().planet_id().find(target_planet_id).map(|p| p.galaxy_id)
    };
    let raw_toll = target_galaxy_id.map_or(0, |g| border_toll(ctx, source.galaxy_id, g));
    let toll = toll_after_navigation(ctx, raw_toll, owner_id);
    // Trim to what arrives whole, before the debit is worked out. Here rather than in the
    // callers so an automated firing is trimmed exactly like a manual one — the relay used
    // to drain its garrison in full and lose the part above the last whole conversion on
    // every firing, unattended. The cost is the same `unit_cost` rule
    // `superprobe_conversion_cost` wraps and the arrival converts with, so the payload is
    // priced against the conversion it will actually meet. Inside a galaxy at the same tier
    // nothing moves: one probe arrives as one probe.
    //
    // `None` is a payload nothing survives, which the floor below refuses by name.
    let unit_cost = if target_sun_id != 0 {
        superprobe_conversion_cost(ctx, owner_id)
    } else if target_base_id != 0 {
        // A base's garrison is in super-probes, so a base-bound swarm converts like a
        // sun-bound one — but at the FLAT cost, with no Conversion discount, because no tech
        // applies to a base in any direction. The same planet therefore converts at
        // different rates depending on what it is aimed at.
        SUPERPROBE_COST
    } else {
        1
    };
    let probe_count = loss_free_payload(probe_count, unit_cost, toll).unwrap_or(probe_count);
    let remaining = current_probes - probe_count;

    // The single chokepoint for every planet launch, manual or automated: a payload the
    // border destroys in full must not leave, or the source pays for a swarm nobody ever
    // sees. The tier-up reducers gate higher (`min_payload_for(SUPERPROBE_COST, ..)`);
    // this is the same-tier floor of `min_payload_for(1, toll)`.
    let Some(floor) = min_payload_for(1, toll) else {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    };
    let launched = apply_cross_galaxy_loss(probe_count, toll);
    if launched < 1 {
        return Err(format!(
            "Crossing into that galaxy destroys {}% of a swarm. Send at least {} probes.",
            toll, floor,
        ));
    }
    // Preserve partial production/decay progress: `new_tick` has only advanced by
    // whole consumed ticks, so the sub-interval remainder carries over. Launching
    // probes must not reset the production timer.
    let tick_for_update = new_tick;

    let arrival_time = compute_arrival_time(ctx, dist_gu, source_x, source_y, Some(source.galaxy_id), owner_id, false, (target_x, target_y));
    put_planet(ctx, Planet {
        last_update_tick: tick_for_update,
        ..source
    }.with_probes(remaining));
    // A repeat of a launch that is still on its way joins it instead of becoming a swarm of
    // its own. Every swarm is a public row, a scheduled arrival and a log line for the
    // defender, so a script firing one probe at a time from one planet was the cheapest way
    // to load the whole server. The merged probes arrive with the earlier swarm, at most
    // `SWARM_MERGE_WINDOW_MS` sooner than they would have.
    let merge_into = mergeable_swarm(
        ctx.db.swarm().swarm_source().filter((source_x, source_y)),
        owner_id,
        (target_planet_id, target_sun_id, target_base_id, target_meteorite_id),
        timestamp_ms(ctx.timestamp),
        SWARM_MERGE_WINDOW_MS,
    );
    if let Some(existing) = merge_into {
        let total = existing.probes().saturating_add(launched);
        ctx.db.swarm().swarm_id().update(existing.with_probes(total));
        return Ok(());
    }

    let swarm = ctx.db.swarm().insert(Swarm {
        swarm_id: 0,
        owner_id,
        source_x,
        source_y,
        target_x,
        target_y,
        target_planet_id,
        target_sun_id,
        target_base_id,
        target_meteorite_id,
        probe_count: 0,
        probe_count_hi: 0,
        launch_time: ctx.timestamp,
        arrival_time,
    }.with_probes(launched));
    ctx.db.swarm_arrival_schedule().insert(SwarmArrivalSchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(arrival_time),
        swarm_id: swarm.swarm_id,
    });

    if target_sun_id != 0 {
        // Sun attack: log "incoming" for the sun's defender if hostile. Probes
        // convert to super-probes on arrival (handled in process_swarm_arrival).
        if let Some(target_sun) = ctx.db.sun2().sun_id().find(target_sun_id) {
            if let Some(defender_id) = target_sun.owner_id {
                if defender_id != owner_id && !are_allied(ctx, owner_id, defender_id) {
                    let attacker_name = username_for_identity(ctx, owner_id);
                    insert_log_from(
                        ctx, defender_id, LOG_TYPE_SUN_INCOMING,
                        target_x, target_y,
                        primary_identity(ctx, owner_id),
                        log_detail("log.sunIncoming", &[&attacker_name, &launched.to_string()]),
                    );
                }
            }
        }
    } else if target_meteorite_id != 0 {
        if let Some(target) = ctx.db.meteorite2().meteorite_id().find(target_meteorite_id) {
            if let Some(defender_id) = target.owner_id {
                if defender_id != owner_id && !are_allied(ctx, owner_id, defender_id) {
                    let attacker_name = username_for_identity(ctx, owner_id);
                    insert_log_from(
                        ctx, defender_id, LOG_TYPE_INCOMING,
                        target_x, target_y,
                        primary_identity(ctx, owner_id),
                        log_detail("log.incoming", &[&attacker_name, &launched.to_string()]),
                    );
                }
            }
        }
    } else if target_base_id != 0 {
        if let Some(target_base) = ctx.db.base().base_id().find(target_base_id) {
            if let Some(defender_id) = target_base.owner_id {
                if defender_id != owner_id && !are_allied(ctx, owner_id, defender_id) {
                    let attacker_name = username_for_identity(ctx, owner_id);
                    insert_log_from(
                        ctx, defender_id, LOG_TYPE_INCOMING,
                        target_x, target_y,
                        primary_identity(ctx, owner_id),
                        log_detail("log.incoming", &[&attacker_name, &launched.to_string()]),
                    );
                }
            }
        }
    } else if let Some(target_planet) = ctx.db.planet().planet_id().find(target_planet_id) {
        // Log "incoming" for the defender if this is a hostile launch
        if let Some(defender_id) = target_planet.owner_id {
            if defender_id != owner_id && !are_allied(ctx, owner_id, defender_id) {
                let attacker_name = username_for_identity(ctx, owner_id);
                insert_log_from(
                    ctx, defender_id, LOG_TYPE_INCOMING,
                    target_x, target_y,
                    primary_identity(ctx, owner_id),
                    log_detail("log.incoming", &[&attacker_name, &launched.to_string()]),
                );
            }
        }
    }

    Ok(())
}

send_reducer!(
    kind = LaunchKind::PlanetPlanet, count = probe_count,
    merge_from = source_planet_id, merge_into = (target_planet_id, 0, 0, 0);
    pub fn launch_swarm(source_planet_id: u64, target_planet_id: u64, probe_count: u64) => launch_swarm_as
);

// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn launch_swarm_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_planet_id: u64,
    target_planet_id: u64,
    probe_count: u64,
) -> Result<(), String> {
    let _launcher = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    if source_planet_id == target_planet_id {
        return Err("Cannot target the same planet".to_string());
    }
    let source = require_own_planet(
        ctx, sender, source_planet_id, "Source planet not found", "You don't own the source planet",
    )?;
    let (src_interval, src_rate) = effective_interval_and_rate(ctx, &source);
    let (current_probes, new_tick) = apply_production_with_interval(&source, ctx.timestamp, src_interval, src_rate);
    if probe_count == 0 || probe_count > current_probes {
        return Err("Not enough probes".to_string());
    }
    let target = ctx.db.planet().planet_id().find(target_planet_id)
        .ok_or("Target planet not found")?;
    do_launch_swarm(ctx, sender, source, target_planet_id, 0, 0, 0, target.position_x, target.position_y, probe_count, current_probes, new_tick)?;
    // Probes left this planet — reschedule automation to the correct later time
    reschedule_planet_automation(ctx, source_planet_id);
    touch_active(ctx, sender);
    Ok(())
}

send_reducer!(
    kind = LaunchKind::PlanetSun, count = probe_count,
    merge_from = source_planet_id, merge_into = (0, target_sun_id, 0, 0);
    /// Launch an ordinary probe swarm from a planet at a sun. The probes travel as
    /// probes; on arrival they convert at SUPERPROBE_COST:1 into super-probes and
    /// fight the sun's garrison (see `process_swarm_arrival`).
    pub fn launch_swarm_at_sun(source_planet_id: u64, target_sun_id: u64, probe_count: u64) => launch_swarm_at_sun_as
);

// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn launch_swarm_at_sun_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_planet_id: u64,
    target_sun_id: u64,
    probe_count: u64,
) -> Result<(), String> {
    let _launcher = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    let source = require_own_planet(
        ctx, sender, source_planet_id, "Source planet not found", "You don't own the source planet",
    )?;
    let target = ctx.db.sun2().sun_id().find(target_sun_id)
        .ok_or("Target sun not found")?;
    // A sun attack must field at least one super-probe; anything less converts to zero on
    // arrival and is lost outright. Across a galaxy border the toll is taken FIRST, so the
    // floor rises with it — `min_payload_for` folds both in.
    //
    // Priced at the source's own conversion cost, so a player who has bought Conversion
    // can actually launch the smaller swarm the tech says they can afford. Arrival prices
    // it the same way (`process_swarm_sun_arrival`).
    let conversion = get_player_upgrade_level(ctx, sender, TECH_CONVERSION);
    let toll = toll_after_navigation(ctx, border_toll(ctx, source.galaxy_id, target.galaxy_id), sender);
    let Some(floor) = payload_floor(LaunchKind::PlanetSun, conversion, toll) else {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    };
    if probe_count < u64::from(floor) {
        return Err(format!("Need at least {} probes to attack that sun", floor));
    }
    let (src_interval, src_rate) = effective_interval_and_rate(ctx, &source);
    let (current_probes, new_tick) = apply_production_with_interval(&source, ctx.timestamp, src_interval, src_rate);
    if probe_count > current_probes {
        return Err("Not enough probes".to_string());
    }
    // The trim to whole super-probes is `do_launch_swarm`'s, so it applies to the relay's
    // firings as well as to this one.
    do_launch_swarm(ctx, sender, source, 0, target_sun_id, 0, 0, target.position_x, target.position_y, probe_count, current_probes, new_tick)?;
    reschedule_planet_automation(ctx, source_planet_id);
    touch_active(ctx, sender);
    Ok(())
}

send_reducer!(
    kind = LaunchKind::PlanetPlanet, count = probe_count,
    merge_from = source_planet_id, merge_into = (0, 0, 0, target_meteorite_id);
    /// Send probes at a comet. A comet's garrison is in probes, so nothing converts on
    /// arrival: this is an ordinary planet fight against a body on its own table.
    pub fn launch_swarm_at_meteorite(source_planet_id: u64, target_meteorite_id: u64, probe_count: u64) => launch_swarm_at_meteorite_as
);

fn launch_swarm_at_meteorite_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_planet_id: u64,
    target_meteorite_id: u64,
    probe_count: u64,
) -> Result<(), String> {
    let _launcher = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    let source = require_own_planet(
        ctx, sender, source_planet_id, "Source planet not found", "You don't own the source planet",
    )?;
    let target = ctx.db.meteorite2().meteorite_id().find(target_meteorite_id)
        .ok_or("Target comet not found")?;
    let (src_interval, src_rate) = effective_interval_and_rate(ctx, &source);
    let (current_probes, new_tick) = apply_production_with_interval(&source, ctx.timestamp, src_interval, src_rate);
    if probe_count == 0 || probe_count > current_probes {
        return Err("Not enough probes".to_string());
    }
    do_launch_swarm(
        ctx, sender, source, 0, 0, 0, target_meteorite_id,
        target.position_x, target.position_y, probe_count, current_probes, new_tick,
    )?;
    reschedule_planet_automation(ctx, source_planet_id);
    touch_active(ctx, sender);
    Ok(())
}

// ── Bases ────────────────────────────────────────────────────────────────────

const RAISE_IN_GRACE_ERR: &str =
    "That galaxy is still within its grace period. Only players with a planet there can raise a base in it.";

/// Whether a base may go up inside a galaxy whose border reads `toll`, for a raiser who
/// does (`resident`) or does not own a planet in it.
///
/// A closed galaxy (`UNREACHABLE_LOSS_PCT`) takes bases only from its residents. Raising is
/// free and lands inside the border with no toll, so an outsider's base there, supplied by a
/// clanmate who does live inside, would be a toll-free Shipyard into a galaxy nobody else
/// may enter yet. Pure so `mod tests` can pin it.
fn may_raise_base(toll: u32, resident: bool) -> Result<(), String> {
    if toll >= UNREACHABLE_LOSS_PCT && !resident {
        return Err(RAISE_IN_GRACE_ERR.to_string());
    }
    Ok(())
}

/// How far from the origin a base may be raised in open space, per axis. Not a balance
/// number: it keeps every flight to or from a base shorter than `MAX_SCHEDULE_DELAY_MS`,
/// and the radius arithmetic around a base (`cx + MAX_BASE_RADIUS`) inside an i32.
const MAX_BASE_COORDINATE: i32 = 40_000;

/// The longest delay SpacetimeDB accepts for a scheduled row. Inserting one further out
/// panics, and the panic rolls back whatever launched: a relay aimed at a base too far away
/// undid every upgrade and every landing on its planet that would have fired it.
#[cfg(test)]
const MAX_SCHEDULE_DELAY_MS: u64 = 1 << 36;

/// Pure: whether a base may stand at `(x, y)` in open space (`MAX_BASE_COORDINATE`).
fn base_cell_in_range(x: i32, y: i32) -> bool {
    let axis = -MAX_BASE_COORDINATE..=MAX_BASE_COORDINATE;
    axis.contains(&x) && axis.contains(&y)
}

player_reducer!(
    /// Raise a base of the caller's own on a free cell.
    ///
    /// Costs nothing and sends nothing: the base is simply there, level 1, owned by the
    /// caller and dormant at zero super-probes. It pays nothing until supplied
    /// (`launch_swarm_at_base`), and while empty any enemy payload takes it.
    pub fn raise_base(target_x: i32, target_y: i32) => raise_base_as
);

fn raise_base_as(
    ctx: &ReducerContext,
    sender: Identity,
    target_x: i32,
    target_y: i32,
) -> Result<(), String> {
    let _player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    if cell_occupied(ctx, target_x, target_y) {
        return Err("Something is already on that cell".to_string());
    }
    if let Some(galaxy) = galaxy_row_containing(ctx, target_x, target_y) {
        let resident = ctx.db.planet().owner_key().filter(sender)
            .any(|p| p.galaxy_id == galaxy.galaxy_id);
        may_raise_base(galaxy.cross_loss_pct, resident)?;
    } else if !base_cell_in_range(target_x, target_y) {
        return Err("That cell is too far out to raise a base on".to_string());
    }
    // One dormant base per player. Raising is free and instant, so without this a player
    // could carpet the map with bodies that block galaxy generation for nothing. The slot
    // belongs to the caller's EMPTY bases, not to every base they hold, so it frees the
    // moment they supply it, or somebody takes it. A funded base that later runs dry is
    // dormant too and takes the slot back, which is intended: supply it or lose it before
    // raising the next.
    if ctx.db.base().owner_key().filter(sender).any(|b| base_is_dormant(&b)) {
        return Err("Your last base is still empty. Supply it before raising another.".to_string());
    }
    insert_base(ctx, Base {
        base_id: 0,
        owner_id: Some(sender),
        owner_key: sender,
        position_x: target_x,
        position_y: target_y,
        superprobes: 0,
        superprobes_hi: 0,
        level: 1,
        last_update_tick: ctx.timestamp,
        raised_by: sender,
        raised_at: ctx.timestamp,
        // Nothing built: a new base burns upkeep for nothing until its owner builds.
        modules: 0,
        extra_modules: 0,
    }.with_units(0));
    insert_log(
        ctx, sender, LOG_TYPE_BASE_RAISED,
        target_x, target_y,
        log_detail("log.baseRaised", &[]),
    );
    touch_active(ctx, sender);
    Ok(())
}

player_reducer!(
    /// Give up one of the caller's own bases.
    ///
    /// An empty base is removed on the spot, which frees the caller's one empty-base slot.
    /// A supplied one turns neutral, exactly as on a restart: it pays nobody, keeps
    /// draining, and is removed when it reaches zero.
    pub fn abandon_base(base_id: u64) => abandon_base_as
);

fn abandon_base_as(ctx: &ReducerContext, sender: Identity, base_id: u64) -> Result<(), String> {
    let base = ctx.db.base().base_id().find(base_id)
        .ok_or("Base not found")?;
    if base.owner_id != Some(sender) {
        return Err("You don't own this base".to_string());
    }
    // The drain up to now is owed to the owner, as `give_base_as` settles before its flip.
    settle_base(ctx, base_id);
    if let Some(base) = ctx.db.base().base_id().find(base_id) {
        discard_base(ctx, base);
    }
    touch_active(ctx, sender);
    Ok(())
}

/// Release a base to neutral, removing it outright when it holds nothing. A neutral base at
/// zero is what `settle_base` removes anyway; this just does it now instead of on the next
/// sweep, so the owner's empty-base slot is free the moment it returns. The cell is too,
/// unless a swarm is flying at the base: then the site stays until it lands (`remove_base`).
fn discard_base(ctx: &ReducerContext, base: Base) {
    let (base_id, empty) = (base.base_id, base.units() == 0);
    put_base(ctx, Base { owner_id: None, ..base });
    // A neutral base pays nobody, so the owner's payout ledger has nothing left to track.
    ctx.db.base_payout().base_id().delete(base_id);
    if empty {
        remove_base(ctx, base_id);
    }
}

send_reducer!(
    kind = LaunchKind::PlanetSun, count = probe_count,
    merge_from = source_planet_id, merge_into = (0, 0, target_base_id, 0);
    /// Send probes at a base: to supply one of your own, dormant or not, or to attack
    /// anyone else's.
    /// The payload converts at SUPERPROBE_COST on arrival, as it does at a sun.
    pub fn launch_swarm_at_base(source_planet_id: u64, target_base_id: u64, probe_count: u64) => launch_swarm_at_base_as
);

fn launch_swarm_at_base_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_planet_id: u64,
    target_base_id: u64,
    probe_count: u64,
) -> Result<(), String> {
    let _launcher = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    let source = require_own_planet(
        ctx, sender, source_planet_id, "Source planet not found", "You don't own the source planet",
    )?;
    let target = ctx.db.base().base_id().find(target_base_id)
        .ok_or("Target base not found")?;
    // At least one whole super-probe has to survive the crossing, or the payload converts to
    // zero and is lost outright. No tech applies at a base, so the floor is priced at the
    // flat conversion rather than the sender's Conversion level.
    let raw_toll = base_galaxy(ctx, &target)
        .map_or(0, |g| border_toll(ctx, source.galaxy_id, g));
    // Navigation applies to the crossing, exactly as it does on the sun path, because the
    // toll belongs to the launch and not to the base. Quoting a floor off the raw toll would
    // refuse a payload `do_launch_swarm` then goes on to accept, since it discounts the same
    // toll a few lines later.
    let toll = toll_after_navigation(ctx, raw_toll, sender);
    let Some(floor) = min_payload_for(SUPERPROBE_COST, toll) else {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    };
    if probe_count < u64::from(floor) {
        return Err(format!("Need at least {} probes to reach that base", floor));
    }
    let (src_interval, src_rate) = effective_interval_and_rate(ctx, &source);
    let (current_probes, new_tick) = apply_production_with_interval(&source, ctx.timestamp, src_interval, src_rate);
    if probe_count > current_probes {
        return Err("Not enough probes".to_string());
    }
    do_launch_swarm(
        ctx, sender, source, 0, 0, target_base_id, 0,
        target.position_x, target.position_y, probe_count, current_probes, new_tick,
    )?;
    reschedule_planet_automation(ctx, source_planet_id);
    touch_active(ctx, sender);
    Ok(())
}

/// Super-probes to take a base from `current_level` to the next: 100·L², in super-probes
/// rather than probes, which is what makes it a hundred times a planet's price.
///
/// No Terraforming discount: no tech applies TO a base, only FROM one. A base standing in
/// its own influence still pays the full price, the same way a sun grants Construction to
/// the planets around it and produces nothing itself.
fn base_upgrade_cost(current_level: u32) -> u32 {
    balance::BASE_UPGRADE_COST_PER_LEVEL * current_level * current_level
}

player_reducer!(
    /// Spend a base's own garrison to raise its level, which raises both what it burns and
    /// what it pays.
    pub fn upgrade_base(base_id: u64) => upgrade_base_as
);

/// Shared logic for upgrading a base. Split out of `upgrade_base_as` so the Command
/// Center's `apply_base_action` applies exactly this and not a second copy of it — the
/// same reasoning that splits `do_upgrade_planet` from `upgrade_planet_as`.
// Deliberately NOT gated by `allow_action`, for the reason `do_upgrade_planet` states: the
// gate belongs only in the `#[reducer]` entry point.
fn do_upgrade_base(ctx: &ReducerContext, sender: Identity, base_id: u64) -> Result<(), String> {
    // Settle first: the drain up to now is owed energy at the OLD level, and the upgrade
    // must not backdate the new rate over time the base spent at the old one.
    settle_base(ctx, base_id);
    let base = ctx.db.base().base_id().find(base_id)
        .ok_or("Base not found")?;
    if base.owner_id != Some(sender) {
        return Err("You don't own this base".to_string());
    }
    if base.level >= MAX_LEVEL {
        return Err("Base is already at max level".to_string());
    }
    let cost = base_upgrade_cost(base.level);
    if base.units() < u64::from(cost) {
        return Err(format!("Not enough super-probes. Need {} but have {}", cost, base.units()));
    }
    put_base(ctx, Base {
        level: base.level + 1,
        ..base
    }.with_units(base.units() - u64::from(cost)));
    Ok(())
}

fn upgrade_base_as(ctx: &ReducerContext, sender: Identity, base_id: u64) -> Result<(), String> {
    do_upgrade_base(ctx, sender, base_id)?;
    touch_active(ctx, sender);
    Ok(())
}

// ── Base modules ─────────────────────────────────────────────────────────────

player_reducer!(
    /// Build the next step of one of a base's four module lines (0 energy, 1 radius,
    /// 2 launch, 3 defence). Free, and permanent: there is no reducer that removes or
    /// downgrades a module. The first build on a legacy base switches it to the module
    /// rules with every slot empty.
    pub fn build_base_module(base_id: u64, line: u8) => build_base_module_as
);

fn build_base_module_as(ctx: &ReducerContext, sender: Identity, base_id: u64, line: u8) -> Result<(), String> {
    let line = BaseLine::from_u8(line).ok_or("Unknown module line")?;
    let base = ctx.db.base().base_id().find(base_id).ok_or("Base not found")?;
    if base.owner_id != Some(sender) {
        return Err("You don't own this base".to_string());
    }
    // Settle first: ticks up to now are owed at the rate the base ran at, which for a
    // legacy base is the legacy curve, not the fit it is about to switch to.
    settle_base(ctx, base_id);
    // An owned base is never removed by a settle (it goes dormant), so it is still here.
    let base = ctx.db.base().base_id().find(base_id).ok_or("Base not found")?;
    let fit = next_step(base.fit(), base.extra_modules, line, base.level, owner_open_fit(ctx, sender))?;
    // The launch line is the one a player builds to USE right away, and a Shipyard on an
    // empty base can do nothing; asking for supply first keeps the build and the launch
    // rules the same.
    if line == BaseLine::Launch && base.units() == 0 {
        return Err("Supply the base first".to_string());
    }
    let step = fit.step(line);
    let (x, y) = (base.position_x, base.position_y);
    // `put_base` diffs what the base does to production, so a radius-line build under a
    // Habitat or Siphon settles and reschedules the planets it now covers.
    put_base(ctx, Base { modules: fit.pack(), ..base });
    let key = format!("log.built.{}", line.step_id(step));
    insert_log(ctx, sender, LOG_TYPE_BASE_MODULE, x, y, log_detail(&key, &[]));
    touch_active(ctx, sender);
    Ok(())
}

player_reducer!(
    /// Build a field effect onto a base: `upgrade_type` is its tech id (13 Habitat to 20
    /// Interdictor). Needs the base supplied and owned by the caller, level 1 or more of the
    /// effect, a radius step the caller has open, and the effect's slots free. Free, and
    /// permanent, like a module.
    pub fn build_base_field_effect(base_id: u64, upgrade_type: u8) => build_base_field_effect_as
);

fn build_base_field_effect_as(
    ctx: &ReducerContext,
    sender: Identity,
    base_id: u64,
    upgrade_type: u8,
) -> Result<(), String> {
    let fx = FieldEffect::from_tech(upgrade_type).ok_or("Not a field effect")?;
    let base = ctx.db.base().base_id().find(base_id).ok_or("Base not found")?;
    if base.owner_id != Some(sender) {
        return Err("You don't own this base".to_string());
    }
    // Settle first, as for a module: a legacy base's ticks up to now are owed at the legacy
    // rate. (It cannot take an effect anyway, having no radius step, but the order is the
    // same one every build follows.)
    settle_base(ctx, base_id);
    let base = ctx.db.base().base_id().find(base_id).ok_or("Base not found")?;
    if base.units() == 0 {
        return Err("Supply the base first".to_string());
    }
    let levels = tech_levels(ctx, sender);
    let (fit, extra) = add_field_effect(
        base.fit(),
        base.extra_modules,
        fx,
        base.level,
        levels[fx.tech() as usize],
        open_fit(|t| levels[t as usize]),
    )?;
    let (x, y) = (base.position_x, base.position_y);
    // A Habitat or Siphon changes production in the radius; `put_base` settles it first.
    put_base(ctx, Base { modules: fit.pack(), extra_modules: extra, ..base });
    let key = format!("log.built.{}", fx.id());
    insert_log(ctx, sender, LOG_TYPE_BASE_MODULE, x, y, log_detail(&key, &[]));
    touch_active(ctx, sender);
    Ok(())
}

/// The border toll for a launch leaving `source_galaxy` (`None` out in the void) toward
/// `target_galaxy`. From the void every galaxy is foreign, so its own toll applies; the
/// same fail-closed rule as `border_toll` for a missing row.
fn border_toll_from(ctx: &ReducerContext, source_galaxy: Option<u64>, target_galaxy: u64) -> u32 {
    match source_galaxy {
        Some(g) => border_toll(ctx, g, target_galaxy),
        None => ctx.db.galaxy().galaxy_id().find(target_galaxy)
            .map_or(UNREACHABLE_LOSS_PCT, |g| g.cross_loss_pct),
    }
}

/// The border toll a Warp Gate jump from `source` into `exit` pays on top of the jump loss:
/// the usual toll from the source gate's galaxy into the exit gate's, after the sender's
/// Navigation exactly as a launch from the source would get it. An exit gate out in the
/// void crosses no border. Without this a gate inside a galaxy, the sender's own or an
/// ally's, would let anything in without paying that galaxy's toll, closed ones included.
///
/// Mirrored client-side in `collectAttackSources` (GameCanvas.tsx).
fn jump_toll(ctx: &ReducerContext, source: &Base, exit: &Base, sender: Identity) -> u32 {
    toll_after_navigation(ctx, base_border_toll(ctx, source, exit), sender)
}

/// The undiscounted border toll between two bases: from `source`'s galaxy into `target`'s,
/// 0 for a target out in the void, which crosses no border. Shared by the Warp Gate jump
/// (`jump_toll`) and the base relay.
fn base_border_toll(ctx: &ReducerContext, source: &Base, target: &Base) -> u32 {
    let Some(target_galaxy) = base_galaxy(ctx, target) else {
        return 0;
    };
    border_toll_from(ctx, base_galaxy(ctx, source), target_galaxy)
}

/// `GateFacts` for `base`, as seen by `sender`.
fn gate_facts(ctx: &ReducerContext, base: &Base, sender: Identity) -> GateFacts {
    let owned_by_sender = base.owner_id == Some(sender);
    GateFacts {
        base_id: base.base_id,
        owned_by_sender,
        allied: !owned_by_sender && base.owner_id.is_some_and(|o| are_allied(ctx, sender, o)),
        supplied: base.units() > 0,
        fit: base_effective_fit(ctx, base),
    }
}

/// The sender's own base `base_id`, settled up to now, ready to launch from. Refuses a
/// base without a Shipyard and one holding nothing.
fn shipyard_source(ctx: &ReducerContext, sender: Identity, base_id: u64) -> Result<Base, String> {
    let base = ctx.db.base().base_id().find(base_id).ok_or("Source base not found")?;
    if base.owner_id != Some(sender) {
        return Err("You don't own the source base".to_string());
    }
    if !fit_has_shipyard(base_effective_fit(ctx, &base)) {
        return Err("This base has no Shipyard".to_string());
    }
    // The garrison has to be current before it is spent: upkeep up to now is burned (and
    // paid) first, exactly as an arrival or an upgrade settles before touching it.
    settle_base(ctx, base_id);
    let base = ctx.db.base().base_id().find(base_id).ok_or("Source base not found")?;
    if base.units() == 0 {
        return Err("Supply the base first".to_string());
    }
    Ok(base)
}

/// Where a Shipyard launch is aimed.
#[derive(Clone, Copy)]
enum ShipyardTarget {
    Sun(u64),
    BlackHole(u64),
}

/// The shared body of `launch_base_swarm` and `launch_base_swarm_at_black_hole`.
///
/// With `via_gate_id` 0 the swarm leaves the source base. Otherwise it jumps: the source
/// has to be the sender's own Warp Gate and `via` a different supplied gate of theirs or a
/// clan ally's (`jump_check`). `jump_loss_pct` of the exit gate is lost on the jump (less at an Anchor), then
/// the border toll into the exit gate's galaxy (`jump_toll`), and the rest leaves the exit
/// gate at once, at the exit gate's speed and paying the toll from
/// the exit gate's galaxy. The swarm stays the sender's and the exit gate's owner pays
/// nothing.
fn launch_from_shipyard(
    ctx: &ReducerContext,
    sender: Identity,
    source_base_id: u64,
    target: ShipyardTarget,
    probe_count: u64,
    via_gate_id: u64,
) -> Result<(), String> {
    let _player = ctx.db.player().identity().find(sender).ok_or("Player not found")?;
    let source = shipyard_source(ctx, sender, source_base_id)?;
    if probe_count == 0 || probe_count > source.units() {
        return Err("Not enough super-probes".to_string());
    }
    // Where the swarm actually departs from: the source, or the exit gate of a jump.
    // `jump` is the border toll into the exit gate's galaxy, `None` when flying direct.
    // `depart_raised_at` is the departing base's, for `base_galaxy_at`: the toll is priced
    // from the galaxy that base is native to, never from a disk generated around it.
    // `jump` carries the exit gate's border toll and its jump loss (`jump_loss_pct`).
    let (depart_x, depart_y, depart_raised_at, jump) = if via_gate_id == 0 {
        (source.position_x, source.position_y, source.raised_at, None)
    } else {
        let via = ctx.db.base().base_id().find(via_gate_id).ok_or("Gate not found")?;
        let via_facts = gate_facts(ctx, &via, sender);
        jump_check(gate_facts(ctx, &source, sender), via_facts)?;
        let gate_toll = jump_toll(ctx, &source, &via, sender);
        if gate_toll >= UNREACHABLE_LOSS_PCT {
            return Err(UNREACHABLE_GALAXY_ERR.to_string());
        }
        (via.position_x, via.position_y, via.raised_at, Some((gate_toll, jump_loss_pct(via_facts.fit))))
    };
    let jumped = jump.is_some();

    let (kind, target_x, target_y, target_galaxy, target_owner, target_id) = match target {
        ShipyardTarget::Sun(sun_id) => {
            let sun = ctx.db.sun2().sun_id().find(sun_id).ok_or("Target sun not found")?;
            (LaunchKind::BaseSun, sun.position_x, sun.position_y, sun.galaxy_id, sun.owner_id, sun_id)
        }
        ShipyardTarget::BlackHole(galaxy_id) => {
            let bh = ctx.db.black_hole().galaxy_id().find(galaxy_id).ok_or("Black hole not found")?;
            (LaunchKind::BaseBlackHole, bh.position_x, bh.position_y, galaxy_id, bh.owner_id, galaxy_id)
        }
    };
    nap::refuse_launch(ctx, sender, target_owner)?;

    // Two different questions about where the swarm departs. Speed is geometry: it flies
    // at whatever speed the disk it is standing in gives. The toll is ownership of the
    // border: a base that predates the galaxy around it pays that galaxy's toll as if it
    // stood outside it.
    let depart_galaxy = galaxy_containing(ctx, depart_x, depart_y);
    let toll_galaxy = base_galaxy_at(ctx, depart_x, depart_y, depart_raised_at);
    let toll = toll_after_navigation(ctx, border_toll_from(ctx, toll_galaxy, target_galaxy), sender);
    let Some(floor) = payload_floor(kind, 0, toll) else {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    };
    let floor = match jump {
        Some((jt, loss)) => before_jump(u64::from(floor), jt, loss).unwrap_or(u64::MAX),
        None => u64::from(floor),
    };
    if probe_count < floor {
        return Err(match target {
            ShipyardTarget::Sun(_) => format!("Need at least {} super-probes to reach that sun", floor),
            ShipyardTarget::BlackHole(_) => format!("Need at least {} super-probes to attack that black hole", floor),
        });
    }
    // Without a jump, trim to what survives the border whole, as the sun launches do; the
    // base keeps the rest. A jump halves and pays its own toll first, so its payload is
    // spent as asked.
    let cost = launch_spec::base_unit_cost(kind);
    let spent = if jumped {
        probe_count
    } else {
        loss_free_payload(probe_count, cost, toll).unwrap_or(probe_count)
    };
    let flying = match jump {
        Some((jt, loss)) => after_jump(spent, jt, loss),
        None => spent,
    };
    let launched = apply_cross_galaxy_loss(flying, toll);

    let dist_gu = distance_grid_units(depart_x, depart_y, target_x, target_y);
    let arrival_time = compute_arrival_time(ctx, dist_gu, depart_x, depart_y, depart_galaxy, sender, true, (target_x, target_y));
    let remaining = source.units() - spent;
    put_base(ctx, source.with_units(remaining));

    let swarm = ctx.db.sun_swarm2().insert(SunSwarm {
        swarm_id: 0,
        owner_id: sender,
        source_x: depart_x,
        source_y: depart_y,
        target_x,
        target_y,
        target_sun_id: target_id,
        probe_count: 0,
        probe_count_hi: 0,
        launch_time: ctx.timestamp,
        arrival_time,
        target_black_hole: matches!(target, ShipyardTarget::BlackHole(_)),
        from_base: true,
        target_base_id: 0,
    }.with_probes(launched));
    ctx.db.sun_swarm_arrival_schedule().insert(SunSwarmArrivalSchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(arrival_time),
        swarm_id: swarm.swarm_id,
    });

    if let Some(defender_id) = target_owner.filter(|&d| d != sender && !are_allied(ctx, sender, d)) {
        let attacker_name = username_for_identity(ctx, sender);
        let (log_type, key) = match target {
            ShipyardTarget::Sun(_) => (LOG_TYPE_SUN_INCOMING, "log.incoming"),
            ShipyardTarget::BlackHole(_) => (LOG_TYPE_BH_INCOMING, "log.bhIncoming"),
        };
        insert_log_from(
            ctx, defender_id, log_type, target_x, target_y,
            primary_identity(ctx, sender),
            log_detail(key, &[&attacker_name, &launched.to_string()]),
        );
    }
    touch_active(ctx, sender);
    Ok(())
}

send_reducer!(
    kind = LaunchKind::BaseSun, count = probe_count;
    /// Launch super-probes from a Shipyard base at a sun, the way a sun does. With
    /// `via_gate_id` nonzero the swarm jumps through that Warp Gate first; 0 flies direct.
    pub fn launch_base_swarm(source_base_id: u64, target_sun_id: u64, probe_count: u64, via_gate_id: u64) => launch_base_swarm_as
);

fn launch_base_swarm_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_base_id: u64,
    target_sun_id: u64,
    probe_count: u64,
    via_gate_id: u64,
) -> Result<(), String> {
    launch_from_shipyard(ctx, sender, source_base_id, ShipyardTarget::Sun(target_sun_id), probe_count, via_gate_id)
}

send_reducer!(
    kind = LaunchKind::BaseBlackHole, count = probe_count;
    /// Launch super-probes from a Shipyard base at a galaxy's black hole. They convert
    /// MEGAPROBE_COST:1 on arrival, as from a sun. `via_gate_id` as for `launch_base_swarm`.
    pub fn launch_base_swarm_at_black_hole(source_base_id: u64, target_galaxy_id: u64, probe_count: u64, via_gate_id: u64) => launch_base_swarm_at_black_hole_as
);

fn launch_base_swarm_at_black_hole_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_base_id: u64,
    target_galaxy_id: u64,
    probe_count: u64,
    via_gate_id: u64,
) -> Result<(), String> {
    launch_from_shipyard(ctx, sender, source_base_id, ShipyardTarget::BlackHole(target_galaxy_id), probe_count, via_gate_id)
}

player_reducer!(
    /// Jump super-probes from the caller's own Warp Gate straight into another friendly
    /// gate's garrison: WARP_GATE_LOSS_PCT is lost (ANCHOR_JUMP_LOSS_PCT into an Anchor), then the border toll into that gate's
    /// galaxy (`jump_toll`), and the rest lands at once, as a reinforcement. How super-probes move between your own gates, or to an ally.
    pub fn jump_to_gate(source_base_id: u64, gate_base_id: u64, probe_count: u64) => jump_to_gate_as
);

fn jump_to_gate_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_base_id: u64,
    gate_base_id: u64,
    probe_count: u64,
) -> Result<(), String> {
    let _player = ctx.db.player().identity().find(sender).ok_or("Player not found")?;
    let source = ctx.db.base().base_id().find(source_base_id).ok_or("Source base not found")?;
    if source.owner_id != Some(sender) {
        return Err("You don't own the source gate".to_string());
    }
    settle_base(ctx, source_base_id);
    let source = ctx.db.base().base_id().find(source_base_id).ok_or("Source base not found")?;
    let gate = ctx.db.base().base_id().find(gate_base_id).ok_or("Gate not found")?;
    let gate_facts_now = gate_facts(ctx, &gate, sender);
    jump_check(gate_facts(ctx, &source, sender), gate_facts_now)?;
    if probe_count == 0 || probe_count > source.units() {
        return Err("Not enough super-probes".to_string());
    }
    let toll = jump_toll(ctx, &source, &gate, sender);
    let loss = jump_loss_pct(gate_facts_now.fit);
    let Some(min) = before_jump(1, toll, loss) else {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    };
    let landed = after_jump(probe_count, toll, loss);
    if landed == 0 {
        return Err(format!("Need at least {} super-probes to jump", min));
    }
    let remaining = source.units() - probe_count;
    put_base(ctx, source.with_units(remaining));
    // A friendly gate, so this adds to its garrison: `resolve_base_combat` short-circuits
    // to reinforcement for the owner and for an ally alike.
    apply_base_combat(ctx, gate_base_id, sender, landed);
    touch_active(ctx, sender);
    Ok(())
}

/// Combat at a base, mirroring `apply_sun_combat`. The arriving count is already in
/// super-probes (the swarm converted on arrival).
///
/// Uses `resolve_base_combat`: no probe tech applies at a base in either direction, but its
/// own defence line and its owner's Ramparts do. Nothing here knows or cares who raised the base: a dormant base holds
/// nothing, so any enemy payload takes it. Also the landing of a Warp Gate jump into a
/// gate, which is why allied arrivals simply add to the garrison.
fn apply_base_combat(ctx: &ReducerContext, base_id: u64, attacker: Identity, arriving: u64) {
    apply_base_combat_at(ctx, base_id, attacker, arriving, None);
}

/// `apply_base_combat` with the defence percentage forced. `grant_base` passes 100 so a
/// granted base ends up holding exactly what was asked, whatever the base has built.
fn apply_base_combat_at(
    ctx: &ReducerContext,
    base_id: u64,
    attacker: Identity,
    arriving: u64,
    def_pct: Option<u32>,
) {
    // Settle first so the drain up to this moment is applied, and its energy paid, before
    // the garrison is fought over. A neutral base that drained to nothing on the way is
    // already gone; an owned one is dormant and still here.
    settle_base(ctx, base_id);
    let Some(base) = ctx.db.base().base_id().find(base_id) else { return };

    let allied = base.owner_id.map_or(false, |def| are_allied(ctx, attacker, def));
    // A forced percentage (a grant) is the whole defence: no Ramparts on top of it.
    let (def_pct, ramparts) = match def_pct {
        Some(pct) => (pct, 0),
        None => (
            fit_defence_pct(base_effective_fit(ctx, &base)),
            base.owner_id.map_or(0, |o| get_player_upgrade_level(ctx, o, TECH_RAMPARTS)),
        ),
    };
    let (new_count, new_owner) =
        resolve_base_combat(base.units(), base.owner_id, arriving, attacker, allied, def_pct, ramparts);
    let prev_owner = base.owner_id;
    let ownership_changed = new_owner != prev_owner;
    let (px, py) = (base.position_x, base.position_y);

    // A base that was empty had no clock running; restart it now so the first tick is
    // a minute after this delivery, not a charge for the time it stood dormant.
    let last_update_tick = if base.units() == 0 { ctx.timestamp } else { base.last_update_tick };
    put_base(ctx, Base { owner_id: new_owner, last_update_tick, ..base }.with_units(new_count));

    let is_enemy_attack = Some(attacker) != prev_owner && prev_owner.is_some() && !allied;
    if is_enemy_attack {
        if let Some(defender_id) = prev_owner {
            let attacker_name = username_for_identity(ctx, attacker);
            insert_log_from(
                ctx, defender_id, LOG_TYPE_ATTACKED, px, py,
                primary_identity(ctx, attacker),
                log_detail("log.sentProbes", &[&attacker_name, &arriving.to_string()]),
            );
        }
    }
    if ownership_changed {
        log_ownership_flip(ctx, &BASE_FLIP_LOGS, prev_owner, new_owner, attacker, px, py);
    }
    // A tie leaves the garrison at zero: an owned base is now dormant and stays, a neutral
    // one has nothing left to burn and nobody to keep it.
    if new_count == 0 && new_owner.is_none() {
        remove_base(ctx, base_id);
        return;
    }
    // The garrison grew or changed hands: a relay on it may now have something to send (a
    // capture already took the relay down in `put_base`).
    reschedule_base_automation(ctx, base_id);
}

// ── Giving a body to a clanmate ───────────────────────────────────────────────
//
// A handover is a conquest with the combat taken out: the body keeps its probes and its
// level, and every ownership-derived side effect the capture paths perform is performed
// here too, in the same order. That is the whole design constraint — a given body and a
// captured body must end up in states nothing downstream can tell apart.
//
// All four are deliberately NOT gated by `allow_action`: the gate lives at the
// `#[reducer]` boundary in `give_bodies`, so one gesture costs one token no matter how
// many bodies it moves.
//
// None of them writes a log either, and that is not an oversight. `give_bodies` moves up
// to BULK_MAX_BODIES bodies in one call, and one row per body would blow past
// MAX_LOGS_PER_PLAYER — erasing the recipient's whole log history behind the gift — and
// fan out as one push notification per body. They return the body's position so the
// caller can write ONE summary entry per side, the shape `LOG_TYPE_COMMAND` already uses
// for a Command Center run.

/// Hand one planet to `to`.
///
/// A gift counts toward the conquest quests, because `recount_planets` — which this must
/// call for the leaderboard counts to be right — is also where `evaluate_quests` runs.
/// Suppressing that would need a second recount entry point for the sake of a one-off ten
/// credit tutorial reward, which is not worth a mechanism. Leaving this note here so
/// nobody "fixes" it later.
///
/// In-flight swarms are deliberately untouched. The giver's swarm already inbound at this
/// planet now reinforces instead of attacking (they are clanmates); the giver's swarm
/// launched FROM here still arrives for the giver, which is right because those probes
/// were paid for before the gift; a third party's swarm now hits the recipient, which is
/// the point of a transfer. This is NOT `release_player_assets`, which deletes swarms only
/// because the identity is disappearing entirely.
fn give_planet_as(
    ctx: &ReducerContext,
    sender: Identity,
    to: Identity,
    planet_id: u64,
) -> Result<(i32, i32), String> {
    let planet = require_own_planet(
        ctx, sender, planet_id,
        "Planet not found",
        "You don't own this planet",
    )?;
    // The recipient half of the gate was proven once by the caller, so this can only fail
    // on the self check. Passing it through the same function anyway keeps one list of
    // reasons a gift is refused.
    gift_eligibility(sender, to, true, true)?;

    // Materialize production BEFORE the flip. `effective_interval_and_rate` resolves the
    // Construction boost through the planet's *owner*, so flipping first would pay the
    // giver's elapsed time at the recipient's rate.
    let (interval, rate) = effective_interval_and_rate(ctx, &planet);
    let (current_probes, new_tick) =
        apply_production_with_interval(&planet, ctx.timestamp, interval, rate);
    let pos_x = planet.position_x;
    let pos_y = planet.position_y;

    put_planet(ctx, Planet {
        owner_id: Some(to),
        last_update_tick: new_tick,
        ..planet
    }.with_probes(current_probes));

    recount_planets(ctx, sender);
    recount_planets(ctx, to);
    // After the flip, so step 4 of the rescheduler sees the owner mismatch and deletes the
    // giver's upgrade/attack automation. An attack automation is a standing order to spend
    // the RECIPIENT's probes at a target the giver picked, so it must not survive.
    reschedule_planet_automation(ctx, planet_id);
    Ok((pos_x, pos_y))
}

/// Hand one base to `to`. A base is ordinary territory, unlike a comet, which has no gift
/// kind at all because it expires out from under the recipient within the hour.
///
/// Settling before the flip is the base counterpart of materializing a planet's production
/// before its flip: the drain up to now is owed to the CURRENT owner, not the recipient.
fn give_base_as(
    ctx: &ReducerContext,
    sender: Identity,
    to: Identity,
    base_id: u64,
) -> Result<(i32, i32), String> {
    settle_base(ctx, base_id);
    let base = ctx.db.base().base_id().find(base_id)
        .ok_or("Base not found")?;
    if base.owner_id != Some(sender) {
        return Err("You don't own this base".to_string());
    }
    gift_eligibility(sender, to, true, true)?;
    let (pos_x, pos_y) = (base.position_x, base.position_y);
    put_base(ctx, Base { owner_id: Some(to), ..base });
    Ok((pos_x, pos_y))
}

/// Hand one sun to `to`. Mirrors the ownership-flip half of `apply_sun_combat`.
///
/// Nothing to materialize: a sun's garrison changes only through combat, so `probe_count`
/// carries over untouched and `last_update_tick` is stamped to now exactly as a capture
/// stamps it.
fn give_sun_as(
    ctx: &ReducerContext,
    sender: Identity,
    to: Identity,
    sun_id: u64,
) -> Result<(i32, i32), String> {
    let sun = require_own_sun(ctx, sender, sun_id, "Sun not found", "You don't own this sun")?;
    gift_eligibility(sender, to, true, true)?;

    let pos_x = sun.position_x;
    let pos_y = sun.position_y;
    put_sun(ctx, Sun {
        owner_id: Some(to),
        ..sun
    });

    recount_suns(ctx, sender);
    recount_suns(ctx, to);
    // Who holds the sun decides which nearby planets see a *friendly* one, and thus which
    // get the Construction production boost. Re-read the row first, as `apply_sun_combat`
    // does, so the reschedule runs against the new owner.
    if let Some(updated) = ctx.db.sun2().sun_id().find(sun_id) {
        reschedule_planets_near_sun(ctx, &updated);
    }
    reschedule_sun_automation(ctx, sun_id);
    Ok((pos_x, pos_y))
}

/// Hand one black hole to `to`. The shortest of the four, and correctly so.
///
/// No recount: `Player` carries no black-hole count. No reschedule: a relay aimed at a
/// black hole lives on the source sun and is validated against that sun's owner, never
/// against the target's. `process_sun_swarm_black_hole_arrival` does neither either.
///
/// The raw `update` is right here — `BlackHole` has no `owner_key` mirror and therefore no
/// `put_` helper, which is why the "only four writers" rule covers planets and suns only.
fn give_black_hole_as(
    ctx: &ReducerContext,
    sender: Identity,
    to: Identity,
    galaxy_id: u64,
) -> Result<(i32, i32), String> {
    let bh = ctx.db.black_hole().galaxy_id().find(galaxy_id)
        .ok_or("Black hole not found")?;
    if bh.owner_id != Some(sender) {
        return Err("You don't own this black hole".to_string());
    }
    gift_eligibility(sender, to, true, true)?;

    let pos_x = bh.position_x;
    let pos_y = bh.position_y;
    put_black_hole(ctx, BlackHole {
        owner_id: Some(to),
        ..bh
    });

    Ok((pos_x, pos_y))
}

/// Resolve a super-probe force of `arriving` arriving at `sun` from `attacker`:
/// run combat via the shared `resolve_combat`, emit the support/attack/conquer/lose
/// logs, write the sun back, and keep every ownership-derived side effect in sync —
/// sun counts, the owner's energy tick, the Construction production boost of nearby
/// planets, and this sun's relay automation.
///
/// Shared by BOTH arrival paths — a planet probe-swarm (converted SUPERPROBE_COST:1)
/// and a sun super-probe swarm — so a sun capture behaves identically no matter which
/// kind of swarm caused it. (Previously only the sun-swarm path refreshed nearby
/// planets' production boost; unifying here fixes that inconsistency.)
/// `bombard_level` is the attacker's Bombard for a swarm launched from one of their bases,
/// 0 for anything else; see `resolve_bombard_combat`.
fn apply_sun_combat(ctx: &ReducerContext, sun: Sun, attacker: Identity, arriving: u64, bombard_level: u32) {
    let old_owner = sun.owner_id;
    let sun_id = sun.sun_id;
    let pos_x = sun.position_x;
    let pos_y = sun.position_y;

    let allied = old_owner.map_or(false, |def_id| are_allied(ctx, attacker, def_id));
    let (new_count, new_owner) =
        resolve_bombard_combat(sun.probes(), old_owner, arriving, attacker, allied, bombard_level);

    // ── Pre-flip logs (support / attack against the current defender) ──
    if allied && Some(attacker) != old_owner {
        if let Some(defender_id) = old_owner {
            let supporter_name = username_for_identity(ctx, attacker);
            insert_log_from(
                ctx, defender_id, LOG_TYPE_SUN_SUPPORTED, pos_x, pos_y,
                primary_identity(ctx, attacker),
                log_detail("log.sentSuperProbes", &[&supporter_name, &arriving.to_string()]),
            );
        }
    } else if let Some(defender_id) = old_owner {
        if attacker != defender_id {
            let attacker_name = username_for_identity(ctx, attacker);
            insert_log_from(
                ctx, defender_id, LOG_TYPE_SUN_ATTACKED, pos_x, pos_y,
                primary_identity(ctx, attacker),
                log_detail("log.sentSuperProbes", &[&attacker_name, &arriving.to_string()]),
            );
        }
    }

    put_sun(ctx, Sun {
        owner_id: new_owner,
        ..sun
    }.with_probes(new_count));

    // ── Ownership flip: logs, counts, energy tick, nearby-planet boosts ──
    if new_owner != old_owner {
        log_ownership_flip(ctx, &SUN_FLIP_LOGS, old_owner, new_owner, attacker, pos_x, pos_y);
        if let Some(old) = old_owner {
            recount_suns(ctx, old);
        }
        if let Some(new_id) = new_owner {
            recount_suns(ctx, new_id);
        }
        // Nothing to schedule for the energy payout: `process_sun_production` reads
        // ownership off the sun rows on its own tick, so a change of hands is picked up
        // by the next one.
        //
        // Ownership decides which nearby planets see a *friendly* sun (and thus get the
        // Construction production boost), so refresh their automation timing.
        if let Some(updated) = ctx.db.sun2().sun_id().find(sun_id) {
            reschedule_planets_near_sun(ctx, &updated);
        }
    }

    // Garrison changed — a relay automation on this sun may now fire.
    reschedule_sun_automation(ctx, sun_id);
}

/// Resolve a planet probe-swarm arriving at a sun. The arriving probes convert at
/// SUPERPROBE_COST:1 into super-probes (remainder lost), which then fight the sun's
/// garrison via the shared `apply_sun_combat`. Sun ownership can flip on a win.
fn process_swarm_sun_arrival(ctx: &ReducerContext, swarm: Swarm) {
    let owner_id = swarm.owner_id;
    let Some(target) = ctx.db.sun2().sun_id().find(swarm.target_sun_id) else {
        ctx.db.swarm().swarm_id().delete(swarm.swarm_id);
        return;
    };
    ctx.db.swarm().swarm_id().delete(swarm.swarm_id);

    // Convert ordinary probes into super-probes; any sub-cost remainder is lost
    // (the sink that drains hoards). A swarm too small to make one super-probe
    // simply fizzles.
    let conversion_cost = superprobe_conversion_cost(ctx, owner_id);
    let arriving = swarm.probes() / u64::from(conversion_cost);
    if arriving == 0 {
        return;
    }

    apply_sun_combat(ctx, target, owner_id, arriving, 0);
}

/// A probe swarm reaching a comet.
///
/// Behaviour-preserving: a comet used to be a planet row and fought through the ordinary
/// planet path, so the defender's Defence and Toughness apply when it sits inside a friendly
/// sun's radius, and the attacker's Assault and Salvage apply from where the swarm launched.
/// Quietly dropping either would be a balance change smuggled into a table move.
///
/// What it does NOT do is materialize production: a comet produces nothing, which used to be
/// a zero-rate branch in `interval_and_rate_near` and is now the absence of the columns that
/// would have carried it.
fn process_swarm_meteorite_arrival(ctx: &ReducerContext, swarm: Swarm) {
    let meteorite_id = swarm.target_meteorite_id;
    if ctx.db.meteorite2().meteorite_id().find(meteorite_id).is_none() {
        ctx.db.swarm().swarm_id().delete(swarm.swarm_id);
        return;
    }
    let arriving = swarm.probes();
    if arriving == 0 {
        ctx.db.swarm().swarm_id().delete(swarm.swarm_id);
        return;
    }
    apply_meteorite_combat(ctx, meteorite_id, swarm.owner_id, arriving);
    ctx.db.swarm().swarm_id().delete(swarm.swarm_id);
}

/// Combat at a comet, mirroring `apply_base_combat`'s shape: takes an id and re-finds the
/// row, so a caller with only the id (the arrival path, and `grant_meteorite`) needs nothing
/// else in hand.
///
/// Unlike a base, a comet fights through the full tech-scaled resolver: Defence and
/// Toughness are the defender's, Assault and Salvage the attacker's, exactly as on a planet.
fn apply_meteorite_combat(
    ctx: &ReducerContext,
    meteorite_id: u64,
    attacker: Identity,
    arriving: u64,
) {
    let Some(target) = ctx.db.meteorite2().meteorite_id().find(meteorite_id) else { return };
    let allied = target.owner_id.map_or(false, |def| are_allied(ctx, attacker, def));
    let (defense_level, toughness_level) = defender_levels(ctx, target.owner_id);
    let (assault_level, salvage_level) = attacker_levels(ctx, attacker);
    let (new_count, new_owner) = resolve_planet_combat(
        target.probes(), target.owner_id, arriving, attacker, allied,
        defense_level, toughness_level, assault_level, salvage_level,
    );
    let prev_owner = target.owner_id;
    let ownership_changed = new_owner != prev_owner;
    let (px, py) = (target.position_x, target.position_y);
    put_meteorite(ctx, Meteorite { owner_id: new_owner, ..target }.with_probes(new_count));

    let is_enemy_attack = Some(attacker) != prev_owner && prev_owner.is_some() && !allied;
    if is_enemy_attack {
        if let Some(defender_id) = prev_owner {
            let attacker_name = username_for_identity(ctx, attacker);
            insert_log_from(
                ctx, defender_id, LOG_TYPE_ATTACKED, px, py,
                primary_identity(ctx, attacker),
                log_detail("log.sentProbes", &[&attacker_name, &arriving.to_string()]),
            );
        }
    }
    if allied && Some(attacker) != prev_owner {
        if let Some(defender_id) = prev_owner {
            let supporter_name = username_for_identity(ctx, attacker);
            insert_log_from(
                ctx, defender_id, LOG_TYPE_SUPPORTED, px, py,
                primary_identity(ctx, attacker),
                log_detail("log.sentProbes", &[&supporter_name, &arriving.to_string()]),
            );
        }
    }
    if ownership_changed {
        log_ownership_flip(ctx, &PLANET_FLIP_LOGS, prev_owner, new_owner, attacker, px, py);
    }
}

/// The defender's Defense and Toughness levels, (0, 0) for a neutral body.
fn defender_levels(ctx: &ReducerContext, owner: Option<Identity>) -> (u32, u32) {
    owner.map_or((0, 0), |def| (
        get_player_upgrade_level(ctx, def, TECH_DEFENSE),
        get_player_upgrade_level(ctx, def, TECH_TOUGHNESS),
    ))
}

/// The attacker's Assault and Salvage levels.
fn attacker_levels(ctx: &ReducerContext, attacker: Identity) -> (u32, u32) {
    (
        get_player_upgrade_level(ctx, attacker, TECH_ASSAULT),
        get_player_upgrade_level(ctx, attacker, TECH_SALVAGE),
    )
}

/// A probe swarm reaching a base. The payload converts at the FLAT `SUPERPROBE_COST` — no
/// Conversion discount, because no tech applies to a base — and the remainder below a whole
/// super-probe is lost, exactly as it is at a sun.
fn process_swarm_base_arrival(ctx: &ReducerContext, swarm: Swarm) {
    let arriving = swarm.probes() / u64::from(SUPERPROBE_COST);
    land_swarm_on_base(ctx, swarm.target_base_id, swarm.owner_id, arriving, || {
        ctx.db.swarm().swarm_id().delete(swarm.swarm_id);
    });
}

/// Land `arriving` super-probes of `attacker`'s on a base and drop the swarm that carried
/// them. Shared by a planet's swarm and a base relay's, which sit in different tables:
/// `delete_swarm` removes the row from whichever one it is.
///
/// The fight comes BEFORE the row goes. Combat settles the base first, and an abandoned site
/// (neutral, empty) that saw nothing inbound would be removed by that settle, so the swarm it
/// was kept standing for would land on nothing (`remove_base`). A base already gone takes no
/// landing; the swarm is just dropped.
fn land_swarm_on_base(
    ctx: &ReducerContext,
    base_id: u64,
    attacker: Identity,
    arriving: u64,
    delete_swarm: impl FnOnce(),
) {
    if arriving > 0 {
        apply_base_combat(ctx, base_id, attacker, arriving);
    }
    delete_swarm();
    // This may have been the last swarm keeping an abandoned site standing: a payload below
    // one super-probe, or a tie that left it empty.
    if ctx.db.base().base_id().find(base_id).is_some_and(|b| neutral_base_is_empty(&b)) {
        remove_base(ctx, base_id);
    }
}

#[reducer]
pub fn process_swarm_arrival(ctx: &ReducerContext, job: SwarmArrivalSchedule) {
    if !is_scheduler(ctx, "process_swarm_arrival") { return; }
    let Some(swarm) = ctx.db.swarm().swarm_id().find(job.swarm_id) else {
        return;
    };
    if nap::swarm_lands_on_pact(ctx, &swarm) { return; }
    if swarm.target_sun_id != 0 {
        process_swarm_sun_arrival(ctx, swarm);
        return;
    }
    if swarm.target_base_id != 0 {
        process_swarm_base_arrival(ctx, swarm);
        return;
    }
    if swarm.target_meteorite_id != 0 {
        process_swarm_meteorite_arrival(ctx, swarm);
        return;
    }
    let Some(target) = ctx.db.planet().planet_id().find(swarm.target_planet_id) else {
        ctx.db.swarm().swarm_id().delete(swarm.swarm_id);
        return;
    };
    let arriving_probes = swarm.probes();
    if arriving_probes == 0 {
        ctx.db.swarm().swarm_id().delete(swarm.swarm_id);
        return;
    }
    let (interval, rate) = effective_interval_and_rate(ctx, &target);
    let (current_probes, new_tick) = apply_production_with_interval(&target, ctx.timestamp, interval, rate);
    let allied = target.owner_id.map_or(false, |def_id| are_allied(ctx, swarm.owner_id, def_id));
    // Both sides' tech applies wherever the fight is, read on arrival, and so do the field
    // effects around the launch point and the planet.
    let (defense_level, toughness_level) = defender_levels(ctx, target.owner_id);
    let (assault_level, salvage_level) = attacker_levels(ctx, swarm.owner_id);
    let (att_field, def_field) = planet_combat_fields(
        ctx,
        (swarm.source_x, swarm.source_y),
        (target.position_x, target.position_y),
        swarm.owner_id,
        target.owner_id,
        allied,
    );
    let (new_count, new_owner) = resolve_planet_combat_in_field(
        current_probes, target.owner_id, arriving_probes, swarm.owner_id, allied,
        defense_level, toughness_level, assault_level, salvage_level, att_field, def_field,
    );
    // Preserve partial production/decay progress through combat: `new_tick` only
    // advanced by whole consumed ticks, so the sub-interval remainder carries over
    // even when ownership changes. Probes arriving must not reset the timer.
    let ownership_changed = new_owner != target.owner_id;
    let final_tick = new_tick;
    let prev_owner = target.owner_id;
    put_planet(ctx, Planet {
        owner_id: new_owner,
        last_update_tick: final_tick,
        ..target
    }.with_probes(new_count));
    ctx.db.swarm().swarm_id().delete(swarm.swarm_id);

    // ── Game Logs ──
    let is_enemy_attack = Some(swarm.owner_id) != prev_owner && prev_owner.is_some() && !allied;
    if is_enemy_attack {
        // "attacked" log for the defender
        if let Some(defender_id) = prev_owner {
            let attacker_name = username_for_identity(ctx, swarm.owner_id);
            insert_log_from(
                ctx, defender_id, LOG_TYPE_ATTACKED,
                target.position_x, target.position_y,
                primary_identity(ctx, swarm.owner_id),
                log_detail("log.sentProbes", &[&attacker_name, &arriving_probes.to_string()]),
            );
        }
    }
    if allied && Some(swarm.owner_id) != prev_owner {
        if let Some(defender_id) = prev_owner {
            let supporter_name = username_for_identity(ctx, swarm.owner_id);
            insert_log_from(
                ctx, defender_id, LOG_TYPE_SUPPORTED,
                target.position_x, target.position_y,
                primary_identity(ctx, swarm.owner_id),
                log_detail("log.sentProbes", &[&supporter_name, &arriving_probes.to_string()]),
            );
        }
    }
    if ownership_changed {
        log_ownership_flip(
            ctx, &PLANET_FLIP_LOGS, prev_owner, new_owner, swarm.owner_id,
            target.position_x, target.position_y,
        );
    }
    // Probes moved from one of the player's planets to another: the gather quest. No-op once
    // claimed (see `complete_quest`).
    if prev_owner == Some(swarm.owner_id) {
        complete_quest(ctx, swarm.owner_id, QUEST_GATHER);
    }

    // Update planet_count for ownership changes (recount from DB for consistency)
    if ownership_changed {
        if let Some(prev) = prev_owner {
            recount_planets(ctx, prev);
        }
        if let Some(new_id) = new_owner {
            recount_planets(ctx, new_id);
        }
        // Sun ownership no longer depends on nearby planet control, so capturing a
        // planet near a sun does not change who holds the sun.
    }

    // Probes arrived — re-evaluate automation for this planet.
    // Even if ownership didn't change, probe counts changed (defender lost probes
    // or got reinforced), so the schedule needs recomputing.
    if new_owner.is_some() {
        reschedule_planet_automation(ctx, swarm.target_planet_id);
    }
}

// Losing your last planet no longer eliminates you. In an infinite, multi-galaxy
// world there is no scarcity reason to evict a player for being conquered — they
// keep their identity (and any suns/swarms/black hole) and can rebuild or choose to
// respawn. Elimination is now only ever deliberate: manual `restart_player`,
// guest-inactivity `process_guest_decay`, home-galaxy `collapse_galaxy`, and admin
// `reset_world`.

// ── Galaxy collapse (the win) ─────────────────────────────────────────────────

/// Record a galaxy collapse as prestige: +1 `collapse_count`, which permanently raises
/// this player's per-sun energy income to `1 + collapse_count` per production tick (see
/// `sun_energy_per_tick`). Returns the new count, or `None` when there is no player row to
/// raise.
///
/// This is the entire reward for a collapse. No energy is granted, so nothing lands in
/// `total_energy` or `player_private.energy` here, and no credits are paid either.
///
/// Clan-wide, for the members who earned it: allied suns count toward the collapse
/// requirement (`galaxy_sun_control`), so taking a galaxy is a joint effort, and
/// `collapse_prestige_recipients` pays every ally holding one of those suns rather than
/// only whoever owns the black hole.
fn grant_collapse_prestige(ctx: &ReducerContext, player_id: Identity) -> Option<u32> {
    let p = ctx.db.player().identity().find(player_id)?;
    let collapse_count = p.collapse_count.saturating_add(1);
    ctx.db.player().identity().update(Player { collapse_count, ..p });
    Some(collapse_count)
}

/// Everyone a collapse pays: the collapser plus every clan ally holding a sun in the
/// galaxy (`GalaxySunControl::friendly_owners`, already sorted and deduped).
///
/// The collapser is always included, even holding no sun at all. A galaxy with no suns is
/// collapsible (`collapse_with_no_suns_is_allowed`), and the black hole is theirs either
/// way.
///
/// Sorted, because the caller writes a log row per recipient: auto-inc ids and
/// `MAX_LOGS_PER_PLAYER` pruning both depend on insertion order, and the ally set arrives
/// from a `HashSet` whose iteration order is not stable.
fn collapse_prestige_recipients(collapser: Identity, friendly_owners: &[Identity]) -> Vec<Identity> {
    let mut out = friendly_owners.to_vec();
    if let Err(at) = out.binary_search(&collapser) {
        out.insert(at, collapser);
    }
    out
}

/// Pay everyone who earned this galaxy, then remove it (`destroy_galaxy`).
fn collapse_galaxy(
    ctx: &ReducerContext,
    galaxy_id: u64,
    collapser: Identity,
    friendly_owners: &[Identity],
    black_hole_x: i32,
    black_hole_y: i32,
) {
    // Reward first. Must happen before the deletions below: both read rows that survive the
    // collapse, but keeping them first also means any future reward that inspects the doomed
    // galaxy sees it intact — and `friendly_owners` was read off suns this is about to
    // delete. Deliberately not gated on a verified email, matching
    // `process_meteorite_expiry`: a guest can win, and gating the prize would drop it
    // silently. `collapser` comes from `acting_identity` and the ally identities from
    // `clan_member`, so both are account identities already and need no
    // `primary_identity` resolution.
    for recipient in collapse_prestige_recipients(collapser, friendly_owners) {
        let Some(level) = grant_collapse_prestige(ctx, recipient) else { continue };
        // Allies did not click anything, so the log row is the only place they learn their
        // income went up. LOG_TYPE_BH_COLLAPSED rather than a new type: the title is
        // already "Galaxy Collapsed" in every locale, and only the sentence differs from
        // the unpaid instability collapse.
        insert_log(
            ctx, recipient, LOG_TYPE_BH_COLLAPSED, black_hole_x, black_hole_y,
            log_detail("log.collapsePrestige", &[&sun_energy_per_tick(level).to_string()]),
        );
    }
    destroy_galaxy(ctx, galaxy_id);
}

/// The removal half of a collapse, with no reward attached.
///
/// Split out from `collapse_galaxy` because a galaxy has two ways to end and only one of
/// them pays. A player who meets `collapse_eligibility`, and every clan ally holding a sun
/// there, gets a prestige level; a galaxy whose black hole starves on its own instability
/// (`consume_unstable_black_holes`) is removed by exactly the same code and nobody is paid,
/// which is the whole difference between winning a galaxy and losing one to the clock.
///
/// Everything in the galaxy goes: planets, suns, their automations and schedules, the black
/// hole, the galaxy row, pending generation bands, plus any automation elsewhere in the world
/// that targeted one of those bodies. Owners simply lose whatever they held *in this galaxy*
/// and keep everything elsewhere — nobody is eliminated, because a player may be colonizing
/// several galaxies (there is no "home galaxy"). In-flight swarms targeting/leaving the
/// galaxy self-clean on arrival (their target body is gone), so they need no special sweep.
fn destroy_galaxy(ctx: &ReducerContext, galaxy_id: u64) {
    let mut affected: HashSet<Identity> = HashSet::new();

    // Delete this galaxy's planets + their automations/schedules.
    let planet_ids: Vec<u64> = ctx.db.planet().galaxy_id().filter(galaxy_id).map(|p| p.planet_id).collect();
    for &pid in &planet_ids {
        if let Some(p) = ctx.db.planet().planet_id().find(pid) {
            if let Some(o) = p.owner_id { affected.insert(o); }
        }
        ctx.db.attack_automation().source_planet_id().delete(pid);
        ctx.db.upgrade_automation().planet_id().delete(pid);
        let scheds: Vec<u64> = ctx.db.planet_automation_schedule().planet_id().filter(pid).map(|s| s.scheduled_id).collect();
        for sid in scheds { ctx.db.planet_automation_schedule().scheduled_id().delete(sid); }
        delete_emotes_for(ctx, EMOTE_KIND_PLANET, pid);
        delete_body_name(ctx, NamedBody::Planet(pid));
        ctx.db.planet().planet_id().delete(pid);
    }

    // Drop this galaxy's meteorites with the planets that were their bodies. Their
    // expiry jobs go too: `process_meteorite_expiry` tolerates a missing row, but a
    // pending job for a body that no longer exists is dead weight on the scheduler.
    // Nobody is paid — a galaxy collapsing mid-hour voids the prize.
    let meteorite_ids: Vec<u64> = ctx.db.meteorite2().galaxy_id().filter(galaxy_id).map(|m| m.meteorite_id).collect();
    for mid in meteorite_ids {
        let jobs: Vec<u64> = ctx.db.meteorite_expiry_schedule2().meteorite_id().filter(mid).map(|j| j.scheduled_id).collect();
        for id in jobs { ctx.db.meteorite_expiry_schedule2().scheduled_id().delete(id); }
        delete_emotes_for(ctx, EMOTE_KIND_METEORITE, mid);
        ctx.db.meteorite2().meteorite_id().delete(mid);
    }

    // Delete this galaxy's suns + their automations and pending relay ticks. The energy
    // payout needs nothing dropped here: it is one world loop that reads live sun rows.
    let sun_ids: Vec<u64> = ctx.db.sun2().galaxy_id().filter(galaxy_id).map(|s| s.sun_id).collect();
    for &sid in &sun_ids {
        if let Some(s) = ctx.db.sun2().sun_id().find(sid) {
            if let Some(o) = s.owner_id { affected.insert(o); }
        }
        ctx.db.sun_attack_automation().source_sun_id().delete(sid);
        let scheds: Vec<u64> = ctx.db.sun_automation_schedule().source_sun_id().filter(sid)
            .map(|s| s.scheduled_id).collect();
        for schedid in scheds { ctx.db.sun_automation_schedule().scheduled_id().delete(schedid); }
        delete_emotes_for(ctx, EMOTE_KIND_SUN, sid);
        delete_body_name(ctx, NamedBody::Sun(sid));
        ctx.db.sun2().sun_id().delete(sid);
    }

    // Delete the black hole, pending generation bands, and the galaxy row.
    if let Some(bh) = ctx.db.black_hole().galaxy_id().find(galaxy_id) {
        if let Some(o) = bh.owner_id { affected.insert(o); }
    }
    delete_emotes_for(ctx, EMOTE_KIND_BLACK_HOLE, galaxy_id);
    delete_body_name(ctx, NamedBody::BlackHole(galaxy_id));
    ctx.db.black_hole().galaxy_id().delete(galaxy_id);
    let gen_ids: Vec<u64> = ctx.db.galaxy_gen_schedule().iter().filter(|s| s.galaxy_id == galaxy_id).map(|s| s.scheduled_id).collect();
    for id in gen_ids { ctx.db.galaxy_gen_schedule().scheduled_id().delete(id); }
    ctx.db.galaxy().galaxy_id().delete(galaxy_id);

    // Sweep automations *elsewhere in the world* that pointed into this galaxy — their
    // target row is gone, so they can never fire again. Both reschedulers also detect a
    // vanished target on their own, but only the next time they run: a planet gets there
    // on its production timer, whereas a sun has no timer at all (it is only poked by
    // combat), so a below-threshold relay aimed at this galaxy's black hole would
    // otherwise sit there forever showing a live arrow to nothing.
    //
    // The four target shapes, matching the two automation tables:
    //   planet → planet  `attack_automation.target_planet_id`
    //   planet → sun      `attack_automation.target_sun_id` (non-zero)
    //   sun    → sun      `sun_attack_automation.target_sun_id`
    //   sun    → black hole `sun_attack_automation.target_sun_id` holds the *galaxy id*
    //                        when `target_black_hole` is set
    // Black holes are never a source, so there is no third table to sweep.
    let dead_planets: HashSet<u64> = planet_ids.into_iter().collect();
    let dead_suns: HashSet<u64> = sun_ids.into_iter().collect();
    let stale_planet_autos: Vec<u64> = ctx.db.attack_automation().iter()
        .filter(|a| if a.target_sun_id != 0 {
            dead_suns.contains(&a.target_sun_id)
        } else {
            dead_planets.contains(&a.target_planet_id)
        })
        .map(|a| a.source_planet_id)
        .collect();
    for pid in stale_planet_autos {
        ctx.db.attack_automation().source_planet_id().delete(pid);
        // The source planet keeps producing, and its pending schedule was sized for the
        // automation we just removed — re-evaluate so the timer matches reality.
        reschedule_planet_automation(ctx, pid);
    }
    let stale_sun_autos: Vec<u64> = ctx.db.sun_attack_automation().iter()
        .filter(|a| if a.target_black_hole {
            a.target_sun_id == galaxy_id
        } else {
            dead_suns.contains(&a.target_sun_id)
        })
        .map(|a| a.source_sun_id)
        .collect();
    for sid in stale_sun_autos {
        ctx.db.sun_attack_automation().source_sun_id().delete(sid);
    }

    // Recount everyone who lost holdings here so their planet/sun totals reflect the
    // removed bodies. Nobody is eliminated: a player left with nothing simply has zero
    // planets (they can rebuild, or restart when they choose). Their `home_x`/`home_y`
    // may now point at empty space, which is harmless — it is only a spawn/focus hint.
    for pid in affected {
        recount_planets(ctx, pid);
        recount_suns(ctx, pid);
    }

    // Never leave the world without a galaxy: if that was the last one, provision a fresh
    // one right here. `process_galaxy_maintenance` would eventually do it, but only on its
    // next tick — until then there would be nothing to spawn into or look at.
    if ctx.db.galaxy().iter().next().is_none() {
        create_galaxy(ctx, GalaxyKind::Protected);
    }
}

/// Collapse the black hole at the center of `galaxy_id`. Requires the caller to own the
/// black hole, to hold at least BLACK_HOLE_COLLAPSE_THRESHOLD megaprobes there, and for
/// the caller or their clan allies to control COLLAPSE_SUN_CONTROL_PCT of the galaxy's
/// suns. On success the collapser gains a prestige level and the whole galaxy is removed
/// (`collapse_galaxy`).
///
/// The sun requirement is what makes this a *self*-collapse: you have to have conquered
/// the galaxy before you can destroy it, so the collapse always costs the collapser the
/// empire they built there. All the branching lives in the pure `collapse_eligibility`
/// so it stays unit-testable; this reducer only gathers the facts.
#[reducer]
pub fn collapse_black_hole(ctx: &ReducerContext, galaxy_id: u64) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    let bh = ctx.db.black_hole().galaxy_id().find(galaxy_id)
        .ok_or("Black hole not found")?;
    let control = galaxy_sun_control(ctx, galaxy_id, sender);
    collapse_eligibility(bh.owner_id == Some(sender), bh.probes(), control.friendly, control.total)?;
    collapse_galaxy(ctx, galaxy_id, sender, &control.friendly_owners, bh.position_x, bh.position_y);
    Ok(())
}

/// Admin-only full world reset. Wipes every galaxy and all in-world state (bodies,
/// swarms, automations, their schedules, and the game log), resets every player to a
/// fresh un-homed state, then regenerates a single starting galaxy — mirroring `init`.
///
/// Accounts and social/economy state survive a reset: usernames, energy, tech
/// (`player_upgrade`), prestige (`collapse_count`), credits/verified flags, clans,
/// alliances, and chat history are all preserved. This is the manual counterpart to the
/// old per-world reset; the per-galaxy collapse (`collapse_black_hole`) remains the
/// in-game "win".
///
/// Authorized via the registered `service` identity, like the other privileged reducers.
#[reducer]
pub fn reset_world(ctx: &ReducerContext) -> Result<(), String> {
    require_service(ctx)?;

    // ── Wipe all in-world state ──────────────────────────────────────────────
    // Planets and their automations / schedules.
    let ids: Vec<u64> = ctx.db.planet_automation_schedule().iter().map(|s| s.scheduled_id).collect();
    for id in ids { ctx.db.planet_automation_schedule().scheduled_id().delete(id); }
    let ids: Vec<u64> = ctx.db.attack_automation().iter().map(|a| a.source_planet_id).collect();
    for id in ids { ctx.db.attack_automation().source_planet_id().delete(id); }
    let ids: Vec<u64> = ctx.db.upgrade_automation().iter().map(|a| a.planet_id).collect();
    for id in ids { ctx.db.upgrade_automation().planet_id().delete(id); }
    let ids: Vec<u64> = ctx.db.planet().iter().map(|p| p.planet_id).collect();
    for id in ids { ctx.db.planet().planet_id().delete(id); }

    // Meteorites and their pending payouts. The spawn loop itself is a world fixture, left
    // to `ensure_world_loops` at the bottom; it cannot end up double-armed because that
    // brings the table to exactly one row.
    let ids: Vec<u64> = ctx.db.base().iter().map(|b| b.base_id).collect();
    for id in ids { ctx.db.base().base_id().delete(id); }
    let ids: Vec<u64> = ctx.db.base_payout().iter().map(|p| p.base_id).collect();
    for id in ids { ctx.db.base_payout().base_id().delete(id); }
    let ids: Vec<u64> = ctx.db.meteorite_expiry_schedule2().iter().map(|s| s.scheduled_id).collect();
    for id in ids { ctx.db.meteorite_expiry_schedule2().scheduled_id().delete(id); }
    let ids: Vec<u64> = ctx.db.meteorite2().iter().map(|m| m.meteorite_id).collect();
    for id in ids { ctx.db.meteorite2().meteorite_id().delete(id); }

    // Planet swarms in transit and their arrivals.
    let ids: Vec<u64> = ctx.db.swarm_arrival_schedule().iter().map(|s| s.scheduled_id).collect();
    for id in ids { ctx.db.swarm_arrival_schedule().scheduled_id().delete(id); }
    let ids: Vec<u64> = ctx.db.swarm().iter().map(|s| s.swarm_id).collect();
    for id in ids { ctx.db.swarm().swarm_id().delete(id); }

    // Suns and their automations / swarm schedules. The energy payout loop is a world
    // fixture, left to `ensure_world_loops` below with the other four.
    let ids: Vec<u64> = ctx.db.sun_automation_schedule().iter().map(|s| s.scheduled_id).collect();
    for id in ids { ctx.db.sun_automation_schedule().scheduled_id().delete(id); }
    let ids: Vec<u64> = ctx.db.sun_attack_automation().iter().map(|a| a.source_sun_id).collect();
    for id in ids { ctx.db.sun_attack_automation().source_sun_id().delete(id); }
    // Base relays and their wake-ups: the bases they ran between were cleared above.
    let ids: Vec<u64> = ctx.db.base_automation_schedule().iter().map(|s| s.scheduled_id).collect();
    for id in ids { ctx.db.base_automation_schedule().scheduled_id().delete(id); }
    let ids: Vec<u64> = ctx.db.base_relay_automation().iter().map(|a| a.source_base_id).collect();
    for id in ids { ctx.db.base_relay_automation().source_base_id().delete(id); }
    let ids: Vec<u64> = ctx.db.sun_swarm_arrival_schedule().iter().map(|s| s.scheduled_id).collect();
    for id in ids { ctx.db.sun_swarm_arrival_schedule().scheduled_id().delete(id); }
    let ids: Vec<u64> = ctx.db.sun_swarm2().iter().map(|s| s.swarm_id).collect();
    for id in ids { ctx.db.sun_swarm2().swarm_id().delete(id); }
    let ids: Vec<u64> = ctx.db.sun2().iter().map(|s| s.sun_id).collect();
    for id in ids { ctx.db.sun2().sun_id().delete(id); }

    // Galaxies, their black holes, and any pending generation bands.
    let ids: Vec<u64> = ctx.db.galaxy_gen_schedule().iter().map(|s| s.scheduled_id).collect();
    for id in ids { ctx.db.galaxy_gen_schedule().scheduled_id().delete(id); }
    let ids: Vec<u64> = ctx.db.black_hole().iter().map(|b| b.galaxy_id).collect();
    for id in ids { ctx.db.black_hole().galaxy_id().delete(id); }
    let ids: Vec<u64> = ctx.db.galaxy().iter().map(|g| g.galaxy_id).collect();
    for id in ids { ctx.db.galaxy().galaxy_id().delete(id); }

    // Emotes: every body they could sit on is gone.
    delete_all_emotes(ctx);
    // Body names, for the same reason.
    delete_all_body_names(ctx);
    // Stars, because the new world reuses body ids.
    delete_all_body_stars(ctx);
    // Clan markers sit on bodies too.
    delete_all_clan_markers(ctx);

    // Game logs (chat history is preserved).
    let ids: Vec<u64> = ctx.db.game_log2().iter().map(|l| l.log_id).collect();
    for id in ids { ctx.db.game_log2().log_id().delete(id); }

    // ── Reset every player to a fresh, un-homed state ────────────────────────
    // Keep account identity, name, energy, tech, credits/verified and chat
    // read pointers; clear only world standing so they respawn on next interaction.
    let player_ids: Vec<Identity> = ctx.db.player().iter().map(|p| p.identity).collect();
    for pid in player_ids {
        if let Some(p) = ctx.db.player().identity().find(pid) {
            ctx.db.player().identity().update(Player {
                eliminated: true,
                planet_count: 0,
                sun_count: 0,
                home_x: 0,
                home_y: 0,
                ..p
            });
            // The counts above are the retired `player` columns; the live ones on
            // `player_score` need the same reset; direct writes, not `write_planet_count` /
            // `write_sun_count`, because every player here already lost their planets and
            // suns to the table clears just above, so there is nothing left to recount.
            if let Some(score) = ctx.db.player_score().identity().find(pid) {
                ctx.db.player_score().identity().update(PlayerScore {
                    planet_count: 0,
                    sun_count: 0,
                    ..score
                });
            }
            update_private(ctx, pid, |pp| {
                pp.has_interacted = false;
                pp.last_seen_log_id = 0;
                pp.last_active = ctx.timestamp;
            });
        }
    }

    // ── Regenerate the world (mirror `init`) ─────────────────────────────────
    // Every world loop is a fixture that survives a reset; this only fills in one that is
    // somehow missing. An already-correct loop keeps its row, so its phase is untouched —
    // harmless here, since the reset leaves nothing for any of them to act on.
    ensure_world_loops(ctx);
    create_galaxy(ctx, GalaxyKind::Protected);

    log::info!("World reset by service identity");
    Ok(())
}

// ── Sun Reducers ──────────────────────────────────────────────────────────────

/// Pay every sun owner their energy for one interval: `1 + collapse_count` per owned sun,
/// so every galaxy an owner has collapsed raises their rate permanently. Suns do not
/// auto-produce a garrison (it is fed only by combat); energy is the whole payout.
///
/// One tick for the world, one write per owner. This used to be a schedule row per owned
/// sun, each on its own phase, which meant a transaction and a public `player` row write
/// per sun per minute — and every one of those writes fans the row out to every client
/// subscribed to `player`. A player holding sixty suns was sixty broadcasts a minute
/// carrying one number between them.
///
/// The payout rate is unchanged. What changes is the phase: a sun pays on the world's
/// minute rather than on the minute it was captured, so its first interval is short and
/// its last is unpaid, exactly as with a per-sun timer.
#[reducer]
pub fn process_sun_production_v2(ctx: &ReducerContext, _job: SunProductionSchedule) {
    if !is_scheduler(ctx, "process_sun_production") { return; }

    // Tally in one pass over the suns, then pay each owner once. Sorted before paying so
    // the write order does not depend on `HashMap` iteration order.
    let mut owned: HashMap<Identity, u32> = HashMap::new();
    for sun in ctx.db.sun2().iter() {
        if let Some(owner_id) = sun.owner_id {
            *owned.entry(owner_id).or_insert(0) += 1;
        }
    }
    let mut owners: Vec<(Identity, u32)> = owned.into_iter().collect();
    owners.sort_by_key(|(id, _)| *id);

    for (owner_id, suns) in owners {
        let Some(player) = ctx.db.player().identity().find(owner_id) else { continue };
        let gain = sun_energy_for_owner(suns, player.collapse_count);
        // Neither write touches the `player` row. The lifetime counter goes to
        // `player_score`, which a client holds only while its leaderboard panel is open,
        // and the spendable balance to the owner-only companion. This loop used to update
        // `player` here, which broadcast a full row to every connected client, once a
        // minute, per sun owner.
        add_total_energy(ctx, owner_id, gain);
        update_private(ctx, owner_id, |pp| pp.energy += gain);
    }

    // After the payout, so a queue bought this minute sees this minute's income. Every queue,
    // not only sun owners': base energy arrives between ticks. Never from `pay_energy`, which
    // a purchase itself reaches through `settle_before` (Refining settles the bases).
    drain_every_research_queue(ctx);
}

send_reducer!(
    kind = LaunchKind::SunSun, count = probe_count;
    pub fn launch_sun_swarm(source_sun_id: u64, target_sun_id: u64, probe_count: u64) => launch_sun_swarm_as
);

// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn launch_sun_swarm_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_sun_id: u64,
    target_sun_id: u64,
    probe_count: u64,
) -> Result<(), String> {
    let _player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;

    if source_sun_id == target_sun_id {
        return Err("Cannot target the same sun".to_string());
    }

    let source = require_own_sun(
        ctx, sender, source_sun_id, "Source sun not found", "You don't own the source sun",
    )?;

    if probe_count == 0 || probe_count > source.probes() {
        return Err("Not enough super-probes".to_string());
    }

    let target = ctx.db.sun2().sun_id().find(target_sun_id)
        .ok_or("Target sun not found")?;
    nap::refuse_launch(ctx, sender, target.owner_id)?;

    // A relay stays in tier, so one super-probe is a whole unit — but the border still
    // takes the target galaxy's toll off it, and anything under the compounded floor
    // arrives as nothing. Refuse it rather than debit the source for a swarm that vanishes.
    let toll = toll_after_navigation(ctx, border_toll(ctx, source.galaxy_id, target.galaxy_id), sender);
    let Some(floor) = payload_floor(LaunchKind::SunSun, 0, toll) else {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    };
    if probe_count < u64::from(floor) {
        return Err(format!("Need at least {} super-probes to reach that sun", floor));
    }
    // Trim to what survives the border whole. A relay converts nothing, so inside a galaxy
    // this is the payload itself; across one the toll floors and the odd super-probe above
    // the last surviving one would leave for nothing.
    let probe_count = loss_free_payload(probe_count, 1, toll).unwrap_or(probe_count);

    let dist_gu = distance_grid_units(source.position_x, source.position_y, target.position_x, target.position_y);

    let remaining = source.probes() - probe_count;
    // Border toll: only the surviving share of the super-probes leaves the source's galaxy.
    let launched = apply_cross_galaxy_loss(probe_count, toll);
    let arrival_time = compute_arrival_time(ctx, dist_gu, source.position_x, source.position_y, Some(source.galaxy_id), sender, false, (target.position_x, target.position_y));

    put_sun(ctx, Sun { ..source }.with_probes(remaining));

    let swarm = ctx.db.sun_swarm2().insert(SunSwarm {
        swarm_id: 0,
        owner_id: sender,
        source_x: source.position_x,
        source_y: source.position_y,
        target_x: target.position_x,
        target_y: target.position_y,
        target_sun_id,
        probe_count: 0,
        probe_count_hi: 0,
        launch_time: ctx.timestamp,
        arrival_time,
        target_black_hole: false,
        from_base: false,
        target_base_id: 0,
    }.with_probes(launched));

    ctx.db.sun_swarm_arrival_schedule().insert(SunSwarmArrivalSchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(arrival_time),
        swarm_id: swarm.swarm_id,
    });

    // Log "incoming" for the defender if this is a hostile launch
    if let Some(defender_id) = target.owner_id {
        if defender_id != sender && !are_allied(ctx, sender, defender_id) {
            let attacker_name = username_for_identity(ctx, sender);
            insert_log_from(
                ctx, defender_id, LOG_TYPE_SUN_INCOMING,
                target.position_x, target.position_y,
                primary_identity(ctx, sender),
                log_detail("log.incoming", &[&attacker_name, &launched.to_string()]),
            );
        }
    }

    // Note: the energy tick is self-perpetuating and ownership didn't change, so
    // we must NOT reschedule it here (that would reset the per-minute energy timer
    // every time probes leave).
    // Reschedule automation since probes changed
    reschedule_sun_automation(ctx, source_sun_id);
    touch_active(ctx, sender);
    Ok(())
}

send_reducer!(
    kind = LaunchKind::SunBlackHole, count = probe_count;
    /// Launch a super-probe swarm from a sun at a galaxy's black hole. On arrival the
    /// super-probes convert MEGAPROBE_COST:1 into megaprobes and fight the black hole's
    /// garrison (see `process_sun_swarm_black_hole_arrival`). Cross-galaxy is allowed; the
    /// `target_sun_id` field carries the target galaxy id when `target_black_hole` is set.
    pub fn launch_sun_swarm_at_black_hole(source_sun_id: u64, target_galaxy_id: u64, probe_count: u64) => launch_sun_swarm_at_black_hole_as
);

// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn launch_sun_swarm_at_black_hole_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_sun_id: u64,
    target_galaxy_id: u64,
    probe_count: u64,
) -> Result<(), String> {
    let _player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    let source = require_own_sun(
        ctx, sender, source_sun_id, "Source sun not found", "You don't own the source sun",
    )?;
    let target = ctx.db.black_hole().galaxy_id().find(target_galaxy_id)
        .ok_or("Black hole not found")?;
    nap::refuse_launch(ctx, sender, target.owner_id)?;
    // Must field at least one megaprobe; less converts to zero on arrival and is lost
    // outright. The border toll applies before the conversion, so crossing raises the
    // floor in proportion to it (see `min_payload_for`).
    let toll = toll_after_navigation(ctx, border_toll(ctx, source.galaxy_id, target_galaxy_id), sender);
    let Some(floor) = payload_floor(LaunchKind::SunBlackHole, 0, toll) else {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    };
    if probe_count < u64::from(floor) {
        return Err(format!("Need at least {} super-probes to attack that black hole", floor));
    }
    if probe_count > source.probes() {
        return Err("Not enough super-probes".to_string());
    }
    // Trim to what converts: the swarm arrives as `probe_count / MEGAPROBE_COST` megaprobes
    // and the remainder is destroyed, so the sun keeps it. Never `None` above the floor.
    let probe_count = loss_free_payload(probe_count, MEGAPROBE_COST, toll).unwrap_or(probe_count);

    let dist_gu = distance_grid_units(source.position_x, source.position_y, target.position_x, target.position_y);
    let remaining = source.probes() - probe_count;
    // Border toll: attacking another galaxy's black hole costs that galaxy's toll off the
    // super-probes.
    let launched = apply_cross_galaxy_loss(probe_count, toll);
    let arrival_time = compute_arrival_time(ctx, dist_gu, source.position_x, source.position_y, Some(source.galaxy_id), sender, false, (target.position_x, target.position_y));

    put_sun(ctx, Sun { ..source }.with_probes(remaining));

    let swarm = ctx.db.sun_swarm2().insert(SunSwarm {
        swarm_id: 0,
        owner_id: sender,
        source_x: source.position_x,
        source_y: source.position_y,
        target_x: target.position_x,
        target_y: target.position_y,
        target_sun_id: target_galaxy_id, // carries the target galaxy id for black-hole swarms
        probe_count: 0,
        probe_count_hi: 0,
        launch_time: ctx.timestamp,
        arrival_time,
        target_black_hole: true,
        from_base: false,
        target_base_id: 0,
    }.with_probes(launched));
    ctx.db.sun_swarm_arrival_schedule().insert(SunSwarmArrivalSchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(arrival_time),
        swarm_id: swarm.swarm_id,
    });

    if let Some(defender_id) = target.owner_id {
        if defender_id != sender && !are_allied(ctx, sender, defender_id) {
            let attacker_name = username_for_identity(ctx, sender);
            // Its own type, not the sun one it used to borrow: they are separate lines in
            // the Logs panel's subscription list, and a player who muted sun attacks was
            // silently muting warnings about their black hole too.
            insert_log_from(
                ctx, defender_id, LOG_TYPE_BH_INCOMING,
                target.position_x, target.position_y,
                primary_identity(ctx, sender),
                log_detail("log.bhIncoming", &[&attacker_name, &launched.to_string()]),
            );
        }
    }

    reschedule_sun_automation(ctx, source_sun_id);
    touch_active(ctx, sender);
    Ok(())
}

player_reducer!(
    /// Set a sun to auto-relay its garrison at a galaxy's black hole: once it reaches
    /// `threshold` super-probes it launches them all (converting to megaprobes on arrival).
    /// `threshold` is player-configurable within the tiered range (100..=10_000).
    /// One auto-target per sun — replaces any sun-target relay (and vice versa).
    pub fn set_sun_black_hole_attack_automation(source_sun_id: u64, target_galaxy_id: u64, threshold: u32) => set_sun_black_hole_attack_automation_as
);

// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn set_sun_black_hole_attack_automation_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_sun_id: u64,
    target_galaxy_id: u64,
    threshold: u32,
) -> Result<(), String> {
    nap::refuse_launch(ctx, sender, nap::sun_swarm_target_owner(ctx, target_galaxy_id, true))?;
    let _player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    let source = require_own_sun(
        ctx, sender, source_sun_id, "Source sun not found", "You don't own the source sun",
    )?;
    let _target = ctx.db.black_hole().galaxy_id().find(target_galaxy_id)
        .ok_or("Black hole not found")?;
    // Super-probes convert 100:1 into megaprobes on arrival, so the threshold uses the
    // higher "tiered" range (>= one full conversion), raised in proportion to the border
    // toll when the relay crosses into another galaxy and pays it on every firing.
    let Some((floor, ceiling)) = relay_threshold_range(
        LaunchKind::SunBlackHole,
        border_toll(ctx, source.galaxy_id, target_galaxy_id),
    ) else {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    };
    if !(floor..=ceiling).contains(&threshold) {
        return Err(format!("Threshold must be between {} and {}", floor, ceiling));
    }
    // Upsert (target_sun_id carries the target galaxy id; target_black_hole = true).
    // `last_fired_at` carries over from whatever this sun's relay already was: the cooldown
    // is about how often THIS SUN may fire, not about a specific target or threshold, so
    // repointing or retuning a relay must not reset it back to "never fired" and reopen the
    // burst this gap exists to close.
    let existing = ctx.db.sun_attack_automation().source_sun_id().find(source_sun_id);
    // Re-saving the same relay changes nothing; see `planet_relay_unchanged`.
    if existing.as_ref().is_some_and(|a| {
        a.owner_id == sender && a.target_sun_id == target_galaxy_id && a.target_black_hole == true && a.threshold == threshold
    }) {
        return Ok(());
    }
    let last_fired_at = resume_relay_cooldown(ctx, NamedBody::Sun(source_sun_id), existing.as_ref().map(|a| a.last_fired_at));
    if existing.is_some() {
        ctx.db.sun_attack_automation().source_sun_id().update(SunAttackAutomation {
            source_sun_id,
            owner_id: sender,
            target_sun_id: target_galaxy_id,
            target_black_hole: true,
            threshold,
            last_fired_at,
        });
    } else {
        ctx.db.sun_attack_automation().insert(SunAttackAutomation {
            source_sun_id,
            owner_id: sender,
            target_sun_id: target_galaxy_id,
            target_black_hole: true,
            threshold,
            last_fired_at,
        });
    }
    reschedule_sun_automation(ctx, source_sun_id);
    Ok(())
}

/// Resolve a sun's super-probe swarm arriving at a black hole. Arriving super-probes
/// convert MEGAPROBE_COST:1 into megaprobes (remainder lost), which then fight the black
/// hole's garrison via the shared `resolve_combat`. Ownership can flip on a win. No win
/// check here — winning is the explicit `collapse_black_hole`.
///
/// Emits the same four combat logs a planet and a sun fight do. A black hole is the win
/// objective and its garrison is the single most expensive thing in the game to
/// accumulate, so this was the one fight that could take everything from a player without
/// telling them. Logs go out around the write in the same order as `apply_sun_combat`:
/// support/attack against the defender who is still holding, then conquer/lose on a flip.
///
/// A black hole has no entity id of its own — the galaxy id is its key — so the logs pass
/// id 0 and navigate by the (x, y) the Logs panel pans to, matching the incoming log in
/// `launch_sun_swarm_at_black_hole`.
fn process_sun_swarm_black_hole_arrival(ctx: &ReducerContext, swarm: SunSwarm) {
    let galaxy_id = swarm.target_sun_id; // black-hole swarms carry the galaxy id here
    if ctx.db.black_hole().galaxy_id().find(galaxy_id).is_none() {
        ctx.db.sun_swarm2().swarm_id().delete(swarm.swarm_id);
        return;
    }
    ctx.db.sun_swarm2().swarm_id().delete(swarm.swarm_id);

    // Convert super-probes into megaprobes; any sub-MEGAPROBE_COST remainder is lost.
    let arriving = swarm.probes() / u64::from(MEGAPROBE_COST);
    if arriving == 0 {
        return;
    }
    let bombard = sun_swarm_bombard_level(ctx, &swarm);
    apply_black_hole_combat(ctx, galaxy_id, swarm.owner_id, arriving, bombard);
}

/// Combat at a black hole, mirroring `apply_base_combat`'s shape: takes the galaxy id (a
/// black hole's own primary key) and re-finds the row, so a caller with only that id (the
/// arrival path, and `grant_black_hole`) needs nothing else in hand. `arriving` is already
/// in MEGAPROBES; the conversion from super-probes happens before this is called.
///
/// No probe tech applies here, like a sun: only Bombard, for a swarm launched from a base.
fn apply_black_hole_combat(
    ctx: &ReducerContext,
    galaxy_id: u64,
    attacker: Identity,
    arriving: u64,
    bombard_level: u32,
) {
    let Some(target) = ctx.db.black_hole().galaxy_id().find(galaxy_id) else { return };
    let old_owner = target.owner_id;
    let pos_x = target.position_x;
    let pos_y = target.position_y;
    let allied = old_owner.map_or(false, |def_id| are_allied(ctx, attacker, def_id));
    let (new_count, new_owner) = resolve_bombard_combat(
        target.probes(), old_owner, arriving, attacker, allied, bombard_level,
    );

    // ── Pre-flip logs (support / attack against the current defender) ──
    if allied && Some(attacker) != old_owner {
        if let Some(defender_id) = old_owner {
            let supporter_name = username_for_identity(ctx, attacker);
            insert_log_from(
                ctx, defender_id, LOG_TYPE_BH_SUPPORTED, pos_x, pos_y,
                primary_identity(ctx, attacker),
                log_detail("log.sentMegaprobes", &[&supporter_name, &arriving.to_string()]),
            );
        }
    } else if let Some(defender_id) = old_owner {
        if attacker != defender_id {
            let attacker_name = username_for_identity(ctx, attacker);
            insert_log_from(
                ctx, defender_id, LOG_TYPE_BH_ATTACKED, pos_x, pos_y,
                primary_identity(ctx, attacker),
                log_detail("log.sentMegaprobes", &[&attacker_name, &arriving.to_string()]),
            );
        }
    }

    put_black_hole(ctx, BlackHole {
        owner_id: new_owner,
        ..target
    }.with_probes(new_count));

    // ── Ownership flip ──
    if new_owner != old_owner {
        log_ownership_flip(ctx, &BLACK_HOLE_FLIP_LOGS, old_owner, new_owner, attacker, pos_x, pos_y);
    }
}

/// The owner's Bombard for a sun swarm launched from one of their bases, 0 otherwise.
fn sun_swarm_bombard_level(ctx: &ReducerContext, swarm: &SunSwarm) -> u32 {
    if swarm.from_base {
        get_player_upgrade_level(ctx, swarm.owner_id, TECH_BOMBARD)
    } else {
        0
    }
}

#[reducer]
pub fn process_sun_swarm_arrival(ctx: &ReducerContext, job: SunSwarmArrivalSchedule) {
    if !is_scheduler(ctx, "process_sun_swarm_arrival") { return; }
    let Some(swarm) = ctx.db.sun_swarm2().swarm_id().find(job.swarm_id) else { return; };
    if nap::sun_swarm_lands_on_pact(ctx, &swarm) { return; }
    if swarm.target_base_id != 0 {
        // A base relay landing: super-probes into a base, nothing converts. Its own owner's
        // or an ally's base reinforces; a base that changed hands in flight is attacked.
        land_swarm_on_base(ctx, swarm.target_base_id, swarm.owner_id, swarm.probes(), || {
            ctx.db.sun_swarm2().swarm_id().delete(swarm.swarm_id);
        });
        return;
    }
    if swarm.target_black_hole {
        process_sun_swarm_black_hole_arrival(ctx, swarm);
        return;
    }
    let Some(target) = ctx.db.sun2().sun_id().find(swarm.target_sun_id) else {
        ctx.db.sun_swarm2().swarm_id().delete(swarm.swarm_id);
        return;
    };

    let arriving_probes = swarm.probes();
    ctx.db.sun_swarm2().swarm_id().delete(swarm.swarm_id);

    if arriving_probes == 0 { return; }

    // Sun super-probes fight the garrison directly (no conversion). The shared helper
    // runs combat and every ownership-derived side effect.
    let bombard = sun_swarm_bombard_level(ctx, &swarm);
    apply_sun_combat(ctx, target, swarm.owner_id, arriving_probes, bombard);
}

// ── Sun Attack Automation ─────────────────────────────────────────────────────

player_reducer!(
    /// Set a sun to auto-relay its garrison at another sun: once it reaches `threshold`
    /// super-probes it launches them all. `threshold` is player-configurable from one
    /// super-probe (more across a border, where the toll destroys a payload that small) up
    /// to the tiered maximum. One auto-target per sun — replaces any black-hole relay.
    pub fn set_sun_attack_automation(source_sun_id: u64, target_sun_id: u64, threshold: u32) => set_sun_attack_automation_as
);

// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn set_sun_attack_automation_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_sun_id: u64,
    target_sun_id: u64,
    threshold: u32,
) -> Result<(), String> {
    nap::refuse_launch(ctx, sender, nap::sun_swarm_target_owner(ctx, target_sun_id, false))?;
    let _player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    let source = require_own_sun(
        ctx, sender, source_sun_id, "Source sun not found", "You don't own the source sun",
    )?;
    let target = ctx.db.sun2().sun_id().find(target_sun_id)
        .ok_or("Target sun not found")?;
    if source_sun_id == target_sun_id {
        return Err("Cannot target the same sun".to_string());
    }
    // A relay converts nothing, so the floor is simply a garrison worth sending: one
    // super-probe in-galaxy, raised in proportion to the border toll when the relay crosses
    // and pays it on every firing. Validated exactly as the black-hole setter validates its
    // own range, so what the row says it waits for is a number the player chose.
    let Some((floor, ceiling)) = relay_threshold_range(
        LaunchKind::SunSun,
        border_toll(ctx, source.galaxy_id, target.galaxy_id),
    ) else {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    };
    if !(floor..=ceiling).contains(&threshold) {
        return Err(format!("Threshold must be between {} and {}", floor, ceiling));
    }
    // `last_fired_at` carries over; see the black-hole setter's twin of this upsert for why.
    let existing = ctx.db.sun_attack_automation().source_sun_id().find(source_sun_id);
    // Re-saving the same relay changes nothing; see `planet_relay_unchanged`.
    if existing.as_ref().is_some_and(|a| {
        a.owner_id == sender && a.target_sun_id == target_sun_id && a.target_black_hole == false && a.threshold == threshold
    }) {
        return Ok(());
    }
    let last_fired_at = resume_relay_cooldown(ctx, NamedBody::Sun(source_sun_id), existing.as_ref().map(|a| a.last_fired_at));
    if existing.is_some() {
        ctx.db.sun_attack_automation().source_sun_id().update(SunAttackAutomation {
            source_sun_id,
            owner_id: sender,
            target_sun_id,
            target_black_hole: false,
            threshold,
            last_fired_at,
        });
    } else {
        ctx.db.sun_attack_automation().insert(SunAttackAutomation {
            source_sun_id,
            owner_id: sender,
            target_sun_id,
            target_black_hole: false,
            threshold,
            last_fired_at,
        });
    }
    reschedule_sun_automation(ctx, source_sun_id);
    Ok(())
}

rate_limited_reducer!(
    pub fn clear_sun_attack_automation(source_sun_id: u64) => clear_sun_attack_automation_as
);

// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn clear_sun_attack_automation_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_sun_id: u64,
) -> Result<(), String> {
    let auto = ctx.db.sun_attack_automation().source_sun_id().find(source_sun_id)
        .ok_or("No attack automation for this sun")?;
    if auto.owner_id != sender {
        return Err("Not your automation".to_string());
    }
    ctx.db.sun_attack_automation().source_sun_id().delete(source_sun_id);
    park_relay_cooldown(ctx, NamedBody::Sun(source_sun_id), auto.last_fired_at);
    reschedule_sun_automation(ctx, source_sun_id);
    Ok(())
}

/// Evaluate a sun's relay: launch the garrison if it is at/above threshold, clean the
/// automation up if its owner or target is gone. Runs on combat events and explicit
/// set/clear — a sun has no production timer, so there is nothing to schedule toward.
fn reschedule_sun_automation(ctx: &ReducerContext, sun_id: u64) {
    // 0. Drop any cooldown wake-up left from an earlier evaluation. Every path below either
    // fires (which restarts the cooldown and spends the garrison, so there is nothing left
    // to wake), arms a fresh row, or establishes that there is nothing to fire at all — so
    // whatever is here now can only be stale. Mirrors step 1 of
    // `reschedule_planet_automation`, and is what keeps this at most one row per sun.
    let stale: Vec<u64> = ctx.db.sun_automation_schedule().source_sun_id()
        .filter(sun_id)
        .map(|s| s.scheduled_id)
        .collect();
    for id in stale {
        ctx.db.sun_automation_schedule().scheduled_id().delete(id);
    }

    // 1. Validate
    let Some(sun) = ctx.db.sun2().sun_id().find(sun_id) else { return };
    let Some(owner_id) = sun.owner_id else { return };

    // 2. Clean stale automation
    if let Some(auto) = ctx.db.sun_attack_automation().source_sun_id().find(sun_id) {
        if auto.owner_id != owner_id {
            ctx.db.sun_attack_automation().source_sun_id().delete(sun_id);
            return;
        }
    } else {
        return; // No automation set
    }

    let auto = ctx.db.sun_attack_automation().source_sun_id().find(sun_id).unwrap();

    // 2b. Resolve the target (a sun, or a galaxy's black hole) *before* the threshold
    // gate below. A sun has no production timer — this function only runs on a combat
    // event or an explicit set/clear — so validating the target only on the firing path
    // would let a relay aimed at a deleted sun or a collapsed galaxy's black hole dangle
    // indefinitely whenever the garrison sits below threshold.
    let target_pos = if auto.target_black_hole {
        ctx.db.black_hole().galaxy_id().find(auto.target_sun_id).map(|b| (b.position_x, b.position_y, b.galaxy_id))
    } else {
        ctx.db.sun2().sun_id().find(auto.target_sun_id).map(|s| (s.position_x, s.position_y, s.galaxy_id))
    };
    let Some((tx, ty, target_galaxy_id)) = target_pos else {
        // Target gone — remove stale automation
        ctx.db.sun_attack_automation().source_sun_id().delete(sun_id);
        return;
    };
    // A pact now covers the target: the relay comes down, as a planet relay's does when its
    // launch is refused.
    if nap::nap_blocks(ctx, owner_id, nap::sun_swarm_target_owner(ctx, auto.target_sun_id, auto.target_black_hole)) {
        ctx.db.sun_attack_automation().source_sun_id().delete(sun_id);
        return;
    }

    // 3. Try to act: a sun's garrison only changes via combat (no auto-production),
    // so there is no future time to schedule toward. Launch the whole garrison
    // immediately whenever it is at/above the relay threshold; otherwise do nothing
    // and wait for the next combat event to call this again. Both pairings fire at the
    // `threshold` the player picked, raised by `relay_firing_threshold` to whatever the
    // border currently makes the smallest worthwhile payload. A target galaxy that has
    // emptied out to unreachable yields nothing, and the sun holds its garrison rather than
    // burning it against a border nothing crosses; it resumes on its own if the galaxy is
    // settled again.
    //
    // Two tolls, and the split is deliberate. What the relay WAITS for is priced at the
    // undiscounted border, the same rule that keeps the Conversion discount out of a
    // threshold: a standing order outlives the sun that granted the bonus, and a threshold
    // that moved with it would keep firing payloads the border now destroys. What actually
    // FLIES pays the owner's Navigation, exactly as a manual launch does. The order is safe
    // — the discounted toll is never the larger of the two, so a garrison that clears the
    // threshold always clears the floor the payload is trimmed against.
    let raw_toll = border_toll(ctx, sun.galaxy_id, target_galaxy_id);
    let kind = if auto.target_black_hole {
        LaunchKind::SunBlackHole
    } else {
        LaunchKind::SunSun
    };
    let Some(threshold) = relay_firing_threshold(kind, auto.threshold, raw_toll) else { return };
    // Held to AUTOMATION_MIN_FIRE_INTERVAL_MS since this relay's own last firing, on top of
    // the threshold: a sun has no production rate to bound a burst against (unlike a
    // planet's level floor), so without this a heavy fan-in of arrivals could re-fire it as
    // often as those arrivals land. A blocked firing keeps its garrison and is retried by
    // the wake-up armed just below, which is the sun's stand-in for the production timer a
    // planet reschedules against.
    let cooldown_elapsed = ctx.timestamp >= cooldown_clears_at(auto.last_fired_at);
    // Over threshold and held by the cooldown ALONE: arm a one-shot wake-up at the moment it
    // expires. Without this the relay waits for a combat event that may never come — a sun
    // has no production to re-trigger it — and a standing order the player switched on stops
    // dead while its garrison sits full. See `SunAutomationSchedule`.
    if sun.probes() >= u64::from(threshold) && !cooldown_elapsed {
        ctx.db.sun_automation_schedule().insert(SunAutomationSchedule {
            scheduled_id: 0,
            scheduled_at: ScheduleAt::Time(cooldown_clears_at(auto.last_fired_at)),
            source_sun_id: sun_id,
        });
    }
    if sun.probes() >= u64::from(threshold) && cooldown_elapsed {
        let toll = toll_after_navigation(ctx, raw_toll, owner_id);
        let dist_gu = distance_grid_units(sun.position_x, sun.position_y, tx, ty);
        let arrival_time = compute_arrival_time(ctx, dist_gu, sun.position_x, sun.position_y, Some(sun.galaxy_id), owner_id, false, (tx, ty));
        // Trimmed to what converts, exactly as a manual launch is — a planet relay goes
        // through `do_launch_swarm`, which owns the same rule for the tier below. What sits
        // above the last whole conversion stays on the sun and counts toward the next
        // firing instead of being debited and destroyed on arrival. The border toll then
        // takes its share of whatever does fly.
        //
        // The remainder is always under the threshold, so this cannot re-fire on itself:
        // the gap between two loss-free payloads is the payload floor, and `threshold` is
        // at or above it. `None` needs a garrison nothing survives, which the threshold
        // above already rules out.
        let payload = loss_free_payload(sun.probes(), unit_cost(kind, 0), toll)
            .unwrap_or(sun.probes());
        let launched = apply_cross_galaxy_loss(payload, toll);
        put_sun(ctx, Sun { ..sun }.with_probes(sun.probes() - payload));
        let swarm = ctx.db.sun_swarm2().insert(SunSwarm {
            swarm_id: 0,
            owner_id: owner_id,
            source_x: sun.position_x,
            source_y: sun.position_y,
            target_x: tx,
            target_y: ty,
            target_sun_id: auto.target_sun_id,
            probe_count: 0,
            probe_count_hi: 0,
            launch_time: ctx.timestamp,
            arrival_time,
            target_black_hole: auto.target_black_hole,
            from_base: false,
            target_base_id: 0,
        }.with_probes(launched));
        ctx.db.sun_swarm_arrival_schedule().insert(SunSwarmArrivalSchedule {
            scheduled_id: 0,
            scheduled_at: ScheduleAt::Time(arrival_time),
            swarm_id: swarm.swarm_id,
        });
        // Never fails once past the threshold/reachability gate above (unlike the planet
        // path, there is no `Result` to check), so the stamp is unconditional here.
        ctx.db.sun_attack_automation().source_sun_id().update(SunAttackAutomation {
            last_fired_at: ctx.timestamp,
            ..auto
        });
    }
}

// ── Base relays ───────────────────────────────────────────────────────────────

/// How a base relay is priced: one rung to the same rung, nothing converts, exactly a
/// Shipyard launch at a sun. Named so the relay paths do not read as aiming at a sun.
const BASE_RELAY_KIND: LaunchKind = LaunchKind::BaseSun;

/// Whether a relay of `owner`'s may land on `target`: the owner's own base or an ally's.
fn base_relay_target_ok(ctx: &ReducerContext, owner: Identity, target: &Base) -> bool {
    target.owner_id.is_some_and(|o| o == owner || are_allied(ctx, owner, o))
}

/// Whether a relay from `source` to a base whose own relay points at `target_relays_to`
/// would send the two garrisons back and forth between them.
pub(crate) fn base_relay_closes_loop(source: u64, target_relays_to: Option<u64>) -> bool {
    target_relays_to == Some(source)
}

/// Delete a base's relay and any wake-up armed for it. Silent when there is none.
fn drop_base_relay(ctx: &ReducerContext, base_id: u64) {
    ctx.db.base_relay_automation().source_base_id().delete(base_id);
    let wakes: Vec<u64> = ctx.db.base_automation_schedule().source_base_id().filter(base_id)
        .map(|s| s.scheduled_id)
        .collect();
    for id in wakes {
        ctx.db.base_automation_schedule().scheduled_id().delete(id);
    }
}

player_reducer!(
    /// Set a base to pass its super-probes on to another base, the caller's own or an
    /// ally's: whenever the garrison holds more than `threshold`, the excess flies there.
    /// The source keeps `threshold` (at least 1), so it never runs itself dormant. Needs a
    /// supplied base and no Shipyard. One relay per base; setting another replaces it.
    pub fn set_base_relay(source_base_id: u64, target_base_id: u64, threshold: u32) => set_base_relay_as
);

fn set_base_relay_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_base_id: u64,
    target_base_id: u64,
    threshold: u32,
) -> Result<(), String> {
    let _player = ctx.db.player().identity().find(sender).ok_or("Player not found")?;
    let source = ctx.db.base().base_id().find(source_base_id).ok_or("Source base not found")?;
    if source.owner_id != Some(sender) {
        return Err("You don't own the source base".to_string());
    }
    if source.units() == 0 {
        return Err("Supply the base first".to_string());
    }
    if source_base_id == target_base_id {
        return Err("Cannot target the same base".to_string());
    }
    let target = ctx.db.base().base_id().find(target_base_id).ok_or("Target base not found")?;
    if !base_relay_target_ok(ctx, sender, &target) {
        return Err("That base belongs to neither you nor an ally".to_string());
    }
    let target_relays_to = ctx.db.base_relay_automation().source_base_id().find(target_base_id)
        .map(|a| a.target_base_id);
    if base_relay_closes_loop(source_base_id, target_relays_to) {
        return Err("That base already relays to this one".to_string());
    }
    if relay_threshold_range(BASE_RELAY_KIND, base_border_toll(ctx, &source, &target)).is_none() {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    }
    if !(1..=TIERED_ATTACK_AUTOMATION_THRESHOLD_MAX).contains(&threshold) {
        return Err(format!("Threshold must be between 1 and {}", TIERED_ATTACK_AUTOMATION_THRESHOLD_MAX));
    }
    let existing = ctx.db.base_relay_automation().source_base_id().find(source_base_id);
    if existing.as_ref().is_some_and(|a| {
        a.owner_id == sender && a.target_base_id == target_base_id && a.threshold == threshold
    }) {
        return Ok(());
    }
    let last_fired_at = resume_relay_cooldown(
        ctx, NamedBody::Base(source_base_id), existing.as_ref().map(|a| a.last_fired_at),
    );
    let row = BaseRelayAutomation {
        source_base_id,
        owner_id: sender,
        target_base_id,
        threshold,
        last_fired_at,
    };
    if existing.is_some() {
        ctx.db.base_relay_automation().source_base_id().update(row);
    } else {
        ctx.db.base_relay_automation().insert(row);
    }
    reschedule_base_automation(ctx, source_base_id);
    touch_active(ctx, sender);
    Ok(())
}

rate_limited_reducer!(
    pub fn clear_base_relay(source_base_id: u64) => clear_base_relay_as
);

fn clear_base_relay_as(ctx: &ReducerContext, sender: Identity, source_base_id: u64) -> Result<(), String> {
    let auto = ctx.db.base_relay_automation().source_base_id().find(source_base_id)
        .ok_or("No relay for this base")?;
    if auto.owner_id != sender {
        return Err("Not your automation".to_string());
    }
    drop_base_relay(ctx, source_base_id);
    park_relay_cooldown(ctx, NamedBody::Base(source_base_id), auto.last_fired_at);
    Ok(())
}

#[reducer]
pub fn process_base_automation(ctx: &ReducerContext, job: BaseAutomationSchedule) {
    if !is_scheduler(ctx, "process_base_automation") { return; }
    reschedule_base_automation(ctx, job.source_base_id);
}

/// Evaluate a base's relay: send the garrison above its threshold if that is a payload worth
/// sending, and take the relay down if its owner or its target is no longer valid. Runs on
/// every landing at the base, on set, and on the cooldown wake-up; a base produces nothing,
/// so there is no production time to schedule toward. Mirrors `reschedule_sun_automation`.
///
/// What it waits for is priced at the undiscounted border (`relay_threshold_range`), what
/// flies pays the owner's Navigation, for the reason the sun relay gives.
fn reschedule_base_automation(ctx: &ReducerContext, base_id: u64) {
    let stale: Vec<u64> = ctx.db.base_automation_schedule().source_base_id().filter(base_id)
        .map(|s| s.scheduled_id)
        .collect();
    for id in stale {
        ctx.db.base_automation_schedule().scheduled_id().delete(id);
    }
    let Some(auto) = ctx.db.base_relay_automation().source_base_id().find(base_id) else { return };
    let Some(source) = ctx.db.base().base_id().find(base_id) else {
        drop_base_relay(ctx, base_id);
        return;
    };
    let Some(owner) = source.owner_id.filter(|&o| o == auto.owner_id) else {
        drop_base_relay(ctx, base_id);
        return;
    };
    let target = match ctx.db.base().base_id().find(auto.target_base_id) {
        Some(t) if base_relay_target_ok(ctx, owner, &t) => t,
        _ => {
            drop_base_relay(ctx, base_id);
            return;
        }
    };
    // The garrison as of now: the drain up to here is burned (and paid) first.
    settle_base(ctx, base_id);
    let Some(source) = ctx.db.base().base_id().find(base_id) else { return };
    let raw_toll = base_border_toll(ctx, &source, &target);
    // An unreachable target holds the garrison until the border opens again.
    let Some((min_payload, _)) = relay_threshold_range(BASE_RELAY_KIND, raw_toll) else { return };
    let excess = source.units().saturating_sub(u64::from(auto.threshold));
    if excess < u64::from(min_payload) {
        return;
    }
    if ctx.timestamp < cooldown_clears_at(auto.last_fired_at) {
        ctx.db.base_automation_schedule().insert(BaseAutomationSchedule {
            scheduled_id: 0,
            scheduled_at: ScheduleAt::Time(cooldown_clears_at(auto.last_fired_at)),
            source_base_id: base_id,
        });
        return;
    }
    let toll = toll_after_navigation(ctx, raw_toll, owner);
    let payload = loss_free_payload(excess, unit_cost(BASE_RELAY_KIND, 0), toll).unwrap_or(excess);
    let launched = apply_cross_galaxy_loss(payload, toll);
    if launched == 0 {
        return;
    }
    let (sx, sy) = (source.position_x, source.position_y);
    let (tx, ty) = (target.position_x, target.position_y);
    let dist_gu = distance_grid_units(sx, sy, tx, ty);
    let arrival_time = compute_arrival_time(
        ctx, dist_gu, sx, sy, galaxy_containing(ctx, sx, sy), owner, true, (tx, ty),
    );
    let remaining = source.units() - payload;
    put_base(ctx, source.with_units(remaining));
    let swarm = ctx.db.sun_swarm2().insert(SunSwarm {
        swarm_id: 0,
        owner_id: owner,
        source_x: sx,
        source_y: sy,
        target_x: tx,
        target_y: ty,
        target_sun_id: 0,
        probe_count: 0,
        probe_count_hi: 0,
        launch_time: ctx.timestamp,
        arrival_time,
        target_black_hole: false,
        from_base: true,
        target_base_id: target.base_id,
    }.with_probes(launched));
    ctx.db.sun_swarm_arrival_schedule().insert(SunSwarmArrivalSchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(arrival_time),
        swarm_id: swarm.swarm_id,
    });
    ctx.db.base_relay_automation().source_base_id().update(BaseRelayAutomation {
        last_fired_at: ctx.timestamp,
        ..auto
    });
}

player_reducer!(
    pub fn upgrade_planet(planet_id: u64) => upgrade_planet_as
);

/// One manual upgrade, ownership check included. Split out of the reducer so
/// `upgrade_planets_bulk` applies exactly this and not a second copy of it.
///
/// Distinct from `do_upgrade_planet`, which takes an already-resolved planet and
/// already-materialized probes because the Command Center has both in hand.
// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn upgrade_planet_as(
    ctx: &ReducerContext,
    sender: Identity,
    planet_id: u64,
) -> Result<(), String> {
    let _upgrader = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    let planet = require_own_planet(
        ctx, sender, planet_id, "Planet not found", "You don't own this planet",
    )?;
    let (up_interval, up_rate) = effective_interval_and_rate(ctx, &planet);
    let (current_probes, new_tick) = apply_production_with_interval(&planet, ctx.timestamp, up_interval, up_rate);
    let owner = planet.owner_id;
    let new_level = planet.level + 1;
    do_upgrade_planet(ctx, planet, current_probes, new_tick, owner)?;
    // Level changed, ownership did not: no recount, see `note_planet_level_raised`.
    note_planet_level_raised(ctx, sender, new_level);
    reschedule_planet_automation(ctx, planet_id);
    touch_active(ctx, sender);
    Ok(())
}

player_reducer!(
    pub fn set_attack_automation(source_planet_id: u64, target_planet_id: u64, threshold: u32) => set_attack_automation_as
);

/// Whether `source_planet_id` already relays exactly as asked: same owner, same
/// `(planet, sun, base)` target and threshold. A setter returns early on it, because
/// re-saving a relay rewrote its row and its schedule even when nothing changed, which
/// made repeating a bulk set a cheap way to load the server with writes.
fn planet_relay_unchanged(
    ctx: &ReducerContext,
    sender: Identity,
    source_planet_id: u64,
    targets: (u64, u64, u64),
    threshold: u32,
) -> bool {
    ctx.db.attack_automation().source_planet_id().find(source_planet_id).is_some_and(|a| {
        a.owner_id == sender
            && (a.target_planet_id, a.target_sun_id, a.target_base_id) == targets
            && a.threshold == threshold
    })
}


// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn set_attack_automation_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_planet_id: u64,
    target_planet_id: u64,
    threshold: u32,
) -> Result<(), String> {
    nap::refuse_launch(ctx, sender, nap::swarm_target_owner(ctx, target_planet_id, 0, 0, 0))?;
    let _player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    let source = require_own_planet(
        ctx, sender, source_planet_id, "Source planet not found", "You don't own the source planet",
    )?;
    let target = ctx.db.planet().planet_id().find(target_planet_id)
        .ok_or("Target planet not found")?;
    if source_planet_id == target_planet_id {
        return Err("Cannot target the same planet".to_string());
    }
    // A planet→planet relay converts nothing, so it keeps the non-tiered range whatever the
    // border costs. The range is still asked for the target's toll, because an unreachable
    // target has no workable threshold at all. Checked after the target is resolved, which
    // is what makes the toll knowable here. Also raised to the source's level floor (see
    // `source_level_floor`), so the UI never offers a threshold the fire-time check would
    // silently raise past.
    let Some((floor, ceiling)) = planet_relay_threshold_range(
        LaunchKind::PlanetPlanet,
        border_toll(ctx, source.galaxy_id, target.galaxy_id),
        source.level,
    ) else {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    };
    if !(floor..=ceiling).contains(&threshold) {
        return Err(format!("Threshold must be between {} and {}", floor, ceiling));
    }
    // A meteorite lives at most METEORITE_LIFETIME_MS and then takes its body with it,
    // so an automation aimed at one would fire a few times and spend the rest of its
    // life pointing at a planet id that no longer exists. Taking a meteorite is a
    // manual `launch_swarm`.
    // Upsert (planet target → target_sun_id = 0). `last_fired_at` carries over from
    // whatever automation this planet already had: the cooldown is about how often THIS
    // SOURCE may fire, not about a specific target or threshold, so repointing or retuning
    // it must not reopen the burst the gap exists to close.
    if planet_relay_unchanged(ctx, sender, source_planet_id, (target_planet_id, 0, 0), threshold) {
        return Ok(());
    }
    let last_fired_at = resume_relay_cooldown(
        ctx,
        NamedBody::Planet(source_planet_id),
        ctx.db.attack_automation().source_planet_id().find(source_planet_id).map(|a| a.last_fired_at),
    );
    ctx.db.attack_automation().source_planet_id().delete(source_planet_id);
    ctx.db.attack_automation().insert(AttackAutomation {
        target_base_id: 0,
        source_planet_id,
        owner_id: sender,
        target_planet_id,
        target_sun_id: 0,
        threshold,
        last_fired_at,
    });
    // Reschedule automation (clears any stale schedule and recomputes)
    reschedule_planet_automation(ctx, source_planet_id);
    Ok(())
}

player_reducer!(
    /// Set a planet to relay into a BASE: once it reaches `threshold` probes it sends them
    /// all, converting at SUPERPROBE_COST on arrival. A base carries no automation of its
    /// own, so this is how one gets fed without a player sending every load by hand.
    ///
    /// One auto-target per planet, as with the other two setters.
    pub fn set_planet_base_attack_automation(source_planet_id: u64, target_base_id: u64, threshold: u32) => set_planet_base_attack_automation_as
);

// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn set_planet_base_attack_automation_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_planet_id: u64,
    target_base_id: u64,
    threshold: u32,
) -> Result<(), String> {
    nap::refuse_launch(ctx, sender, nap::swarm_target_owner(ctx, 0, 0, target_base_id, 0))?;
    let _player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    let source = require_own_planet(
        ctx, sender, source_planet_id, "Source planet not found", "You don't own the source planet",
    )?;
    let target = ctx.db.base().base_id().find(target_base_id)
        .ok_or("Target base not found")?;
    // A base-bound relay converts, so it takes the tiered range: the floor has to clear one
    // whole super-probe after the border, or every firing arrives as nothing. Priced at the
    // flat conversion, since no tech applies at a base. Also raised to the source's level
    // floor (see `source_level_floor`).
    let raw_toll = base_galaxy(ctx, &target)
        .map_or(0, |g| border_toll(ctx, source.galaxy_id, g));
    let Some((floor, ceiling)) = planet_relay_threshold_range(LaunchKind::PlanetSun, raw_toll, source.level) else {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    };
    if !(floor..=ceiling).contains(&threshold) {
        return Err(format!("Threshold must be between {} and {}", floor, ceiling));
    }
    // `last_fired_at` carries over; see `set_attack_automation_as`'s twin of this upsert.
    if planet_relay_unchanged(ctx, sender, source_planet_id, (0, 0, target_base_id), threshold) {
        return Ok(());
    }
    let last_fired_at = resume_relay_cooldown(
        ctx,
        NamedBody::Planet(source_planet_id),
        ctx.db.attack_automation().source_planet_id().find(source_planet_id).map(|a| a.last_fired_at),
    );
    ctx.db.attack_automation().source_planet_id().delete(source_planet_id);
    ctx.db.attack_automation().insert(AttackAutomation {
        source_planet_id,
        owner_id: sender,
        target_planet_id: 0,
        target_sun_id: 0,
        target_base_id,
        threshold,
        last_fired_at,
    });
    reschedule_planet_automation(ctx, source_planet_id);
    Ok(())
}

player_reducer!(
    /// Set a planet to auto-attack a SUN: once it reaches ATTACK_AUTOMATION_THRESHOLD
    /// probes it launches them all at the sun (converting 100:1 to super-probes on
    /// arrival). One auto-target per planet — this replaces any planet-target attack
    /// automation, and `set_attack_automation` replaces this.
    pub fn set_planet_sun_attack_automation(source_planet_id: u64, target_sun_id: u64, threshold: u32) => set_planet_sun_attack_automation_as
);

// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn set_planet_sun_attack_automation_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_planet_id: u64,
    target_sun_id: u64,
    threshold: u32,
) -> Result<(), String> {
    nap::refuse_launch(ctx, sender, nap::swarm_target_owner(ctx, 0, target_sun_id, 0, 0))?;
    let _player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    let source = require_own_planet(
        ctx, sender, source_planet_id, "Source planet not found", "You don't own the source planet",
    )?;
    let target = ctx.db.sun2().sun_id().find(target_sun_id)
        .ok_or("Target sun not found")?;
    // Planet→sun probes convert 100:1 into super-probes on arrival, so the threshold uses
    // the higher "tiered" range (>= one full conversion). A relay across a galaxy border
    // pays the toll on EVERY firing, so its floor rises with that toll — otherwise the
    // planet's whole output would arrive as zero, forever. Also raised to the source's
    // level floor (see `source_level_floor`).
    let Some((floor, ceiling)) = planet_relay_threshold_range(
        LaunchKind::PlanetSun,
        border_toll(ctx, source.galaxy_id, target.galaxy_id),
        source.level,
    ) else {
        return Err(UNREACHABLE_GALAXY_ERR.to_string());
    };
    if !(floor..=ceiling).contains(&threshold) {
        return Err(format!("Threshold must be between {} and {}", floor, ceiling));
    }
    // Upsert (sun target → target_planet_id = 0). `last_fired_at` carries over; see
    // `set_attack_automation_as`'s twin of this upsert.
    if planet_relay_unchanged(ctx, sender, source_planet_id, (0, target_sun_id, 0), threshold) {
        return Ok(());
    }
    let last_fired_at = resume_relay_cooldown(
        ctx,
        NamedBody::Planet(source_planet_id),
        ctx.db.attack_automation().source_planet_id().find(source_planet_id).map(|a| a.last_fired_at),
    );
    ctx.db.attack_automation().source_planet_id().delete(source_planet_id);
    ctx.db.attack_automation().insert(AttackAutomation {
        target_base_id: 0,
        source_planet_id,
        owner_id: sender,
        target_planet_id: 0,
        target_sun_id,
        threshold,
        last_fired_at,
    });
    reschedule_planet_automation(ctx, source_planet_id);
    Ok(())
}

rate_limited_reducer!(
    pub fn clear_attack_automation(source_planet_id: u64) => clear_attack_automation_as
);

// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn clear_attack_automation_as(
    ctx: &ReducerContext,
    sender: Identity,
    source_planet_id: u64,
) -> Result<(), String> {
    let auto = ctx.db.attack_automation().source_planet_id().find(source_planet_id)
        .ok_or("No attack automation for this planet")?;
    if auto.owner_id != sender {
        return Err("Not your automation".to_string());
    }
    ctx.db.attack_automation().source_planet_id().delete(source_planet_id);
    park_relay_cooldown(ctx, NamedBody::Planet(source_planet_id), auto.last_fired_at);
    // Reschedule: may still have upgrade automation, or clear stale schedule
    reschedule_planet_automation(ctx, source_planet_id);
    Ok(())
}

player_reducer!(
    pub fn set_upgrade_automation(planet_id: u64) => set_upgrade_automation_as
);

// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn set_upgrade_automation_as(
    ctx: &ReducerContext,
    sender: Identity,
    planet_id: u64,
) -> Result<(), String> {
    let _player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    let _planet = require_own_planet(
        ctx, sender, planet_id, "Planet not found", "You don't own this planet",
    )?;
    // Nothing for the automation to do: `do_upgrade_planet` refuses a meteorite, and it
    // produces nothing, so the row would sit there until the body expired under it.
    let existing = ctx.db.upgrade_automation().planet_id().find(planet_id);
    // Already on: nothing to write. Re-saving it used to reschedule the planet anyway, which
    // made a repeated bulk set a cheap way to load the server with writes.
    if existing.as_ref().is_some_and(|a| a.owner_id == sender) {
        return Ok(());
    }
    if existing.is_none() {
        ctx.db.upgrade_automation().insert(UpgradeAutomation {
            planet_id,
            owner_id: sender,
        });
    }
    // Reschedule automation (clears any stale schedule and recomputes)
    reschedule_planet_automation(ctx, planet_id);
    Ok(())
}

rate_limited_reducer!(
    pub fn clear_upgrade_automation(planet_id: u64) => clear_upgrade_automation_as
);

// Deliberately NOT gated by `allow_action`: the Command Center's slices, its scheduled
// continuations and the bulk reducers all reach the world through here, so a gate at this
// level would cap a whole batch at `ACTION_BUDGET_MAX` bodies. The gate belongs in the
// `#[reducer]` entry points only.
fn clear_upgrade_automation_as(
    ctx: &ReducerContext,
    sender: Identity,
    planet_id: u64,
) -> Result<(), String> {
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

/// Re-evaluate one sun relay whose cooldown has just expired. The row is deleted by
/// SpacetimeDB once this returns, and `reschedule_sun_automation` arms a fresh one if the
/// relay is somehow still blocked.
#[reducer]
pub fn process_sun_automation(ctx: &ReducerContext, job: SunAutomationSchedule) {
    if !is_scheduler(ctx, "process_sun_automation") { return; }
    reschedule_sun_automation(ctx, job.source_sun_id);
}

#[reducer]
pub fn process_planet_automation(ctx: &ReducerContext, _job: PlanetAutomationSchedule) {
    if !is_scheduler(ctx, "process_planet_automation") { return; }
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

    // ── 2. Validate: planet, owner ──
    let Some(planet) = ctx.db.planet().planet_id().find(planet_id) else { return };
    let Some(owner_id) = planet.owner_id else { return };
    let Some(_player) = ctx.db.player().identity().find(owner_id) else { return };

    // ── 3. Materialize probes (at the owner's Construction) ──
    let (interval, rate) = effective_interval_and_rate(ctx, &planet);
    let (current_probes, new_tick) = apply_production_with_interval(&planet, ctx.timestamp, interval, rate);
    if new_tick != planet.last_update_tick || current_probes != planet.probes() {
        put_planet(ctx, Planet {
            last_update_tick: new_tick,
            ..planet
        }.with_probes(current_probes));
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
        // Drop the automation if the owner changed, or if its target body is gone (its
        // galaxy may have been collapsed). Checking the target here as well as on the
        // firing path below clears it the next time we look at this planet, instead of
        // only once it next reaches its threshold.
        let target_gone = if auto.target_sun_id != 0 {
            ctx.db.sun2().sun_id().find(auto.target_sun_id).is_none()
        } else if auto.target_base_id != 0 {
            ctx.db.base().base_id().find(auto.target_base_id).is_none()
        } else {
            ctx.db.planet().planet_id().find(auto.target_planet_id).is_none()
        };
        if auto.owner_id != owner_id || target_gone {
            ctx.db.attack_automation().source_planet_id().delete(planet_id);
        }
    }

    // ── 5. Try to act (upgrade has priority) ──
    if let Some(_) = ctx.db.upgrade_automation().planet_id().find(planet_id) {
        // The owner's Terraforming is the same at every level the climb buys, so it is read
        // once rather than once per level.
        let terraforming = get_player_upgrade_level(ctx, owner_id, TECH_TERRAFORMING);
        let (new_level, probes_left) = buy_levels(planet.level, current_probes, |level| {
            upgrade_cost_at_terraforming(upgrade_cost(level), terraforming)
        });
        if new_level != planet.level {
            put_planet(ctx, Planet {
                level: new_level,
                last_update_tick: new_tick,
                ..planet
            }.with_probes(probes_left));
            note_planet_level_raised(ctx, owner_id, new_level);
        }
        // Step 4's staleness check ran against the level this planet had on entry, so a
        // run that takes it TO MAX_LEVEL leaves the row behind. Nothing then schedules
        // for it (`schedule_automation` needs `level < MAX_LEVEL`), so without this the
        // row survives until some unrelated event pokes the planet — and the radial menu
        // shows Auto lit on a planet that can never upgrade again.
        if new_level >= MAX_LEVEL {
            ctx.db.upgrade_automation().planet_id().delete(planet_id);
        }
    }

    // Re-read planet: state may have changed from upgrade above
    let Some(planet) = ctx.db.planet().planet_id().find(planet_id) else { return };
    let current_probes = planet.probes();
    let last_tick = planet.last_update_tick;

    // Resolved once, reused by the scheduler below instead of recomputed: besides the
    // target lookup, `effective_planet_attack_threshold` does a `border_toll` lookup —
    // for a base-bound relay, a `base_galaxy` full-table scan — so a second call
    // just to schedule the NEXT firing would double that cost. Sound to reuse because nothing between here and the scheduler can change the
    // answer: firing either drains the planet, leaving the row as written, or deletes the
    // row outright, and the scheduler re-checks the row's existence before trusting this.
    let attack_auto = ctx.db.attack_automation().source_planet_id().find(planet_id);
    let attack_threshold = attack_auto
        .as_ref()
        .and_then(|auto| effective_planet_attack_threshold(ctx, auto, planet.galaxy_id, planet.level));
    if let Some(attack_auto) = attack_auto {
        // `None` is an unreachable target galaxy: hold, do not fire. Firing would fail the
        // launch and take the automation row down with it for something the player did not
        // do and that can reverse itself as the target galaxy is settled.
        //
        // Also held to `AUTOMATION_MIN_FIRE_INTERVAL_MS` since this row's OWN last firing,
        // regardless of threshold: a single large arrival, or a burst of several, can push
        // a planet over threshold well inside the interval its level floor implies, and
        // this is the backstop for that — the level floor bounds the steady-state rate,
        // this bounds a burst. Never written except on an actual fire (below), or the
        // cooldown would reset itself on every check and never expire.
        let cooldown_elapsed = ctx.timestamp >= cooldown_clears_at(attack_auto.last_fired_at);
        if attack_threshold.is_some_and(|t| current_probes >= u64::from(t)) && cooldown_elapsed {
            if attack_auto.target_sun_id != 0 {
                // Auto-attack a sun: launch all probes (they convert 100:1 to
                // super-probes on arrival).
                if let Some(sun) = ctx.db.sun2().sun_id().find(attack_auto.target_sun_id) {
                    let result = do_launch_swarm(
                        ctx, owner_id, planet,
                        0, attack_auto.target_sun_id, 0, 0, sun.position_x, sun.position_y,
                        current_probes, current_probes, last_tick,
                    );
                    if result.is_err() {
                        ctx.db.attack_automation().source_planet_id().delete(planet_id);
                    } else {
                        ctx.db.attack_automation().source_planet_id().update(AttackAutomation {
                            last_fired_at: ctx.timestamp,
                            ..attack_auto
                        });
                    }
                } else {
                    // Target sun gone — remove stale automation
                    ctx.db.attack_automation().source_planet_id().delete(planet_id);
                }
            } else if attack_auto.target_base_id != 0 {
                // Relay into a base. A base carries no automation of its own, so this is
                // the only way one gets fed without a player sending every load by hand.
                if let Some(base) = ctx.db.base().base_id().find(attack_auto.target_base_id) {
                    let result = do_launch_swarm(
                        ctx, owner_id, planet,
                        0, 0, attack_auto.target_base_id, 0, base.position_x, base.position_y,
                        current_probes, current_probes, last_tick,
                    );
                    if result.is_err() {
                        ctx.db.attack_automation().source_planet_id().delete(planet_id);
                    } else {
                        ctx.db.attack_automation().source_planet_id().update(AttackAutomation {
                            last_fired_at: ctx.timestamp,
                            ..attack_auto
                        });
                    }
                } else {
                    // Target base gone — remove stale automation
                    ctx.db.attack_automation().source_planet_id().delete(planet_id);
                }
            } else if let Some(target) = ctx.db.planet().planet_id().find(attack_auto.target_planet_id) {
                let result = do_launch_swarm(
                    ctx, owner_id, planet,
                    attack_auto.target_planet_id, 0, 0, 0, target.position_x, target.position_y,
                    current_probes, current_probes, last_tick,
                );
                if result.is_err() {
                    // Launch impossible (attrition) — remove automation, target unreachable
                    ctx.db.attack_automation().source_planet_id().delete(planet_id);
                } else {
                    ctx.db.attack_automation().source_planet_id().update(AttackAutomation {
                        last_fired_at: ctx.timestamp,
                        ..attack_auto
                    });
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
    // Re-fetched fresh rather than reusing the `attack_auto` above: a firing may just have
    // deleted the row (target gone, or the launch itself failed) or stamped its
    // `last_fired_at` to `ctx.timestamp` (a successful fire), and both `attack_threshold`
    // computed before that (still valid — see its own comment) and `last_fired_at` (NOT
    // valid if stale) need the row's current state, not its pre-firing one.
    let fresh_attack_auto = ctx.db.attack_automation().source_planet_id().find(planet_id);
    let has_attack_auto = fresh_attack_auto.is_some();
    let attack_last_fired_at = fresh_attack_auto.map_or(Timestamp::UNIX_EPOCH, |a| a.last_fired_at);
    schedule_automation(ctx, planet, has_attack_auto, attack_threshold, attack_last_fired_at);
}

/// When a relay held back by `AUTOMATION_MIN_FIRE_INTERVAL_MS` becomes eligible again.
///
/// One expression, read by both gates that block a firing, by the planet scheduler that
/// aims at it, and by the sun wake-up that retries at it — so the four cannot drift apart.
/// That matters most for the sun wake-up: a retry landing even fractionally before the gate
/// opens would find it still shut, and since SpacetimeDB deletes the job row once the
/// reducer returns, the relay would be left dormant exactly as it was before the wake-up
/// existed. Comparing `Timestamp`s directly rather than truncated milliseconds is what
/// makes "the wake-up time" and "the moment the gate opens" the same instant.
fn cooldown_clears_at(last_fired_at: Timestamp) -> Timestamp {
    last_fired_at + std::time::Duration::from_millis(AUTOMATION_MIN_FIRE_INTERVAL_MS)
}

/// The `Timestamp` at which `probe_count` — materializing from `last_update_tick` at `rate`
/// probes per `interval` — first reaches `threshold`.
///
/// Returns `last_update_tick` itself when already at or above `threshold`: "now", not
/// "never". That is what lets `schedule_automation` fold an ADDITIONAL time floor
/// (a firing cooldown) on top via `.max(...)` without a separate branch for "already
/// eligible" — the composition is correct either way, since `last_update_tick` can never
/// be later than the true production-reaches time it stands in for.
fn production_reaches(
    last_update_tick: Timestamp,
    probe_count: u64,
    threshold: u32,
    rate: u32,
    interval: u64,
) -> Timestamp {
    let threshold = u64::from(threshold);
    if probe_count >= threshold {
        return last_update_tick;
    }
    let probes_needed = threshold - probe_count;
    let ticks_needed = probes_needed.div_ceil(u64::from(rate.max(1)));
    last_update_tick + std::time::Duration::from_millis(ticks_needed * interval)
}

/// Insert a schedule for the next automation action on a planet.
/// Assumes the planet's probe_count and last_update_tick are already materialized,
/// and that the caller already tried to act (so if probes >= threshold, the action
/// either succeeded — draining the planet — or was impossible and automation was removed).
///
/// `attack_threshold` and `attack_last_fired_at` arrive pre-resolved from
/// `reschedule_planet_automation`: the same effective attack threshold it already paid for,
/// reused here rather than recomputed.
/// `has_attack_auto` is passed separately from `attack_threshold` because the two can
/// disagree: a relay aimed at an unreachable galaxy still HAS a row (so its planet keeps
/// being scheduled reactively) even though its effective threshold is `None` (so it
/// contributes nothing below).
fn schedule_automation(
    ctx: &ReducerContext,
    planet: Planet,
    has_attack_auto: bool,
    attack_threshold: Option<u32>,
    attack_last_fired_at: Timestamp,
) {
    let has_upgrade = ctx.db.upgrade_automation().planet_id().find(planet.planet_id).is_some();

    if !((has_upgrade && planet.level < MAX_LEVEL) || has_attack_auto) {
        return; // nothing reachable via production
    }
    let (interval, rate) = effective_interval_and_rate(ctx, &planet);
    if rate == 0 {
        // A meteorite produces nothing, so no threshold is ever reached by waiting.
        // Its automations still fire reactively, from the arrival path that calls
        // `reschedule_planet_automation` after probes land.
        return;
    }

    // Whichever active automation fires FIRST wins, but the two are no longer combined
    // into one shared probe threshold: upgrade automation has no minimum-interval floor,
    // attack automation does, and a floor on TIME cannot be folded into a floor on PROBES.
    // Each computes its own next fire time independently instead; `production_reaches`
    // returns `last_update_tick` itself — now, not never — when already past its own
    // threshold, so a time floor composes with `.max(...)` rather than needing a special
    // case for "already there".
    let mut fire_at: Option<Timestamp> = None;
    if has_upgrade && planet.level < MAX_LEVEL {
        // Terraforming discount has to be in the cost here, or automation waits for
        // probes the upgrade no longer needs.
        let cost = upgrade_cost_for(ctx, planet.level, planet.owner_id);
        let t = production_reaches(planet.last_update_tick, planet.probes(), cost, rate, interval);
        fire_at = Some(fire_at.map_or(t, |cur| cur.min(t)));
    }
    if has_attack_auto {
        if let Some(threshold) = attack_threshold {
            let natural = production_reaches(planet.last_update_tick, planet.probes(), threshold, rate, interval);
            // Additionally held to AUTOMATION_MIN_FIRE_INTERVAL_MS since this row's own
            // last firing — see the matching gate in `reschedule_planet_automation`.
            let t = natural.max(cooldown_clears_at(attack_last_fired_at));
            fire_at = Some(fire_at.map_or(t, |cur| cur.min(t)));
        }
    }
    let Some(fire_at) = fire_at else { return };

    // If this time is in the past or very near (scheduler fired slightly early, or the
    // planet was already past its threshold and only the cooldown held it), SpacetimeDB
    // will fire it again immediately — correctly retrying.
    ctx.db.planet_automation_schedule().insert(PlanetAutomationSchedule {
        scheduled_id: 0,
        scheduled_at: ScheduleAt::Time(fire_at),
        planet_id: planet.planet_id,
    });
}



/// Record the language the caller reads the game in.
///
/// Everything drawn in the browser takes the language from the client; this is stored only
/// so the asynchronous emails, which are composed with no request in scope, can be sent in
/// it. Validated rather than trusted: the value reaches an email template.
#[reducer]
pub fn set_locale(ctx: &ReducerContext, locale: String) -> Result<(), String> {
    if locale.len() > 8
        || !locale.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
    {
        return Err("Invalid locale".to_string());
    }
    update_private(ctx, acting_identity(ctx), |pp| pp.locale = Some(locale.clone()));
    Ok(())
}

/// Pure: whether a trimmed username has an allowed length, counted in characters.
fn username_length_valid(name: &str) -> bool {
    (1..=balance::MAX_USERNAME_LENGTH).contains(&name.chars().count())
}

#[reducer]
pub fn set_username(ctx: &ReducerContext, username: String) -> Result<(), String> {
    let sender = acting_identity(ctx);
    require_not_banned(ctx, sender)?;
    if !allow_action(ctx, sender) { return Ok(()); }
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    if !player.verified {
        return Err("Must verify email before setting username".to_string());
    }
    let trimmed = username.trim().to_string();
    if !username_length_valid(&trimmed) {
        return Err(format!("Username must be 1-{} characters", balance::MAX_USERNAME_LENGTH));
    }
    // Enforce uniqueness using btree index on username_lower (O(1) lookup)
    let lower = trimmed.to_lowercase();
    let taken = ctx.db.player().username_lower().filter(&lower)
        .any(|p| p.identity != sender);
    if taken {
        return Err("Username already taken".to_string());
    }
    // `player` is public and subscribed by every client: an unchanged name is not rewritten.
    if player.username == trimmed {
        return Ok(());
    }
    ctx.db.player().identity().update(Player {
        username: trimmed,
        username_lower: lower,
        ..player
    });
    Ok(())
}

#[reducer]
pub fn set_color(ctx: &ReducerContext, hue: u16) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_action(ctx, sender) { return Ok(()); }
    if hue >= 360 {
        return Err("Hue must be 0–359".to_string());
    }
    // Recoloring costs premium currency (the free spawn color is set directly
    // in play_as_guest, bypassing this reducer), so it requires a verified account.
    let player = require_verified_player(ctx, sender)?;
    let pp = effective_private(ctx, sender).ok_or("Player not found")?;
    if pp.credits < SET_COLOR_COST_CREDITS {
        return Err("Not enough credits".to_string());
    }
    ctx.db.player().identity().update(Player {
        color: hue,
        ..player
    });
    update_private(ctx, sender, |p| p.credits -= SET_COLOR_COST_CREDITS);
    Ok(())
}

/// Whether `sender` owns cosmetic item `item_id` of `item_kind` (0 = skin, 1 =
/// particle effect, 2 = emote), via a `PlayerUnlock` row. Shared by every cosmetic
/// equip/buy reducer pair so ownership is checked the same way for all of them.
fn owns_item(ctx: &ReducerContext, sender: Identity, item_kind: u8, item_id: u32) -> bool {
    ctx.db.player_unlock().player_id().filter(&sender)
        .any(|u| u.item_kind == item_kind && u.item_id == item_id)
}

/// Buy cosmetic item `item_id` of `item_kind` for `price` credits: requires a
/// verified account, rejects an already-owned item, then deducts credits and
/// records the unlock. Shared by `buy_skin`, `buy_particle_effect` and `buy_emote`.
fn purchase_cosmetic(
    ctx: &ReducerContext,
    sender: Identity,
    item_kind: u8,
    item_id: u32,
    price: u64,
) -> Result<(), String> {
    // Cosmetics are premium content — only verified accounts may own them.
    require_verified_player(ctx, sender)?;
    if owns_item(ctx, sender, item_kind, item_id) {
        return Err("Already owned".to_string());
    }
    let pp = effective_private(ctx, sender).ok_or("Player not found")?;
    if pp.credits < price {
        return Err("Not enough credits".to_string());
    }
    update_private(ctx, sender, |p| p.credits -= price);
    ctx.db.player_unlock().insert(PlayerUnlock {
        unlock_id: 0,
        player_id: sender,
        item_kind,
        item_id,
    });
    Ok(())
}

#[reducer]
pub fn set_animation(ctx: &ReducerContext, animation: u8) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_action(ctx, sender) { return Ok(()); }
    if animation >= ANIMATION_COUNT {
        return Err("Unknown animation".to_string());
    }
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    // Animation 0 ("None") is always available; any other style must be owned
    // (bought with credits via `buy_skin`).
    if animation != 0 && !owns_item(ctx, sender, 0, animation as u32) {
        return Err("Skin not owned".to_string());
    }
    if player.animation == animation {
        return Ok(());
    }
    ctx.db.player().identity().update(Player {
        animation,
        ..player
    });
    Ok(())
}

/// Buy a skin (animation) with premium currency. Idempotent-safe: rejects if
/// the player already owns it.
#[reducer]
pub fn buy_skin(ctx: &ReducerContext, item_id: u32) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_action(ctx, sender) { return Ok(()); }
    if item_id == 0 || item_id >= ANIMATION_COUNT as u32 {
        return Err("Unknown skin".to_string());
    }
    let price = skin_price_credits(item_id as u8);
    purchase_cosmetic(ctx, sender, 0, item_id, price)
}

#[reducer]
pub fn set_particle_effect(ctx: &ReducerContext, particle_effect: u8) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_action(ctx, sender) { return Ok(()); }
    if particle_effect >= PARTICLE_EFFECT_COUNT {
        return Err("Unknown particle effect".to_string());
    }
    let player = ctx.db.player().identity().find(sender)
        .ok_or("Player not found")?;
    // Effect 0 ("None") is always available; any other effect must be owned
    // (bought with credits via `buy_particle_effect`).
    if particle_effect != 0 && !owns_item(ctx, sender, 1, particle_effect as u32) {
        return Err("Particle effect not owned".to_string());
    }
    if player.particle_effect == particle_effect {
        return Ok(());
    }
    ctx.db.player().identity().update(Player {
        particle_effect,
        ..player
    });
    Ok(())
}

/// Buy a particle effect with premium currency. Idempotent-safe: rejects if
/// the player already owns it.
#[reducer]
pub fn buy_particle_effect(ctx: &ReducerContext, item_id: u32) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_action(ctx, sender) { return Ok(()); }
    if item_id == 0 || item_id >= PARTICLE_EFFECT_COUNT as u32 {
        return Err("Unknown particle effect".to_string());
    }
    let price = particle_effect_price_credits(item_id as u8);
    purchase_cosmetic(ctx, sender, 1, item_id, price)
}

/// Milliseconds since the unix epoch, the unit the subscription arithmetic works in.
fn timestamp_ms(t: Timestamp) -> u64 {
    t.to_duration_since_unix_epoch().unwrap_or_default().as_millis() as u64
}

/// New expiry after buying or renewing: the period is added to whichever is later,
/// now or the current expiry. Renewing early therefore extends rather than restarts,
/// so a player never burns paid days by topping up before they run out.
fn extended_expiry_ms(now_ms: u64, current_expiry_ms: u64, period_days: u64) -> u64 {
    now_ms.max(current_expiry_ms) + period_days * SUBSCRIPTION_PERIOD_MS_PER_DAY
}

/// Same as `extended_expiry_ms`, for a period given in milliseconds.
fn extended_expiry_by_ms(now_ms: u64, current_expiry_ms: u64, period_ms: u64) -> u64 {
    now_ms.max(current_expiry_ms) + period_ms
}

/// One boost kind as the catalogue prices it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct BoostSpec {
    pub(crate) price_credits: u64,
    pub(crate) period_ms: u64,
    /// Percent of the unboosted rate; 200 is twice as fast.
    pub(crate) multiplier_pct: u32,
}

/// The catalogue row for `kind`, or `None` for a kind that is not for sale, so an unknown
/// id is refused rather than falling through to some other price.
pub(crate) fn boost_spec(kind: u8) -> Option<BoostSpec> {
    balance::BOOSTS.iter().find(|(k, ..)| *k == kind).map(|(_, price, hours, pct)| BoostSpec {
        price_credits: *price,
        period_ms: hours * 60 * 60 * 1000,
        multiplier_pct: *pct,
    })
}

fn find_boost(ctx: &ReducerContext, id: Identity, kind: u8) -> Option<PlayerBoost> {
    ctx.db.player_boost().player_id().filter(&id).find(|b| b.kind == kind)
}

/// When `id`'s boost of `kind` ends, in millis since the epoch; zero when there has never
/// been one. A past value is an expired boost, which every reader treats as none.
pub(crate) fn boost_expires_ms(ctx: &ReducerContext, id: Identity, kind: u8) -> u64 {
    find_boost(ctx, id, kind).map_or(0, |b| b.expires_ms)
}

/// Buy a boost, or extend the one of that kind already running by another period. The
/// multiplier never grows: a second purchase only adds time.
#[reducer]
pub fn buy_boost(ctx: &ReducerContext, kind: u8) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_action(ctx, sender) { return Ok(()); }
    // Bought with credits, like a rental, so the same verified-only rule.
    require_verified_player(ctx, sender)?;
    let spec = boost_spec(kind).ok_or("Unknown boost")?;
    // What each kind needs before it can do anything. A new kind must add its own arm.
    match kind {
        BOOST_CPU_REGEN => require_feature(ctx, sender, FEATURE_COMMAND_CENTER)?,
        _ => return Err("Unknown boost".to_string()),
    }

    let pp = effective_private(ctx, sender).ok_or("Player not found")?;
    if pp.credits < spec.price_credits {
        return Err("Not enough credits".to_string());
    }

    // Price the time before this purchase at the rate that applied to it. Without this a
    // lapsed boost bought again would be applied to the gap since it lapsed.
    if kind == BOOST_CPU_REGEN {
        materialize_cpu(ctx, sender);
    }

    let now_ms = timestamp_ms(ctx.timestamp);
    let existing = find_boost(ctx, sender, kind);
    let current_ms = existing.as_ref().map_or(0, |b| b.expires_ms);
    let expires_ms = extended_expiry_by_ms(now_ms, current_ms, spec.period_ms);

    update_private(ctx, sender, |p| p.credits -= spec.price_credits);
    match existing {
        Some(b) => {
            ctx.db.player_boost().boost_id().update(PlayerBoost { expires_ms, ..b });
        }
        None => {
            ctx.db.player_boost().insert(PlayerBoost { boost_id: 0, player_id: sender, kind, expires_ms });
        }
    }
    touch_active(ctx, sender);
    Ok(())
}

/// Credits and days for a Command Center rental plan. 0 is the month, 1 is the
/// single day. An unknown id has no price, so it cannot fall through to a cheap one.
fn command_center_plan(plan: u8) -> Option<(u64, u64)> {
    match plan {
        0 => Some((COMMAND_CENTER_COST_CREDITS, COMMAND_CENTER_PERIOD_DAYS)),
        1 => Some((COMMAND_CENTER_DAY_COST_CREDITS, COMMAND_CENTER_DAY_PERIOD_DAYS)),
        _ => None,
    }
}

/// Buy or renew Command Center access. `plan` selects the month (0) or the
/// single day (1); renewing early extends whichever period is running rather
/// than restarting it.
#[reducer]
pub fn buy_command_center(ctx: &ReducerContext, plan: u8) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_action(ctx, sender) { return Ok(()); }
    // Rented features are premium content — only verified accounts may hold one.
    require_verified_player(ctx, sender)?;

    let (cost, days) = command_center_plan(plan).ok_or("Unknown rental plan")?;

    let pp = effective_private(ctx, sender).ok_or("Player not found")?;
    if pp.credits < cost {
        return Err("Not enough credits".to_string());
    }

    let existing = find_subscription(ctx, sender, FEATURE_COMMAND_CENTER);
    let current_expiry_ms = existing.as_ref().map(|s| timestamp_ms(s.expires_at)).unwrap_or(0);
    let expires_ms = extended_expiry_ms(
        timestamp_ms(ctx.timestamp),
        current_expiry_ms,
        days,
    );
    let expires_at = Timestamp::from_micros_since_unix_epoch((expires_ms * 1000) as i64);

    update_private(ctx, sender, |p| p.credits -= cost);
    match existing {
        Some(s) => {
            ctx.db.feature_subscription().subscription_id().update(FeatureSubscription {
                expires_at,
                ..s
            });
        }
        None => {
            ctx.db.feature_subscription().insert(FeatureSubscription {
                subscription_id: 0,
                player_id: sender,
                feature_id: FEATURE_COMMAND_CENTER,
                expires_at,
            });
        }
    }
    touch_active(ctx, sender);
    Ok(())
}

#[reducer]
pub fn set_email_unsubscribed(ctx: &ReducerContext, identity_hex: String, unsubscribed: bool) -> Result<(), String> {
    let sender = ctx.sender();
    let actor = acting_identity(ctx);

    // Determine target: service can unsubscribe any player, players can only unsubscribe themselves
    let target = if let Some(service) = ctx.db.service_config().key().find(&SERVICE_CONFIG_KEY.to_string()) {
        if service.service_identity == sender {
            parse_identity(&identity_hex)?
        } else {
            actor
        }
    } else {
        actor
    };

    if ctx.db.player().identity().find(target).is_none() {
        return Err("Player not found".to_string());
    }
    update_private(ctx, target, |pp| pp.email_unsubscribed = unsubscribed);
    Ok(())
}

#[reducer]
pub fn upgrade_player_tech(ctx: &ReducerContext, upgrade_type: u8) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_player_action(ctx, sender)? { return Ok(()); }
    buy_tech_level(ctx, sender, upgrade_type)?;
    touch_active(ctx, sender);
    Ok(())
}

/// Sell `player` one level of `upgrade_type` at the live price, and return the level it
/// now holds. The one purchase path: `upgrade_player_tech` calls it for a click and the
/// research queue for a queued level, so the two can never charge differently. Neither
/// the action gate nor `touch_active` belongs here: the queue buys for a player who is
/// usually offline.
pub(crate) fn buy_tech_level(ctx: &ReducerContext, sender: Identity, upgrade_type: u8) -> Result<u32, String> {
    if upgrade_type as usize >= TECH_COUNT {
        return Err(format!("Invalid upgrade type (0 to {})", TECH_COUNT - 1));
    }

    if ctx.db.player().identity().find(sender).is_none() {
        return Err("Player not found".to_string());
    }

    // Find existing upgrade level
    let current_level = get_player_upgrade_level(ctx, sender, upgrade_type);

    if current_level >= MAX_UPGRADE_LEVEL {
        return Err("Upgrade already at max level".to_string());
    }

    // The tech tree, and only on the first level. See `unmet_tech_prerequisite`: a
    // prerequisite unlocks a tech rather than holding it open, so a player who already has
    // levels in one keeps buying them whatever the tree says today.
    if current_level == 0 {
        if let Some((needed, level)) = unmet_tech_prerequisite(ctx, sender, upgrade_type) {
            return Err(format!(
                "Requires {} at level {}",
                tech_name(needed),
                level
            ));
        }
    }

    let cost = tech_step_cost(ctx, upgrade_type, current_level);
    let pp = effective_private(ctx, sender).ok_or("Player not found")?;
    if pp.energy < cost {
        return Err(format!("Not enough energy (need {}, have {})", cost, pp.energy));
    }

    // Deduct energy
    update_private(ctx, sender, |p| p.energy -= cost);

    // Construction changes the production interval of every planet the player holds, so
    // the backlog is paid at the old rate before the level moves; likewise the planets
    // around the player's Habitat and Siphon bases for the techs that move those, and the
    // player's bases themselves for the techs that move what they pay.
    let changes = TechChangeScope::of(&[upgrade_type]);
    let footprint = changes.settle_before(ctx, sender);

    // Update or insert upgrade
    if let Some(existing) = ctx.db.player_upgrade().player_id().filter(sender)
        .find(|u| u.upgrade_type == upgrade_type)
    {
        ctx.db.player_upgrade().upgrade_id().update(PlayerUpgrade {
            level: existing.level + 1,
            ..existing
        });
    } else {
        ctx.db.player_upgrade().insert(PlayerUpgrade {
            upgrade_id: 0,
            player_id: sender,
            upgrade_type,
            level: 1,
        });
    }
    put_player_tech(ctx, sender);

    // And rescheduled at the new one.
    changes.reschedule_after(ctx, sender, &footprint);

    Ok(current_level + 1)
}

/// Which accounting a change to some of a player's tech levels can move, so the backlog is
/// settled at the old levels before the change and rescheduled at the new ones after it.
#[derive(Clone, Copy, Default)]
struct TechChangeScope {
    /// Construction: every planet the player holds.
    construction: bool,
    /// Habitat, Siphon or a radius gate: the planets around the player's Habitat and Siphon
    /// bases, enemy planets under a Siphon included.
    production_field: bool,
    /// An energy-line gate (Refining among them): what the player's bases pay.
    base_energy: bool,
}

impl TechChangeScope {
    fn of(changed: &[u8]) -> TechChangeScope {
        TechChangeScope {
            construction: changed.contains(&TECH_CONSTRUCTION),
            production_field: changed.iter().any(|&t| tech_moves_production_field(t)),
            base_energy: changed.iter().any(|t| BaseLine::Energy.gate_techs().contains(t)),
        }
    }

    /// Settle at the levels in force now. Returns the production-field footprint, read
    /// before the change, for `reschedule_after`.
    fn settle_before(self, ctx: &ReducerContext, player: Identity) -> Vec<(i32, i32, i32)> {
        if self.construction {
            settle_owned_planets(ctx, player);
        }
        if self.base_energy {
            let ids: Vec<u64> = ctx.db.base().owner_key().filter(player).map(|b| b.base_id).collect();
            for id in ids {
                settle_base(ctx, id);
            }
        }
        if !self.production_field {
            return Vec::new();
        }
        let footprint = production_footprint(ctx, player);
        for &(x, y, r) in &footprint {
            settle_planets_near(ctx, x, y, r);
        }
        footprint
    }

    /// Reschedule at the new levels.
    fn reschedule_after(self, ctx: &ReducerContext, player: Identity, footprint: &[(i32, i32, i32)]) {
        if self.construction {
            reschedule_owned_planets(ctx, player);
        }
        for &(x, y, r) in footprint {
            reschedule_planets_near_base(ctx, x, y, r);
        }
    }
}

/// Reset (re-spec) all of a player's tech upgrades in one paid action: every
/// upgrade level goes back to 0, the energy spent on them is refunded, and a
/// flat credit cost is charged.
#[reducer]
pub fn reset_player_tech(ctx: &ReducerContext) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_action(ctx, sender) { return Ok(()); }
    // Re-spec is a credit-priced premium action → verified accounts only.
    require_verified_player(ctx, sender)?;
    let pp = effective_private(ctx, sender).ok_or("Player not found")?;

    if pp.credits < UPGRADE_RESET_COST_CREDITS {
        return Err("Not enough credits".to_string());
    }

    let upgrades: Vec<PlayerUpgrade> = ctx.db.player_upgrade().player_id().filter(sender).collect();
    if upgrades.iter().all(|u| u.level == 0) {
        return Err("No upgrades to reset".to_string());
    }

    refund_techs(ctx, sender, upgrades, UPGRADE_RESET_COST_CREDITS);

    touch_active(ctx, sender);
    Ok(())
}

/// Zero `rows`, refund the energy they cost and charge `cost_credits`: the one place a
/// re-spec happens, shared by the full reset and the single-tech refund. The caller has
/// already checked that the player can pay.
///
/// Refunds every point of energy spent, at whichever curve is live: the inverse of the step
/// cost `upgrade_player_tech` charged (see `tech_cumulative`). The two must stay in
/// lock-step: refunding a cumulative that does not match what was charged is either a mint
/// or a theft.
fn refund_techs(ctx: &ReducerContext, sender: Identity, rows: Vec<PlayerUpgrade>, cost_credits: u64) {
    // Credits are unsigned: an unchecked caller would wrap the balance rather than fail.
    assert!(
        effective_private(ctx, sender).is_some_and(|p| p.credits >= cost_credits),
        "refund_techs: caller did not check the price"
    );
    let mut refund: u64 = 0;
    // Paid at the old levels before they go; see `upgrade_player_tech`.
    let held: Vec<u8> = rows.iter().filter(|u| u.level > 0).map(|u| u.upgrade_type).collect();
    let changes = TechChangeScope::of(&held);
    let footprint = changes.settle_before(ctx, sender);
    for u in rows {
        refund = refund.saturating_add(tech_cumulative(ctx, u.upgrade_type, u.level));
        if u.level != 0 {
            ctx.db.player_upgrade().upgrade_id().update(PlayerUpgrade {
                level: 0,
                ..u
            });
        }
    }
    put_player_tech(ctx, sender);

    update_private(ctx, sender, |p| {
        p.credits -= cost_credits;
        p.energy = p.energy.saturating_add(refund);
    });

    changes.reschedule_after(ctx, sender, &footprint);

    // The refund would otherwise go straight back into whatever was queued, and a stored
    // queue was validated against levels that only go up; see `research_queue`.
    clear_research_queue_of(ctx, sender);
}

/// Refund one tech, every level of it, for `TECH_REFUND_COST_CREDITS`. Refused while a
/// tech that has it as a prerequisite holds levels; see `refund_blocker`.
#[reducer]
pub fn refund_player_tech(ctx: &ReducerContext, upgrade_type: u8) -> Result<(), String> {
    let sender = acting_identity(ctx);
    if !allow_action(ctx, sender) { return Ok(()); }
    // Credit-priced, like the full reset: verified accounts only.
    require_verified_player(ctx, sender)?;
    if upgrade_type as usize >= TECH_COUNT {
        return Err(format!("Invalid upgrade type (0 to {})", TECH_COUNT - 1));
    }
    let pp = effective_private(ctx, sender).ok_or("Player not found")?;

    let row = ctx.db.player_upgrade().player_id().filter(sender)
        .find(|u| u.upgrade_type == upgrade_type && u.level > 0)
        .ok_or("No levels to refund")?;
    if let Some(child) = refund_blocker(|t| get_player_upgrade_level(ctx, sender, t), upgrade_type) {
        return Err(format!("Refund {} first", tech_name(child)));
    }
    if pp.credits < TECH_REFUND_COST_CREDITS {
        return Err("Not enough credits".to_string());
    }

    refund_techs(ctx, sender, vec![row], TECH_REFUND_COST_CREDITS);

    touch_active(ctx, sender);
    Ok(())
}

#[cfg(test)]
mod tests;
