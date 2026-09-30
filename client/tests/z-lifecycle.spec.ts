import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, callAsPlayer, querySql, resetModuleState } from "./helpers/test-utils";
import { col, execSql, hex, identityOf, querySqlAsOwner, UNOWNED_KEY } from "./helpers/db";

/**
 * What a player leaves behind when they restart.
 *
 * `restart_player` runs `release_player_assets` inside one transaction, across seven
 * tables, and this is the part of the module with the longest history of leaks: an
 * eliminated player's home went on blocking other people's spawns, a black hole stayed
 * owned by an identity with no player row and so could never be collapsed by anyone, an
 * auto-upgrade row outlived the planet reaching max level, a discarded guest's log
 * preferences survived. Each of those was a table someone forgot when they added it.
 *
 * That failure mode is invisible to a unit test over the release logic, because the bug
 * IS the missing call. The only thing that finds it is enumerating the tables from the
 * outside afterwards, which is what this file does.
 *
 * What it cannot reach: the black hole half of that list. `black_hole.owner_id` is an
 * `Option<Identity>` with no `owner_key` mirror, and SpacetimeDB SQL can neither filter
 * nor assign an Option column, so a test cannot put a black hole into a player's hands;
 * winning one legitimately costs 1'000 megaprobes. It stays covered by the Rust unit
 * tests. Suns are the same story for the same reason, so `sun_count` below is asserted
 * for consistency rather than as a release test.
 *
 * `z-` prefixed and resetting: it eliminates a player and hands their tile to somebody
 * else, which no later spec could work around.
 */

/** Above ATTACK_AUTOMATION_THRESHOLD_MAX's neighbourhood, so the relay never fires here. */
const NEVER_FIRES_THRESHOLD = 10_000;
const SEEDED_PROBES = 3000;
/** Far outside every galaxy; offset per run because the world is shared within a run. */
const RAISED_BASE = { x: 700000 + Math.floor(Math.random() * 100000) * 5, y: 700000 };

interface Holdings {
  planets: number;
  suns: number;
  swarms: number;
  attackRelays: number;
  upgradeRelays: number;
}

async function holdingsOf(identity: string): Promise<Holdings> {
  const count = async (sql: string) => (await querySql(sql)).length;
  // The two automation tables carry a row-level security rule (owner only), so an
  // unauthenticated read of them returns nothing regardless of the WHERE clause — the
  // owner token is what bypasses it, same reason `querySqlAsOwner` exists.
  const countAsOwner = async (sql: string) => (await querySqlAsOwner(sql)).length;
  return {
    planets: await count(`SELECT planet_id FROM planet WHERE owner_key = x'${identity}'`),
    suns: await count(`SELECT sun_id FROM sun2 WHERE owner_key = x'${identity}'`),
    swarms: await count(`SELECT swarm_id FROM swarm WHERE owner_id = x'${identity}'`),
    attackRelays: await countAsOwner(
      `SELECT source_planet_id FROM attack_automation WHERE owner_id = x'${identity}'`,
    ),
    upgradeRelays: await countAsOwner(
      `SELECT planet_id FROM upgrade_automation WHERE owner_id = x'${identity}'`,
    ),
  };
}

async function playerRow(identity: string) {
  const rows = await querySql(
    `SELECT eliminated FROM player WHERE identity = x'${identity}'`,
  );
  expect(rows.length, "the player row vanished").toBe(1);
  // planet_count / sun_count moved to player_score (see write_planet_count in lib.rs): the
  // player table would otherwise broadcast a full row to every connected client on every
  // capture. A missing player_score row (nobody has captured or lost anything yet) reads
  // as zero, mirroring how the server itself falls back for a pre-migration player.
  const scoreRows = await querySql(
    `SELECT planet_count, sun_count FROM player_score WHERE identity = x'${identity}'`,
  );
  return {
    eliminated: col(rows[0], "eliminated", 0) as boolean,
    planetCount: scoreRows.length ? Number(col(scoreRows[0], "planet_count", 0)) : 0,
    sunCount: scoreRows.length ? Number(col(scoreRows[0], "sun_count", 1)) : 0,
  };
}

async function planetRow(planetId: number) {
  const rows = await querySql(
    `SELECT position_x, position_y, probe_count, owner_key FROM planet WHERE planet_id = ${planetId}`,
  );
  expect(rows.length, `planet ${planetId} is gone`).toBe(1);
  return {
    x: Number(col(rows[0], "position_x", 0)),
    y: Number(col(rows[0], "position_y", 1)),
    probes: Number(col(rows[0], "probe_count", 2)),
    ownerKey: hex(col(rows[0], "owner_key", 3)),
  };
}

test.describe.serial("Restarting", () => {
  let leaver: Page;
  let leaverId: string;
  let homeId: number;
  let homeBefore: { x: number; y: number };
  let homeProbesBeforeRestart: number;
  let raisedBaseId: number;

  test.beforeAll(async ({ browser }) => {
    await resetModuleState();

    leaver = await (await browser.newContext()).newPage();
    await enterGame(leaver, { freshIdentity: true });
    leaverId = await identityOf(leaver);

    const mine = await querySql(
      `SELECT planet_id FROM planet WHERE owner_key = x'${leaverId}'`,
    );
    expect(mine.length, "the player spawned with no planet").toBeGreaterThan(0);
    homeId = Number(col(mine[0], "planet_id", 0));
    homeBefore = await planetRow(homeId);
  });

  test.afterAll(async () => {
    await leaver?.context().close();
  });

  test("a player can be given something in every table the release touches", async () => {
    const neutral = await querySql(
      `SELECT planet_id FROM planet WHERE owner_key = x'${UNOWNED_KEY}' LIMIT 1`,
    );
    expect(neutral.length, "the galaxy has no neutral planet").toBe(1);
    const targetId = Number(col(neutral[0], "planet_id", 0));

    // Seeded rather than earned: a planet produces one probe a minute per level, and the
    // rows below need a garrison now. The SQL endpoint refuses a negative literal in a
    // SET, which is why every seeded number in this suite is positive.
    await execSql(`UPDATE planet SET probe_count = ${SEEDED_PROBES} WHERE planet_id = ${homeId}`);

    // A relay with a threshold this high never fires, so the row is still there to be
    // released rather than having spent itself on the way.
    expect(
      await callAsPlayer(leaver, "set_attack_automation", [homeId, targetId, NEVER_FIRES_THRESHOLD]),
    ).toBe("");
    expect(await callAsPlayer(leaver, "launch_swarm", [homeId, targetId, 10])).toBe("");

    // A dormant base, raised far from anything so no galaxy can land on it. Released on
    // restart like everything else; see the test after the restart for what happens then.
    expect(await callAsPlayer(leaver, "raise_base", [RAISED_BASE.x, RAISED_BASE.y])).toBe("");
    const raised = await querySql(
      `SELECT base_id FROM base WHERE position_x = ${RAISED_BASE.x} AND position_y = ${RAISED_BASE.y}`,
    );
    expect(raised.length, "raise_base reported success but added no row").toBe(1);
    raisedBaseId = Number(col(raised[0], "base_id", 0));

    // Set last, and deliberately so. An upgrade relay materialises production and then
    // levels the planet as many times as the garrison allows, all inside this call, so
    // setting it first spends the seed and leaves nothing to launch. The seed is sized to
    // stop short of MAX_LEVEL, where the relay would clear its own row.
    expect(await callAsPlayer(leaver, "set_upgrade_automation", [homeId])).toBe("");

    // Asserted before the restart, so a later "nothing is left" is not vacuously true.
    // This is the trap the querySql helper warns about, in its most expensive form: a
    // release test that seeds nothing passes perfectly.
    const before = await holdingsOf(leaverId);
    expect(before.planets).toBeGreaterThan(0);
    expect(before.swarms).toBeGreaterThan(0);
    expect(before.attackRelays).toBe(1);
    expect(before.upgradeRelays).toBe(1);
    expect((await playerRow(leaverId)).planetCount).toBeGreaterThan(0);
  });

  test("restarting releases every planet, swarm and automation the player held, and respawns them", async () => {
    // Captured right before the release, because the upgrade relay set up in the
    // previous test already spent part of the seeded garrison levelling the planet, and
    // the launch before it sent part away too — the exact number left is neither
    // SEEDED_PROBES nor worth recomputing by hand.
    homeProbesBeforeRestart = (await planetRow(homeId)).probes;

    // `restart_player` releases and respawns in one transaction; an empty body says it
    // committed. The tables are the assertion.
    expect(await callAsPlayer(leaver, "restart_player", [])).toBe("");

    // Everything the player held is gone, and the one planet they hold now is a home
    // that did not exist in their hands before: the restart never leaves them eliminated.
    const after = await holdingsOf(leaverId);
    expect(after).toEqual({
      planets: 1,
      suns: 0,
      swarms: 0,
      attackRelays: 0,
      upgradeRelays: 0,
    });
    const newHome = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${leaverId}'`);
    expect(Number(col(newHome[0], "planet_id", 0)), "the old home was kept").not.toBe(homeId);

    const player = await playerRow(leaverId);
    expect(player.eliminated).toBe(false);
    // The cached counts are a separate write from the ownership rows themselves, and a
    // voluntary restart used to leave planet_count frozen at its pre-restart value while
    // the planets were already neutral. That is the one place the two could disagree.
    expect(player.planetCount).toBe(1);
    expect(player.sunCount).toBe(0);
  });

  test("a released base goes neutral and clears its cell once empty", async () => {
    // An owned base at zero is dormant and stays; a NEUTRAL one at zero is removed, which
    // is what stops a departed player's empty bases holding cells forever. The raised base
    // was empty to begin with, so the next 30 s maintenance sweep takes it.
    test.setTimeout(120000);
    await expect
      .poll(async () => (await querySql(`SELECT base_id FROM base WHERE base_id = ${raisedBaseId}`)).length, {
        timeout: 90000,
      })
      .toBe(0);
  });

  test("a released planet keeps its cell and its garrison", async () => {
    const after = await planetRow(homeId);

    // The body stays where it was — releasing is not deleting — and it keeps the probes
    // that were on it, so the next owner has to fight for what's there rather than
    // finding an empty shell.
    expect(after.x).toBe(homeBefore.x);
    expect(after.y).toBe(homeBefore.y);
    expect(after.ownerKey).toBe(UNOWNED_KEY);
    expect(after.probes).toBe(homeProbesBeforeRestart);
  });

  test("an eliminated player cannot chat", async () => {
    // Elimination is no longer something a player can do to themselves (Restart respawns
    // in place), so it is written directly: the chat guard reads the flag, not how it got set.
    await execSql(`UPDATE player SET eliminated = true WHERE identity = x'${leaverId}'`);
    expect(await callAsPlayer(leaver, "send_chat_message", ["still here"])).toContain(
      "Eliminated players cannot chat",
    );
  });

  test("a released home no longer blocks a spawn", async ({ browser }) => {
    // The regression this exists for: a release left the ex-home counted as an occupied
    // home for spawn spacing, so the tile — and the clearance around it — was reserved for
    // a player who no longer held it. Over a round that walls off the ring.
    const newcomer = await (await browser.newContext()).newPage();
    try {
      await enterGame(newcomer, { freshIdentity: true });
      const newcomerId = await identityOf(newcomer);

      await expect
        .poll(async () => (await holdingsOf(newcomerId)).planets, { timeout: 15000 })
        .toBeGreaterThan(0);
    } finally {
      await newcomer.context().close();
    }
  });
});
