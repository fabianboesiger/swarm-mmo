/**
 * Seeding per-player tech levels, and the sun a tech needs to be near before it does
 * anything, for end-to-end tests.
 *
 * Every tech upgrade is gated on the acting body sitting inside the radius of a sun its
 * owner or a clan ally holds, so a tech test is really two seeds: the level, and the sun.
 * Neither can be written directly — `player_upgrade` has no service reducer, and a sun's
 * `owner_id` is an `Option<Identity>` that SpacetimeDB SQL cannot write at all.
 */
import { expect, type Page } from "@playwright/test";
import { callAsOwner, callAsPlayer, querySql } from "./test-utils";
import { col, execSql, querySqlAsOwner, UNOWNED_KEY } from "./db";
import { GALAXY_RADIUS, GALAXY_SPAWN_MIN_RADIUS_FRAC, SUN_RADIUS, baseRadius, baseUpgradeCost } from "../../src/constants";
import { TECH_KEYS, TECH_TYPE, lineGateTechs, stepNeedLevel, techPrerequisites } from "../../src/techTree";
import type { BaseLine } from "../../src/baseModules";

/** Radius from a galaxy's centre at which the swarm-speed ramp is flat at its rim value. */
const RIM_RADIUS = GALAXY_SPAWN_MIN_RADIUS_FRAC * GALAXY_RADIUS;

/** `upgrade_type` on the wire, keyed by the `player_tech` column it is mirrored into. */
export const TECH = TECH_TYPE;

/** The `player_tech` column each id is mirrored into, for asserting the seed landed. */
const TECH_COLUMN: Record<number, string> = Object.fromEntries(TECH_KEYS.map((k, id) => [id, k]));

/** Enough energy to buy any level of anything, without caring what it costs. */
const PLENTY = 999_999_999;

/** Top a player's energy up. Nothing in the game grants energy on demand. */
export async function grantEnergy(page: Page, identity: string, amount = PLENTY): Promise<void> {
  await execSql(`UPDATE player_private SET energy = ${amount} WHERE identity = x'${identity}'`);
}

/**
 * Put a player's tech at exactly `level`.
 *
 * There is no reducer that sets a level, and buying 100 of them one at a time is 100 round
 * trips per tech per test. So: buy the first level for real, which is what creates the
 * `player_upgrade` row, poke the row to one below the target over SQL, then buy the last
 * level for real again. That final purchase is the point — it runs `put_player_tech`, so
 * the narrow `player_tech` mirror every client subscribes to ends up consistent with the
 * wide table the server reads. Poking the row alone would leave the two disagreeing, and
 * the UI would then be asserting against a level the server does not believe in.
 *
 * The mirror is checked before returning, so a seed that silently failed is reported here
 * rather than as a confusing failure in whatever the test actually meant to assert.
 */
export async function setTechLevel(
  page: Page,
  identity: string,
  type: number,
  level: number
): Promise<void> {
  expect(level, "setTechLevel needs a level of at least 1").toBeGreaterThanOrEqual(1);
  // The tech tree gates the FIRST level of everything but the four branch roots, so a seed
  // has to walk up to the root before it can buy anything. Depth-first and recursive: a
  // branch is at most two steps deep, and doing it here keeps every caller from having to
  // know the shape of the tree.
  for (const req of techPrerequisites(type)) {
    // Only when it is actually short. Seeding is a poke to `level - 1` followed by a real
    // purchase, so re-running it on a parent that is already past the gate would quietly
    // move that parent DOWN to the gate.
    if ((await techLevels(identity))[TECH_COLUMN[req.type]] < req.level) {
      await setTechLevel(page, identity, req.type, req.level);
    }
  }
  await grantEnergy(page, identity);
  expect(await callAsPlayer(page, "upgrade_player_tech", [type]), "first tech level").toBe("");

  if (level > 1) {
    await execSql(
      `UPDATE player_upgrade SET level = ${level - 1} ` +
        `WHERE player_id = x'${identity}' AND upgrade_type = ${type}`
    );
    await grantEnergy(page, identity);
    expect(await callAsPlayer(page, "upgrade_player_tech", [type]), "final tech level").toBe("");
  }

  const column = TECH_COLUMN[type];
  const rows = await querySqlAsOwner(
    `SELECT ${column} FROM player_tech WHERE player_id = x'${identity}'`
  );
  expect(rows.length, `player_tech has no row for ${column}`).toBe(1);
  expect(Number(col(rows[0], column, 0)), `${column} mirror did not follow the seed`).toBe(level);
}

/**
 * Buy a player the tech that opens `steps` (a step count per line): the gate tech of each
 * line's highest wanted step at its need level, which walks every tech below it up to its
 * own gate. Bases built for a test need it now that steps open in the tech tree.
 */
export async function openSteps(
  page: Page,
  identity: string,
  steps: Partial<Record<BaseLine, number>>,
): Promise<void> {
  for (const [line, n] of Object.entries(steps) as [BaseLine, number][]) {
    if (!n) continue;
    const tech = lineGateTechs(line)[n - 1];
    const need = stepNeedLevel(n);
    if ((await techLevels(identity))[TECH_COLUMN[tech]] < need) {
      await setTechLevel(page, identity, tech, need);
    }
  }
}

/** `openSteps` for all three steps of every line. */
export async function openEveryStep(page: Page, identity: string): Promise<void> {
  await openSteps(page, identity, { energy: 3, radius: 3, launch: 3, defence: 3 });
}

/** Every tech level a player currently has, read off the mirror. */
export async function techLevels(identity: string): Promise<Record<string, number>> {
  const names = Object.keys(TECH) as (keyof typeof TECH)[];
  const columns = names.map((n) => TECH_COLUMN[TECH[n]]);
  const rows = await querySqlAsOwner(
    `SELECT ${columns.join(", ")} FROM player_tech WHERE player_id = x'${identity}'`
  );
  if (rows.length === 0) return Object.fromEntries(columns.map((c) => [c, 0]));
  return Object.fromEntries(columns.map((c, i) => [c, Number(col(rows[0], c, i))]));
}

/** A sun a test has taken over, and the geometry the tests around it depend on. */
export interface ParkedSun {
  sunId: number;
  x: number;
  y: number;
  /** Grid units from the galaxy centre. Decides how fast swarms launched here fly. */
  distFromCentre: number;
}

/**
 * Hand `identity` a sun in `galaxyId` and return where it is.
 *
 * Two constraints narrow which sun, and both matter:
 *
 * Positive coordinates, because the SQL endpoint refuses a negative literal in a `SET` and
 * a planet therefore cannot be moved next to a sun sitting in the negative quadrant, which
 * roughly three quarters of them are.
 *
 * Furthest from the galaxy centre, because swarm speed ramps from 4x across the outer band
 * down to 0.25x at the core. Parked a couple of grid units apart, two planets at the rim
 * are half a minute of flight apart and two at the core are eight minutes — which is the
 * difference between a combat test that fits in the 60 s budget and one that cannot.
 *
 * `grant_sun` rather than SQL because a sun's `owner_id` is an `Option<Identity>`: SQL can
 * write neither it nor the `owner_key` mirror consistently, and the reducer resolves the
 * capture the way a real conquest does, sun counts and neighbour boosts included.
 *
 * `atRim: false` drops both constraints, for a test that only needs some sun of its own in
 * the galaxy: late in the suite earlier specs have taken every positive-quadrant rim sun of
 * the busiest galaxies, while suns elsewhere in them are still free.
 */
export async function grantSunIn(
  identity: string,
  galaxyId: number,
  probeCount = 5,
  { atRim = true }: { atRim?: boolean } = {},
): Promise<ParkedSun> {
  const centres = await querySql(
    `SELECT center_x, center_y FROM galaxy WHERE galaxy_id = ${galaxyId}`
  );
  expect(centres.length, `no galaxy ${galaxyId}`).toBe(1);
  const cx = Number(col(centres[0], "center_x", 0));
  const cy = Number(col(centres[0], "center_y", 1));

  // Unowned only. Without this the ranking below is deterministic, so a second call hands
  // the same sun to a second player — silently taking it off the first, whose tech then
  // stops applying for a reason nothing in the failing assertion points at.
  const margin = SUN_RADIUS * 2;
  const suns = await querySql(
    `SELECT sun_id, position_x, position_y FROM sun2 ` +
      `WHERE galaxy_id = ${galaxyId} AND owner_key = x'${UNOWNED_KEY}'` +
      (atRim ? ` AND position_x > ${margin} AND position_y > ${margin}` : "")
  );
  expect(suns.length, `no unowned ${atRim ? "positive-quadrant " : ""}sun in galaxy ${galaxyId}`).toBeGreaterThan(0);

  const ranked = suns
    .map((r) => {
      const x = Number(col(r, "position_x", 1));
      const y = Number(col(r, "position_y", 2));
      return {
        sunId: Number(col(r, "sun_id", 0)),
        x,
        y,
        distFromCentre: Math.hypot(x - cx, y - cy),
      };
    })
    .sort((a, b) => b.distFromCentre - a.distFromCentre);

  const sun = ranked[0];
  // The speed ramp is flat at the rim value from this radius out. Below it every flight in
  // the spec gets slower, so fail here rather than as a timeout three assertions later.
  if (atRim) {
    expect(
      sun.distFromCentre,
      "no sun far enough out for swarms to fly at rim speed"
    ).toBeGreaterThan(RIM_RADIUS);
  }
  expect(await callAsOwner("grant_sun", [sun.sunId, identity, probeCount]), "grant_sun").toBe("");
  return sun;
}

/**
 * Move a sun, so two players' gates can sit next to each other.
 *
 * Generation spaces suns so their radii never overlap, which means two players granted a sun
 * each are at least a couple of radii apart — far enough that a swarm between them is minutes
 * in the air. A test that needs both sides inside their OWN gate and still close enough to
 * shoot at has no other way to get there.
 *
 * The overlap this creates cannot happen in a generated galaxy, and nothing in the tech gate
 * minds: `pos_near_friendly_sun` asks who owns each sun in range, so an enemy sun overhead
 * grants nothing.
 */
export async function moveSunTo(sun: ParkedSun, x: number, y: number): Promise<ParkedSun> {
  expect(Math.min(x, y), "the SQL endpoint refuses a negative literal in a SET").toBeGreaterThan(0);
  await execSql(`UPDATE sun2 SET position_x = ${x}, position_y = ${y} WHERE sun_id = ${sun.sunId}`);
  // Distance from the galaxy centre moves with it, and that is what sets swarm speed. Held
  // as the offset from where it was, so a caller parking one sun beside another rim sun
  // keeps the rim speed the assertions' timeouts assume.
  return { ...sun, x, y, distFromCentre: sun.distFromCentre + Math.hypot(x - sun.x, y - sun.y) };
}

/**
 * Move a planet inside a sun's radius, which is what opens the tech gate for it.
 *
 * SQL-driven assertions only. Moving a body drops it out of whatever viewport subscription
 * the browser is holding, and the client then never sees it again — so a test that parks a
 * planet must not go on to drive a canvas gesture at it.
 */
export async function parkPlanetAtSun(
  planetId: number,
  sun: ParkedSun,
  offset = 2
): Promise<void> {
  // Offset off the sun's centre, well inside SUN_RADIUS, and never back across zero. The
  // caller picks it to set the distance between two parked planets, which is the whole of a
  // combat test's flight time: one grid unit is fifteen seconds at rim speed.
  expect(offset, "an offset outside SUN_RADIUS parks the planet out of the gate").toBeLessThan(
    SUN_RADIUS
  );
  await execSql(
    `UPDATE planet SET position_x = ${sun.x + offset}, position_y = ${sun.y} ` +
      `WHERE planet_id = ${planetId}`
  );
}

/** The tables whose rows occupy a grid cell, and the id column each is keyed by. */
const CELL_TABLES = [
  ["planet", "planet_id"],
  ["sun2", "sun_id"],
  ["base", "base_id"],
  ["meteorite2", "meteorite_id"],
  ["black_hole", "galaxy_id"],
] as const;

/**
 * Every cell inside the box from `(x0, y0)` to `(x1, y1)`, inclusive, that holds a planet,
 * sun, base, meteorite or black hole, as `"x,y"` keys. One query per table, however large
 * the box.
 */
export async function occupiedCellsIn(x0: number, y0: number, x1: number, y1: number): Promise<Set<string>> {
  const inBox = `position_x >= ${x0} AND position_x <= ${x1} AND position_y >= ${y0} AND position_y <= ${y1}`;
  const taken = new Set<string>();
  for (const [table, idCol] of CELL_TABLES) {
    for (const row of await querySql(`SELECT ${idCol}, position_x, position_y FROM ${table} WHERE ${inBox}`)) {
      taken.add(`${Number(col(row, "position_x", 1))},${Number(col(row, "position_y", 2))}`);
    }
  }
  return taken;
}

/**
 * The first cell at or right of `(hx, hy)` holding no planet, sun, base, meteorite or
 * black hole.
 *
 * Shared with base-building.spec.ts, which originally defined this: a base test needs an
 * empty cell to raise on, and a tech test parks a base beside a planet rather than moving
 * the planet, so both need the same "walk right until nothing is there" search.
 */
export async function freeCellNear(hx: number, hy: number): Promise<number> {
  const taken = await occupiedCellsIn(hx + 1, hy, hx + 39, hy);
  for (let x = hx + 1; x < hx + 40; x++) {
    if (!taken.has(`${x},${hy}`)) return x;
  }
  throw new Error("no free cell near home");
}

/** A base a test has taken over, and the geometry the assertions around it depend on. */
export interface ParkedBase {
  baseId: number;
  x: number;
  y: number;
  /** Its influence radius is this, in grid units (`baseRadius`). */
  level: number;
}

/**
 * Raise a base on `(x, y)`, hand it to `identity` and take it to `level`.
 *
 * Three reducers and not one, because each stage is a different limitation. `raise_base` is
 * the only way a cell becomes a base at all, and it produces a DORMANT one owned by the
 * caller. Ownership by `identity` cannot be written over SQL — `Base.owner_id` is an
 * `Option<Identity>`, the same limitation `grant_sun` exists for — so the hand-over goes
 * through `grant_base`, which routes the real combat path rather than writing the row, and
 * leaves the base supplied. The levels are then bought with `upgrade_base`,
 * which spends the base's OWN garrison at 100*L^2 super-probes a level, so the grant has to
 * cover the whole climb plus the upkeep it burns while the test runs.
 *
 * The caller may hold only ONE dormant base at a time (`raise_base_as`). The grant supplies
 * the one raised here, so the slot is free again by the time this returns.
 */
export async function grantBaseAt(
  page: Page,
  identity: string,
  x: number,
  y: number,
  level = 1
): Promise<ParkedBase> {
  expect(Math.min(x, y), "the SQL endpoint refuses a negative literal in a SET").toBeGreaterThan(0);
  expect(await callAsPlayer(page, "raise_base", [x, y]), "raise_base").toBe("");
  const raised = await querySql(
    `SELECT base_id FROM base WHERE position_x = ${x} AND position_y = ${y}`
  );
  expect(raised.length, "raise_base reported success but added no row").toBe(1);
  const baseId = Number(col(raised[0], "base_id", 0));

  // The climb, plus a generous float for the per-minute upkeep the base burns meanwhile.
  let climb = 0;
  for (let l = 1; l < level; l++) climb += baseUpgradeCost(l);
  expect(await callAsOwner("grant_base", [baseId, identity, climb + 100_000]), "grant_base").toBe("");

  for (let l = 1; l < level; l++) {
    expect(await callAsPlayer(page, "upgrade_base", [baseId]), `upgrade_base to ${l + 1}`).toBe("");
  }
  await expect
    .poll(async () => {
      const rows = await querySql(`SELECT level FROM base WHERE base_id = ${baseId}`);
      return rows.length ? Number(col(rows[0], "level", 0)) : 0;
    }, { timeout: 15000 })
    .toBe(level);
  return { baseId, x, y, level };
}

/**
 * Assert a planet sits inside a base's radius, which is what opens the tech gate for it.
 *
 * Deliberately NOT a move. `parkPlanetAtSun` moves the planet because generation puts suns
 * where it likes; a base goes wherever the test raises it, so the cell is chosen near the
 * planet instead and the planet never leaves the viewport subscription it arrived in.
 */
export function expectPlanetInBaseRadius(
  planet: { x: number; y: number },
  base: ParkedBase
): void {
  expect(
    Math.hypot(base.x - planet.x, base.y - planet.y),
    `planet is outside a level-${base.level} base's radius`
  ).toBeLessThanOrEqual(baseRadius(base.level));
}

/** A swarm in flight, as the assertions need it. */
export interface SwarmRow {
  swarmId: number;
  probes: number;
  launchMs: number;
  arrivalMs: number;
}

/** Milliseconds a swarm spends in the air. The whole Velocity assertion is this number. */
export function flightMs(s: SwarmRow): number {
  return s.arrivalMs - s.launchMs;
}

/**
 * The swarms a player currently has in the air, newest first.
 *
 * `launch_time` and `arrival_time` both come off the row, so a flight time never has to be
 * measured against the test's own clock — which would fold the round trip and whatever the
 * scheduler was doing into the number being asserted.
 */
export async function swarmsOf(identity: string): Promise<SwarmRow[]> {
  const rows = await querySql(
    `SELECT swarm_id, probe_count, launch_time, arrival_time FROM swarm ` +
      `WHERE owner_id = x'${identity}'`
  );
  const micros = (v: unknown) => Number((v as number[])[0]);
  return rows
    .map((r) => ({
      swarmId: Number(col(r, "swarm_id", 0)),
      probes: Number(col(r, "probe_count", 1)),
      launchMs: Math.floor(micros(col(r, "launch_time", 2)) / 1000),
      arrivalMs: Math.floor(micros(col(r, "arrival_time", 3)) / 1000),
    }))
    .sort((a, b) => b.launchMs - a.launchMs);
}

/**
 * Wait until a repeat launch can no longer join the swarm before it.
 *
 * A launch from the same planet at the same target within `SWARM_MERGE_WINDOW_MS` (5 s, in
 * the module) is folded into the swarm already in flight instead of becoming one of its own,
 * so a spec comparing two launches has to space them out. Plus slack for clock and round
 * trips.
 */
export const pastMergeWindow = (page: Page) => page.waitForTimeout(5_000 + 1_000);

/**
 * Launch and return the row the server wrote for it.
 *
 * The payload is read back rather than assumed: `do_launch_swarm` trims a send to what
 * arrives whole, so the probes that fly are frequently not the probes that were asked for.
 */
export async function launchAndRead(
  page: Page,
  identity: string,
  sourceId: number,
  targetId: number,
  probes: number
): Promise<SwarmRow> {
  const before = new Set((await swarmsOf(identity)).map((s) => s.swarmId));
  expect(await callAsPlayer(page, "launch_swarm", [sourceId, targetId, probes]), "launch").toBe("");
  const after = await swarmsOf(identity);
  const fresh = after.filter((s) => !before.has(s.swarmId));
  expect(fresh.length, "the launch produced no swarm").toBe(1);
  return fresh[0];
}

/**
 * Wait for a swarm to land, budgeting from the arrival the server actually scheduled.
 *
 * A fixed timeout would either be far longer than most flights need or too short for one
 * launched near the core, since travel time swings sixteenfold across a galaxy.
 */
export async function waitForArrival(swarm: SwarmRow): Promise<void> {
  const deadline = swarm.arrivalMs + 20_000;
  for (;;) {
    const rows = await querySql(`SELECT swarm_id FROM swarm WHERE swarm_id = ${swarm.swarmId}`);
    if (rows.length === 0) return;
    if (Date.now() > deadline) {
      throw new Error(`swarm ${swarm.swarmId} had not landed ${Date.now() - swarm.arrivalMs}ms past its arrival`);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}

/** The planets a player owns, nearest-first is not guaranteed; ids only. */
export async function planetsOf(identity: string): Promise<number[]> {
  const rows = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${identity}'`);
  return rows.map((r) => Number(col(r, "planet_id", 0)));
}

/** One planet's mutable state, as the assertions need it. */
export async function planetState(planetId: number): Promise<{
  x: number;
  y: number;
  probes: number;
  level: number;
  galaxyId: number;
  tickMs: number;
  ownerKey: string;
}> {
  const rows = await querySqlAsOwner(
    `SELECT position_x, position_y, probe_count, level, galaxy_id, last_update_tick, owner_key ` +
      `FROM planet WHERE planet_id = ${planetId}`
  );
  expect(rows.length, `planet ${planetId} is gone`).toBe(1);
  const r = rows[0];
  return {
    x: Number(col(r, "position_x", 0)),
    y: Number(col(r, "position_y", 1)),
    probes: Number(col(r, "probe_count", 2)),
    level: Number(col(r, "level", 3)),
    galaxyId: Number(col(r, "galaxy_id", 4)),
    tickMs: Math.floor(Number((col(r, "last_update_tick", 5) as number[])[0]) / 1000),
    ownerKey: String(col(r, "owner_key", 6)),
  };
}
