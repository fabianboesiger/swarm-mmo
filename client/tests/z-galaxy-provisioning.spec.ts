import { test, expect } from "./helpers/base-test";
import {
  enterGame,
  querySql,
  resetModuleState,
  waitForSpawnableWorld,
  SPAWNABLE_GALAXY_SQL,
  OPEN_GALAXY_SQL,
} from "./helpers/test-utils";
import { col, identityOf } from "./helpers/db";
import { GALAXY_GRACE_PERIOD_MS, UNREACHABLE_LOSS_PCT } from "../src/constants";

/**
 * The world holds two standing invariants, and `process_galaxy_maintenance` is what keeps
 * them: somewhere shielded for a joining player to spawn, and one free galaxy an outsider
 * can reach so an established player always has something to attack.
 *
 * Neither is a pure function, so neither is reachable from `mod tests` in the server crate —
 * both read the whole `galaxy` table plus every planet in it. This spec is where they are
 * checked, against the real maintenance loop rather than a model of it.
 */

/** The maintenance loop's period. A decision can take a full one of these to land. */
const MAINTENANCE_MS = 30_000;
/** Two ticks plus the ~2 s a galaxy takes to generate, with room for a slow machine. */
const PROVISION_BUDGET_MS = 2.5 * MAINTENANCE_MS + 10_000;

/** Poll `fn` until `ok` accepts its result, or the budget runs out; return the last result. */
async function waitFor<T>(
  fn: () => Promise<T>,
  ok: (v: T) => boolean,
  budget = PROVISION_BUDGET_MS,
): Promise<T> {
  const deadline = Date.now() + budget;
  let last = await fn();
  while (!ok(last) && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1000));
    last = await fn();
  }
  return last;
}

test.describe("galaxy provisioning", () => {
  // On a fresh world, because "the galaxy it provisions has no shield" is only observable
  // on one. The invariant is satisfied by ANY free galaxy an outsider can reach, and an
  // ordinary galaxy that has aged past its grace period is one, so in a world where an
  // earlier spec has aged a galaxy (black-hole-instability does, deliberately) there is
  // nothing for the world to provision and no young shieldless galaxy to find. Hence the
  // `z-` prefix on this file as well: the reset is destructive, so it belongs at the end of
  // the run with the other specs that rebuild the world.
  test.beforeAll(async () => {
    test.setTimeout(180_000);
    await resetModuleState();
    await waitForSpawnableWorld();
  });

  test("a new player always spawns into a shielded galaxy", async ({ page }) => {
    // The invariant, end to end: whatever else the world holds, a joining player lands
    // somewhere no swarm from another galaxy can follow them into yet. It matters that the
    // open galaxy exists first — it is the emptiest galaxy in the world, so an ordering that
    // ignored the toll would send this player straight into it.
    await waitForSpawnableWorld();
    const open = await waitFor(() => querySql(OPEN_GALAXY_SQL), (r) => r.length > 0);
    expect(open.length, "the world never provisioned a reachable galaxy").toBeGreaterThan(0);

    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);
    const mine = await querySql(
      `SELECT galaxy_id FROM planet WHERE owner_key = x'${id}'`,
    );
    expect(mine.length, "the player owns no planet").toBeGreaterThan(0);
    const homeGalaxy = String(col(mine[0], "galaxy_id", 0));

    const row = await querySql(
      `SELECT cross_loss_pct FROM galaxy WHERE galaxy_id = ${homeGalaxy}`,
    );
    expect(row.length, "the home galaxy has no row").toBe(1);
    expect(
      Number(col(row[0], "cross_loss_pct", 0)),
      "a new player was placed in a galaxy outsiders can already reach",
    ).toBe(UNREACHABLE_LOSS_PCT);

    // And it is not the open galaxy, stated directly rather than inferred from the toll.
    const openIds = open.map((r) => String(col(r, "galaxy_id", 0)));
    expect(openIds).not.toContain(homeGalaxy);
  });

  test("the world keeps a free galaxy that outsiders can reach", async () => {
    await waitForSpawnableWorld();
    const open = await waitFor(() => querySql(OPEN_GALAXY_SQL), (r) => r.length > 0);
    expect(open.length, "no galaxy in the world can be reached from outside").toBeGreaterThan(0);
  });

  test("the galaxy it provisions has no shield rather than a short one", async () => {
    // The distinction this feature turns on. A galaxy just past its grace period still reads
    // 99 and loses almost everything sent into it, so "unprotected" cannot mean "old
    // enough": the world has to create one with the shield skipped outright. An
    // implementation that backdated `created_at` instead would satisfy the toll half of
    // this and fail the age half.
    await waitForSpawnableWorld();
    const open = await waitFor(
      () => querySql(OPEN_GALAXY_SQL),
      (r) => r.some((row) => Number(col(row, "cross_loss_pct", 1)) === 0),
    );
    const free = open.filter((r) => Number(col(r, "cross_loss_pct", 1)) === 0);
    expect(free.length, "no galaxy is open at full strength").toBeGreaterThan(0);

    // `created_at` comes back as microseconds since the epoch.
    const ageMs = free.map((r) => Date.now() - Number(col(r, "created_at", 2)) / 1000);
    expect(
      Math.min(...ageMs),
      "every open galaxy is older than the grace period, so the shield may only have expired",
    ).toBeLessThan(GALAXY_GRACE_PERIOD_MS);
  });

  test("it stops provisioning once both needs are met", async () => {
    // The failure mode no unit test can see: a decision wired so one of the two needs never
    // reads as satisfied creates a galaxy every maintenance tick, forever. Two samples more
    // than two ticks apart on an otherwise idle world have to name the same galaxies.
    //
    // Deliberately longer than the suite's per-test budget: proving that nothing happened
    // means watching a full tick go by, and the tick is 30 s.
    test.setTimeout(2.5 * MAINTENANCE_MS + 90_000);
    await waitForSpawnableWorld();
    await waitFor(() => querySql(OPEN_GALAXY_SQL), (r) => r.length > 0);
    // Wait out any provisioning still in flight, so the baseline is a settled world.
    await waitFor(
      () => querySql("SELECT galaxy_id FROM galaxy WHERE ready = false"),
      (r) => r.length === 0,
    );

    const ids = async () =>
      (await querySql("SELECT galaxy_id FROM galaxy"))
        .map((r) => String(col(r, "galaxy_id", 0)))
        .sort()
        .join(",");
    const before = await ids();
    await new Promise((r) => setTimeout(r, 2.5 * MAINTENANCE_MS));
    expect(await ids(), "the world kept provisioning galaxies it did not need").toBe(before);
  });

  test("both kinds are present, and no galaxy is both", async () => {
    // `accepts_spawns` and `is_free_open_galaxy` split on the same value, so the two sets
    // must partition the ready galaxies. A galaxy in neither would be one nobody can spawn
    // into and nobody can attack.
    await waitForSpawnableWorld();
    await waitFor(() => querySql(OPEN_GALAXY_SQL), (r) => r.length > 0);

    const shielded = await querySql(SPAWNABLE_GALAXY_SQL);
    const open = await querySql(OPEN_GALAXY_SQL);
    const all = await querySql("SELECT galaxy_id FROM galaxy WHERE ready = true");
    expect(shielded.length).toBeGreaterThan(0);
    expect(open.length).toBeGreaterThan(0);
    expect(shielded.length + open.length).toBe(all.length);
  });
});
