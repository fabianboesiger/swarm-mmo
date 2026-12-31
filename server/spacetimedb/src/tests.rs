    use super::*;

    /// A representative mid-range border toll, used throughout these tests wherever a
    /// crossing needs to pay some nonzero, non-total toll. Not tied to any curve —
    /// `galaxy_border_toll` reads a galaxy's age, not a fixed anchor.
    const TEST_BORDER_TOLL_PCT: u32 = 90;

    /// The sun renumbering in `migrate_sun_split` rewrites every stored `target_sun_id`
    /// through this. All three of its cases were bugs at some point in writing it, so each
    /// is pinned here.
    #[test]
    fn a_black_hole_target_is_never_renumbered() {
        // `target_sun_id` carries the target GALAXY id when `target_black_hole` is set, and
        // a galaxy id can be numerically equal to a sun id — galaxy 1 and sun 1 both exist.
        // Mapping it would point a black-hole strike at whatever sun 1 became.
        let map = HashMap::from([(1u64, 42u64)]);
        assert_eq!(crate::migrations::remapped_target_sun(true, 1, &map), Some(1));
    }

    #[test]
    fn a_live_sun_target_follows_its_new_id() {
        // Old ids need not be contiguous: suns deleted with a collapsed galaxy leave gaps,
        // and the survivors compress into 1..N.
        let map = HashMap::from([(7u64, 1u64), (900u64, 2u64)]);
        assert_eq!(crate::migrations::remapped_target_sun(false, 7, &map), Some(1));
        assert_eq!(crate::migrations::remapped_target_sun(false, 900, &map), Some(2));
    }

    #[test]
    fn a_target_sun_that_is_gone_drops_the_row_rather_than_aliasing_a_live_one() {
        // The regression this exists for. Sun 2 was deleted, so nothing maps it; the
        // surviving suns renumbered into 1..2, which means the stale id 2 now NAMES a live
        // sun. Carrying it verbatim — which was harmless while ids never moved — would
        // retarget a doomed swarm onto somebody's real sun. `None` tells the caller to
        // delete the row, which is what its own arrival code would have done anyway.
        let map = HashMap::from([(5u64, 1u64), (9u64, 2u64)]);
        assert_eq!(crate::migrations::remapped_target_sun(false, 2, &map), None);
    }

    // ── Bases ────────────────────────────────────────────────────────────────

    #[test]
    fn base_drain_burns_its_level_per_tick() {
        // Level is throughput: a level-10 base eats ten times what a level-1 one eats over
        // the same window, which is what caps a galaxy at 74 finished bases.
        let iv = PROBE_PRODUCTION_INTERVAL_MS;
        let (left1, ticks1, _) = base_drain(1000, base_upkeep_per_tick(1), 10 * iv, iv);
        let (left10, ticks10, _) = base_drain(1000, base_upkeep_per_tick(10), 10 * iv, iv);
        assert_eq!((left1, ticks1), (990, 10));
        assert_eq!((left10, ticks10), (900, 10));
    }

    #[test]
    fn base_drain_pays_only_for_the_ticks_it_could_afford() {
        // The whole reason `base_drain` returns ticks rather than letting the caller divide
        // elapsed time: a base that runs out partway through must not be paid for the rest
        // of the window, or the payout mints energy out of super-probes that were not there.
        let iv = PROBE_PRODUCTION_INTERVAL_MS;
        let (left, ticks, consumed) = base_drain(5, base_upkeep_per_tick(1), 100 * iv, iv);
        assert_eq!(left, 0, "a base that empties is left at zero, not underflowed");
        assert_eq!(ticks, 5, "paid for five ticks, not a hundred");
        assert_eq!(consumed, 5 * iv);
    }

    #[test]
    fn base_drain_carries_the_sub_interval_remainder() {
        // Advancing by consumed_ms rather than to `now` is what keeps a base on the same
        // footing as a planet: settling twice inside one interval must not lose the part-tick.
        let iv = PROBE_PRODUCTION_INTERVAL_MS;
        let (left, ticks, consumed) = base_drain(100, base_upkeep_per_tick(3), iv + iv / 2, iv);
        assert_eq!((left, ticks), (97, 1));
        assert_eq!(consumed, iv, "only the whole tick is consumed");
    }

    #[test]
    fn a_garrison_too_small_for_one_tick_is_spent_not_stranded() {
        // The rule is "can no longer pay its upkeep", not "reaches exactly zero". A level-3
        // base left holding 2 after combat can never afford a tick; treating that as
        // "nothing elapsed" froze it forever — never paying and, for a neutral base, holding
        // its cell against galaxy generation. It is burned out instead, and `settle_base`
        // turns anything that comes back with nothing left dormant, or removes it if neutral.
        let iv = PROBE_PRODUCTION_INTERVAL_MS;
        let (left, ticks, _) = base_drain(2, 3, 100 * iv, iv);
        assert_eq!((left, ticks), (0, 0), "a base that cannot buy a tick must not survive");

        // Still nothing before a whole interval has passed: an under-funded base is not
        // removed the instant it is created, only once it owes a tick it cannot pay.
        let (left, ticks, _) = base_drain(2, 3, iv / 2, iv);
        assert_eq!((left, ticks), (2, 0));
    }

    #[test]
    fn base_drain_spends_whole_ticks_and_keeps_what_buys_another() {
        // 7 super-probes at 3/tick buys two ticks; the 1 left over still cannot buy a third,
        // so the base is spent rather than left standing on an unusable remainder.
        let iv = PROBE_PRODUCTION_INTERVAL_MS;
        let (left, ticks, _) = base_drain(7, 3, 2 * iv, iv);
        assert_eq!((left, ticks), (1, 2), "two whole ticks paid, remainder held");
        let (left, ticks, _) = base_drain(7, 3, 100 * iv, iv);
        assert_eq!((left, ticks), (1, 2), "the third tick is unaffordable, so it is not paid");
    }

    /// The base economy as it was before the payout ledger: every sweep settled every base,
    /// moving its anchor each time. Returns the ticks paid and the sweep at which it went
    /// dormant. The reference `base_sweep_action` has to reproduce exactly.
    fn base_payout_by_settling_every_sweep(superprobes: u64, level: u32, sweeps: &[u64]) -> (u64, Option<usize>) {
        let iv = PROBE_PRODUCTION_INTERVAL_MS;
        let (mut sp, mut anchor, mut paid) = (superprobes, 0u64, 0u64);
        for (i, &now) in sweeps.iter().enumerate() {
            let (left, ticks, consumed) = base_drain(sp, base_upkeep_per_tick(level), now - anchor, iv);
            if ticks == 0 && left > 0 {
                continue;
            }
            paid += ticks;
            sp = left;
            anchor += consumed;
            if left == 0 {
                return (paid, Some(i));
            }
        }
        (paid, None)
    }

    /// The same base under the ledger: the anchor moves only on `settle_at` sweeps (an
    /// event such as an upgrade or an arrival, which settles) and when it runs dry.
    fn base_payout_by_ledger(
        superprobes: u64,
        level: u32,
        sweeps: &[u64],
        settle_at: impl Fn(usize) -> bool,
    ) -> (u64, Option<usize>) {
        let iv = PROBE_PRODUCTION_INTERVAL_MS;
        let (mut sp, mut anchor, mut ledger, mut paid) = (superprobes, 0u64, 0u64, 0u64);
        for (i, &now) in sweeps.iter().enumerate() {
            let settle = settle_at(i)
                || base_sweep_action(sp, level, anchor, ledger, now) == BaseSweep::Settle;
            if settle {
                // What `settle_base` does, in the same order.
                let (left, ticks, consumed) =
                    base_drain_settled(sp, base_upkeep_per_tick(level), now - anchor, iv);
                if ticks == 0 && left > 0 {
                    continue;
                }
                paid += base_ticks_owed(sp, level, anchor, ledger, now);
                sp = left;
                anchor += consumed;
                ledger = 0;
                if left == 0 {
                    return (paid, Some(i));
                }
            } else if let BaseSweep::Pay(ticks) = base_sweep_action(sp, level, anchor, ledger, now) {
                paid += ticks;
                ledger = now;
            }
        }
        (paid, None)
    }

    #[test]
    fn the_payout_ledger_pays_exactly_what_settling_every_sweep_paid() {
        // The success criterion for no longer rewriting the public `base` row every minute:
        // the same energy, and dormancy on the same sweep, for every garrison and level,
        // including remainders too small to buy a tick (7 at 3 per tick) and sweeps that
        // arrive late. Settling in between (an upgrade, a delivery) must change nothing
        // either, since the old code settled on every sweep anyway.
        let mut seed = 0x9e37_79b9_u64;
        let mut jitter = || {
            seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
            (seed >> 33) % 20_000
        };
        let sweeps: Vec<u64> = (1..=2_000u64).map(|k| k * 30_000 + jitter()).collect();
        for level in [1, 2, 3, 7, 10, MAX_LEVEL] {
            for superprobes in [1, 2, 5, 7, 11, 100, 1_000, 5_555] {
                let expected = base_payout_by_settling_every_sweep(superprobes, level, &sweeps);
                assert_eq!(
                    base_payout_by_ledger(superprobes, level, &sweeps, |_| false),
                    expected,
                    "sweep only: level {level}, {superprobes} super-probes",
                );
                assert_eq!(
                    base_payout_by_ledger(superprobes, level, &sweeps, |i| i % 7 == 3),
                    expected,
                    "with events settling in between: level {level}, {superprobes} super-probes",
                );
            }
        }
    }

    #[test]
    fn a_base_that_keeps_running_is_never_rewritten_by_the_sweep() {
        // The point of the ledger: a supplied base that is not running dry is only ever
        // paid, never settled, so the public row is left alone.
        let iv = PROBE_PRODUCTION_INTERVAL_MS;
        let mut ledger = 0;
        for k in 1..=120u64 {
            let now = k * iv / 2;
            let action = base_sweep_action(10_000, 1, 0, ledger, now);
            assert_ne!(action, BaseSweep::Settle, "sweep {k}");
            if let BaseSweep::Pay(ticks) = action {
                assert_eq!(ticks, 1, "one tick per interval, paid on the sweep after it falls due");
                ledger = now;
            }
        }
    }

    #[test]
    fn a_ledger_from_before_the_anchor_owes_nothing_twice() {
        // A missing ledger reads as 0, and 0 is before every anchor: nothing has been paid
        // since it, so everything since it is owed. A ledger left over from before a
        // re-anchor is the same case and must not subtract ticks the new anchor never ran.
        let iv = PROBE_PRODUCTION_INTERVAL_MS;
        let anchor = 10 * iv;
        assert_eq!(base_ticks_owed(100, 1, anchor, 0, anchor + 3 * iv), 3);
        assert_eq!(base_ticks_owed(100, 1, anchor, anchor - iv / 2, anchor + 3 * iv), 3);
        assert_eq!(base_ticks_owed(100, 1, anchor, anchor + 2 * iv, anchor + 3 * iv), 1);
        assert_eq!(base_ticks_owed(100, 1, anchor, anchor + 3 * iv, anchor + 3 * iv), 0);
    }

    #[test]
    fn a_remainder_too_small_for_a_tick_is_spent_once_that_tick_is_due() {
        // 7 at 3 per tick runs two ticks and holds 1. Settling every sweep burned that 1 on
        // the sweep after the third tick fell due; a fixed anchor has to do it in one step.
        let iv = PROBE_PRODUCTION_INTERVAL_MS;
        assert_eq!(base_drain_settled(7, 3, 2 * iv, iv), (1, 2, 2 * iv));
        assert_eq!(base_drain_settled(7, 3, 3 * iv - 1, iv), (1, 2, 2 * iv));
        assert_eq!(base_drain_settled(7, 3, 3 * iv, iv), (0, 2, 3 * iv));
        assert_eq!(base_sweep_action(7, 3, 0, 0, 3 * iv), BaseSweep::Settle);
    }

    #[test]
    fn base_yield_per_superprobe_never_falls_as_level_rises() {
        // The reason to climb the upgrade ladder now that raising is free: each level pays
        // at least as much energy per super-probe burned as the one below it, and never
        // less than one. Cross-multiplied so the comparison stays in integers.
        for level in 1..MAX_LEVEL {
            let (e, u) = (base_energy_per_tick(level), base_upkeep_per_tick(level) as u64);
            let (e2, u2) = (base_energy_per_tick(level + 1), base_upkeep_per_tick(level + 1) as u64);
            assert!(e >= u, "level {level} pays {e} for {u} burned");
            assert!(e2 * u >= e * u2, "level {} pays less per super-probe than {}", level + 1, level);
        }
    }

    #[test]
    fn base_yield_is_the_level_bonus_curve() {
        // The rows the wiki's yield table and the patch notes quote, at the defaults. If
        // BASE_ENERGY_LEVEL_DIVISOR or BASE_ENERGY_PER_LEVEL is retuned, this is the list
        // to re-read: levels 1-3 pay 1:1 because the bonus floors away below level 4.
        let pays: Vec<u64> = (1..=MAX_LEVEL).map(base_energy_per_tick).collect();
        assert_eq!(pays, vec![1, 2, 3, 5, 7, 9, 11, 14, 17, 20]);
        assert_eq!(base_energy_per_tick(MAX_LEVEL), 2 * base_upkeep_per_tick(MAX_LEVEL) as u64);
    }

    #[test]
    fn only_an_owned_empty_base_is_dormant_and_it_projects_nothing() {
        let owner = Identity::from_byte_array([7; 32]);
        let base = |owner_id: Option<Identity>, superprobes: u64| Base {
            base_id: 1,
            owner_id,
            position_x: 0,
            position_y: 0,
            superprobes: 0,
            level: MAX_LEVEL,
            last_update_tick: Timestamp::UNIX_EPOCH,
            raised_by: owner,
            raised_at: Timestamp::UNIX_EPOCH,
            owner_key: owner,
            superprobes_hi: 0,
            modules: crate::base_modules::LEGACY_MODULES,
            extra_modules: 0,
        }
        .with_units(superprobes);
        assert!(base_is_dormant(&base(Some(owner), 0)));
        assert!(!base_is_dormant(&base(Some(owner), 1)));
        assert!(!base_is_dormant(&base(None, 0)), "a neutral base at zero is removed, not dormant");
        assert!(neutral_base_is_empty(&base(None, 0)), "an abandoned site is what remove_base clears");
        assert!(!neutral_base_is_empty(&base(None, 1)), "a supplied neutral base keeps draining");
        assert!(!neutral_base_is_empty(&base(Some(owner), 0)), "an owned empty base is dormant, never removed");
        // A drained level-10 base must not keep a free radius of 10.
        let projection = |b: Base| base_projection(&b, b.fit());
        assert_eq!(projection(base(Some(owner), 0)), None);
        assert_eq!(projection(base(Some(owner), 1)), Some((owner, base_radius(MAX_LEVEL))));
        assert_eq!(projection(base(None, 5)), None);
    }

    #[test]
    fn an_empty_base_expires_after_the_dormancy_window() {
        let window = balance::BASE_DORMANT_EXPIRY_HOURS * 3_600_000;
        let since = 1_000_000;
        assert!(!base_dormant_expired(since, since));
        assert!(!base_dormant_expired(since, since + window - 1));
        assert!(base_dormant_expired(since, since + window));
        // A clock that reads behind the anchor is not a reason to remove anything.
        assert!(!base_dormant_expired(since, since - 1));
    }

    #[test]
    fn base_upgrades_are_never_free() {
        // `upgrade_cost(0)` is 0 and means "no level to buy". A base starts at level 1, so
        // the curve is never asked for level 0 — but a zero here would hand out a free level.
        for level in 1..MAX_LEVEL {
            assert!(base_upgrade_cost(level) > 0, "level {} upgrade is free", level);
        }
        assert_eq!(base_upgrade_cost(1), balance::BASE_UPGRADE_COST_PER_LEVEL);
    }

    #[test]
    fn the_band_is_as_wide_as_the_tallest_base_reaches() {
        // `bases_in_radius` opens its x band at MAX_BASE_RADIUS and only then reads each
        // row's own level. If the band is narrower than the widest `base_radius`, bases
        // drop out of the tech gate with no error anywhere — a boost that stops appearing,
        // not a failure.
        // The band is the wider of the two rule sets: the legacy level radius and the last
        // step of the radius line.
        assert_eq!(MAX_BASE_RADIUS, base_radius(MAX_LEVEL).max(crate::base_modules::max_module_radius()));
        assert_eq!(MAX_BASE_RADIUS, 12, "the Projector widens the band from 10 to 12");
        for level in 1..=MAX_LEVEL {
            assert!(base_radius(level) <= MAX_BASE_RADIUS, "level {level} escapes the band");
        }
        for r in balance::RADIUS_STEP_RADIUS {
            assert!(r as i32 <= MAX_BASE_RADIUS, "radius step {r} escapes the band");
        }
        // A level above the column's range is clamped INTO the band rather than reaching
        // past it, so a bad row is a short radius and not an invisible one.
        assert_eq!(base_radius(MAX_LEVEL + 5), base_radius(MAX_LEVEL));
    }

    #[test]
    fn distance_survives_cells_at_opposite_ends_of_the_map() {
        // The i32 difference of these overflows: a panic in debug, a distance of 1 in release.
        assert_eq!(distance_grid_units(i32::MIN, 0, i32::MAX, 0), u32::MAX as f64);
        assert_eq!(distance_grid_units(0, i32::MAX, 0, i32::MIN), u32::MAX as f64);
        assert_eq!(distance_grid_units(-3, 0, 0, 4), 5.0);
    }

    #[test]
    fn a_base_reaches_its_level_in_grid_units() {
        // Level is reach, the same identity `base_upkeep_per_tick` states for cost.
        for level in 1..=MAX_LEVEL {
            assert_eq!(base_radius(level), level as i32 * balance::BASE_RADIUS_PER_LEVEL);
        }
        // A maxed base out-reaches a sun. Pinned because it is a balance claim, not an
        // accident of the formula: whoever retunes MAX_LEVEL or SUN_RADIUS should see this.
        assert!(base_radius(MAX_LEVEL) > SUN_RADIUS);
    }

    #[test]
    fn the_band_never_hides_a_cell_the_radius_covers() {
        // The band is an x range and a y range; the circle is inside both or the scan is
        // wrong. Every level against every cell of the widest box, which is instant.
        for level in 1..=MAX_LEVEL {
            for dx in -(MAX_BASE_RADIUS + 2)..=(MAX_BASE_RADIUS + 2) {
                for dy in -(MAX_BASE_RADIUS + 2)..=(MAX_BASE_RADIUS + 2) {
                    if base_covers(base_radius(level), 0, 0, dx, dy) {
                        assert!(
                            dx.abs() <= MAX_BASE_RADIUS && dy.abs() <= MAX_BASE_RADIUS,
                            "level {level} covers ({dx}, {dy}), which the band would skip"
                        );
                    }
                }
            }
        }
        // And the shape is a circle, not a square: a level-1 base takes the four
        // orthogonal neighbours and not the diagonals, because sqrt(2) > 1.
        assert!(base_covers(base_radius(1), 0, 0, 1, 0));
        assert!(!base_covers(base_radius(1), 0, 0, 1, 1));
    }

    #[test]
    fn overlapping_bases_are_permitted_by_construction() {
        // Requirement: overlap never doubles the bonus, and raising is never refused for
        // geometry. The first half is `pos_near_friendly_sun`'s bool return and is enforced
        // by the type, not by this test — to make it stack, someone would have to change
        // the return type of a function with over a dozen call sites, and every one would
        // refuse to compile. The second half is enforced HERE, negatively: unlike suns,
        // bases have no separation rule, and `cell_occupied` only refuses the exact cell.
        // If someone ever adds a spacing guard, this comment is where they find out it was
        // a decision.
        assert!(SUN_MIN_SEPARATION > 2 * SUN_RADIUS, "suns are still kept apart");
        // Two level-10 bases three cells apart both cover the midpoint. Geometry only — the
        // gate's answer for a body standing there is a bool, so it is the same either way.
        let reach = base_radius(MAX_LEVEL);
        assert!(base_covers(reach, 0, 0, 3, 0) && base_covers(reach, 6, 0, 3, 0));
    }

    #[test]
    fn tech_columns_places_each_type_in_its_own_slot() {
        // The order is the wire order of `upgrade_type` (the `TECH_*` constants). The client
        // reads the columns by name, so a transposition here would silently swap two
        // players' bonuses.
        let got = tech_columns((0..TECH_COUNT as u8).map(|t| (t, t as u32 + 1)));
        let want: [u8; TECH_COUNT] = std::array::from_fn(|i| i as u8 + 1);
        assert_eq!(got, want);
    }

    #[test]
    fn tech_columns_of_reads_every_column_back_in_wire_order() {
        // `put_player_tech` compares the rebuilt columns with `tech_columns_of` on the stored
        // row; a column missing or out of place there silently stops the mirror updating.
        let levels: [u8; TECH_COUNT] = std::array::from_fn(|i| i as u8 + 1);
        let [
            velocity, construction, defense, toughness, conversion, assault, salvage, navigation,
            terraforming, refining, bombard, ramparts, express, habitat, siphon, staging, breach,
            bunker, shield, accelerator, interdictor,
        ] = levels;
        let row = PlayerTech {
            player_id: Identity::ZERO, velocity, construction, defense, toughness, conversion,
            assault, salvage, navigation, terraforming, refining, bombard, ramparts, express,
            habitat, siphon, staging, breach, bunker, shield, accelerator, interdictor,
        };
        assert_eq!(tech_columns_of(&row), levels);
        assert_eq!(row.refining, levels[TECH_REFINING as usize]);
        assert_eq!(row.interdictor, levels[TECH_INTERDICTOR as usize]);
    }

    #[test]
    fn tech_columns_defaults_missing_types_to_zero() {
        // A player who has only ever bought Conversion has no rows for the others.
        let got = tech_columns([(4, 7)].into_iter());
        let mut want = [0u8; TECH_COUNT];
        want[4] = 7;
        assert_eq!(got, want);
        assert_eq!(tech_columns(std::iter::empty()), [0; TECH_COUNT]);
    }

    #[test]
    fn tech_columns_ignores_unknown_types() {
        // A row left behind by a removed upgrade type must not panic the reducer that
        // rebuilds the mirror, nor disturb the types that are still live.
        let got = tech_columns([(0, 3), (99, 100), (200, 1)].into_iter());
        let mut want = [0u8; TECH_COUNT];
        want[0] = 3;
        assert_eq!(got, want);
    }

    #[test]
    fn tech_columns_clamps_rather_than_wrapping() {
        // MAX_UPGRADE_LEVEL is 100 so this cannot happen today, but a bare `as u8` would
        // turn level 256 into 0 — a max-level player reading as unupgraded.
        let mut want = [0u8; TECH_COUNT];
        want[0] = 255;
        want[1] = 255;
        assert_eq!(tech_columns([(0, 256), (1, 300)].into_iter()), want);
    }

    #[test]
    fn tech_columns_holds_every_level_up_to_the_cap() {
        // The whole reason the column can be a u8: the clamp must never bind in real play.
        assert!(MAX_UPGRADE_LEVEL <= u8::MAX as u32, "widen PlayerTech's columns");
        let at_cap = tech_columns([(0, MAX_UPGRADE_LEVEL)].into_iter());
        assert_eq!(at_cap[0] as u32, MAX_UPGRADE_LEVEL);
    }

    #[test]
    fn suns_and_planets_never_share_a_cell() {
        // Generation gives suns precedence per cell, so no coordinate gets both.
        let world_seed: u64 = 0;
        let arms = galaxy_arms(world_seed);
        for y in -GALAXY_RADIUS..=GALAXY_RADIUS {
            for x in -GALAXY_RADIUS..=GALAXY_RADIUS {
                let d = galaxy_density(x, y, world_seed, arms);
                if d <= 0.0 { continue; }
                let is_sun = galaxy_spawns_sun(x, y, world_seed, d);
                let is_planet = !is_sun && position_hash(x, y, world_seed) < d;
                assert!(!(is_sun && is_planet), "cell ({x},{y}) is both sun and planet");
            }
        }
    }

    #[test]
    fn galaxy_disks_cannot_overlap() {
        // The whole placement path (sampling disk, rejection radius, fallback walk) keys
        // off GALAXY_MIN_SEPARATION, so this one invariant is what keeps disks apart.
        assert!(GALAXY_MIN_SEPARATION > 2 * GALAXY_RADIUS);
        assert_eq!(GALAXY_MARGIN, GALAXY_MIN_SEPARATION - 2 * GALAXY_RADIUS);
    }

    // ── starter_cluster_cells ───────────────────────────────────────────────

    #[test]
    fn starter_cluster_cells_never_returns_an_occupied_cell() {
        // The whole point of extracting this: a base, a comet, a sun standing anywhere in
        // the pocket must never receive a starter planet.
        let occupied: HashSet<(i32, i32)> = [(1, 0), (0, 1), (-1, 0), (2, 1)].into_iter().collect();
        let cells = starter_cluster_cells(0, 0, 5, 6, |x, y| !occupied.contains(&(x, y)));
        for (x, y) in &cells {
            assert!(
                !occupied.contains(&(*x, *y)),
                "handed back occupied cell ({x},{y})"
            );
        }
        assert_eq!(cells.len(), 6, "plenty of free cells within radius 5, should hit `wanted`");
    }

    #[test]
    fn starter_cluster_cells_never_offers_the_home_cell() {
        let cells = starter_cluster_cells(0, 0, 5, 6, |_, _| true);
        assert!(!cells.contains(&(0, 0)), "home cell already holds the home planet");
    }

    #[test]
    fn starter_cluster_cells_are_ordered_nearest_first() {
        let cells = starter_cluster_cells(0, 0, 5, 6, |_, _| true);
        let mut prev_d2 = 0i64;
        for (x, y) in &cells {
            let d2 = (*x as i64) * (*x as i64) + (*y as i64) * (*y as i64);
            assert!(d2 >= prev_d2, "cell ({x},{y}) is closer than one already returned");
            prev_d2 = d2;
        }
    }

    #[test]
    fn starter_cluster_cells_stops_at_wanted() {
        let cells = starter_cluster_cells(0, 0, 5, 3, |_, _| true);
        assert_eq!(cells.len(), 3);
    }

    #[test]
    fn starter_cluster_cells_returns_empty_when_wanted_is_zero() {
        let cells = starter_cluster_cells(0, 0, 5, 0, |_, _| true);
        assert!(cells.is_empty());
    }

    #[test]
    fn starter_cluster_cells_returns_fewer_than_wanted_when_the_disk_is_full() {
        // Never loops looking for a cell that is not there — it simply returns what it found.
        let cells = starter_cluster_cells(0, 0, 5, 999, |_, _| false);
        assert!(cells.is_empty());
    }

    // ─── feature subscription tests ───────────────────────────────────────

    const DAY_MS: u64 = 24 * 60 * 60 * 1000;

    #[test]
    fn first_purchase_runs_a_full_period_from_now() {
        let now = 1_000 * DAY_MS;
        assert_eq!(extended_expiry_ms(now, 0, 30), now + 30 * DAY_MS);
    }

    #[test]
    fn renewing_early_extends_instead_of_restarting() {
        // 10 days left, renew: 40 days left, not 30. Renewing early must never
        // burn the days already paid for.
        let now = 1_000 * DAY_MS;
        let expiry = now + 10 * DAY_MS;
        assert_eq!(extended_expiry_ms(now, expiry, 30), now + 40 * DAY_MS);
    }

    #[test]
    fn renewing_after_lapse_runs_from_now() {
        // A subscription that ran out 5 days ago grants 30 days from today, not 25.
        let now = 1_000 * DAY_MS;
        let expiry = now - 5 * DAY_MS;
        assert_eq!(extended_expiry_ms(now, expiry, 30), now + 30 * DAY_MS);
    }

    #[test]
    fn expiry_exactly_now_runs_from_now() {
        let now = 1_000 * DAY_MS;
        assert_eq!(extended_expiry_ms(now, now, 30), now + 30 * DAY_MS);
    }

    #[test]
    fn month_plan_prices_the_month() {
        assert_eq!(
            command_center_plan(0),
            Some((COMMAND_CENTER_COST_CREDITS, COMMAND_CENTER_PERIOD_DAYS)),
        );
    }

    #[test]
    fn day_plan_prices_one_day() {
        assert_eq!(
            command_center_plan(1),
            Some((COMMAND_CENTER_DAY_COST_CREDITS, COMMAND_CENTER_DAY_PERIOD_DAYS)),
        );
    }

    #[test]
    fn unknown_plan_has_no_price() {
        assert_eq!(command_center_plan(2), None);
    }

    #[test]
    fn a_day_added_to_a_running_month_extends_it() {
        // 10 days left on a month, renew with the day plan: 11 days left, not 1.
        let now = 1_000 * DAY_MS;
        let expiry = now + 10 * DAY_MS;
        assert_eq!(extended_expiry_ms(now, expiry, 1), now + 11 * DAY_MS);
    }

    // ─── Cross-language parity fixtures ───────────────────────────────────
    //
    // Rust is the source of truth for every rule in `launch_spec` and for
    // `action_outcome`. The TypeScript mirror is hand-written, so nothing but a shared
    // artefact stops the two drifting — which is exactly how the Conversion-discount
    // bug shipped. These tests emit that artefact; client/src/*.parity.test.ts consume
    // it, so a rule that moves here fails the client suite until the mirror follows.
    //
    // Regenerate with `UPDATE_FIXTURES=1 cargo test`. One case per line, in a fixed
    // order, so a regeneration that flips a value is obvious in review rather than a
    // wall of reformatted JSON.

    /// A file in `shared/`, the one directory both languages read. Only `balance.json` and
    /// its schema live at the top level: those are authored. Everything under `fixtures/` is
    /// generated by the tests below.
    pub(crate) fn shared_path(name: &str) -> std::path::PathBuf {
        std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../shared").join(name)
    }

    fn fixture_path(name: &str) -> std::path::PathBuf {
        shared_path("fixtures").join(name)
    }

    /// Write the generated artefact under `UPDATE_FIXTURES`, otherwise fail on a stale one.
    /// Shared with `balance_codegen`, which generates a checked-in Rust file rather than a
    /// fixture but wants the same one-command regeneration.
    pub(crate) fn write_or_assert(path: &std::path::Path, generated: String) {
        if std::env::var("UPDATE_FIXTURES").is_ok() {
            std::fs::create_dir_all(path.parent().unwrap()).unwrap();
            std::fs::write(path, &generated).unwrap();
            return;
        }
        let on_disk = std::fs::read_to_string(path).unwrap_or_default();
        assert_eq!(
            generated.trim(),
            on_disk.trim(),
            "{} is stale — re-run with UPDATE_FIXTURES=1 cargo test, and update the \
             TypeScript mirror to match",
            path.display(),
        );
    }

    fn check_fixture(name: &str, generated: String) {
        write_or_assert(&fixture_path(name), generated);
    }

    /// A `u32` field the spec can decline to have, rendered as JSON `null`.
    fn json_opt<T: ToString>(v: Option<T>) -> String {
        v.map_or("null".to_string(), |n| n.to_string())
    }

    /// The galaxy-age → loss% rows the wiki quotes, so its table cannot drift from the decay.
    ///
    /// The client deliberately does not mirror `galaxy_border_toll` — it reads each galaxy's
    /// resolved toll off the row — which leaves the prose as the one place a number about the
    /// decay is written out by hand. This fixture is what pins it; the TypeScript side asserts
    /// against it in `borderToll.parity.test.ts`.
    #[test]
    fn border_toll_fixture_is_current() {
        let rows: Vec<String> = BORDER_TOLL_WIKI_DAYS
            .iter()
            .map(|days| {
                format!(
                    "  {{\"ageDays\":{},\"lossPct\":{}}}",
                    days,
                    galaxy_border_toll(*days as u64 * DAY_MS),
                )
            })
            .collect();
        check_fixture("border-toll.json", format!("[\n{}\n]\n", rows.join(",\n")));
    }

    #[test]
    fn tech_tree_fixture_is_current() {
        // The tree's edges are structure, not a balance leaf, so they exist twice: once here
        // and once in the client's mirror. The fixture is what keeps the two honest, the same
        // way `launch-spec.json` does for the launch rules.
        let rows: Vec<String> = (0..TECH_COUNT as u8)
            .map(|t| {
                let reqs: Vec<String> = tech_prerequisites(t)
                    .iter()
                    .map(|&(needed, level)| format!("{{\"type\":{},\"level\":{}}}", needed, level))
                    .collect();
                let kind = match tech_kind(t) {
                    Some(TechKind::Probe) => "probe",
                    Some(TechKind::Base) => "base",
                    Some(TechKind::FieldEffect) => "field",
                    None => unreachable!("every id below TECH_COUNT is a tech"),
                };
                // The type-aware price, so the client's cost and refund cannot drift from what
                // the server charges: a few steps and the cumulative at the same levels.
                let steps: Vec<String> = [0u32, 1, 9, 99]
                    .iter()
                    .map(|&l| tech_step_cost_of(t, l).to_string())
                    .collect();
                let cumulative: Vec<String> = [1u32, 10, 50, MAX_UPGRADE_LEVEL]
                    .iter()
                    .map(|&l| tech_cumulative_of(t, l).to_string())
                    .collect();
                // The depth multiplier on its own too, so a drift names the tech's tier
                // rather than only a wrong price.
                let cost_mult = tech_cost_quarters(t) as f64 / 4.0;
                format!(
                    "  {{\"type\":{},\"name\":\"{}\",\"kind\":\"{}\",\"requires\":[{}],\
                     \"costMult\":{},\"stepCostFrom0_1_9_99\":[{}],\"cumulativeAt1_10_50_100\":[{}]}}",
                    t,
                    tech_name(t),
                    kind,
                    reqs.join(","),
                    cost_mult,
                    steps.join(","),
                    cumulative.join(","),
                )
            })
            .collect();
        check_fixture("tech-tree.json", format!("[\n{}\n]\n", rows.join(",\n")));
    }

    // ─── base modules ─────────────────────────────────────────────────────

    fn module_base(level: u32, modules: u16, superprobes: u64, owner: Option<Identity>) -> Base {
        let raiser = Identity::from_byte_array([7; 32]);
        Base {
            base_id: 1,
            owner_id: owner,
            position_x: 0,
            position_y: 0,
            superprobes: 0,
            level,
            last_update_tick: Timestamp::UNIX_EPOCH,
            raised_by: raiser,
            raised_at: Timestamp::UNIX_EPOCH,
            owner_key: raiser,
            superprobes_hi: 0,
            modules,
            extra_modules: 0,
        }
        .with_units(superprobes)
    }

    #[test]
    fn the_legacy_sentinel_and_packing_round_trip() {
        use crate::base_modules::*;
        assert_eq!(BaseFit::from_modules(LEGACY_MODULES), BaseFit::Legacy);
        assert_eq!(BaseFit::from_modules(0), BaseFit::Built(Fit::default()));
        // Every reachable fit packs to something that is not the sentinel and decodes back.
        for e in 0..=BaseLine::Energy.steps() {
            for r in 0..=BaseLine::Radius.steps() {
                for l in 0..=BaseLine::Launch.steps() {
                    for d in 0..=BaseLine::Defence.steps() {
                        let fit = Fit { energy: e, radius: r, launch: l, defence: d };
                        let packed = fit.pack();
                        assert_ne!(packed, LEGACY_MODULES);
                        assert_eq!(BaseFit::from_modules(packed), BaseFit::Built(fit));
                    }
                }
            }
        }
        // A step index past its line's end is clamped, never trusted.
        assert_eq!(BaseFit::from_modules(0b11 << 4).step(BaseLine::Launch), BaseLine::Launch.steps());
    }

    #[test]
    fn each_line_builds_in_order_until_complete() {
        use crate::base_modules::*;
        for line in BaseLine::ALL {
            let mut fit = BaseFit::Built(Fit::default());
            for want in 1..=line.steps() {
                let next = next_step(fit, 0, line, MAX_LEVEL, Fit::full()).expect("fits at level 10");
                assert_eq!(next.step(line), want, "{} line", line.name());
                for other in BaseLine::ALL {
                    if other != line {
                        assert_eq!(next.step(other), 0, "building {} touched {}", line.name(), other.name());
                    }
                }
                fit = BaseFit::Built(next);
            }
            assert!(next_step(fit, 0, line, MAX_LEVEL, Fit::full()).is_err(), "{} line goes past its end", line.name());
        }
    }

    #[test]
    fn a_step_costs_only_its_extra_slots() {
        use crate::base_modules::*;
        let open = Fit::full();
        // A level-2 Refinery (1 slot) can still become a Generator (2 slots in total).
        let refinery = next_step(BaseFit::Built(Fit::default()), 0, BaseLine::Energy, 2, open).unwrap();
        assert_eq!(slots_used(refinery), 1);
        let generator = next_step(BaseFit::Built(refinery), 0, BaseLine::Energy, 2, open).unwrap();
        assert_eq!(slots_used(generator), 2);
        // A Reactor needs 3, which a level-2 base does not have.
        let err = next_step(BaseFit::Built(generator), 0, BaseLine::Energy, 2, open).unwrap_err();
        assert!(err.contains("1 more slot"), "{err}");
        // Every line's first step is one slot, so a level-1 base can start any of them.
        for line in BaseLine::ALL {
            assert!(next_step(BaseFit::Built(Fit::default()), 0, line, 1, open).is_ok(), "{}", line.name());
        }
        // Field effects take slots from the same budget: a Habitat (2) on a level-3 base
        // leaves room for a one-slot step and no more.
        let habitat = FieldEffect::Habitat.bit();
        let beacon = Fit { radius: 1, ..Fit::default() };
        assert_eq!(total_slots_used(beacon, habitat), 3);
        assert!(next_step(BaseFit::Built(beacon), habitat, BaseLine::Energy, 3, open).is_err());
        assert!(next_step(BaseFit::Built(beacon), habitat, BaseLine::Energy, 4, open).is_ok());
    }

    #[test]
    fn every_line_is_three_steps_at_one_two_three_slots() {
        use crate::base_modules::*;
        for line in BaseLine::ALL {
            assert_eq!(line.steps(), 3, "{}", line.name());
            assert_eq!(line.step_slots(), &[1, 2, 3], "{}", line.name());
            assert_eq!(line.gate_techs().len(), line.steps() as usize);
        }
        // Every line complete is twelve slots: a level-10 base picks.
        assert_eq!(slots_used(Fit::full()), 12);
        let fits = [
            Fit { energy: 3, radius: 3, launch: 3, defence: 1 },
            Fit { energy: 3, radius: 2, launch: 2, defence: 3 },
        ];
        for fit in fits {
            assert_eq!(slots_used(fit), 10);
            assert!(slots_used(fit) <= base_slots(MAX_LEVEL));
        }
        assert_eq!(BaseLine::Launch.step_id(3), "anchor");
        assert_eq!(BaseLine::Defence.step_id(3), "fortress");
        assert_eq!(balance::DEFENCE_STEP_PCT, [150, 200, 300]);
    }

    #[test]
    fn the_first_build_on_a_legacy_base_starts_empty() {
        use crate::base_modules::*;
        let fit = next_step(BaseFit::Legacy, 0, BaseLine::Defence, 4, Fit::full()).unwrap();
        assert_eq!(fit, Fit { defence: 1, ..Fit::default() });
        assert_eq!(slots_used(fit), 1);
    }

    #[test]
    fn steps_open_in_order_at_the_gate_levels() {
        use crate::base_modules::*;
        let with = |pairs: &[(u8, u32)]| {
            let pairs = pairs.to_vec();
            open_fit(move |t| pairs.iter().find(|p| p.0 == t).map_or(0, |p| p.1))
        };
        assert_eq!(with(&[]), Fit::default());
        // Conversion 10 opens the Refinery, Terraforming 20 the Generator, Refining 30 the Reactor.
        assert_eq!(with(&[(TECH_CONVERSION, 10)]).energy, 1);
        assert_eq!(with(&[(TECH_CONVERSION, 9)]).energy, 0);
        assert_eq!(with(&[(TECH_CONVERSION, 10), (TECH_TERRAFORMING, 20)]).energy, 2);
        assert_eq!(with(&[(TECH_CONVERSION, 10), (TECH_TERRAFORMING, 20), (TECH_REFINING, 29)]).energy, 2);
        assert_eq!(with(&[(TECH_CONVERSION, 10), (TECH_TERRAFORMING, 20), (TECH_REFINING, 30)]).energy, 3);
        // A later gate never opens a step whose earlier gate is shut.
        assert_eq!(with(&[(TECH_TERRAFORMING, 100), (TECH_REFINING, 100)]).energy, 0);
        // Each line reads its own chain.
        let all = with(&[
            (TECH_ASSAULT, 10), (TECH_SALVAGE, 20), (TECH_BOMBARD, 30),
            (TECH_VELOCITY, 10), (TECH_NAVIGATION, 20),
            (TECH_DEFENSE, 10),
        ]);
        assert_eq!(all, Fit { energy: 0, radius: 3, launch: 2, defence: 1 });
    }

    #[test]
    fn a_step_must_be_open_to_build() {
        use crate::base_modules::*;
        let open = Fit { energy: 1, ..Fit::default() };
        let refinery = next_step(BaseFit::Built(Fit::default()), 0, BaseLine::Energy, 5, open).unwrap();
        let err = next_step(BaseFit::Built(refinery), 0, BaseLine::Energy, 5, open).unwrap_err();
        assert_eq!(err, "Needs Terraforming level 20");
        let err = next_step(BaseFit::Built(Fit::default()), 0, BaseLine::Launch, 5, open).unwrap_err();
        assert_eq!(err, "Needs Velocity level 10");
        // A complete line says so before it asks for tech.
        let full = BaseFit::Built(Fit::full());
        assert_eq!(next_step(full, 0, BaseLine::Energy, 12, Fit::default()).unwrap_err(), "That line is already complete");
    }

    #[test]
    fn the_effective_step_is_the_built_one_capped_at_the_open_one() {
        use crate::base_modules::*;
        let built = BaseFit::Built(Fit { energy: 3, radius: 2, launch: 3, defence: 1 });
        let open = Fit { energy: 1, radius: 3, launch: 2, defence: 0 };
        assert_eq!(built.effective(Some(open)), BaseFit::Built(Fit { energy: 1, radius: 2, launch: 2, defence: 0 }));
        // A neutral base runs on nothing.
        assert_eq!(built.effective(None), BaseFit::Built(Fit::default()));
        // A legacy base keeps its legacy rules.
        assert_eq!(BaseFit::Legacy.effective(None), BaseFit::Legacy);
        assert_eq!(BaseFit::Legacy.effective(Some(Fit::default())), BaseFit::Legacy);
        // Built steps above the cap read as the cap: an Anchor whose owner has only the
        // Warp Gate open is a Warp Gate, losing the full jump share.
        let anchor = BaseFit::Built(Fit { launch: 3, ..Fit::default() });
        assert_eq!(jump_loss_pct(anchor), balance::ANCHOR_JUMP_LOSS_PCT);
        let capped = anchor.effective(Some(Fit { launch: 2, ..Fit::default() }));
        assert!(fit_is_warp_gate(capped));
        assert_eq!(jump_loss_pct(capped), balance::WARP_GATE_LOSS_PCT);
        // Defence: Bastion, Citadel, Fortress.
        for (step, pct) in [(0u8, 100u32), (1, 150), (2, 200), (3, 300)] {
            assert_eq!(fit_defence_pct(BaseFit::Built(Fit { defence: step, ..Fit::default() })), pct);
        }
    }

    #[test]
    fn an_anchor_exit_loses_a_quarter() {
        use crate::base_modules::*;
        assert_eq!(balance::ANCHOR_JUMP_LOSS_PCT, 25);
        assert_eq!(after_jump(100, 0, balance::ANCHOR_JUMP_LOSS_PCT), 75);
        // Then the border toll, as at a Warp Gate: 1000 keeps 750, a 30% border 525.
        assert_eq!(after_jump(1000, 30, balance::ANCHOR_JUMP_LOSS_PCT), 525);
        for needed in [1u64, 2, 7, 100] {
            let c = before_jump(needed, 30, balance::ANCHOR_JUMP_LOSS_PCT).unwrap();
            assert!(after_jump(c, 30, 25) >= needed && after_jump(c - 1, 30, 25) < needed);
        }
    }

    // ─── field effects ─────────────────────────────────────────────────────

    #[test]
    fn field_effects_pack_one_bit_per_tech() {
        use crate::base_modules::*;
        let mut all = 0u16;
        for (i, fx) in FieldEffect::ALL.iter().enumerate() {
            assert_eq!(fx.tech(), TECH_HABITAT + i as u8);
            assert_eq!(FieldEffect::from_tech(fx.tech()), Some(*fx));
            assert_eq!(fx.bit(), 1 << i);
            assert_eq!(all & fx.bit(), 0, "two effects share a bit");
            all |= fx.bit();
        }
        assert_eq!(all, FIELD_EFFECT_MASK);
        assert_eq!(FieldEffect::from_tech(TECH_HABITAT - 1), None);
        assert_eq!(FieldEffect::from_tech(TECH_INTERDICTOR + 1), None);
        // Helpers and hinderers alternate, and cost 2 and 3 slots.
        for fx in FieldEffect::ALL {
            assert_eq!(fx.is_hinderer(), (fx as u8) % 2 == 1, "{}", fx.id());
            assert_eq!(fx.slots(), if fx.is_hinderer() { 3 } else { 2 });
        }
        assert_eq!(field_effect_slots(FieldEffect::Habitat.bit() | FieldEffect::Siphon.bit()), 5);
        assert_eq!(field_effect_slots(0), 0);
        // A stray bit outside the mask names nothing and costs nothing.
        assert_eq!(field_effect_slots(0x100), 0);
    }

    #[test]
    fn building_a_field_effect_needs_level_radius_and_slots() {
        use crate::base_modules::*;
        let open = Fit::full();
        let beacon = BaseFit::Built(Fit { radius: 1, ..Fit::default() });
        let (fit, extra) = add_field_effect(beacon, 0, FieldEffect::Siphon, 4, 1, open).unwrap();
        assert_eq!(fit, Fit { radius: 1, ..Fit::default() });
        assert_eq!(extra, FieldEffect::Siphon.bit());
        // Already there.
        assert!(add_field_effect(BaseFit::Built(fit), extra, FieldEffect::Siphon, 10, 1, open).is_err());
        // Level 0 of the effect.
        assert_eq!(
            add_field_effect(beacon, 0, FieldEffect::Habitat, 4, 0, open).unwrap_err(),
            "Needs Habitat level 1",
        );
        // No radius step, or one the owner has not opened.
        let bare = BaseFit::Built(Fit::default());
        assert!(add_field_effect(bare, 0, FieldEffect::Habitat, 10, 5, open).is_err());
        assert!(add_field_effect(beacon, 0, FieldEffect::Habitat, 10, 5, Fit::default()).is_err());
        // A legacy base has no radius step, so it never takes one.
        assert!(add_field_effect(BaseFit::Legacy, 0, FieldEffect::Habitat, 10, 5, open).is_err());
        // Slots: a Beacon (1) and a Siphon (3) need level 4.
        assert!(add_field_effect(beacon, 0, FieldEffect::Siphon, 3, 1, open).unwrap_err().contains("1 more slot"));
    }

    #[test]
    fn stacked_bonuses_halve_from_the_largest() {
        use crate::base_modules::*;
        assert_eq!(stack_field_bonuses(vec![]), 1.0);
        assert_eq!(field_bonus(0), 0.0);
        assert_eq!(field_bonus(100), 0.5);
        assert_eq!(field_bonus(1000), 0.5, "clamped at the max level");
        // One base at 100: x1.5. Two: the second counts half, x1.75. Order does not matter.
        assert_eq!(stack_field_bonuses(vec![0.5]), 1.5);
        assert_eq!(stack_field_bonuses(vec![0.5, 0.5]), 1.75);
        assert_eq!(stack_field_bonuses(vec![0.1, 0.5, 0.2]), 1.0 + 0.5 + 0.1 + 0.025);
        assert_eq!(stack_field_bonuses(vec![0.2, 0.1, 0.5]), stack_field_bonuses(vec![0.5, 0.2, 0.1]));
        // Never past 1 + 2 x the largest, however many bases overlap.
        assert!(stack_field_bonuses(vec![0.5; 8]) < 2.0);
        assert!(stack_field_bonuses(vec![0.5; 64]) <= 2.0);
        // A hinderer divides by the same total, so equal stacks cancel exactly.
        let t = stack_field_bonuses(vec![0.3, 0.5]);
        assert_eq!(field_mult(t, t), 1.0);
        assert_eq!(field_mult(1.5, 1.0), 1.5);
        assert!((field_mult(1.0, 1.5) - 1.0 / 1.5).abs() < 1e-12);
    }

    #[test]
    fn field_effects_pick_their_subjects() {
        use crate::base_modules::*;
        let (owner, ally, enemy, attacker) = (
            Identity::from_byte_array([1; 32]),
            Identity::from_byte_array([2; 32]),
            Identity::from_byte_array([3; 32]),
            Identity::from_byte_array([4; 32]),
        );
        let allied = |a: Identity, b: Identity| {
            let pair = [a, b];
            pair.contains(&owner) && pair.contains(&ally)
        };
        let applies = |fx, subject, actor| field_effect_applies(fx, owner, subject, actor, allied);
        // Helpers: the owner only, never an ally.
        for fx in [FieldEffect::Habitat, FieldEffect::Staging, FieldEffect::Bunker, FieldEffect::Accelerator] {
            assert!(applies(fx, Some(owner), None));
            assert!(!applies(fx, Some(ally), None));
            assert!(!applies(fx, Some(enemy), None));
            assert!(!applies(fx, None, None));
        }
        // Hinderers: neither the owner nor an ally, never a neutral body.
        for fx in [FieldEffect::Siphon, FieldEffect::Shield, FieldEffect::Interdictor] {
            assert!(!applies(fx, Some(owner), None));
            assert!(!applies(fx, Some(ally), None));
            assert!(applies(fx, Some(enemy), None));
            assert!(!applies(fx, None, None));
        }
        // Breach: an enemy garrison, and only against the owner's or an ally's attack.
        assert!(applies(FieldEffect::Breach, Some(enemy), Some(owner)));
        assert!(applies(FieldEffect::Breach, Some(enemy), Some(ally)));
        assert!(!applies(FieldEffect::Breach, Some(enemy), Some(attacker)));
        assert!(!applies(FieldEffect::Breach, Some(enemy), None));
        assert!(!applies(FieldEffect::Breach, Some(ally), Some(owner)));
        assert!(!applies(FieldEffect::Breach, None, Some(owner)));
    }

    #[test]
    fn only_some_tech_changes_move_production_fields() {
        // The field effects themselves and the radius line's gates; nothing else.
        for t in [TECH_HABITAT, TECH_SIPHON, TECH_ASSAULT, TECH_SALVAGE, TECH_BOMBARD] {
            assert!(tech_moves_production_field(t), "{}", tech_name(t));
        }
        for t in [TECH_CONSTRUCTION, TECH_CONVERSION, TECH_STAGING, TECH_BUNKER, TECH_EXPRESS, TECH_REFINING] {
            assert!(!tech_moves_production_field(t), "{}", tech_name(t));
        }
    }

    #[test]
    fn field_effects_go_through_the_combined_cap() {
        // Production: Construction 100 (x1.25) under a maxed Habitat (x1.5) is x1.875; two
        // Habitats would be past the cap, which holds at x2.
        let iv = PROBE_PRODUCTION_INTERVAL_MS as f64;
        assert_eq!(production_interval_ms(100, 1.5), (iv / 1.875) as u64);
        assert_eq!(production_interval_ms(100, 1.75), (iv / balance::TECH_MULT_CAP_HI) as u64);
        // A Siphon alone slows a planet; the floor holds at x0.5.
        assert_eq!(production_interval_ms(0, 1.0 / 1.5), (iv * 1.5) as u64);
        assert_eq!(production_interval_ms(0, 0.1), (iv / balance::TECH_MULT_CAP_LO) as u64);
        assert_eq!(production_interval_ms(40, 1.0), construction_interval_ms(40));
        // Speed: Velocity, Express and the field multiply under one cap.
        assert_eq!(swarm_speed_mult_in_field(0, 0, 1.5), 1.5);
        assert_eq!(swarm_speed_mult_in_field(100, 100, 1.5), balance::TECH_MULT_CAP_HI);
        assert_eq!(swarm_speed_mult_in_field(0, 0, 0.2), balance::TECH_MULT_CAP_LO);
        assert_eq!(swarm_speed_mult_in_field(30, 10, 1.0), swarm_speed_mult(30, 10));
    }

    #[test]
    fn field_effects_scale_planet_combat() {
        let (a, d) = (Identity::from_byte_array([2; 32]), Identity::from_byte_array([1; 32]));
        // At 1.0 both ways it is the plain resolver.
        for (g, arr) in [(100u64, 99u64), (100, 101), (0, 5)] {
            assert_eq!(
                resolve_planet_combat_in_field(g, Some(d), arr, a, false, 30, 10, 20, 5, 1.0, 1.0),
                resolve_planet_combat(g, Some(d), arr, a, false, 30, 10, 20, 5),
            );
        }
        // A Bunker at x1.5: 100 holds against 149 and falls to 151.
        assert_eq!(resolve_planet_combat_in_field(100, Some(d), 149, a, false, 0, 0, 0, 0, 1.0, 1.5).1, Some(d));
        assert_eq!(resolve_planet_combat_in_field(100, Some(d), 151, a, false, 0, 0, 0, 0, 1.0, 1.5).1, Some(a));
        // A Shield on the attacker at /1.5: 149 arriving count as 99.
        assert_eq!(resolve_planet_combat_in_field(100, Some(d), 149, a, false, 0, 0, 0, 0, 1.0 / 1.5, 1.0).1, Some(d));
        // Equal Staging and Bunker cancel.
        assert_eq!(
            resolve_planet_combat_in_field(100, Some(d), 101, a, false, 0, 0, 0, 0, 1.5, 1.5).1,
            Some(a),
        );
        // A neutral garrison takes no defence field, whatever is passed.
        assert_eq!(
            resolve_planet_combat_in_field(100, None, 101, a, false, 0, 0, 0, 0, 1.0, 1.5),
            resolve_planet_combat(100, None, 101, a, false, 0, 0, 0, 0),
        );
        // The cap holds: Defense 100 (x1.25) under two Bunkers (x1.75) counts x2, not x2.1875.
        assert_eq!(resolve_planet_combat_in_field(100, Some(d), 200, a, false, 100, 0, 0, 0, 1.0, 1.75).1, Some(d));
        assert_eq!(resolve_planet_combat_in_field(100, Some(d), 201, a, false, 100, 0, 0, 0, 1.0, 1.75).1, Some(a));
    }

    #[test]
    fn a_legacy_base_keeps_the_old_energy_and_radius() {
        let owner = Some(Identity::from_byte_array([9; 32]));
        let legacy = crate::base_modules::LEGACY_MODULES;
        for level in 1..=MAX_LEVEL {
            let b = module_base(level, legacy, 100, owner);
            assert_eq!(base_energy_for(&b, b.fit()), base_energy_per_tick(level));
            assert_eq!(base_reach(&b, b.fit()), base_radius(level));
            assert_eq!(base_projection(&b, b.fit()).map(|(_, r)| r), Some(base_radius(level)));
        }
    }

    #[test]
    fn energy_and_radius_follow_the_built_steps() {
        use crate::base_modules::*;
        let owner = Some(Identity::from_byte_array([9; 32]));
        // Nothing built: no energy, no radius, whatever the level.
        let projection = |b: Base| base_projection(&b, b.fit().effective(b.owner_id.map(|_| Fit::full())));
        let empty = module_base(MAX_LEVEL, 0, 100, owner);
        assert_eq!(base_energy_for(&empty, empty.fit()), 0);
        assert_eq!(projection(empty), None);
        for step in 1..=BaseLine::Energy.steps() {
            let b = module_base(MAX_LEVEL, Fit { energy: step, ..Fit::default() }.pack(), 100, owner);
            assert_eq!(base_energy_for(&b, b.fit()), u64::from(balance::ENERGY_STEP_PER_MIN[step as usize - 1]));
            // Under an owner without the gate it pays nothing.
            assert_eq!(base_energy_for(&b, b.fit().effective(Some(Fit::default()))), 0);
            assert_eq!(projection(b), None, "an energy module projects no radius");
        }
        for step in 1..=BaseLine::Radius.steps() {
            let modules = Fit { radius: step, ..Fit::default() }.pack();
            let b = module_base(1, modules, 100, owner);
            let want = balance::RADIUS_STEP_RADIUS[step as usize - 1] as i32;
            assert_eq!(projection(b), Some((owner.unwrap(), want)));
            // Dormant: nothing projected, whatever is built.
            assert_eq!(projection(module_base(1, modules, 0, owner)), None);
            // Neutral: nothing projected either.
            assert_eq!(projection(module_base(1, modules, 100, None)), None);
        }
        assert_eq!(fit_energy_per_tick(BaseFit::Built(Fit { energy: 3, ..Fit::default() }), 0), 15);
    }

    #[test]
    fn base_combat_at_100_is_plain_combat() {
        let (a, d) = (Identity::from_byte_array([2; 32]), Identity::from_byte_array([1; 32]));
        for garrison in [0u64, 1, 5, 100, 999] {
            for arriving in [1u64, 2, 50, 100, 101, 2000] {
                for owner in [Some(d), None] {
                    assert_eq!(
                        resolve_base_combat(garrison, owner, arriving, a, false, 100, 0),
                        resolve_combat(garrison, owner, arriving, a, false),
                    );
                }
            }
        }
    }

    #[test]
    fn the_defence_line_scales_the_garrison() {
        let (a, d) = (Identity::from_byte_array([2; 32]), Identity::from_byte_array([1; 32]));
        // Citadel: 100 counts as 300.
        assert_eq!(resolve_base_combat(100, Some(d), 300, a, false, 300, 0), (0, Some(d)));
        assert_eq!(resolve_base_combat(100, Some(d), 301, a, false, 300, 0), (1, Some(a)));
        // A hold divides the surviving effective count back out: 300 - 150 = 150 effective,
        // 50 real.
        assert_eq!(resolve_base_combat(100, Some(d), 150, a, false, 300, 0), (50, Some(d)));
        // Bastion: 100 counts as 150.
        assert_eq!(resolve_base_combat(100, Some(d), 151, a, false, 150, 0), (1, Some(a)));
        // Reinforcement is never scaled.
        assert_eq!(resolve_base_combat(100, Some(d), 50, d, false, 300, 0), (150, Some(d)));
        assert_eq!(resolve_base_combat(100, Some(d), 50, a, true, 300, 0), (150, Some(d)));
        // A neutral base counts x1.
        assert_eq!(resolve_base_combat(100, None, 101, a, false, 300, 0), (1, Some(a)));
    }

    #[test]
    fn jump_check_refuses_every_bad_gate() {
        use crate::base_modules::*;
        let gate = BaseFit::Built(Fit { launch: 2, ..Fit::default() });
        let yard = BaseFit::Built(Fit { launch: 1, ..Fit::default() });
        let src = GateFacts { base_id: 1, owned_by_sender: true, allied: false, supplied: true, fit: gate };
        let via = GateFacts { base_id: 2, owned_by_sender: false, allied: true, supplied: true, fit: gate };
        assert_eq!(jump_check(src, via), Ok(()));
        assert_eq!(jump_check(src, GateFacts { owned_by_sender: true, allied: false, ..via }), Ok(()));
        // Not your own source gate.
        assert!(jump_check(GateFacts { owned_by_sender: false, allied: true, ..src }, via).is_err());
        // A Shipyard is not a gate, at either end.
        assert!(jump_check(GateFacts { fit: yard, ..src }, via).is_err());
        assert!(jump_check(src, GateFacts { fit: yard, ..via }).is_err());
        // A legacy base is not a gate.
        assert!(jump_check(src, GateFacts { fit: BaseFit::Legacy, ..via }).is_err());
        // A dormant exit gate.
        assert_eq!(jump_check(src, GateFacts { supplied: false, ..via }), Err("That gate is not supplied".to_string()));
        // A dormant source.
        assert!(jump_check(GateFacts { supplied: false, ..src }, via).is_err());
        // A gate that is neither yours nor an ally's.
        assert!(jump_check(src, GateFacts { allied: false, ..via }).is_err());
        // The source as its own exit.
        assert!(jump_check(src, GateFacts { base_id: 1, ..via }).is_err());
    }

    #[test]
    fn half_is_lost_on_a_jump() {
        use crate::base_modules::*;
        assert_eq!(balance::WARP_GATE_LOSS_PCT, 50);
        let w = balance::WARP_GATE_LOSS_PCT;
        assert_eq!(after_jump(100, 0, w), 50);
        assert_eq!(after_jump(1, 0, w), 0);
        for needed in [1u64, 2, 7, 100] {
            let c = before_jump(needed, 0, w).unwrap();
            assert!(after_jump(c, 0, w) >= needed && after_jump(c - 1, 0, w) < needed);
        }
    }

    #[test]
    fn a_jump_pays_the_border_toll_after_the_jump_loss() {
        use crate::base_modules::*;
        let w = balance::WARP_GATE_LOSS_PCT;
        // 1000 halves to 500, then a 30% border keeps 350.
        assert_eq!(after_jump(1000, 30, w), 350);
        assert_eq!(after_jump(1000, 99, w), 5);
        // A closed border lets nothing through at any count, so there is no floor to quote.
        assert_eq!(after_jump(u64::MAX / 2, 100, w), 0);
        assert_eq!(before_jump(1, 100, w), None);
        for loss in [balance::WARP_GATE_LOSS_PCT, balance::ANCHOR_JUMP_LOSS_PCT] {
            for toll in [0u32, 25, 50, 90, 99] {
                for needed in [1u64, 2, 7, 100, 12_345] {
                    let c = before_jump(needed, toll, loss).unwrap();
                    assert!(after_jump(c, toll, loss) >= needed, "toll {toll} needed {needed}");
                    assert!(after_jump(c - 1, toll, loss) < needed, "toll {toll} needed {needed} not minimal");
                }
            }
        }
    }

    #[test]
    fn base_modules_fixture_is_current() {
        use crate::base_modules::*;
        // The client mirrors the fit decoding, slot arithmetic, energy and radius
        // (client/src/baseModules.ts). Every reachable fit at two levels, plus the legacy
        // rows, is small enough to enumerate outright.
        let mut rows: Vec<String> = Vec::new();
        for e in 0..=BaseLine::Energy.steps() {
            for r in 0..=BaseLine::Radius.steps() {
                for l in 0..=BaseLine::Launch.steps() {
                    for d in 0..=BaseLine::Defence.steps() {
                        let fit = Fit { energy: e, radius: r, launch: l, defence: d };
                        let modules = fit.pack();
                        let b = module_base(5, modules, 1, Some(Identity::from_byte_array([9; 32])));
                        let next: Vec<String> = BaseLine::ALL.iter().map(|&line| {
                            match next_step(BaseFit::Built(fit), 0, line, 5, Fit::full()) {
                                Ok(f) => f.pack().to_string(),
                                Err(_) => "null".to_string(),
                            }
                        }).collect();
                        rows.push(format!(
                            "    {{\"modules\":{},\"level\":5,\"slotsUsed\":{},\"energy\":{},\"radius\":{},\"defencePct\":{},\"next\":[{}]}}",
                            modules, slots_used(fit), base_energy_for(&b, b.fit()), base_reach(&b, b.fit()),
                            fit_defence_pct(BaseFit::Built(fit)), next.join(","),
                        ));
                    }
                }
            }
        }
        for level in 1..=MAX_LEVEL {
            let b = module_base(level, LEGACY_MODULES, 1, Some(Identity::from_byte_array([9; 32])));
            let next: Vec<String> = BaseLine::ALL.iter().map(|&line| {
                match next_step(BaseFit::Legacy, 0, line, level, Fit::full()) {
                    Ok(f) => f.pack().to_string(),
                    Err(_) => "null".to_string(),
                }
            }).collect();
            rows.push(format!(
                "    {{\"modules\":{},\"level\":{},\"slotsUsed\":0,\"energy\":{},\"radius\":{},\"defencePct\":100,\"next\":[{}]}}",
                LEGACY_MODULES, level, base_energy_for(&b, b.fit()), base_reach(&b, b.fit()), next.join(","),
            ));
        }
        let jumps: Vec<String> = [0u32, 30, 99, 100]
            .iter()
            .flat_map(|&toll| [1u64, 2, 3, 99, 100, 101, 1000].map(move |c| (toll, c)))
            .map(|(toll, c)| {
                let (w, a) = (balance::WARP_GATE_LOSS_PCT, balance::ANCHOR_JUMP_LOSS_PCT);
                let before = |loss| before_jump(c, toll, loss).map_or("null".to_string(), |b| b.to_string());
                format!(
                    "    {{\"count\":{},\"toll\":{},\"after\":{},\"before\":{},\"afterAnchor\":{},\"beforeAnchor\":{}}}",
                    c, toll, after_jump(c, toll, w), before(w), after_jump(c, toll, a), before(a),
                )
            })
            .collect();
        check_fixture(
            "base-modules.json",
            format!(
                "{{\n  \"fits\": [\n{}\n  ],\n  \"jumps\": [\n{}\n  ]\n}}\n",
                rows.join(",\n"),
                jumps.join(",\n"),
            ),
        );
    }

    // ─── clan markers ─────────────────────────────────────────────────────

    #[test]
    fn a_player_can_have_five_markers_up_and_replacing_their_own_is_free() {
        use crate::clan_marker::*;
        assert_eq!(balance::CLAN_MARKER_MAX_ACTIVE_PER_PLAYER, 5);
        for active in 0..5 {
            assert!(marker_placement(active, false).is_ok());
        }
        assert!(marker_placement(5, false).is_err(), "a sixth marker");
        // Replacing one of your own swaps a row for a row.
        assert!(marker_placement(5, true).is_ok());
    }

    #[test]
    fn only_the_three_marker_kinds_exist() {
        use crate::clan_marker::*;
        for kind in [MARKER_ATTACK, MARKER_DEFEND, MARKER_SUPPLY] {
            assert!(marker_kind_valid(kind).is_ok());
        }
        assert!(marker_kind_valid(MARKER_KIND_COUNT).is_err());
        assert_eq!(marker_log_key(MARKER_SUPPLY), "log.clanMarker.supply");
        assert_ne!(marker_log_key(MARKER_ATTACK), marker_log_key(MARKER_DEFEND));
    }

    #[test]
    fn the_setter_or_the_leader_clears_a_marker() {
        use crate::clan_marker::*;
        assert!(may_clear_marker(true, false));
        assert!(may_clear_marker(false, true));
        assert!(!may_clear_marker(false, false));
    }

    #[test]
    fn a_marker_is_keyed_by_clan_and_body_and_expires_after_an_hour() {
        use crate::clan_marker::*;
        let who = Identity::from_byte_array([3; 32]);
        let at = Timestamp::UNIX_EPOCH;
        let a = marker_row(1, NamedBody::Sun(7), MARKER_ATTACK, who, at, (0, 0));
        let b = marker_row(1, NamedBody::Planet(7), MARKER_ATTACK, who, at, (0, 0));
        // Same id, different kind of body: two keys, so one cannot replace the other.
        assert_eq!(a.body_key, NamedBody::Sun(7).key());
        assert_ne!(a.body_key, b.body_key);
        assert_eq!(CLAN_MARKER_LIFETIME_MS, 60 * 60 * 1000);
    }

    // ─── non-aggression pacts ─────────────────────────────────────────────

    fn nap_at(secs: i64) -> Timestamp {
        Timestamp::from_micros_since_unix_epoch(secs * 1_000_000)
    }

    fn nap_row(offered_by_clan: u64, accepted_at: Option<Timestamp>, ends_at: Option<Timestamp>) -> crate::nap::ClanNap {
        crate::nap::ClanNap {
            nap_id: 1,
            clan_a: 1,
            clan_b: 2,
            name_a: "A".into(),
            name_b: "B".into(),
            offered_by_clan,
            offered_by: Identity::ZERO,
            accepted_at,
            ends_at,
        }
    }

    #[test]
    fn a_pact_binds_once_accepted_and_until_its_notice_runs_out() {
        use crate::nap::*;
        let now = nap_at(1_000);
        assert!(!pact_binds(None, None, now), "an offer binds nobody");
        assert!(pact_binds(Some(nap_at(0)), None, now));
        // Cancelled: still binding until the end of the notice, then not.
        assert!(pact_binds(Some(nap_at(0)), Some(nap_at(1_001)), now));
        assert!(!pact_binds(Some(nap_at(0)), Some(nap_at(1_000)), now));
        assert!(pact_over(Some(nap_at(1_000)), now));
        assert!(!pact_over(None, now));
        assert_eq!(CLAN_NAP_NOTICE_MS, 24 * 60 * 60 * 1000);
    }

    #[test]
    fn a_pact_pair_is_stored_lowest_clan_first() {
        use crate::nap::*;
        assert_eq!(nap_pair(5, 2), (2, 5));
        assert_eq!(nap_pair(2, 5), (2, 5));
    }

    #[test]
    fn joining_is_immediate_and_leaving_preserves_the_old_clans_pacts() {
        use crate::nap::*;
        assert_eq!(bound_clans(None, &[]), Vec::<u64>::new());
        assert_eq!(bound_clans(Some(3), &[]), vec![3]);
        // Left 7 for 3: bound by both.
        assert_eq!(bound_clans(Some(3), &[7]), vec![3, 7]);
        // Left 7 and rejoined it: still bound by 7, once.
        assert_eq!(bound_clans(Some(7), &[7]), vec![7]);
        // Left 7, now clanless: still bound by 7.
        assert_eq!(bound_clans(None, &[7]), vec![7]);
    }

    #[test]
    fn a_pact_keeps_two_clans_apart_but_never_two_clanmates() {
        use crate::nap::*;
        let pact_1_2 = |x: u64, y: u64| nap_pair(x, y) == (1, 2);
        assert!(kept_apart(&[1], &[2], false, pact_1_2));
        assert!(kept_apart(&[2], &[1], false, pact_1_2));
        assert!(!kept_apart(&[1], &[3], false, pact_1_2), "no pact with clan 3");
        assert!(!kept_apart(&[], &[2], false, pact_1_2), "a clanless player");
        // A player who left clan 1 for clan 2 stays bound by 1's pact, but their new
        // clanmates in 2 can still reinforce them.
        assert!(!kept_apart(&[2, 1], &[2], true, pact_1_2));
        // ... and members of 1 cannot reach them while the hold lasts.
        assert!(kept_apart(&[1], &[2, 1], false, pact_1_2));
    }

    #[test]
    fn an_offer_creates_renews_or_is_refused_by_what_already_stands() {
        use crate::nap::*;
        let now = nap_at(1_000);
        assert_eq!(offer_action(None, 1, now), Ok(OfferAction::Create));
        assert!(offer_action(Some(&nap_row(1, None, None)), 1, now).is_err(), "already offered");
        assert!(offer_action(Some(&nap_row(2, None, None)), 1, now).is_err(), "they offered first");
        assert!(offer_action(Some(&nap_row(0, Some(nap_at(0)), None)), 1, now).is_err(), "in force");
        // Being cancelled: offering renews it.
        let ending = nap_row(0, Some(nap_at(0)), Some(nap_at(2_000)));
        assert_eq!(offer_action(Some(&ending), 1, now), Ok(OfferAction::Renew));
        // A row whose notice has run out but has not been swept yet is no obstacle.
        let over = nap_row(0, Some(nap_at(0)), Some(nap_at(500)));
        assert_eq!(offer_action(Some(&over), 1, now), Ok(OfferAction::Create));
    }

    #[test]
    fn base_economy_fixture_is_current() {
        // `base_energy_per_tick` and `base_drain` are formulas, so they exist on both sides;
        // the client's copies are `baseEnergyPerTick` and `baseDrain` in constants.ts. The
        // drain cases cover the one branch the two once disagreed on: dregs too small to buy
        // a tick are burned, not kept.
        let levels: Vec<String> = (1..=MAX_LEVEL)
            .map(|l| {
                format!(
                    "    {{\"level\":{},\"upkeep\":{},\"energy\":{},\"upgradeCost\":{},\"radius\":{}}}",
                    l,
                    base_upkeep_per_tick(l),
                    base_energy_per_tick(l),
                    if l < MAX_LEVEL { base_upgrade_cost(l) } else { 0 },
                    base_radius(l),
                )
            })
            .collect();
        let iv = PROBE_PRODUCTION_INTERVAL_MS;
        let cases: [(u64, u32, u64); 7] = [
            (1000, 10, 0),
            (1000, 10, iv),
            (1000, 10, iv * 3 + iv / 2),
            (5, 1, iv * 100),
            (2, 3, iv * 100),
            (2, 3, iv / 2),
            (0, 1, iv * 5),
        ];
        let drains: Vec<String> = cases
            .iter()
            .map(|&(sp, upkeep, elapsed)| {
                let (left, ticks, consumed) = base_drain(sp, upkeep, elapsed, iv);
                format!(
                    "    {{\"superprobes\":{},\"upkeep\":{},\"elapsedMs\":{},\"intervalMs\":{},\"remaining\":{},\"ticksRun\":{},\"consumedMs\":{}}}",
                    sp, upkeep, elapsed, iv, left, ticks, consumed,
                )
            })
            .collect();
        check_fixture(
            "base-economy.json",
            format!(
                "{{\n  \"levels\": [\n{}\n  ],\n  \"drains\": [\n{}\n  ]\n}}\n",
                levels.join(",\n"),
                drains.join(",\n"),
            ),
        );
    }

    // ─── tech tree tests ──────────────────────────────────────────────────

    #[test]
    fn every_tech_reaches_a_root() {
        // No cycles, no orphans, and nothing pointing at an id that is not a tech. A cycle
        // here would be a pair of upgrades neither of which could ever be bought, which the
        // reducer would report as two separate confusing refusals.
        for t in 0..TECH_COUNT as u8 {
            let mut seen = vec![t];
            let mut at = t;
            while let Some(&(parent, _)) = tech_prerequisites(at).first() {
                assert!((parent as usize) < TECH_COUNT, "tech {t} requires unknown type {parent}");
                assert!(!seen.contains(&parent), "tech {t} sits on a prerequisite cycle");
                seen.push(parent);
                at = parent;
            }
        }
    }

    #[test]
    fn the_tree_has_exactly_one_root() {
        // Construction. A second root would be a tech nobody has to work toward.
        let roots: Vec<u8> = (0..TECH_COUNT as u8)
            .filter(|&t| tech_prerequisites(t).is_empty())
            .collect();
        assert_eq!(roots, vec![TECH_CONSTRUCTION]);
    }

    #[test]
    fn every_id_is_a_tech_of_one_kind() {
        let count = |k| (0..TECH_COUNT as u8).filter(|&t| tech_kind(t) == Some(k)).count();
        assert_eq!(count(TechKind::Probe), 9);
        assert_eq!(count(TechKind::Base), 4);
        assert_eq!(count(TechKind::FieldEffect), 8);
        assert_eq!(tech_kind(TECH_COUNT as u8), None);
        for t in 0..TECH_COUNT as u8 {
            assert_ne!(tech_name(t), "an unknown upgrade", "tech {t} has no name");
        }
    }

    #[test]
    fn each_chain_is_two_probe_techs_then_a_base_tech() {
        // Four chains off Construction, each probe -> probe -> base, and nothing hangs off a
        // field effect.
        let parent = |t: u8| tech_prerequisites(t).first().map(|&(p, _)| p);
        let starts: Vec<u8> = (0..TECH_COUNT as u8)
            .filter(|&t| parent(t) == Some(TECH_CONSTRUCTION))
            .collect();
        assert_eq!(starts, vec![TECH_VELOCITY, TECH_DEFENSE, TECH_CONVERSION, TECH_ASSAULT]);
        let child = |p: u8, kind: TechKind| -> Vec<u8> {
            (0..TECH_COUNT as u8)
                .filter(|&t| parent(t) == Some(p) && tech_kind(t) == Some(kind))
                .collect()
        };
        for start in starts {
            assert_eq!(tech_kind(start), Some(TechKind::Probe));
            let second = child(start, TechKind::Probe);
            assert_eq!(second.len(), 1, "chain from {start} has no second probe tech");
            let base = child(second[0], TechKind::Base);
            assert_eq!(base.len(), 1, "chain from {start} has no base tech");
            // One field effect on the second probe tech, one on the base tech.
            assert_eq!(child(second[0], TechKind::FieldEffect).len(), 1);
            assert_eq!(child(base[0], TechKind::FieldEffect).len(), 1);
        }
        for t in (0..TECH_COUNT as u8).filter(|&t| tech_kind(t) == Some(TechKind::FieldEffect)) {
            assert!((0..TECH_COUNT as u8).all(|c| parent(c) != Some(t)), "{t} has a child");
        }
    }

    /// How many steps `t` sits below its branch root. 0 for a root itself.
    fn tech_depth(mut t: u8) -> usize {
        let mut d = 0;
        while let Some(&(parent, _)) = tech_prerequisites(t).first() {
            d += 1;
            t = parent;
        }
        d
    }

    #[test]
    fn every_gate_asks_for_the_level_its_edge_calls_for() {
        // The levels come from `TECH_NEED_LEVELS`, by kind of edge: a chain start wants [0],
        // a step along a chain [1], a field effect [3]. Written out by hand they would drift
        // apart one retune at a time and nothing else would notice.
        for t in 0..TECH_COUNT as u8 {
            let Some(&(parent, level)) = tech_prerequisites(t).first() else {
                assert_eq!(t, TECH_CONSTRUCTION, "tech {t} has no prerequisite but is not the root");
                continue;
            };
            let want = if tech_kind(t) == Some(TechKind::FieldEffect) {
                balance::TECH_NEED_LEVELS[3]
            } else if parent == TECH_CONSTRUCTION {
                balance::TECH_NEED_LEVELS[0]
            } else {
                balance::TECH_NEED_LEVELS[1]
            };
            assert_eq!(level, want, "tech {t} asks for {level}, not {want}");
        }
        // Spelled out once, so a retune of the leaf is a visible diff here too.
        assert_eq!(tech_prerequisites(TECH_CONVERSION), &[(TECH_CONSTRUCTION, 10)]);
        assert_eq!(tech_prerequisites(TECH_REFINING), &[(TECH_TERRAFORMING, 20)]);
        assert_eq!(tech_prerequisites(TECH_SIPHON), &[(TECH_REFINING, 40)]);
    }

    #[test]
    fn the_two_combat_mirrors_sit_at_matching_depths() {
        // Assault and Defense both decide who wins; Salvage and Toughness both decide only
        // what is left over. The tree is meant to say that, so a graft that moved one of a
        // pair without the other should fail here rather than just read oddly in the panel.
        assert_eq!(tech_depth(5), tech_depth(2), "Assault and Defense are not at the same depth");
        assert_eq!(tech_depth(6), tech_depth(3), "Salvage and Toughness are not at the same depth");
    }

    #[test]
    fn launch_spec_fixture_is_current() {
        let mut rows: Vec<String> = Vec::new();
        for kind in LaunchKind::ALL {
            // The toll axis: no border, a slack one, one day open, the last crossable one,
            // and the unreachable case where the floors stop existing.
            for loss in [0u32, 50, 90, 99, 100] {
                for conversion in [0u32, 1, 50, MAX_UPGRADE_LEVEL] {
                    let range = relay_threshold_range(kind, loss);
                    let cost = unit_cost(kind, conversion);
                    rows.push(format!(
                        "  {{\"kind\":\"{}\",\"loss\":{},\"conversion\":{},\
                         \"unitCost\":{},\"payloadFloor\":{},\"thresholdLo\":{},\"thresholdHi\":{},\
                         \"targetsUpperTier\":{},\"sameTier\":{},\
                         \"arrivingFrom1000\":{},\"deliver3\":{},\"lossFreeFrom1234\":{}}}",
                        kind.name(), loss, conversion,
                        cost,
                        json_opt(payload_floor(kind, conversion, loss)),
                        json_opt(range.map(|(lo, _)| lo)),
                        json_opt(range.map(|(_, hi)| hi)),
                        relay_targets_upper_tier(kind),
                        same_tier(kind),
                        arriving_units(kind, conversion, loss, 1_000),
                        json_opt(payload_to_deliver(3, cost, loss, u64::from(u32::MAX))),
                        json_opt(loss_free_payload(1_234, cost, loss)),
                    ));
                }
            }
        }
        check_fixture("launch-spec.json", format!("[\n{}\n]\n", rows.join(",\n")));
    }

    /// The JSON name for a `BodyKind`, matching the `BodyKind` strings in
    /// client/src/targeting.ts (`"blackhole"`, not `"black_hole"`).
    fn body_kind_name(kind: crate::launch_spec::BodyKind) -> &'static str {
        use crate::launch_spec::BodyKind;
        match kind {
            BodyKind::Planet => "planet",
            BodyKind::Comet => "comet",
            BodyKind::Sun => "sun",
            BodyKind::Base => "base",
            BodyKind::BlackHole => "blackhole",
        }
    }

    /// Pins which combat resolver each target reaches, and the actual capture boundary
    /// each resolver draws, against the client's `combat.ts` mirror
    /// (`COMBAT_TECH_APPLIES`, `arrivingToCaptureAt`). This is the one pairing that used to
    /// have no shared artefact: `arrivingToCapture` was applying Assault to a sun and a
    /// base, which `resolve_combat` never reads, and nothing caught it until a player did.
    #[test]
    fn combat_fixture_is_current() {
        // Which resolver a target reaches, keyed by the target alone.
        let mut resolver_rows: Vec<String> = Vec::new();
        for kind in crate::launch_spec::BodyKind::ALL {
            let resolver = match crate::launch_spec::arrival_resolver(kind) {
                crate::launch_spec::ArrivalResolver::TechScaled => "techScaled",
                crate::launch_spec::ArrivalResolver::Plain => "plain",
                crate::launch_spec::ArrivalResolver::Fortified => "fortified",
            };
            resolver_rows.push(format!(
                "    {{\"body\":\"{}\",\"resolver\":\"{}\"}}",
                body_kind_name(kind), resolver,
            ));
        }

        // The requirement itself: the smallest `arriving` that flips ownership, found by
        // scanning up from 1 against the real resolver rather than trusted to a closed
        // form. That is deliberate — this fixture independently pins the boundary
        // `arrivingToCapture` (client/src/combat.ts) claims to invert, rather than
        // re-deriving the same inverse in Rust and pinning the TS mirror against a second
        // guess.
        let attacker = Identity::from_byte_array([2; 32]);
        let defender = Identity::from_byte_array([1; 32]);
        let tech_scaled_requirement = |garrison: u64, defense_level: u32, assault_level: u32| -> u64 {
            let mut arriving = 1u64;
            loop {
                let (_, owner) = resolve_planet_combat(
                    garrison, Some(defender), arriving, attacker, false,
                    defense_level, 0, assault_level, 0,
                );
                if owner == Some(attacker) {
                    return arriving;
                }
                arriving += 1;
            }
        };
        let plain_requirement = |garrison: u64| -> u64 {
            let mut arriving = 1u64;
            loop {
                let (_, owner) = resolve_combat(garrison, Some(defender), arriving, attacker, false);
                if owner == Some(attacker) {
                    return arriving;
                }
                arriving += 1;
            }
        };

        let mut capture_rows: Vec<String> = Vec::new();
        // 19 is the garrison from the player report this fixture was written for.
        for garrison in [0u64, 1, 2, 19, 137, 1000] {
            for defence in [0u32, 1, 50, 100] {
                for assault in [0u32, 1, 50, 100] {
                    capture_rows.push(format!(
                        "    {{\"garrison\":{},\"defence\":{},\"assault\":{},\
                         \"techScaled\":{},\"plain\":{}}}",
                        garrison, defence, assault,
                        tech_scaled_requirement(garrison, defence, assault),
                        plain_requirement(garrison),
                    ));
                }
            }
        }

        // A base's defence line and its owner's Ramparts: the smallest arriving count that
        // takes it.
        let mut fortified_rows: Vec<String> = Vec::new();
        for garrison in [0u64, 1, 2, 19, 137, 1000] {
            for def_pct in [100u32, 150, 300] {
                for ramparts in [0u32, 1, 50, 100] {
                    let mut arriving = 1u64;
                    while resolve_base_combat(
                        garrison, Some(defender), arriving, attacker, false, def_pct, ramparts,
                    ).1 != Some(attacker)
                    {
                        arriving += 1;
                    }
                    fortified_rows.push(format!(
                        "    {{\"garrison\":{},\"defPct\":{},\"ramparts\":{},\"arriving\":{}}}",
                        garrison, def_pct, ramparts, arriving,
                    ));
                }
            }
        }

        // Bombard at a sun or black hole: the smallest arriving count from a base that takes
        // the garrison.
        let mut bombard_rows: Vec<String> = Vec::new();
        for garrison in [0u64, 1, 2, 19, 137, 1000] {
            for bombard in [0u32, 1, 50, 100] {
                let mut arriving = 1u64;
                while resolve_bombard_combat(garrison, Some(defender), arriving, attacker, false, bombard).1
                    != Some(attacker)
                {
                    arriving += 1;
                }
                bombard_rows.push(format!(
                    "    {{\"garrison\":{},\"bombard\":{},\"arriving\":{}}}",
                    garrison, bombard, arriving,
                ));
            }
        }

        // What a holding defender keeps, Toughness refund included: the defend quote
        // (client/src/defendSend.ts) walks a planet through several landings in a row, and
        // each one starts from what the last left. `left` is null where the planet falls.
        let mut hold_rows: Vec<String> = Vec::new();
        for garrison in [1u64, 19, 137, 1000] {
            for arriving in [1u64, 18, 99, 600, 999] {
                for defence in [0u32, 1, 50, 100] {
                    for toughness in [0u32, 1, 50, 100] {
                        for assault in [0u32, 50] {
                            let (left, owner) = resolve_planet_combat(
                                garrison, Some(defender), arriving, attacker, false,
                                defence, toughness, assault, 0,
                            );
                            let left = if owner == Some(defender) { left.to_string() } else { "null".to_string() };
                            hold_rows.push(format!(
                                "    {{\"garrison\":{},\"arriving\":{},\"defence\":{},\
                                 \"toughness\":{},\"assault\":{},\"left\":{}}}",
                                garrison, arriving, defence, toughness, assault, left,
                            ));
                        }
                    }
                }
            }
        }
        // The same with field effects in play (Staging over Shield, Bunker over Breach), which
        // the quote prices per hostile swarm. Rows without the two keys stand for 1 and 1.
        for garrison in [137u64, 1000] {
            for arriving in [99u64, 600, 999] {
                for defence in [0u32, 50] {
                    for toughness in [0u32, 100] {
                        for assault in [0u32, 50] {
                            for (att_field, def_field) in [(1.5f64, 1.0f64), (1.0, 1.5), (1.75, 1.0 / 1.75)] {
                                let (left, owner) = resolve_planet_combat_in_field(
                                    garrison, Some(defender), arriving, attacker, false,
                                    defence, toughness, assault, 0, att_field, def_field,
                                );
                                let left = if owner == Some(defender) { left.to_string() } else { "null".to_string() };
                                hold_rows.push(format!(
                                    "    {{\"garrison\":{},\"arriving\":{},\"defence\":{},\
                                     \"toughness\":{},\"assault\":{},\"attField\":{},\"defField\":{},\"left\":{}}}",
                                    garrison, arriving, defence, toughness, assault, att_field, def_field, left,
                                ));
                            }
                        }
                    }
                }
            }
        }

        check_fixture(
            "combat.json",
            format!(
                "{{\n  \"resolvers\": [\n{}\n  ],\n  \"capture\": [\n{}\n  ],\n  \"fortified\": [\n{}\n  ],\n  \"bombard\": [\n{}\n  ],\n  \"hold\": [\n{}\n  ]\n}}\n",
                resolver_rows.join(",\n"),
                capture_rows.join(",\n"),
                fortified_rows.join(",\n"),
                bombard_rows.join(",\n"),
                hold_rows.join(",\n"),
            ),
        );
    }

    /// One `action_outcome` case, flattened to the JSON the mirror reads back.
    fn outcome_row(name: &str, req: &CommandRequest, b: &BodyFacts) -> String {
        let outcome = match action_outcome(req, b) {
            OUTCOME_CHANGE => "change",
            OUTCOME_UNDER_FLOOR => "under-floor",
            _ => "noop",
        };
        format!(
            "  {{\"name\":\"{}\",\"action\":{},\"actionValue\":{},\"targetId\":{},\
             \"targetIsSun\":{},\"id\":{},\"probes\":{},\"level\":{},\"upgradeCost\":{},\
             \"hasUpgradeAuto\":{},\"hasAttackAuto\":{},\"autoTargetId\":{},\
             \"autoTargetTier\":{},\"autoThreshold\":{},\"nearestTarget\":{},\
             \"payloadFloor\":{},\"thresholdFloor\":{},\"ownerRel\":{},\"expect\":\"{}\"}}",
            name, req.action, req.action_value, req.target_id, req.target_is_sun,
            b.id, b.probes, b.level, b.upgrade_cost,
            b.has_upgrade_auto, b.has_attack_auto, b.auto_target_id,
            b.auto_target_tier, b.auto_threshold, b.nearest_target,
            b.payload_floor, b.threshold_floor, b.owner_rel, outcome,
        )
    }

    #[test]
    fn command_outcome_fixture_is_current() {
        let mut rows: Vec<String> = Vec::new();
        let mut covered: HashSet<u8> = HashSet::new();
        let mut push = |name: &str, req: CommandRequest, b: BodyFacts, rows: &mut Vec<String>,
                        covered: &mut HashSet<u8>| {
            covered.insert(req.action);
            rows.push(outcome_row(name, &req, &b));
        };

        // Upgrade and clear actions: no floors involved, only shape.
        for (name, action, mutate) in [
            ("set-auto-upgrade-fresh", A_SET_UPGRADE_AUTO, 0u8),
            ("set-auto-upgrade-already", A_SET_UPGRADE_AUTO, 1),
            ("set-auto-upgrade-maxed", A_SET_UPGRADE_AUTO, 2),
            ("clear-auto-upgrade-absent", A_CLEAR_UPGRADE_AUTO, 0),
            ("clear-auto-upgrade-present", A_CLEAR_UPGRADE_AUTO, 1),
            ("upgrade-once-affordable", A_UPGRADE_ONCE, 0),
            ("upgrade-once-too-poor", A_UPGRADE_ONCE, 3),
            ("upgrade-max-maxed", A_UPGRADE_MAX, 2),
            ("clear-attack-auto-absent", A_CLEAR_ATTACK_AUTO, 0),
            ("clear-attack-auto-present", A_CLEAR_ATTACK_AUTO, 4),
            ("clear-relay-absent", A_CLEAR_RELAY, 0),
            ("clear-relay-present", A_CLEAR_RELAY, 4),
            // `facts_for`'s default 500 probes sits below its default 900-probe upgrade
            // cost, which is exactly right for "too poor" but says nothing about
            // affordability on its own — mutate 6 raises probes to the cost so this row
            // actually is affordable, not merely a second copy of "too poor" under a
            // different name.
            ("upgrade-base-once-affordable", A_UPGRADE_BASE_ONCE, 6),
            ("upgrade-base-once-too-poor", A_UPGRADE_BASE_ONCE, 3),
            ("upgrade-base-max-maxed", A_UPGRADE_BASE_MAX, 2),
            // The base subject lists bases the caller does not own; an otherwise-affordable,
            // unmaxed base owned by someone else must still be a no-op. Combines mutate 6's
            // affordability with a neutral owner so the ownership term is the ONLY reason
            // this is a no-op, not affordability doing the same job unattended.
            ("upgrade-base-not-mine", A_UPGRADE_BASE_ONCE, 7),
            // A watch counts every match, whatever state the body is in.
            ("notify-counts-every-match", A_NOTIFY, 0),
        ] {
            let req = planet_req(action, 0, vec![]);
            let mut b = facts_for(&req, false, 0, 0);
            match mutate {
                1 => b.has_upgrade_auto = true,
                2 => b.level = MAX_LEVEL,
                3 => b.probes = 0,
                4 => b.has_attack_auto = true,
                6 => b.probes = u64::from(b.upgrade_cost),
                7 => {
                    b.probes = u64::from(b.upgrade_cost);
                    b.owner_rel = OWNER_REL_NEUTRAL;
                }
                _ => {}
            }
            push(name, req, b, &mut rows, &mut covered);
        }

        // Sends: floors, discounts and the border toll. `toll` is the target galaxy's
        // `cross_loss_pct`; 0 is a same-galaxy send and 100 an unreachable target.
        for (name, action, value, near, conversion, toll, target_is_sun) in [
            ("send-sun-under-floor", A_SEND_NEAREST_SUN, 10u32, false, 0u32, 0u32, true),
            ("send-sun-exactly-one", A_SEND_NEAREST_SUN, 20, false, 0, 0, true),
            ("send-sun-discounted", A_SEND_NEAREST_SUN, 15, true, MAX_UPGRADE_LEVEL, 0, true),
            ("send-picked-sun-cross", A_SEND_PICKED_TARGET, 100, false, 0, TEST_BORDER_TOLL_PCT, true),
            ("send-picked-planet-cross", A_SEND_PICKED_TARGET, 1, false, 0, TEST_BORDER_TOLL_PCT, false),
            // A galaxy nobody has settled: no payload clears the floor, at any size.
            ("send-picked-sun-unreachable", A_SEND_PICKED_TARGET, 100, false, 0, 100, true),
            ("send-black-hole", A_SEND_BLACK_HOLE, 100, false, 0, 0, true),
            ("send-picked-sun-from-sun", A_SEND_PICKED_SUN, 100, false, 0, 0, true),
            // Unclaimed targets. The planet-to-planet one has no conversion at all, so its
            // floor is one probe; the two sun ones convert and can fall under the floor.
            ("send-neutral-planet", A_SEND_NEAREST_NEUTRAL_PLANET, 50, false, 0, 0, false),
            ("send-neutral-sun-under-floor", A_SEND_NEAREST_NEUTRAL_SUN, 10, false, 0, 0, true),
            ("send-neutral-sun-exactly-one", A_SEND_NEAREST_NEUTRAL_SUN, 20, false, 0, 0, true),
            ("send-neutral-sun-from-sun", A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN, 100, false, 0, 0, true),
            // A chosen player's planet: same tier as an unclaimed planet, so the same
            // one-probe floor, and the same border toll applies to a cross-galaxy target.
            ("send-player-planet", A_SEND_NEAREST_PLAYER_PLANET, 50, false, 0, 0, false),
            ("send-player-planet-cross", A_SEND_NEAREST_PLAYER_PLANET, 1, false, 0, TEST_BORDER_TOLL_PCT, false),
        ] {
            let mut req = planet_req(action, value, vec![]);
            req.target_is_sun = target_is_sun;
            req.target_id = if action_target_requirement(action) != 0 { 42 } else { 0 };
            let mut b = facts_for(&req, near, conversion, toll);
            b.nearest_target = 3;
            push(name, req, b, &mut rows, &mut covered);
        }

        // Relays: threshold floors and the already-identical no-op.
        for (name, action, value, toll, identical) in [
            ("relay-nearest-sun", A_RELAY_NEAREST_SUN, 1_000u32, 0u32, false),
            ("relay-nearest-sun-identical", A_RELAY_NEAREST_SUN, 1_000, 0, true),
            ("relay-picked-sun-cross-under", A_RELAY_PICKED_TARGET, 100, TEST_BORDER_TOLL_PCT, false),
            ("relay-picked-sun-cross-ok", A_RELAY_PICKED_TARGET, 1_000, TEST_BORDER_TOLL_PCT, false),
            ("relay-picked-sun-unreachable", A_RELAY_PICKED_TARGET, 1_000, 100, false),
            ("relay-black-hole", A_RELAY_BLACK_HOLE, 500, 0, false),
            // A sun→sun relay now takes the player's threshold like every other pairing, so
            // both ends of that are worth pinning: the lowest it accepts, and a request
            // under the floor, which used to be accepted because nothing read the number.
            ("relay-picked-sun-from-sun", A_RELAY_PICKED_SUN, SUN_ATTACK_AUTO_THRESHOLD, 0, false),
            ("relay-picked-sun-from-sun-under", A_RELAY_PICKED_SUN, 0, 0, false),
        ] {
            let mut req = planet_req(action, value, vec![]);
            req.target_is_sun = action != A_RELAY_BLACK_HOLE;
            req.target_id = if action_target_requirement(action) != 0 { 42 } else { 0 };
            let mut b = facts_for(&req, false, 0, toll);
            b.nearest_target = 9;
            if identical {
                b.has_attack_auto = true;
                b.auto_target_id = if req.target_id != 0 { req.target_id } else { 9 };
                b.auto_target_tier = AUTO_TIER_UPPER;
                b.auto_threshold = value;
            }
            push(name, req, b, &mut rows, &mut covered);
        }

        // A planet's automation targeting a BASE must never be confused with one targeting
        // a same-numbered PLANET: base ids and planet ids are independent auto-inc
        // sequences, so this collision is not exotic, and `auto_target_tier` is the field
        // that keeps it from becoming a false "already pointed there" no-op. See
        // `a_planet_relaying_into_a_base_is_never_confused_with_one_relaying_into_a_planet`
        // for the same case pinned directly, without going through the fixture.
        {
            // The source planet's own id (7, `facts_for`'s default) must differ from the
            // picked target's id, or the unrelated "aimed at itself" guard fires first and
            // masks the case this row exists to pin.
            let mut req = planet_req(A_RELAY_PICKED_TARGET, 1_000, vec![]);
            req.target_id = 99;
            req.target_is_sun = false;
            let mut b = facts_for(&req, false, 0, 0);
            b.has_attack_auto = true;
            b.auto_target_id = 99;
            b.auto_target_tier = AUTO_TIER_BASE;
            b.auto_threshold = 1_000;
            push("relay-picked-planet-id-collides-with-base-target", req, b, &mut rows, &mut covered);
        }

        // A trigger's send, previewed without its event: anything that would launch counts.
        for (name, value) in [("send-trigger-target", 50u32), ("send-trigger-target-empty", 0)] {
            let req = planet_req(A_SEND_TRIGGER_TARGET, value, vec![]);
            let b = facts_for(&req, false, 0, 0);
            push(name, req, b, &mut rows, &mut covered);
        }

        // Coverage: every action the panel can send must appear, or a new one could ship
        // with no parity case at all.
        for action in [
            A_SET_UPGRADE_AUTO, A_CLEAR_UPGRADE_AUTO, A_UPGRADE_ONCE, A_UPGRADE_MAX,
            A_CLEAR_ATTACK_AUTO, A_RELAY_NEAREST_SUN, A_RELAY_PICKED_TARGET,
            A_SEND_NEAREST_SUN, A_SEND_PICKED_TARGET, A_RELAY_BLACK_HOLE,
            A_RELAY_PICKED_SUN, A_SEND_BLACK_HOLE, A_SEND_PICKED_SUN, A_CLEAR_RELAY,
            A_SEND_NEAREST_NEUTRAL_PLANET, A_SEND_NEAREST_NEUTRAL_SUN,
            A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN, A_SEND_NEAREST_PLAYER_PLANET,
            A_UPGRADE_BASE_ONCE, A_UPGRADE_BASE_MAX, A_NOTIFY, A_SEND_TRIGGER_TARGET,
        ] {
            assert!(covered.contains(&action), "action {action} has no parity case");
        }

        check_fixture("command-outcomes.json", format!("[\n{}\n]\n", rows.join(",\n")));
    }

    /// Every action id the panel can send, with its wire op, read off the generated table
    /// so a new action cannot ship without a price on both sides.
    const PRICED_ACTIONS: [(&str, u8, u32); 22] = balance::ACTION_CPU_COSTS;

    #[test]
    fn cpu_cost_fixture_is_current() {
        let rows: Vec<String> = PRICED_ACTIONS
            .iter()
            .map(|(id, action, _)| {
                format!(
                    "    {{\"id\":\"{}\",\"action\":{},\"cpu\":{},\"hostileCpu\":{}}}",
                    id, action, action_cpu_cost(*action), body_cpu_cost(*action, true)
                )
            })
            .collect();
        check_fixture(
            "cpu-costs.json",
            format!(
                "{{\n  \"cpuMax\": {},\n  \"cpuRegenPerMin\": {},\n  \
                 \"cpuRegenIntervalMs\": {},\n  \"actions\": [\n{}\n  ]\n}}\n",
                CPU_MAX, CPU_REGEN_PER_MIN, CPU_REGEN_INTERVAL_MS, rows.join(",\n"),
            ),
        );
    }

    // ─── Command Center: CPU ──────────────────────────────────────────────

    /// Regen cases the client's `computeCpu` must reproduce, boosted and not. Named, and
    /// written to shared/fixtures/cpu-regen.json for `cpuRegen.parity.test.ts`.
    fn cpu_regen_cases() -> Vec<(&'static str, u32, u64, u64, u64)> {
        const T: u64 = 1_700_000_000_000;
        vec![
            ("no-boost", 0, T, T + 10_000, 0),
            ("boosted-mid-window", 0, T, T + 10_000, T + 3_600_000),
            ("boosted-fills-to-max", CPU_MAX - 10, T, T + 10_000, T + 3_600_000),
            ("crosses-expiry", 0, T, T + 10_000, T + 4_000),
            ("crosses-expiry-mid-interval", 0, T, T + 10_000, T + 4_300),
            ("expired-before-tick", 0, T, T + 10_000, T - 1),
            ("zero-tick-with-boost", 0, 0, T, T + 1_000),
            ("future-tick-with-boost", 50, T + 5_000, T, T + 60_000),
        ]
    }

    #[test]
    fn cpu_regen_fixture_is_current() {
        let rows: Vec<String> = cpu_regen_cases()
            .into_iter()
            .map(|(name, cpu, tick, now, boost)| {
                let (pool, new_tick) = apply_cpu_regen(cpu, tick, now, boost);
                format!(
                    "    {{\"name\":\"{name}\",\"cpu\":{cpu},\"tickMs\":{tick},\"nowMs\":{now},\
                     \"boostExpiresMs\":{boost},\"pool\":{pool},\"newTickMs\":{new_tick}}}"
                )
            })
            .collect();
        check_fixture(
            "cpu-regen.json",
            format!(
                "{{\n  \"cpuBoostIntervalMs\": {},\n  \"cases\": [\n{}\n  ]\n}}\n",
                cpu_boost_interval_ms(),
                rows.join(",\n"),
            ),
        );
    }

    #[test]
    fn a_boost_doubles_regen_until_it_ends() {
        let r = |name: &str| {
            let (_, cpu, tick, now, boost) =
                cpu_regen_cases().into_iter().find(|c| c.0 == name).unwrap();
            apply_cpu_regen(cpu, tick, now, boost).0
        };
        assert_eq!(cpu_boost_interval_ms(), 250);
        assert_eq!(r("no-boost"), 20);
        assert_eq!(r("boosted-mid-window"), 40);
        // The pool cap does not move with the boost.
        assert_eq!(r("boosted-fills-to-max"), CPU_MAX);
        // Four seconds boosted, six at the base rate.
        assert_eq!(r("crosses-expiry"), 16 + 12);
        // 50 ms of a boosted interval at the boundary is dropped, not converted.
        assert_eq!(r("crosses-expiry-mid-interval"), 17 + 11);
        assert_eq!(r("expired-before-tick"), 20);
        assert_eq!(r("zero-tick-with-boost"), CPU_MAX);
        assert_eq!(r("future-tick-with-boost"), 50);
    }

    #[test]
    fn a_boost_never_moves_the_tick_backwards() {
        // Crossing the expiry resumes base regen from the expiry, never from before the
        // point the boosted segment reached.
        let (_, tick) = apply_cpu_regen(0, 1_000, 1_000 + 10_000, 1_000 + 4_300);
        assert_eq!(tick, 1_000 + 4_300 + 11 * CPU_REGEN_INTERVAL_MS);
    }

    #[test]
    fn every_boost_in_the_catalogue_is_sellable_and_exact() {
        let mut kinds = std::collections::HashSet::new();
        for (kind, price, hours, pct) in balance::BOOSTS {
            assert!(kinds.insert(kind), "boost kind {kind} listed twice");
            assert!(price > 0 && hours > 0, "boost {kind} must cost something and last");
            assert!(pct > 100, "boost {kind} must make things faster");
        }
        let cpu = boost_spec(BOOST_CPU_REGEN).expect("CPU boost for sale");
        assert_eq!(
            (CPU_REGEN_INTERVAL_MS * 100) % cpu.multiplier_pct as u64,
            0,
            "the boosted interval must be whole milliseconds"
        );
        assert_eq!(cpu.period_ms, 24 * 60 * 60 * 1000);
    }

    #[test]
    fn an_unknown_boost_kind_has_no_price() {
        assert_eq!(boost_spec(200), None);
    }

    #[test]
    fn buying_a_boost_again_adds_a_period_to_whichever_is_later() {
        let hour = 60 * 60 * 1000;
        assert_eq!(extended_expiry_by_ms(10 * hour, 0, 24 * hour), 34 * hour);
        assert_eq!(extended_expiry_by_ms(10 * hour, 20 * hour, 24 * hour), 44 * hour);
        assert_eq!(extended_expiry_by_ms(10 * hour, 5 * hour, 24 * hour), 34 * hour);
    }


    #[test]
    fn cpu_regen_fills_at_one_point_per_interval() {
        // Ten intervals from empty is ten points, and the tick advances by exactly those.
        let (pool, tick) = apply_cpu_regen(0, 1_000, 1_000 + 10 * CPU_REGEN_INTERVAL_MS, 0);
        assert_eq!(pool, 10);
        assert_eq!(tick, 1_000 + 10 * CPU_REGEN_INTERVAL_MS);
    }

    #[test]
    fn cpu_regen_preserves_the_partial_interval() {
        // Half an interval is not a point yet, and must not be rounded away: a player
        // spending every few seconds would otherwise never regenerate at all.
        let half = CPU_REGEN_INTERVAL_MS / 2;
        let (pool, tick) = apply_cpu_regen(100, 1_000, 1_000 + half, 0);
        assert_eq!(pool, 100);
        assert_eq!(tick, 1_000, "the tick must not move on a partial interval");

        // Two of those halves do make a point, because the remainder carried.
        let (pool, _) = apply_cpu_regen(100, 1_000, 1_000 + 2 * half, 0);
        assert_eq!(pool, 101);
    }

    #[test]
    fn cpu_regen_clamps_at_max_and_zero_tick_reads_as_full() {
        assert_eq!(cpu_available(CPU_MAX - 1, 0, u64::MAX / 2, 0), CPU_MAX);
        assert_eq!(cpu_available(CPU_MAX, 5_000, 5_000, 0), CPU_MAX);
        // A never-stamped row: the column default and `empty_player_private` both rely on
        // this handing out a full pool with no migration.
        assert_eq!(cpu_available(0, 0, 1_700_000_000_000, 0), CPU_MAX);
        // Once full, the tick snaps to now rather than trailing however long they were away.
        let (_, tick) = apply_cpu_regen(0, 0, 1_700_000_000_000, 0);
        assert_eq!(tick, 1_700_000_000_000);
    }

    #[test]
    fn cpu_regen_never_goes_backwards() {
        // A tick in the future (a clock the caller did not choose) must not underflow.
        assert_eq!(cpu_available(50, 10_000, 5_000, 0), 50);
        assert_eq!(cpu_available(0, 0, 0, 0), 0);
    }

    // ── Burst-rate meter ──────────────────────────────────────────────────────
    //
    // These cover the anti-bot gate, which is a SEPARATE mechanism from the CPU pool
    // above. If a change here needed the `cpu_regen_*` tests edited too, the two got
    // folded together and they must not be.

    /// A meter row at a chosen state, so each test states only what it cares about.
    fn meter_at(tokens: u32, tick_ms: u64, violations: u32, locked_until_ms: u64, last_trip_ms: u64)
        -> PlayerActionMeter
    {
        PlayerActionMeter {
            identity: Identity::ZERO,
            tokens,
            tick_ms,
            violations,
            locked_until_ms,
            last_trip_ms,
        }
    }

    #[test]
    fn action_regen_fills_one_token_per_interval() {
        assert_eq!(apply_action_regen(0, 0, ACTION_REGEN_INTERVAL_MS).0, 1);
        assert_eq!(apply_action_regen(0, 0, ACTION_REGEN_INTERVAL_MS * 5).0, 5);
        // Short of a whole interval regains nothing and does not move the tick, so the
        // remainder is not rounded away by a caller that checks every few milliseconds.
        assert_eq!(apply_action_regen(3, 0, ACTION_REGEN_INTERVAL_MS - 1), (3, 0));
    }

    #[test]
    fn action_regen_preserves_the_partial_interval() {
        let (tokens, tick) = apply_action_regen(0, 0, ACTION_REGEN_INTERVAL_MS * 2 + 100);
        assert_eq!(tokens, 2);
        // The tick advances by the two consumed intervals only; the extra 100 ms carries.
        assert_eq!(tick, ACTION_REGEN_INTERVAL_MS * 2);
    }

    #[test]
    fn action_regen_clamps_at_the_budget() {
        assert_eq!(apply_action_regen(0, 0, u64::MAX).0, ACTION_BUDGET_MAX);
        assert_eq!(apply_action_regen(ACTION_BUDGET_MAX, 0, 1), (ACTION_BUDGET_MAX, 1));
    }

    #[test]
    fn action_regen_never_goes_backwards() {
        // A tick in the future (a clock nobody here chose) must not underflow.
        assert_eq!(apply_action_regen(5, 10_000, 5_000), (5, 10_000));
    }

    #[test]
    fn the_gate_allows_exactly_the_budget_then_trips() {
        // Walk a fresh bucket down with no time passing: every call up to the budget is
        // allowed, and the one that finds it empty trips.
        let mut meter = meter_at(ACTION_BUDGET_MAX, 0, 0, 0, 0);
        for i in 0..ACTION_BUDGET_MAX {
            match rate_decision(&meter, 0, 1) {
                RateDecision::Allow { tokens, tick_ms } => {
                    assert_eq!(tokens, ACTION_BUDGET_MAX - i - 1);
                    meter = PlayerActionMeter { tokens, tick_ms, ..meter };
                }
                other => panic!("call {} should have been allowed, got {:?}", i, other),
            }
        }
        // Spending the last token was still an Allow: a player who uses exactly their
        // budget and stops is never penalised.
        assert_eq!(
            rate_decision(&meter, 0, 1),
            RateDecision::Trip { violations: 1, locked_until_ms: ACTION_LOCKOUT_MS[0] },
        );
    }

    #[test]
    fn a_call_inside_a_lockout_is_locked_and_writes_nothing() {
        let meter = meter_at(0, 0, 1, 5_000, 0);
        assert_eq!(rate_decision(&meter, 4_999, 1), RateDecision::Locked);
        // The moment the lockout expires the bucket has refilled, so the next call runs
        // rather than tripping again immediately.
        assert!(matches!(rate_decision(&meter, 5_000, 1), RateDecision::Allow { .. }));
    }

    #[test]
    fn the_lockout_ladder_escalates_and_saturates() {
        assert_eq!(action_lockout_ms(1), 5_000);
        assert_eq!(action_lockout_ms(2), 30_000);
        assert_eq!(action_lockout_ms(3), 120_000);
        assert_eq!(action_lockout_ms(4), 600_000);
        // Saturates rather than growing without bound: a permanent lockout is a ban, and a
        // ban should be a decision someone makes.
        assert_eq!(action_lockout_ms(99), 600_000);
        // `violations` is never 0 at a trip, but the floor must not panic on the index.
        assert_eq!(action_lockout_ms(0), 5_000);
    }

    #[test]
    fn tripping_again_straight_away_escalates() {
        // Empty bucket, one prior trip a second ago, lockout already expired.
        let now = 10_000;
        let meter = meter_at(0, now, 1, 6_000, 5_000);
        assert_eq!(
            rate_decision(&meter, now, 1),
            RateDecision::Trip { violations: 2, locked_until_ms: now + ACTION_LOCKOUT_MS[1] },
        );
    }

    #[test]
    fn violations_decay_after_a_quiet_spell() {
        // Same shape as above but the last trip is older than the decay window, so the
        // ladder restarts at step one instead of following the account around.
        let now = ACTION_VIOLATION_DECAY_MS + 10_000;
        let meter = meter_at(0, now, 3, 0, now - ACTION_VIOLATION_DECAY_MS);
        assert_eq!(
            rate_decision(&meter, now, 1),
            RateDecision::Trip { violations: 1, locked_until_ms: now + ACTION_LOCKOUT_MS[0] },
        );
    }

    #[test]
    fn a_costly_call_spends_its_whole_cost() {
        let meter = meter_at(ACTION_BUDGET_MAX, 0, 0, 0, 0);
        assert_eq!(
            rate_decision(&meter, 0, 10),
            RateDecision::Allow { tokens: ACTION_BUDGET_MAX - 10, tick_ms: 0 },
        );
        // Exactly the cost left is still an Allow, down to an empty bucket.
        let meter = meter_at(10, 0, 0, 0, 0);
        assert_eq!(rate_decision(&meter, 0, 10), RateDecision::Allow { tokens: 0, tick_ms: 0 });
    }

    #[test]
    fn a_call_costing_more_than_is_left_is_short_not_a_trip() {
        // Some tokens but not enough: refused without a lockout, because the bucket is not
        // empty. Only the call that finds it empty trips.
        let meter = meter_at(9, 0, 0, 0, 0);
        assert_eq!(rate_decision(&meter, 0, 10), RateDecision::Short);
        let meter = meter_at(0, 0, 0, 0, 0);
        assert!(matches!(rate_decision(&meter, 0, 10), RateDecision::Trip { .. }));
    }

    #[test]
    fn a_bulk_launch_may_not_repeat_a_source() {
        let l = |source_id| crate::command::BulkLaunch { source_id, probe_count: 1 };
        assert!(bulk_sources_distinct(&[l(1), l(2), l(3)]).is_ok());
        assert!(bulk_sources_distinct(&[l(1), l(2), l(1)]).is_err());
    }

    fn swarm_at(owner: Identity, target_planet_id: u64, launch_ms: u64, arrival_ms: u64) -> Swarm {
        Swarm {
            swarm_id: 1,
            owner_id: owner,
            source_x: 0,
            source_y: 0,
            target_x: 5,
            target_y: 5,
            target_planet_id,
            target_sun_id: 0,
            target_base_id: 0,
            target_meteorite_id: 0,
            probe_count: 1,
            probe_count_hi: 0,
            launch_time: Timestamp::from_micros_since_unix_epoch(launch_ms as i64 * 1000),
            arrival_time: Timestamp::from_micros_since_unix_epoch(arrival_ms as i64 * 1000),
        }
    }

    #[test]
    fn a_repeat_launch_joins_the_swarm_still_on_its_way() {
        let me = Identity::from_byte_array([1; 32]);
        let other = Identity::from_byte_array([2; 32]);
        let now = 100_000;
        let target = (7, 0, 0, 0);
        let find = |s: Swarm| mergeable_swarm(std::iter::once(s), me, target, now, SWARM_MERGE_WINDOW_MS);

        assert!(find(swarm_at(me, 7, now - 1_000, now + 60_000)).is_some());
        assert!(find(swarm_at(me, 7, now - SWARM_MERGE_WINDOW_MS, now + 60_000)).is_some());
        // Too old: a launch outside the window flies on its own.
        assert!(find(swarm_at(me, 7, now - SWARM_MERGE_WINDOW_MS - 1, now + 60_000)).is_none());
        // Someone else's swarm, or one aimed elsewhere, is never joined.
        assert!(find(swarm_at(other, 7, now - 1_000, now + 60_000)).is_none());
        assert!(find(swarm_at(me, 8, now - 1_000, now + 60_000)).is_none());
        // One arriving this instant is about to resolve; joining it would add probes to a
        // fight already decided.
        assert!(find(swarm_at(me, 7, now - 1_000, now)).is_none());
    }

    #[test]
    fn a_bulk_call_is_capped_at_the_command_center_batch_size() {
        // The cap is the Command Center's per-transaction write budget, not a number of
        // its own: both put a bounded write loop in one transaction.
        assert_eq!(BULK_MAX_BODIES as u32, COMMAND_BATCH_SIZE);
        assert!(bulk_len_valid(BULK_MAX_BODIES).is_ok());
        assert!(bulk_len_valid(BULK_MAX_BODIES + 1).is_err());
        assert!(bulk_len_valid(0).is_err());
    }

    #[test]
    fn every_bulk_pairing_maps_from_its_wire_kind() {
        // Every pairing the send dial offers a multi-select must have a bulk kind: one
        // without falls back to one call per planet and trips the burst-rate gate, which is
        // what a box-selected send at a base used to do.
        for (wire, kind) in [
            (BULK_KIND_PLANET_PLANET, BulkPairing::PlanetPlanet),
            (BULK_KIND_PLANET_SUN, BulkPairing::PlanetSun),
            (BULK_KIND_SUN_SUN, BulkPairing::SunSun),
            (BULK_KIND_SUN_BLACK_HOLE, BulkPairing::SunBlackHole),
            (BULK_KIND_PLANET_BASE, BulkPairing::PlanetBase),
            (BULK_KIND_PLANET_COMET, BulkPairing::PlanetComet),
        ] {
            assert_eq!(bulk_pairing(wire), Ok(kind));
        }
        assert!(bulk_pairing(6).is_err());
    }

    #[test]
    fn regen_is_two_points_per_second_and_1500_unclaimed_planets_fill_a_pool() {
        // The two balance claims the wiki states, pinned here so a constant change has to
        // come past them.
        assert_eq!(CPU_REGEN_INTERVAL_MS, 500);
        assert_eq!(CPU_MAX / action_cpu_cost(A_SEND_NEAREST_NEUTRAL_PLANET), 1_500);
        assert_eq!(CPU_MAX % action_cpu_cost(A_SEND_NEAREST_NEUTRAL_PLANET), 0);
    }

    #[test]
    fn an_all_or_nothing_command_needs_its_whole_price() {
        assert_eq!(cpu_shortfall(100, 100, 5, false), None);
        assert_eq!(cpu_shortfall(101, 100, 5, false), Some((101, 100)));
        // A command that changes nothing costs nothing, even with an empty pool.
        assert_eq!(cpu_shortfall(0, 0, 5, false), None);
    }

    #[test]
    fn a_partial_command_needs_only_the_price_of_one_change() {
        assert_eq!(cpu_shortfall(10_000, 5, 5, true), None);
        assert_eq!(cpu_shortfall(10_000, 4, 5, true), Some((5, 4)));
        // Affordable in full is affordable, whatever the flag says.
        assert_eq!(cpu_shortfall(40, 40, 40, true), None);
        assert_eq!(cpu_shortfall(0, 0, 60, true), None);
    }

    #[test]
    fn a_partial_preset_resumes_only_after_a_run_the_pool_stopped() {
        assert_eq!(next_resume_cursor(SliceEnd::OutOfCpu(42)), 42);
        // Through to the end: the next fire starts over from the first body.
        assert_eq!(next_resume_cursor(SliceEnd::Done), 0);
    }

    #[test]
    fn upkeep_is_cheap_expansion_dearer_and_attacking_dearest() {
        // Everything that only touches your own empire costs the same single point.
        for a in [
            A_SET_UPGRADE_AUTO, A_UPGRADE_MAX, A_RELAY_NEAREST_SUN, A_SEND_NEAREST_SUN,
            A_RELAY_BLACK_HOLE, A_SEND_BLACK_HOLE, A_SEND_PICKED_TARGET, A_UPGRADE_BASE_MAX,
        ] {
            assert_eq!(action_cpu_cost(a), 1, "action {a}");
        }
        let expand = action_cpu_cost(A_SEND_NEAREST_NEUTRAL_PLANET);
        assert!(expand > 1 && expand < CPU_HOSTILE_TARGET_COST);
        // Taking an unclaimed sun is dearer than taking an unclaimed planet, from either tier.
        assert!(action_cpu_cost(A_SEND_NEAREST_NEUTRAL_SUN) > expand);
        assert_eq!(
            action_cpu_cost(A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN),
            action_cpu_cost(A_SEND_NEAREST_NEUTRAL_SUN),
        );
        // An action with no price is unusable, not free.
        assert_eq!(action_cpu_cost(200), CPU_MAX);
    }

    #[test]
    fn a_change_aimed_at_another_player_costs_the_hostile_price() {
        assert_eq!(body_cpu_cost(A_SEND_PICKED_TARGET, false), 1);
        assert_eq!(body_cpu_cost(A_SEND_PICKED_TARGET, true), CPU_HOSTILE_TARGET_COST);
        assert_eq!(body_cpu_cost(A_RELAY_BLACK_HOLE, true), CPU_HOSTILE_TARGET_COST);
        // Never below the action's own price.
        assert_eq!(body_cpu_cost(A_SEND_NEAREST_NEUTRAL_SUN, true), CPU_HOSTILE_TARGET_COST);
        assert_eq!(body_cpu_cost(A_SEND_NEAREST_NEUTRAL_SUN, false), action_cpu_cost(A_SEND_NEAREST_NEUTRAL_SUN));
        // The pool reaches as many enemy bodies as it did before it was tripled.
        assert_eq!(CPU_MAX / CPU_HOSTILE_TARGET_COST, 166);
    }

    #[test]
    fn a_tally_prices_each_change_and_remembers_the_first() {
        let mut t = CommandTally::default();
        t.record_change(1);
        t.record_change(CPU_HOSTILE_TARGET_COST);
        t.record_change(1);
        assert_eq!((t.changed, t.cpu, t.first_cost), (3, 2 + CPU_HOSTILE_TARGET_COST, 1));
        // A later slice's tally keeps the first slice's first change.
        let mut later = CommandTally::default();
        later.record_change(CPU_HOSTILE_TARGET_COST);
        t.add(later);
        assert_eq!((t.changed, t.first_cost), (4, 1));
        // A partial run that cannot pay for its first change does not start.
        assert_eq!(cpu_shortfall(181, 100, CPU_HOSTILE_TARGET_COST, true), Some((CPU_HOSTILE_TARGET_COST, 100)));
        assert_eq!(cpu_shortfall(181, 100, 1, true), None);
    }

    // ─── Command Center: filters ──────────────────────────────────────────

    /// A body with no floors, for the filter tests. Any test that exercises a send or a
    /// relay outcome must use `facts_for` instead, so its floors are the ones a slice
    /// would actually have produced.
    fn planet_facts() -> BodyFacts {
        facts_for(&planet_req(A_SET_UPGRADE_AUTO, 0, vec![]), false, 0, 0)
    }

    /// A body as `run_command_slice` would build it for `req`: floors through
    /// `body_floors`, the same expression `SliceContext` uses in production.
    fn facts_for(
        req: &CommandRequest,
        near_friendly_sun: bool,
        conversion_level: u32,
        loss_pct: u32,
    ) -> BodyFacts {
        let (payload_floor, threshold_floor) = body_floors(
            request_launch_kind(req),
            request_relay_kind(req),
            conversion_level,
            // Matches this fixture's own `level: 3` below, so a planet-sourced relay row
            // is floored exactly as `SliceContext::floors` would floor this same body.
            3,
            // Navigation 0: the fixture pins the pairing rules, and a discount on top would
            // make every row a statement about two techs at once.
            BorderTolls::of(loss_pct, 0),
        );
        BodyFacts {
            id: 7,
            probes: 500,
            level: 3,
            galaxy_id: 1,
            x: 10,
            y: 20,
            upgrade_cost: upgrade_cost(3),
            has_upgrade_auto: false,
            has_attack_auto: false,
            auto_target_id: 0,
            auto_target_tier: AUTO_TIER_SAME,
            auto_threshold: 0,
            near_friendly_sun,
            under_attack: false,
            owner_rel: OWNER_REL_MINE,
            nearby_planets: 0,
            sun_control_pct: 0,
            collapse_ready: false,
            nearest_target: 0,
            payload_floor,
            threshold_floor,
            target_hostile: false,
        }
    }

    fn flag(op: u8) -> CommandFilter {
        CommandFilter { op, values: vec![] }
    }

    fn cmp(op: u8, v: i64) -> CommandFilter {
        CommandFilter { op, values: vec![v] }
    }

    #[test]
    fn a_bulk_call_spends_the_allowance_in_order_and_never_holds_a_large_entry() {
        use crate::command::bulk_allowance_plan;
        // small, large, small, small with two points left: the first two small go, the third
        // is held, and the large one goes whatever is left.
        assert_eq!(bulk_allowance_plan(&[true, false, true, true], 2), vec![true, true, true, false]);
        assert_eq!(bulk_allowance_plan(&[true, true], 0), vec![false, false]);
        assert_eq!(bulk_allowance_plan(&[false, false], 0), vec![true, true]);
    }

    #[test]
    fn only_small_command_center_sends_use_the_allowance() {
        use crate::command::command_send_charged;
        let min = u64::from(ATTACK_AUTOMATION_THRESHOLD_MIN);
        // 10% of a planet: small below ten times the threshold, not at it.
        assert!(command_send_charged(&planet_req(A_SEND_NEAREST_NEUTRAL_PLANET, 10, vec![]), min * 10 - 10));
        assert!(!command_send_charged(&planet_req(A_SEND_NEAREST_NEUTRAL_PLANET, 10, vec![]), min * 10));
        assert!(command_send_charged(&planet_req(A_SEND_NEAREST_SUN, 100, vec![]), min - 1));
        // Anything that is not a send never does, however few probes the body holds.
        for action in [A_SET_UPGRADE_AUTO, A_UPGRADE_ONCE, A_RELAY_NEAREST_SUN, A_CLEAR_ATTACK_AUTO] {
            assert!(!command_send_charged(&planet_req(action, 100, vec![]), 1), "action {}", action);
        }
    }

    fn planet_req(action: u8, value: u32, filters: Vec<CommandFilter>) -> CommandRequest {
        CommandRequest {
            subject: SUBJECT_PLANET,
            filters,
            action,
            action_value: value,
            target_id: 0,
            target_is_sun: false,
        }
    }

    #[test]
    fn probe_comparisons_are_strict() {
        let b = planet_facts(); // 500 probes
        assert!(filter_matches(&cmp(F_PROBES_GT, 499), &b));
        assert!(!filter_matches(&cmp(F_PROBES_GT, 500), &b));
        assert!(filter_matches(&cmp(F_PROBES_LT, 501), &b));
        assert!(!filter_matches(&cmp(F_PROBES_LT, 500), &b));
    }

    #[test]
    fn can_upgrade_tracks_the_real_cost_curve() {
        let mut b = planet_facts();
        b.level = 3;
        b.upgrade_cost = upgrade_cost(3); // 900
        b.probes = 899;
        assert!(!filter_matches(&flag(F_CAN_UPGRADE), &b));
        b.probes = 900;
        assert!(filter_matches(&flag(F_CAN_UPGRADE), &b));
    }

    #[test]
    fn a_maxed_planet_can_never_upgrade() {
        let mut b = planet_facts();
        b.level = MAX_LEVEL;
        b.upgrade_cost = 0;
        b.probes = u64::MAX;
        assert!(!filter_matches(&flag(F_CAN_UPGRADE), &b));
        assert!(filter_matches(&flag(F_MAX_LEVEL), &b));
        assert!(!filter_matches(&flag(F_NOT_MAX_LEVEL), &b));
    }

    #[test]
    fn a_fat_affordable_base_is_still_a_noop_when_it_is_not_mine() {
        // The base subject lists every base in the world, unlike every other subject,
        // which lists only the caller's own. Without the `owner_rel` term in
        // `action_outcome`, this body would report `OUTCOME_CHANGE`, `run_command_slice`
        // would call `do_upgrade_base` on it, and the reducer's own ownership check would
        // refuse it — landing on the `refused > 0` warning meant for "the evaluator and
        // the reducer disagree", logged on every single run over an unclaimed base.
        let req = planet_req(A_UPGRADE_BASE_ONCE, 0, vec![]);
        let mut b = facts_for(&req, false, 0, 0);
        b.level = 3;
        b.upgrade_cost = 900;
        b.probes = 900; // affordable on its own terms
        b.owner_rel = OWNER_REL_MINE;
        assert_eq!(action_outcome(&req, &b), OUTCOME_CHANGE);
        b.owner_rel = OWNER_REL_NEUTRAL;
        assert_eq!(action_outcome(&req, &b), OUTCOME_NOOP);
        b.owner_rel = OWNER_REL_HOSTILE;
        assert_eq!(action_outcome(&req, &b), OUTCOME_NOOP);
    }

    #[test]
    fn automation_target_filters_need_automation_to_be_present() {
        let mut b = planet_facts();
        b.has_attack_auto = false;
        b.auto_target_tier = AUTO_TIER_UPPER;
        b.auto_threshold = 5_000;
        // With no automation row, nothing about its target or threshold holds.
        assert!(!filter_matches(&flag(F_AUTO_TARGETS_UPPER_TIER), &b));
        assert!(!filter_matches(&flag(F_AUTO_TARGETS_SAME_TIER), &b));
        assert!(!filter_matches(&cmp(F_AUTO_THRESHOLD_GT, 100), &b));
        assert!(!filter_matches(&cmp(F_AUTO_THRESHOLD_LT, 9_000), &b));
        b.has_attack_auto = true;
        assert!(filter_matches(&flag(F_AUTO_TARGETS_UPPER_TIER), &b));
        assert!(filter_matches(&cmp(F_AUTO_THRESHOLD_GT, 100), &b));
    }

    #[test]
    fn no_automation_means_neither_kind() {
        let mut b = planet_facts();
        assert!(filter_matches(&flag(F_NO_AUTOMATION), &b));
        b.has_upgrade_auto = true;
        assert!(!filter_matches(&flag(F_NO_AUTOMATION), &b));
        b.has_upgrade_auto = false;
        b.has_attack_auto = true;
        assert!(!filter_matches(&flag(F_NO_AUTOMATION), &b));
    }

    #[test]
    fn within_radius_uses_circular_distance() {
        let mut b = planet_facts();
        b.x = 3;
        b.y = 4;
        let at_origin = |d: i64| CommandFilter { op: F_WITHIN_RADIUS, values: vec![0, 0, d] };
        assert!(filter_matches(&at_origin(5), &b)); // exactly on the circle
        assert!(!filter_matches(&at_origin(4), &b));
        // The bounding box would wrongly include this one at d = 4.
        assert!(4 * 4 < 3 * 3 + 4 * 4);
        // Any operand is accepted, so none may overflow.
        assert!(filter_matches(&at_origin(4_000_000_000), &b));
        assert!(filter_matches(&at_origin(i64::MAX), &b));
        let far = CommandFilter { op: F_WITHIN_RADIUS, values: vec![i64::MIN, i64::MIN, 5] };
        assert!(!filter_matches(&far, &b));
    }

    #[test]
    fn all_filters_must_match() {
        let mut b = planet_facts();
        b.probes = 500;
        let fs = vec![cmp(F_PROBES_GT, 100), cmp(F_PROBES_LT, 400)];
        assert!(!all_filters_match(&fs, &b));
        b.probes = 300;
        assert!(all_filters_match(&fs, &b));
    }

    // ─── Command Center: request validation ───────────────────────────────

    #[test]
    fn a_plain_request_is_valid() {
        let req = planet_req(A_SET_UPGRADE_AUTO, 0, vec![cmp(F_PROBES_GT, 100)]);
        assert!(request_valid(&req, Identity::ZERO).is_ok());
    }

    #[test]
    fn filters_must_belong_to_the_subject() {
        // Levels are planet-only; a sun has no level.
        let req = CommandRequest {
            subject: SUBJECT_SUN,
            filters: vec![cmp(F_LEVEL_GT, 3)],
            action: A_CLEAR_RELAY,
            action_value: 0,
            target_id: 0,
            target_is_sun: false,
        };
        assert!(request_valid(&req, Identity::ZERO).is_err());
    }

    #[test]
    fn actions_must_belong_to_the_subject() {
        let req = CommandRequest {
            subject: SUBJECT_SUN,
            filters: vec![],
            action: A_SET_UPGRADE_AUTO,
            action_value: 0,
            target_id: 0,
            target_is_sun: false,
        };
        assert!(request_valid(&req, Identity::ZERO).is_err());
    }

    #[test]
    fn black_holes_take_no_action() {
        for action in [A_SET_UPGRADE_AUTO, A_CLEAR_RELAY, A_SEND_BLACK_HOLE, A_UPGRADE_ONCE] {
            assert!(!action_allows_subject(action, SUBJECT_BLACK_HOLE));
        }
    }

    #[test]
    fn every_conflicting_pair_is_rejected() {
        let pairs = [
            (F_HAS_UPGRADE_AUTO, F_NO_UPGRADE_AUTO),
            (F_HAS_ATTACK_AUTO, F_NO_ATTACK_AUTO),
            (F_NEAR_FRIENDLY_SUN, F_NOT_NEAR_FRIENDLY_SUN),
            (F_MAX_LEVEL, F_NOT_MAX_LEVEL),
            (F_MAX_LEVEL, F_CAN_UPGRADE),
            (F_NO_AUTOMATION, F_HAS_UPGRADE_AUTO),
            (F_NO_AUTOMATION, F_HAS_ATTACK_AUTO),
        ];
        for (a, b) in pairs {
            let req = planet_req(A_UPGRADE_ONCE, 0, vec![flag(a), flag(b)]);
            assert!(request_valid(&req, Identity::ZERO).is_err(), "{a} + {b} should conflict");
            // Order must not matter.
            let req = planet_req(A_UPGRADE_ONCE, 0, vec![flag(b), flag(a)]);
            assert!(request_valid(&req, Identity::ZERO).is_err(), "{b} + {a} should conflict");
        }
    }

    #[test]
    fn duplicate_filters_are_rejected() {
        let req = planet_req(A_UPGRADE_ONCE, 0, vec![cmp(F_PROBES_GT, 100), cmp(F_PROBES_GT, 200)]);
        assert!(request_valid(&req, Identity::ZERO).is_err());
    }

    #[test]
    fn a_range_with_nothing_between_it_is_rejected() {
        // > 100 and < 101 leaves no integer.
        let req = planet_req(A_UPGRADE_ONCE, 0, vec![cmp(F_PROBES_GT, 100), cmp(F_PROBES_LT, 101)]);
        assert!(request_valid(&req, Identity::ZERO).is_err());
        // Inverted bounds.
        let req = planet_req(A_UPGRADE_ONCE, 0, vec![cmp(F_PROBES_GT, 900), cmp(F_PROBES_LT, 400)]);
        assert!(request_valid(&req, Identity::ZERO).is_err());
        // One integer between them is enough.
        let req = planet_req(A_UPGRADE_ONCE, 0, vec![cmp(F_PROBES_GT, 100), cmp(F_PROBES_LT, 102)]);
        assert!(request_valid(&req, Identity::ZERO).is_ok());
    }

    #[test]
    fn automation_detail_filters_need_the_automation_filter() {
        let req = planet_req(A_UPGRADE_ONCE, 0, vec![flag(F_AUTO_TARGETS_UPPER_TIER)]);
        assert!(request_valid(&req, Identity::ZERO).is_err());
        let req = planet_req(
            A_UPGRADE_ONCE,
            0,
            vec![flag(F_HAS_ATTACK_AUTO), flag(F_AUTO_TARGETS_UPPER_TIER)],
        );
        assert!(request_valid(&req, Identity::ZERO).is_ok());
    }

    #[test]
    fn operand_arity_is_enforced() {
        let req = planet_req(A_UPGRADE_ONCE, 0, vec![CommandFilter { op: F_PROBES_GT, values: vec![] }]);
        assert!(request_valid(&req, Identity::ZERO).is_err());
        let req = planet_req(A_UPGRADE_ONCE, 0, vec![CommandFilter { op: F_MAX_LEVEL, values: vec![1] }]);
        assert!(request_valid(&req, Identity::ZERO).is_err());
        let req = planet_req(A_UPGRADE_ONCE, 0, vec![CommandFilter { op: F_WITHIN_RADIUS, values: vec![0, 0] }]);
        assert!(request_valid(&req, Identity::ZERO).is_err());
    }

    #[test]
    fn unknown_ops_are_rejected() {
        let req = planet_req(A_UPGRADE_ONCE, 0, vec![flag(200)]);
        assert!(request_valid(&req, Identity::ZERO).is_err());
        let req = planet_req(200, 0, vec![]);
        assert!(request_valid(&req, Identity::ZERO).is_err());
    }

    /// `select_on_map` is applied by the browser, but a preset stores whatever action the
    /// player picked, so the op has to survive `request_valid` on every subject — including
    /// black holes, whose only action it is. It used to travel as the client-side sentinel
    /// -1, which arrived here as 255 and took every preset holding it down with it.
    #[test]
    fn select_on_map_is_storable_on_every_subject() {
        for subject in [SUBJECT_PLANET, SUBJECT_SUN, SUBJECT_BLACK_HOLE] {
            let req = CommandRequest {
                subject,
                filters: vec![CommandFilter { op: F_WITHIN_RADIUS, values: vec![0, 0, 100] }],
                action: A_SELECT_ON_MAP,
                action_value: 0,
                target_id: 0,
                target_is_sun: false,
            };
            assert!(
                request_valid(&req, Identity::ZERO).is_ok(),
                "select_on_map should be valid for subject {subject}"
            );
            // Every match is selected, so nothing is ever reported as a no-op.
            assert_eq!(action_outcome(&req, &planet_facts()), OUTCOME_CHANGE);
        }
    }

    #[test]
    fn thresholds_clamp_to_the_automation_range() {
        for v in [0u32, 99, 10_001, u32::MAX] {
            let req = planet_req(A_RELAY_NEAREST_SUN, v, vec![]);
            assert!(request_valid(&req, Identity::ZERO).is_err(), "threshold {v} should be rejected");
        }
        for v in [
            TIERED_ATTACK_AUTOMATION_THRESHOLD_MIN,
            1_000,
            TIERED_ATTACK_AUTOMATION_THRESHOLD_MAX,
        ] {
            assert!(request_valid(&planet_req(A_RELAY_NEAREST_SUN, v, vec![]), Identity::ZERO).is_ok());
        }
    }

    #[test]
    fn percentages_clamp_to_one_through_a_hundred() {
        for v in [0u32, 101, u32::MAX] {
            assert!(request_valid(&planet_req(A_SEND_NEAREST_SUN, v, vec![]), Identity::ZERO).is_err());
        }
        for v in [1u32, 50, 100] {
            assert!(request_valid(&planet_req(A_SEND_NEAREST_SUN, v, vec![]), Identity::ZERO).is_ok());
        }
    }

    #[test]
    fn picked_target_actions_need_a_target() {
        let mut req = planet_req(A_SEND_PICKED_TARGET, 50, vec![]);
        assert!(request_valid(&req, Identity::ZERO).is_err());
        req.target_id = 42;
        assert!(request_valid(&req, Identity::ZERO).is_ok());

        // The sun-only variants reject a planet target.
        let mut req = CommandRequest {
            subject: SUBJECT_SUN,
            filters: vec![],
            action: A_SEND_PICKED_SUN,
            action_value: 50,
            target_id: 42,
            target_is_sun: false,
        };
        assert!(request_valid(&req, Identity::ZERO).is_err());
        req.target_is_sun = true;
        assert!(request_valid(&req, Identity::ZERO).is_ok());
    }

    #[test]
    fn too_many_filters_are_rejected() {
        let filters: Vec<CommandFilter> =
            (0..=COMMAND_MAX_FILTERS).map(|i| cmp(F_IN_GALAXY, i as i64)).collect();
        let req = planet_req(A_UPGRADE_ONCE, 0, filters);
        assert!(request_valid(&req, Identity::ZERO).is_err());
    }

    // ─── Command Center: action outcomes ──────────────────────────────────

    #[test]
    fn setting_auto_upgrade_is_a_noop_when_already_set() {
        let mut b = planet_facts();
        let req = planet_req(A_SET_UPGRADE_AUTO, 0, vec![]);
        assert_eq!(action_outcome(&req, &b), OUTCOME_CHANGE);
        b.has_upgrade_auto = true;
        assert_eq!(action_outcome(&req, &b), OUTCOME_NOOP);
    }

    #[test]
    fn setting_auto_upgrade_on_a_maxed_planet_is_a_noop() {
        // `reschedule_planet_automation` drops it as stale, so it would change nothing.
        let mut b = planet_facts();
        b.level = MAX_LEVEL;
        let req = planet_req(A_SET_UPGRADE_AUTO, 0, vec![]);
        assert_eq!(action_outcome(&req, &b), OUTCOME_NOOP);
    }

    #[test]
    fn upgrading_needs_the_probes_on_hand() {
        let mut b = planet_facts();
        b.level = 3;
        b.upgrade_cost = upgrade_cost(3); // 900
        b.probes = 899;
        let req = planet_req(A_UPGRADE_ONCE, 0, vec![]);
        assert_eq!(action_outcome(&req, &b), OUTCOME_NOOP);
        b.probes = 900;
        assert_eq!(action_outcome(&req, &b), OUTCOME_CHANGE);
    }

    #[test]
    fn a_send_under_the_conversion_floor_is_reported_as_skipped() {
        // 10% of 500 = 50, under SUPERPROBE_COST, so it would arrive as nothing.
        let req = planet_req(A_SEND_NEAREST_SUN, 10, vec![]);
        let mut b = facts_for(&req, false, 0, 0);
        b.nearest_target = 3;
        assert_eq!(action_outcome(&req, &b), OUTCOME_UNDER_FLOOR);
        // 20% of 500 = 100, exactly one super-probe.
        let req = planet_req(A_SEND_NEAREST_SUN, 20, vec![]);
        let mut b = facts_for(&req, false, 0, 0);
        b.nearest_target = 3;
        assert_eq!(action_outcome(&req, &b), OUTCOME_CHANGE);
    }

    #[test]
    fn a_send_with_no_reachable_target_is_a_noop_not_a_skip() {
        let req = planet_req(A_SEND_NEAREST_SUN, 100, vec![]);
        let mut b = facts_for(&req, false, 0, 0);
        b.nearest_target = 0;
        assert_eq!(action_outcome(&req, &b), OUTCOME_NOOP);
    }

    #[test]
    fn a_relay_that_already_points_there_is_a_noop() {
        let mut b = facts_for(&planet_req(A_RELAY_NEAREST_SUN, 1_000, vec![]), false, 0, 0);
        b.nearest_target = 9;
        b.has_attack_auto = true;
        b.auto_target_id = 9;
        b.auto_target_tier = AUTO_TIER_UPPER;
        b.auto_threshold = 1_000;
        let req = planet_req(A_RELAY_NEAREST_SUN, 1_000, vec![]);
        assert_eq!(action_outcome(&req, &b), OUTCOME_NOOP);
        // A different threshold is a real change.
        let req = planet_req(A_RELAY_NEAREST_SUN, 2_000, vec![]);
        assert_eq!(action_outcome(&req, &b), OUTCOME_CHANGE);
        // So is a different target.
        b.auto_target_id = 11;
        let req = planet_req(A_RELAY_NEAREST_SUN, 1_000, vec![]);
        assert_eq!(action_outcome(&req, &b), OUTCOME_CHANGE);
    }

    #[test]
    fn a_planet_relaying_into_a_base_is_never_confused_with_one_relaying_into_a_planet() {
        // The SOURCE planet (id 42) already relays into base #7. The player now picks an
        // unrelated PLANET that happens to carry the same number, 7 — base ids and planet
        // ids are independent auto-inc sequences, so this collision is not exotic. Before
        // `auto_target_tier` existed, `auto_targets_upper_tier` could only say "same" or
        // "upper", so the base-bound relay read as same-tier and this exact id collision
        // made "relay at picked target = planet 7" a false OUTCOME_NOOP — the panel would
        // report nothing changed while the relay stayed pointed at the base.
        let mut req = planet_req(A_RELAY_PICKED_TARGET, 1_000, vec![]);
        req.target_id = 7;
        req.target_is_sun = false;
        let mut b = facts_for(&req, false, 0, 0);
        b.id = 42;
        b.has_attack_auto = true;
        b.auto_target_id = 7;
        b.auto_target_tier = AUTO_TIER_BASE;
        b.auto_threshold = 1_000;
        assert_eq!(
            action_outcome(&req, &b),
            OUTCOME_CHANGE,
            "a base-bound relay must never read as already pointed at a same-numbered planet",
        );
    }

    #[test]
    fn payload_floors_rather_than_rounds() {
        assert_eq!(payload_for(50, 999), 499);
        assert_eq!(payload_for(1, 99), 0);
        assert_eq!(payload_for(100, 12_345), 12_345);
    }

    /// The toll/cost grid the trim tests sweep. Costs are the ones a launch can actually
    /// carry: a same-tier unit, an undiscounted conversion, and a discounted one.
    const TRIM_TOLLS: [u32; 5] = [0, 25, TEST_BORDER_TOLL_PCT, 97, 99];
    const TRIM_COSTS: [u32; 4] = [1, 7, 75, SUPERPROBE_COST];

    #[test]
    fn a_trim_costs_nothing_that_would_have_arrived() {
        for toll in TRIM_TOLLS {
            for cost in TRIM_COSTS {
                for probes in [1u64, 99, 100, 101, 1_234, 40_000] {
                    let arriving = apply_cross_galaxy_loss(probes, toll) / u64::from(cost);
                    match loss_free_payload(probes, cost, toll) {
                        Some(trimmed) => {
                            assert!(trimmed <= probes, "trim grew the payload at {probes}");
                            assert_eq!(
                                apply_cross_galaxy_loss(trimmed, toll) / u64::from(cost),
                                arriving,
                                "trimming {probes} at toll {toll} cost {cost} changed what arrives",
                            );
                            // Nothing smaller delivers it, which is what makes it the trim.
                            assert!(
                                trimmed == 1
                                    || apply_cross_galaxy_loss(trimmed - 1, toll) / u64::from(cost) < arriving,
                                "{trimmed} is not the smallest payload delivering {arriving}",
                            );
                        }
                        // The only reason to refuse is that nothing was going to arrive.
                        None => assert_eq!(arriving, 0),
                    }
                }
            }
        }
    }

    #[test]
    fn trimming_a_trimmed_payload_changes_nothing() {
        for toll in TRIM_TOLLS {
            for cost in TRIM_COSTS {
                for probes in [250u64, 1_000, 1_234, 9_999] {
                    let Some(once) = loss_free_payload(probes, cost, toll) else { continue };
                    assert_eq!(loss_free_payload(once, cost, toll), Some(once));
                }
            }
        }
    }

    #[test]
    fn inside_a_galaxy_a_trim_is_the_whole_conversions() {
        // The case the rule is named for: no toll, so the loss-free payloads are the
        // multiples of the conversion cost and the trim is a floor division.
        for cost in TRIM_COSTS {
            for probes in [1u64, 99, 100, 199, 1_234] {
                let c = u64::from(cost);
                assert_eq!(
                    loss_free_payload(probes, cost, 0),
                    (probes >= c).then(|| probes / c * c),
                );
            }
        }
        assert_eq!(loss_free_payload(1_999, SUPERPROBE_COST, 0), Some(1_900));
        assert_eq!(loss_free_payload(543, SUPERPROBE_COST, 0), Some(500));
    }

    #[test]
    fn a_payload_that_arrives_as_nothing_has_no_trim() {
        // Under the floor, and at a border nothing crosses at all.
        assert_eq!(loss_free_payload(99, SUPERPROBE_COST, 0), None);
        assert_eq!(loss_free_payload(999, SUPERPROBE_COST, TEST_BORDER_TOLL_PCT), None);
        assert_eq!(loss_free_payload(u64::MAX, SUPERPROBE_COST, 100), None);
        assert_eq!(payload_to_deliver(0, SUPERPROBE_COST, 0, u64::MAX), None);
        assert_eq!(payload_to_deliver(1, SUPERPROBE_COST, 100, u64::MAX), None);
        // `max` is the source's stockpile: a requirement it cannot pay is not a payload.
        assert_eq!(payload_to_deliver(2, SUPERPROBE_COST, 0, 150), None);
    }

    #[test]
    fn a_delivery_payload_is_the_smallest_one_that_delivers() {
        for toll in TRIM_TOLLS {
            for cost in TRIM_COSTS {
                for required in [1u64, 2, 3, 19, 137] {
                    let Some(probes) = payload_to_deliver(required, cost, toll, u64::MAX) else {
                        panic!("no payload delivers {required} at toll {toll} cost {cost}");
                    };
                    assert!(apply_cross_galaxy_loss(probes, toll) / u64::from(cost) >= required);
                    assert!(apply_cross_galaxy_loss(probes - 1, toll) / u64::from(cost) < required);
                    // And it is loss-free, which is what lets the capture mark stay on the
                    // dial unchanged next to the trim mark.
                    assert_eq!(loss_free_payload(probes, cost, toll), Some(probes));
                }
            }
        }
        // The floor is the smallest loss-free payload there is.
        for toll in TRIM_TOLLS {
            assert_eq!(
                payload_to_deliver(1, SUPERPROBE_COST, toll, u64::MAX),
                min_payload_for(SUPERPROBE_COST, toll).map(u64::from),
            );
        }
    }

    #[test]
    fn payload_does_not_overflow_on_a_huge_garrison() {
        // u64::MAX probes at 100% must not wrap through the multiply.
        assert_eq!(payload_for(100, u64::MAX), u64::MAX);
    }

    #[test]
    fn conversion_floors_match_the_tier_costs() {
        let floor = |kind| payload_floor(kind, 0, 0);
        assert_eq!(floor(LaunchKind::PlanetSun), Some(SUPERPROBE_COST));
        assert_eq!(floor(LaunchKind::SunBlackHole), Some(MEGAPROBE_COST));
        // Same-tier launches have no conversion, so one probe is enough.
        assert_eq!(floor(LaunchKind::PlanetPlanet), Some(1));
        assert_eq!(floor(LaunchKind::SunSun), Some(1));
    }

    #[test]
    fn a_picked_target_across_a_border_raises_every_floor_by_the_toll() {
        // The toll is taken before the conversion, so the two compound — the same number
        // `launch_swarm_at_sun` and `launch_swarm` gate on. At the anchor toll of 90% that
        // is tenfold.
        let anchor = TEST_BORDER_TOLL_PCT;
        assert_eq!(payload_floor(LaunchKind::PlanetSun, 0, anchor), Some(1_000));
        assert_eq!(payload_floor(LaunchKind::PlanetPlanet, 0, anchor), Some(10));
        assert_eq!(payload_floor(LaunchKind::SunSun, 0, anchor), Some(10));
        // A steeper toll costs proportionally more, and an unreachable one has no floor.
        assert_eq!(payload_floor(LaunchKind::PlanetSun, 0, 99), Some(10_000));
        assert_eq!(payload_floor(LaunchKind::PlanetSun, 0, 100), None);
        assert_eq!(payload_floor(LaunchKind::PlanetPlanet, 0, 100), None);
    }

    #[test]
    fn a_sun_send_floor_is_priced_at_the_source_s_own_conversion_cost() {
        // THE regression this whole unification exists for. `launch_swarm_at_sun_as`
        // prices its floor at the source's discounted cost, so the preview has to as
        // well, or it reports a launch the launcher would have accepted as skipped and
        // never attempts it. Both sides are spelled as the reducer's own expression
        // rather than as a number, so retuning a constant moves them together.
        for level in [0u32, 2, 50, MAX_UPGRADE_LEVEL] {
            for toll in [0u32, 50, TEST_BORDER_TOLL_PCT, 99, 100] {
                let launcher_floor =
                    min_payload_for(superprobe_cost_at_conversion(level), toll);
                assert_eq!(
                    payload_floor(LaunchKind::PlanetSun, level, toll),
                    launcher_floor,
                    "level {level}, toll {toll}",
                );
            }
        }
        // Not vacuous: the discount really does move the floor.
        assert!(
            payload_floor(LaunchKind::PlanetSun, MAX_UPGRADE_LEVEL, 0)
                < payload_floor(LaunchKind::PlanetSun, 0, 0)
        );
    }

    #[test]
    fn only_the_planet_to_sun_conversion_takes_the_discount() {
        // A sun launches super-probes it already holds and a black hole converts at the
        // flat MEGAPROBE_COST, so no Conversion level touches either.
        for kind in [LaunchKind::PlanetPlanet, LaunchKind::SunSun, LaunchKind::SunBlackHole] {
            assert_eq!(
                payload_floor(kind, MAX_UPGRADE_LEVEL, 0),
                payload_floor(kind, 0, 0),
                "{}",
                kind.name(),
            );
        }
    }

    #[test]
    fn a_discounted_send_is_not_reported_as_skipped() {
        // 15% of 500 is 75 probes. At Conversion 100 that is exactly one super-probe and
        // `launch_swarm_at_sun_as` accepts it; the panel used to call it "skipped below the
        // conversion floor" and never try.
        let req = planet_req(A_SEND_NEAREST_SUN, 15, vec![]);
        let mut b = facts_for(&req, true, MAX_UPGRADE_LEVEL, 0);
        b.nearest_target = 3;
        assert_eq!(action_outcome(&req, &b), OUTCOME_CHANGE);
        // The same planet with no discount arrives as nothing, and is skipped.
        let mut plain = facts_for(&req, false, 0, 0);
        plain.nearest_target = 3;
        assert_eq!(action_outcome(&req, &plain), OUTCOME_UNDER_FLOOR);
    }

    #[test]
    fn same_tier_unclaimed_sends_only_need_one_probe() {
        // Planet→planet and sun→sun stay in tier, so there is no conversion floor.
        for action in [A_SEND_NEAREST_NEUTRAL_PLANET, A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN] {
            let req = planet_req(action, 1, vec![]);
            let one = BodyFacts {
                probes: 100, nearest_target: 42, ..facts_for(&req, false, 0, 0)
            };
            assert_eq!(action_outcome(&req, &one), OUTCOME_CHANGE, "action {}", action);
            let none = BodyFacts {
                probes: 99, nearest_target: 42, ..facts_for(&req, false, 0, 0)
            };
            assert_eq!(action_outcome(&req, &none), OUTCOME_UNDER_FLOOR, "action {}", action);
        }
    }

    #[test]
    fn unclaimed_sends_are_accepted_and_cost_the_most() {
        // They were turned off until CPU gave them a price. The two planet-subject ones
        // validate as ordinary sends now; the sun one belongs to the sun subject and is
        // checked by `unclaimed_sends_belong_to_one_subject_each`.
        for action in [A_SEND_NEAREST_NEUTRAL_PLANET, A_SEND_NEAREST_NEUTRAL_SUN] {
            assert!(request_valid(&planet_req(action, 50, vec![]), Identity::ZERO).is_ok(), "action {}", action);
        }
        // Expansion is the dearest thing the panel does, by a wide margin.
        let send = action_cpu_cost(A_SEND_NEAREST_SUN);
        for action in [
            A_SEND_NEAREST_NEUTRAL_PLANET,
            A_SEND_NEAREST_NEUTRAL_SUN,
            A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN,
        ] {
            assert!(action_cpu_cost(action) > send * 4, "action {}", action);
        }
    }

    // ─── Command Center: attacking a chosen player ────────────────────────

    /// A stand-in identity for the target player. Any non-zero value works; the
    /// pure checks only care whether it is `Identity::ZERO`.
    fn some_player() -> Identity {
        Identity::from_byte_array([7u8; 32])
    }

    #[test]
    fn attacking_a_player_needs_a_player_named() {
        let req = planet_req(A_SEND_NEAREST_PLAYER_PLANET, 50, vec![]);
        // Without one there is nothing to aim at, so the request never runs.
        assert!(request_valid(&req, Identity::ZERO).is_err());
        assert!(request_valid(&req, some_player()).is_ok());
    }

    #[test]
    fn every_other_action_refuses_a_player() {
        // A stray identity on a request that never reads it would be silently ignored,
        // which is how a client bug becomes a command aimed somewhere nobody asked for.
        for action in [
            A_SET_UPGRADE_AUTO,
            A_SEND_NEAREST_NEUTRAL_PLANET,
            A_SEND_NEAREST_SUN,
        ] {
            let req = planet_req(action, 50, vec![]);
            assert!(request_valid(&req, some_player()).is_err(), "action {}", action);
            assert!(request_valid(&req, Identity::ZERO).is_ok(), "action {}", action);
        }
    }

    #[test]
    fn attacking_a_player_is_a_planet_to_planet_launch() {
        let req = planet_req(A_SEND_NEAREST_PLAYER_PLANET, 50, vec![]);
        // Same tier, so the payload floor is one probe, not one super-probe.
        assert!(matches!(request_launch_kind(&req), Some(LaunchKind::PlanetPlanet)));
        assert!(action_allows_subject(A_SEND_NEAREST_PLAYER_PLANET, SUBJECT_PLANET));
        assert!(!action_allows_subject(A_SEND_NEAREST_PLAYER_PLANET, SUBJECT_SUN));
        assert_eq!(nearest_target_kind(A_SEND_NEAREST_PLAYER_PLANET), TARGET_KIND_PLAYER_PLANET);
        // Resolved per body, so nothing is picked on the map.
        assert_eq!(action_target_requirement(A_SEND_NEAREST_PLAYER_PLANET), 0);
    }

    #[test]
    fn attacking_a_player_costs_the_hostile_price_even_before_the_target_is_known() {
        // Its own price already is the hostile one, so a named player who turns out to be
        // a clan ally (cheap per body) is the only way it costs less.
        assert_eq!(action_cpu_cost(A_SEND_NEAREST_PLAYER_PLANET), CPU_HOSTILE_TARGET_COST);
    }

    #[test]
    fn attacking_a_player_with_nothing_in_the_galaxy_is_a_no_op() {
        // The target holds nothing here, so the body has nowhere to aim. A no-op, not
        // an error, exactly like an unclaimed send in a fully claimed galaxy.
        let req = planet_req(A_SEND_NEAREST_PLAYER_PLANET, 50, vec![]);
        let b = BodyFacts { probes: 10_000, nearest_target: 0, ..facts_for(&req, false, 0, 0) };
        assert_eq!(action_outcome(&req, &b), OUTCOME_NOOP);
        let with_target = BodyFacts { nearest_target: 42, ..b };
        assert_eq!(action_outcome(&req, &with_target), OUTCOME_CHANGE);
    }

    #[test]
    fn a_body_never_resolves_to_itself() {
        // Choosing yourself makes your own planets the candidate set, and the closest
        // one to a planet is itself at distance 0. `launch_swarm` refuses that, so the
        // batch would count every body as changed and then quietly launch nothing.
        let items = vec![(1u64, 0, 0), (2u64, 40, 0)];
        let grid = BodyGrid::build(items.into_iter());
        assert_eq!(grid.nearest(0, 0), 1);
        assert_eq!(grid.nearest_excluding(0, 0, 1), 2);
    }

    #[test]
    fn excluding_a_body_still_finds_the_true_nearest() {
        // The excluded body must not drag the search to a stop early: 2 is closer than
        // 3, and skipping 1 has to keep expanding rather than settling for whatever the
        // first non-excluded ring held.
        let items = vec![(1u64, 0, 0), (2u64, 20, 0), (3u64, 100, 0)];
        let grid = BodyGrid::build(items.into_iter());
        assert_eq!(grid.nearest_excluding(0, 0, 1), 2);
        assert_eq!(grid.nearest_excluding(0, 0, 2), 1);
        // Excluding every candidate leaves nothing, which is the no-op case.
        let single = BodyGrid::build(vec![(9u64, 5, 5)].into_iter());
        assert_eq!(single.nearest_excluding(0, 0, 9), 0);
    }

    #[test]
    fn unclaimed_sends_belong_to_one_subject_each() {
        assert!(action_allows_subject(A_SEND_NEAREST_NEUTRAL_PLANET, SUBJECT_PLANET));
        assert!(action_allows_subject(A_SEND_NEAREST_NEUTRAL_SUN, SUBJECT_PLANET));
        assert!(!action_allows_subject(A_SEND_NEAREST_NEUTRAL_SUN, SUBJECT_SUN));
        assert!(action_allows_subject(A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN, SUBJECT_SUN));
        assert!(!action_allows_subject(A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN, SUBJECT_PLANET));
    }

    #[test]
    fn unclaimed_sends_take_a_percentage() {
        for action in [
            A_SEND_NEAREST_NEUTRAL_PLANET,
            A_SEND_NEAREST_NEUTRAL_SUN,
            A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN,
        ] {
            assert_eq!(
                action_value_range(action),
                Some((COMMAND_PERCENT_MIN, COMMAND_PERCENT_MAX)),
                "action {}",
                action
            );
            // No map pick: the target is resolved per body.
            assert_eq!(action_target_requirement(action), 0, "action {}", action);
        }
    }

    #[test]
    fn unclaimed_sends_name_the_candidate_set_they_need() {
        assert_eq!(nearest_target_kind(A_SEND_NEAREST_NEUTRAL_PLANET), TARGET_KIND_NEUTRAL_PLANET);
        assert_eq!(nearest_target_kind(A_SEND_NEAREST_NEUTRAL_SUN), TARGET_KIND_NEUTRAL_SUN);
        assert_eq!(nearest_target_kind(A_SEND_NEAREST_NEUTRAL_SUN_FROM_SUN), TARGET_KIND_NEUTRAL_SUN);
        // The pre-existing actions keep the sets they always used.
        assert_eq!(nearest_target_kind(A_SEND_NEAREST_SUN), TARGET_KIND_FRIENDLY_SUN);
        assert_eq!(nearest_target_kind(A_RELAY_BLACK_HOLE), TARGET_KIND_BLACK_HOLE);
        assert_eq!(nearest_target_kind(A_SET_UPGRADE_AUTO), TARGET_KIND_NONE);
    }

    #[test]
    fn tallies_accumulate_across_slices() {
        let mut total = CommandTally { matched: 5, changed: 3, skipped: 1, ..CommandTally::default() };
        total.add(CommandTally { matched: 2, changed: 2, skipped: 0, ..CommandTally::default() });
        assert_eq!(total, CommandTally { matched: 7, changed: 5, skipped: 1, ..CommandTally::default() });
    }

    // These used to assert the English sentence this function composed. It composes a
    // payload now, so they assert the payload, and the English they used to pin is
    // asserted in client/src/logDetail.test.ts by feeding these exact payloads through the
    // renderer. That is a wider check than before, not a narrower one: it covers what the
    // player actually reads, across the whole Rust-to-TypeScript boundary.
    //
    // \u{1} marks a structured payload, \u{1F} separates the fields.

    #[test]
    fn the_summary_mentions_skips_only_when_there_were_some() {
        let req = planet_req(A_SET_UPGRADE_AUTO, 0, vec![]);
        let clean = command_summary(&req, CommandTally { matched: 10, changed: 4, skipped: 0, ..CommandTally::default() }, false);
        assert_eq!(clean, "\u{1}log.command\u{1F}planet\u{1F}4\u{1F}10");

        let with_skips = command_summary(&req, CommandTally { matched: 10, changed: 4, skipped: 6, ..CommandTally::default() }, false);
        assert_eq!(
            with_skips,
            "\u{1}log.commandSkipped\u{1F}planet\u{1F}4\u{1F}10\u{1F}6"
        );
    }

    #[test]
    fn a_run_the_pool_stopped_says_so_with_or_without_skips() {
        let req = planet_req(A_SET_UPGRADE_AUTO, 0, vec![]);
        let clean = command_summary(&req, CommandTally { matched: 10, changed: 4, skipped: 0, ..CommandTally::default() }, true);
        assert_eq!(clean, "\u{1}log.commandOutOfCpu\u{1F}planet\u{1F}4\u{1F}10");
        let with_skips = command_summary(&req, CommandTally { matched: 10, changed: 4, skipped: 6, ..CommandTally::default() }, true);
        assert_eq!(with_skips, "\u{1}log.commandOutOfCpu\u{1F}planet\u{1F}4\u{1F}10\u{1F}6");
    }

    #[test]
    fn the_summary_names_the_subject() {
        // The subject travels as a name, not as a noun: choosing "planet" over "planets"
        // is the catalogue's job, in whichever language the reader has.
        let mut req = planet_req(A_SET_UPGRADE_AUTO, 0, vec![]);
        assert!(command_summary(&req, CommandTally::default(), false).contains("\u{1F}planet\u{1F}"));
        req.subject = SUBJECT_SUN;
        assert!(command_summary(&req, CommandTally::default(), false).contains("\u{1F}sun\u{1F}"));
        req.subject = SUBJECT_BLACK_HOLE;
        assert!(command_summary(&req, CommandTally::default(), false).contains("\u{1F}blackhole\u{1F}"));
    }

    #[test]
    fn the_summary_carries_the_counts_unrounded() {
        let req = planet_req(A_SET_UPGRADE_AUTO, 0, vec![]);
        let one = CommandTally { matched: 1, changed: 1, skipped: 0, ..CommandTally::default() };
        assert_eq!(command_summary(&req, one, false), "\u{1}log.command\u{1F}planet\u{1F}1\u{1F}1");
        let sun_req = CommandRequest { subject: SUBJECT_SUN, ..planet_req(A_CLEAR_RELAY, 0, vec![]) };
        assert_eq!(command_summary(&sun_req, one, false), "\u{1}log.command\u{1F}sun\u{1F}1\u{1F}1");
    }

    #[test]
    fn log_detail_survives_a_control_character_in_a_name() {
        // Usernames are validated for length and nothing else, so a name can contain the
        // separator. Stripped rather than escaped: a name is display text, and losing an
        // invisible character from it beats shifting every argument after it.
        let payload = log_detail("log.clanInvite", &["Cl\u{1F}an", "Ada"]);
        assert_eq!(payload, "\u{1}log.clanInvite\u{1F}Clan\u{1F}Ada");
        assert_eq!(payload.matches('\u{1F}').count(), 2);
    }

    // ─── log grouping ─────────────────────────────────────────────────────
    //
    // Many small swarms from one attacker at one planet used to write, and push, one row
    // each. These pin the decision that folds a repeat into the existing row instead.

    const NO_ACTOR: Identity = Identity::ZERO;

    fn attacker() -> Identity { Identity::from_byte_array([3; 32]) }

    fn grouped_row(log_id: u64, at_ms: u64) -> GameLog {
        GameLog {
            log_id,
            player_id: Identity::from_byte_array([1; 32]),
            log_type: LOG_TYPE_ATTACKED.to_string(),
            planet_x: 10,
            planet_y: -4,
            timestamp: Timestamp::from_micros_since_unix_epoch((at_ms * 1000) as i64),
            detail: log_detail("log.sentProbes", &["Slugcat", "5"]),
            actor: attacker(),
            event_count: 1,
        }
    }

    fn same_key() -> LogGroupKey<'static> {
        LogGroupKey { log_type: LOG_TYPE_ATTACKED, actor: attacker() }
    }

    #[test]
    fn a_repeat_attack_inside_the_window_merges() {
        let row = grouped_row(20, 1_000_000);
        assert!(should_merge(&row, &same_key(), 1_000_000 + LOG_GROUP_WINDOW_MS - 1, 19, LOG_GROUP_WINDOW_MS));
    }

    #[test]
    fn a_repeat_attack_does_not_merge_once_the_window_has_passed() {
        let row = grouped_row(20, 1_000_000);
        assert!(!should_merge(&row, &same_key(), 1_000_000 + LOG_GROUP_WINDOW_MS, 19, LOG_GROUP_WINDOW_MS));
    }

    #[test]
    fn a_row_the_player_has_seen_is_never_merged_into() {
        let row = grouped_row(20, 1_000_000);
        assert!(!should_merge(&row, &same_key(), 1_000_001, 20, LOG_GROUP_WINDOW_MS));
    }

    #[test]
    fn a_different_attacker_or_type_starts_its_own_row() {
        let row = grouped_row(20, 1_000_000);
        let now = 1_000_001;
        let other_actor = LogGroupKey { actor: Identity::from_byte_array([4; 32]), ..same_key() };
        let other_type = LogGroupKey { log_type: LOG_TYPE_SUPPORTED, ..same_key() };
        for key in [other_actor, other_type] {
            assert!(!should_merge(&row, &key, now, 0, LOG_GROUP_WINDOW_MS));
        }
    }

    #[test]
    fn one_attacker_at_several_bodies_merges_into_one_row() {
        // One-probe swarms at a different planet each time were a row and a push apiece.
        // The key carries no position, so a row elsewhere still matches.
        let row = GameLog { planet_x: 500, planet_y: 500, ..grouped_row(20, 1_000_000) };
        assert!(should_merge(&row, &same_key(), 1_000_001, 0, LOG_GROUP_WINDOW_MS));
    }

    #[test]
    fn a_row_without_an_actor_never_groups() {
        let row = GameLog { actor: NO_ACTOR, ..grouped_row(20, 1_000_000) };
        let key = LogGroupKey { actor: NO_ACTOR, ..same_key() };
        assert!(!should_merge(&row, &key, 1_000_001, 0, LOG_GROUP_WINDOW_MS));
    }

    #[test]
    fn merging_sums_the_count_and_keeps_the_name() {
        let old = log_detail("log.sentProbes", &["Slugcat", "5"]);
        let new = log_detail("log.sentProbes", &["Slugcat", "7"]);
        assert_eq!(merge_detail(&old, &new, 1), Some(log_detail("log.sentProbes", &["Slugcat", "12"])));
    }

    #[test]
    fn merging_refuses_a_different_message() {
        let old = log_detail("log.sentProbes", &["Slugcat", "5"]);
        assert_eq!(merge_detail(&old, &log_detail("log.sentProbes", &["Renamed", "5"]), 1), None);
        assert_eq!(merge_detail(&old, &log_detail("log.incoming", &["Slugcat", "5"]), 1), None);
        assert_eq!(merge_detail("Slugcat sent 5 probes", &old, 1), None);
        assert_eq!(merge_detail(&log_detail("log.sentProbes", &["Slugcat", "x"]), &old, 1), None);
    }

    #[test]
    fn only_attack_support_and_incoming_types_group() {
        for t in [
            LOG_TYPE_ATTACKED, LOG_TYPE_SUPPORTED, LOG_TYPE_INCOMING,
            LOG_TYPE_SUN_ATTACKED, LOG_TYPE_SUN_SUPPORTED, LOG_TYPE_SUN_INCOMING,
            LOG_TYPE_BH_ATTACKED, LOG_TYPE_BH_SUPPORTED, LOG_TYPE_BH_INCOMING,
            // Swarms lost to a pact; the other pact rows carry no actor.
            balance::LOG_TYPE_CLAN_NAP,
        ] {
            assert_eq!(log_group_sum_arg(t), Some(1), "{t}");
        }
        for t in [LOG_TYPE_CONQUERED, LOG_TYPE_LOST, LOG_TYPE_CLAN_INVITE, LOG_TYPE_COMMAND, LOG_TYPE_BASE_LOST] {
            assert_eq!(log_group_sum_arg(t), None, "{t}");
        }
    }

    // ─── ownership-flip log pairing ───────────────────────────────────────
    //
    // The regression this covers: a sun taken from another player told the new owner
    // "Conquered by super-probes from <the new owner's own name>" instead of naming the
    // player it was taken from. `flip_log_details` is the pure decision every combat site
    // now shares, so pinning it here covers all five body kinds at once.

    #[test]
    fn taking_a_sun_from_a_player_names_them_not_the_attacker() {
        let (conquered, lost) = flip_log_details(&SUN_FLIP_LOGS, Some("Bea"), "Ada");
        assert_eq!(conquered, log_detail("log.sunConqueredFrom", &["Bea"]));
        assert_eq!(lost, log_detail("log.sunLostTo", &["Ada"]));
    }

    #[test]
    fn taking_an_unowned_sun_names_no_one() {
        let (conquered, _lost) = flip_log_details(&SUN_FLIP_LOGS, None, "Ada");
        assert_eq!(conquered, log_detail("log.capturedNeutralSun", &[]));
    }

    #[test]
    fn each_body_kind_uses_its_own_log_types_and_keys() {
        assert_eq!(BASE_FLIP_LOGS.conquered_type, LOG_TYPE_CONQUERED);
        assert_eq!(BASE_FLIP_LOGS.lost_type, LOG_TYPE_LOST);
        assert_eq!(BASE_FLIP_LOGS.taken_from_key, "log.takenFrom");
        assert_eq!(BASE_FLIP_LOGS.neutral_key, "log.capturedBase");
        assert_eq!(BASE_FLIP_LOGS.lost_key, "log.lostTo");

        assert_eq!(PLANET_FLIP_LOGS.conquered_type, LOG_TYPE_CONQUERED);
        assert_eq!(PLANET_FLIP_LOGS.lost_type, LOG_TYPE_LOST);
        assert_eq!(PLANET_FLIP_LOGS.taken_from_key, "log.takenFrom");
        assert_eq!(PLANET_FLIP_LOGS.neutral_key, "log.capturedNeutralPlanet");
        assert_eq!(PLANET_FLIP_LOGS.lost_key, "log.lostTo");

        assert_eq!(SUN_FLIP_LOGS.conquered_type, LOG_TYPE_SUN_CONQUERED);
        assert_eq!(SUN_FLIP_LOGS.lost_type, LOG_TYPE_SUN_LOST);
        assert_eq!(SUN_FLIP_LOGS.taken_from_key, "log.sunConqueredFrom");
        assert_eq!(SUN_FLIP_LOGS.neutral_key, "log.capturedNeutralSun");
        assert_eq!(SUN_FLIP_LOGS.lost_key, "log.sunLostTo");

        assert_eq!(BLACK_HOLE_FLIP_LOGS.conquered_type, LOG_TYPE_BH_CONQUERED);
        assert_eq!(BLACK_HOLE_FLIP_LOGS.lost_type, LOG_TYPE_BH_LOST);
        assert_eq!(BLACK_HOLE_FLIP_LOGS.taken_from_key, "log.takenFrom");
        assert_eq!(BLACK_HOLE_FLIP_LOGS.neutral_key, "log.capturedNeutralBlackHole");
        assert_eq!(BLACK_HOLE_FLIP_LOGS.lost_key, "log.lostTo");
    }

    // ─── claimed-fraction tests ───────────────────────────────────────────

    /// Roughly what generation produces, and the shape the weights were chosen against.
    const A_GALAXY: (u64, u64, u64) = (7_250, 150, 1);

    /// `owned_fraction_of` over a full galaxy, given what is owned of each body.
    fn claimed(owned_planets: u64, owned_suns: u64, owned_holes: u64) -> f64 {
        let (planets, suns, holes) = A_GALAXY;
        owned_fraction_of(owned_planets, planets, owned_suns, suns, owned_holes, holes)
    }

    /// The share of a galaxy's bodies that falls inside the spawn ring. The ring is half the
    /// disk's AREA (`GALAXY_SPAWN_MIN_RADIUS_FRAC` is 1/√2) but density thins toward the rim,
    /// so it holds only about a fifth of them. `measure_the_rings_share_of_a_galaxy` replays
    /// generation and fails if this drifts from what the density field actually produces.
    const RING_BODY_SHARE: f64 = 0.213;

    /// The claimed fraction a galaxy reads when `share` of its SPAWN RING is owned and nothing
    /// else is. Spawns only ever land in the ring, so this — not the whole-disk figure — is the
    /// scale `GALAXY_OCCUPANCY_FULL` has to be set against. Never includes the black hole: it
    /// sits at the core, which no amount of ring crowding touches.
    fn ring_claimed(share: f64) -> f64 {
        let (planets, suns, holes) = A_GALAXY;
        let ring_planets = (planets as f64 * RING_BODY_SHARE * share) as u64;
        let ring_suns = (suns as f64 * RING_BODY_SHARE * share) as u64;
        owned_fraction_of(ring_planets, planets, ring_suns, suns, 0, holes)
    }

    #[test]
    fn a_galaxy_with_nothing_in_it_is_unclaimed() {
        assert_eq!(owned_fraction_of(0, 0, 0, 0, 0, 0), 0.0);
        assert_eq!(claimed(0, 0, 0), 0.0);
    }

    #[test]
    fn owning_everything_claims_the_whole_galaxy() {
        let (planets, suns, holes) = A_GALAXY;
        assert_eq!(claimed(planets, suns, holes), 1.0);
    }

    #[test]
    fn a_sun_counts_as_a_hundred_planets() {
        assert_eq!(claimed(0, 1, 0), claimed(100, 0, 0));
        assert_eq!(claimed(0, 3, 0), claimed(300, 0, 0));
    }

    #[test]
    fn a_black_hole_counts_as_a_hundred_thousand_planets() {
        // Same galaxy either way (200'000 planets and one hole), so the two fractions can
        // only match if the hole is worth exactly the 100'000 planets it is traded against.
        let hole = owned_fraction_of(0, 200_000, 0, 0, 1, 1);
        let planets = owned_fraction_of(100_000, 200_000, 0, 0, 0, 1);
        assert_eq!(hole, planets);
        // In a real galaxy that is more than everything else put together.
        let (planets, suns, _) = A_GALAXY;
        assert!(claimed(0, 0, 1) > claimed(planets, suns, 0));
    }

    #[test]
    fn planets_alone_barely_claim_a_galaxy() {
        // ~7'250 of ~122'250 weighted points. Sweeping every planet and taking no sun and
        // not the core leaves the border all but shut.
        let (planets, _, _) = A_GALAXY;
        let frac = claimed(planets, 0, 0);
        assert!((0.05..0.07).contains(&frac), "planets alone claim {frac}");
    }

    #[test]
    fn holding_only_the_black_hole_claims_most_of_a_galaxy() {
        // The concentration the spawn caps are set against: one body is most of a galaxy, so
        // the claimed fraction says far more about whether the core has fallen than about how
        // crowded the rim a newcomer lands on is.
        let frac = claimed(0, 0, 1);
        assert!((0.81..0.83).contains(&frac), "the black hole alone claims {frac}");
        // And it is the ONLY body that can dominate: everything else in a galaxy put together
        // stays under a fifth. Whoever holds the core holds the majority of the weight, which
        // is why "has this been won" reads the hole's owner rather than thresholding this.
        let (planets, suns, _) = A_GALAXY;
        assert!(claimed(planets, suns, 0) < 0.2, "everything but the core should stay minor");
    }

    #[test]
    fn a_fully_claimed_ring_is_a_few_percent_of_the_disk() {
        // Why the occupancy cap sits where it does. Every body a joining player could have
        // spawned on, taken, and the whole-disk fraction has still barely moved — the black
        // hole and the core's suns are most of the weight and none of them are in the ring.
        let frac = ring_claimed(1.0);
        assert!((0.03..0.05).contains(&frac), "a fully claimed ring reads {frac}");
        assert!(frac > GALAXY_OCCUPANCY_FULL, "a full ring must read as over capacity");
    }

    #[test]
    fn half_a_claimed_ring_is_the_occupancy_cap() {
        // The derivation of GALAXY_OCCUPANCY_FULL, kept executable so the constant cannot
        // drift into meaning nothing. At half the ring taken a galaxy is crowded enough that
        // newcomers should go elsewhere, and that is the fraction the cap is rounded to.
        let frac = ring_claimed(0.5);
        assert!(
            (frac - GALAXY_OCCUPANCY_FULL).abs() < 0.005,
            "half a claimed ring reads {frac}, but the cap is {GALAXY_OCCUPANCY_FULL}",
        );
    }

    #[test]
    fn the_prep_threshold_stays_below_the_occupancy_cap() {
        // The whole point of the prep threshold is to provision the next galaxy BEFORE the
        // current one stops taking spawns. Retuning either constant alone silently inverts
        // them, and nothing else in the suite would notice.
        assert!(
            GALAXY_PREP_THRESHOLD < GALAXY_OCCUPANCY_FULL,
            "prep {GALAXY_PREP_THRESHOLD} must stay under the cap {GALAXY_OCCUPANCY_FULL}",
        );
    }

    #[test]
    fn a_galaxy_of_planets_alone_is_still_a_plain_ratio() {
        // No suns and no black hole (a galaxy mid-generation): the weights collapse back to
        // counting planets, so nothing divides by a total that is not there.
        assert_eq!(owned_fraction_of(1, 4, 0, 0, 0, 0), 0.25);
        assert_eq!(owned_fraction_of(4, 4, 0, 0, 0, 0), 1.0);
        assert_eq!(owned_fraction_of(0, 4, 0, 0, 0, 0), 0.0);
    }

    /// What share of a galaxy's bodies the spawn ring actually holds, measured by replaying
    /// the real generation rules rather than inferred from the ring's area.
    ///
    /// The ring is half the disk's AREA by construction (`GALAXY_SPAWN_MIN_RADIUS_FRAC` is
    /// 1/√2, see its comment), but density falls off exponentially toward the rim, so it holds
    /// far fewer than half the bodies. `RING_BODY_SHARE` — and through it
    /// `GALAXY_OCCUPANCY_FULL` — is derived from this number, so this is the measurement that
    /// backs the constant. Ignored: it walks the whole disk once per seed.
    ///
    /// Run with `cargo test measure_the_rings_share -- --ignored --nocapture`. The figures go
    /// through the log crate (visible when a logger is active, no-op otherwise), but the
    /// assertion below is what actually holds the constant to what generation produces.
    #[test]
    #[ignore]
    fn measure_the_rings_share_of_a_galaxy() {
        let rmin = GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS as f64;
        let ring_min2 = (rmin * rmin) as i64;
        let sep2 = (SUN_MIN_SEPARATION as i64) * (SUN_MIN_SEPARATION as i64);
        let (mut disk_p, mut ring_p, mut disk_s, mut ring_s) = (0u64, 0u64, 0u64, 0u64);
        let seeds: Vec<u64> = (1..=8u64).map(|i| 0x9E37_79B9_7F4A_7C15u64.wrapping_mul(i)).collect();
        for &seed in &seeds {
            let arms = galaxy_arms(seed);
            // Suns are placed subject to SUN_MIN_SEPARATION against the ones already down, so
            // the walk has to follow generation's own order (y then x ascending) to thin them
            // the same way `process_galaxy_gen` does.
            let mut suns: Vec<(i32, i32)> = Vec::new();
            for ly in -GALAXY_RADIUS..=GALAXY_RADIUS {
                for lx in -GALAXY_RADIUS..=GALAXY_RADIUS {
                    if lx == 0 && ly == 0 { continue; } // reserved for the black hole
                    let density = galaxy_density(lx, ly, seed, arms);
                    if density <= 0.0 { continue; }
                    let in_ring = (lx as i64) * (lx as i64) + (ly as i64) * (ly as i64) >= ring_min2;
                    // `&&` short-circuits, so the separation scan only runs on sun candidates.
                    if galaxy_spawns_sun(lx, ly, seed, density)
                        && !suns.iter().any(|&(sx, sy)| {
                            let (dx, dy) = ((sx - lx) as i64, (sy - ly) as i64);
                            dx * dx + dy * dy < sep2
                        })
                    {
                        suns.push((lx, ly));
                        disk_s += 1;
                        if in_ring { ring_s += 1; }
                    } else if position_hash(lx, ly, seed) < density {
                        disk_p += 1;
                        if in_ring { ring_p += 1; }
                    }
                }
            }
        }
        let n = seeds.len() as f64;
        let share = (ring_p + ring_s) as f64 / (disk_p + disk_s) as f64;
        // Via the log crate and a built string: `spacetime build` rejects the print macros
        // anywhere in the module, test code included. Same shape as `print_example_map`.
        use std::fmt::Write;
        let mut out = String::new();
        writeln!(
            out,
            "per galaxy: {:.0} planets ({:.0} in ring), {:.0} suns ({:.0} in ring)",
            disk_p as f64 / n, ring_p as f64 / n, disk_s as f64 / n, ring_s as f64 / n,
        ).unwrap();
        writeln!(
            out,
            "ring holds {:.1}% of all bodies (RING_BODY_SHARE is {RING_BODY_SHARE})",
            share * 100.0,
        ).unwrap();
        log::info!("{}", out);
        // Not an assertion on the exact figure — generation is seeded and the fixture is
        // deliberately round. This only catches the constant drifting far from reality.
        assert!(
            (share - RING_BODY_SHARE).abs() < 0.03,
            "RING_BODY_SHARE is {RING_BODY_SHARE} but generation puts {share:.3} in the ring",
        );
    }

    // ─── border toll tests ────────────────────────────────────────────────

    #[test]
    fn a_galaxy_in_its_grace_period_is_unreachable() {
        assert_eq!(galaxy_border_toll(0), 100);
        assert_eq!(galaxy_border_toll(GALAXY_GRACE_PERIOD_MS - 1), 100);
    }

    #[test]
    fn the_toll_is_still_a_hundred_the_instant_grace_lifts() {
        assert_eq!(galaxy_border_toll(GALAXY_GRACE_PERIOD_MS), 100);
    }

    #[test]
    fn the_toll_falls_by_the_decay_rate_each_day_after_grace() {
        assert_eq!(galaxy_border_toll(GALAXY_GRACE_PERIOD_MS + DAY_MS), 90);
        assert_eq!(galaxy_border_toll(GALAXY_GRACE_PERIOD_MS + 3 * DAY_MS), 70);
        assert_eq!(galaxy_border_toll(GALAXY_GRACE_PERIOD_MS + 5 * DAY_MS), 50);
    }

    #[test]
    fn the_toll_reaches_zero_ten_days_after_grace_and_stays_there() {
        assert_eq!(galaxy_border_toll(GALAXY_GRACE_PERIOD_MS + 10 * DAY_MS), 0);
        assert_eq!(galaxy_border_toll(GALAXY_GRACE_PERIOD_MS + 20 * DAY_MS), 0);
        assert_eq!(galaxy_border_toll(u64::MAX), 0);
    }

    #[test]
    fn the_border_opens_the_moment_grace_is_over() {
        // 100 means closed, so the decay rounds up: any time past grace must already read
        // below it. Truncating instead held a galaxy at 100 for a tenth of a day after its
        // countdown had run out, with the label stuck on "1m".
        assert_eq!(galaxy_border_toll(GALAXY_GRACE_PERIOD_MS + 1), 99);
        assert!(galaxy_border_toll(GALAXY_GRACE_PERIOD_MS + 60_000) < UNREACHABLE_LOSS_PCT);
        assert!(!accepts_spawns(next_border_toll(GALAXY_GRACE_PERIOD_MS + 1, UNREACHABLE_LOSS_PCT)));
        // A full tenth of a day in, exactly one point has fallen.
        assert_eq!(galaxy_border_toll(GALAXY_GRACE_PERIOD_MS + DAY_MS / 10), 99);
        assert_eq!(galaxy_border_toll(GALAXY_GRACE_PERIOD_MS + DAY_MS / 10 + 1), 98);
    }

    #[test]
    fn the_toll_never_rises_as_a_galaxy_ages() {
        let mut previous = 100;
        for hours in 0..(13 * 24) {
            let pct = galaxy_border_toll(GALAXY_GRACE_PERIOD_MS + hours * 3_600_000);
            assert!(pct <= previous, "toll rose at grace + {hours}h");
            previous = pct;
        }
    }

    // ── The clamp that gives the world its second kind of galaxy ──────────────
    //
    // `galaxy_border_toll` above is only the CEILING. A galaxy created open
    // (`GalaxyKind::Open`) is born at 0 and must stay there for life, which is what lets
    // `Galaxy.cross_loss_pct` say by itself which of the two kinds a galaxy is, with no
    // second column to keep in step.

    #[test]
    fn a_galaxy_created_without_a_shield_is_never_given_one() {
        // A refresh that recomputed straight from age would hand the open galaxy a full
        // shield on the very next tick — it is younger than the grace period for its first
        // three days — and the world would have nothing to attack after all.
        for age in [
            0,
            GALAXY_GRACE_PERIOD_MS - 1,
            GALAXY_GRACE_PERIOD_MS,
            BORDER_TOLL_OPEN_MS,
            BLACK_HOLE_INSTABILITY_MS,
            u64::MAX,
        ] {
            assert_eq!(next_border_toll(age, 0), 0, "an open galaxy paid a toll at {age} ms");
        }
    }

    #[test]
    fn an_ordinary_galaxy_keeps_the_toll_curve_it_always_had() {
        // The clamp written the wrong way round (max instead of min) would un-shield every
        // galaxy in the live world on deploy, which is the most expensive mistake available
        // here. Same anchors as the tests above, through the writers' entry point.
        assert_eq!(next_border_toll(0, UNREACHABLE_LOSS_PCT), 100);
        assert_eq!(next_border_toll(GALAXY_GRACE_PERIOD_MS, UNREACHABLE_LOSS_PCT), 100);
        assert_eq!(next_border_toll(GALAXY_GRACE_PERIOD_MS + DAY_MS, UNREACHABLE_LOSS_PCT), 90);
        assert_eq!(next_border_toll(GALAXY_GRACE_PERIOD_MS + 5 * DAY_MS, 50), 50);
        assert_eq!(next_border_toll(BORDER_TOLL_OPEN_MS, UNREACHABLE_LOSS_PCT), 0);
    }

    #[test]
    fn an_open_galaxy_turns_unstable_on_the_same_clock_as_any_other() {
        // "No shield" must not be read as "no clock". The instability countdown runs off
        // `created_at` and knows nothing about the toll, so an open galaxy dies on schedule
        // like everything else; an implementation that exempted it would leave the world
        // accumulating immortal galaxies.
        assert!(black_hole_is_unstable(BLACK_HOLE_INSTABILITY_MS));
        assert!(!black_hole_is_unstable(BLACK_HOLE_INSTABILITY_MS - 1));
        assert_eq!(next_border_toll(BLACK_HOLE_INSTABILITY_MS, 0), 0);
    }

    // ── Unstable black holes ──────────────────────────────────────────────────
    //
    // A galaxy's only other end. `BLACK_HOLE_INSTABILITY_MS` after it was created its black
    // hole starts eating its own garrison on an accelerating curve, and reaching 0 removes
    // the galaxy paying nobody. The curve is a pure function so it can be pinned here; the
    // consumption pass and the removal itself are covered end-to-end in
    // client/tests/black-hole-instability.spec.ts, which is the only place a
    // `ReducerContext` exists.

    const HOUR_MS: u64 = 3_600_000;

    #[test]
    fn black_hole_instability_starts_after_the_toll_is_gone() {
        // The whole premise of the countdown: the black hole's label shows the falling toll,
        // then the wait for instability, then the wait for the collapse. Overlap those and
        // one spot has two things to say. Retuning either leaf must land here.
        assert!(
            BLACK_HOLE_INSTABILITY_MS > BORDER_TOLL_OPEN_MS,
            "instability at {BLACK_HOLE_INSTABILITY_MS} ms would arrive before the toll \
             reaches 0 at {BORDER_TOLL_OPEN_MS} ms",
        );
        assert_eq!(galaxy_border_toll(BORDER_TOLL_OPEN_MS), 0);
    }

    #[test]
    fn nothing_is_consumed_before_the_galaxy_turns_unstable() {
        assert!(!black_hole_is_unstable(0));
        assert!(!black_hole_is_unstable(BLACK_HOLE_INSTABILITY_MS - 1));
        assert!(black_hole_is_unstable(BLACK_HOLE_INSTABILITY_MS));
        assert!(black_hole_is_unstable(BLACK_HOLE_INSTABILITY_MS + DAY_MS));
    }

    #[test]
    fn consumption_starts_at_the_authored_rate_and_doubles() {
        assert_eq!(
            megaprobe_consumption_rate_per_day(0),
            BLACK_HOLE_CONSUMPTION_START_PER_DAY,
        );
        // Exactly a power of two at every whole doubling, whatever the interpolation does in
        // between. 20 doublings is a million times the starting rate.
        for n in 0..20u64 {
            assert_eq!(
                megaprobe_consumption_rate_per_day(n * BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS),
                BLACK_HOLE_CONSUMPTION_START_PER_DAY << n,
                "the rate is off at doubling {n}",
            );
        }
    }

    #[test]
    fn the_consumption_rate_never_falls() {
        let mut previous = 0;
        for hour in 0..=BLACK_HOLE_CONSUMPTION_MAX_HOURS {
            let scaled = megaprobe_consumption_rate_scaled(hour);
            assert!(scaled >= previous, "the rate fell at hour {hour}");
            previous = scaled;
        }
    }

    /// The closed form in `megaprobes_consumed_by` is a geometric series standing in for an
    /// hour-by-hour sum of the rate. Nothing else proves the two agree, and getting the
    /// division order wrong in the closed form truncates twice and reads low every hour.
    #[test]
    fn the_consumption_curve_matches_an_hour_by_hour_sum() {
        let mut running = 0u64;
        for hour in 0..=BLACK_HOLE_CONSUMPTION_MAX_HOURS {
            assert_eq!(
                megaprobes_consumed_by(hour * HOUR_MS),
                running / (24 * RATE_SCALE),
                "the closed form disagrees with the sum at hour {hour}",
            );
            running += megaprobe_consumption_rate_scaled(hour);
        }
    }

    #[test]
    fn the_consumption_total_starts_at_zero_and_never_falls() {
        assert_eq!(megaprobes_consumed_by(0), 0);
        let mut previous = 0;
        for hour in 0..=BLACK_HOLE_CONSUMPTION_MAX_HOURS {
            let total = megaprobes_consumed_by(hour * HOUR_MS);
            assert!(total >= previous, "the total fell at hour {hour}");
            previous = total;
        }
    }

    /// Past the clamp the curve reports more than any garrison could be, and the shifts do
    /// not overflow on a galaxy older than the server. The upper bound matters as much as the
    /// lower one: every intermediate has to stay inside the 2^53 the TypeScript mirror holds
    /// exactly, or the client's countdown drifts from the server's figure.
    #[test]
    fn the_consumption_curve_saturates_rather_than_overflowing() {
        let at_cap = megaprobes_consumed_by(BLACK_HOLE_CONSUMPTION_MAX_HOURS * HOUR_MS);
        assert!(at_cap > u32::MAX as u64, "the clamp leaves {at_cap}, under a full garrison");
        assert!(at_cap < 1u64 << 53, "the clamp leaves {at_cap}, past what the client can hold");
        // A century, a millennium, and the end of time all read the same.
        for ms in [1000u64 * 365 * DAY_MS, u64::MAX / 2, u64::MAX] {
            assert_eq!(megaprobes_consumed_by(ms), at_cap);
        }
        assert_eq!(
            megaprobe_consumption_rate_scaled(u64::MAX),
            megaprobe_consumption_rate_scaled(BLACK_HOLE_CONSUMPTION_MAX_HOURS),
        );
    }

    #[test]
    fn a_spent_garrison_has_no_time_left() {
        assert_eq!(ms_until_black_hole_collapse(0, 0, 0), 0);
        // The common case, and the reason an unclaimed galaxy dies at exactly
        // BLACK_HOLE_INSTABILITY_DAYS: a black hole nobody ever garrisoned is already at 0.
        assert_eq!(ms_until_black_hole_collapse(0, 0, DAY_MS), 0);
    }

    /// The countdown has to name the moment the curve actually empties the garrison, or the
    /// label counts down to a collapse that happens somewhere else.
    ///
    /// The deadline is the FIRST hour whose cumulative empties the garrison, which is exactly
    /// the tick `consume_unstable_black_holes` acts on. One hour earlier and the countdown
    /// would read zero while the garrison still stood.
    #[test]
    fn the_countdown_names_the_hour_the_garrison_runs_out() {
        for garrison in [1u64, 5, 100, 1_000, 25_000, 1_000_000, u64::from(u32::MAX), 5_000_000_000] {
            for consumed in [0u64, 1, 500] {
                for ms_unstable in [0u64, HOUR_MS, DAY_MS, 5 * DAY_MS] {
                    let target = consumed + garrison;
                    if megaprobes_consumed_by(ms_unstable) >= target {
                        continue; // already spent, covered above
                    }
                    let left = ms_until_black_hole_collapse(consumed, garrison, ms_unstable);
                    let deadline = ms_unstable + left;
                    assert_eq!(deadline % HOUR_MS, 0, "the deadline is not an hour boundary");
                    assert!(
                        megaprobes_consumed_by(deadline) >= target,
                        "garrison {garrison} still stands at the deadline",
                    );
                    assert!(
                        megaprobes_consumed_by(deadline - HOUR_MS) < target,
                        "garrison {garrison} was already gone an hour before the deadline",
                    );
                }
            }
        }
    }

    /// A garrison that is larger, or has had less eaten out of it, always buys at least as
    /// much time. Cheap to state and it catches a sign slip in the interpolation that the
    /// bracketing test above would let through.
    #[test]
    fn a_bigger_garrison_never_buys_less_time() {
        let mut previous = 0;
        for garrison in [1u64, 2, 10, 100, 1_000, 10_000, 100_000, 1_000_000] {
            let left = ms_until_black_hole_collapse(0, garrison, 0);
            assert!(left >= previous, "garrison {garrison} bought less time than a smaller one");
            previous = left;
        }
        // And the collapse threshold's own stockpile, the figure the wiki quotes: banking
        // exactly what a rewarded collapse needs and then stopping buys about nine days.
        let banked = ms_until_black_hole_collapse(0, u64::from(BLACK_HOLE_COLLAPSE_THRESHOLD), 0);
        assert!(
            (8 * DAY_MS..=11 * DAY_MS).contains(&banked),
            "a collapse-ready stockpile buys {} days, not about nine",
            banked / DAY_MS,
        );
    }

    /// The owner hears about instability once, not on every tick of the eighteen hours before
    /// the curve owes its first whole megaprobe. `MAX_LOGS_PER_PLAYER` is 50, so a row written
    /// every 30 s would evict everything else the player had.
    #[test]
    fn the_unstable_warning_fires_exactly_once() {
        // Replay what `consume_unstable_black_holes` stores, tick by tick, over the first
        // fortnight of instability at the interval the maintenance loop actually runs at.
        let mut consumed = 0u64;
        let mut warnings = 0u32;
        let ticks = 14 * DAY_MS / GALAXY_MAINTENANCE_INTERVAL_MS;
        for tick in 0..ticks {
            let owed = megaprobes_consumed_by(tick * GALAXY_MAINTENANCE_INTERVAL_MS);
            if should_warn_unstable(consumed, owed) {
                warnings += 1;
            }
            consumed = owed;
        }
        assert_eq!(warnings, 1, "the owner was warned {warnings} times, not once");
        // And never before a megaprobe has actually gone.
        assert!(!should_warn_unstable(0, 0));
        assert!(should_warn_unstable(0, 1));
        assert!(!should_warn_unstable(1, 2));
    }

    /// `consume_unstable_black_holes` runs every GALAXY_MAINTENANCE_INTERVAL_MS, but
    /// `megaprobes_consumed_by` moves only on whole hours, so almost every tick owes nothing
    /// and must leave the row alone. `black_hole` is the one body table every client holds
    /// unfiltered, so a row written back unchanged is a broadcast to all of them and a
    /// commitlog entry for a value nobody changed.
    ///
    /// Replays the same fortnight `the_unstable_warning_fires_exactly_once` does, counting the
    /// ticks that reach the update instead of the ones that warn.
    #[test]
    fn an_unstable_black_hole_is_written_hourly_not_every_tick() {
        let ticks = 14 * DAY_MS / GALAXY_MAINTENANCE_INTERVAL_MS;
        // Two a minute for a fortnight. Before the guard, every one of these wrote.
        assert_eq!(ticks, 40_320);

        let mut consumed = 0u64;
        let mut writes = 0u64;
        for tick in 0..ticks {
            let owed = megaprobes_consumed_by(tick * GALAXY_MAINTENANCE_INTERVAL_MS);
            // The same delta `consume_unstable_black_holes` gates its write on. `consumed`
            // advances only when the write happens, exactly as the stored row does.
            if black_hole_consumption_delta(consumed, owed) != 0 {
                writes += 1;
                consumed = owed;
            }
        }

        // The curve is quantized to the hour, so a fortnight cannot move it more often than
        // there are hours in one — and it stops moving at BLACK_HOLE_CONSUMPTION_MAX_HOURS.
        let hours = 14 * 24;
        assert!(
            writes <= hours,
            "wrote {writes} times across {hours} hours of instability",
        );
        // The reduction itself, stated as a property rather than a fixed number: whatever the
        // curve is retuned to, a 30 s loop over an hourly figure must not write per tick.
        assert!(
            writes * 100 < ticks,
            "{writes} writes against {ticks} ticks is not the reduction this guard exists for",
        );
    }

    /// The two figures the design rests on, and the reason
    /// `BLACK_HOLE_CONSUMPTION_DOUBLING_HOURS` is 24 rather than anything else.
    ///
    /// Loose bounds on purpose. The planet count is an expectation over the generation
    /// density field, not a constant, so the point is not the exact day but that retuning the
    /// doubling period cannot quietly turn a month-long galaxy into a year-long one.
    #[test]
    fn a_galaxy_lives_about_a_month_however_well_it_is_held() {
        let died_at_day = full_disk_lifetime_days();
        assert!(
            (25..=40).contains(&died_at_day),
            "a perfectly held galaxy lives {died_at_day} days, not about a month",
        );
        // It has to outlive an ungarrisoned one, or holding a galaxy would buy nothing.
        assert!(died_at_day > balance::BLACK_HOLE_INSTABILITY_DAYS);

        // And the reward stays reachable: a full disk has to be able to bank far more than the
        // collapse threshold before the curve outruns it, or no galaxy could ever be won on
        // purpose. Same simulation, watching the peak rather than the fall.
        let probes_per_megaprobe = SUPERPROBE_COST as u64 * MEGAPROBE_COST as u64;
        let supply_per_hour = balance::GALAXY_DISK_PLANET_ESTIMATE as u64
            * production_per_tick(MAX_LEVEL) as u64
            * (DAY_MS / PROBE_PRODUCTION_INTERVAL_MS)
            / probes_per_megaprobe
            / 24;
        let mut garrison = 0u64;
        let mut peak = 0u64;
        for hour in 0..BLACK_HOLE_CONSUMPTION_MAX_HOURS {
            garrison += supply_per_hour;
            let eaten = megaprobes_consumed_by((hour + 1) * HOUR_MS)
                - megaprobes_consumed_by(hour * HOUR_MS);
            if eaten > garrison {
                break;
            }
            garrison -= eaten;
            peak = peak.max(garrison);
        }
        assert!(
            peak > BLACK_HOLE_COLLAPSE_THRESHOLD as u64 * 10,
            "a perfectly held galaxy peaks at {peak} megaprobes, too near the collapse gate",
        );
    }

    /// Garrisons the countdown section of the fixture quotes a deadline for. Illustrative
    /// sample points, powers of ten around the collapse threshold, not authored balance.
    const COUNTDOWN_SAMPLE_GARRISONS: [u64; 7] = [1, 10, 100, 1_000, 10_000, 100_000, 1_000_000];

    /// The wiki's consumption table AND the countdown the client renders, so neither the prose
    /// nor the label can drift from the curve. Same job as `border_toll_fixture_is_current`;
    /// the TypeScript side reads both sections back in `blackHoleInstability.parity.test.ts`.
    ///
    /// Two sections rather than one flat array because two functions are mirrored client-side
    /// and each needs its own axis: the consumption table is keyed on how long a black hole has
    /// been unstable, the countdown on how large a garrison is. `fullDiskLifetimeDays` sits
    /// beside them because the wiki quotes it and the client recomputes it, so the two copies
    /// of that simulation need pinning like everything else here.
    #[test]
    fn black_hole_instability_fixture_is_current() {
        let consumption: Vec<String> = BLACK_HOLE_INSTABILITY_WIKI_DAYS
            .iter()
            .map(|days| {
                let hours = *days as u64 * 24;
                format!(
                    "    {{\"daysUnstable\":{},\"ratePerDay\":{},\"consumedTotal\":{}}}",
                    days,
                    megaprobe_consumption_rate_per_day(hours),
                    megaprobes_consumed_by(hours * HOUR_MS),
                )
            })
            .collect();
        let countdown: Vec<String> = COUNTDOWN_SAMPLE_GARRISONS
            .iter()
            .map(|garrison| {
                format!(
                    "    {{\"garrison\":{},\"hoursLeft\":{}}}",
                    garrison,
                    ms_until_black_hole_collapse(0, *garrison, 0) / HOUR_MS,
                )
            })
            .collect();
        check_fixture(
            "black-hole-instability.json",
            format!(
                "{{\n  \"fullDiskLifetimeDays\": {},\n  \"consumption\": [\n{}\n  ],\n  \"countdown\": [\n{}\n  ]\n}}\n",
                full_disk_lifetime_days(),
                consumption.join(",\n"),
                countdown.join(",\n"),
            ),
        );
    }

    #[test]
    fn intra_galaxy_launch_is_untouched() {
        for n in [1u64, 2, 99, 1_000, u64::from(u32::MAX), u64::MAX] {
            assert_eq!(apply_cross_galaxy_loss(n, 0), n);
        }
    }

    #[test]
    fn a_launch_keeps_what_the_toll_leaves() {
        assert_eq!(apply_cross_galaxy_loss(1_000, 90), 100);
        assert_eq!(apply_cross_galaxy_loss(100, 90), 10);
        assert_eq!(apply_cross_galaxy_loss(20, 90), 2);
        assert_eq!(apply_cross_galaxy_loss(1_000, 50), 500);
        assert_eq!(apply_cross_galaxy_loss(1_000, 99), 10);
    }

    #[test]
    fn cross_galaxy_loss_floors() {
        assert_eq!(apply_cross_galaxy_loss(999, 90), 99);
        assert_eq!(apply_cross_galaxy_loss(19, 90), 1);
        assert_eq!(apply_cross_galaxy_loss(10, 90), 1);
    }

    #[test]
    fn nothing_survives_an_unreachable_border() {
        // No payload gets through, and there is no floor to name for one.
        for n in [1u64, 1_000, u64::MAX] {
            assert_eq!(apply_cross_galaxy_loss(n, 100), 0);
        }
        assert_eq!(min_payload_for(1, 100), None);
        assert_eq!(min_payload_for(MEGAPROBE_COST, 100), None);
    }

    #[test]
    fn a_swarm_under_the_same_tier_floor_is_destroyed_outright() {
        // The toll used to be floored at 1, which made it optional: one unit sent at a
        // time arrived intact, so a sun→sun relay firing at SUN_ATTACK_AUTO_THRESHOLD
        // ferried a whole empire across a border for free. The launch paths gate on
        // `min_payload_for` so nobody can actually pay for one of these.
        for n in [1u64, 3, 9] {
            assert_eq!(apply_cross_galaxy_loss(n, 90), 0);
        }
        assert_eq!(min_payload_for(1, 90), Some(10));
    }

    #[test]
    fn the_floor_delivers_a_unit_at_every_crossable_toll() {
        // The whole point of `min_payload_for`: paying it must never arrive as zero. Every
        // toll the curve can produce short of unreachable, against every unit cost that
        // matters.
        for toll in 0..=99u32 {
            for cost in [1u32, SUPERPROBE_COST, MEGAPROBE_COST] {
                let floor = min_payload_for(cost, toll).expect("crossable");
                assert!(
                    apply_cross_galaxy_loss(u64::from(floor), toll) / u64::from(cost) >= 1,
                    "toll {toll}, cost {cost}, floor {floor}",
                );
            }
        }
    }

    #[test]
    fn cross_galaxy_loss_does_not_overflow() {
        // probe_count * 100 exceeds u64 past ~1.8e17, so the math runs in u128.
        assert_eq!(apply_cross_galaxy_loss(u64::MAX, 90), u64::MAX / 10);
        assert_eq!(apply_cross_galaxy_loss(2_000_000_000, 90), 200_000_000);
        assert_eq!(apply_cross_galaxy_loss(u64::MAX, 1), (u128::from(u64::MAX) * 99 / 100) as u64);
    }

    // ─── Tech-tree redesign: cap, costs, base techs, reset ────────────────

    #[test]
    fn the_combined_cap_clamps_into_half_to_double() {
        assert_eq!(cap_tech_mult(1.0), 1.0);
        assert_eq!(cap_tech_mult(1.25), 1.25);
        assert_eq!(cap_tech_mult(0.5), balance::TECH_MULT_CAP_LO);
        assert_eq!(cap_tech_mult(0.1), balance::TECH_MULT_CAP_LO);
        assert_eq!(cap_tech_mult(2.0), balance::TECH_MULT_CAP_HI);
        assert_eq!(cap_tech_mult(9.0), balance::TECH_MULT_CAP_HI);
        assert_eq!((balance::TECH_MULT_CAP_LO, balance::TECH_MULT_CAP_HI), (0.5, 2.0));
    }

    #[test]
    fn a_maxed_probe_tech_is_a_quarter_and_clamps_past_the_cap() {
        for per_level in [
            balance::TECH_VELOCITY_PER_LEVEL,
            balance::TECH_CONSTRUCTION_PER_LEVEL,
            balance::TECH_DEFENCE_PER_LEVEL,
            balance::TECH_ASSAULT_PER_LEVEL,
            balance::TECH_REFINING_PER_LEVEL,
            balance::TECH_BOMBARD_PER_LEVEL,
            balance::TECH_RAMPARTS_PER_LEVEL,
            balance::TECH_EXPRESS_PER_LEVEL,
        ] {
            assert_eq!(tech_bonus(per_level, 0), 1.0);
            assert!((tech_bonus(per_level, MAX_UPGRADE_LEVEL) - 1.25).abs() < 1e-12);
            assert_eq!(tech_bonus(per_level, u32::MAX), tech_bonus(per_level, MAX_UPGRADE_LEVEL));
        }
    }

    #[test]
    fn construction_shortens_the_interval_by_its_capped_multiplier() {
        assert_eq!(construction_interval_ms(0), PROBE_PRODUCTION_INTERVAL_MS);
        assert_eq!(construction_interval_ms(100), 48_000);
        assert_eq!(construction_interval_ms(u32::MAX), 48_000);
        // Monotone: a level never slows a planet down.
        for level in 1..=MAX_UPGRADE_LEVEL {
            assert!(construction_interval_ms(level) <= construction_interval_ms(level - 1));
        }
    }

    #[test]
    fn the_frozen_production_formula_is_the_pre_redesign_one() {
        // What the reset migration settles a backlog with. Frozen: if this needs updating,
        // something has wrongly edited a historical formula.
        assert_eq!(legacy_construction_interval_ms(0, true), 60_000);
        assert_eq!(legacy_construction_interval_ms(100, true), 40_000);
        assert_eq!(legacy_construction_interval_ms(40, true), 50_000);
        // Outside a friendly radius the old formula paid nothing for Construction.
        assert_eq!(legacy_construction_interval_ms(100, false), 60_000);
    }

    #[test]
    fn every_tech_is_priced_by_its_place_in_the_tree() {
        use TechPriceTier::*;
        let want = [
            (TECH_CONSTRUCTION, Depth(0), 0.25),
            (TECH_CONVERSION, Depth(1), 0.5),
            (TECH_ASSAULT, Depth(1), 0.5),
            (TECH_DEFENSE, Depth(1), 0.5),
            (TECH_VELOCITY, Depth(1), 0.5),
            (TECH_TERRAFORMING, Depth(2), 1.0),
            (TECH_SALVAGE, Depth(2), 1.0),
            (TECH_TOUGHNESS, Depth(2), 1.0),
            (TECH_NAVIGATION, Depth(2), 1.0),
            (TECH_REFINING, Depth(3), 4.0),
            (TECH_BOMBARD, Depth(3), 4.0),
            (TECH_RAMPARTS, Depth(3), 4.0),
            (TECH_EXPRESS, Depth(3), 4.0),
            (TECH_HABITAT, Helper, 20.0),
            (TECH_STAGING, Helper, 20.0),
            (TECH_BUNKER, Helper, 20.0),
            (TECH_ACCELERATOR, Helper, 20.0),
            (TECH_SIPHON, Hinderer, 40.0),
            (TECH_BREACH, Hinderer, 40.0),
            (TECH_SHIELD, Hinderer, 40.0),
            (TECH_INTERDICTOR, Hinderer, 40.0),
        ];
        assert_eq!(want.len(), TECH_COUNT);
        let ids: HashSet<u8> = want.iter().map(|w| w.0).collect();
        assert_eq!(ids.len(), TECH_COUNT, "every tech exactly once");
        for (t, tier, mult) in want {
            assert_eq!(tech_price_tier(t), Some(tier), "{}", tech_name(t));
            assert_eq!(tech_cost_quarters(t) as f64, mult * 4.0, "{}", tech_name(t));
        }
        assert_eq!(tech_price_tier(TECH_COUNT as u8), None);
    }

    #[test]
    fn every_cost_multiplier_is_a_whole_number_of_quarters() {
        // The invariant that keeps every price an exact integer: a multiple of 0.25 times a
        // quadratic cost, which is always a multiple of 100.
        for m in balance::TECH_COST_MULT_BY_DEPTH
            .into_iter()
            .chain([balance::FIELD_HELPER_COST_MULT, balance::FIELD_HINDERER_COST_MULT])
        {
            assert_eq!(cost_mult_quarters(m) as f64 / 4.0, m);
        }
        for level in 0..=MAX_UPGRADE_LEVEL {
            assert_eq!(tech_step_cost_quadratic(level) % 100, 0);
            assert_eq!(tech_cumulative_quadratic(level) % 100, 0);
        }
    }

    #[test]
    #[should_panic(expected = "not a multiple of 0.25")]
    fn a_cost_multiplier_off_the_quarter_grid_is_refused() {
        cost_mult_quarters(0.3);
    }

    #[test]
    fn depth_prices_are_exact() {
        // Quarter of the quadratic step for the root, half for a chain's first tech.
        assert_eq!(tech_step_cost_of(TECH_CONSTRUCTION, 0), 25);
        assert_eq!(tech_step_cost_of(TECH_CONSTRUCTION, 1), 100);
        assert_eq!(tech_step_cost_of(TECH_CONVERSION, 0), 50);
        assert_eq!(tech_step_cost_of(TECH_TERRAFORMING, 0), 100);
        assert_eq!(tech_step_cost_of(TECH_REFINING, 0), 400);
        assert_eq!(tech_step_cost_of(TECH_HABITAT, 0), 2_000);
        assert_eq!(tech_step_cost_of(TECH_SIPHON, 99), 40_000_000);
        // Construction 10 and the Refinery gate path (Construction 10 + Conversion 10).
        assert_eq!(tech_cumulative_of(TECH_CONSTRUCTION, 10), 9_625);
        assert_eq!(
            tech_cumulative_of(TECH_CONSTRUCTION, 10) + tech_cumulative_of(TECH_CONVERSION, 10),
            28_875
        );
        // The whole tree to level 100: 33,835,000 x (0.25 + 4x0.5 + 4x1 + 4x4 + 4x20 + 4x40).
        let tree: u64 = (0..TECH_COUNT as u8).map(|t| tech_cumulative_of(t, MAX_UPGRADE_LEVEL)).sum();
        assert_eq!(tree, 8_873_228_750);
        assert_eq!(tree * 4, 33_835_000 * 1_049);
    }

    #[test]
    fn the_frozen_flat_price_is_unchanged() {
        // What the tree reset and the depth re-pricing refund. Frozen: if this needs
        // updating, something has wrongly edited a historical formula.
        for level in [0u32, 1, 9, 50, 99, MAX_UPGRADE_LEVEL] {
            for t in 0..TECH_COUNT as u8 {
                let mult = if tech_kind(t) == Some(TechKind::FieldEffect) { 10 } else { 1 };
                assert_eq!(flat_tech_step_cost(t, level), mult * tech_step_cost_quadratic(level));
                assert_eq!(flat_tech_cumulative(t, level), mult * tech_cumulative_quadratic(level));
            }
        }
        assert_eq!(flat_tech_step_cost(TECH_HABITAT, 0), 1_000);
        assert_eq!(flat_tech_step_cost(TECH_REFINING, 0), 100);
        let tree: u64 = (0..TECH_COUNT as u8).map(|t| flat_tech_cumulative(t, MAX_UPGRADE_LEVEL)).sum();
        assert_eq!(tree, 3_146_655_000);
    }

    #[test]
    fn every_tech_s_refund_is_the_sum_of_the_steps_it_charged() {
        // `reset_player_tech` refunds `tech_cumulative_under` the live curve and
        // `upgrade_player_tech` charges `tech_step_cost_under` it one level at a time. Any
        // drift between the two, for any kind or curve, is a mint or a theft.
        for curve in [TechCurve::Linear, TechCurve::Flat, TechCurve::Depth] {
            for t in 0..TECH_COUNT as u8 {
                let mut charged = 0u64;
                for level in 0..=MAX_UPGRADE_LEVEL {
                    assert_eq!(
                        tech_cumulative_under(curve, t, level), charged,
                        "{curve:?} tech {t} level {level}"
                    );
                    charged += tech_step_cost_under(curve, t, level);
                }
            }
        }
        // The curves the selector names are the functions the migrations refund with.
        for t in 0..TECH_COUNT as u8 {
            assert_eq!(tech_cumulative_under(TechCurve::Flat, t, 37), flat_tech_cumulative(t, 37));
            assert_eq!(tech_cumulative_under(TechCurve::Depth, t, 37), tech_cumulative_of(t, 37));
            assert_eq!(
                tech_cumulative_under(TechCurve::Linear, t, 37),
                legacy_tech_cumulative(37) * flat_tech_cost_mult(t)
            );
        }
    }

    #[test]
    fn express_stacks_with_velocity_only_for_base_launches() {
        assert_eq!(swarm_speed_mult(0, 0), 1.0);
        assert!((swarm_speed_mult(100, 0) - 1.25).abs() < 1e-12);
        assert!((swarm_speed_mult(0, 100) - 1.25).abs() < 1e-12);
        assert!((swarm_speed_mult(100, 100) - 1.5625).abs() < 1e-12);
        assert!(swarm_speed_mult(u32::MAX, u32::MAX) <= balance::TECH_MULT_CAP_HI);
    }

    #[test]
    fn refining_adds_a_quarter_at_max_and_floors() {
        assert_eq!(refined_energy(1_000, 0), 1_000);
        assert_eq!(refined_energy(1_000, MAX_UPGRADE_LEVEL), 1_250);
        assert_eq!(refined_energy(400, 1), 401);
        // 15 x 1.0025 = 15.0375, floored: a level never pays a fraction.
        assert_eq!(refined_energy(15, 1), 15);
        assert_eq!(refined_energy(0, MAX_UPGRADE_LEVEL), 0);
        assert_eq!(refined_energy(1_000, u32::MAX), 1_250);
    }

    #[test]
    fn ramparts_scales_an_owned_garrison_on_top_of_the_defence_line() {
        let (a, d) = (Identity::from_byte_array([2; 32]), Identity::from_byte_array([1; 32]));
        // Citadel 300 x Ramparts 1.25: 100 counts as 375.
        assert_eq!(resolve_base_combat(100, Some(d), 375, a, false, 300, 100), (0, Some(d)));
        assert_eq!(resolve_base_combat(100, Some(d), 376, a, false, 300, 100), (1, Some(a)));
        // A hold divides back out: 375 - 75 = 300 effective, 80 real.
        assert_eq!(resolve_base_combat(100, Some(d), 75, a, false, 300, 100), (80, Some(d)));
        // A single level registers.
        assert_eq!(resolve_base_combat(1_000, Some(d), 1_002, a, false, 100, 1).1, Some(d));
        assert_eq!(resolve_base_combat(1_000, Some(d), 1_002, a, false, 100, 0).1, Some(a));
        // Never on reinforcement, never for a neutral base.
        assert_eq!(resolve_base_combat(100, Some(d), 50, d, false, 300, 100), (150, Some(d)));
        assert_eq!(resolve_base_combat(100, None, 101, a, false, 300, 100), (1, Some(a)));
    }

    #[test]
    fn bombard_scales_an_attack_from_a_base_and_nothing_else() {
        let (a, d) = (Identity::from_byte_array([2; 32]), Identity::from_byte_array([1; 32]));
        // 81 at Bombard 100 is 101.25, rounded to 101: takes a garrison of 100, and the one
        // effective survivor divides back to one real one.
        assert_eq!(resolve_bombard_combat(100, Some(d), 81, a, false, 100), (1, Some(a)));
        assert_eq!(resolve_bombard_combat(100, Some(d), 80, a, false, 100), (0, Some(d)));
        // Level 0 is exactly plain combat.
        for garrison in [0u64, 1, 100, 999] {
            for arriving in [1u64, 50, 100, 101, 2_000] {
                for owner in [Some(d), None] {
                    assert_eq!(
                        resolve_bombard_combat(garrison, owner, arriving, a, false, 0),
                        resolve_combat(garrison, owner, arriving, a, false),
                    );
                }
            }
        }
        // Reinforcement is never scaled: no super-probes are minted for an own or allied sun.
        assert_eq!(resolve_bombard_combat(100, Some(a), 50, a, false, 100), (150, Some(a)));
        assert_eq!(resolve_bombard_combat(100, Some(d), 50, a, true, 100), (150, Some(d)));
        // Never lands more than was sent.
        assert_eq!(resolve_bombard_combat(0, None, 40, a, false, 100), (40, Some(a)));
    }

    /// Applies a `plan_flat_tech_refund` to an in-memory copy of the three things the
    /// migration writes, exactly as `migrate_tech_tree_reset` does: levels zeroed by id,
    /// refunds into the spendable balance only, the marker last.
    fn run_tech_tree_reset_model(
        rows: &mut [PlayerUpgrade],
        ledger: &mut HashMap<Identity, (u64, u64)>,
        marker: &mut bool,
        has_player: impl Fn(Identity) -> bool,
    ) {
        if *marker {
            return;
        }
        let plan = crate::migrations::plan_flat_tech_refund(rows, has_player);
        for id in &plan.zero {
            rows.iter_mut().find(|u| u.upgrade_id == *id).unwrap().level = 0;
        }
        for (player, refund) in &plan.refunds {
            ledger.get_mut(player).unwrap().0 += refund;
        }
        *marker = true;
    }

    #[test]
    fn the_tech_tree_reset_refunds_what_was_charged_and_runs_once() {
        let (p1, p2, ghost) = (
            Identity::from_byte_array([1; 32]),
            Identity::from_byte_array([2; 32]),
            Identity::from_byte_array([3; 32]),
        );
        let row = |upgrade_id, player_id, upgrade_type, level| PlayerUpgrade {
            upgrade_id, player_id, upgrade_type, level,
        };
        let mut rows = vec![
            row(1, p1, TECH_CONSTRUCTION, 40),
            row(2, p1, TECH_HABITAT, 3),
            row(3, p2, TECH_REFINING, 0),
            row(4, p2, TECH_VELOCITY, MAX_UPGRADE_LEVEL),
            row(5, ghost, TECH_DEFENSE, 5),
        ];
        // (spendable energy, lifetime total energy) per player.
        let mut ledger: HashMap<Identity, (u64, u64)> =
            HashMap::from([(p1, (7, 1_000)), (p2, (0, 50))]);
        let has_player = |id: Identity| id != ghost;
        // What buying each level one step at a time actually charged, at the flat curve that
        // was live while they were bought.
        let charged = |t: u8, l: u32| (0..l).map(|k| flat_tech_step_cost(t, k)).sum::<u64>();
        let mut marker = false;

        run_tech_tree_reset_model(&mut rows, &mut ledger, &mut marker, has_player);

        let p1_refund = charged(TECH_CONSTRUCTION, 40) + charged(TECH_HABITAT, 3);
        let p2_refund = charged(TECH_VELOCITY, MAX_UPGRADE_LEVEL);
        assert_eq!(p1_refund, 2_214_000 + 14_000);
        assert_eq!(ledger[&p1], (7 + p1_refund, 1_000), "lifetime total must not move");
        assert_eq!(ledger[&p2], (p2_refund, 50), "lifetime total must not move");
        // Every live player's level is 0 and the rows are still there.
        assert_eq!(rows.len(), 5);
        assert!(rows.iter().filter(|u| u.player_id != ghost).all(|u| u.level == 0));
        // An orphan is left alone rather than zeroed without a refund.
        assert_eq!(rows[4].level, 5);
        // So the mirror rebuilt from them is all zeroes, which `put_player_tech` turns into a
        // deleted row.
        for p in [p1, p2] {
            let cols = tech_columns(rows.iter().filter(|u| u.player_id == p).map(|u| (u.upgrade_type, u.level)));
            assert_eq!(cols, [0; TECH_COUNT]);
        }

        // Second run: the marker stops it, and even without the marker the plan is empty.
        let after_first = (rows.iter().map(|u| u.level).collect::<Vec<_>>(), ledger.clone());
        run_tech_tree_reset_model(&mut rows, &mut ledger, &mut marker, has_player);
        assert_eq!((rows.iter().map(|u| u.level).collect::<Vec<_>>(), ledger.clone()), after_first);
        let replan = crate::migrations::plan_flat_tech_refund(&rows, has_player);
        assert!(replan.refunds.is_empty() && replan.zero.is_empty());
        assert_eq!(replan.skipped, vec![5]);
    }

    #[test]
    fn the_depth_repricing_refunds_flat_purchases_and_nothing_twice() {
        let (p1, p2) = (Identity::from_byte_array([1; 32]), Identity::from_byte_array([2; 32]));
        let row = |upgrade_id, player_id, upgrade_type, level| PlayerUpgrade {
            upgrade_id, player_id, upgrade_type, level,
        };
        // Staging: the tree reset ran a while ago and players bought levels at flat prices
        // since. Refining and Siphon are where the two curves differ most.
        let mut rows = vec![
            row(1, p1, TECH_CONSTRUCTION, 10),
            row(2, p1, TECH_REFINING, 20),
            row(3, p2, TECH_SIPHON, 5),
            row(4, p2, TECH_VELOCITY, 0),
        ];
        let mut ledger: HashMap<Identity, (u64, u64)> =
            HashMap::from([(p1, (0, 10)), (p2, (3, 20))]);
        let has_player = |_| true;
        let charged = |t: u8, l: u32| (0..l).map(|k| tech_step_cost_under(TechCurve::Flat, t, k)).sum::<u64>();
        let mut marker = false;

        run_tech_tree_reset_model(&mut rows, &mut ledger, &mut marker, has_player);

        let p1_refund = charged(TECH_CONSTRUCTION, 10) + charged(TECH_REFINING, 20);
        let p2_refund = charged(TECH_SIPHON, 5);
        assert_eq!(p1_refund, 38_500 + 287_000);
        assert_eq!(p2_refund, 55_000);
        assert_eq!(ledger[&p1], (p1_refund, 10), "refund at the flat price, lifetime unmoved");
        assert_eq!(ledger[&p2], (3 + p2_refund, 20));
        assert!(rows.iter().all(|u| u.level == 0));
        assert_eq!(rows.len(), 4, "zeroed, not deleted");
        // Refunding at the depth price instead would have been a mint on Refining and Siphon.
        assert!(tech_cumulative_of(TECH_REFINING, 20) > charged(TECH_REFINING, 20));
        assert!(tech_cumulative_of(TECH_SIPHON, 5) > charged(TECH_SIPHON, 5));

        // A second plan finds nothing: the same as production, where the tree reset zeroes
        // every level earlier in the same `migration_update`.
        let replan = crate::migrations::plan_flat_tech_refund(&rows, has_player);
        assert_eq!(replan, crate::migrations::TechTreeResetPlan::default());
        // And a database whose levels are all zero needs nothing either.
        let zeroes = vec![row(9, p1, TECH_HABITAT, 0), row(10, p2, TECH_REFINING, 0)];
        assert_eq!(
            crate::migrations::plan_flat_tech_refund(&zeroes, has_player),
            crate::migrations::TechTreeResetPlan::default()
        );
    }

    #[test]
    fn the_tech_tree_reset_pays_a_base_backlog_at_the_rules_it_was_earned_under() {
        use crate::base_modules::*;
        let owner = Identity::from_byte_array([1; 32]);
        // A Reactor (energy step 3), built before the gates existed. After the reset its
        // owner holds no tech, so the live rules run it on nothing.
        let reactor = module_base(5, Fit { energy: 3, ..Fit::default() }.pack(), 1_000, Some(owner));
        let after_reset = Some(open_fit(|_| 0));
        let ticks = 40;
        let built = ticks * u64::from(balance::ENERGY_STEP_PER_MIN[2]);
        assert_eq!(base_payout(Rules::PreRedesign, &reactor, ticks, || 0, || after_reset), built);
        assert_eq!(base_payout(Rules::Live, &reactor, ticks, || 0, || after_reset), 0,
            "settling after the reset would have paid the backlog at nothing");
        // The frozen rules never read Refining or the gates, whatever they say.
        assert_eq!(
            base_payout(Rules::PreRedesign, &reactor, ticks, || MAX_UPGRADE_LEVEL, || None),
            built,
        );
        // The live rules do: fully open and at Refining 100 it pays the step plus a quarter.
        assert_eq!(
            base_payout(Rules::Live, &reactor, ticks, || MAX_UPGRADE_LEVEL, || Some(Fit::full())),
            refined_energy(built, MAX_UPGRADE_LEVEL),
        );
        // A legacy base pays its per-level curve under both.
        let legacy = module_base(5, LEGACY_MODULES, 1_000, Some(owner));
        for rules in [Rules::Live, Rules::PreRedesign] {
            assert_eq!(base_payout(rules, &legacy, ticks, || 0, || after_reset), ticks * base_energy_per_tick(5));
        }
    }

    #[test]
    fn the_frozen_production_formula_sees_a_projector_its_owner_cannot_run() {
        use crate::base_modules::*;
        let owner = Identity::from_byte_array([1; 32]);
        // A Projector (radius step 3) whose owner lacks Bombard 30, the step's new gate: the
        // live rules cap it at the owner's open radius step, here nothing.
        let projector = module_base(1, Fit { radius: 3, ..Fit::default() }.pack(), 100, Some(owner));
        let no_bombard = || Some(open_fit(|t| if t == TECH_BOMBARD { 0 } else { MAX_UPGRADE_LEVEL }));
        let want = balance::RADIUS_STEP_RADIUS[2] as i32;
        // Before the redesign it covered its built reach; the frozen formula must still see
        // that, or the migration settles a Construction holder's backlog at x1.0.
        assert_eq!(cover_projection(Rules::PreRedesign, &projector, no_bombard), Some((owner, want)));
        assert_eq!(
            cover_projection(Rules::Live, &projector, no_bombard),
            Some((owner, balance::RADIUS_STEP_RADIUS[1] as i32)),
        );
        assert_eq!(cover_projection(Rules::Live, &projector, || Some(open_fit(|_| 0))), None);
        // Dormant or neutral still projects nothing under either.
        let dormant = module_base(1, projector.modules, 0, Some(owner));
        assert_eq!(cover_projection(Rules::PreRedesign, &dormant, || None), None);
        let neutral = module_base(1, projector.modules, 100, None);
        assert_eq!(cover_projection(Rules::PreRedesign, &neutral, || None), None);
    }

    #[test]
    fn only_a_siphon_base_moves_production_on_an_alliance_change() {
        use crate::base_modules::*;
        let owner = Some(Identity::from_byte_array([1; 32]));
        let radius = Fit { radius: 2, ..Fit::default() }.pack();
        let with = |extra: u16| Base { extra_modules: extra, ..module_base(1, radius, 100, owner) };
        let siphon = FieldEffect::Siphon.bit();
        let want = Some((0, 0, balance::RADIUS_STEP_RADIUS[1] as i32));
        assert_eq!(field_reach(&with(siphon), siphon), want);
        assert_eq!(field_reach(&with(siphon | FieldEffect::Habitat.bit()), siphon), want);
        // Habitat helps only its owner, whoever the owner's allies are.
        assert_eq!(field_reach(&with(FieldEffect::Habitat.bit()), siphon), None);
        assert_eq!(field_reach(&with(0), siphon), None);
        // Built reach, not effective: the footprint is a superset whatever the owner opened,
        // so a dormant base is included too (its planets are settled for nothing, harmlessly).
        let dormant = Base { extra_modules: siphon, ..module_base(1, radius, 0, owner) };
        assert_eq!(field_reach(&dormant, siphon), want);
        // Nothing on the radius line: no reach at all.
        let blind = Base { extra_modules: siphon, ..module_base(1, 0, 100, owner) };
        assert_eq!(field_reach(&blind, siphon), None);
    }

    #[test]
    fn a_base_relay_refuses_to_close_a_two_base_loop() {
        // Base 2 relays to base 1: relaying 1 to 2 would bounce the garrisons back and forth.
        assert!(base_relay_closes_loop(1, Some(1)));
        assert!(!base_relay_closes_loop(1, Some(3)));
        assert!(!base_relay_closes_loop(1, None));
    }

    #[test]
    fn a_construction_change_reschedules_only_planets_with_automation() {
        assert!(!needs_reschedule(false, false, false));
        assert!(needs_reschedule(true, false, false));
        assert!(needs_reschedule(false, true, false));
        assert!(needs_reschedule(false, false, true));
        // What skipping a planet relies on: settling is path-independent, so materializing at
        // the new rate now (what a reschedule does) or at the next read lands the same.
        let owner = Identity::from_byte_array([1; 32]);
        let mk = |last_update_tick: Timestamp, probes: u64| Planet {
            planet_id: 1,
            owner_id: Some(owner),
            position_x: 0,
            position_y: 0,
            probe_count: 0,
            level: 5,
            last_update_tick,
            galaxy_id: 1,
            owner_key: owner,
            probe_count_hi: 0,
        }
        .with_probes(probes);
        let planet = mk(Timestamp::UNIX_EPOCH, 3);
        let interval = 7_000u64;
        let rate = production_per_tick(5);
        let at = |ms: i64| Timestamp::from_micros_since_unix_epoch(ms * 1_000);
        let (p1, t1) = apply_production_with_interval(&planet, at(10_500), interval, rate);
        let mid = mk(t1, p1);
        let two_step = apply_production_with_interval(&mid, at(60_000), interval, rate);
        let one_step = apply_production_with_interval(&planet, at(60_000), interval, rate);
        assert_eq!(two_step, one_step);
    }

    /// Levels for `refund_blocker`: the given techs at the given levels, everything else 0.
    fn levels_of(held: &[(u8, u32)]) -> impl Fn(u8) -> u32 + '_ {
        move |t| held.iter().find(|&&(h, _)| h == t).map_or(0, |&(_, l)| l)
    }

    #[test]
    fn a_tech_with_no_levelled_dependents_can_be_refunded() {
        // Express ends its chain and has only a field effect under it.
        assert_eq!(refund_blocker(levels_of(&[(TECH_EXPRESS, 4), (TECH_NAVIGATION, 9)]), TECH_EXPRESS), None);
        // A child at level 0 does not block: only levels hold a tech open.
        assert_eq!(refund_blocker(levels_of(&[(TECH_VELOCITY, 5), (TECH_NAVIGATION, 0)]), TECH_VELOCITY), None);
        // Nothing depends on a field effect.
        assert_eq!(refund_blocker(levels_of(&[(TECH_HABITAT, 2), (TECH_TERRAFORMING, 12)]), TECH_HABITAT), None);
    }

    #[test]
    fn a_tech_with_a_levelled_dependent_is_blocked_by_it() {
        assert_eq!(
            refund_blocker(levels_of(&[(TECH_CONSTRUCTION, 8), (TECH_ASSAULT, 1)]), TECH_CONSTRUCTION),
            Some(TECH_ASSAULT)
        );
        // A field effect blocks the tech it hangs from, like a chain step does.
        assert_eq!(
            refund_blocker(levels_of(&[(TECH_TERRAFORMING, 12), (TECH_HABITAT, 1)]), TECH_TERRAFORMING),
            Some(TECH_HABITAT)
        );
        // Only direct dependents are named: a grandchild is reached through its parent.
        assert_eq!(
            refund_blocker(levels_of(&[(TECH_DEFENSE, 6), (TECH_TOUGHNESS, 3), (TECH_RAMPARTS, 2)]), TECH_DEFENSE),
            Some(TECH_TOUGHNESS)
        );
    }

    #[test]
    fn every_dependent_refund_blocker_finds_is_a_child_in_the_tree() {
        // Whatever `refund_blocker` names must list the refunded tech as its prerequisite,
        // so the error it produces always points at a tech one step down.
        for t in 0..TECH_COUNT as u8 {
            for child in 0..TECH_COUNT as u8 {
                let found = refund_blocker(levels_of(&[(child, 1)]), t);
                let is_child = tech_prerequisites(child).iter().any(|&(p, _)| p == t);
                assert_eq!(found, is_child.then_some(child), "tech {t} child {child}");
            }
        }
    }

    #[test]
    fn both_re_specs_refund_through_one_function() {
        // The refund must equal what was charged (see the test above), and that rule is
        // kept in `refund_techs` alone. A reducer that moved credits or energy itself would
        // be a second place for it to drift.
        let src = include_str!("lib.rs");
        for name in ["reset_player_tech", "refund_player_tech"] {
            let start = src.find(&format!("pub fn {name}(")).expect(name);
            let body = &src[start..];
            let body = &body[..body.find("\n}\n").expect("end of reducer")];
            assert!(body.contains("refund_techs("), "{name} does not go through refund_techs");
            assert!(!body.contains("p.credits -="), "{name} charges credits itself");
            assert!(!body.contains("p.energy"), "{name} moves energy itself");
        }
        // Both re-specs lower levels, and a stored research queue was validated against
        // levels that only go up, so the shared path is where the queue is cleared.
        let start = src.find("fn refund_techs(").expect("refund_techs");
        let body = &src[start..];
        let body = &body[..body.find("\n}\n").expect("end of refund_techs")];
        assert!(body.contains("clear_research_queue_of("), "a re-spec leaves the research queue standing");
    }

    #[test]
    fn every_swarm_landing_on_a_base_fights_before_its_row_goes() {
        // `remove_base` keeps an abandoned site standing only while a swarm row still aims at
        // it, and combat settles the base first. A landing that deleted its row before the
        // fight had the site removed under it and its whole payload lost, which is what a base
        // relay's swarm did.
        let src = include_str!("lib.rs");
        let body_of = |name: &str| {
            let start = src.find(&format!("fn {name}(")).expect(name);
            let body = &src[start..];
            &body[..body.find("\n}\n").expect("end of fn")]
        };
        let landing = body_of("land_swarm_on_base");
        assert!(landing.find("apply_base_combat(").expect("fights") < landing.find("delete_swarm();").expect("deletes"));
        for name in ["process_swarm_base_arrival", "process_sun_swarm_arrival"] {
            let body = body_of(name);
            assert!(body.contains("land_swarm_on_base("), "{name} does not land through the shared path");
            assert!(!body.contains("apply_base_combat("), "{name} fights over a base itself");
        }
    }

    #[test]
    fn releasing_a_player_releases_every_kind_of_body() {
        // Comets left the planet table for one of their own and were missed here: a player who
        // restarted, or was removed, kept them and was paid when they expired. Every body
        // table has a `put_*` writer that takes an owner, so each of them has to show up.
        let src = include_str!("lib.rs");
        let start = src.find("fn release_player_assets(").expect("release_player_assets");
        let body = &src[start..];
        let body = &body[..body.find("\n}\n").expect("end of release_player_assets")];
        for writer in ["put_planet", "put_sun", "put_base", "put_meteorite", "put_black_hole"] {
            assert!(src.contains(&format!("\nfn {writer}(")), "{writer} is gone, update this list");
            assert!(body.contains(&format!("{writer}(ctx,")), "release_player_assets does not use {writer}");
        }
    }

    #[test]
    fn reset_world_clears_every_automation_table() {
        let src = include_str!("lib.rs");
        let body_start = src.find("pub fn reset_world(").expect("reset_world");
        let body = &src[body_start..];
        let body = &body[..body.find("\n}\n").expect("end of reset_world")];
        let mut missing = Vec::new();
        for decl in src.split("#[table(accessor = ").skip(1) {
            let name: String = decl.chars().take_while(|c| c.is_ascii_alphanumeric() || *c == '_').collect();
            if name.contains("automation") && !body.contains(&format!("ctx.db.{name}()")) {
                missing.push(name);
            }
        }
        assert!(missing.is_empty(), "reset_world leaves {missing:?} behind");
    }

    // ─── Terraforming tests ───────────────────────────────────────────────

    #[test]
    fn terraforming_takes_a_quarter_off_a_planet_level_at_max() {
        // The figure the wiki quotes: a level-1 planet costs 100 probes, and 75 at level 100.
        assert_eq!(upgrade_cost_at_terraforming(upgrade_cost(1), 0), 100);
        assert_eq!(upgrade_cost_at_terraforming(upgrade_cost(1), MAX_UPGRADE_LEVEL), 75);
        // And the whole climb to MAX_LEVEL takes the same quarter off.
        let full: u32 = (1..MAX_LEVEL).map(upgrade_cost).sum();
        let discounted: u32 = (1..MAX_LEVEL)
            .map(|l| upgrade_cost_at_terraforming(upgrade_cost(l), MAX_UPGRADE_LEVEL))
            .sum();
        assert_eq!(discounted * 4, full * 3);
    }

    #[test]
    fn terraforming_never_makes_a_level_free() {
        // A discount that reached 0 would hand out levels for nothing at the bottom of the
        // curve, where the price is smallest and the rounding bites hardest.
        for level in 1..=MAX_LEVEL {
            for tech in [0, 1, 50, MAX_UPGRADE_LEVEL, u32::MAX] {
                let cost = upgrade_cost_at_terraforming(upgrade_cost(level), tech);
                assert!(cost >= 1, "level {level} at Terraforming {tech} cost nothing");
                assert!(cost <= upgrade_cost(level), "level {level} got dearer at {tech}");
            }
        }
    }

    #[test]
    fn terraforming_leaves_a_maxed_planet_with_nothing_to_buy() {
        // `upgrade_cost(0)` is 0 and means "no level to buy", which is how a planet at
        // MAX_LEVEL reads. The floor above must not turn that into a purchase costing 1.
        assert_eq!(upgrade_cost_at_terraforming(0, MAX_UPGRADE_LEVEL), 0);
        assert_eq!(upgrade_cost_at_terraforming(0, 0), 0);
    }

    // ─── Bases and galaxy borders ─────────────────────────────────────────

    #[test]
    fn a_base_raised_before_its_galaxy_is_not_inside_it() {
        // The galaxy 28915 raid: bases planted in the void, then a protected galaxy generated
        // over them, launched at its suns toll-free during grace.
        let created = 1_700_000_000_000u64;
        assert!(!base_is_native(created - 1, created));
        assert!(!base_is_native(0, created));
    }

    #[test]
    fn a_base_raised_inside_an_existing_galaxy_belongs_to_it() {
        let created = 1_700_000_000_000u64;
        assert!(base_is_native(created, created));
        assert!(base_is_native(created + 1, created));
    }

    #[test]
    fn only_residents_raise_bases_in_a_galaxy_still_in_grace() {
        assert_eq!(may_raise_base(UNREACHABLE_LOSS_PCT, false), Err(RAISE_IN_GRACE_ERR.to_string()));
        assert_eq!(may_raise_base(UNREACHABLE_LOSS_PCT, true), Ok(()));
    }

    #[test]
    fn anyone_raises_bases_in_an_open_galaxy() {
        for toll in [0, 1, TEST_BORDER_TOLL_PCT, UNREACHABLE_LOSS_PCT - 1] {
            assert_eq!(may_raise_base(toll, false), Ok(()), "toll {toll}");
        }
    }

    // ─── Navigation tests ─────────────────────────────────────────────────

    #[test]
    fn navigation_never_touches_an_unreachable_border() {
        // The guard the whole tech turns on. 100 is not an expensive toll, it is the value a
        // galaxy inside its spawn grace period carries and the one `cross_loss_pct < 100`
        // tests for. Discounting it would open galaxies that exist to shelter new players.
        for level in [0, 1, 50, MAX_UPGRADE_LEVEL, u32::MAX] {
            assert_eq!(
                toll_at_navigation(UNREACHABLE_LOSS_PCT, level),
                UNREACHABLE_LOSS_PCT,
                "at level {level}"
            );
        }
    }

    #[test]
    fn navigation_takes_a_quarter_off_an_open_border_at_max_level() {
        assert_eq!(toll_at_navigation(90, 0), 90);
        assert_eq!(toll_at_navigation(90, MAX_UPGRADE_LEVEL), 68);
        assert_eq!(toll_at_navigation(50, MAX_UPGRADE_LEVEL), 38);
        // Clamped, so a level past the cap buys nothing further and can never invert the toll.
        assert_eq!(toll_at_navigation(90, u32::MAX), 68);
    }

    #[test]
    fn navigation_never_raises_a_toll_or_makes_one_up() {
        // Monotone downward in the level, and 0 stays 0: a launch inside one galaxy pays
        // nothing, and a tech that made that nonzero would refuse sends that work today.
        for toll in 0..UNREACHABLE_LOSS_PCT {
            let mut prev = toll_at_navigation(toll, 0);
            assert_eq!(prev, toll, "level 0 changed a toll of {toll}");
            for level in 1..=MAX_UPGRADE_LEVEL {
                let got = toll_at_navigation(toll, level);
                assert!(got <= prev, "toll {toll} rose from {prev} to {got} at level {level}");
                assert!(got <= toll, "toll {toll} exceeded itself at level {level}");
                prev = got;
            }
        }
    }

    #[test]
    fn navigation_leaves_a_reachable_border_reachable() {
        // A discounted toll must still let something through, or the tech would refuse
        // launches it is supposed to make cheaper.
        for toll in 0..UNREACHABLE_LOSS_PCT {
            let got = toll_at_navigation(toll, MAX_UPGRADE_LEVEL);
            assert!(got < UNREACHABLE_LOSS_PCT, "toll {toll} became unreachable");
        }
    }

    #[test]
    fn a_relay_threshold_never_takes_the_navigation_discount() {
        // The asymmetry `BorderTolls` exists to keep straight, and the twin of
        // `a_relay_floor_never_takes_the_conversion_discount`. A launch pays the discounted
        // border; a standing order is held to the real one, because it goes on firing after
        // the sun that granted the discount changes hands.
        let tolls = BorderTolls::of(90, MAX_UPGRADE_LEVEL);
        assert_eq!(tolls.launch, toll_at_navigation(90, MAX_UPGRADE_LEVEL));
        assert!(tolls.launch < 90);
        assert_eq!(tolls.relay, 90);
    }

    #[test]
    fn navigation_prices_every_launch_wherever_it_starts() {
        // No friendly-radius gate any more: the level alone decides the launch toll.
        assert_eq!(BorderTolls::of(90, 0).launch, 90);
        assert_eq!(BorderTolls::of(90, 40).launch, toll_at_navigation(90, 40));
    }

    // ─── conversion-floor tests ───────────────────────────────────────────
    // The border toll is taken at launch and the tier-up conversion floors on arrival,
    // so the two compound. `min_payload_for` is what keeps a launch that pays the toll
    // from arriving as zero units.

    #[test]
    fn conversion_discounts_the_super_probe_cost_by_a_quarter_percent_a_level() {
        assert_eq!(superprobe_cost_at_conversion(0), SUPERPROBE_COST);
        // 99.75 and 99.5 round away from zero, so the first two levels buy nothing; the
        // third does.
        assert_eq!(superprobe_cost_at_conversion(1), 100);
        assert_eq!(superprobe_cost_at_conversion(2), 100);
        assert_eq!(superprobe_cost_at_conversion(3), 99);
        assert_eq!(superprobe_cost_at_conversion(50), 88);
        assert_eq!(superprobe_cost_at_conversion(100), 75);
        // Never free, and never wrapped by an out-of-range level.
        assert_eq!(superprobe_cost_at_conversion(u32::MAX), 75);
        assert!(superprobe_cost_at_conversion(MAX_UPGRADE_LEVEL) >= 1);
    }

    #[test]
    fn the_discounted_cost_still_lands_a_super_probe_across_a_border() {
        // The launch floor is priced at the discounted cost, so the compounded
        // cross-galaxy floor has to keep delivering exactly one unit.
        for level in [0u32, 50, 100] {
            let cost = superprobe_cost_at_conversion(level);
            let floor = min_payload_for(cost, TEST_BORDER_TOLL_PCT).unwrap();
            assert!(
                apply_cross_galaxy_loss(u64::from(floor), TEST_BORDER_TOLL_PCT) / u64::from(cost) >= 1,
                "level {level}",
            );
        }
    }

    #[test]
    fn within_a_galaxy_the_floor_is_one_conversion() {
        assert_eq!(min_payload_for(SUPERPROBE_COST, 0), Some(SUPERPROBE_COST));
        assert_eq!(min_payload_for(MEGAPROBE_COST, 0), Some(MEGAPROBE_COST));
    }

    #[test]
    fn crossing_a_border_raises_the_floor_by_the_toll() {
        // At the anchor toll 90% is lost at launch, so a tenth has to still make one full
        // unit; a slacker or steeper border moves the floor with it.
        assert_eq!(min_payload_for(100, TEST_BORDER_TOLL_PCT), Some(1_000));
        assert_eq!(min_payload_for(1, TEST_BORDER_TOLL_PCT), Some(10));
        assert_eq!(min_payload_for(100, 50), Some(200));
        assert_eq!(min_payload_for(100, 99), Some(10_000));
    }

    #[test]
    fn the_cross_galaxy_floor_actually_delivers_a_unit() {
        // The property the floor exists for: one below it arrives as nothing, the floor
        // itself arrives as exactly one unit. `unit_cost == 1` is the same-tier case (a
        // relay, or planet→planet), and it holds too now that the loss is no longer
        // floored at 1.
        let toll = TEST_BORDER_TOLL_PCT;
        for unit_cost in [1u32, 7, 100, 250, 1_000] {
            let floor = min_payload_for(unit_cost, toll).unwrap();
            assert_eq!(
                apply_cross_galaxy_loss(u64::from(floor), toll) / u64::from(unit_cost),
                1,
                "floor {floor} for unit_cost {unit_cost} should deliver exactly one unit",
            );
            assert_eq!(
                apply_cross_galaxy_loss(u64::from(floor - 1), toll) / u64::from(unit_cost),
                0,
                "one below the floor for unit_cost {unit_cost} should deliver nothing",
            );
        }
    }

    #[test]
    fn the_floor_rounds_up_rather_than_landing_short() {
        // 33 * 100 / 10 = 330 exactly, but a toll that does not divide the cost evenly
        // must round up, never down — a floor one probe short of a full conversion is the
        // bug `div_ceil` is there to prevent.
        assert_eq!(min_payload_for(33, TEST_BORDER_TOLL_PCT), Some(330));
        assert_eq!(min_payload_for(33, 93), Some(472)); // 3300 / 7 = 471.43
        for toll in 0..=99u32 {
            let floor = min_payload_for(33, toll).expect("crossable");
            assert!(
                apply_cross_galaxy_loss(u64::from(floor), toll) >= 33,
                "floor {floor} lands short at toll {toll}",
            );
        }
    }

    #[test]
    fn the_tiered_threshold_floor_never_drops_below_the_configured_minimum() {
        // Same-galaxy relays keep the historical 100 floor.
        assert_eq!(
            tiered_threshold_floor(SUPERPROBE_COST, 0),
            Some(TIERED_ATTACK_AUTOMATION_THRESHOLD_MIN),
        );
        // A crossing relay drains its source on every firing, so it must clear the
        // compounded floor or it burns the whole output for nothing, forever.
        let anchor = TEST_BORDER_TOLL_PCT;
        assert_eq!(tiered_threshold_floor(SUPERPROBE_COST, anchor), Some(1_000));
        assert_eq!(tiered_threshold_floor(MEGAPROBE_COST, anchor), Some(1_000));
        assert_eq!(tiered_threshold_floor(SUPERPROBE_COST, 100), None);
    }

    #[test]
    fn every_legal_tiered_threshold_delivers_at_least_one_unit() {
        // Every toll a relay can be set against, not just the anchor: the floor has to
        // stay both settable (at or under the dial's ceiling) and sufficient.
        for toll in 0..=99u32 {
            let floor = tiered_threshold_floor(SUPERPROBE_COST, toll).expect("crossable");
            assert!(
                floor <= TIERED_ATTACK_AUTOMATION_THRESHOLD_MAX,
                "floor {floor} at toll {toll} is above the dial's ceiling",
            );
            for threshold in [floor, floor + 1, TIERED_ATTACK_AUTOMATION_THRESHOLD_MAX] {
                assert!(
                    apply_cross_galaxy_loss(u64::from(threshold), toll) / u64::from(SUPERPROBE_COST) >= 1,
                    "threshold {threshold} (toll {toll}) must arrive as a super-probe",
                );
            }
        }
    }

    // ─── tech pricing tests ───────────────────────────────────────────────

    #[test]
    fn tech_step_cost_is_quadratic() {
        assert_eq!(tech_step_cost_quadratic(0), 100);
        assert_eq!(tech_step_cost_quadratic(1), 400);
        assert_eq!(tech_step_cost_quadratic(2), 900);
        assert_eq!(tech_step_cost_quadratic(9), 10_000);
        assert_eq!(tech_step_cost_quadratic(99), 1_000_000);
    }

    #[test]
    fn tech_step_cost_level_zero_is_unchanged_by_repricing() {
        // The first purchase costs 100 under BOTH curves. That is what keeps the
        // client e2e assertion on a button labelled "100" valid across the change.
        assert_eq!(tech_step_cost_quadratic(0), legacy_tech_step_cost(0));
    }

    #[test]
    fn tech_cumulative_equals_sum_of_steps() {
        // The single most valuable test here: the closed form and the thing it is a
        // closed form OF must never diverge, or a re-spec mints or steals energy.
        let mut running = 0u64;
        for level in 0..=MAX_UPGRADE_LEVEL {
            assert_eq!(
                tech_cumulative_quadratic(level), running,
                "quadratic cumulative disagrees with summed steps at level {level}"
            );
            running += tech_step_cost_quadratic(level);
        }
    }

    #[test]
    fn legacy_cumulative_equals_sum_of_legacy_steps() {
        let mut running = 0u64;
        for level in 0..=MAX_UPGRADE_LEVEL {
            assert_eq!(
                legacy_tech_cumulative(level), running,
                "legacy cumulative disagrees with summed steps at level {level}"
            );
            running += legacy_tech_step_cost(level);
        }
    }

    #[test]
    fn tech_cumulative_known_values() {
        assert_eq!(tech_cumulative_quadratic(0), 0);
        assert_eq!(tech_cumulative_quadratic(1), 100);
        assert_eq!(tech_cumulative_quadratic(2), 500);
        assert_eq!(tech_cumulative_quadratic(3), 1_400);
        assert_eq!(tech_cumulative_quadratic(10), 38_500);
        assert_eq!(tech_cumulative_quadratic(MAX_UPGRADE_LEVEL), 33_835_000);
        // The whole tree, which is what the prestige economy is priced against, each tech at
        // its depth multiplier. Spelled out on purpose: adding a tech or retuning a
        // multiplier fails here, which is the intended prompt to re-check what a prestige
        // level is worth rather than a number to quietly follow.
        let tree: u64 = (0..TECH_COUNT as u8).map(|t| tech_cumulative_of(t, MAX_UPGRADE_LEVEL)).sum();
        assert_eq!(tree, 8_873_228_750);
    }

    #[test]
    fn legacy_cumulative_known_values() {
        // What the re-pricing migration refunds. Frozen — if this test needs updating,
        // something has wrongly edited a historical formula.
        assert_eq!(legacy_tech_cumulative(1), 100);
        assert_eq!(legacy_tech_cumulative(2), 300);
        assert_eq!(legacy_tech_cumulative(20), 21_000);
        assert_eq!(legacy_tech_cumulative(MAX_UPGRADE_LEVEL), 505_000);
        assert_eq!(5 * legacy_tech_cumulative(MAX_UPGRADE_LEVEL), 2_525_000);
    }

    #[test]
    fn tech_cumulative_division_by_six_is_exact() {
        // L(L+1)(2L+1) is divisible by 6 for every L, so the integer division never
        // truncates. Verified directly rather than trusted.
        for l in 0..=(MAX_UPGRADE_LEVEL as u64) {
            assert_eq!((l * (l + 1) * (2 * l + 1)) % 6, 0, "not divisible at L={l}");
        }
    }

    #[test]
    fn quadratic_is_never_cheaper_than_legacy() {
        // Guards against the two curves being swapped at a call site.
        for level in 0..=MAX_UPGRADE_LEVEL {
            assert!(tech_cumulative_quadratic(level) >= legacy_tech_cumulative(level));
            if level >= 2 {
                assert!(tech_cumulative_quadratic(level) > legacy_tech_cumulative(level));
            }
        }
    }

    #[test]
    fn tech_costs_clamp_above_max_level() {
        // Release builds have no overflow-checks and the cumulative is cubic, so an
        // out-of-range level must saturate rather than wrap into a free energy grant.
        let at_max = tech_cumulative_quadratic(MAX_UPGRADE_LEVEL);
        assert_eq!(tech_cumulative_quadratic(MAX_UPGRADE_LEVEL + 1), at_max);
        assert_eq!(tech_cumulative_quadratic(u32::MAX), at_max);
        let step_at_max = tech_step_cost_quadratic(MAX_UPGRADE_LEVEL);
        assert_eq!(tech_step_cost_quadratic(u32::MAX), step_at_max);
        assert_eq!(legacy_tech_cumulative(u32::MAX), legacy_tech_cumulative(MAX_UPGRADE_LEVEL));
    }

    // ─── sun_energy_per_tick (prestige) tests ─────────────────────────────

    #[test]
    fn sun_energy_base_is_one() {
        // No regression for the overwhelming majority of players, who have never
        // collapsed anything: an owned sun still pays exactly 1 energy per tick.
        assert_eq!(sun_energy_per_tick(0), 1);
    }

    #[test]
    fn sun_energy_scales_with_prestige() {
        assert_eq!(sun_energy_per_tick(1), 2);
        assert_eq!(sun_energy_per_tick(5), 6);
        assert_eq!(sun_energy_per_tick(100), 101);
    }

    #[test]
    fn prestige_income_accumulates_over_ticks() {
        // 3 suns x 10 ticks at prestige 2 = 3 * 10 * 3 = 90 energy.
        let ticks: u64 = 10;
        let total = ticks * sun_energy_for_owner(3, 2);
        assert_eq!(total, 90);
    }

    #[test]
    fn batched_payout_matches_paying_each_sun() {
        // The whole safety property of the batched tick: one payment for N suns must equal
        // N payments of one sun's worth, at every prestige level. If these ever disagree,
        // `process_sun_production` has silently changed the economy.
        for collapse_count in [0, 1, 2, 7, 100] {
            for suns in [0, 1, 2, 5, 137] {
                let per_sun: u64 = (0..suns).map(|_| sun_energy_per_tick(collapse_count)).sum();
                assert_eq!(
                    sun_energy_for_owner(suns, collapse_count),
                    per_sun,
                    "{suns} suns at prestige {collapse_count}"
                );
            }
        }
    }

    #[test]
    fn an_owner_with_no_suns_earns_nothing() {
        // `process_sun_production` only visits owners it found a sun for, so this is the
        // formula's own guard rather than a reachable state — but a non-zero answer here
        // would mean prestige alone paid out.
        assert_eq!(sun_energy_for_owner(0, 0), 0);
        assert_eq!(sun_energy_for_owner(0, 50), 0);
    }

    // ─── collapse_eligibility tests ───────────────────────────────────────

    #[test]
    fn collapse_threshold_is_1k() {
        // Tripwire: client/src/constants.ts mirrors this by hand. If one moves and the
        // other does not, the collapse button lies about what the server will accept.
        assert_eq!(BLACK_HOLE_COLLAPSE_THRESHOLD, 1000);
        assert_eq!(COLLAPSE_SUN_CONTROL_PCT, 100);
    }

    #[test]
    fn required_friendly_suns_rounds_up() {
        // Exercises the tunable independently of whatever the constant is set to now.
        assert_eq!(required_friendly_suns_at_pct(11, 90), 10); // 9.9 -> 10
        assert_eq!(required_friendly_suns_at_pct(10, 90), 9);
        assert_eq!(required_friendly_suns_at_pct(1, 90), 1);   // 0.9 -> 1
        assert_eq!(required_friendly_suns_at_pct(0, 90), 0);
        assert_eq!(required_friendly_suns_at_pct(145, 100), 145);
    }

    #[test]
    fn collapse_requires_black_hole_ownership() {
        assert!(collapse_eligibility(false, u64::MAX, 145, 145).is_err());
    }

    #[test]
    fn collapse_requires_megaprobe_threshold() {
        let threshold = u64::from(BLACK_HOLE_COLLAPSE_THRESHOLD);
        assert!(collapse_eligibility(true, threshold - 1, 145, 145).is_err());
        assert!(collapse_eligibility(true, threshold, 145, 145).is_ok());
    }

    #[test]
    fn collapse_requires_full_sun_control() {
        // One sun short of the whole galaxy is not enough at 100%.
        assert!(collapse_eligibility(true, 200_000, 144, 145).is_err());
        assert!(collapse_eligibility(true, 200_000, 145, 145).is_ok());
    }

    #[test]
    fn collapse_counts_neutral_suns_against_you() {
        // 143 friendly + 2 unowned = no control. Neutral suns are in `total` but never
        // in `friendly`, so an unconquered neutral blocks exactly like an enemy.
        assert!(collapse_eligibility(true, 200_000, 143, 145).is_err());
    }

    #[test]
    fn collapse_with_no_suns_is_allowed() {
        // Cannot arise from generation, but it falls out of the arithmetic rather than
        // panicking. Pinned so nobody "fixes" it into a special case.
        assert!(collapse_eligibility(true, u64::from(BLACK_HOLE_COLLAPSE_THRESHOLD), 0, 0).is_ok());
    }

    #[test]
    fn collapse_rejections_are_distinct() {
        // Guards against a copy-paste in the three error messages — the client surfaces
        // none of them, so a wrong string is invisible until someone reads the logs.
        let no_own = collapse_eligibility(false, 200_000, 145, 145).unwrap_err();
        let no_probes = collapse_eligibility(true, 1, 145, 145).unwrap_err();
        let no_suns = collapse_eligibility(true, 200_000, 1, 145).unwrap_err();
        assert_ne!(no_own, no_probes);
        assert_ne!(no_probes, no_suns);
        assert_ne!(no_own, no_suns);
    }

    #[test]
    fn collapse_checks_ownership_before_everything_else() {
        // A non-owner should be told they don't own it, not how many megaprobes are
        // missing — the latter would leak the garrison of a black hole they don't hold.
        let err = collapse_eligibility(false, 0, 0, 145).unwrap_err();
        assert!(err.contains("own"), "unexpected message: {err}");
    }

    // ─── sun_control_of / collapse_prestige_recipients tests ──────────────

    // Four players, so a galaxy's suns can be split between a clan and an outsider.
    // Byte-ordered on purpose: `friendly_owners` and the recipient list are both sorted,
    // and `me()` sorting first is what would hide a missing sort.
    fn me() -> Identity { Identity::from_byte_array([1; 32]) }
    fn ally() -> Identity { Identity::from_byte_array([2; 32]) }
    fn ally2() -> Identity { Identity::from_byte_array([3; 32]) }
    fn enemy() -> Identity { Identity::from_byte_array([4; 32]) }

    /// The clan group as `galaxy_sun_control` resolves it: always including the caller.
    fn clan(members: &[Identity]) -> HashSet<Identity> {
        members.iter().copied().collect()
    }

    #[test]
    fn sun_control_counts_neutrals_and_enemies_toward_total_only() {
        let suns = [Some(me()), Some(enemy()), None];
        let got = sun_control_of(&clan(&[me()]), &suns);
        assert_eq!((got.friendly, got.total), (1, 3));
        assert_eq!(got.friendly_owners, vec![me()]);
    }

    #[test]
    fn sun_control_counts_allied_suns_as_friendly() {
        // The gate's whole point: a clan that jointly holds every sun can collapse.
        let suns = [Some(me()), Some(ally()), Some(ally2())];
        let got = sun_control_of(&clan(&[me(), ally(), ally2()]), &suns);
        assert_eq!((got.friendly, got.total), (3, 3));
        assert_eq!(got.friendly_owners, vec![me(), ally(), ally2()]);
    }

    #[test]
    fn a_friendly_owner_is_listed_once_however_many_suns_they_hold() {
        // `friendly` is a sun tally, `friendly_owners` a recipient list. Conflating them
        // would pay an ally one prestige level per sun.
        let suns = [Some(ally()), Some(ally()), Some(ally())];
        let got = sun_control_of(&clan(&[me(), ally()]), &suns);
        assert_eq!(got.friendly, 3);
        assert_eq!(got.friendly_owners, vec![ally()]);
    }

    #[test]
    fn friendly_owners_come_out_sorted() {
        // The suns arrive in table order, and the recipients are logged in list order.
        let suns = [Some(ally2()), Some(me()), Some(ally())];
        let got = sun_control_of(&clan(&[me(), ally(), ally2()]), &suns);
        assert_eq!(got.friendly_owners, vec![me(), ally(), ally2()]);
    }

    #[test]
    fn an_empty_galaxy_is_fully_controlled_by_nobody() {
        // `required_friendly_suns(0) == 0`, so this passes the gate with no owners at all
        // (see `collapse_with_no_suns_is_allowed`).
        let got = sun_control_of(&clan(&[me()]), &[]);
        assert_eq!((got.friendly, got.total), (0, 0));
        assert!(got.friendly_owners.is_empty());
    }

    #[test]
    fn a_clanless_collapser_is_paid_alone() {
        let suns = [Some(me()), Some(me())];
        let got = sun_control_of(&clan(&[me()]), &suns);
        assert_eq!(collapse_prestige_recipients(me(), &got.friendly_owners), vec![me()]);
    }

    #[test]
    fn every_ally_holding_a_sun_is_paid() {
        let suns = [Some(me()), Some(ally()), Some(ally2()), Some(enemy()), None];
        let got = sun_control_of(&clan(&[me(), ally(), ally2()]), &suns);
        assert_eq!(
            collapse_prestige_recipients(me(), &got.friendly_owners),
            vec![me(), ally(), ally2()],
        );
    }

    #[test]
    fn the_collapser_is_paid_even_holding_no_sun() {
        // They own the black hole, which is the part the gate cannot be met without. A
        // clan can hold every sun for a member who holds none.
        let suns = [Some(ally())];
        let got = sun_control_of(&clan(&[me(), ally()]), &suns);
        assert_eq!(collapse_prestige_recipients(me(), &got.friendly_owners), vec![me(), ally()]);
        // And in an empty galaxy, where nobody holds anything.
        assert_eq!(collapse_prestige_recipients(me(), &[]), vec![me()]);
    }

    #[test]
    fn the_collapser_is_never_paid_twice() {
        // They are in their own clan group, so they are already in `friendly_owners`
        // whenever they hold a sun.
        assert_eq!(collapse_prestige_recipients(me(), &[me()]), vec![me()]);
    }

    #[test]
    fn a_recipient_list_is_sorted_wherever_the_collapser_belongs() {
        // The collapser is inserted in place, not appended: the list is a log-insertion
        // order, and `enemy()` sorting last must stay last.
        assert_eq!(
            collapse_prestige_recipients(ally2(), &[ally(), enemy()]),
            vec![ally(), ally2(), enemy()],
        );
    }

    // ─── gift_eligibility tests ───────────────────────────────────────────

    // The four facts, spelled out once so each test below reads as one deviation from a
    // gift that would otherwise go through.
    fn giver() -> Identity { Identity::from_byte_array([1; 32]) }
    fn clanmate() -> Identity { Identity::from_byte_array([2; 32]) }

    #[test]
    fn a_gift_to_a_live_clanmate_is_allowed() {
        assert!(gift_eligibility(giver(), clanmate(), true, true).is_ok());
    }

    #[test]
    fn you_cannot_give_a_body_to_yourself() {
        assert!(gift_eligibility(giver(), giver(), true, true).is_err());
    }

    #[test]
    fn you_cannot_give_to_a_player_who_is_gone() {
        // Covers both "no player row" and "eliminated", which the caller folds into one
        // fact. An eliminated player still has clan membership — `release_player_assets`
        // does not drop it — so without this branch they could be handed a body.
        assert!(gift_eligibility(giver(), clanmate(), false, true).is_err());
    }

    #[test]
    fn you_cannot_give_to_a_non_clanmate() {
        assert!(gift_eligibility(giver(), clanmate(), true, false).is_err());
    }

    #[test]
    fn gift_rejections_are_distinct() {
        // Same guard as `collapse_rejections_are_distinct`: a copy-pasted message is
        // invisible until someone reads the logs.
        let myself = gift_eligibility(giver(), giver(), true, true).unwrap_err();
        let gone = gift_eligibility(giver(), clanmate(), false, true).unwrap_err();
        let stranger = gift_eligibility(giver(), clanmate(), true, false).unwrap_err();
        let all = [&myself, &gone, &stranger];
        for (i, a) in all.iter().enumerate() {
            for b in &all[i + 1..] {
                assert_ne!(a, b);
            }
        }
    }

    #[test]
    fn gift_checks_self_before_everything_else() {
        // Load-bearing order, not a preference. `are_allied` short-circuits `a == b` to
        // true, so a player giving to themselves passes the clanmate check; if the self
        // branch moved below it, self-gifting would be caught only by whichever branch
        // happened to be next, or not at all.
        let err = gift_eligibility(giver(), giver(), false, false).unwrap_err();
        assert!(err.contains("already own"), "unexpected message: {err}");
    }

    // ─── spawn clearance tests ────────────────────────────────────────────
    //
    // These pin `clear_ring_candidates` against the two ways a faster implementation is
    // likely to break it: testing candidates before the rejection grids are complete (which
    // depends on the order bodies arrive in), and returning early on the first hit (which
    // would collapse every spawn onto one body).

    /// A neutral body of the galaxy being searched.
    fn ring_body(x: i32, y: i32) -> SpawnBody {
        SpawnBody { x, y, owned: false, in_galaxy: true }
    }

    /// Positions of the returned candidates, sorted so two runs can be compared as sets.
    fn candidate_set(candidates: &[Vec2]) -> Vec<(i32, i32)> {
        let mut out: Vec<(i32, i32)> = candidates.iter().map(|v| (v.x, v.y)).collect();
        out.sort_unstable();
        out
    }

    /// Distance from the galaxy centre at which the spawn ring starts, as the function
    /// computes it. Derived rather than hard-coded so retuning the frac can't silently
    /// invalidate the boundary tests below.
    fn ring_min_radius() -> i32 {
        (GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS as f64) as i32
    }

    #[test]
    fn owned_planet_rejects_a_candidate_regardless_of_scan_order() {
        // The exact failure a fused build-and-test pass would produce: the owned planet
        // that should reject this candidate sits AFTER it in the slice. Both orderings must
        // reject, or players spawn inside established territory.
        let candidate = ring_body(200, 0);
        let mut owned = ring_body(200, 10); // 10 GU away, well inside SPAWN_ENEMY_CLEAR_RADIUS
        owned.owned = true;

        let owned_last = clear_ring_candidates(&[candidate, owned], &[], 0, 0);
        let owned_first = clear_ring_candidates(&[owned, candidate], &[], 0, 0);

        assert!(owned_last.is_empty(), "candidate survived an owned planet later in the slice");
        assert!(owned_first.is_empty(), "candidate survived an owned planet earlier in the slice");
    }

    #[test]
    fn candidate_set_is_independent_of_body_order() {
        let mut owned = ring_body(-200, 5);
        owned.owned = true;
        let bodies = [
            ring_body(200, 0),      // clear
            owned,                  // rejects (-200, 0)
            ring_body(-200, 0),     // rejected by `owned`
            ring_body(0, -200),     // clear
            ring_body(50, 0),       // inside the ring
        ];

        let forward = candidate_set(&clear_ring_candidates(&bodies, &[], 0, 0));
        let mut reversed_bodies = bodies;
        reversed_bodies.reverse();
        let reversed = candidate_set(&clear_ring_candidates(&reversed_bodies, &[], 0, 0));
        let mut rotated_bodies = bodies;
        rotated_bodies.rotate_left(3);
        let rotated = candidate_set(&clear_ring_candidates(&rotated_bodies, &[], 0, 0));

        assert_eq!(forward, vec![(0, -200), (200, 0)]);
        assert_eq!(forward, reversed);
        assert_eq!(forward, rotated);
    }

    #[test]
    fn owned_planet_at_exactly_the_clear_radius_rejects() {
        // The check is `<= r2`, so a planet sitting exactly on the radius counts as inside.
        let candidate = ring_body(200, 0);
        let mut owned = ring_body(200 + SPAWN_ENEMY_CLEAR_RADIUS, 0);
        owned.owned = true;
        assert!(clear_ring_candidates(&[candidate, owned], &[], 0, 0).is_empty());
    }

    #[test]
    fn owned_planet_one_beyond_the_clear_radius_does_not_reject() {
        let candidate = ring_body(200, 0);
        let mut owned = ring_body(200 + SPAWN_ENEMY_CLEAR_RADIUS + 1, 0);
        owned.owned = true;
        assert_eq!(
            candidate_set(&clear_ring_candidates(&[candidate, owned], &[], 0, 0)),
            vec![(200, 0)]
        );
    }

    #[test]
    fn home_at_exactly_the_spawn_spacing_is_accepted() {
        // The home check is `< min_dist`, so exactly PLAYER_SPAWN_SPACING away is far enough.
        let candidate = ring_body(200, 0);
        let homes = [(200 + PLAYER_SPAWN_SPACING, 0)];
        assert_eq!(
            candidate_set(&clear_ring_candidates(&[candidate], &homes, 0, 0)),
            vec![(200, 0)]
        );
    }

    #[test]
    fn home_one_inside_the_spawn_spacing_rejects() {
        let candidate = ring_body(200, 0);
        let homes = [(200 + PLAYER_SPAWN_SPACING - 1, 0)];
        assert!(clear_ring_candidates(&[candidate], &homes, 0, 0).is_empty());
    }

    #[test]
    fn an_eliminated_players_home_stops_blocking_spawns() {
        // A decayed guest's `player` row is never deleted and keeps its old `home_x`/`home_y`,
        // so counting it retired that patch of ring permanently — enough of them and the
        // galaxy could never take another spawn even with every planet back to neutral.
        let home = (200 + PLAYER_SPAWN_SPACING - 1, 0);
        assert_eq!(blocking_homes([(true, home.0, home.1)].into_iter()), Vec::new());

        let candidate = ring_body(200, 0);
        let live = blocking_homes([(false, home.0, home.1)].into_iter());
        let dead = blocking_homes([(true, home.0, home.1)].into_iter());
        assert!(clear_ring_candidates(&[candidate], &live, 0, 0).is_empty());
        assert_eq!(
            candidate_set(&clear_ring_candidates(&[candidate], &dead, 0, 0)),
            vec![(200, 0)]
        );
    }

    #[test]
    fn a_live_players_home_still_blocks_alongside_an_eliminated_one() {
        // The filter drops rows, it does not drop the rule: one live home in the list is
        // still enough to reject a candidate inside its spacing.
        let homes = blocking_homes(
            [(true, 0, 0), (false, 200 + PLAYER_SPAWN_SPACING - 1, 0)].into_iter(),
        );
        assert_eq!(homes, vec![(200 + PLAYER_SPAWN_SPACING - 1, 0)]);
        assert!(clear_ring_candidates(&[ring_body(200, 0)], &homes, 0, 0).is_empty());
    }

    #[test]
    fn bodies_inside_the_ring_are_never_candidates() {
        let inside = ring_body(ring_min_radius() - 1, 0);
        let outside = ring_body(ring_min_radius() + 1, 0);
        assert_eq!(
            candidate_set(&clear_ring_candidates(&[inside, outside], &[], 0, 0)),
            vec![(ring_min_radius() + 1, 0)]
        );
    }

    #[test]
    fn owned_bodies_are_never_candidates_themselves() {
        // Comets used to need their own case here: they were planet rows, so the spawn
        // search could land a newcomer on one that vanished within the hour. They have their
        // own table now, so no `SpawnBody` can be one.
        let mut owned = ring_body(200, 0);
        owned.owned = true;
        assert!(clear_ring_candidates(&[owned], &[], 0, 0).is_empty());
    }

    #[test]
    fn every_clear_candidate_is_returned_not_just_the_first() {
        // `find_spawn_planet` draws uniformly from this list. An early-exit implementation
        // would return one entry and pin every spawn in the galaxy to the same planet.
        let bodies = [ring_body(200, 0), ring_body(0, 200), ring_body(-200, 0)];
        assert_eq!(clear_ring_candidates(&bodies, &[], 0, 0).len(), 3);
    }

    #[test]
    fn a_planet_in_another_galaxy_never_rejects_a_candidate() {
        // Licenses narrowing the scan to one galaxy: at the closest two galaxies can ever
        // be, their planets are MIN_GAP apart, far outside every rejection radius.
        let min_gap = GALAXY_MIN_SEPARATION - 2 * GALAXY_RADIUS;
        let candidate = ring_body(200, 0);
        let mut foreign = ring_body(200 + min_gap, 0);
        foreign.owned = true;
        foreign.in_galaxy = false;

        assert_eq!(
            candidate_set(&clear_ring_candidates(&[candidate, foreign], &[(200 + min_gap, 0)], 0, 0)),
            vec![(200, 0)]
        );
    }

    #[test]
    fn galaxy_separation_exceeds_every_spawn_rejection_radius() {
        // The invariant the test above rests on. If galaxy spacing is ever retuned below
        // these radii, per-galaxy spawn scanning stops being equivalent to a global one.
        let min_gap = GALAXY_MIN_SEPARATION - 2 * GALAXY_RADIUS;
        assert!(
            min_gap > SPAWN_ENEMY_CLEAR_RADIUS,
            "galaxies are {min_gap} GU apart but enemy territory reaches {SPAWN_ENEMY_CLEAR_RADIUS}"
        );
        assert!(
            min_gap > PLAYER_SPAWN_SPACING,
            "galaxies are {min_gap} GU apart but home spacing reaches {PLAYER_SPAWN_SPACING}"
        );
    }

    #[test]
    fn a_home_outside_the_search_window_never_rejects_a_candidate() {
        // Licenses reading `player` through the `home_x` index over the galaxy's bounding
        // box instead of scanning a table that never loses a row. A candidate lies within
        // GALAXY_RADIUS of the centre and a home rejects one only inside
        // PLAYER_SPAWN_SPACING, so a home the window drops is out of reach of every
        // candidate in the galaxy.
        //
        // Checked against the real rejection grid, not against the arithmetic: the window
        // has to agree with whatever `SpawnRejection` actually does.
        let reach = SPAWN_HOME_SEARCH_REACH;
        // The furthest out a candidate can sit, which is the worst case for the window.
        let candidate = ring_body(GALAXY_RADIUS, 0);
        let inside = candidate_set(&clear_ring_candidates(&[candidate], &[], 0, 0));
        assert_eq!(inside, vec![(candidate.x, 0)], "the candidate is clear with no homes");

        // Every direction, at the first coordinate the window excludes.
        for step in 0..64 {
            let a = step as f64 * std::f64::consts::TAU / 64.0;
            let hx = ((reach + 1) as f64 * a.cos()).round() as i32;
            let hy = ((reach + 1) as f64 * a.sin()).round() as i32;
            assert_eq!(
                candidate_set(&clear_ring_candidates(&[candidate], &[(hx, hy)], 0, 0)),
                inside,
                "a home at ({hx}, {hy}) is outside the window but changed the answer"
            );
        }
    }

    #[test]
    fn center_within_measures_the_separation_it_is_asked_for() {
        // The rejection rule new galaxy placement rests on, now that the centres are read
        // once instead of per candidate point.
        let centers = [(0, 0), (10_000, 0)];
        assert!(center_within(&centers, 5, 5, 100), "a centre 7 GU away is within 100");
        assert!(!center_within(&centers, 5_000, 0, 100), "the midpoint is clear of both");
        // Exactly `dist` away is clear: the test is strict, so touching disks are allowed
        // and `GALAXY_MIN_SEPARATION` is the closest two centres may legitimately sit.
        assert!(!center_within(&[(0, 0)], GALAXY_MIN_SEPARATION, 0, GALAXY_MIN_SEPARATION));
        assert!(center_within(&[(0, 0)], GALAXY_MIN_SEPARATION - 1, 0, GALAXY_MIN_SEPARATION));
        assert!(!center_within(&[], 0, 0, GALAXY_MIN_SEPARATION), "nothing rejects in an empty world");
    }

    #[test]
    fn has_spawn_room_agrees_with_the_candidate_list() {
        // Pins the boolean shortcut to the list the real spawn path draws from, so a future
        // early-exit implementation of `has_spawn_room` cannot answer differently.
        let mut owned = ring_body(200, 5);
        owned.owned = true;

        let fixtures: Vec<(&str, Vec<SpawnBody>, Vec<(i32, i32)>)> = vec![
            ("empty world", vec![], vec![]),
            ("one clear body", vec![ring_body(200, 0)], vec![]),
            ("only inside the ring", vec![ring_body(50, 0)], vec![]),
            ("blocked by owner", vec![ring_body(200, 0), owned], vec![]),
            ("blocked by home", vec![ring_body(200, 0)], vec![(200, 0)]),
            ("mixed", vec![ring_body(200, 0), ring_body(50, 0)], vec![]),
        ];

        for (label, bodies, homes) in fixtures {
            assert_eq!(
                has_spawn_room(&bodies, &homes, 0, 0),
                !clear_ring_candidates(&bodies, &homes, 0, 0).is_empty(),
                "{label}: has_spawn_room disagreed with clear_ring_candidates"
            );
        }
    }

    /// Spacing of the synthetic ring lattice below, in grid units. Chosen so the lattice holds
    /// about as many bodies as a real ring does: the annulus is π(256² − 181²) ≈ 103'000 square
    /// GU, so one body per 64 of them comes to ~1'600, against the ~1'580 planets
    /// `measure_the_rings_share_of_a_galaxy` counts in a generated one.
    const RING_LATTICE_SPACING: i32 = 8;

    /// A spawn ring packed with planets at realistic density, `owned_pct` of them owned.
    ///
    /// The owned ones are picked by a multiplicative hash of each body's index, so the pattern
    /// is deterministic, spread around the whole annulus rather than clumped on one side, and
    /// monotone in `owned_pct`: raising it only ever adds to the owned set, never reshuffles
    /// it. That is what makes a sweep over the percentage meaningful.
    fn ring_lattice(owned_pct: u64) -> Vec<SpawnBody> {
        let rmin = ring_min_radius() as i64;
        let rmax = GALAXY_RADIUS as i64;
        let mut bodies = Vec::new();
        let mut i: u64 = 0;
        let mut y = -GALAXY_RADIUS;
        while y <= GALAXY_RADIUS {
            let mut x = -GALAXY_RADIUS;
            while x <= GALAXY_RADIUS {
                let r2 = (x as i64) * (x as i64) + (y as i64) * (y as i64);
                if r2 >= rmin * rmin && r2 <= rmax * rmax {
                    let owned = i.wrapping_mul(2_654_435_761) % 100 < owned_pct;
                    bodies.push(SpawnBody { x, y, owned, in_galaxy: true });
                    i += 1;
                }
                x += RING_LATTICE_SPACING;
            }
            y += RING_LATTICE_SPACING;
        }
        bodies
    }

    /// The same ring, but owned in `clusters` contiguous blobs rather than scattered.
    ///
    /// Real territory is clustered: a player expands outward from one home, so their planets'
    /// exclusion bubbles overlap each other and the ring stays open far longer than a uniform
    /// scatter suggests. `ring_lattice` is the pessimistic bound and this is the optimistic
    /// one; a real galaxy sits between them, holding a few big estates plus scattered homes.
    fn ring_clusters(owned_pct: u64, clusters: usize) -> Vec<SpawnBody> {
        let mut bodies = ring_lattice(0);
        // Cluster centres spaced evenly around the annulus, at its mid-radius.
        let mid = (ring_min_radius() + GALAXY_RADIUS) as f64 / 2.0;
        let centres: Vec<(f64, f64)> = (0..clusters)
            .map(|k| {
                let t = std::f64::consts::TAU * k as f64 / clusters as f64;
                (mid * t.cos(), mid * t.sin())
            })
            .collect();
        // Own the bodies nearest a centre, growing every blob at once until the share is met.
        let mut by_dist: Vec<(u64, usize)> = bodies
            .iter()
            .enumerate()
            .map(|(i, b)| {
                let d = centres
                    .iter()
                    .map(|&(cx, cy)| {
                        let (dx, dy) = (b.x as f64 - cx, b.y as f64 - cy);
                        dx * dx + dy * dy
                    })
                    .fold(f64::INFINITY, f64::min);
                (d as u64, i)
            })
            .collect();
        by_dist.sort_unstable();
        let take = (bodies.len() as u64 * owned_pct / 100) as usize;
        for &(_, i) in by_dist.iter().take(take) {
            bodies[i].owned = true;
        }
        bodies
    }

    /// How much of the ring can be owned before a joining player has nowhere left to land.
    ///
    /// `SPAWN_ENEMY_CLEAR_RADIUS` keeps a spawn clear of enemy territory, but its exclusion
    /// AREA grows with the square of the radius and only about three such bubbles fit across
    /// the ring's ~75 GU width, so raising it trades "newcomers land with room to grow" against
    /// "newcomers land at all". This prints where that line currently falls. Ignored: it is a
    /// measurement, and its value is in comparing two runs at different radii.
    ///
    /// Run with `cargo test measure_where_the_ring -- --ignored --nocapture`. The curve goes
    /// through the log crate (visible when a logger is active, no-op otherwise); the two points
    /// on it that must not regress are asserted in
    /// `a_realistically_owned_ring_still_has_somewhere_to_spawn` instead.
    #[test]
    #[ignore]
    fn measure_where_the_ring_runs_out_of_spawn_room() {
        // Via the log crate and a built string: `spacetime build` rejects the print macros
        // anywhere in the module, test code included. Same shape as `print_example_map`.
        use std::fmt::Write;
        let mut out = String::new();
        writeln!(
            out,
            "clear radius {SPAWN_ENEMY_CLEAR_RADIUS} GU, home spacing {PLAYER_SPAWN_SPACING} GU",
        ).unwrap();
        writeln!(out, "{:>5} {:>10} {:>10} {:>10}", "owned", "scattered", "6 estates", "3 estates").unwrap();
        for pct in (0..=50).step_by(5) {
            let clear = |bodies: Vec<SpawnBody>| clear_ring_candidates(&bodies, &[], 0, 0).len();
            writeln!(
                out,
                "{pct:4}% {:10} {:10} {:10}",
                clear(ring_lattice(pct)),
                clear(ring_clusters(pct, 6)),
                clear(ring_clusters(pct, 3)),
            ).unwrap();
        }
        log::info!("{}", out);
    }

    #[test]
    fn a_realistically_owned_ring_still_has_somewhere_to_spawn() {
        // The guard on SPAWN_ENEMY_CLEAR_RADIUS. Its exclusion area grows with the square of
        // the radius, so raising it far enough leaves a busy galaxy with no legal spawn at all
        // and every join drops into the "world is being generated" retry instead.
        // `measure_where_the_ring_runs_out_of_spawn_room` prints the whole curve; these are the
        // two points on it that must not regress.

        // The bounds are calibrated against that curve so they actually bite: at the current
        // 28 GU these read 438 and 109, at 40 GU they fall to 216 and 22. Bounds set merely
        // "somewhere below today's value" passed at 40 GU too and guarded nothing.

        // Territory owned in estates, the ordinary shape of a lived-in galaxy: neighbouring
        // planets share one exclusion zone, so half the ring can be claimed with plenty of rim
        // still open between them. A canary rather than a playability floor — 300 is well
        // above the point where estates alone would make a galaxy unspawnable.
        let estates = clear_ring_candidates(&ring_clusters(50, 6), &[], 0, 0).len();
        assert!(estates > 300, "half a ring owned in estates left only {estates} spawn sites");

        // Territory owned as scattered single planets — a galaxy that has taken on many
        // newcomers, each blocking a bubble nothing else overlaps. This is the binding
        // constraint: it is what actually runs a ring to zero, and it does so within a few
        // percent of where it starts to thin. A tenth of the ring claimed must stay healthy.
        let scattered = clear_ring_candidates(&ring_lattice(10), &[], 0, 0).len();
        assert!(scattered > 60, "a tenth of a ring owned scattered left only {scattered} sites");
    }

    // ─── quest condition tests ────────────────────────────────────────────

    /// A fresh spawn holds one planet at level 1 and no sun: nothing is claimable yet.
    #[test]
    fn a_fresh_spawn_satisfies_no_quest() {
        for kind in QUEST_KINDS {
            assert!(
                !quest_satisfied(kind, 1, 0, || 1),
                "quest {kind} was satisfied at spawn"
            );
        }
    }

    #[test]
    fn taking_a_second_planet_satisfies_the_conquer_quest() {
        assert!(!quest_satisfied(QUEST_CONQUER_PLANET, 1, 0, || 1));
        assert!(quest_satisfied(QUEST_CONQUER_PLANET, 2, 0, || 1));
    }

    #[test]
    fn the_expand_quest_needs_five_planets() {
        assert!(!quest_satisfied(QUEST_EXPAND, QUEST_EXPAND_PLANET_COUNT - 1, 0, || 1));
        assert!(quest_satisfied(QUEST_EXPAND, QUEST_EXPAND_PLANET_COUNT, 0, || 1));
    }

    /// A fresh spawn must be able to finish the expand quest from its starter cluster
    /// alone: the home planet plus the neutrals `establish_home` guarantees nearby.
    #[test]
    fn the_starter_cluster_covers_the_expand_quest() {
        assert!(1 + STARTER_CLUSTER_MIN_PLANETS >= QUEST_EXPAND_PLANET_COUNT);
    }

    /// Gather is an arrival event, which holdings cannot show.
    #[test]
    fn holdings_never_close_the_gather_quest() {
        assert!(!quest_satisfied(QUEST_GATHER, 20, 1, || 10));
    }

    fn done_set(kinds: &[u8]) -> HashSet<u8> {
        kinds.iter().copied().collect()
    }

    #[test]
    fn nothing_closes_without_a_condition_or_a_later_step() {
        assert!(quests_to_complete(&done_set(&[]), |_| false).is_empty());
    }

    #[test]
    fn a_satisfied_step_closes_only_itself_and_what_precedes_it() {
        let closed = quests_to_complete(&done_set(&[]), |k| k == QUEST_EXPAND);
        assert_eq!(closed, vec![QUEST_EXPAND, QUEST_CONQUER_PLANET]);
    }

    /// An account that finished the old three-quest tutorial holds conquer, upgrade and sun.
    /// The two steps inserted before the sun must close for it, whatever it owns today.
    #[test]
    fn the_old_tutorial_closes_the_inserted_steps() {
        let done = done_set(&[QUEST_CONQUER_PLANET, QUEST_UPGRADE_PLANET, QUEST_CONQUER_SUN]);
        let mut closed = quests_to_complete(&done, |k| panic!("asked about quest {k}"));
        closed.sort();
        assert_eq!(closed, vec![QUEST_EXPAND, QUEST_GATHER]);
    }

    /// Upgrading on the home planet's own production skips gathering; it must not be asked for.
    #[test]
    fn an_upgrade_closes_the_gather_step_in_the_same_pass() {
        let done = done_set(&[QUEST_CONQUER_PLANET, QUEST_EXPAND]);
        let closed = quests_to_complete(&done, |k| k == QUEST_UPGRADE_PLANET);
        assert_eq!(closed, vec![QUEST_UPGRADE_PLANET, QUEST_GATHER]);
    }

    #[test]
    fn a_fresh_skip_records_every_quest_in_order() {
        assert_eq!(quests_to_skip(&done_set(&[])), QUEST_KINDS.to_vec());
    }

    #[test]
    fn a_skip_records_only_what_is_missing() {
        let done = done_set(&[QUEST_CONQUER_PLANET, QUEST_GATHER]);
        assert_eq!(quests_to_skip(&done), vec![QUEST_EXPAND, QUEST_UPGRADE_PLANET, QUEST_CONQUER_SUN]);
    }

    #[test]
    fn a_finished_tutorial_has_nothing_to_skip() {
        assert!(quests_to_skip(&done_set(&QUEST_KINDS)).is_empty());
    }

    #[test]
    fn quest_kinds_are_distinct() {
        let unique: std::collections::HashSet<u8> = QUEST_KINDS.iter().copied().collect();
        assert_eq!(unique.len(), QUEST_KINDS.len());
    }

    #[test]
    fn the_upgrade_quest_needs_a_planet_above_level_one() {
        assert!(!quest_satisfied(QUEST_UPGRADE_PLANET, 9, 0, || 1));
        assert!(quest_satisfied(QUEST_UPGRADE_PLANET, 1, 0, || 2));
    }

    #[test]
    fn the_sun_quest_needs_one_sun() {
        assert!(!quest_satisfied(QUEST_CONQUER_SUN, 20, 0, || 10));
        assert!(quest_satisfied(QUEST_CONQUER_SUN, 1, 1, || 1));
    }

    /// The planet scan behind `max_planet_level` is the expensive part of `evaluate_quests`,
    /// and it runs on every capture. Only the upgrade quest may pay for it.
    #[test]
    fn the_counter_backed_quests_never_read_the_planet_level() {
        for kind in [QUEST_CONQUER_PLANET, QUEST_EXPAND, QUEST_CONQUER_SUN] {
            quest_satisfied(kind, 5, 1, || panic!("quest {kind} scanned planet levels"));
        }
    }

    #[test]
    fn an_unknown_quest_kind_is_never_satisfied() {
        // Guards the client/server mirror: a kind only the client knows about must not be
        // silently treated as done (and paid for) by a stale server.
        assert!(!quest_satisfied(99, u32::MAX, u32::MAX, || u32::MAX));
    }

    // ─── galaxy provisioning decision tests ───────────────────────────────

    #[test]
    fn a_world_with_no_ready_galaxy_needs_one() {
        assert!(needs_new_galaxy(None, || false));
        assert!(needs_new_galaxy(None, || true));
    }

    #[test]
    fn provisioning_starts_at_exactly_the_prep_threshold() {
        // The check is `>=`, so the threshold itself already triggers a fresh galaxy.
        assert!(needs_new_galaxy(Some(GALAXY_PREP_THRESHOLD), || true));
    }

    #[test]
    fn a_filling_world_with_room_to_spawn_needs_nothing() {
        assert!(!needs_new_galaxy(Some(GALAXY_PREP_THRESHOLD - 0.01), || true));
    }

    #[test]
    fn a_saturated_ring_needs_a_galaxy_even_well_below_the_threshold() {
        // Ring saturation is not the same as occupancy: a handful of spawns can exhaust the
        // ring while the galaxy is still almost entirely neutral.
        assert!(needs_new_galaxy(Some(0.01), || false));
    }

    #[test]
    fn the_ring_search_is_skipped_once_the_threshold_decides() {
        // The ring search walks a galaxy's planets and is the most expensive thing the
        // maintenance tick does. Past the prep threshold the answer cannot change the outcome,
        // so it must not be asked at all — that laziness is the entire point of taking a
        // closure here rather than a bool.
        let asked = std::cell::Cell::new(0u32);
        let probe = || {
            asked.set(asked.get() + 1);
            true
        };

        assert!(needs_new_galaxy(Some(GALAXY_PREP_THRESHOLD), probe));
        assert_eq!(asked.get(), 0, "ring search ran even though the threshold already decided");

        let probe2 = || {
            asked.set(asked.get() + 1);
            true
        };
        assert!(!needs_new_galaxy(Some(GALAXY_PREP_THRESHOLD - 0.01), probe2));
        assert_eq!(asked.get(), 1, "ring search was skipped when it was the deciding factor");
    }

    #[test]
    fn spawnable_excludes_galaxies_at_capacity() {
        // `<` is strict, so a galaxy sitting exactly at the cap is full.
        let fracs = [(1, GALAXY_OCCUPANCY_FULL), (2, GALAXY_OCCUPANCY_FULL - 0.01)];
        assert_eq!(spawnable_ordered(&fracs), vec![2]);
    }

    #[test]
    fn spawnable_is_ordered_emptiest_first() {
        // Fractions are written as shares of the cap rather than as bare numbers: this is an
        // ordering test, and hard-coded magnitudes silently became "everything is over
        // capacity" (so the expected order was vacuously empty) when the cap was retuned.
        let cap = GALAXY_OCCUPANCY_FULL;
        let fracs = [(1, cap * 0.8), (2, cap * 0.2), (3, cap * 0.5)];
        assert_eq!(spawnable_ordered(&fracs), vec![2, 3, 1]);
    }

    #[test]
    fn spawnable_keeps_input_order_for_equal_occupancy() {
        // `resolve_spawn` takes the first entry with ring room. The sort must be stable, or
        // equally empty galaxies swap places between ticks and joining players follow.
        //
        // The tie run is deliberately longer than 20 entries: `sort_unstable` degrades to an
        // insertion sort below that, which is stable by accident, so a short fixture would
        // pass against either sort and prove nothing.
        // Shares of the cap, not bare numbers — see `spawnable_is_ordered_emptiest_first`.
        let mut fracs: Vec<(u64, f64)> =
            (0..40u64).map(|i| (100 - i, GALAXY_OCCUPANCY_FULL * 0.5)).collect();
        fracs.push((1, GALAXY_OCCUPANCY_FULL * 0.25));

        let expected: Vec<u64> = std::iter::once(1).chain((0..40u64).map(|i| 100 - i)).collect();
        assert_eq!(spawnable_ordered(&fracs), expected);
    }

    #[test]
    fn readiest_fraction_is_the_minimum_or_none() {
        assert_eq!(readiest_fraction(&[]), None);
        assert_eq!(readiest_fraction(&[0.4, 0.1, 0.25]), Some(0.1));
        assert_eq!(readiest_fraction(&[0.3]), Some(0.3));
    }

    // ── Sorting galaxies into the two kinds ───────────────────────────────────
    //
    // `accepts_spawns` and `is_free_open_galaxy` split the ready galaxies on the toll, and
    // the maintenance tick keeps one of each around. `spawn_galaxy_fractions` and
    // `free_open_galaxy_exists` are the DB-bound halves and are covered end-to-end in
    // client/tests/galaxy-provisioning.spec.ts; the projection is modelled here with the
    // filter written out, the way the tick composes it.

    /// The spawn side of the tick: `(id, frac)` for the galaxies that still shelter spawns.
    fn spawn_projection(galaxies: &[(u64, u32, f64)]) -> Vec<(u64, f64)> {
        galaxies.iter()
            .filter(|(_, pct, _)| accepts_spawns(*pct))
            .map(|(id, _, frac)| (*id, *frac))
            .collect()
    }

    #[test]
    fn only_a_galaxy_whose_shield_still_holds_accepts_spawns() {
        assert!(accepts_spawns(UNREACHABLE_LOSS_PCT));
        assert!(!accepts_spawns(99));
        assert!(!accepts_spawns(90));
        assert!(!accepts_spawns(0));
    }

    #[test]
    fn a_shield_that_has_begun_to_decay_no_longer_accepts_spawns() {
        // One point of decay means the border already lets a swarm through, so the galaxy
        // has stopped being somewhere it is safe to put a brand-new player. A lenient
        // "mostly shielded" threshold here would place them in a galaxy invadable at 1%
        // loss, which is the one thing this rule exists to prevent.
        assert!(!accepts_spawns(UNREACHABLE_LOSS_PCT - 1));
        // Complementary by construction, for a galaxy nobody has won: every toll is exactly
        // one of the two.
        for pct in 0..=UNREACHABLE_LOSS_PCT {
            assert_ne!(
                accepts_spawns(pct),
                is_free_open_galaxy(pct, false),
                "toll {pct} is both or neither",
            );
        }
    }

    #[test]
    fn an_unshielded_galaxy_is_never_a_spawn_target_however_empty_it_is() {
        // The ordering is emptiest-first and a freshly generated open galaxy is always the
        // emptiest thing in the world, so leaving the toll out of the projection would send
        // every joining player straight into the galaxy meant to be attacked.
        let galaxies = [(1u64, 0u32, 0.0), (2, UNREACHABLE_LOSS_PCT, GALAXY_OCCUPANCY_FULL * 0.8)];
        assert_eq!(spawnable_ordered(&spawn_projection(&galaxies)), vec![2]);
    }

    #[test]
    fn an_empty_unshielded_galaxy_does_not_hold_the_prep_threshold_down() {
        // Feeding every ready galaxy to the threshold would pin the readiest fraction at the
        // open galaxy's 0.0 forever, so the eager pre-provisioning would never fire and the
        // world would only ever notice it needs a spawn galaxy once joins were already
        // failing.
        let galaxies = [(1u64, 0u32, 0.0), (2, UNREACHABLE_LOSS_PCT, 0.4)];
        let fracs: Vec<f64> = spawn_projection(&galaxies).into_iter().map(|(_, f)| f).collect();
        assert_eq!(readiest_fraction(&fracs), Some(0.4));
    }

    #[test]
    fn an_open_galaxy_whose_core_has_fallen_is_no_longer_free() {
        // Taking the core is what retires a galaxy as the attack target and makes the world
        // provision the next one. Nothing else about the galaxy enters into it: a rim owned
        // end to end still leaves it winnable, and therefore still the target.
        assert!(!is_free_open_galaxy(0, true));
        assert!(is_free_open_galaxy(0, false));
        assert!(is_free_open_galaxy(90, false));
        // A galaxy still sheltering spawns is never the attack target, empty or not.
        assert!(!is_free_open_galaxy(UNREACHABLE_LOSS_PCT, false));
    }

    // ── Which kind the world is short of ──────────────────────────────────────

    #[test]
    fn a_missing_spawn_galaxy_is_provisioned_before_a_missing_open_one() {
        // Only one galaxy generates at a time. A world with nothing accepting spawns parks
        // every joining player on the landing screen for the client's whole retry budget,
        // while a missing attack target costs an established player one tick.
        assert_eq!(galaxy_need(None, || false, || false), Some(GalaxyKind::Protected));
    }

    #[test]
    fn an_open_galaxy_is_provisioned_once_the_spawn_side_is_satisfied() {
        // Without this arm the feature ships silently doing nothing.
        assert_eq!(galaxy_need(Some(0.0), || true, || false), Some(GalaxyKind::Open));
    }

    #[test]
    fn a_world_with_a_spawn_galaxy_and_a_free_open_one_provisions_nothing() {
        // An unconditional create here would add a galaxy every
        // GALAXY_MAINTENANCE_INTERVAL_MS forever.
        assert_eq!(galaxy_need(Some(0.0), || true, || true), None);
    }

    #[test]
    fn neither_disk_walk_runs_once_the_prep_threshold_has_decided() {
        // Both probes walk disks. Past the prep threshold the spawn side is already decided
        // and the open side cannot change the outcome, so neither must be asked — that
        // laziness is why both are closures rather than bools.
        let asked = std::cell::Cell::new(0u32);
        let probe = || {
            asked.set(asked.get() + 1);
            true
        };
        let open_probe = || {
            asked.set(asked.get() + 1);
            true
        };

        assert_eq!(
            galaxy_need(Some(GALAXY_PREP_THRESHOLD), probe, open_probe),
            Some(GalaxyKind::Protected),
        );
        assert_eq!(asked.get(), 0, "a disk walk ran even though the threshold already decided");
    }

    // ─── meteorite placement tests ────────────────────────────────────────

    #[test]
    fn meteorite_placement_stays_inside_the_disk() {
        // Sweep the roll space; every offset must satisfy dx² + dy² <= R². The rim rolls
        // are the ones that matter — `round` can push a point one unit past the edge, and
        // a meteorite outside the disk would sit in the void between galaxies.
        for i in 0..=100u32 {
            for j in 0..=100u32 {
                let (dx, dy) = disk_offset_from_rolls(i as f64 / 100.0, j as f64 / 100.0, GALAXY_RADIUS);
                assert!(
                    dx * dx + dy * dy <= GALAXY_RADIUS * GALAXY_RADIUS,
                    "({dx}, {dy}) escaped the disk for rolls ({i}, {j})"
                );
            }
        }
    }

    #[test]
    fn meteorite_placement_is_area_uniform_not_core_biased() {
        // `sqrt(u1)` is what makes this uniform over area rather than over radius. Half
        // the disk's area lies outside r = R/√2 (the spawn ring), so half the placements
        // must land there. Without the sqrt only ~29% would, and most meteorites would
        // appear in the core behind a 200-1000 probe garrison.
        let ring2 = (GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS as f64).powi(2);
        let samples = 1000;
        let in_ring = (0..samples)
            .filter(|i| {
                let u1 = (*i as f64 + 0.5) / samples as f64;
                let (dx, dy) = disk_offset_from_rolls(u1, 0.123, GALAXY_RADIUS);
                (dx * dx + dy * dy) as f64 >= ring2
            })
            .count();
        let frac = in_ring as f64 / samples as f64;
        assert!((frac - 0.5).abs() < 0.02, "expected ~50% in the spawn ring, got {frac}");
    }

    #[test]
    fn meteorite_garrison_scales_toward_the_core() {
        // The reward is fixed at 1 credit, so distance from the core is the entire price
        // curve: a rim meteorite is a free grab, a core one is a siege. This pins the
        // bounds `initial_neutral_probe_count` rolls between at each end.
        assert_eq!(core_proximity(0, 0, 0, 0), 1.0);
        assert_eq!(core_proximity(GALAXY_RADIUS, 0, 0, 0), 0.0);
        // Anywhere in the outer spawn ring the band is flat at the rim values.
        let ring_edge = (GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS as f64).ceil() as i32;
        assert_eq!(core_proximity(ring_edge, 0, 0, 0), 0.0);
        assert!(NEUTRAL_PROBE_RIM_MAX < NEUTRAL_PROBE_CORE_MIN);
    }

    #[test]
    fn meteorite_steady_state_fits_under_the_cap() {
        // Four alive per galaxy at equilibrium (60 min life / 15 min interval). The cap is
        // only a drift guard, so it must stay clear of the steady state — set them equal
        // and the spawner starts dropping meteorites on the boundary tick.
        let steady = (METEORITE_LIFETIME_MS / METEORITE_SPAWN_INTERVAL_MS) as usize;
        assert!(
            METEORITE_MAX_PER_GALAXY > steady,
            "cap {METEORITE_MAX_PER_GALAXY} does not clear the steady state {steady}"
        );
    }

    // ─── referral tests ───────────────────────────────────────────────────

    #[test]
    fn referral_pays_only_at_or_past_the_bar() {
        assert!(!referral_payable(false, 0));
        assert!(!referral_payable(false, REFERRAL_QUALIFY_TOTAL_ENERGY - 1));
        assert!(referral_payable(false, REFERRAL_QUALIFY_TOTAL_ENERGY));
        assert!(referral_payable(false, REFERRAL_QUALIFY_TOTAL_ENERGY * 10));
    }

    #[test]
    fn referral_never_pays_twice() {
        // `paid` is the only thing standing between the once-a-minute sweep and an
        // unbounded credit faucet: the row stays visible to `process_referral_rewards`
        // until it flips, and the invitee's energy only keeps climbing.
        assert!(!referral_payable(true, REFERRAL_QUALIFY_TOTAL_ENERGY));
        assert!(!referral_payable(true, u64::MAX));
    }

    #[test]
    fn referral_campaign_multiplies_only_while_one_runs() {
        let a = promo::Active { id: "valentines".into(), start: 0, end: 1 };
        assert_eq!(referral_multiplier(Some(&a)), REFERRAL_CAMPAIGN_MULTIPLIER);
        assert_eq!(referral_multiplier(None), 1);
    }

    // ─── promotion calendar ───────────────────────────────────────────────

    fn utc(s: &str) -> i64 {
        crate::balance_codegen::parse_utc_instant("t", s)
    }

    #[test]
    fn promo_utc_year_round_trips() {
        for (s, y) in [("1970-01-01T00:00Z", 1970), ("2026-12-31T23:59Z", 2026), ("2027-01-01T00:00Z", 2027), ("2028-02-29T12:00Z", 2028)] {
            assert_eq!(promo::utc_year(utc(s)), y, "{s}");
        }
    }

    #[test]
    fn promo_hash_matches_the_typescript_pins() {
        // The same pins as `hash32` in client/src/packSale.test.ts.
        assert_eq!(promo::hash32(0), 2_462_723_854);
        assert_eq!(promo::hash32(1), 2_527_132_011);
        assert_eq!(promo::hash32(12345), 1_200_724_404);
    }

    #[test]
    fn valentines_runs_every_year() {
        for y in 2027..2031 {
            let start = utc(&format!("{y}-02-14T00:00Z"));
            let a = promo::active_invite_campaign(start).expect("campaign");
            assert_eq!(a.id, "valentines");
            assert_eq!(a.end, start + 72 * promo::HOUR_MS);
            assert!(promo::active_invite_campaign(a.end).map_or(true, |b| b.id != "valentines"));
        }
    }

    #[test]
    fn random_sales_are_dropped_near_fixed_invite_events() {
        let gap = balance::IRREGULAR_SALE.min_gap_ms;
        let (mut t, end) = (utc("2026-10-05T00:00Z"), utc("2031-01-01T00:00Z"));
        let mut checked = 0;
        while t < end {
            if let Some(s) = promo::active_sale(t) {
                if s.id.starts_with("irregular") {
                    checked += 1;
                    for p in balance::REFERRAL_FIXED_CAMPAIGNS.iter() {
                        assert!(promo::fixed_windows(p, s.start - gap, s.end + gap).is_empty(), "{s:?} near {}", p.id);
                    }
                }
            }
            t += promo::HOUR_MS;
        }
        assert!(checked > 0);
        // The case that prompted the rule: without it, a random sale runs 12-14 Feb 2027,
        // into Valentine's.
        assert_eq!(promo::active_sale(utc("2027-02-13T00:00Z")), None);
    }

    #[test]
    fn random_campaigns_keep_their_distance_from_sales() {
        let gap = balance::REFERRAL_IRREGULAR_CAMPAIGN.min_gap_ms;
        let (mut t, end) = (utc("2026-10-05T00:00Z"), utc("2029-01-01T00:00Z"));
        let mut random_hours = 0;
        while t < end {
            if let Some(c) = promo::active_invite_campaign(t) {
                if c.id.starts_with("irregular") {
                    random_hours += 1;
                    assert!(promo::sale_windows_between(c.start - gap, c.end + gap).is_empty(), "{c:?}");
                }
            }
            t += promo::HOUR_MS;
        }
        // Retries keep skipped cycles rare: nearly every 28-day cycle runs its 48 hours.
        let cycles = (end - utc("2026-10-05T00:00Z")) / balance::REFERRAL_IRREGULAR_CAMPAIGN.cycle_ms;
        assert!(random_hours >= (cycles - 3) * 48, "{random_hours} hours over {cycles} cycles");
    }

    #[test]
    fn referral_campaign_doubles_the_reward() {
        assert_eq!(REFERRAL_CAMPAIGN_MULTIPLIER, 2);
        assert_eq!(referral_reward(1), REFERRAL_REWARD_CREDITS);
        assert_eq!(referral_reward(REFERRAL_CAMPAIGN_MULTIPLIER), 2 * REFERRAL_REWARD_CREDITS);
    }

    #[test]
    fn referral_code_alphabet_has_no_ambiguous_glyphs() {
        // A code gets read aloud and retyped, so the glyph pairs that get confused must
        // not be in it at all.
        for bad in b"IO01" {
            assert!(
                !REFERRAL_CODE_ALPHABET.contains(bad),
                "{} is ambiguous and must not be in the alphabet",
                *bad as char
            );
        }
        assert_eq!(REFERRAL_CODE_ALPHABET.len(), 32);
        assert!(REFERRAL_CODE_ALPHABET.iter().all(|b| b.is_ascii_uppercase() || b.is_ascii_digit()));
    }

    #[test]
    fn sanitize_referral_code_normalizes_case_and_whitespace() {
        // Links get pasted with stray spaces and typed in lowercase; both must resolve.
        let canonical = referral_code_from_indices(&[0, 1, 2, 3, 4, 5]);
        assert_eq!(sanitize_referral_code(&canonical), Some(canonical.clone()));
        assert_eq!(sanitize_referral_code(&canonical.to_lowercase()), Some(canonical.clone()));
        assert_eq!(sanitize_referral_code(&format!("  {canonical} ")), Some(canonical));
    }

    #[test]
    fn sanitize_referral_code_rejects_malformed_input() {
        assert_eq!(sanitize_referral_code(""), None);
        assert_eq!(sanitize_referral_code("ABCDE"), None); // too short
        assert_eq!(sanitize_referral_code("ABCDEFG"), None); // too long
        assert_eq!(sanitize_referral_code("ABC-EF"), None); // not in the alphabet
        assert_eq!(sanitize_referral_code("ABCDEÜ"), None); // multi-byte, and not ASCII
        // The ambiguous glyphs are rejected rather than mapped onto their lookalikes: a
        // code containing one was never issued, so accepting it would only mask a typo.
        assert_eq!(sanitize_referral_code("ABCDE0"), None);
        assert_eq!(sanitize_referral_code("ABCDEO"), None);
    }

    #[test]
    fn generated_codes_round_trip_through_the_sanitizer() {
        // The generator and the parser are the two halves of one contract. If either
        // drifts — a longer code, a glyph added to the alphabet — every link this build
        // hands out stops resolving, and nothing else in the suite would notice.
        for start in 0..REFERRAL_CODE_ALPHABET.len() {
            let indices: Vec<usize> = (0..REFERRAL_CODE_LEN).map(|i| start + i * 7).collect();
            let code = referral_code_from_indices(&indices);
            assert_eq!(code.len(), REFERRAL_CODE_LEN);
            assert_eq!(sanitize_referral_code(&code), Some(code.clone()), "{code} failed to round trip");
        }
    }

    // ─── command preset tests ─────────────────────────────────────────────

    #[test]
    fn censor_chat_masks_slurs_and_severe_insults() {
        assert_eq!(censor_chat("you are a bitch"), "you are a b****");
        assert_eq!(censor_chat("shut up retard"), "shut up r*****");
        assert_eq!(censor_chat("go kys"), "go k**");
        // Leetspeak stays inside one word, so it is still caught.
        assert!(!censor_chat("you n1gger").contains("n1gger"));
    }

    #[test]
    fn censor_chat_leaves_clean_text_alone() {
        for clean in ["gg, nice attack", "assassin class", "Scunthorpe", "Grüezi mitenand", "你好"] {
            assert_eq!(censor_chat(clean), clean);
        }
    }

    /// Reports from players: each of these used to come out partly masked.
    #[test]
    fn censor_chat_has_no_false_positives_from_player_reports() {
        for clean in [
            // Matched "theass" across the space and the quote.
            "what does the \"Assault\" upgrade do?",
            "the “Assault” upgrade",
            // Spanish: "di cuenta" across words, "apenas" and "darse" inside one word.
            "me di cuenta",
            "apenas tengo tropas",
            "hay que darse prisa",
            "EllGuzzTits",
        ] {
            assert_eq!(censor_chat(clean), clean);
        }
    }

    /// Plain swearing is let through; only slurs and severe insults are masked.
    #[test]
    fn censor_chat_lets_mild_swearing_through() {
        for mild in ["what the fuck", "big ass ship", "oh shit", "damn"] {
            assert_eq!(censor_chat(mild), mild);
        }
    }

    #[test]
    fn censor_chat_masks_only_the_offending_word_and_keeps_the_rest_as_typed() {
        assert_eq!(censor_chat("Grüezi  bitch\tdu  "), "Grüezi  b****\tdu  ");
        assert_eq!(censor_chat("big bitch ship"), "big b**** ship");
    }

    #[test]
    fn clean_chat_content_trims_and_validates_before_masking() {
        assert_eq!(clean_chat_content("  hello  "), Ok("hello".to_string()));
        assert!(clean_chat_content("   ").is_err());
        assert!(clean_chat_content(&"a".repeat(MAX_CHAT_MESSAGE_LENGTH)).is_ok());
        assert!(clean_chat_content(&"a".repeat(MAX_CHAT_MESSAGE_LENGTH + 1)).is_err());
        // Characters, not bytes: each of these letters takes two.
        assert!(clean_chat_content(&"ж".repeat(MAX_CHAT_MESSAGE_LENGTH)).is_ok());
        assert!(clean_chat_content(&"ж".repeat(MAX_CHAT_MESSAGE_LENGTH + 1)).is_err());
    }

    #[test]
    fn clan_names_are_trimmed_and_counted_in_characters() {
        use crate::clan_ops::clean_clan_name;
        assert_eq!(clean_clan_name("  Vega  "), Ok("Vega".to_string()));
        assert!(clean_clan_name("   ").is_err());
        assert!(clean_clan_name(&"ж".repeat(MAX_CLAN_NAME_LENGTH)).is_ok());
        assert!(clean_clan_name(&"ж".repeat(MAX_CLAN_NAME_LENGTH + 1)).is_err());
    }

    fn send_chat_at(state: Option<ChatRate>, now_ms: u64, text: &str) -> Result<ChatRate, &'static str> {
        chat_rate_decision(state.as_ref(), Identity::ZERO, now_ms, text)
    }

    #[test]
    fn chat_rate_allows_a_burst_then_refuses() {
        let mut state = None;
        for i in 0..balance::CHAT_BURST_MAX {
            state = Some(send_chat_at(state, 1_000, &format!("msg {i}")).expect("within burst"));
        }
        assert_eq!(send_chat_at(state, 1_000, "one more"), Err(ERR_CHAT_RATE_LIMITED));
    }

    #[test]
    fn chat_rate_regains_one_message_per_interval() {
        let mut state = None;
        for i in 0..balance::CHAT_BURST_MAX {
            state = Some(send_chat_at(state, 0, &format!("msg {i}")).unwrap());
        }
        let almost = balance::CHAT_REGEN_MS - 1;
        assert_eq!(send_chat_at(state.clone(), almost, "x"), Err(ERR_CHAT_RATE_LIMITED));
        let after = send_chat_at(state, balance::CHAT_REGEN_MS + 7, "x").expect("regained one");
        assert_eq!(after.tokens, 0);
        // The 7 ms past the interval carry over towards the next message.
        assert_eq!(after.tick_ms, balance::CHAT_REGEN_MS);
    }

    #[test]
    fn chat_rate_refuses_a_repeat_inside_the_window() {
        let s = send_chat_at(None, 0, "gg").unwrap();
        assert_eq!(send_chat_at(Some(s.clone()), 10, "GG"), Err(ERR_CHAT_DUPLICATE));
        assert!(send_chat_at(Some(s.clone()), 10, "gg wp").is_ok());
        assert!(send_chat_at(Some(s), balance::CHAT_DUPLICATE_WINDOW_MS, "gg").is_ok());
    }

    #[test]
    fn chat_regen_caps_at_the_burst() {
        assert_eq!(apply_chat_regen(0, 0, u64::MAX).0, balance::CHAT_BURST_MAX);
        assert_eq!(apply_chat_regen(1, 0, 0), (1, 0));
    }

    #[test]
    fn sanitize_display_name_trims_and_keeps_the_rest() {
        assert_eq!(sanitize_display_name("Low planets"), Some("Low planets".to_string()));
        assert_eq!(sanitize_display_name("  Low planets  "), Some("Low planets".to_string()));
        assert_eq!(sanitize_display_name("Sonnenfeger"), Some("Sonnenfeger".to_string()));
    }

    #[test]
    fn sanitize_display_name_rejects_what_it_cannot_render() {
        assert_eq!(sanitize_display_name(""), None);
        assert_eq!(sanitize_display_name("   "), None);
        assert_eq!(sanitize_display_name("\n\t"), None);
    }

    #[test]
    fn sanitize_display_name_strips_control_characters() {
        // A newline inside the name would break the row it renders in, so it goes rather
        // than the whole name being refused.
        assert_eq!(sanitize_display_name("Low\nplanets"), Some("Lowplanets".to_string()));
        assert_eq!(sanitize_display_name("Low\u{7}"), Some("Low".to_string()));
    }

    #[test]
    fn username_length_is_counted_in_characters() {
        let max = balance::MAX_USERNAME_LENGTH;
        assert!(username_length_valid(&"ü".repeat(max)));
        assert!(!username_length_valid(&"ü".repeat(max + 1)));
        assert!(!username_length_valid(""));
    }

    #[test]
    fn preset_name_length_is_counted_in_characters() {
        // The reducer's own check, mirrored here because a byte-length check would refuse
        // a name that fits the panel in any language with multi-byte letters.
        let name = "ü".repeat(MAX_PRESET_NAME_LENGTH);
        assert_eq!(name.chars().count(), MAX_PRESET_NAME_LENGTH);
        assert!(name.len() > MAX_PRESET_NAME_LENGTH);
    }

    // ─── command schedule tests ───────────────────────────────────────────

    #[test]
    fn schedule_interval_bounds_are_inclusive() {
        assert!(schedule_interval_valid(COMMAND_SCHEDULE_MIN_MINUTES - 1).is_err());
        assert!(schedule_interval_valid(COMMAND_SCHEDULE_MIN_MINUTES).is_ok());
        assert!(schedule_interval_valid(COMMAND_SCHEDULE_MAX_MINUTES).is_ok());
        assert!(schedule_interval_valid(COMMAND_SCHEDULE_MAX_MINUTES + 1).is_err());
        // Zero means "clear" to the reducer and never reaches this check, but if it did it
        // must not read as a valid period.
        assert!(schedule_interval_valid(0).is_err());
        assert!(COMMAND_SCHEDULE_MIN_MINUTES < COMMAND_SCHEDULE_MAX_MINUTES);
    }

    #[test]
    fn schedule_interval_is_whole_minutes_of_millis() {
        assert_eq!(schedule_interval_ms(1), 60_000);
        assert_eq!(schedule_interval_ms(COMMAND_SCHEDULE_MAX_MINUTES), 24 * 60 * 60_000);
    }

    #[test]
    fn select_on_map_is_the_one_action_the_server_never_runs() {
        assert!(action_schedulable(A_SELECT_ON_MAP).is_err());
        for (_, op, _) in balance::ACTION_CPU_COSTS.iter() {
            assert!(action_schedulable(*op).is_ok(), "priced op {op} must be runnable");
        }
    }

    // ─── watch tests ──────────────────────────────────────────────────────

    #[test]
    fn a_watch_runs_on_a_schedule_but_not_from_apply() {
        assert!(action_schedulable(A_NOTIFY).is_ok());
        assert!(action_appliable(A_NOTIFY).is_err());
        assert!(action_appliable(A_SELECT_ON_MAP).is_err());
        assert!(action_appliable(A_SET_UPGRADE_AUTO).is_ok());
    }

    #[test]
    fn every_subject_takes_a_watch_with_a_threshold_in_range() {
        for subject in [SUBJECT_PLANET, SUBJECT_SUN, SUBJECT_BLACK_HOLE, SUBJECT_BASE] {
            let req = |action_value| CommandRequest {
                subject,
                filters: vec![],
                action: A_NOTIFY,
                action_value,
                target_id: 0,
                target_is_sun: false,
            };
            assert!(request_valid(&req(1), Identity::ZERO).is_ok(), "subject {subject}");
            assert!(request_valid(&req(WATCH_THRESHOLD_MAX), Identity::ZERO).is_ok());
            assert!(request_valid(&req(0), Identity::ZERO).is_err());
            assert!(request_valid(&req(WATCH_THRESHOLD_MAX + 1), Identity::ZERO).is_err());
        }
    }

    const W: u64 = 1_000;

    fn step(prev: WatchState, holds: bool, now: u64) -> (WatchState, bool) {
        watch_step(prev, holds, now, W)
    }

    #[test]
    fn a_watch_alerts_once_when_its_condition_first_holds() {
        let (s, alert) = step(WatchState::default(), true, 5_000);
        assert!(alert);
        assert_eq!(s, WatchState { active: true, last_alert_ms: 5_000 });
        // Still holding, long after the window: silent, it has not risen again.
        let (s, alert) = step(s, true, 50_000);
        assert!(!alert);
        assert_eq!(s.last_alert_ms, 5_000);
    }

    #[test]
    fn a_watch_whose_condition_never_holds_stays_silent() {
        let (s, alert) = step(WatchState::default(), false, 5_000);
        assert!(!alert);
        assert_eq!(s, WatchState::default());
    }

    #[test]
    fn a_rise_inside_the_window_is_swallowed_and_not_delayed() {
        let (s, _) = step(WatchState::default(), true, 5_000);
        let (s, _) = step(s, false, 5_200);
        let (s, alert) = step(s, true, 5_400);
        assert!(!alert, "inside the window");
        assert!(s.active);
        // The window ends while the condition keeps holding: still silent.
        let (_, alert) = step(s, true, 5_000 + W + 1);
        assert!(!alert);
    }

    #[test]
    fn a_rise_after_the_window_alerts_again() {
        let (s, _) = step(WatchState::default(), true, 5_000);
        let (s, _) = step(s, false, 5_500);
        let (s, alert) = step(s, true, 5_000 + W);
        assert!(alert, "the window is exclusive of its end");
        assert_eq!(s.last_alert_ms, 5_000 + W);
    }

    #[test]
    fn watch_emails_fit_a_daily_quota_that_restarts_each_day() {
        assert_eq!(watch_email_quota_step(None, 10, 2), Some((10, 1)));
        assert_eq!(watch_email_quota_step(Some((10, 1)), 10, 2), Some((10, 2)));
        assert_eq!(watch_email_quota_step(Some((10, 2)), 10, 2), None);
        // A new day starts over, whatever yesterday used.
        assert_eq!(watch_email_quota_step(Some((9, 2)), 10, 2), Some((10, 1)));
        assert_eq!(watch_email_quota_step(None, 10, 0), None);
    }

    #[test]
    fn a_watch_reads_black_holes_the_way_the_collapse_button_does() {
        let me = Identity::from_byte_array([1; 32]);
        let them = Identity::from_byte_array([2; 32]);
        let full = u64::from(BLACK_HOLE_COLLAPSE_THRESHOLD);
        // Held, full, every sun friendly: ready.
        assert_eq!(black_hole_verdict(Some(me), me, full, 4, 4), (OWNER_REL_MINE, 100, true));
        // One megaprobe short, or one sun short: not ready, and the percentage says why.
        assert_eq!(black_hole_verdict(Some(me), me, full - 1, 4, 4), (OWNER_REL_MINE, 100, false));
        assert_eq!(black_hole_verdict(Some(me), me, full, 3, 4), (OWNER_REL_MINE, 75, false));
        // Someone else's, however full, and an unclaimed one, are never yours to collapse.
        assert_eq!(black_hole_verdict(Some(them), me, full, 4, 4), (OWNER_REL_HOSTILE, 100, false));
        assert_eq!(black_hole_verdict(None, me, full, 0, 4), (OWNER_REL_NEUTRAL, 0, false));
        // A galaxy without suns reads 0% rather than dividing by zero.
        assert_eq!(black_hole_verdict(None, me, 0, 0, 0).1, 0);
    }

    // ─── trigger tests ────────────────────────────────────────────────────

    #[test]
    fn a_trigger_arms_once_and_not_again_until_its_cooldown_ends() {
        assert!(trigger_arms(false, 0, 1_000));
        // A run is already waiting: further arrivals add nothing.
        assert!(!trigger_arms(true, 0, 1_000));
        // Inside the cooldown, then at its end.
        assert!(!trigger_arms(false, 2_000, 1_999));
        assert!(trigger_arms(false, 2_000, 2_000));
    }

    #[test]
    fn each_trigger_maps_from_exactly_one_log_type() {
        let kinds: Vec<u8> = [
            balance::LOG_TYPE_INCOMING, balance::LOG_TYPE_ATTACKED, balance::LOG_TYPE_LOST,
            balance::LOG_TYPE_SUN_INCOMING, balance::LOG_TYPE_SUN_ATTACKED,
        ].iter().map(|t| trigger_kind_for_log(t)).collect();
        assert_eq!(kinds, vec![
            TRIGGER_PLANET_INCOMING, TRIGGER_PLANET_ATTACKED, TRIGGER_PLANET_LOST,
            TRIGGER_SUN_INCOMING, TRIGGER_SUN_ATTACKED,
        ]);
        for k in &kinds {
            assert!(trigger_kind_valid(*k));
        }
        assert_eq!(trigger_kind_for_log(balance::LOG_TYPE_COMMAND), TRIGGER_NONE);
        assert_eq!(trigger_kind_for_log(balance::LOG_TYPE_SUPPORTED), TRIGGER_NONE);
        assert!(!trigger_kind_valid(TRIGGER_NONE));
    }

    #[test]
    fn a_trigger_request_resolves_into_an_ordinary_one_around_its_event() {
        let req = CommandRequest {
            subject: SUBJECT_PLANET,
            filters: vec![
                CommandFilter { op: F_NEAR_TRIGGER, values: vec![30] },
                CommandFilter { op: F_PROBES_GT, values: vec![10] },
            ],
            action: A_SEND_TRIGGER_TARGET,
            action_value: 40,
            target_id: 0,
            target_is_sun: false,
        };
        assert!(request_needs_trigger(&req));
        assert!(request_valid(&req, Identity::ZERO).is_ok());
        assert!(require_no_trigger_parts(&req).is_err());

        let out = resolve_trigger_request(&req, (100, -50), Some((77, false))).unwrap();
        assert_eq!(out.filters[0], CommandFilter { op: F_WITHIN_RADIUS, values: vec![100, -50, 30] });
        assert_eq!(out.filters[1], req.filters[1]);
        assert_eq!((out.action, out.target_id, out.target_is_sun), (A_SEND_PICKED_TARGET, 77, false));
        assert!(!request_needs_trigger(&out));
        assert!(request_valid(&out, Identity::ZERO).is_ok());

        // The body is gone: nothing to send at.
        assert!(resolve_trigger_request(&req, (0, 0), None).is_none());
        // An action that needs no body still runs without one.
        let upgrade = CommandRequest { action: A_UPGRADE_ONCE, action_value: 0, ..req.clone() };
        assert_eq!(resolve_trigger_request(&upgrade, (1, 2), None).unwrap().action, A_UPGRADE_ONCE);
    }

    #[test]
    fn a_timer_refuses_a_query_that_needs_a_trigger() {
        let plain = CommandRequest {
            subject: SUBJECT_PLANET,
            filters: vec![CommandFilter { op: F_PROBES_GT, values: vec![10] }],
            action: A_UPGRADE_ONCE,
            action_value: 0,
            target_id: 0,
            target_is_sun: false,
        };
        assert!(request_schedulable(&plain).is_ok());
        let near = CommandFilter { op: F_NEAR_TRIGGER, values: vec![30] };
        assert!(request_schedulable(&CommandRequest { filters: vec![near.clone()], ..plain.clone() }).is_err());
        assert!(request_schedulable(&CommandRequest { action: A_SEND_TRIGGER_TARGET, action_value: 40, ..plain.clone() }).is_err());
        // A watch runs on a timer, but not one that measures from an event.
        let watch = CommandRequest { action: A_NOTIFY, action_value: 1, ..plain.clone() };
        assert!(request_schedulable(&watch).is_ok());
        assert!(request_schedulable(&CommandRequest { filters: vec![near], ..watch }).is_err());
        assert!(request_schedulable(&CommandRequest { action: A_SELECT_ON_MAP, ..plain }).is_err());
    }

    #[test]
    fn the_event_distance_filter_cannot_ride_with_a_fixed_one() {
        assert!(filters_conflict(F_NEAR_TRIGGER, F_WITHIN_RADIUS));
        assert!(filter_allows_subject(F_NEAR_TRIGGER, SUBJECT_SUN));
        assert!(!filter_allows_subject(F_NEAR_TRIGGER, SUBJECT_BASE));
    }

    #[test]
    fn utc_day_turns_at_midnight() {
        assert_eq!(utc_day(0), 0);
        assert_eq!(utc_day(86_400_000 - 1), 0);
        assert_eq!(utc_day(86_400_000), 1);
    }

    #[test]
    fn the_watch_window_is_the_balance_value_in_millis() {
        assert_eq!(WATCH_DEDUP_MS, u64::from(balance::WATCH_DEDUP_MINUTES) * 60_000);
        assert!(WATCH_THRESHOLD_MAX as usize <= COMMAND_PREVIEW_SCAN_LIMIT);
    }

    // ─── browser attestation tests ────────────────────────────────────────

    #[test]
    fn attestation_expiry_is_strictly_in_the_future() {
        let t = |ms: i64| Timestamp::from_micros_since_unix_epoch(ms * 1000);
        // Matches how `require_feature` reads a subscription: the instant it equals `now`
        // it has run out, so a zero-length pass never grants anything.
        assert!(attestation_fresh(t(1000), t(999)));
        assert!(!attestation_fresh(t(1000), t(1000)));
        assert!(!attestation_fresh(t(1000), t(1001)));
    }

    #[test]
    fn attestation_ttl_is_clamped_to_what_the_module_will_honour() {
        // Express proposes the TTL, so a misconfigured environment variable must not be
        // able to mint a pass that outlives the abuse it is meant to price.
        assert_eq!(clamp_attestation_ttl(0), ATTESTATION_TTL_MIN_MS);
        assert_eq!(clamp_attestation_ttl(u64::MAX), ATTESTATION_TTL_MAX_MS);
        assert_eq!(clamp_attestation_ttl(30 * 60 * 1000), 30 * 60 * 1000);
        assert!(ATTESTATION_TTL_MIN_MS < ATTESTATION_TTL_MAX_MS);
    }

    // ─── guest entry tests ────────────────────────────────────────────────

    #[test]
    fn sanitize_fingerprint_rejects_what_it_cannot_key_on() {
        assert_eq!(sanitize_fingerprint("abc123"), Some("abc123".to_string()));
        assert_eq!(sanitize_fingerprint("  abc123 "), Some("abc123".to_string()));
        assert_eq!(sanitize_fingerprint(""), None);
        assert_eq!(sanitize_fingerprint("   "), None);
        assert_eq!(sanitize_fingerprint("abc-123"), None);
        assert_eq!(sanitize_fingerprint("abcü"), None);
        assert_eq!(sanitize_fingerprint(&"a".repeat(MAX_FINGERPRINT_LEN)).is_some(), true);
        assert_eq!(sanitize_fingerprint(&"a".repeat(MAX_FINGERPRINT_LEN + 1)), None);
    }

    #[test]
    fn an_existing_player_enters_whatever_the_fingerprint_says() {
        // The first branch, and the reason a fingerprint that stops computing (a browser
        // update, a changed screen) never locks out somebody who is already playing.
        for (fp_present, fp_owned_by_other) in [(true, false), (true, true), (false, false)] {
            assert_eq!(
                guest_entry(true, false, false, fp_present, fp_owned_by_other),
                GuestEntry::Resume,
            );
            assert_eq!(
                guest_entry(true, true, false, fp_present, fp_owned_by_other),
                GuestEntry::Respawn,
            );
        }
    }

    #[test]
    fn a_fresh_device_with_its_own_fingerprint_gets_a_guest() {
        assert_eq!(guest_entry(false, false, false, true, false), GuestEntry::Create);
    }

    #[test]
    fn no_fingerprint_means_no_guest() {
        // The cap cannot be applied, and waving it through made a privacy browser one guest
        // per storage clear.
        assert_eq!(guest_entry(false, false, false, false, false), GuestEntry::RequireAccount);
    }

    #[test]
    fn a_fingerprint_owned_by_somebody_else_is_refused_not_resumed() {
        // This used to alias the device onto the account the fingerprint pointed at. A
        // visitorId is a fuzzy hash, so that handed a colliding stranger the empire — and
        // through verify_email's SIGN UP branch, the account's email as well.
        assert_eq!(guest_entry(false, false, false, true, true), GuestEntry::DeviceTaken);
    }

    #[test]
    fn both_refusals_carry_their_marker() {
        // The client tells the two apart by these substrings and shows a translated line for
        // each. Rewording a message without its marker degrades silently to the raw English.
        assert!(GUEST_NEEDS_ACCOUNT_ERR.contains(GUEST_NEEDS_ACCOUNT_MARKER));
        assert!(GUEST_DEVICE_TAKEN_ERR.contains(GUEST_DEVICE_TAKEN_MARKER));
        assert!(!GUEST_NEEDS_ACCOUNT_ERR.contains(GUEST_DEVICE_TAKEN_MARKER));
        assert!(!GUEST_DEVICE_TAKEN_ERR.contains(GUEST_NEEDS_ACCOUNT_MARKER));
        assert!(GUEST_NETWORK_LIMIT_ERR.contains(GUEST_NETWORK_LIMIT_MARKER));
        for other in [GUEST_NEEDS_ACCOUNT_ERR, GUEST_DEVICE_TAKEN_ERR] {
            assert!(!other.contains(GUEST_NETWORK_LIMIT_MARKER));
            assert!(!GUEST_NETWORK_LIMIT_ERR.contains(GUEST_NEEDS_ACCOUNT_MARKER));
            assert!(!GUEST_NETWORK_LIMIT_ERR.contains(GUEST_DEVICE_TAKEN_MARKER));
        }
    }

    // ─── per-address guest creation cap ───────────────────────────────────

    #[test]
    fn the_first_creation_opens_a_window() {
        let now = Timestamp::from_micros_since_unix_epoch(5_000_000);
        assert_eq!(creation_quota_step(None, now, 3, 1000), Some((now, 1)));
    }

    #[test]
    fn creations_within_the_window_count_up_to_the_cap() {
        let t = |ms: i64| Timestamp::from_micros_since_unix_epoch(ms * 1000);
        let window = 24 * 60 * 60 * 1000;
        assert_eq!(creation_quota_step(Some((t(0), 1)), t(10), 3, window), Some((t(0), 2)));
        assert_eq!(creation_quota_step(Some((t(0), 2)), t(10), 3, window), Some((t(0), 3)));
        assert_eq!(creation_quota_step(Some((t(0), 3)), t(10), 3, window), None);
        // Still refused one millisecond before the window closes.
        assert_eq!(creation_quota_step(Some((t(0), 3)), t(window - 1), 3, window), None);
    }

    #[test]
    fn a_quota_row_is_collectable_exactly_when_its_window_has_passed() {
        let t = |ms: i64| Timestamp::from_micros_since_unix_epoch(ms * 1000);
        let window = 24 * 60 * 60 * 1000;
        assert!(!creation_quota_window_passed(t(0), t(window - 1), window));
        assert!(creation_quota_window_passed(t(0), t(window), window));
        // The sweep and the step agree: a row the sweep would delete is one the next
        // creation would have started over anyway.
        assert_eq!(creation_quota_step(Some((t(0), 3)), t(window), 3, window), creation_quota_step(None, t(window), 3, window));
    }

    // ─── guest decay ──────────────────────────────────────────────────────

    fn quiet_guest() -> GuestDecayFacts {
        GuestDecayFacts {
            verified: false,
            eliminated: false,
            owns_unlock: false,
            inactive: true,
            credits: 0,
            is_referrer: false,
            moderated: false,
        }
    }

    #[test]
    fn a_quiet_guest_with_nothing_to_keep_is_purged() {
        assert_eq!(guest_decay_verdict(quiet_guest()), GuestDecay::Purge);
        // Already eliminated, by decay before purging existed or by combat: same answer,
        // which is how the backlog clears.
        assert_eq!(guest_decay_verdict(GuestDecayFacts { eliminated: true, ..quiet_guest() }), GuestDecay::Purge);
    }

    #[test]
    fn verified_paying_or_active_accounts_are_never_touched() {
        assert_eq!(guest_decay_verdict(GuestDecayFacts { verified: true, ..quiet_guest() }), GuestDecay::Keep);
        assert_eq!(guest_decay_verdict(GuestDecayFacts { owns_unlock: true, ..quiet_guest() }), GuestDecay::Keep);
        assert_eq!(guest_decay_verdict(GuestDecayFacts { inactive: false, ..quiet_guest() }), GuestDecay::Keep);
    }

    #[test]
    fn credits_invites_or_moderation_keep_the_account_but_not_its_world() {
        for facts in [
            GuestDecayFacts { credits: 1, ..quiet_guest() },
            GuestDecayFacts { is_referrer: true, ..quiet_guest() },
            GuestDecayFacts { moderated: true, ..quiet_guest() },
        ] {
            assert_eq!(guest_decay_verdict(facts), GuestDecay::Release);
            // Once released there is nothing left to do, so the hourly run skips it.
            assert_eq!(guest_decay_verdict(GuestDecayFacts { eliminated: true, ..facts }), GuestDecay::Keep);
        }
    }

    #[test]
    fn guest_inactivity_depends_on_whether_it_ever_played() {
        assert!(!guest_inactive(false, GUEST_DECAY_NEVER_ACTIVE_MS - 1));
        assert!(guest_inactive(false, GUEST_DECAY_NEVER_ACTIVE_MS));
        assert!(!guest_inactive(true, GUEST_DECAY_INACTIVE_MS - 1));
        assert!(guest_inactive(true, GUEST_DECAY_INACTIVE_MS));
    }

    #[test]
    fn a_closed_window_starts_over() {
        let t = |ms: i64| Timestamp::from_micros_since_unix_epoch(ms * 1000);
        let window = 24 * 60 * 60 * 1000;
        assert_eq!(creation_quota_step(Some((t(0), 3)), t(window), 3, window), Some((t(window), 1)));
    }

    #[test]
    fn a_zero_cap_refuses_everything() {
        let now = Timestamp::from_micros_since_unix_epoch(0);
        assert_eq!(creation_quota_step(None, now, 0, 1000), None);
    }

    #[test]
    fn a_verified_address_outranks_the_device_cap() {
        // What makes both refusals recoverable: the player registers, comes back through
        // here and gets their own account. It must hold for the collision case too, or a
        // device that collides with somebody would have no way in at all.
        assert_eq!(guest_entry(false, false, true, false, false), GuestEntry::Create);
        assert_eq!(guest_entry(false, false, true, true, true), GuestEntry::Create);
    }

    // ─── plan_guest_clan_purge tests ────────────────────────────────────────

    use crate::clan_ops::{plan_guest_clan_purge, GuestClanPurge};

    #[test]
    fn a_guest_led_clan_is_disbanded_whole() {
        // clan 1: guest leader (member 10), verified member (member 11).
        let clans = [(1u64, false)];
        let members = [(10u64, 1u64, false), (11u64, 1u64, true)];
        let plan = plan_guest_clan_purge(&clans, &members);
        assert_eq!(plan, GuestClanPurge { disband: vec![1], drop_members: vec![] });
    }

    #[test]
    fn a_verified_led_clan_only_loses_its_guest_members() {
        // clan 2: verified leader (member 20), guest member (member 21), verified
        // member (member 22).
        let clans = [(2u64, true)];
        let members = [(20u64, 2u64, true), (21u64, 2u64, false), (22u64, 2u64, true)];
        let plan = plan_guest_clan_purge(&clans, &members);
        assert_eq!(plan, GuestClanPurge { disband: vec![], drop_members: vec![21] });
    }

    #[test]
    fn an_all_verified_clan_is_untouched() {
        let clans = [(3u64, true)];
        let members = [(30u64, 3u64, true), (31u64, 3u64, true)];
        let plan = plan_guest_clan_purge(&clans, &members);
        assert_eq!(plan, GuestClanPurge { disband: vec![], drop_members: vec![] });
    }

    #[test]
    fn a_guest_member_of_a_disbanded_clan_is_not_dropped_twice() {
        // Every member of a guest-led clan disappears with the clan itself, so none of
        // them should also show up in `drop_members`.
        let clans = [(1u64, false)];
        let members = [(10u64, 1u64, false), (11u64, 1u64, true), (12u64, 1u64, false)];
        let plan = plan_guest_clan_purge(&clans, &members);
        assert_eq!(plan.disband, vec![1]);
        assert!(plan.drop_members.is_empty());
    }

    #[test]
    fn an_empty_world_is_a_no_op() {
        let plan = plan_guest_clan_purge(&[], &[]);
        assert_eq!(plan, GuestClanPurge { disband: vec![], drop_members: vec![] });
    }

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
        // 60s elapsed, level 1 (1 probe/min), start at 5 → 6
        let (count, consumed) = compute_production(5, 1, true, 60_000);
        assert_eq!(count, 6);
        assert_eq!(consumed, 60_000);
    }

    #[test]
    fn production_grows_unbounded() {
        // No capacity: 20 ticks at level 1 (1/min), start at 5 → 25.
        let (count, consumed) = compute_production(5, 1, true, 20 * 60_000);
        assert_eq!(count, 25);
        assert_eq!(consumed, 20 * 60_000);
    }

    #[test]
    fn production_scales_by_level() {
        // Level 3 makes 3/min: 0 + 10 ticks · 3 = 30.
        let (count, consumed) = compute_production(0, 3, true, 10 * 60_000);
        assert_eq!(count, 30);
        assert_eq!(consumed, 10 * 60_000);
        // Level 10 makes 10/min: 0 + 5 ticks · 10 = 50.
        let (count10, _) = compute_production(0, 10, true, 5 * 60_000);
        assert_eq!(count10, 50);
    }

    #[test]
    fn production_grows_from_any_start() {
        // No cap, no decay: a high starting count keeps growing.
        let (count, consumed) = compute_production(15, 1, true, 3 * 60_000);
        assert_eq!(count, 18);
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
    fn production_zero_rate_no_growth() {
        // Rate 0 is no longer reachable from any body, but the arithmetic still has to
        // hold: the garrison stays put while the tick advances by the consumed intervals.
        let (count, consumed) =
            compute_production_with_interval(5, 0, true, 10 * 60_000, PROBE_PRODUCTION_INTERVAL_MS);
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
        // Attack fires at the flat ATTACK_AUTOMATION_THRESHOLD, independent of level.
        assert_eq!(compute_automation_threshold(1, true, false), Some(ATTACK_AUTOMATION_THRESHOLD));
    }

    #[test]
    fn threshold_attack_independent_of_level() {
        assert_eq!(compute_automation_threshold(3, true, false), Some(ATTACK_AUTOMATION_THRESHOLD));
    }

    #[test]
    fn threshold_upgrade_only() {
        // Upgrade fires once the planet can afford the upgrade: upgrade_cost(1) = 100.
        assert_eq!(compute_automation_threshold(1, false, true), Some(100));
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
    fn threshold_both_takes_the_lower() {
        // Level 1: upgrade_cost(1)=100 fires before the attack threshold (1000).
        assert_eq!(compute_automation_threshold(1, true, true), Some(100));
    }

    // ─── compute_schedule_delay_ms tests ──────────────────────────────────

    #[test]
    fn schedule_attack_from_zero_probes() {
        // Level 1 (1/min), 0 probes. Attack threshold 1000 → 1000 ticks.
        let delay = compute_schedule_delay_ms(0, 1, true, 0, true, false);
        assert_eq!(delay, Some(ATTACK_AUTOMATION_THRESHOLD as u64 * 60_000));
    }

    #[test]
    fn schedule_attack_already_at_threshold() {
        // Already at the attack threshold → fire immediately (delay = consumed_ms = 0).
        let delay = compute_schedule_delay_ms(u64::from(ATTACK_AUTOMATION_THRESHOLD), 1, true, 0, true, false);
        assert_eq!(delay, Some(0));
    }

    #[test]
    fn schedule_attack_with_partial_progress_preserved() {
        // Level 1, 7 probes, attack threshold 1000 → need 993 → 993·60000.
        let delay = compute_schedule_delay_ms(7, 1, true, 0, true, false);
        assert_eq!(delay, Some(993 * 60_000));
    }

    #[test]
    fn schedule_upgrade_fires_at_cost() {
        // Level 1, upgrade_cost=100, 0 probes, 1/min → 100 ticks.
        let delay = compute_schedule_delay_ms(0, 1, true, 0, false, true);
        assert_eq!(delay, Some(100 * 60_000));
    }

    #[test]
    fn schedule_upgrade_higher_level_uses_rate() {
        // Level 2: upgrade_cost=400, rate=2/min → ceil(400/2)=200 ticks.
        let delay = compute_schedule_delay_ms(0, 2, true, 0, false, true);
        assert_eq!(delay, Some(200 * 60_000));
    }

    #[test]
    fn schedule_attack_higher_level_uses_rate() {
        // Level 3: attack threshold 1000, rate=3/min → ceil(1000/3)=334 ticks.
        let delay = compute_schedule_delay_ms(0, 3, true, 0, true, false);
        assert_eq!(delay, Some(334 * 60_000));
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

    // ─── production_reaches / firing-cooldown composition ────────────────

    #[test]
    fn production_reaches_now_when_already_at_threshold() {
        let t = |ms: i64| Timestamp::from_micros_since_unix_epoch(ms * 1000);
        // "now", not "never": a caller composes a further time floor with `.max(...)`.
        assert_eq!(production_reaches(t(5_000), 100, 100, 1, 60_000), t(5_000));
        assert_eq!(production_reaches(t(5_000), 150, 100, 1, 60_000), t(5_000));
    }

    #[test]
    fn production_reaches_the_tick_rounded_delay_below_threshold() {
        let t = |ms: i64| Timestamp::from_micros_since_unix_epoch(ms * 1000);
        // Level 3, rate 3/min: 10 more probes needed → ceil(10/3) = 4 ticks.
        assert_eq!(production_reaches(t(0), 0, 10, 3, 60_000), t(4 * 60_000));
    }

    #[test]
    fn a_firing_cooldown_composes_by_taking_the_later_of_natural_and_cooldown() {
        let t = |ms: i64| Timestamp::from_micros_since_unix_epoch(ms * 1000);
        let interval = balance::AUTOMATION_MIN_FIRE_INTERVAL_MS;
        // Already at threshold (natural = now = t(0)), but fired 10s ago: the cooldown,
        // not the natural time, decides when it may fire again.
        let last_fired_at = t(10_000);
        let natural = production_reaches(t(0), 100, 100, 1, 60_000);
        assert_eq!(
            natural.max(cooldown_clears_at(last_fired_at)),
            t(10_000 + interval as i64),
        );
        // Symmetric case: cooldown already long past, natural time (still in the future)
        // decides instead.
        let far_past = t(-10 * interval as i64);
        let natural_future = production_reaches(t(0), 0, 100, 1, 60_000);
        assert_eq!(natural_future.max(cooldown_clears_at(far_past)), natural_future);
        assert!(natural_future > t(0));
    }

    #[test]
    fn the_sun_cooldown_wake_up_lands_exactly_when_its_own_gate_opens() {
        // A sun relay over its threshold but inside its cooldown arms a one-shot wake-up at
        // `cooldown_clears_at(last_fired_at)`, and the retry is then re-checked by a gate
        // reading that same function. The two must agree to the microsecond: SpacetimeDB
        // deletes the job row once the reducer returns, so a wake-up landing even
        // fractionally early would find the gate shut and leave the relay dormant — the
        // exact failure the wake-up exists to prevent. A sun has no production timer, so
        // nothing else would ever come along to retry it.
        let us = Timestamp::from_micros_since_unix_epoch;
        let last_fired_at = us(1_000_000);
        let opens = cooldown_clears_at(last_fired_at);
        assert_eq!(opens, us(1_000_000 + balance::AUTOMATION_MIN_FIRE_INTERVAL_MS as i64 * 1000));
        // The gate is `now >= cooldown_clears_at(last_fired_at)`, pinned either side of the
        // instant the wake-up is armed for.
        assert!(us(60_999_999) < opens, "a microsecond early, the gate is still shut");
        assert!(opens >= opens, "at the armed instant the gate is open");
        assert!(us(61_000_001) >= opens, "a microsecond late, the gate is open");
    }

    #[test]
    fn a_relay_that_has_never_fired_is_not_held_by_the_cooldown() {
        // `Timestamp::UNIX_EPOCH` is what SpacetimeDB backfills into every automation row
        // that existed before `last_fired_at` shipped. Those rows must fire at their next
        // opportunity rather than sit out an interval imposed by the migration itself.
        let now = Timestamp::from_micros_since_unix_epoch(1_700_000_000_000_000);
        assert!(now >= cooldown_clears_at(Timestamp::UNIX_EPOCH));
    }

    // ─── Scenario: full attack cycle timing ──────────────────────────────

    #[test]
    fn full_cycle_attack_drain_and_refill() {
        // Level 1 planet, attack threshold = 1000.
        // 1) Attack fires when at 1000. Planet drained to 0, last_update_tick=T.
        // 2) Schedule next attack: from 0 probes, 0 elapsed → 1000 ticks.
        let delay = compute_schedule_delay_ms(0, 1, true, 0, true, false);
        assert_eq!(delay, Some(ATTACK_AUTOMATION_THRESHOLD as u64 * 60_000));

        // 3) Scheduler fires after 1000 minutes; production reaches the threshold.
        let (probes, consumed) = compute_production(0, 1, true, ATTACK_AUTOMATION_THRESHOLD as u64 * 60_000);
        assert_eq!(probes, u64::from(ATTACK_AUTOMATION_THRESHOLD));
        assert_eq!(consumed, ATTACK_AUTOMATION_THRESHOLD as u64 * 60_000);
    }

    #[test]
    fn full_cycle_with_intermediate_arrival() {
        // Level 1 planet, attack threshold 1000, probe_count=0 at T0.
        // At T0+150000 (2.5 ticks) a friendly swarm arrives with 3 probes.
        let (probes_at_arrival, consumed_at_arrival) = compute_production(0, 1, true, 150_000);
        assert_eq!(probes_at_arrival, 2); // 2 full ticks at 1/min
        assert_eq!(consumed_at_arrival, 120_000);

        // After arrival: probe_count = 2 + 3 = 5, last_update_tick = T0 + 120000.
        let new_probe_count = probes_at_arrival + 3;
        assert_eq!(new_probe_count, 5);

        // reschedule: from 5 probes, need 995 more to reach the 1000 threshold.
        let delay = compute_schedule_delay_ms(5, 1, true, 30_000, true, false);
        assert_eq!(delay, Some(995 * 60_000));
    }

    #[test]
    fn scheduler_fires_1ms_early_harmless_reschedule() {
        // Upgrade automation, level 1, upgrade_cost=100. probe_count=0 at T0,
        // schedule at T0+100*60000. Scheduler fires 1ms early.
        let (probes, consumed) = compute_production(0, 1, true, 100 * 60_000 - 1);
        assert_eq!(probes, 99); // only 99 ticks completed
        assert_eq!(consumed, 99 * 60_000);

        // Condition not met (99 < 100). Reschedule: need 1 more, elapsed-in-tick 59999.
        let delay = compute_schedule_delay_ms(99, 1, true, 59_999, false, true);
        assert_eq!(delay, Some(60_000));
        // Reschedule lands at (T0+99*60000) + 60000 = T0+100*60000. Same as original. ✓
    }

    #[test]
    fn scheduler_fires_late_still_works() {
        // Upgrade automation, level 1, threshold 100. Scheduler fires 15s late.
        let (probes, consumed) = compute_production(0, 1, true, 100 * 60_000 + 15_000);
        assert_eq!(probes, 100); // 100 ticks completed (threshold reached)
        assert_eq!(consumed, 100 * 60_000);
        // Upgrade fires immediately — 15s late but still fires. ✓
    }

    // ─── swarm_speed_multiplier / compute_travel_time_ms tests ────────────

    #[test]
    fn swarm_speed_multiplier_table() {
        // Linear from 0.25× at the core to 4× at the rim (GALAXY_RADIUS). Galaxy at origin.
        let approx = |a: f64, b: f64| (a - b).abs() < 0.01;
        assert!(approx(swarm_speed_multiplier(0, 0, 0, 0), 0.25));
        assert!(approx(swarm_speed_multiplier(GALAXY_RADIUS, 0, 0, 0), 4.0));
        assert!(approx(swarm_speed_multiplier(0, GALAXY_RADIUS, 0, 0), 4.0));
        // Core-proximity ramps over the spawn ring, whose inner edge is at
        // GALAXY_SPAWN_MIN_RADIUS_FRAC·R = R/√2 ≈ 181.02 (the ring is 50% of the disk area),
        // flat beyond it. At half-radius (128): proximity = 1 - 128/181.02 = 0.292893, so
        // speed = 4 - 3.75·0.292893 = 2.901650.
        assert!(approx(swarm_speed_multiplier(GALAXY_RADIUS / 2, 0, 0, 0), 2.901650));
        // Ramp midpoint (90 ≈ half the ring inner radius): proximity = 1 - 90/181.02 =
        // 0.502816, so speed = 4 - 3.75·0.502816 = 2.114439.
        let band_mid = (GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS as f64 / 2.0) as i32;
        assert!(approx(swarm_speed_multiplier(band_mid, 0, 0, 0), 2.114439));
        // Beyond the rim clamps to 4× (does not exceed).
        assert!(approx(swarm_speed_multiplier(GALAXY_RADIUS * 2, 0, 0, 0), 4.0));
    }

    #[test]
    fn travel_time_scales_with_distance_from_center() {
        // At the rim (4×) a swarm covers the same distance ~4× faster than baseline.
        assert_eq!(
            compute_travel_time_ms(10.0, GALAXY_RADIUS, 0, 0, 0),
            (10.0 * PROBE_PRODUCTION_INTERVAL_MS as f64 / 4.0) as u64
        );
        // At the core (0.25×) it takes ~4× longer than baseline.
        assert_eq!(
            compute_travel_time_ms(10.0, 0, 0, 0, 0),
            (10.0 * PROBE_PRODUCTION_INTERVAL_MS as f64 / 0.25) as u64
        );
    }

    #[test]
    fn no_flight_to_a_base_outlasts_the_longest_schedule_delay() {
        // Corner to corner, launched from a core at the slowest the combined cap allows.
        let axis = 2.0 * MAX_BASE_COORDINATE as f64;
        let slowest = compute_travel_time_ms(axis.hypot(axis), 0, 0, 0, 0) as f64 / balance::TECH_MULT_CAP_LO;
        assert!(slowest < MAX_SCHEDULE_DELAY_MS as f64, "{slowest} ms");
        assert!(base_cell_in_range(MAX_BASE_COORDINATE, -MAX_BASE_COORDINATE));
        assert!(!base_cell_in_range(MAX_BASE_COORDINATE + 1, 0));
        assert!(!base_cell_in_range(0, i32::MIN));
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
    fn combat_reinforcement_saturates_instead_of_wrapping() {
        // Stockpiling toward BLACK_HOLE_COLLAPSE_THRESHOLD pushes ~1e7 probes through
        // this branch, and probe counts have no cap at all. Wrapping would hand an
        // attacker an empty garrison.
        let owner = Identity::from_byte_array([1; 32]);
        let (count, result_owner) = resolve_combat(u64::MAX - 1, Some(owner), 100, owner, false);
        assert_eq!(count, u64::MAX);
        assert_eq!(result_owner, Some(owner));
    }

    #[test]
    fn a_unit_count_survives_the_split_into_two_columns() {
        for n in [0u64, u64::from(u32::MAX), u64::from(u32::MAX) + 1, 5_000_000_000, u64::MAX] {
            let (lo, hi) = split_units(n);
            assert_eq!(join_units(lo, hi), n, "{n} did not round-trip");
        }
        // The low word alone is what an untouched pre-upgrade row holds.
        assert_eq!(split_units(u64::from(u32::MAX)), (u32::MAX, 0));
        assert_eq!(split_units(u64::from(u32::MAX) + 1), (0, 1));
    }

    #[test]
    fn a_planet_holds_a_garrison_past_u32_max() {
        let planet = Planet {
            planet_id: 1,
            owner_id: None,
            position_x: 0,
            position_y: 0,
            probe_count: 0,
            level: 1,
            last_update_tick: Timestamp::UNIX_EPOCH,
            galaxy_id: 1,
            owner_key: Identity::ZERO,
            probe_count_hi: 0,
        }
        .with_probes(5_000_000_000);
        assert_eq!(planet.probes(), 5_000_000_000);
        assert_eq!(planet.probe_count_hi, 1);
    }

    #[test]
    fn production_keeps_growing_past_u32_max() {
        // The bug this widening fixes: an owned planet used to stop at u32::MAX.
        let start = u64::from(u32::MAX);
        let elapsed = 10 * PROBE_PRODUCTION_INTERVAL_MS;
        let (count, consumed) = compute_production(start, MAX_LEVEL, true, elapsed);
        assert_eq!(consumed, elapsed);
        assert_eq!(count, start + 10 * u64::from(production_per_tick(MAX_LEVEL)));
        assert!(count > start);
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

    // ─── resolve_planet_combat (Assault / Defense / Toughness) tests ──────

    #[test]
    fn planet_combat_no_upgrades_matches_plain() {
        let attacker = Identity::from_byte_array([2; 32]);
        let defender = Identity::from_byte_array([1; 32]);
        // No tech at all → identical to resolve_combat.
        let (count, owner) = resolve_planet_combat(10, Some(defender), 4, attacker, false, 0, 0, 0, 0);
        assert_eq!(count, 6);
        assert_eq!(owner, Some(defender));
    }

    #[test]
    fn planet_combat_without_tech_is_a_plain_subtraction() {
        // The property that makes Assault safe to add: at level 0 both multipliers are 1.0,
        // so the scaled comparison has to agree with the subtraction it replaced at EVERY
        // garrison, not just the handful a worked example covers. A rounding step that only
        // bites at one size in a thousand would otherwise ship unnoticed.
        let attacker = Identity::from_byte_array([2; 32]);
        let defender = Identity::from_byte_array([1; 32]);
        for defenders in [0u64, 1, 2, 7, 99, 100, 101, 1000, 12_345] {
            for arriving in [1u64, 2, 7, 99, 100, 101, 1000, 12_345] {
                let got = resolve_planet_combat(
                    defenders, Some(defender), arriving, attacker, false, 0, 0, 0, 0,
                );
                let want = resolve_combat(defenders, Some(defender), arriving, attacker, false);
                assert_eq!(got, want, "at {defenders} defenders vs {arriving} arriving");
            }
        }
    }

    #[test]
    fn planet_combat_assault_lets_the_attacker_break_through() {
        let attacker = Identity::from_byte_array([2; 32]);
        let defender = Identity::from_byte_array([1; 32]);
        // 100 defenders, 90 arriving at Assault 100 → effective 112.5, rounded to 113, which
        // clears the garrison a plain 90 could not. The survivors divide back out by the
        // same multiplier: (113 - 100) / 1.25 = 10.4, so 10 real probes.
        let (count, owner) = resolve_planet_combat(100, Some(defender), 90, attacker, false, 0, 0, 100, 0);
        assert_eq!(owner, Some(attacker));
        assert_eq!(count, 10);
    }

    #[test]
    fn planet_combat_assault_never_lands_more_probes_than_were_sent() {
        // The multiplier is a combat weight, not free probes. Against an empty garrison the
        // whole swarm survives and not one probe more, however high the level.
        let attacker = Identity::from_byte_array([2; 32]);
        let defender = Identity::from_byte_array([1; 32]);
        for arriving in [1u64, 3, 50, 999] {
            let (count, owner) =
                resolve_planet_combat(0, Some(defender), arriving, attacker, false, 0, 0, 100, 0);
            assert_eq!(owner, Some(attacker));
            assert_eq!(count, arriving, "at {arriving} arriving");
        }
    }

    #[test]
    fn planet_combat_salvage_returns_part_of_the_capture_cost() {
        let attacker = Identity::from_byte_array([2; 32]);
        let defender = Identity::from_byte_array([1; 32]);
        // 100 defenders, 300 arriving, no scaling on either side: 200 survive and 100 were
        // spent. Salvage 100 hands a quarter of that 100 back → 225.
        let (count, owner) =
            resolve_planet_combat(100, Some(defender), 300, attacker, false, 0, 0, 0, 100);
        assert_eq!(owner, Some(attacker));
        assert_eq!(count, 225);
    }

    #[test]
    fn planet_combat_salvage_never_changes_who_wins() {
        // The whole distinction between Salvage and Assault: one decides the outcome, the
        // other only the residue. Sweeping both sides of the boundary, the owner has to be
        // identical at every level while the garrison left behind is not.
        let attacker = Identity::from_byte_array([2; 32]);
        let defender = Identity::from_byte_array([1; 32]);
        for defenders in [0u64, 1, 50, 100, 1000] {
            for arriving in [1u64, 50, 99, 100, 101, 1000] {
                let none =
                    resolve_planet_combat(defenders, Some(defender), arriving, attacker, false, 0, 0, 0, 0);
                let maxed = resolve_planet_combat(
                    defenders, Some(defender), arriving, attacker, false, 0, 0, 0, MAX_UPGRADE_LEVEL,
                );
                assert_eq!(none.1, maxed.1, "at {defenders} defenders vs {arriving} arriving");
                assert!(maxed.0 >= none.0, "at {defenders} defenders vs {arriving} arriving");
            }
        }
    }

    #[test]
    fn planet_combat_salvage_pays_nothing_on_a_hold() {
        // It is the attacker's refund. A send that bounces leaves the attacker with nothing
        // to salvage, and must not quietly top up the defender instead.
        let attacker = Identity::from_byte_array([2; 32]);
        let defender = Identity::from_byte_array([1; 32]);
        let held =
            resolve_planet_combat(100, Some(defender), 40, attacker, false, 0, 0, 0, MAX_UPGRADE_LEVEL);
        assert_eq!(held, (60, Some(defender)));
    }

    #[test]
    fn planet_combat_maxed_assault_exactly_cancels_maxed_defense() {
        // The reason the two coefficients are equal. At matching levels the scaling divides
        // out of the comparison, so the outcome is whatever it would have been with no tech
        // on either side.
        let attacker = Identity::from_byte_array([2; 32]);
        let defender = Identity::from_byte_array([1; 32]);
        for (defenders, arriving) in [(100u64, 99u64), (100, 100), (100, 101), (1000, 1200)] {
            let both = resolve_planet_combat(
                defenders, Some(defender), arriving, attacker, false,
                MAX_UPGRADE_LEVEL, 0, MAX_UPGRADE_LEVEL, 0,
            );
            let neither =
                resolve_planet_combat(defenders, Some(defender), arriving, attacker, false, 0, 0, 0, 0);
            assert_eq!(both, neither, "at {defenders} defenders vs {arriving} arriving");
        }
    }

    #[test]
    fn planet_combat_defense_lets_defender_hold() {
        let attacker = Identity::from_byte_array([2; 32]);
        let defender = Identity::from_byte_array([1; 32]);
        // 100 defenders at Defense 100 → effective 125; a 120-probe attack that would
        // otherwise break through is repelled.
        let (count, owner) = resolve_planet_combat(100, Some(defender), 120, attacker, false, 100, 0, 0, 0);
        assert_eq!(owner, Some(defender));
        // 125 effective - 120 = 5 effective → 5 / 1.25 = 4 real probes.
        assert_eq!(count, 4);
    }

    #[test]
    fn planet_combat_defense_absorbs_before_capture() {
        let attacker = Identity::from_byte_array([2; 32]);
        let defender = Identity::from_byte_array([1; 32]);
        // 100 defenders at Defense 100 → effective 125; 150 attackers still win but
        // leave only 150 - 125 = 25 behind.
        let (count, owner) = resolve_planet_combat(100, Some(defender), 150, attacker, false, 100, 0, 0, 0);
        assert_eq!(owner, Some(attacker));
        assert_eq!(count, 25);
    }

    #[test]
    fn planet_combat_toughness_recovers_losses() {
        let attacker = Identity::from_byte_array([2; 32]);
        let defender = Identity::from_byte_array([1; 32]);
        // No defense, Toughness 100: 100 defenders vs 40 attackers holds at 60, and
        // 25% of the 40 lost (10) are recovered → 70.
        let (count, owner) = resolve_planet_combat(100, Some(defender), 40, attacker, false, 0, 100, 0, 0);
        assert_eq!(owner, Some(defender));
        assert_eq!(count, 70);
    }

    #[test]
    fn planet_combat_no_bonus_on_reinforcement() {
        let owner = Identity::from_byte_array([1; 32]);
        // Friendly reinforcement ignores every combat upgrade, on both sides.
        let (count, result_owner) = resolve_planet_combat(5, Some(owner), 3, owner, false, 100, 100, 100, 100);
        assert_eq!(count, 8);
        assert_eq!(result_owner, Some(owner));
    }

    #[test]
    fn planet_combat_assault_lets_attacker_take_a_neutral() {
        // Assault is the attacker's, not only against another player's garrison. 100
        // defenders, 90 arriving at Assault 100 → effective 113, same as the owned-target
        // case in `planet_combat_assault_lets_the_attacker_break_through`, and a plain 90
        // would bounce off a neutral (90 <= 100).
        let attacker = Identity::from_byte_array([2; 32]);
        let (count, owner) = resolve_planet_combat(100, None, 90, attacker, false, 0, 0, 100, 0);
        assert_eq!(owner, Some(attacker));
        assert_eq!(count, 10);
    }

    #[test]
    fn planet_combat_salvage_applies_to_a_neutral_capture() {
        // The wiki is explicit: Salvage "fires on every capture rather than only when you are
        // attacked". 100 defenders, 300 arriving: 200 survive, 100 were spent, Salvage 100
        // hands a quarter of that back, same numbers as the owned-target case.
        let attacker = Identity::from_byte_array([2; 32]);
        let (count, owner) = resolve_planet_combat(100, None, 300, attacker, false, 0, 0, 0, 100);
        assert_eq!(owner, Some(attacker));
        assert_eq!(count, 225);
    }

    #[test]
    fn planet_combat_defense_and_toughness_never_apply_to_a_neutral() {
        // A neutral has no owner to hold Defense or Toughness. Passing non-zero levels for
        // either (as a bogus caller might) must not change the outcome: they are forced to 0
        // regardless, so the fight reduces to a plain subtraction on the defending side.
        let attacker = Identity::from_byte_array([2; 32]);
        for defenders in [0u64, 1, 50, 100, 1000] {
            for arriving in [1u64, 50, 99, 100, 101, 1000] {
                let with_bogus_defense = resolve_planet_combat(
                    defenders, None, arriving, attacker, false,
                    MAX_UPGRADE_LEVEL, MAX_UPGRADE_LEVEL, 0, 0,
                );
                let plain = resolve_combat(defenders, None, arriving, attacker, false);
                assert_eq!(
                    with_bogus_defense, plain,
                    "at {defenders} defenders vs {arriving} arriving"
                );
            }
        }
    }

    // ─── Multi-level upgrade automation tests ─────────────────────────────

    /// The upgrade automation's loop at full price, as `reschedule_planet_automation` runs it
    /// for a planet with no friendly sun nearby.
    fn simulate_multi_upgrade(start_level: u32, start_probes: u64) -> (u32, u64) {
        buy_levels(start_level, start_probes, upgrade_cost)
    }

    #[test]
    fn the_upgrade_loop_applies_the_terraforming_discount_to_every_level() {
        // A budget one probe short of two full-price levels buys only one of them, and the
        // discounted price of both buys both, with nothing left over.
        let full = u64::from(upgrade_cost(1) + upgrade_cost(2));
        let discounted = |l: u32| upgrade_cost_at_terraforming(upgrade_cost(l), MAX_UPGRADE_LEVEL);
        let cheap = u64::from(discounted(1) + discounted(2));
        assert!(cheap < full);
        assert_eq!(buy_levels(1, full - 1, upgrade_cost).0, 2);
        assert_eq!(buy_levels(1, cheap, discounted), (3, 0));
    }

    // upgrade_cost(L) == 100·L²:
    // L1=100, L2=400, L3=900, L4=1600, L5=2500, L6=3600, L7=4900, L8=6400, L9=8100.

    #[test]
    fn upgrade_multi_level_single_step() {
        // Level 1, cost = 100. With 100 probes, upgrade to level 2, 0 left.
        let (level, probes) = simulate_multi_upgrade(1, 100);
        assert_eq!(level, 2);
        assert_eq!(probes, 0);
    }

    #[test]
    fn upgrade_multi_level_two_steps() {
        // Level 1: cost=100, level 2: cost=400. Total=500.
        // With 500 probes → level 3, 0 left.
        let (level, probes) = simulate_multi_upgrade(1, 500);
        assert_eq!(level, 3);
        assert_eq!(probes, 0);
    }

    #[test]
    fn upgrade_multi_level_partial_remainder() {
        // Level 1: cost=100, level 2: cost=400. With 250 probes → level 2 (cost 100
        // paid), 150 left < 400 needed for the next step.
        let (level, probes) = simulate_multi_upgrade(1, 250);
        assert_eq!(level, 2);
        assert_eq!(probes, 150);
    }

    #[test]
    fn upgrade_multi_level_many_steps() {
        // Levels 1 through 5: costs are 100+400+900+1600+2500 = 5500 total.
        // With 5500 probes → level 6, 0 left.
        let (level, probes) = simulate_multi_upgrade(1, 5_500);
        assert_eq!(level, 6);
        assert_eq!(probes, 0);
    }

    #[test]
    fn upgrade_multi_level_not_enough_for_first() {
        // Level 1, cost=100. Only 50 probes → stays at level 1.
        let (level, probes) = simulate_multi_upgrade(1, 50);
        assert_eq!(level, 1);
        assert_eq!(probes, 50);
    }

    #[test]
    fn upgrade_multi_level_caps_at_max() {
        // Level 9, cost=8100. With 20000 probes → level 10 (MAX), 11900 left.
        let (level, probes) = simulate_multi_upgrade(9, 20_000);
        assert_eq!(level, MAX_LEVEL);
        assert_eq!(probes, 11_900);
    }

    #[test]
    fn upgrade_multi_level_all_from_level_1_to_max() {
        // Costs: 100+400+900+1600+2500+3600+4900+6400+8100 = 28500 (levels 1→10).
        let (level, probes) = simulate_multi_upgrade(1, 28_500);
        assert_eq!(level, MAX_LEVEL);
        assert_eq!(probes, 0);
    }

    // ─── End-to-end automation scenario tests ─────────────────────────────

    #[test]
    fn scenario_at_threshold_automation_added_attack_sent() {
        // Planet at level 1, already at the attack threshold (1000), automation added.
        // Should fire immediately (delay = consumed_ms = 0 from last_update_tick).
        let level = 1u32;
        let probe_count = u64::from(ATTACK_AUTOMATION_THRESHOLD); // at the attack threshold

        let delay = compute_schedule_delay_ms(probe_count, level, true, 0, true, false);
        assert_eq!(delay, Some(0));

        let threshold = compute_automation_threshold(level, true, false).unwrap();
        assert!(probe_count >= u64::from(threshold));
    }

    #[test]
    fn scenario_below_threshold_automation_added_builds_then_attacks() {
        // Planet at level 1, 400 probes. Attack threshold 1000 → need 600 more.
        let level = 1u32;
        let probe_count = 400u64;

        let threshold = compute_automation_threshold(level, true, false).unwrap();
        assert_eq!(threshold, ATTACK_AUTOMATION_THRESHOLD);
        assert!(probe_count < u64::from(threshold));

        // Schedule delay: need 600 more probes at 1/min → 600 * 60000.
        let delay = compute_schedule_delay_ms(probe_count, level, true, 0, true, false);
        assert_eq!(delay, Some(600 * PROBE_PRODUCTION_INTERVAL_MS));

        // When the scheduler fires, production reaches the threshold.
        let (probes_at_fire, consumed) = compute_production(probe_count, level, true, 600 * 60_000);
        assert_eq!(probes_at_fire, 1000);
        assert_eq!(consumed, 600 * 60_000);
        assert!(probes_at_fire >= u64::from(threshold)); // Attack fires!
    }

    #[test]
    fn scenario_partial_progress_builds_to_threshold() {
        // Planet at level 1, 999 probes, 15s into building the next probe.
        let level = 1u32;
        let probe_count = 999u64;
        let elapsed_since_tick_ms = 15_000u64;

        // Materialize: 15s < 60s tick → no new probe produced.
        let (current, consumed) = compute_production(probe_count, level, true, elapsed_since_tick_ms);
        assert_eq!(current, 999);
        assert_eq!(consumed, 0);

        let threshold = compute_automation_threshold(level, true, false).unwrap();
        assert!(current < u64::from(threshold));

        // Need 1 more probe → 60000ms from last_update_tick.
        let delay = compute_schedule_delay_ms(probe_count, level, true, elapsed_since_tick_ms, true, false);
        assert_eq!(delay, Some(PROBE_PRODUCTION_INTERVAL_MS));

        let (probes_at_fire, _) = compute_production(probe_count, level, true, 60_000);
        assert_eq!(probes_at_fire, 1000);
        assert!(probes_at_fire >= u64::from(threshold)); // Attack fires!
    }

    #[test]
    fn scenario_reinforcement_pushes_over_threshold_then_attacks() {
        // Planet at level 1, 998 probes; a friendly swarm of 5 arrives.
        let level = 1u32;
        let initial_probes = 998u64;

        let (probes_at_arrival, consumed_at_arrival) = compute_production(initial_probes, level, true, 30_000);
        assert_eq!(probes_at_arrival, 998); // 30s < 60s tick, no new probe
        assert_eq!(consumed_at_arrival, 0);

        // Friendly reinforcement: 998 + 5 = 1003 (over the attack threshold).
        let arriving = 5u64;
        let owner = Identity::from_byte_array([1; 32]);
        let (after_combat, result_owner) = resolve_combat(probes_at_arrival, Some(owner), arriving, owner, false);
        assert_eq!(after_combat, 1003);
        assert_eq!(result_owner, Some(owner));

        let threshold = compute_automation_threshold(level, true, false).unwrap();
        assert!(after_combat >= u64::from(threshold)); // Attack fires immediately.
    }

    #[test]
    fn scenario_automation_builds_attacks_builds_attacks_again() {
        // Planet at level 1, drained to 0 after each attack. Two identical cycles.
        let level = 1u32;
        let threshold = compute_automation_threshold(level, true, false).unwrap();

        let delay1 = compute_schedule_delay_ms(0, level, true, 0, true, false);
        assert_eq!(delay1, Some(ATTACK_AUTOMATION_THRESHOLD as u64 * PROBE_PRODUCTION_INTERVAL_MS));

        let (probes_cycle1, _) = compute_production(0, level, true, ATTACK_AUTOMATION_THRESHOLD as u64 * 60_000);
        assert_eq!(probes_cycle1, u64::from(ATTACK_AUTOMATION_THRESHOLD));
        assert!(probes_cycle1 >= u64::from(threshold));

        let delay2 = compute_schedule_delay_ms(0, level, true, 0, true, false);
        let (probes_cycle2, _) = compute_production(0, level, true, ATTACK_AUTOMATION_THRESHOLD as u64 * 60_000);
        assert_eq!(probes_cycle2, u64::from(ATTACK_AUTOMATION_THRESHOLD));
        assert!(probes_cycle2 >= u64::from(threshold));

        // Identical cycle timing.
        assert_eq!(delay1, delay2);
    }

    #[test]
    fn print_example_map() {
        // Visualize the spiral-galaxy planet field over the whole disk. The map is
        // downsampled so it fits in a terminal: each character is one sample cell.
        // '@' = dense (a planet is very likely here)   '#' = planet likely
        // '+' = some chance    '.' = faint    ' ' = empty / outside the disk
        // 'O' = a sun cell     'S' = the new-player spawn rim
        use std::fmt::Write;
        let world_seed: u64 = 0;
        let arms = galaxy_arms(world_seed);
        let cols = 100i32; // character columns across the map
        let step = (GALAXY_RADIUS * 2) / cols; // grid units per sample cell
        let step = step.max(1);
        let spawn_min_radius = GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS as f64;

        let mut out = String::new();
        writeln!(out).unwrap();
        writeln!(out, "=== Galaxy preview (seed {}, {} arms, radius {}) ===", world_seed, arms, GALAXY_RADIUS).unwrap();
        writeln!(out, "RADIAL_SCALE_FRAC = {}, PITCH_TAN = {}, WINDING_N = {}, ARM_FLOOR = {}",
            GALAXY_RADIAL_SCALE_FRAC, GALAXY_ARM_PITCH_TAN, GALAXY_ARM_WINDING_N, GALAXY_ARM_FLOOR).unwrap();
        writeln!(out, "each cell ~= {} grid units; spawn rim at r >= {:.0}", step, spawn_min_radius).unwrap();
        writeln!(out).unwrap();

        // Tally totals the same way generation places them: a sun rolls first (subject to
        // minimum separation, greedy in y-then-x order), planets fill the rest.
        let mut expected_planets = 0.0f64;
        let mut suns: std::collections::HashSet<(i32, i32)> = std::collections::HashSet::new();
        let sep2 = (SUN_MIN_SEPARATION as f64) * (SUN_MIN_SEPARATION as f64);
        let mut y = -GALAXY_RADIUS;
        while y <= GALAXY_RADIUS {
            let mut x = -GALAXY_RADIUS;
            while x <= GALAXY_RADIUS {
                let d = galaxy_density(x, y, world_seed, arms);
                if d > 0.0 {
                    let sun_here = galaxy_spawns_sun(x, y, world_seed, d)
                        && !suns.iter().any(|&(sx, sy)| {
                            let (dx, dy) = ((sx - x) as f64, (sy - y) as f64);
                            dx * dx + dy * dy < sep2
                        });
                    if sun_here {
                        suns.insert((x, y));
                    } else {
                        expected_planets += d;
                    }
                }
                x += 1;
            }
            y += 1;
        }
        let sun_count = suns.len();

        let mut y = -GALAXY_RADIUS;
        while y <= GALAXY_RADIUS {
            let mut x = -GALAXY_RADIUS;
            while x <= GALAXY_RADIUS {
                let r = ((x as f64) * (x as f64) + (y as f64) * (y as f64)).sqrt();
                let density = galaxy_density(x, y, world_seed, arms);
                // Show a sun if any sun cell falls in this sample cell.
                let has_sun = (y..y + step).any(|sy| (x..x + step).any(|sx| suns.contains(&(sx, sy))));

                let ch = if r > GALAXY_RADIUS as f64 {
                    ' '
                } else if has_sun {
                    'O'
                } else if density >= 0.30 {
                    '@'
                } else if density >= 0.15 {
                    '#'
                } else if density >= 0.05 {
                    '+'
                } else if density > 0.0 {
                    // Mark the spawn rim faintly so it is visible in the preview.
                    if (r - spawn_min_radius).abs() < step as f64 { 'S' } else { '.' }
                } else {
                    ' '
                };
                write!(out, "{}", ch).unwrap();
                x += step;
            }
            writeln!(out).unwrap();
            y += step;
        }

        writeln!(out).unwrap();
        writeln!(out, "Legend: @=dense #=planet +=some .=faint O=sun S=spawn rim ' '=empty/outside").unwrap();
        writeln!(out, "Expected total planets ~= {:.0}; total suns = {}", expected_planets, sun_count).unwrap();

        // Emitted via the log crate (shown with `cargo test -- --nocapture` when a logger
        // is active; no-op otherwise).
        log::info!("{}", out);
    }

    /// Write the fully generated world to an image (24-bit BMP, hand-encoded so the
    /// module needs no extra dependencies). Each pixel is one grid cell: a planet, a sun,
    /// or empty space. This reproduces the exact deterministic placement done by
    /// `process_galaxy_gen` — per cell, a sun rolls first (`galaxy_spawns_sun`) and a
    /// planet otherwise (`galaxy_density` + `position_hash`) — so the image matches what
    /// the live galaxy would contain for the same seed.
    ///
    /// Marked `#[ignore]` so it doesn't write a file on every `cargo test`. Run it with:
    ///   cargo test write_world_to_image -- --ignored --nocapture
    /// The output is `<crate>/world_map.bmp` (opens in Preview, browsers, etc.).
    #[test]
    #[ignore]
    fn write_world_to_image() {
        // Change this to preview a different world; each seed re-rolls the arm count (3–7).
        let world_seed: u64 = 0;
        let arms = galaxy_arms(world_seed);

        // One pixel per grid cell. (r, g, b) per cell, row-major with y ascending.
        // Suns use the same greedy minimum-separation as generation (same y-then-x order),
        // so the preview matches the live galaxy exactly.
        let side = (2 * GALAXY_RADIUS + 1) as usize;
        let (width, height) = (side, side);
        let mut pixels: Vec<(u8, u8, u8)> = vec![(0, 0, 0); width * height];
        let mut planet_count = 0u64;
        let mut placed_suns: Vec<(i32, i32)> = Vec::new();
        let sep2 = (SUN_MIN_SEPARATION as f64) * (SUN_MIN_SEPARATION as f64);
        let sun_too_close = |suns: &[(i32, i32)], x: i32, y: i32| {
            suns.iter().any(|&(sx, sy)| {
                let (dx, dy) = ((sx - x) as f64, (sy - y) as f64);
                dx * dx + dy * dy < sep2
            })
        };
        for (row, y) in (-GALAXY_RADIUS..=GALAXY_RADIUS).enumerate() {
            for (col, x) in (-GALAXY_RADIUS..=GALAXY_RADIUS).enumerate() {
                let d = galaxy_density(x, y, world_seed, arms);
                let color = if d <= 0.0 {
                    (0, 0, 0) // empty space
                } else if galaxy_spawns_sun(x, y, world_seed, d) && !sun_too_close(&placed_suns, x, y) {
                    placed_suns.push((x, y));
                    (255u8, 210u8, 60u8) // sun: warm yellow (takes precedence)
                } else if position_hash(x, y, world_seed) < d {
                    planet_count += 1;
                    (180u8, 200u8, 255u8) // planet: pale blue
                } else {
                    (0, 0, 0) // empty space
                };
                pixels[row * width + col] = color;
            }
        }
        let sun_count = placed_suns.len();

        // Encode an uncompressed 24-bit BMP (BITMAPINFOHEADER). Rows are bottom-up and
        // each row is padded to a 4-byte boundary; pixels are stored BGR.
        let row_stride = ((width * 3 + 3) / 4) * 4;
        let pixel_data_size = row_stride * height;
        let file_size = 54 + pixel_data_size;
        let mut buf: Vec<u8> = Vec::with_capacity(file_size);
        buf.extend_from_slice(b"BM");
        buf.extend_from_slice(&(file_size as u32).to_le_bytes());
        buf.extend_from_slice(&0u32.to_le_bytes()); // reserved
        buf.extend_from_slice(&54u32.to_le_bytes()); // pixel data offset
        buf.extend_from_slice(&40u32.to_le_bytes()); // info header size
        buf.extend_from_slice(&(width as i32).to_le_bytes());
        buf.extend_from_slice(&(height as i32).to_le_bytes()); // positive => bottom-up
        buf.extend_from_slice(&1u16.to_le_bytes()); // planes
        buf.extend_from_slice(&24u16.to_le_bytes()); // bits per pixel
        buf.extend_from_slice(&0u32.to_le_bytes()); // BI_RGB (no compression)
        buf.extend_from_slice(&(pixel_data_size as u32).to_le_bytes());
        buf.extend_from_slice(&2835u32.to_le_bytes()); // x pixels/meter (~72 dpi)
        buf.extend_from_slice(&2835u32.to_le_bytes()); // y pixels/meter
        buf.extend_from_slice(&0u32.to_le_bytes()); // colors used
        buf.extend_from_slice(&0u32.to_le_bytes()); // important colors
        let pad = row_stride - width * 3;
        for row in (0..height).rev() {
            for col in 0..width {
                let (r, g, b) = pixels[row * width + col];
                buf.push(b);
                buf.push(g);
                buf.push(r);
            }
            for _ in 0..pad {
                buf.push(0);
            }
        }

        let path = concat!(env!("CARGO_MANIFEST_DIR"), "/world_map.bmp");
        std::fs::write(path, &buf).unwrap();
        log::info!("Wrote generated world image ({}x{}) to {}", width, height, path);
        log::info!("seed {}, {} arms — {} planets, {} suns", world_seed, arms, planet_count, sun_count);
    }

    // ─── the tier ladder and the launch planner ─────────────────────────────
    //
    // All pure, so every case here runs without a `ReducerContext`. That matters more than
    // usual: the four launch write paths have no Rust coverage at all, so this is what
    // makes "the unification changed no arithmetic" a checkable claim rather than a promise.

    use crate::launch_spec::{
        arrival_resolver, arrival_unit_cost, arriving_units_at, pair_allowed,
        plan_launch, ArrivalResolver, BodyKind as LaunchBody, LaunchRefusal, Tier,
    };

    /// Every toll worth testing a rule at: none, a mid-range border, and the wall.
    const TOLL_AXIS: [u32; 4] = [0, 50, TEST_BORDER_TOLL_PCT, 100];

    #[test]
    fn the_two_bodies_that_share_a_unit_share_a_rung() {
        assert_eq!(LaunchBody::Comet.tier(), LaunchBody::Planet.tier());
        assert_eq!(LaunchBody::Base.tier(), LaunchBody::Sun.tier());
        assert_eq!(LaunchBody::BlackHole.tier(), Tier::Mega);
    }

    #[test]
    fn a_launch_reaches_its_own_rung_and_one_up_only() {
        for source in LaunchBody::ALL {
            for target in LaunchBody::ALL {
                let step = target.tier() as i8 - source.tier() as i8;
                assert_eq!(
                    pair_allowed(source, target),
                    step == 0 || step == 1,
                    "{:?} -> {:?}",
                    source,
                    target
                );
            }
        }
    }

    #[test]
    fn only_a_sun_prices_its_arrival_with_conversion() {
        // A base sits on the sun's rung but takes no probe tech, so the same planet converts
        // at different rates depending on which of the two it aims at.
        let discounted = arrival_unit_cost(Tier::Probe, LaunchBody::Sun, MAX_UPGRADE_LEVEL);
        assert!(discounted < SUPERPROBE_COST);
        assert_eq!(
            arrival_unit_cost(Tier::Probe, LaunchBody::Base, MAX_UPGRADE_LEVEL),
            SUPERPROBE_COST
        );
        // Without Conversion, a sun costs the flat rate like everything else.
        assert_eq!(arrival_unit_cost(Tier::Probe, LaunchBody::Sun, 0), SUPERPROBE_COST);
    }

    #[test]
    fn nothing_converts_within_a_rung() {
        for body in LaunchBody::ALL {
            assert_eq!(arrival_unit_cost(body.tier(), body, MAX_UPGRADE_LEVEL), 1);
        }
        // The mistake this guards: routing a super-probe swarm at a base through the
        // planet-sourced arrival, which divides by SUPERPROBE_COST. A silent 100x loss.
        assert_eq!(arriving_units_at(Tier::Super, LaunchBody::Base, 500, 0, 0), 500);
        assert_eq!(arriving_units_at(Tier::Probe, LaunchBody::Base, 500, 0, 0), 5);
        // Same shape one rung up: megaprobes arriving at a black hole do not convert again.
        assert_eq!(arriving_units_at(Tier::Mega, LaunchBody::BlackHole, 7, 0, 0), 7);
        assert_eq!(
            arriving_units_at(Tier::Super, LaunchBody::BlackHole, 700, 0, 0),
            700 / u64::from(MEGAPROBE_COST)
        );
    }

    #[test]
    fn tech_scaled_combat_is_decided_by_the_target_alone() {
        for body in LaunchBody::ALL {
            let want = match body {
                LaunchBody::Planet | LaunchBody::Comet => ArrivalResolver::TechScaled,
                LaunchBody::Base => ArrivalResolver::Fortified,
                _ => ArrivalResolver::Plain,
            };
            assert_eq!(arrival_resolver(body), want, "{:?}", body);
        }
    }

    /// THE invariant that makes the unification safe.
    ///
    /// The four launch write paths disagree today about whether the floor is checked
    /// against the requested payload or the trimmed one. This says the answer is the same
    /// either way, so collapsing them onto one order cannot tighten a path. That matters
    /// because one of those paths is the relay firing, which DELETES the player's standing
    /// order when a launch returns `Err`.
    #[test]
    fn a_request_at_the_floor_always_trims_to_something_at_the_floor() {
        for kind in LaunchKind::ALL {
            for loss in TOLL_AXIS {
                for conversion in [0, MAX_UPGRADE_LEVEL] {
                    let Some(floor) = payload_floor(kind, conversion, loss) else {
                        continue; // unreachable border: no floor to be at
                    };
                    let cost = unit_cost(kind, conversion);
                    for extra in [0, 1, 7, 99, 1000] {
                        let request = u64::from(floor).saturating_add(extra);
                        let trimmed = loss_free_payload(request, cost, loss)
                            .expect("at or above the floor, something converts");
                        assert!(
                            trimmed >= u64::from(floor),
                            "{:?} loss={} conv={} request={} trimmed={} floor={}",
                            kind, loss, conversion, request, trimmed, floor,
                        );
                    }
                }
            }
        }
    }

    #[test]
    fn a_plan_refuses_in_a_fixed_order() {
        let k = LaunchKind::PlanetSun;
        // Empty beats everything, including a garrison that could not have paid anyway.
        assert_eq!(plan_launch(k, 0, 0, 0, 100), Err(LaunchRefusal::Empty));
        // Short beats unreachable: "you do not have that many" is the more actionable of
        // the two, and it is true regardless of where the payload was going.
        assert_eq!(plan_launch(k, 5, 10, 0, 100), Err(LaunchRefusal::NotEnough));
        // Unreachable beats the floor, because at a total toll there is no floor to name.
        assert_eq!(plan_launch(k, 10_000, 10_000, 0, 100), Err(LaunchRefusal::Unreachable));
        // And under the floor carries the floor, for the message.
        let floor = payload_floor(k, 0, 0).unwrap();
        assert_eq!(
            plan_launch(k, 10_000, u64::from(floor - 1), 0, 0),
            Err(LaunchRefusal::BelowFloor(floor))
        );
    }

    #[test]
    fn a_plan_debits_only_what_converts() {
        // One rung up with no toll: 250 probes buy two super-probes and the odd 50 stay
        // home rather than being spent and destroyed on arrival.
        let plan = plan_launch(LaunchKind::PlanetSun, 1000, 250, 0, 0).unwrap();
        let two = u64::from(2 * SUPERPROBE_COST);
        assert_eq!(plan.payload, two);
        assert_eq!(plan.launched, two);
        assert_eq!(plan.remaining, 1000 - two);
        // The swarm carries SOURCE units; the arrival is what divides.
        assert_eq!(
            arriving_units_at(Tier::Probe, LaunchBody::Sun, plan.launched, 0, 0),
            2
        );
    }

    #[test]
    fn a_plan_within_a_rung_moves_the_whole_request() {
        let plan = plan_launch(LaunchKind::PlanetPlanet, 500, 137, 0, 0).unwrap();
        assert_eq!(plan.payload, 137);
        assert_eq!(plan.launched, 137);
        assert_eq!(plan.remaining, 363);
    }

    #[test]
    fn a_plan_never_flies_an_empty_swarm() {
        // Every accepted plan lands at least one unit, at every toll and every pairing.
        for kind in LaunchKind::ALL {
            for loss in TOLL_AXIS {
                let Some(floor) = payload_floor(kind, 0, loss) else { continue };
                let plan = plan_launch(kind, u64::MAX, u64::from(floor), 0, loss).unwrap();
                assert!(plan.launched >= 1, "{:?} loss={}", kind, loss);
                assert!(plan.payload <= u64::from(floor), "{:?} loss={}", kind, loss);
            }
        }
    }

    /// The device cap on push subscriptions. The reducer and the repair pass in
    /// `migrations.rs` share this function, so it is the one place the eviction policy is
    /// decided and the only part of either that is testable without a `ReducerContext`.
    #[test]
    fn an_account_at_or_under_the_push_cap_loses_nothing() {
        assert!(crate::chat::ids_over_cap(vec![], 10).is_empty());
        assert!(crate::chat::ids_over_cap(vec![1, 2, 3], 10).is_empty());
        assert!(crate::chat::ids_over_cap((1..=10).collect(), 10).is_empty());
    }

    #[test]
    fn the_oldest_push_subscriptions_go_first_whatever_order_the_table_gives() {
        // The table iterator guarantees no order, so the function has to impose one.
        // `sub_id` is auto_inc, so the lowest ids are the devices registered longest ago.
        assert_eq!(crate::chat::ids_over_cap(vec![5, 1, 9, 3], 2), vec![1, 3]);
        assert_eq!(crate::chat::ids_over_cap(vec![3, 9, 1, 5], 2), vec![1, 3]);
    }

    #[test]
    fn one_push_trim_pass_is_enough_however_far_over_the_cap() {
        // A leaked account must come back inside the cap in a single pass, not converge
        // over many registrations.
        let evicted = crate::chat::ids_over_cap((1..=100).collect(), 10);
        assert_eq!(evicted.len(), 90);
        assert_eq!(*evicted.last().unwrap(), 90, "ids 91..=100 are the ten that survive");
    }

    // ─── Emotes ───────────────────────────────────────────────────────────

    #[test]
    fn a_free_emote_needs_no_unlock() {
        let free = (0..EMOTE_COUNT).find(|&e| emote_is_free(e)).expect("no free emote");
        assert_eq!(emote_usable(free, false), Ok(()));
    }

    #[test]
    fn a_paid_emote_needs_its_unlock() {
        let paid = (0..EMOTE_COUNT).find(|&e| !emote_is_free(e)).expect("no paid emote");
        assert_eq!(emote_usable(paid, false), Err("Emote not owned"));
        assert_eq!(emote_usable(paid, true), Ok(()));
    }

    #[test]
    fn an_emote_missing_from_the_price_map_is_never_free() {
        // The map's `default` is what keeps a new emote from going free by omission.
        assert!(!emote_is_free(EMOTE_COUNT));
        assert!(emote_price_credits(u8::MAX) > 0);
    }

    #[test]
    fn an_unknown_emote_is_refused_even_when_owned() {
        assert_eq!(emote_usable(EMOTE_COUNT, true), Err("Unknown emote"));
        assert_eq!(emote_usable(u8::MAX, false), Err("Unknown emote"));
    }

    #[test]
    fn the_emote_cap_counts_new_bodies_but_not_replacements() {
        assert_eq!(emote_placement(0, false), Ok(()));
        assert_eq!(emote_placement(EMOTE_MAX_ACTIVE_PER_PLAYER - 1, false), Ok(()));
        assert!(emote_placement(EMOTE_MAX_ACTIVE_PER_PLAYER, false).is_err());
        // Swapping the emote on a body that already carries one is a row for a row.
        assert_eq!(emote_placement(EMOTE_MAX_ACTIVE_PER_PLAYER, true), Ok(()));
    }

    #[test]
    fn an_emote_row_mirrors_its_target_into_the_indexed_columns() {
        let owner = Identity::from_byte_array([3; 32]);
        let cases = [
            (EmoteTarget::Planet(11), EMOTE_KIND_PLANET),
            (EmoteTarget::Sun(12), EMOTE_KIND_SUN),
            (EmoteTarget::Meteorite(13), EMOTE_KIND_METEORITE),
            (EmoteTarget::Base(14), EMOTE_KIND_BASE),
            (EmoteTarget::BlackHole(15), EMOTE_KIND_BLACK_HOLE),
        ];
        let mut kinds = HashSet::new();
        for (target, kind) in cases {
            let row = emote_row(target, owner, 0, Timestamp::UNIX_EPOCH);
            assert_eq!((row.target_kind, row.target_id), target.key());
            assert_eq!(row.target_kind, kind);
            assert!(kinds.insert(kind), "two target kinds share key {kind}");
        }
    }

    // ─── body name tests ──────────────────────────────────────────────────

    #[test]
    fn body_name_trims_and_strips_control_characters() {
        assert_eq!(validate_body_name("  Kepler\n  "), Ok(Some("Kepler".to_string())));
    }

    #[test]
    fn blank_body_name_clears() {
        assert_eq!(validate_body_name(""), Ok(None));
        assert_eq!(validate_body_name("  \t "), Ok(None));
    }

    #[test]
    fn body_name_length_is_counted_in_characters() {
        let fits = "ü".repeat(MAX_BODY_NAME_LENGTH);
        assert!(fits.len() > MAX_BODY_NAME_LENGTH);
        assert_eq!(validate_body_name(&fits), Ok(Some(fits.clone())));
        assert!(validate_body_name(&"a".repeat(MAX_BODY_NAME_LENGTH + 1)).is_err());
    }

    #[test]
    fn body_keys_never_collide_across_kinds() {
        let mut keys = std::collections::HashSet::new();
        for id in [0u64, 1, 7, (1 << 56) - 1] {
            for target in [NamedBody::Planet(id), NamedBody::Sun(id), NamedBody::Base(id), NamedBody::BlackHole(id)] {
                assert!(keys.insert(target.key()), "{target:?} collides");
            }
        }
    }

    #[test]
    fn body_key_matches_the_client_mirror() {
        // The same vectors as `bodyKey` in client/src/bodyNames.test.ts.
        assert_eq!(NamedBody::Planet(5).key(), 5);
        assert_eq!(NamedBody::Sun(5).key(), (1 << 56) | 5);
        assert_eq!(NamedBody::Base(5).key(), (2 << 56) | 5);
        assert_eq!(NamedBody::BlackHole(5).key(), (3 << 56) | 5);
    }

    #[test]
    #[should_panic]
    fn body_key_refuses_an_id_it_cannot_hold() {
        NamedBody::Planet(1 << 56).key();
    }

    #[test]
    fn body_name_row_lowercases_the_unique_column() {
        let row = body_name_row(NamedBody::Sun(3), "Kepler Prime".to_string(), Identity::ZERO, Timestamp::UNIX_EPOCH);
        assert_eq!(row.name_lower, "kepler prime");
        assert_eq!(row.name, "Kepler Prime");
        assert_eq!(row.body_key, NamedBody::Sun(3).key());
    }

    #[test]
    fn stale_stars_are_the_ones_on_bodies_no_longer_held() {
        let me = Identity::from_byte_array([1; 32]);
        let rival = Identity::from_byte_array([2; 32]);
        let stars = [
            (10, NamedBody::Planet(1)),    // still mine
            (11, NamedBody::Sun(2)),       // captured
            (12, NamedBody::Base(3)),      // destroyed
            (13, NamedBody::BlackHole(4)), // released, now unowned
        ];
        let owner_of = |t: NamedBody| match t {
            NamedBody::Planet(_) => Ok(Some(me)),
            NamedBody::Sun(_) => Ok(Some(rival)),
            NamedBody::Base(_) => Err("Body not found".to_string()),
            NamedBody::BlackHole(_) => Ok(None),
        };
        assert_eq!(stale_stars(&stars, me, owner_of), vec![11, 12, 13]);
    }

// ── Moderation ───────────────────────────────────────────────────────────────

mod moderation_rules {
    use crate::balance::*;
    use crate::moderation::*;
    use spacetimedb::Identity;

    const H: u64 = 60 * 60 * 1000;

    #[test]
    fn short_sanctions_are_solo_long_ones_need_a_second_moderator() {
        let m = ModRole::Moderator;
        assert_eq!(mod_authorize(m, MOD_BAN, MOD_SOLO_BAN_MAX_HOURS * H, false, 0), ModDecision::Solo);
        assert_eq!(mod_authorize(m, MOD_BAN, MOD_SOLO_BAN_MAX_HOURS * H + 1, false, 0), ModDecision::NeedsCosign);
        assert_eq!(mod_authorize(m, MOD_MUTE, H, false, 0), ModDecision::Solo);
        assert_eq!(mod_authorize(m, MOD_MUTE, 48 * H, false, 0), ModDecision::NeedsCosign);
        assert_eq!(mod_authorize(m, MOD_REMOVE, 0, false, 0), ModDecision::NeedsCosign);
        assert_eq!(mod_authorize(m, MOD_RESET_AUTOMATIONS, 0, false, 0), ModDecision::Solo);
        assert_eq!(mod_authorize(m, MOD_WARN, 0, false, 0), ModDecision::Solo);
    }

    #[test]
    fn durations_are_bounded() {
        let m = ModRole::Moderator;
        assert!(matches!(mod_authorize(m, MOD_BAN, 0, false, 0), ModDecision::Denied(_)));
        assert!(matches!(
            mod_authorize(m, MOD_BAN, MOD_BAN_MAX_DAYS * 24 * H + 1, false, 0),
            ModDecision::Denied(_)
        ));
        assert!(matches!(
            mod_authorize(ModRole::Owner, MOD_BAN, MOD_BAN_MAX_DAYS * 24 * H + 1, false, 0),
            ModDecision::Denied(_)
        ));
    }

    #[test]
    fn the_owner_acts_alone_and_only_the_owner_appoints() {
        assert_eq!(mod_authorize(ModRole::Owner, MOD_REMOVE, 0, false, 0), ModDecision::Solo);
        assert_eq!(mod_authorize(ModRole::Owner, MOD_LIFT_BAN, 0, true, 0), ModDecision::Solo);
        assert!(matches!(mod_authorize(ModRole::Moderator, MOD_GRANT, 0, false, 0), ModDecision::Denied(_)));
        assert!(matches!(mod_authorize(ModRole::Moderator, 200, 0, false, 0), ModDecision::Denied(_)));
    }

    #[test]
    fn lifting_a_binding_sanction_needs_a_second_moderator() {
        let m = ModRole::Moderator;
        assert_eq!(mod_authorize(m, MOD_LIFT_BAN, 0, false, 0), ModDecision::Solo);
        assert_eq!(mod_authorize(m, MOD_LIFT_BAN, 0, true, 0), ModDecision::NeedsCosign);
        assert_eq!(mod_authorize(m, MOD_UNMUTE, 0, true, 0), ModDecision::NeedsCosign);
    }

    /// A ban overwrites the running one, so an hour's solo ban on top of a month's binding
    /// one used to cut it to an hour and make it liftable alone.
    #[test]
    fn replacing_a_binding_sanction_needs_a_second_moderator() {
        let m = ModRole::Moderator;
        let now = 1_000 * H;
        let s = |ban_until_ms, ban_binding, mute_until_ms, mute_binding| Sanction {
            identity: Identity::ONE,
            ban_until_ms,
            permanent: false,
            ban_reason: String::new(),
            ban_by: Identity::ZERO,
            ban_binding,
            mute_until_ms,
            mute_reason: String::new(),
            mute_by: Identity::ZERO,
            mute_binding,
        };
        let banned = s(now + 720 * H, true, 0, false);
        assert!(undoes_binding(MOD_BAN, &banned, now));
        assert!(undoes_binding(MOD_LIFT_BAN, &banned, now));
        assert!(!undoes_binding(MOD_MUTE, &banned, now));
        assert!(undoes_binding(MOD_MUTE, &s(0, false, now + H, true), now));
        // A solo sanction, or a binding one that has run out, can be replaced alone.
        assert!(!undoes_binding(MOD_BAN, &s(now + H, false, 0, false), now));
        assert!(!undoes_binding(MOD_BAN, &s(now, true, 0, false), now));
        assert_eq!(mod_authorize(m, MOD_BAN, H, true, 0), ModDecision::NeedsCosign);
        assert_eq!(mod_authorize(m, MOD_MUTE, H, true, 0), ModDecision::NeedsCosign);
        assert_eq!(mod_authorize(ModRole::Owner, MOD_BAN, H, true, 0), ModDecision::Solo);
    }

    #[test]
    fn the_daily_cap_turns_solo_actions_into_proposals() {
        let m = ModRole::Moderator;
        let cap = MOD_SOLO_SANCTIONS_PER_DAY;
        assert_eq!(mod_authorize(m, MOD_BAN, H, false, cap - 1), ModDecision::Solo);
        assert_eq!(mod_authorize(m, MOD_BAN, H, false, cap), ModDecision::NeedsCosign);
        let resets = MOD_SOLO_RESETS_PER_DAY;
        assert_eq!(mod_authorize(m, MOD_RESET_AUTOMATIONS, 0, false, resets), ModDecision::NeedsCosign);
        // Lifting is never capped.
        assert_eq!(mod_authorize(m, MOD_LIFT_BAN, 0, false, 10_000), ModDecision::Solo);
        assert_eq!(mod_cap(MOD_LIFT_BAN), None);
    }

    #[test]
    fn moderators_cannot_target_themselves_each_other_or_the_owner() {
        let a = Identity::from_byte_array([1; 32]);
        let b = Identity::from_byte_array([2; 32]);
        let m = ModRole::Moderator;
        assert!(mod_can_target(m, a, a, true, false).is_err());
        assert!(mod_can_target(m, a, b, true, false).is_err());
        assert!(mod_can_target(m, a, b, false, true).is_err());
        assert!(mod_can_target(m, a, b, false, false).is_ok());
        assert!(mod_can_target(ModRole::Owner, a, b, true, false).is_ok());
        assert!(mod_can_target(ModRole::Owner, a, a, false, true).is_err());
    }

    #[test]
    fn a_proposal_needs_a_different_moderator() {
        let a = Identity::from_byte_array([1; 32]);
        let b = Identity::from_byte_array([2; 32]);
        assert!(!mod_can_approve(a, a));
        assert!(mod_can_approve(a, b));
    }

    #[test]
    fn sanctions_and_proposals_expire_by_the_clock() {
        assert!(sanction_active(1000, false, 999));
        assert!(!sanction_active(1000, false, 1000));
        assert!(sanction_active(0, true, 5_000_000));
        let life = MOD_PROPOSAL_EXPIRY_HOURS * H;
        assert!(!proposal_expired(10, 10 + life - 1));
        assert!(proposal_expired(10, 10 + life));
    }

    #[test]
    fn reasons_are_required_and_bounded() {
        assert!(clean_mod_reason("   ").is_err());
        assert_eq!(clean_mod_reason("  spam  ").unwrap(), "spam");
        assert!(clean_mod_reason(&"x".repeat(MOD_REASON_MAX_LENGTH + 1)).is_err());
    }
}

mod report_rules {
    use crate::balance::*;
    use crate::moderation::*;
    use spacetimedb::Identity;

    const DAY: u64 = 24 * 60 * 60 * 1000;

    #[test]
    fn reports_are_refused_for_self_duplicates_unknown_categories_and_past_the_cap() {
        let a = Identity::from_byte_array([1; 32]);
        let b = Identity::from_byte_array([2; 32]);
        assert!(report_refusal(a, b, REPORT_CHAT, false, 0).is_none());
        assert!(report_refusal(a, a, REPORT_CHAT, false, 0).is_some());
        assert!(report_refusal(a, b, REPORT_OTHER + 1, false, 0).is_some());
        // Only the server files automatic reports.
        assert!(report_refusal(a, b, REPORT_AUTOMATIC, false, 0).is_some());
        assert!(report_refusal(a, b, REPORT_CHAT, true, 0).is_some());
        assert!(report_refusal(a, b, REPORT_CHAT, false, MOD_REPORTS_PER_DAY - 1).is_none());
        assert!(report_refusal(a, b, REPORT_CHAT, false, MOD_REPORTS_PER_DAY).is_some());
    }

    #[test]
    fn the_report_window_resets_after_a_day() {
        assert_eq!(report_quota_step(0, 0, 5 * DAY), (5 * DAY, 1));
        assert_eq!(report_quota_step(5 * DAY, 3, 5 * DAY + 10), (5 * DAY, 4));
        assert_eq!(report_quota_used(5 * DAY, 3, 5 * DAY + 10), 3);
        assert_eq!(report_quota_used(5 * DAY, 3, 6 * DAY), 0);
        assert_eq!(report_quota_step(5 * DAY, 3, 6 * DAY), (6 * DAY, 1));
    }

    #[test]
    fn reports_expire() {
        let life = MOD_REPORT_EXPIRY_DAYS * DAY;
        assert!(!report_expired(100, 100 + life - 1));
        assert!(report_expired(100, 100 + life));
    }

    #[test]
    fn dismissing_reports_is_solo_and_uncapped() {
        assert_eq!(mod_authorize(ModRole::Moderator, MOD_DISMISS_REPORTS, 0, false, 10_000), ModDecision::Solo);
        assert_eq!(mod_cap(MOD_DISMISS_REPORTS), None);
    }
}

mod galaxy_routes {
    use crate::*;

    const CENTRES: [(i32, i32); 2] = [(0, 0), (1_000, 0)];

    #[test]
    fn a_move_inside_one_galaxy_draws_no_route() {
        assert_eq!(galaxy_route_of(&CENTRES, -100, 50, 120, -30), None);
    }

    #[test]
    fn a_move_between_galaxies_draws_centre_to_centre() {
        assert_eq!(galaxy_route_of(&CENTRES, 10, 10, 1_100, -40), Some((0, 0, 1_000, 0)));
    }

    #[test]
    fn a_route_keeps_its_direction() {
        assert_eq!(galaxy_route_of(&CENTRES, 1_100, -40, 10, 10), Some((1_000, 0, 0, 0)));
    }

    #[test]
    fn a_base_in_the_void_is_its_own_endpoint() {
        // Just outside the second disk: the line has to end at the base, not at the
        // galaxy it is staging against, or it would point at nothing anyone can see.
        let void_x = 1_000 - GALAXY_RADIUS - 5;
        assert_eq!(route_endpoint(&CENTRES, void_x, 0), (void_x, 0));
        assert_eq!(galaxy_route_of(&CENTRES, 10, 10, void_x, 0), Some((0, 0, void_x, 0)));
    }

    #[test]
    fn the_disk_rim_counts_as_inside() {
        assert_eq!(route_endpoint(&CENTRES, GALAXY_RADIUS, 0), (0, 0));
        assert_eq!(route_endpoint(&CENTRES, 0, -GALAXY_RADIUS), (0, 0));
    }

    fn who(n: u8) -> Identity {
        Identity::from_byte_array([n; 32])
    }

    #[test]
    fn a_route_carries_its_sender_and_target_holder() {
        assert_eq!(
            galaxy_route_key(&CENTRES, 10, 10, 1_100, -40, who(1), || Some(who(2))),
            Some((0, 0, 1_000, 0, who(1), Some(who(2)))),
        );
    }

    #[test]
    fn a_move_inside_one_galaxy_never_looks_up_its_target() {
        let key = galaxy_route_key(&CENTRES, -100, 50, 120, -30, who(1), || panic!("looked up a target"));
        assert_eq!(key, None);
    }

    #[test]
    fn two_senders_on_one_pair_are_two_routes_and_one_sender_twice_is_one() {
        let routes: HashSet<_> = [
            galaxy_route_key(&CENTRES, 10, 10, 1_100, -40, who(1), || None),
            galaxy_route_key(&CENTRES, 20, -5, 1_050, 30, who(1), || None),
            galaxy_route_key(&CENTRES, 10, 10, 1_100, -40, who(2), || None),
        ].into_iter().flatten().collect();
        assert_eq!(routes.len(), 2);
    }

    #[test]
    fn a_target_changing_hands_is_a_different_route() {
        let before = galaxy_route_key(&CENTRES, 10, 10, 1_100, -40, who(1), || None);
        let after = galaxy_route_key(&CENTRES, 10, 10, 1_100, -40, who(1), || Some(who(3)));
        assert_ne!(before, after);
    }

    #[test]
    fn extreme_coordinates_do_not_overflow() {
        assert!(!disk_contains(i32::MAX - 10, 0, i32::MIN, 0));
        assert!(disk_contains(i32::MAX - 10, 0, i32::MAX, 0));
    }
}

    // ── Research queue ─────────────────────────────────────────────────────────

    /// A flat price, so each case reads off the energy it is given.
    fn flat_cost(_tech: u8, _level: u32) -> u64 { 100 }

    #[test]
    fn a_queue_buys_its_front_only_once_it_is_affordable() {
        let levels = [0u32; TECH_COUNT];
        let q = [TECH_CONSTRUCTION, TECH_VELOCITY];
        assert_eq!(next_queue_step(&[], &levels, 1_000, flat_cost), QueueStep::Idle);
        assert_eq!(next_queue_step(&q, &levels, 99, flat_cost), QueueStep::Wait);
        assert_eq!(next_queue_step(&q, &levels, 100, flat_cost), QueueStep::Buy(TECH_CONSTRUCTION));
    }

    #[test]
    fn a_queue_never_skips_ahead_of_an_unaffordable_front() {
        // Velocity behind it would be affordable at this price; the order is the plan.
        let levels = [0u32; TECH_COUNT];
        let cost = |t: u8, _l: u32| if t == TECH_CONSTRUCTION { 500 } else { 1 };
        assert_eq!(next_queue_step(&[TECH_CONSTRUCTION, TECH_VELOCITY], &levels, 100, cost), QueueStep::Wait);
    }

    #[test]
    fn a_queue_drops_a_front_that_can_never_be_bought() {
        let mut levels = [0u32; TECH_COUNT];
        levels[TECH_VELOCITY as usize] = MAX_UPGRADE_LEVEL;
        assert_eq!(next_queue_step(&[TECH_VELOCITY], &levels, u64::MAX, flat_cost), QueueStep::Drop);
        assert_eq!(next_queue_step(&[TECH_COUNT as u8], &levels, u64::MAX, flat_cost), QueueStep::Drop);
    }

    #[test]
    fn a_queue_may_open_a_tech_it_unlocks_earlier_in_the_same_queue() {
        let start = balance::TECH_NEED_LEVELS[0];
        let mut levels = [0u32; TECH_COUNT];
        levels[TECH_CONSTRUCTION as usize] = start - 1;
        assert!(research_queue_problem(&[TECH_CONVERSION], &levels).unwrap().starts_with("Requires"));
        assert_eq!(research_queue_problem(&[TECH_CONSTRUCTION, TECH_CONVERSION], &levels), None);
        // Order matters: the gate is checked where the entry sits.
        assert!(research_queue_problem(&[TECH_CONVERSION, TECH_CONSTRUCTION], &levels).is_some());
    }

    #[test]
    fn a_queue_refuses_too_many_levels_and_levels_past_max() {
        let mut levels = [0u32; TECH_COUNT];
        assert!(research_queue_problem(&vec![TECH_CONSTRUCTION; RESEARCH_QUEUE_MAX + 1], &levels).is_some());
        assert_eq!(research_queue_problem(&vec![TECH_CONSTRUCTION; RESEARCH_QUEUE_MAX], &levels), None);
        levels[TECH_CONSTRUCTION as usize] = MAX_UPGRADE_LEVEL - 1;
        assert_eq!(research_queue_problem(&[TECH_CONSTRUCTION], &levels), None);
        assert!(research_queue_problem(&[TECH_CONSTRUCTION, TECH_CONSTRUCTION], &levels).is_some());
        assert!(research_queue_problem(&[TECH_COUNT as u8], &levels).is_some());
    }
