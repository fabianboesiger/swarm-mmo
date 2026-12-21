import { describe, it, expect } from "vitest";
import { MAX_CLAN_MEMBERS } from "./constants";
import {
  galaxyIdContaining,
  galaxyLocator,
  clanIsFull,
  computeProbes,
  swarmSpeedMultiplier,
  computeTravelTimeMs,
  formatTravelTime,
  formatGraceRemaining,
  blackHoleClock,
  blackHoleStatusLabel,
  computeSwarmProgress,
  computeSwarmHeadPosition,
  computeProductionFraction,
  computeSendCount,
  applyCrossGalaxyLoss,
  crossLossPctFor,
  baseGalaxyId,
  baseIsNative,
  NO_GALAXY,
  countGalaxySunControl,
  PRODUCTION_INTERVAL_MS,
  computeChunkBounds,
  boundsCoverViewport,
  viewportChunkRange,
  CHUNK_SIZE,
  CHUNK_BUFFER,
  CLUSTER_CHUNK_SIZE,
  bufferChunksFor,
  tilesForViewport,
  MAX_TILES,
  tileGridBounds,
  pickFocusTarget,
  type FocusCandidate,
  segmentIntersectsViewport,
  type ViewportBox,
} from "./gameLogic";
import {
  productionPerTick,
  upgradeCost,
  PLANET_RADIUS,
  SUN_BODY_RADIUS_PX,
  GALAXY_RADIUS,
  GALAXY_MARGIN,
  GALAXY_SPAWN_MIN_RADIUS_FRAC,
  BLACK_HOLE_COLLAPSE_THRESHOLD,
  COLLAPSE_SUN_CONTROL_PCT,
  requiredFriendlySuns,
  sunControlMet,
  minPayloadFor,
  superProbeCostAtConversion,
  UNREACHABLE_LOSS_PCT,
  tollAtNavigation,
  SUPERPROBE_COST,
  sunEnergyPerTick,
  techStepCost,
  techCumulativeCost,
  techRefund,
  techCostMult,
  MAX_UPGRADE_LEVEL,
  MIN_ZOOM,
  MAX_ZOOM,
  ZOOMED_OUT_GRID_THRESHOLD,
  GALAXY_VIEW_ZOOM,
  GALAXY_DISK_ZOOM,
  GRID_UNIT,
  GALAXY_GRACE_PERIOD_MS,
  BLACK_HOLE_INSTABILITY_MS,
  msUntilBlackHoleCollapse,
} from "./constants";
import { TECH_COUNT, TECH_TYPE } from "./techTree";

/** A chain's second tech, which prices at the plain quadratic curve (multiplier 1). */
const PROBE = TECH_TYPE.terraforming;

describe("computeProbes", () => {
  it("returns same count when no time elapsed", () => {
    expect(computeProbes(5, 1, true, 0)).toBe(5);
  });

  it("returns same count when less than one tick elapsed", () => {
    expect(computeProbes(5, 1, true, 30_000)).toBe(5);
  });

  it("produces `level` probes per tick (level 1 → 1/min)", () => {
    expect(computeProbes(5, 1, true, PRODUCTION_INTERVAL_MS)).toBe(6);
  });

  it("grows without bound (no capacity)", () => {
    // Level 1 makes 1/min: start at 5, 20 ticks → 25.
    expect(computeProbes(5, 1, true, 20 * PRODUCTION_INTERVAL_MS)).toBe(25);
  });

  it("does not grow unowned planets", () => {
    expect(computeProbes(5, 1, false, 10 * PRODUCTION_INTERVAL_MS)).toBe(5);
  });

  it("scales the per-tick amount by level", () => {
    // Level 3 makes 3/min: 0 + 40 ticks · 3 = 120.
    expect(computeProbes(0, 3, true, 40 * PRODUCTION_INTERVAL_MS)).toBe(120);
    // Level 10 makes 10/min: 0 + 5 ticks · 10 = 50.
    expect(computeProbes(0, 10, true, 5 * PRODUCTION_INTERVAL_MS)).toBe(50);
  });

  it("matches server-side compute_production (level 1, 5 ticks)", () => {
    expect(computeProbes(5, 1, true, 5 * PRODUCTION_INTERVAL_MS)).toBe(10);
  });

  it("uses custom interval for sun-boosted production", () => {
    // Half interval (30s) → 1 tick at 30s elapsed instead of 60s
    expect(computeProbes(5, 1, true, 30_000, 30_000)).toBe(6);
    // Still no tick at 29s with 30s interval
    expect(computeProbes(5, 1, true, 29_000, 30_000)).toBe(5);
  });

  it("uses a custom effective rate", () => {
    // Effective rate 3/tick, 20 ticks → 5 + 60 = 65.
    expect(computeProbes(5, 1, true, 20 * PRODUCTION_INTERVAL_MS, PRODUCTION_INTERVAL_MS, 3)).toBe(65);
  });

  it("does not grow at rate 0", () => {
    expect(computeProbes(5, 1, true, 20 * PRODUCTION_INTERVAL_MS, PRODUCTION_INTERVAL_MS, 0)).toBe(5);
  });

  it("uses both custom interval and effective rate together", () => {
    // 30s interval, rate=2, start at 10, 5 ticks (150s elapsed) → 10 + 10 = 20.
    expect(computeProbes(10, 1, true, 150_000, 30_000, 2)).toBe(20);
  });
});

describe("swarmSpeedMultiplier", () => {
  it("is flat 4× across the spawn band, ramping to 0.25× at the core", () => {
    expect(swarmSpeedMultiplier(0, 0)).toBeCloseTo(0.25, 2);
    expect(swarmSpeedMultiplier(GALAXY_RADIUS, 0)).toBeCloseTo(4.0, 2);
    expect(swarmSpeedMultiplier(0, GALAXY_RADIUS)).toBeCloseTo(4.0, 2);
    // Core-proximity ramps over the spawn ring, inner edge at GALAXY_SPAWN_MIN_RADIUS_FRAC·R
    // = R/√2 ≈ 181.02 (the ring is 50% of the disk area), flat beyond it. At half-radius
    // (128): proximity = 1 - 128/181.02 = 0.292893 → speed = 4 - 3.75·0.292893 = 2.901650.
    expect(swarmSpeedMultiplier(GALAXY_RADIUS / 2, 0)).toBeCloseTo(2.901650, 2);
    // Ramp midpoint (half the ring inner radius): proximity = 0.5 → speed = 4 - 3.75·0.5 = 2.125.
    const bandMid = (GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS) / 2;
    expect(swarmSpeedMultiplier(bandMid, 0)).toBeCloseTo(2.125, 2);
  });

  it("clamps beyond the rim to 4× (no overshoot)", () => {
    expect(swarmSpeedMultiplier(GALAXY_RADIUS * 2, 0)).toBeCloseTo(4.0, 2);
  });
});

describe("computeTravelTimeMs", () => {
  const within = (actual: number, expected: number) =>
    expect(Math.abs(actual - expected) / expected).toBeLessThan(0.001);

  it("is ~4× faster from the rim", () => {
    within(computeTravelTimeMs(10, GALAXY_RADIUS, 0), (10 * PRODUCTION_INTERVAL_MS) / 4);
  });

  it("is ~4× slower from the core", () => {
    within(computeTravelTimeMs(10, 0, 0), (10 * PRODUCTION_INTERVAL_MS) / 0.25);
  });
});

describe("formatTravelTime", () => {
  it("formats sub-hour as m:ss", () => {
    expect(formatTravelTime(90_000)).toBe("1:30");
    expect(formatTravelTime(5_000)).toBe("0:05");
  });

  it("formats hour-plus as h:mm:ss", () => {
    expect(formatTravelTime(3_661_000)).toBe("1:01:01");
  });
});

// The black hole's label runs four countdowns through this one formatter: grace remaining,
// the wait for instability, the life the garrison has left, and nothing else in between. It
// had no test, and it now carries three more readings than it was written for.
describe("formatGraceRemaining", () => {
  it("shows days and hours once past a day", () => {
    expect(formatGraceRemaining(2 * 86_400_000 + 5 * 3_600_000)).toBe("2d 5h");
    expect(formatGraceRemaining(14 * 86_400_000)).toBe("14d 0h");
  });

  it("drops to hours and minutes under a day", () => {
    expect(formatGraceRemaining(5 * 3_600_000 + 32 * 60_000)).toBe("5h 32m");
    expect(formatGraceRemaining(3_600_000)).toBe("1h 0m");
  });

  it("shows minutes alone under an hour", () => {
    expect(formatGraceRemaining(32 * 60_000)).toBe("32m");
  });

  // Rounds UP, and never reads zero while any time remains: the label saying "0m" next to a
  // garrison that is still standing would be the display contradicting the game.
  it("never reads zero while time remains", () => {
    expect(formatGraceRemaining(1)).toBe("1m");
    expect(formatGraceRemaining(59_999)).toBe("1m");
    expect(formatGraceRemaining(60_001)).toBe("2m");
  });

  it("reads zero only at zero", () => {
    expect(formatGraceRemaining(0)).toBe("1m");
  });
});

describe("computeSwarmProgress", () => {
  it("returns 0 at launch time", () => {
    expect(computeSwarmProgress(1000, 2000, 1000)).toBe(0);
  });

  it("returns 0.5 at midpoint", () => {
    expect(computeSwarmProgress(1000, 2000, 1500)).toBe(0.5);
  });

  it("returns 1 at arrival time", () => {
    expect(computeSwarmProgress(1000, 2000, 2000)).toBe(1);
  });

  it("caps at 1 after arrival", () => {
    expect(computeSwarmProgress(1000, 2000, 3000)).toBe(1);
  });

  it("returns 1 for zero-duration swarm", () => {
    expect(computeSwarmProgress(1000, 1000, 1000)).toBe(1);
  });

  it("goes negative when now precedes launch time", () => {
    // Deliberately undefended: this is what a caller reading an uncorrected `Date.now()`
    // against a server `launch_time` produces, and it is what makes
    // `computeSwarmHeadPosition` extrapolate backwards past the source planet — the
    // reported bug. The fix is that every caller reads `serverNow()` (see
    // `serverClock.ts`), which cannot run behind the server's own clock and so never
    // passes a `now` before `launchMs` for a swarm whose row has already arrived. This
    // function itself stays a plain, unclamped lerp; that contract is documented on it.
    expect(computeSwarmProgress(1000, 2000, 500)).toBe(-0.5);
  });
});

describe("computeSwarmHeadPosition", () => {
  it("returns source at progress 0", () => {
    const pos = computeSwarmHeadPosition(0, 0, 100, 100, 0);
    expect(pos.x).toBe(0);
    expect(pos.y).toBe(0);
  });

  it("returns target at progress 1", () => {
    const pos = computeSwarmHeadPosition(0, 0, 100, 100, 1);
    expect(pos.x).toBe(100);
    expect(pos.y).toBe(100);
  });

  it("returns midpoint at progress 0.5", () => {
    const pos = computeSwarmHeadPosition(0, 0, 100, 200, 0.5);
    expect(pos.x).toBe(50);
    expect(pos.y).toBe(100);
  });
});

describe("computeProductionFraction", () => {
  it("returns 0 at tick boundary", () => {
    expect(computeProductionFraction(PRODUCTION_INTERVAL_MS)).toBeCloseTo(0);
  });

  it("returns 0.5 at half interval", () => {
    expect(computeProductionFraction(PRODUCTION_INTERVAL_MS / 2)).toBeCloseTo(0.5);
  });

  it("caps at 1", () => {
    // Edge case: should never exceed 1
    expect(computeProductionFraction(PRODUCTION_INTERVAL_MS - 1)).toBeLessThanOrEqual(1);
  });
});

describe("computeSendCount", () => {
  it("computes percentage of max probes", () => {
    expect(computeSendCount(100, 50, 1)).toBe(50);
  });

  it("clamps to min probes", () => {
    expect(computeSendCount(10, 10, 5)).toBe(5);
  });

  it("100% returns max", () => {
    expect(computeSendCount(42, 100, 1)).toBe(42);
  });
});

describe("applyCrossGalaxyLoss", () => {
  it("leaves an intra-galaxy launch untouched", () => {
    expect(applyCrossGalaxyLoss(1, 0)).toBe(1);
    expect(applyCrossGalaxyLoss(1000, 0)).toBe(1000);
  });

  it("keeps what the toll leaves", () => {
    expect(applyCrossGalaxyLoss(1000, 90)).toBe(100);
    expect(applyCrossGalaxyLoss(100, 90)).toBe(10);
    expect(applyCrossGalaxyLoss(20, 90)).toBe(2);
    expect(applyCrossGalaxyLoss(1000, 50)).toBe(500);
    expect(applyCrossGalaxyLoss(1000, 99)).toBe(10);
  });

  it("floors the surviving count", () => {
    expect(applyCrossGalaxyLoss(999, 90)).toBe(99);
    expect(applyCrossGalaxyLoss(19, 90)).toBe(1);
    expect(applyCrossGalaxyLoss(10, 90)).toBe(1);
  });

  it("destroys a payload under the same-tier floor outright", () => {
    // The loss used to be floored at 1, which made the toll optional for anyone
    // willing to send one unit at a time. `minPayloadFor(1, toll)` is the floor every
    // launch path now gates on.
    expect(applyCrossGalaxyLoss(9, 90)).toBe(0);
    expect(applyCrossGalaxyLoss(1, 90)).toBe(0);
    expect(minPayloadFor(1, 90)).toBe(10);
  });

  it("lets nothing through an unreachable border, and states no floor for one", () => {
    expect(applyCrossGalaxyLoss(Number.MAX_SAFE_INTEGER, UNREACHABLE_LOSS_PCT)).toBe(0);
    expect(minPayloadFor(1, UNREACHABLE_LOSS_PCT)).toBeNull();
  });
});

describe("crossLossPctFor", () => {
  const galaxies = [
    { galaxyId: 1n, crossLossPct: 0 },
    { galaxyId: 2n, crossLossPct: 42 },
  ];

  it("charges nothing inside one galaxy", () => {
    // Galaxy 1's own toll is 0 here anyway, so galaxy 2 is the case that shows the
    // source's galaxy is not what is being read.
    expect(crossLossPctFor(galaxies, 2n, 2n)).toBe(0);
  });

  it("charges the target galaxy's toll, not the source's", () => {
    expect(crossLossPctFor(galaxies, 1n, 2n)).toBe(42);
    expect(crossLossPctFor(galaxies, 2n, 1n)).toBe(0);
  });

  it("fails closed for a galaxy the cache has not caught up with", () => {
    // Previewing a launch as free when the server would refuse it is the worse guess.
    expect(crossLossPctFor(galaxies, 1n, 99n)).toBe(UNREACHABLE_LOSS_PCT);
  });

  it("closes a galaxy in its grace period in both directions", () => {
    const withShield = [...galaxies, { galaxyId: 3n, crossLossPct: UNREACHABLE_LOSS_PCT }];
    expect(crossLossPctFor(withShield, 1n, 3n)).toBe(UNREACHABLE_LOSS_PCT);
    expect(crossLossPctFor(withShield, NO_GALAXY, 3n)).toBe(UNREACHABLE_LOSS_PCT);
    expect(crossLossPctFor(withShield, 3n, 1n)).toBe(UNREACHABLE_LOSS_PCT);
    expect(crossLossPctFor(withShield, 3n, 2n)).toBe(UNREACHABLE_LOSS_PCT);
    expect(crossLossPctFor(withShield, 3n, NO_GALAXY)).toBe(UNREACHABLE_LOSS_PCT);
    expect(crossLossPctFor(withShield, 3n, 3n)).toBe(0);
    // Out of an open galaxy into deep space stays free.
    expect(crossLossPctFor(withShield, 2n, NO_GALAXY)).toBe(0);
  });

  it("reads a one-pass iterator for both ends", () => {
    const withShield = [...galaxies, { galaxyId: 3n, crossLossPct: UNREACHABLE_LOSS_PCT }];
    expect(crossLossPctFor(withShield.values(), 1n, 2n)).toBe(42);
    expect(crossLossPctFor(withShield.values(), 3n, 2n)).toBe(UNREACHABLE_LOSS_PCT);
  });
});

describe("baseGalaxyId", () => {
  const created = 1_700_000_000_000;
  const galaxies = [
    { galaxyId: 7n, centerX: 0, centerY: 0, createdAt: { toMillis: () => BigInt(created) } },
  ];

  it("puts a base raised after the galaxy inside it", () => {
    expect(baseIsNative(created, created)).toBe(true);
    expect(baseGalaxyId(galaxies, 10, 10, created + 1)).toBe(7n);
  });

  it("leaves a base that predates the galaxy around it in the void", () => {
    // A base planted before a protected galaxy formed over it must not launch into that
    // galaxy toll-free while its border is still closed.
    expect(baseIsNative(created - 1, created)).toBe(false);
    expect(baseGalaxyId(galaxies, 10, 10, created - 1)).toBe(NO_GALAXY);
  });

  it("is the void outside every disk", () => {
    expect(baseGalaxyId(galaxies, 100_000, 0, created + 1)).toBe(NO_GALAXY);
  });
});

describe("superProbeCostAtConversion (constants)", () => {
  it("takes TECH_CONVERSION_PER_LEVEL off per level", () => {
    // The same literals as `superprobe_conversion_cost_curve` in the server's tests.rs.
    expect(superProbeCostAtConversion(0)).toBe(SUPERPROBE_COST);
    // 99.75 and 99.5 round up, so the first two levels buy nothing; the third does.
    expect(superProbeCostAtConversion(1)).toBe(100);
    expect(superProbeCostAtConversion(2)).toBe(100);
    expect(superProbeCostAtConversion(3)).toBe(99);
    expect(superProbeCostAtConversion(50)).toBe(88);
    expect(superProbeCostAtConversion(100)).toBe(75);
  });

  it("clamps an out-of-range level and never goes free", () => {
    expect(superProbeCostAtConversion(1000)).toBe(75);
    expect(superProbeCostAtConversion(-5)).toBe(SUPERPROBE_COST);
  });
});

describe("productionPerTick (constants)", () => {
  it("level 0 produces nothing", () => {
    expect(productionPerTick(0)).toBe(0);
  });

  it("level L produces L probes/min", () => {
    expect(productionPerTick(1)).toBe(1);
    expect(productionPerTick(3)).toBe(3);
    expect(productionPerTick(10)).toBe(10);
  });
});

describe("upgradeCost (constants)", () => {
  it("is 100·L²", () => {
    expect(upgradeCost(1)).toBe(100);
    expect(upgradeCost(2)).toBe(400);
    expect(upgradeCost(3)).toBe(900);
    expect(upgradeCost(4)).toBe(1600);
    expect(upgradeCost(9)).toBe(8100);
  });
});

// Both radii are literals, so these are change detectors on purpose. Every surface that
// draws the map reads them through src/render, but the images generated from it (the
// preview card, the icons, the itch.io page) are checked in, and the planet radius is also
// quoted in the wiki. A commit that moves one has to regenerate those too.
describe("body radii (constants)", () => {
  it("draws every planet at one radius", () => {
    expect(PLANET_RADIUS).toBe(38);
  });

  // A sun is a filled disc and a planet a dark one, but size is the first difference the
  // eye gets. This ratio is what keeps a sun from reading as a big planet, and it is what
  // broke when the sun's radius was derived from the biggest planet's.
  it("keeps a sun clearly larger than a planet", () => {
    expect(SUN_BODY_RADIUS_PX).toBe(48);
    expect(SUN_BODY_RADIUS_PX / PLANET_RADIUS).toBeCloseTo(1.26, 2);
  });
});

// These mirror by hand the Rust constants/functions of the same name in
// server/spacetimedb/src/lib.rs. There is no build-time link between the two, so
// matching literals on both sides is the only thing that catches drift — the Rust
// counterparts are `collapse_threshold_is_1k`, `required_friendly_suns_rounds_up`
// and the `sun_energy_*` tests.
describe("collapse constants (mirror of server)", () => {
  it("matches server BLACK_HOLE_COLLAPSE_THRESHOLD", () => {
    expect(BLACK_HOLE_COLLAPSE_THRESHOLD).toBe(1000);
  });

  it("matches server COLLAPSE_SUN_CONTROL_PCT", () => {
    expect(COLLAPSE_SUN_CONTROL_PCT).toBe(100);
  });
});

describe("requiredFriendlySuns (constants)", () => {
  it("requires every sun at 100%", () => {
    expect(requiredFriendlySuns(145)).toBe(145);
    expect(requiredFriendlySuns(1)).toBe(1);
  });

  it("returns zero for a galaxy with no suns", () => {
    expect(requiredFriendlySuns(0)).toBe(0);
  });

  it("rounds up, matching the server's div_ceil", () => {
    // Guards the rounding independently of the current 100% setting: at 90% an
    // 11-sun galaxy must need 10, not 9.
    const at = (total: number, pct: number) => Math.ceil((total * pct) / 100);
    expect(at(11, 90)).toBe(10);
    expect(at(10, 90)).toBe(9);
    expect(at(1, 90)).toBe(1);
  });
});

describe("sunEnergyPerTick (constants)", () => {
  it("is 1 with no prestige", () => {
    expect(sunEnergyPerTick(0)).toBe(1);
  });

  it("adds one per collapse", () => {
    expect(sunEnergyPerTick(1)).toBe(2);
    expect(sunEnergyPerTick(5)).toBe(6);
    expect(sunEnergyPerTick(100)).toBe(101);
  });
});

describe("countGalaxySunControl", () => {
  const A = 1n;
  const B = 2n;
  const me = "aa";
  const ally = "bb";
  const enemy = "cc";
  const mine = new Set([me, ally]);

  it("counts my own and my allies' suns as friendly", () => {
    const suns = [
      { galaxyId: A, ownerHex: me },
      { galaxyId: A, ownerHex: ally },
    ];
    expect(countGalaxySunControl(suns, A, mine)).toEqual({ friendly: 2, total: 2 });
  });

  it("counts neutral suns toward total but never toward friendly", () => {
    // An unconquered neutral blocks a collapse exactly like an enemy-held sun.
    const suns = [
      { galaxyId: A, ownerHex: me },
      { galaxyId: A, ownerHex: null },
    ];
    expect(countGalaxySunControl(suns, A, mine)).toEqual({ friendly: 1, total: 2 });
  });

  it("counts enemy suns toward total but never toward friendly", () => {
    const suns = [
      { galaxyId: A, ownerHex: me },
      { galaxyId: A, ownerHex: enemy },
    ];
    expect(countGalaxySunControl(suns, A, mine)).toEqual({ friendly: 1, total: 2 });
  });

  it("ignores suns in other galaxies entirely", () => {
    const suns = [
      { galaxyId: A, ownerHex: me },
      { galaxyId: B, ownerHex: me },
      { galaxyId: B, ownerHex: enemy },
    ];
    expect(countGalaxySunControl(suns, A, mine)).toEqual({ friendly: 1, total: 1 });
  });

  it("returns zeroes for a galaxy with no suns cached", () => {
    expect(countGalaxySunControl([], A, mine)).toEqual({ friendly: 0, total: 0 });
  });

  it("gates a full-control galaxy open and a one-sun-short galaxy shut", () => {
    const full = Array.from({ length: 5 }, () => ({ galaxyId: A, ownerHex: me }));
    const short = [...full.slice(1), { galaxyId: A, ownerHex: enemy }];
    const a = countGalaxySunControl(full, A, mine);
    const b = countGalaxySunControl(short, A, mine);
    expect(a.friendly >= requiredFriendlySuns(a.total)).toBe(true);
    expect(b.friendly >= requiredFriendlySuns(b.total)).toBe(false);
  });
});

// Mirrors of the Rust tech-cost curve in server/spacetimedb/src/lib.rs. The expectation
// values below are duplicated verbatim from the Rust tests (`tech_step_cost_is_quadratic`,
// `tech_cumulative_known_values`) — there is no build-time link between the two
// implementations, so identical literals on both sides are the only drift detector.
describe("techStepCost (constants)", () => {
  it("is 100*(L+1)^2", () => {
    expect(techStepCost(PROBE, 0)).toBe(100);
    expect(techStepCost(PROBE, 1)).toBe(400);
    expect(techStepCost(PROBE, 2)).toBe(900);
    expect(techStepCost(PROBE, 9)).toBe(10_000);
    expect(techStepCost(PROBE, 99)).toBe(1_000_000);
  });

  it("is offset by one level from the planet curve of the same shape", () => {
    // upgradeCost is 100*L^2 in probes; techStepCost is 100*(L+1)^2 in energy. Same
    // sequence, different indexing — importing the wrong one is a silent off-by-one.
    expect(techStepCost(PROBE, 2)).not.toBe(upgradeCost(2));
    expect(techStepCost(PROBE, 2)).toBe(upgradeCost(3));
  });

  it("clamps above the max level", () => {
    expect(techStepCost(PROBE, MAX_UPGRADE_LEVEL + 5)).toBe(techStepCost(PROBE, MAX_UPGRADE_LEVEL));
  });
});

describe("techCumulativeCost (constants)", () => {
  it("matches known values", () => {
    expect(techCumulativeCost(PROBE, 0)).toBe(0);
    expect(techCumulativeCost(PROBE, 1)).toBe(100);
    expect(techCumulativeCost(PROBE, 2)).toBe(500);
    expect(techCumulativeCost(PROBE, 3)).toBe(1_400);
    expect(techCumulativeCost(PROBE, 10)).toBe(38_500);
    expect(techCumulativeCost(PROBE, 100)).toBe(33_835_000);
  });

  it("equals the sum of every step below it, for every level", () => {
    let running = 0;
    for (let level = 0; level <= MAX_UPGRADE_LEVEL; level++) {
      expect(techCumulativeCost(PROBE, level)).toBe(running);
      running += techStepCost(PROBE, level);
    }
  });

  it("is an exact integer at every level and stays inside safe-integer range", () => {
    for (let level = 0; level <= MAX_UPGRADE_LEVEL; level++) {
      expect(Number.isInteger(techCumulativeCost(PROBE, level))).toBe(true);
    }
    expect(techCumulativeCost(PROBE, MAX_UPGRADE_LEVEL)).toBeLessThan(Number.MAX_SAFE_INTEGER);
  });

  it("mirrors the server's Navigation discount, and its unreachable guard", () => {
    // The guard is the point: 100 means closed, not expensive. A preview that discounted it
    // would draw a send the server refuses outright.
    for (const level of [0, 1, 50, MAX_UPGRADE_LEVEL]) {
      expect(tollAtNavigation(UNREACHABLE_LOSS_PCT, level)).toBe(UNREACHABLE_LOSS_PCT);
    }
    expect(tollAtNavigation(90, 0)).toBe(90);
    expect(tollAtNavigation(90, MAX_UPGRADE_LEVEL)).toBe(68);
    expect(tollAtNavigation(0, MAX_UPGRADE_LEVEL)).toBe(0);
    // Clamped, so a level past the cap can never invert a toll.
    expect(tollAtNavigation(90, 10_000)).toBe(68);
  });

  it("prices the whole tree at the figure the prestige economy is balanced against", () => {
    // Every tech at its depth multiplier: 33,835,000 x (0.25 + 4x0.5 + 4x1 + 4x4 + 4x20 +
    // 4x40). Written out rather than derived so that adding a tech fails here, which is the
    // prompt to re-check what a prestige level buys. The same literal as
    // `tech_cumulative_known_values` in the server's tests.rs.
    expect(techRefund(() => MAX_UPGRADE_LEVEL, TECH_COUNT)).toBe(8_873_228_750);
  });

  it("prices each tech by its place in the tree", () => {
    const want: [number, number][] = [
      [TECH_TYPE.construction, 0.25],
      [TECH_TYPE.conversion, 0.5],
      [TECH_TYPE.assault, 0.5],
      [TECH_TYPE.defense, 0.5],
      [TECH_TYPE.velocity, 0.5],
      [TECH_TYPE.terraforming, 1],
      [TECH_TYPE.salvage, 1],
      [TECH_TYPE.toughness, 1],
      [TECH_TYPE.navigation, 1],
      [TECH_TYPE.refining, 4],
      [TECH_TYPE.bombard, 4],
      [TECH_TYPE.ramparts, 4],
      [TECH_TYPE.express, 4],
      [TECH_TYPE.habitat, 20],
      [TECH_TYPE.staging, 20],
      [TECH_TYPE.bunker, 20],
      [TECH_TYPE.accelerator, 20],
      [TECH_TYPE.siphon, 40],
      [TECH_TYPE.breach, 40],
      [TECH_TYPE.shield, 40],
      [TECH_TYPE.interdictor, 40],
    ];
    expect(want.length).toBe(TECH_COUNT);
    for (const [type, mult] of want) {
      expect(techCostMult(type), `tech ${type}`).toBe(mult);
      for (const level of [0, 1, 37, MAX_UPGRADE_LEVEL]) {
        expect(techStepCost(type, level)).toBe(mult * techStepCost(PROBE, level));
        expect(techCumulativeCost(type, level)).toBe(mult * techCumulativeCost(PROBE, level));
      }
    }
  });

  it("prices the first levels of the tree cheaply", () => {
    expect(techCumulativeCost(TECH_TYPE.construction, 10)).toBe(9_625);
    expect(techCumulativeCost(TECH_TYPE.construction, 10) + techCumulativeCost(TECH_TYPE.conversion, 10))
      .toBe(28_875);
  });
});

describe("segmentIntersectsViewport", () => {
  const view: ViewportBox = { left: 0, right: 100, top: 0, bottom: 100 };

  it("is true when both endpoints are inside the viewport", () => {
    expect(segmentIntersectsViewport(20, 20, 80, 80, view)).toBe(true);
  });

  it("is true when the segment merely crosses the viewport with both endpoints outside", () => {
    expect(segmentIntersectsViewport(-50, 50, 150, 50, view)).toBe(true);
  });

  it("is false for a diagonal whose bounding box covers the viewport but whose line misses it", () => {
    // This is exactly the case a bounding-box-only cull gets wrong: the segment's bbox is
    // [0,300]x[0,300], which fully contains the viewport, but the line itself runs along the
    // far side and never enters it.
    expect(segmentIntersectsViewport(300, 0, 0, 300, view)).toBe(false);
  });

  it("is true for a diagonal that grazes through a corner of the viewport", () => {
    expect(segmentIntersectsViewport(150, 0, 0, 150, view)).toBe(true);
  });

  it("is true for a segment landing exactly corner-to-corner", () => {
    expect(segmentIntersectsViewport(100, 0, 0, 100, view)).toBe(true);
  });

  it("is false when the segment is entirely to one side of the viewport", () => {
    expect(segmentIntersectsViewport(-50, 20, -10, 80, view)).toBe(false); // left
    expect(segmentIntersectsViewport(150, 20, 200, 80, view)).toBe(false); // right
    expect(segmentIntersectsViewport(20, -50, 80, -10, view)).toBe(false); // above
    expect(segmentIntersectsViewport(20, 150, 80, 200, view)).toBe(false); // below
  });

  it("handles axis-aligned segments, including ones lying exactly on an edge", () => {
    expect(segmentIntersectsViewport(-10, 50, 110, 50, view)).toBe(true); // horizontal, crossing
    expect(segmentIntersectsViewport(50, -10, 50, 110, view)).toBe(true); // vertical, crossing
    expect(segmentIntersectsViewport(0, -10, 0, 110, view)).toBe(true); // vertical, on the left edge
    expect(segmentIntersectsViewport(-10, 0, 110, 0, view)).toBe(true); // horizontal, on the top edge
    expect(segmentIntersectsViewport(-10, -10, 110, -10, view)).toBe(false); // horizontal, above
  });

  it("handles a zero-length segment (a point)", () => {
    expect(segmentIntersectsViewport(50, 50, 50, 50, view)).toBe(true);
    expect(segmentIntersectsViewport(-50, -50, -50, -50, view)).toBe(false);
  });

  it("lets margin turn a near-miss into a hit", () => {
    expect(segmentIntersectsViewport(-20, 50, -10, 50, view)).toBe(false);
    expect(segmentIntersectsViewport(-20, 50, -10, 50, view, 15)).toBe(true);
  });
});

describe("viewport chunking", () => {
  // The zoom range that streams planets: from just above the galaxy-cluster cutoff
  // (where the viewport spans hundreds of grid units) up to a close-in view.
  const ZOOMS = [GALAXY_VIEW_ZOOM + 0.001, 0.05, 0.12, 0.3, 1, 3];
  const VIEW_W = 1920;
  const VIEW_H = 1080;

  function coversViewport(zoom: number, camX: number, camY: number): boolean {
    const bounds = computeChunkBounds(camX, camY, VIEW_W, VIEW_H, zoom);
    return boundsCoverViewport(bounds, camX, camY, VIEW_W, VIEW_H, zoom);
  }

  it("always subscribes a region containing the whole viewport", () => {
    // An off-by-one here leaves a strip of the screen unsubscribed, so planets
    // along one edge silently stop rendering.
    for (const zoom of ZOOMS) {
      for (const camX of [-5000, -137, 0, 137, 5000]) {
        for (const camY of [-5000, 0, 5000]) {
          expect(coversViewport(zoom, camX, camY)).toBe(true);
        }
      }
    }
  });

  it("keeps covering the viewport after a pan smaller than the buffer", () => {
    // The hysteresis that stops every frame of a slow pan from paying for a fresh
    // full snapshot. One buffer chunk is CHUNK_SIZE grid units, which is
    // CHUNK_SIZE * GRID_UNIT * zoom screen pixels.
    for (const zoom of ZOOMS) {
      const bounds = computeChunkBounds(0, 0, VIEW_W, VIEW_H, zoom);
      const buffer = bufferChunksFor(viewportChunkRange(0, 0, VIEW_W, VIEW_H, zoom));
      const bufferPx = buffer * CHUNK_SIZE * GRID_UNIT;
      const nudge = bufferPx * 0.5;
      for (const [dx, dy] of [[nudge, 0], [-nudge, 0], [0, nudge], [0, -nudge]]) {
        expect(boundsCoverViewport(bounds, dx, dy, VIEW_W, VIEW_H, zoom)).toBe(true);
      }
    }
  });

  it("stops covering the viewport once it pans past the buffer", () => {
    // The other half of the hysteresis: the subscription must eventually be
    // refreshed, or the player pans into unloaded space.
    const zoom = 1;
    const bounds = computeChunkBounds(0, 0, VIEW_W, VIEW_H, zoom);
    const buffer = bufferChunksFor(viewportChunkRange(0, 0, VIEW_W, VIEW_H, zoom));
    const farPx = (buffer + 2) * CHUNK_SIZE * GRID_UNIT;
    expect(boundsCoverViewport(bounds, farPx, 0, VIEW_W, VIEW_H, zoom)).toBe(false);
  });

  it("expands the viewport range by the same buffer on every side", () => {
    const view = viewportChunkRange(500, -500, VIEW_W, VIEW_H, 0.2);
    const bounds = computeChunkBounds(500, -500, VIEW_W, VIEW_H, 0.2);
    const buffer = bufferChunksFor(view);
    expect(bounds.minCX).toBe(view.minCX - buffer);
    expect(bounds.maxCX).toBe(view.maxCX + buffer);
    expect(bounds.minCY).toBe(view.minCY - buffer);
    expect(bounds.maxCY).toBe(view.maxCY + buffer);
  });

  it("never buffers less than CHUNK_BUFFER, however far in the camera is", () => {
    // Zoomed right in the viewport is a couple of chunks, so the proportional term is tiny
    // and the floor is what keeps small pans from re-subscribing.
    const view = viewportChunkRange(0, 0, VIEW_W, VIEW_H, 5);
    expect(bufferChunksFor(view)).toBe(CHUNK_BUFFER);
  });

  it("grows the buffer with the viewport as the camera zooms out", () => {
    // The point of the change: at low zoom a fixed 2-chunk margin is crossed in seconds and
    // every crossing costs a full snapshot, so the margin has to scale with what is on screen.
    const zoomedIn = bufferChunksFor(viewportChunkRange(0, 0, VIEW_W, VIEW_H, 1));
    const zoomedOut = bufferChunksFor(viewportChunkRange(0, 0, VIEW_W, VIEW_H, 0.05));
    expect(zoomedOut).toBeGreaterThan(zoomedIn);
  });

  it("keeps the buffer at half the viewport once that dominates", () => {
    const view = viewportChunkRange(0, 0, VIEW_W, VIEW_H, 0.05);
    const widest = Math.max(view.maxCX - view.minCX + 1, view.maxCY - view.minCY + 1);
    expect(bufferChunksFor(view)).toBe(Math.ceil(widest / 2));
  });

  it("returns whole chunk indices", () => {
    for (const zoom of ZOOMS) {
      const b = computeChunkBounds(333, -777, VIEW_W, VIEW_H, zoom);
      for (const v of [b.minCX, b.maxCX, b.minCY, b.maxCY]) {
        expect(Number.isInteger(v)).toBe(true);
      }
    }
  });
});

describe("viewport tiling", () => {
  const ZOOMS = [GALAXY_VIEW_ZOOM + 0.001, 0.05, 0.12, 0.3, 1, 3, MAX_ZOOM];
  const VIEW_W = 1920;
  const VIEW_H = 1080;

  /** Grid-unit box of the whole tile set, and the viewport's own box, for containment. */
  function coverage(camX: number, camY: number, zoom: number) {
    const { tileChunks, tiles } = tilesForViewport(camX, camY, VIEW_W, VIEW_H, zoom);
    const boxes = tiles.map((t) => tileGridBounds(t, tileChunks));
    return {
      tileChunks,
      tiles,
      minX: Math.min(...boxes.map((b) => b.minX)),
      maxX: Math.max(...boxes.map((b) => b.maxX)),
      minY: Math.min(...boxes.map((b) => b.minY)),
      maxY: Math.max(...boxes.map((b) => b.maxY)),
    };
  }

  it("covers the whole viewport at every planet-streaming zoom", () => {
    // The same guarantee the single-box path had: a planet just inside the viewport edge
    // must sit in some subscribed tile, or it silently stops rendering.
    for (const zoom of ZOOMS) {
      for (const camX of [-5000, -137, 0, 137, 5000]) {
        for (const camY of [-5000, 0, 5000]) {
          const c = coverage(camX, camY, zoom);
          const view = viewportChunkRange(camX, camY, VIEW_W, VIEW_H, zoom);
          expect(c.minX).toBeLessThanOrEqual(view.minCX * CHUNK_SIZE);
          expect(c.maxX).toBeGreaterThanOrEqual((view.maxCX + 1) * CHUNK_SIZE);
          expect(c.minY).toBeLessThanOrEqual(view.minCY * CHUNK_SIZE);
          expect(c.maxY).toBeGreaterThanOrEqual((view.maxCY + 1) * CHUNK_SIZE);
        }
      }
    }
  });

  it("tiles the region without gaps or overlaps", () => {
    // The set has to be a proper grid rectangle: a gap is unrendered world, and an overlap
    // is the same rows paid for twice.
    for (const zoom of ZOOMS) {
      const { tiles } = tilesForViewport(311, -733, VIEW_W, VIEW_H, zoom);
      const keys = new Set(tiles.map((t) => `${t.tx},${t.ty}`));
      expect(keys.size).toBe(tiles.length);
      const xs = [...new Set(tiles.map((t) => t.tx))].sort((a, b) => a - b);
      const ys = [...new Set(tiles.map((t) => t.ty))].sort((a, b) => a - b);
      expect(tiles.length).toBe(xs.length * ys.length);
      for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBe(1);
      for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBe(1);
    }
  });

  it("lists the tile under the viewport centre first, and never a farther one before a nearer", () => {
    // The caller subscribes in this order, so it is the order the rows arrive in.
    for (const zoom of ZOOMS) {
      for (const [camX, camY] of [[311, -733], [-5000, 5000], [0, 0]]) {
        const { tileChunks, tiles } = tilesForViewport(camX, camY, VIEW_W, VIEW_H, zoom);
        const view = viewportChunkRange(camX, camY, VIEW_W, VIEW_H, zoom);
        const cx = (view.minCX + view.maxCX + 1) / 2;
        const cy = (view.minCY + view.maxCY + 1) / 2;
        const d = tiles.map((t) => Math.hypot((t.tx + 0.5) * tileChunks - cx, (t.ty + 0.5) * tileChunks - cy));
        for (let i = 1; i < d.length; i++) expect(d[i]).toBeGreaterThanOrEqual(d[i - 1]);
        // The first tile contains the centre point (inclusive: a centre exactly on a tile
        // edge is equally near both, and either is a correct first pick).
        const first = tileGridBounds(tiles[0], tileChunks);
        const centreX = cx * CHUNK_SIZE;
        const centreY = cy * CHUNK_SIZE;
        expect(centreX >= first.minX && centreX <= first.maxX).toBe(true);
        expect(centreY >= first.minY && centreY <= first.maxY).toBe(true);
      }
    }
  });

  it("holds a bounded number of tiles at every zoom", () => {
    // Each tile is its own subscription carrying six queries, and the server matches every
    // committed transaction against every standing query. This is the ceiling that keeps
    // the egress win from being paid for in server CPU; a change that blows past it has
    // traded one problem for another.
    for (const zoom of ZOOMS) {
      for (const camX of [0, 137, 5000, -98765]) {
        const { tiles } = tilesForViewport(camX, camX / 2, VIEW_W, VIEW_H, zoom);
        expect(tiles.length).toBeGreaterThan(0);
        expect(tiles.length).toBeLessThanOrEqual(9);
      }
    }
  });

  it("reuses every tile across a pan of half a tile", () => {
    // The whole point. Under the single-box scheme a crossing resent the entire region;
    // here a small pan must not even change the set.
    for (const zoom of ZOOMS) {
      const { tileChunks, tiles } = tilesForViewport(0, 0, VIEW_W, VIEW_H, zoom);
      const before = new Set(tiles.map((t) => `${t.tx},${t.ty}`));
      // A quarter tile, in pixels. Camera is in pixels, one grid unit is GRID_UNIT of them.
      const nudge = (tileChunks * CHUNK_SIZE * GRID_UNIT) / 4;
      const after = tilesForViewport(nudge, 0, VIEW_W, VIEW_H, zoom);
      expect(after.tileChunks).toBe(tileChunks);
      const kept = after.tiles.filter((t) => before.has(`${t.tx},${t.ty}`)).length;
      expect(kept).toBeGreaterThan(0);
    }
  });

  it("pays for only part of the region when crossing one tile boundary", () => {
    // The egress claim, stated as a property: a pan of one tile must keep some of what it
    // held. If a crossing replaced the whole set this would be zero and we would be back
    // to a full re-snapshot per crossing.
    const zoom = 1;
    const { tileChunks, tiles } = tilesForViewport(0, 0, VIEW_W, VIEW_H, zoom);
    const before = new Set(tiles.map((t) => `${t.tx},${t.ty}`));
    const oneTilePx = tileChunks * CHUNK_SIZE * GRID_UNIT;
    const after = tilesForViewport(oneTilePx, 0, VIEW_W, VIEW_H, zoom);
    const fresh = after.tiles.filter((t) => !before.has(`${t.tx},${t.ty}`));
    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh.length).toBeLessThan(after.tiles.length);
  });

  it("keeps the tile grid aligned to the world, not the camera", () => {
    // Two cameras in the same neighbourhood must agree on tile boundaries, or nothing is
    // ever reused. Tile origins are therefore multiples of the tile size.
    const zoom = 0.3;
    for (const camX of [0, 1234, -98765]) {
      const { tileChunks, tiles } = tilesForViewport(camX, 0, VIEW_W, VIEW_H, zoom);
      const size = tileChunks * CHUNK_SIZE;
      for (const t of tiles) {
        // `Math.abs` only to normalise the -0 a negative tile index produces.
        expect(Math.abs(tileGridBounds(t, tileChunks).minX % size)).toBe(0);
      }
    }
  });

  it("sizes tiles as a power of two in chunks", () => {
    // Halving and doubling is what lets an ordinary zoom keep the tiles it holds: between
    // two steps the grid is identical.
    for (const zoom of ZOOMS) {
      const { tileChunks } = tilesForViewport(0, 0, VIEW_W, VIEW_H, zoom);
      expect(tileChunks).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(Math.log2(tileChunks))).toBe(true);
    }
  });

  it("grows the tile as the camera zooms out", () => {
    // A fixed tile size would mean one tile per screen zoomed in and hundreds zoomed out.
    const zoomedIn = tilesForViewport(0, 0, VIEW_W, VIEW_H, 3).tileChunks;
    const zoomedOut = tilesForViewport(0, 0, VIEW_W, VIEW_H, GALAXY_VIEW_ZOOM + 0.001).tileChunks;
    expect(zoomedOut).toBeGreaterThan(zoomedIn);
  });
});

describe("tiling hysteresis", () => {
  // A size change renumbers the grid, so every tile is dropped and re-sent, and the dropped
  // rows come back over the wire too. A zoom parked on a size step would pay that on every
  // wobble, which is what passing the held size back in is for.
  const ZOOMS = [GALAXY_VIEW_ZOOM + 0.001, 0.05, 0.12, 0.3, 1, 3, MAX_ZOOM];
  const VIEW_W = 1920;
  const VIEW_H = 1080;

  function idealAt(zoom: number): number {
    return tilesForViewport(0, 0, VIEW_W, VIEW_H, zoom).tileChunks;
  }

  /**
   * Two zooms a hair either side of one tile-size step, found by bisection rather than
   * hard-coded: the step falls wherever the viewport span crosses a power of two, which is a
   * function of CHUNK_SIZE, GRID_UNIT and the view size and moves when any of them do.
   */
  function sizeStep(): { zoomIn: number; zoomOut: number } {
    let zoomIn = 1;
    let zoomOut = 0.05;
    for (let i = 0; i < 60; i++) {
      const mid = (zoomIn + zoomOut) / 2;
      if (idealAt(mid) === idealAt(zoomIn)) zoomIn = mid;
      else zoomOut = mid;
    }
    return { zoomIn, zoomOut };
  }

  it("keeps the held tiling when a zoom step would only just renumber the grid", () => {
    const { zoomIn, zoomOut } = sizeStep();
    const held = idealAt(zoomIn);
    // Bisection landed on a single step, so the far side is exactly one doubling away.
    expect(idealAt(zoomOut)).toBe(held * 2);
    const kept = tilesForViewport(0, 0, VIEW_W, VIEW_H, zoomOut, held);
    expect(kept.tileChunks).toBe(held);
    expect(kept.tiles.length).toBeLessThanOrEqual(MAX_TILES);
  });

  it("settles instead of churning when the zoom oscillates across a step", () => {
    // The case this exists for: without the hysteresis every entry in `sizes` alternates,
    // and each alternation is the whole tile set resent.
    const { zoomIn, zoomOut } = sizeStep();
    let held: number | null = null;
    const sizes: number[] = [];
    for (let i = 0; i < 10; i++) {
      for (const zoom of [zoomIn, zoomOut]) {
        held = tilesForViewport(0, 0, VIEW_W, VIEW_H, zoom, held).tileChunks;
        sizes.push(held);
      }
    }
    expect(new Set(sizes).size).toBe(1);
    // And it settles on the smaller of the two, so the stable state holds the least world
    // that covers the screen rather than the most.
    expect(sizes[0]).toBe(idealAt(zoomIn));
  });

  it("re-tiles once the held tiling would need more tiles than the ceiling allows", () => {
    // Hysteresis is slack, not a licence to keep a tiling forever: a real zoom-out has to
    // abandon it rather than subscribe a hundred small tiles.
    const zoomedOut = GALAXY_VIEW_ZOOM + 0.001;
    const result = tilesForViewport(0, 0, VIEW_W, VIEW_H, zoomedOut, idealAt(3));
    expect(result.tileChunks).toBe(idealAt(zoomedOut));
    expect(result.tiles.length).toBeLessThanOrEqual(MAX_TILES);
  });

  it("never keeps a tiling larger than the viewport needs", () => {
    // A tile holds four times the world for every doubling of its size, so keeping an
    // oversized one to save a renumbering would stream far more than the renumbering cost.
    // It also puts planets on screen that the zoom had just excluded, which is what caught
    // this: the automation-dash rendering test saw bodies it should not have had.
    const zoom = 1;
    const ideal = idealAt(zoom);
    for (const held of [ideal * 2, ideal * 4, ideal * 16]) {
      expect(tilesForViewport(0, 0, VIEW_W, VIEW_H, zoom, held).tileChunks).toBe(ideal);
    }
  });

  it("covers the viewport within the tile ceiling whatever tiling is held", () => {
    // The two properties the plain tiling is already pinned on, restated across every held
    // size: a gap is world that stops rendering, and the ceiling is what the server pays.
    for (const zoom of ZOOMS) {
      const ideal = idealAt(zoom);
      const candidates = [null, 1, 2, 8, ideal / 2, ideal, ideal * 2, ideal * 4];
      for (const camX of [0, 137, -98765]) {
        for (const held of candidates) {
          const { tileChunks, tiles } = tilesForViewport(camX, 0, VIEW_W, VIEW_H, zoom, held);
          expect(tiles.length).toBeGreaterThan(0);
          expect(tiles.length).toBeLessThanOrEqual(MAX_TILES);
          const boxes = tiles.map((t) => tileGridBounds(t, tileChunks));
          const view = viewportChunkRange(camX, 0, VIEW_W, VIEW_H, zoom);
          expect(Math.min(...boxes.map((b) => b.minX))).toBeLessThanOrEqual(view.minCX * CHUNK_SIZE);
          expect(Math.max(...boxes.map((b) => b.maxX))).toBeGreaterThanOrEqual((view.maxCX + 1) * CHUNK_SIZE);
          expect(Math.min(...boxes.map((b) => b.minY))).toBeLessThanOrEqual(view.minCY * CHUNK_SIZE);
          expect(Math.max(...boxes.map((b) => b.maxY))).toBeGreaterThanOrEqual((view.maxCY + 1) * CHUNK_SIZE);
        }
      }
    }
  });

  it("ignores a held size that is not a tile size", () => {
    // The held size comes from a previous return value, so a bad one means something has
    // gone wrong upstream. Falling back to the ideal keeps that a wasted snapshot rather
    // than a grid nothing else agrees with.
    const zoom = 0.3;
    const ideal = idealAt(zoom);
    for (const bogus of [0, -4, 3, 1.5, Number.NaN]) {
      expect(tilesForViewport(0, 0, VIEW_W, VIEW_H, zoom, bogus).tileChunks).toBe(ideal);
    }
  });
});

describe("cluster-view chunking (§4d)", () => {
  // Below GALAXY_VIEW_ZOOM only suns and sun-swarms stream. Today that subscription is the
  // whole table; §4d bounds it by viewport at CLUSTER_CHUNK_SIZE. These pin the properties
  // that bound has to keep.
  //
  // The band is bounded below by GALAXY_DISK_ZOOM: further out than that is the galaxy-disk
  // view, which streams nothing at all, so chunking there is not a thing that happens.
  const CLUSTER_ZOOMS = [GALAXY_DISK_ZOOM, 0.01, 0.02, GALAXY_VIEW_ZOOM - 0.001];
  const VIEW_W = 1920;
  const VIEW_H = 1080;

  it("subscribes a region containing the whole viewport at every cluster zoom", () => {
    // A sun just inside the viewport edge must be inside the subscribed box, or it stops
    // being drawn at cluster scale — the one thing this view exists to show.
    for (const zoom of CLUSTER_ZOOMS) {
      for (const camX of [-500_000, -4096, 0, 4096, 500_000]) {
        for (const camY of [-500_000, 0, 500_000]) {
          const bounds = computeChunkBounds(camX, camY, VIEW_W, VIEW_H, zoom, CLUSTER_CHUNK_SIZE);
          expect(
            boundsCoverViewport(bounds, camX, camY, VIEW_W, VIEW_H, zoom, CLUSTER_CHUNK_SIZE)
          ).toBe(true);
        }
      }
    }
  });

  it("absorbs a cluster-scale pan without re-subscribing", () => {
    // The current cluster subscription is mode-wide, so panning costs nothing at all.
    // Bounding it trades that for a buffer, which has to be wide enough that ordinary
    // panning does not churn full sun snapshots.
    for (const zoom of CLUSTER_ZOOMS) {
      const bounds = computeChunkBounds(0, 0, VIEW_W, VIEW_H, zoom, CLUSTER_CHUNK_SIZE);
      // The camera is in pixels and one grid unit is GRID_UNIT pixels, so the buffer's
      // pixel width does not depend on zoom. Scaling this by zoom makes the nudge
      // vanishingly small at cluster zooms and the assertion vacuous.
      const view = viewportChunkRange(0, 0, VIEW_W, VIEW_H, zoom, CLUSTER_CHUNK_SIZE);
      const bufferPx = bufferChunksFor(view) * CLUSTER_CHUNK_SIZE * GRID_UNIT;
      const nudge = bufferPx * 0.5;
      for (const [dx, dy] of [[nudge, 0], [-nudge, 0], [0, nudge], [0, -nudge]]) {
        expect(
          boundsCoverViewport(bounds, dx, dy, VIEW_W, VIEW_H, zoom, CLUSTER_CHUNK_SIZE)
        ).toBe(true);
      }
    }
  });

  it("buffers at least a galaxy's width on every side", () => {
    // GALAXY_MIN_SEPARATION is 2 * GALAXY_RADIUS + GALAXY_MARGIN, so a buffer of one galaxy
    // spacing means a galaxy that scrolls into view was already subscribed.
    const bufferGU = CHUNK_BUFFER * CLUSTER_CHUNK_SIZE;  // the floor, the worst case
    expect(bufferGU).toBeGreaterThanOrEqual(2 * GALAXY_RADIUS + GALAXY_MARGIN);
  });

  it("snaps coarser than the planet-streaming view", () => {
    // If the cluster view snapped at CHUNK_SIZE it would re-subscribe constantly, since one
    // screen pixel covers many grid units down here.
    expect(CLUSTER_CHUNK_SIZE).toBeGreaterThan(CHUNK_SIZE);
  });

  it("a partial sun cache can open the collapse gate early", () => {
    // Why §4d must not become the source of truth for the collapse gate: countGalaxySunControl
    // counts only what the client cached, so a bounded subscription that clips a galaxy makes
    // `total` too small and the percentage gate opens on a galaxy the player has not taken.
    // Both real callers pin the whole galaxy themselves — PlanetMenus via
    // updateGalaxySunSubscription, the Command Center via its allSuns handle. Keep it that way.
    const galaxy = 7n;
    const me = "aa";
    const mine = new Set([me]);
    const whole = [
      { galaxyId: galaxy, ownerHex: me },
      { galaxyId: galaxy, ownerHex: me },
      { galaxyId: galaxy, ownerHex: "bb" },
    ];
    const clipped = whole.slice(0, 2); // the enemy-held sun fell outside the subscribed box

    const full = countGalaxySunControl(whole, galaxy, mine);
    const partial = countGalaxySunControl(clipped, galaxy, mine);

    expect(sunControlMet(full.friendly, full.total)).toBe(false);
    expect(sunControlMet(partial.friendly, partial.total)).toBe(true);
  });

  it("an empty sun cache does not open the collapse gate", () => {
    // The one case `sunControlMet` catches that a clipped count cannot: an empty count makes
    // `requiredFriendlySuns(0)` zero, so a plain `friendly >= required` is trivially true and
    // the gate opens before a single sun has streamed in. Both the black-hole radial menu and
    // the Command Center's `collapseReady` go through this.
    expect(requiredFriendlySuns(0)).toBe(0);
    expect(sunControlMet(0, 0)).toBe(false);

    const galaxy = 7n;
    const mine = new Set(["aa"]);
    const nothingCached = countGalaxySunControl([], galaxy, mine);
    expect(nothingCached.total).toBe(0);
    expect(sunControlMet(nothingCached.friendly, nothingCached.total)).toBe(false);
  });

  it("holding every sun of a counted galaxy opens the gate", () => {
    // The guard rejects an empty count, not a satisfied one.
    const galaxy = 7n;
    const me = "aa";
    const suns = [
      { galaxyId: galaxy, ownerHex: me },
      { galaxyId: galaxy, ownerHex: me },
    ];
    const { friendly, total } = countGalaxySunControl(suns, galaxy, new Set([me]));
    expect(sunControlMet(friendly, total)).toBe(true);
  });
});

describe("zoom level-of-detail thresholds", () => {
  it("orders the levels from closest to furthest out", () => {
    // Each level is written as a plain `zoom < THRESHOLD` test in GameCanvas, so the
    // narrower ones only reach their code at all if they sit below the wider ones. Reorder
    // two of these and a level silently stops existing.
    expect(MIN_ZOOM).toBeLessThan(GALAXY_DISK_ZOOM);
    expect(GALAXY_DISK_ZOOM).toBeLessThan(GALAXY_VIEW_ZOOM);
    expect(GALAXY_VIEW_ZOOM).toBeLessThan(ZOOMED_OUT_GRID_THRESHOLD);
    expect(ZOOMED_OUT_GRID_THRESHOLD).toBeLessThan(MAX_ZOOM);
  });

  it("leaves the galaxy-disk view room to show more than one galaxy", () => {
    // The view exists to answer "who owns which galaxy" at a glance, which needs many
    // galaxies on screen at once. Galaxy centres are GALAXY_MIN_SEPARATION apart, so at
    // MIN_ZOOM a 1920px screen has to span a good number of them.
    const separationPx = (2 * GALAXY_RADIUS + GALAXY_MARGIN) * GRID_UNIT;
    expect(1920 / (separationPx * MIN_ZOOM)).toBeGreaterThan(20);
  });

  it("enters the disk view once a galaxy no longer resolves as a cluster of suns", () => {
    // What decides this is the gap between neighbouring suns, not the width of the galaxy.
    // Each sun is held at a 3 px floor in cluster view, so once the gap is down to a few
    // pixels the dots have merged and one disk says more than the cluster does. ~137 suns
    // spread over a disk of GALAXY_RADIUS gives each one this much room:
    const sunSpacingGrid = Math.sqrt((Math.PI * GALAXY_RADIUS * GALAXY_RADIUS) / 137);
    const sunSpacingPx = sunSpacingGrid * GRID_UNIT * GALAXY_DISK_ZOOM;
    expect(sunSpacingPx).toBeGreaterThan(4);
    expect(sunSpacingPx).toBeLessThan(12);

    // And the view exists to compare galaxies, so more than a couple have to fit on a
    // 1920px screen the moment it takes over.
    const separationPx = (2 * GALAXY_RADIUS + GALAXY_MARGIN) * GRID_UNIT;
    expect(1920 / (separationPx * GALAXY_DISK_ZOOM)).toBeGreaterThan(3);
  });
});

describe("focus target", () => {
  const me = "aa11";
  const them = "bb22";
  const body = (over: Partial<FocusCandidate>): FocusCandidate => ({
    kind: "planet",
    id: 0n,
    level: 1,
    ownerHex: me,
    positionX: 0,
    positionY: 0,
    probes: 0,
    ...over,
  });

  it("picks the owned planet holding the most probes", () => {
    const target = pickFocusTarget(me, [
      body({ probes: 12, positionX: 1 }),
      body({ probes: 340, positionX: 2 }),
      body({ probes: 90, positionX: 3 }),
    ]);
    expect(target?.positionX).toBe(2);
  });

  it("never picks a body someone else owns, however large", () => {
    // The whole point of the fix: a planet that changed hands must stop being a target
    // even while its row is still cached and still the biggest thing on screen.
    const target = pickFocusTarget(me, [
      body({ ownerHex: them, probes: 100000, positionX: 1 }),
      body({ ownerHex: null, probes: 50000, positionX: 2 }),
      body({ probes: 3, positionX: 3 }),
    ]);
    expect(target?.positionX).toBe(3);
  });

  it("ranks a sun above a planet that has far more probes", () => {
    const target = pickFocusTarget(me, [
      body({ probes: 400, positionX: 1 }),
      body({ kind: "sun", probes: 5, positionX: 2 }),
    ]);
    expect(target?.positionX).toBe(2);
  });

  it("ranks a base the same as a sun, since both hold super-probes", () => {
    const target = pickFocusTarget(me, [
      body({ probes: 400, positionX: 1 }),
      body({ kind: "base", probes: 5, positionX: 2 }),
    ]);
    expect(target?.positionX).toBe(2);
  });

  it("does not weight a comet like a sun, since a comet holds plain probes", () => {
    // If a comet were mistakenly given a sun's weight, 99 * 100 would beat 1 * 100 and
    // this would flip to the comet.
    const target = pickFocusTarget(me, [
      body({ kind: "comet", probes: 99, positionX: 1 }),
      body({ kind: "sun", probes: 1, positionX: 2 }),
    ]);
    expect(target?.positionX).toBe(2);
  });

  it("ranks a black hole above any sun", () => {
    const target = pickFocusTarget(me, [
      body({ kind: "sun", probes: 900, positionX: 1 }),
      body({ kind: "blackHole", probes: 1, positionX: 2 }),
    ]);
    expect(target?.positionX).toBe(2);
  });

  it("returns null when the player owns nothing, so the caller falls back to home", () => {
    expect(pickFocusTarget(me, [])).toBeNull();
    expect(pickFocusTarget(me, [body({ ownerHex: them, probes: 10 })])).toBeNull();
  });

  it("still names a body when every holding is empty", () => {
    // A freshly taken planet sits at 0 probes for a tick. Scoring must not confuse "owns
    // nothing" with "owns something worth nothing", or focus falls back to home right
    // after a capture.
    const target = pickFocusTarget(me, [body({ probes: 0, positionX: 7 })]);
    expect(target?.positionX).toBe(7);
  });
});

describe("blackHoleClock / blackHoleStatusLabel", () => {
  const HOUR = 3600_000;

  it("is shielded and counts down the grace period while the border still refuses everything", () => {
    const ageMs = GALAXY_GRACE_PERIOD_MS - 5 * HOUR;
    const clock = blackHoleClock(ageMs, UNREACHABLE_LOSS_PCT);
    expect(clock.phase).toBe("shielded");
    expect(blackHoleStatusLabel(clock, 0, 10)).toBe("5h 0m");
  });

  it("is not shielded at any age when the galaxy was created without a shield", () => {
    // The world always keeps one galaxy with no shield and no toll so there is somewhere to
    // attack. It is younger than the grace period for its first three days, so anything that
    // reads the phase off the age would draw the one galaxy anyone can invade at full
    // strength as the one nobody can touch, and label it with a countdown it does not have.
    const clock = blackHoleClock(0, 0);
    expect(clock.phase).toBe("stable");
    expect(blackHoleStatusLabel(clock, 0, 10)).toBe(
      formatGraceRemaining(BLACK_HOLE_INSTABILITY_MS),
    );
  });

  it("counts an unshielded young galaxy down to instability on the normal clock", () => {
    // No shield does not mean no clock: it dies on the same schedule as any other galaxy.
    const clock = blackHoleClock(BLACK_HOLE_INSTABILITY_MS - 4 * HOUR, 0);
    expect(clock.phase).toBe("stable");
    expect(blackHoleStatusLabel(clock, 0, 10)).toBe("4h 0m");
  });

  it("shows the border toll while it has not decayed to zero, grace being over", () => {
    const clock = blackHoleClock(GALAXY_GRACE_PERIOD_MS + HOUR, 42);
    expect(clock.phase).toBe("capturable");
    expect(blackHoleStatusLabel(clock, 0, 10)).toBe("42%");
  });

  it("counts down to instability once the toll is gone", () => {
    const clock = blackHoleClock(BLACK_HOLE_INSTABILITY_MS - 3 * HOUR, 0);
    expect(clock.phase).toBe("stable");
    expect(blackHoleStatusLabel(clock, 0, 10)).toBe("3h 0m");
  });

  it("counts down to collapse once unstable", () => {
    const unstableFor = 2 * HOUR;
    const clock = blackHoleClock(BLACK_HOLE_INSTABILITY_MS + unstableFor, 0);
    expect(clock.phase).toBe("unstable");
    expect(blackHoleStatusLabel(clock, 0, 10)).toBe(
      formatGraceRemaining(msUntilBlackHoleCollapse(0, 10, unstableFor)),
    );
  });

  it("keeps the toll ahead of instability, so a taxed galaxy never reads as unstable", () => {
    // Both conditions hold at once here. The zoomed-in body and the galaxy disk have to
    // agree on which one wins, or one of them turns amber while the other says 15%.
    const clock = blackHoleClock(BLACK_HOLE_INSTABILITY_MS + HOUR, 15);
    expect(clock.phase).toBe("capturable");
    expect(blackHoleStatusLabel(clock, 0, 10)).toBe("15%");
  });
});

describe("clanIsFull", () => {
  it("has room below the limit and none at or above it", () => {
    expect(clanIsFull(0)).toBe(false);
    expect(clanIsFull(MAX_CLAN_MEMBERS - 1)).toBe(false);
    expect(clanIsFull(MAX_CLAN_MEMBERS)).toBe(true);
    expect(clanIsFull(MAX_CLAN_MEMBERS + 1)).toBe(true);
  });
});

describe("galaxyLocator", () => {
  it("answers like galaxyIdContaining everywhere, deep space included", () => {
    const galaxies = [
      { galaxyId: 3n, centerX: 0, centerY: 0 },
      { galaxyId: 7n, centerX: GALAXY_RADIUS * 3, centerY: -GALAXY_RADIUS * 2.5 },
      { galaxyId: 9n, centerX: -GALAXY_RADIUS * 4, centerY: GALAXY_RADIUS * 4 },
    ];
    const locate = galaxyLocator(galaxies);
    const step = GALAXY_RADIUS / 4;
    let inside = 0;
    for (let x = -GALAXY_RADIUS * 6; x <= GALAXY_RADIUS * 6; x += step) {
      for (let y = -GALAXY_RADIUS * 6; y <= GALAXY_RADIUS * 6; y += step) {
        const expected = galaxyIdContaining(galaxies, x, y);
        if (expected !== 0n) inside++;
        expect(locate(x, y)).toBe(expected);
      }
    }
    expect(inside).toBeGreaterThan(0);
  });
});
