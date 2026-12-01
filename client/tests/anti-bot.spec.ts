import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, callAsPlayer, querySql, execSql, runMigrations } from "./helpers/test-utils";
import { col, identityOf, querySqlAsOwner, UNOWNED_KEY } from "./helpers/db";
import { BULK_MAX_BODIES } from "../src/launchSpec";
import {
  ATTACK_THRESHOLD_MIN,
  BULK_KIND_PLANET_BASE,
  BULK_KIND_PLANET_COMET,
  BULK_KIND_PLANET_PLANET,
} from "../src/balance.generated";

/**
 * The server's burst-rate gate, and the bulk reducers that keep an ordinary gesture from
 * looking like a script.
 *
 * What this file reaches: that a burst of world-changing calls trips the gate, that the
 * lockout is recorded and escalates, that it expires, and — the property the whole design
 * turns on — that ONE reducer call costs ONE token no matter how many bodies it goes on to
 * touch. That last one is what keeps the Command Center working: `run_command` pays a
 * single token for the Apply, and the bodies its slices change cost nothing, because the
 * gate lives in the `#[reducer]` entry points and never in the shared `*_as` helpers.
 *
 * What it cannot reach: the scheduled half. `process_command_continuation` and the
 * automation loops never call `allow_action` at all — they run as the module's own identity
 * (`is_scheduler`) and there is no code path from them to the gate — so there is nothing
 * here to observe. Driving a batch big enough to need a continuation would mean seeding
 * two hundred owned planets through the SQL endpoint, which cannot write the `Option`
 * `owner_id` column. The ladder arithmetic and the decay window are covered far more
 * thoroughly by the Rust unit tests (`rate_decision`, `action_lockout_ms`); what those
 * cannot show is that the reducers consult them at all, which is what this file is for.
 *
 * Every test enters on a fresh identity. The meter is deliberately never cleared by
 * respawn or restart, so a shared identity would carry one test's lockout into the next.
 */

/** Mirrors `ACTION_BUDGET_MAX`; the burst below has to clear it with room to spare. */
const ACTION_BUDGET_MAX = 60;

interface Meter {
  tokens: number;
  violations: number;
  lockedUntilMs: number;
}

/** The caller's burst meter, or null before they have made a gated call. */
async function meterOf(id: string): Promise<Meter | null> {
  const rows = await querySqlAsOwner(
    `SELECT tokens, violations, locked_until_ms FROM player_action_meter WHERE identity = x'${id}'`,
  );
  if (rows.length === 0) return null;
  return {
    tokens: Number(col(rows[0], "tokens", 0)),
    violations: Number(col(rows[0], "violations", 1)),
    lockedUntilMs: Number(col(rows[0], "locked_until_ms", 2)),
  };
}

/** A planet id no world will hold, so a call naming it touches nothing. */
const NO_SUCH_PLANET = 999_999_999;

/**
 * Spend `count` tokens as fast as the socket allows.
 *
 * It has to be a call that COMMITS. A gated reducer that charges a token and then rejects
 * the call on its own merits rolls the charge back with the rest of its transaction, so
 * `set_upgrade_automation` on a bogus id — the obvious choice — costs nothing at all and
 * this burst would never trip anything. `upgrade_planets_bulk` over an id the caller does
 * not own is the one shape that both commits and changes nothing: the body is skipped,
 * the reducer returns `Ok`, and the token stays spent.
 *
 * Fired in parallel on purpose — sequential awaits would let the bucket refill underneath
 * the burst.
 */
async function burn(page: Page, count: number): Promise<void> {
  await Promise.all(
    Array.from({ length: count }, () =>
      callAsPlayer(page, "upgrade_planets_bulk", [[NO_SUCH_PLANET]]),
    ),
  );
}

/** A planet the player owns, with its current level. */
async function homePlanet(id: string): Promise<{ planetId: number; level: number }> {
  const rows = await querySql(
    `SELECT planet_id, level FROM planet WHERE owner_key = x'${id}'`,
  );
  expect(rows.length, "the player owns no planet").toBeGreaterThan(0);
  return {
    planetId: Number(col(rows[0], "planet_id", 0)),
    level: Number(col(rows[0], "level", 1)),
  };
}

test.describe("burst-rate gate", () => {
  test("a burst of actions trips the gate and records the lockout", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);

    // One committed gated call creates the row, and it must not be anywhere near a trip.
    await burn(page, 1);
    const first = await meterOf(id);
    expect(first, "a gated call should have created the meter row").not.toBeNull();
    expect(first!.violations).toBe(0);
    expect(first!.lockedUntilMs).toBe(0);

    await burn(page, ACTION_BUDGET_MAX * 2);

    const tripped = await meterOf(id);
    expect(tripped!.violations).toBeGreaterThanOrEqual(1);
    expect(tripped!.lockedUntilMs).toBeGreaterThan(Date.now());
    expect(tripped!.tokens).toBe(0);
  });

  test("a locked-out action commits and changes nothing", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);
    const home = await homePlanet(id);

    // Affordable before the lockout, so a level that does not move is the gate refusing
    // and not the planet being too poor to upgrade.
    expect(await execSql(`UPDATE planet SET probe_count = 5000 WHERE planet_id = ${home.planetId}`))
      .toBe(true);

    await burn(page, ACTION_BUDGET_MAX * 2);
    expect((await meterOf(id))!.lockedUntilMs).toBeGreaterThan(Date.now());

    // Empty string: the reducer ran and committed. It has to — returning `Err` would roll
    // back the lockout it had just written, and an escalating lockout that rolls back can
    // never escalate. So a refusal looks exactly like a reducer that did nothing.
    expect(await callAsPlayer(page, "upgrade_planet", [home.planetId])).toBe("");

    const after = await querySql(`SELECT level FROM planet WHERE planet_id = ${home.planetId}`);
    expect(Number(col(after[0], "level", 0))).toBe(home.level);
  });

  test("tripping again escalates past the first step, then the lockout expires", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);

    await burn(page, ACTION_BUDGET_MAX * 2);
    const firstTrip = await meterOf(id);
    expect(firstTrip!.violations).toBe(1);
    const firstLength = firstTrip!.lockedUntilMs - Date.now();

    // Wait out the first lockout. The bucket refills while it runs, which is why the
    // second burst has to be another full budget's worth rather than a single call.
    await expect
      .poll(async () => (await meterOf(id))!.lockedUntilMs < Date.now(), { timeout: 20000 })
      .toBe(true);

    await burn(page, ACTION_BUDGET_MAX * 2);
    const secondTrip = await meterOf(id);
    expect(secondTrip!.violations).toBe(2);
    // A repeat offender waits longer. The exact ladder is a Rust unit test's business;
    // what matters here is that the reducers carry the escalation across calls at all.
    expect(secondTrip!.lockedUntilMs - Date.now()).toBeGreaterThan(firstLength);
  });

  test("cosmetic reducers that write the public player row are gated", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);

    // Style 0 ("None") is always owned, so every call commits and keeps its token. An
    // unchanged value is not rewritten, but it still has to be paid for: otherwise a script
    // could hold the socket busy for free.
    await Promise.all([
      ...Array.from({ length: ACTION_BUDGET_MAX }, () => callAsPlayer(page, "set_animation", [0])),
      ...Array.from({ length: ACTION_BUDGET_MAX }, () => callAsPlayer(page, "set_particle_effect", [0])),
    ]);

    const meter = await meterOf(id);
    expect(meter!.violations).toBeGreaterThanOrEqual(1);
    expect(meter!.lockedUntilMs).toBeGreaterThan(Date.now());
  });

  test("preference and read-marker reducers are not gated", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);

    // Well past the budget, and none of it may register: these change no world state, so
    // gating them would only make the budget harder to size.
    await Promise.all([
      ...Array.from({ length: 40 }, () => callAsPlayer(page, "mark_logs_seen", [])),
      ...Array.from({ length: 40 }, () => callAsPlayer(page, "set_locale", ["en"])),
    ]);

    const meter = await meterOf(id);
    // Either no row at all, or one that has never been touched.
    expect(meter?.violations ?? 0).toBe(0);
    expect(meter?.lockedUntilMs ?? 0).toBe(0);
  });
});

test.describe("bulk actions", () => {
  test("one bulk call costs one token however many bodies it names", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);

    // Establish the row and read the balance immediately before the bulk call, so the
    // delta below is not measuring regen.
    await burn(page, 1);
    const before = (await meterOf(id))!.tokens;

    // A full batch of ids. They are not this player's planets, so every body is skipped —
    // which is the point: the cost must follow the number of CALLS, not the number of
    // bodies. This is the same mechanism that lets a Command Center Apply sweep an entire
    // empire for a single token.
    const ids = Array.from({ length: BULK_MAX_BODIES }, (_, i) => i + 1);
    expect(await callAsPlayer(page, "upgrade_planets_bulk", [ids])).toBe("");

    const after = (await meterOf(id))!.tokens;
    expect(before - after).toBe(1);
    expect((await meterOf(id))!.lockedUntilMs).toBe(0);
  });

  // A box-selected send at a base or a comet used to go out as one call per planet, and a
  // selection of fifty tripped the gate. Both now have a bulk kind of their own, and a bulk
  // send costs one token like every other bulk call, however many planets it carries. The
  // one-probe-swarm flood is closed by the multi-send minimum, the duplicate-source check and
  // the launch merge below.
  for (const [target, kind] of [["base", BULK_KIND_PLANET_BASE], ["comet", BULK_KIND_PLANET_COMET]] as const) {
    test(`a full bulk send at a ${target} costs one token, not one per planet`, async ({ page }) => {
      await enterGame(page, { freshIdentity: true });
      const id = await identityOf(page);

      await burn(page, 1);
      const before = (await meterOf(id))!.tokens;

      // Sources the caller does not own, so every body is skipped and nothing launches;
      // the cost must follow the one call regardless.
      const launches = Array.from({ length: BULK_MAX_BODIES }, (_, i) => ({ source_id: i + 1, probe_count: 100 }));
      expect(await callAsPlayer(page, "launch_swarm_bulk", [kind, 1, launches])).toBe("");

      const after = (await meterOf(id))!.tokens;
      expect(before - after).toBe(1);
      expect((await meterOf(id))!.lockedUntilMs).toBe(0);
    });
  }

  test("a bulk send may not name the same planet twice", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const launches = [1, 2, 1].map((source_id) => ({ source_id, probe_count: 1 }));
    expect(await callAsPlayer(page, "launch_swarm_bulk", [BULK_KIND_PLANET_COMET, 1, launches]))
      .toContain("Each source can launch only once per call");
  });

  test("a bulk send from several planets skips the ones under the automation minimum", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);
    const mine = await querySql(`SELECT planet_id, galaxy_id FROM planet WHERE owner_key = x'${id}'`);
    const home = Number(col(mine[0], "planet_id", 0));
    const galaxy = Number(col(mine[0], "galaxy_id", 1));
    expect(await execSql(`UPDATE planet SET probe_count = 1000 WHERE planet_id = ${home}`)).toBe(true);
    const free = await querySql(
      `SELECT planet_id FROM planet WHERE owner_key = x'${UNOWNED_KEY}' AND galaxy_id = ${galaxy} LIMIT 3`,
    );
    const [targetA, targetB, other] = free.map((r) => Number(col(r, "planet_id", 0)));
    const swarmsAt = (target: number) =>
      querySql(`SELECT probe_count FROM swarm WHERE target_planet_id = ${target} AND owner_id = x'${id}'`);

    // Two entries, one probe each: the pattern the flood used. Nothing leaves.
    const tiny = [{ source_id: home, probe_count: 1 }, { source_id: other, probe_count: 1 }];
    expect(await callAsPlayer(page, "launch_swarm_bulk", [BULK_KIND_PLANET_PLANET, targetA, tiny])).toBe("");
    expect(await swarmsAt(targetA), "a one-probe entry in a multi-source send launched").toHaveLength(0);

    // The same planet at the minimum goes out.
    const enough = [
      { source_id: home, probe_count: ATTACK_THRESHOLD_MIN },
      { source_id: other, probe_count: ATTACK_THRESHOLD_MIN },
    ];
    expect(await callAsPlayer(page, "launch_swarm_bulk", [BULK_KIND_PLANET_PLANET, targetA, enough])).toBe("");
    expect(await swarmsAt(targetA)).toHaveLength(1);

    // A single-source send from the dial is held only to the launch's own floor, so a new
    // player's first few probes still go out.
    const single = [{ source_id: home, probe_count: 1 }];
    expect(await callAsPlayer(page, "launch_swarm_bulk", [BULK_KIND_PLANET_PLANET, targetB, single])).toBe("");
    expect(await swarmsAt(targetB)).toHaveLength(1);
  });

  test("migration_update runs once per build for anyone but the service", async ({ page }) => {
    // Every run scans several whole tables, and any client may call it.
    expect(await runMigrations()).toBe(true);
    const markers = async () =>
      (await querySqlAsOwner("SELECT name FROM applied_migration"))
        .map((r) => String(col(r, "name", 0)))
        .filter((n) => n.startsWith("migration_update@"));
    expect(await markers()).toHaveLength(1);

    await enterGame(page, { freshIdentity: true });
    // Accepted, but a no-op: the marker for this build is already there.
    expect(await callAsPlayer(page, "migration_update", [])).toBe("");
    expect(await markers()).toHaveLength(1);
  });

  test("a repeat launch from one planet at one target joins the swarm in flight", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);
    const mine = await querySql(`SELECT planet_id, galaxy_id FROM planet WHERE owner_key = x'${id}'`);
    const home = Number(col(mine[0], "planet_id", 0));
    const galaxy = Number(col(mine[0], "galaxy_id", 1));
    expect(await execSql(`UPDATE planet SET probe_count = 1000 WHERE planet_id = ${home}`)).toBe(true);
    // Any neutral planet in the galaxy will do: the flight only has to outlast the test.
    const free = await querySql(
      `SELECT planet_id FROM planet WHERE owner_key = x'${UNOWNED_KEY}' AND galaxy_id = ${galaxy} LIMIT 1`,
    );
    const target = Number(col(free[0], "planet_id", 0));

    // The pattern a script used: one probe at a time, as fast as the socket allows.
    for (let i = 0; i < 5; i++) {
      expect(await callAsPlayer(page, "launch_swarm", [home, target, 1])).toBe("");
    }

    const swarms = await querySql(
      `SELECT probe_count FROM swarm WHERE target_planet_id = ${target} AND owner_id = x'${id}'`,
    );
    expect(swarms, "each launch made a swarm of its own").toHaveLength(1);
    expect(Number(col(swarms[0], "probe_count", 0))).toBe(5);
  });

  test("a bulk call over the cap is refused, and an empty one too", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });

    const tooMany = Array.from({ length: BULK_MAX_BODIES + 1 }, (_, i) => i + 1);
    expect(await callAsPlayer(page, "upgrade_planets_bulk", [tooMany])).toContain(
      `Too many bodies in one call (max ${BULK_MAX_BODIES})`,
    );
    expect(await callAsPlayer(page, "upgrade_planets_bulk", [[]])).toContain("No bodies selected");
  });

  test("a bulk upgrade applies to every planet the caller owns", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await identityOf(page);
    const home = await homePlanet(id);

    expect(await execSql(`UPDATE planet SET probe_count = 5000 WHERE planet_id = ${home.planetId}`))
      .toBe(true);

    // Mixed in with ids the caller does not own: a box-select routinely includes bodies
    // the reducer will refuse, and one refusal must not roll back the rest of the gesture.
    const unowned = Array.from({ length: 20 }, (_, i) => i + 1).filter((n) => n !== home.planetId);
    expect(await callAsPlayer(page, "upgrade_planets_bulk", [[...unowned, home.planetId]]))
      .toBe("");

    const after = await querySql(`SELECT level FROM planet WHERE planet_id = ${home.planetId}`);
    expect(Number(col(after[0], "level", 0))).toBeGreaterThan(home.level);
  });

  test("an unknown bulk pairing is refused", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    // One past the last wire discriminant the client sends; receiving it is a client/server drift.
    expect(await callAsPlayer(page, "clear_relay_bulk", [BULK_KIND_PLANET_COMET + 1, [1]])).toContain(
      "Unknown launch pairing",
    );
  });
});
