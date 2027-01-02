import { test, expect, type Page } from "./helpers/base-test";
import { TECH_COUNT, TECH_ROOT } from "../src/techTree";
import { enterGame, callAsPlayer, execSql, querySql, runMigrations } from "./helpers/test-utils";
import { col, hex, identityOf, UNOWNED_KEY } from "./helpers/db";
import { upgradeCost, techStepCost, MAX_LEVEL, ANIMATION_COUNT, PARTICLE_EFFECT_COUNT } from "../src/constants";

/**
 * Reducer rejection paths, called over the HTTP endpoint as the browser's own identity.
 *
 * What this file reaches: the wiring between an argument list and the guard that refuses
 * it — arity, guard ORDER, and the exact message a player is shown. The pure predicates
 * behind those guards (cost curves, threshold ranges, payload floors) are covered far
 * more thoroughly by the Rust unit tests in lib.rs; re-testing them here would only be
 * slower. What is not covered there is that the reducer calls them at all, calls them in
 * the documented order, and hands back the string the client is written against.
 *
 * Guard order is load-bearing and easy to break silently. `set_color` checks the hue
 * range BEFORE it checks the account, so a guest sees "Hue must be 0–359" and not the
 * verification error; `launch_swarm` checks same-planet BEFORE ownership. Reordering
 * either is invisible to a unit test over the predicates and visible to every player.
 *
 * What it cannot reach: anything that has to survive a scheduled reducer. Every call
 * below either commits or rejects synchronously.
 *
 * Nothing here needs `resetModuleState`. The failing calls change nothing by definition,
 * and the one call that commits (a chat message) is what `chat.spec.ts` already does.
 */

/** The numbers a reducer quotes back have to come from somewhere; assert against these. */
const CHAT_MAX_LENGTH = 200;
const ATTACK_AUTOMATION_THRESHOLD_MIN = 100;

interface PlanetRow {
  id: number;
  level: number;
  probes: number;
}

/** A planet the player owns, and a neutral one to point it at. */
async function bodies(page: Page): Promise<{ home: PlanetRow; neutral: PlanetRow }> {
  const id = await identityOf(page);

  const mine = await querySql(
    `SELECT planet_id, level, probe_count FROM planet WHERE owner_key = x'${id}'`,
  );
  expect(mine.length, "the player owns no planet").toBeGreaterThan(0);

  // Any neutral body will do — none of these launches ever completes, so distance and
  // galaxy do not matter. Bounded because the galaxy holds tens of thousands of rows.
  const free = await querySql(
    `SELECT planet_id, level, probe_count FROM planet WHERE owner_key = x'${UNOWNED_KEY}' LIMIT 5`,
  );
  expect(free.length, "the galaxy has no neutral planet").toBeGreaterThan(0);

  const read = (row: unknown): PlanetRow => ({
    id: Number(col(row, "planet_id", 0)),
    level: Number(col(row, "level", 1)),
    probes: Number(col(row, "probe_count", 2)),
  });
  return { home: read(mine[0]), neutral: read(free[0]) };
}

async function galaxyOf(planetId: number): Promise<number> {
  const rows = await querySql(`SELECT galaxy_id FROM planet WHERE planet_id = ${planetId}`);
  expect(rows.length, `planet ${planetId} vanished`).toBe(1);
  return Number(col(rows[0], "galaxy_id", 0));
}

async function probesOn(planetId: number): Promise<number> {
  const rows = await querySql(`SELECT probe_count FROM planet WHERE planet_id = ${planetId}`);
  expect(rows.length, `planet ${planetId} vanished`).toBe(1);
  return Number(col(rows[0], "probe_count", 0));
}

test.describe("Launch guards", () => {
  test("a launch of nothing, or of more than the garrison, is refused and debits nothing", async ({ page }) => {
    await enterGame(page);
    const { home, neutral } = await bodies(page);

    expect(await callAsPlayer(page, "launch_swarm", [home.id, neutral.id, 0])).toContain(
      "Not enough probes",
    );
    // Production is lazy — `apply_production_with_interval` recomputes on read — so the
    // garrison the reducer compares against can be a probe or two above the stored value.
    // Overshooting by a whole level's worth of production clears that margin.
    expect(
      await callAsPlayer(page, "launch_swarm", [home.id, neutral.id, home.probes + 100_000]),
    ).toContain("Not enough probes");

    // The point of the test: a refused launch must not have paid for itself. A debit
    // before the guard would show up here and nowhere else.
    expect(await probesOn(home.id)).toBeGreaterThanOrEqual(home.probes);
  });

  test("a launch from a planet you do not own is refused", async ({ page }) => {
    await enterGame(page);
    const { home, neutral } = await bodies(page);

    expect(await callAsPlayer(page, "launch_swarm", [neutral.id, home.id, 1])).toContain(
      "You don't own the source planet",
    );
  });

  test("a planet cannot attack itself", async ({ page }) => {
    await enterGame(page);
    const { home } = await bodies(page);

    // Checked before ownership and before the garrison, so an owned planet is the
    // unambiguous subject: any other error here means the order moved.
    expect(await callAsPlayer(page, "launch_swarm", [home.id, home.id, 1])).toContain(
      "Cannot target the same planet",
    );
  });

  test("a target in a galaxy nothing crosses into is refused, and nothing is debited", async ({ page }) => {
    await enterGame(page);
    const { home, neutral } = await bodies(page);
    const before = await probesOn(home.id);

    // `border_toll` fails closed at 100 for a galaxy it cannot find a row for, so parking
    // the target in a galaxy id that has none reproduces the unreachable case without
    // waiting for a real galaxy to generate and then age past its grace period. What the
    // assertion is about is that the launch paths consult the toll at all and hand back
    // the one string written for it; what age the toll actually opens at is the Rust unit
    // tests' job.
    expect(await execSql(`UPDATE planet SET galaxy_id = 9999 WHERE planet_id = ${neutral.id}`))
      .toBe(true);
    try {
      const refusal = "still within its grace period";
      expect(await callAsPlayer(page, "launch_swarm", [home.id, neutral.id, 1]))
        .toContain(refusal);
      // The automation setter gates on the same toll, so a standing order cannot be
      // parked against a border its firings would never cross.
      expect(
        await callAsPlayer(page, "set_attack_automation", [
          home.id,
          neutral.id,
          ATTACK_AUTOMATION_THRESHOLD_MIN,
        ]),
      ).toContain(refusal);
      expect(await probesOn(home.id)).toBeGreaterThanOrEqual(before);
    } finally {
      // Put the planet back: the specs share one world, and a body stranded in a galaxy
      // that does not exist is invisible to every later spec that looks for a neutral.
      expect(
        await execSql(
          `UPDATE planet SET galaxy_id = ${await galaxyOf(home.id)} WHERE planet_id = ${neutral.id}`,
        ),
      ).toBe(true);
    }
  });
});

test.describe("Upgrade guards", () => {
  test("an upgrade you cannot afford quotes the cost and the garrison", async ({ page }) => {
    await enterGame(page);
    const { home } = await bodies(page);
    expect(home.level, "a fresh home should not start at max level").toBeLessThan(MAX_LEVEL);

    const err = await callAsPlayer(page, "upgrade_planet", [home.id]);

    // The cost is asserted against the client's mirror of the formula, so the two cannot
    // drift apart unnoticed; the garrison is matched loosely because production keeps
    // ticking underneath. A fresh home holds ten probes against a cost of a hundred.
    const cost = upgradeCost(home.level);
    const match = err.match(/Not enough probes\. Need (\d+) but have (\d+)/);
    expect(match, `unexpected upgrade error: ${err}`).not.toBeNull();
    expect(Number(match![1])).toBe(cost);
    expect(Number(match![2])).toBeLessThan(cost);
  });

  test("upgrading a planet you do not own is refused", async ({ page }) => {
    await enterGame(page);
    const { neutral } = await bodies(page);

    expect(await callAsPlayer(page, "upgrade_planet", [neutral.id])).toContain(
      "You don't own this planet",
    );
  });
});

test.describe("Automation guards", () => {
  test("a relay threshold below the floor is refused before anything else", async ({ page }) => {
    await enterGame(page);
    const { home, neutral } = await bodies(page);

    // A planet→planet relay keeps the non-tiered range, and the range check runs ahead of
    // the ownership check. Three reducers derive their own range from `relay_threshold_range`
    // for three different pairings; wiring one to the wrong LaunchKind lands here.
    const err = await callAsPlayer(page, "set_attack_automation", [home.id, neutral.id, 0]);
    expect(err).toContain(`Threshold must be between ${ATTACK_AUTOMATION_THRESHOLD_MIN} and`);
  });

  test("a planet's own level raises the floor past the flat minimum", async ({ page }) => {
    await enterGame(page);
    const { home, neutral } = await bodies(page);

    // The flat minimum alone would accept this; a max-level source is held to MAX_LEVEL
    // times it, so a level-1 planet's floor no longer applies once it has grown.
    expect(await execSql(`UPDATE planet SET level = ${MAX_LEVEL} WHERE planet_id = ${home.id}`)).toBe(true);
    const levelFloor = ATTACK_AUTOMATION_THRESHOLD_MIN * MAX_LEVEL;
    const stillRefused = await callAsPlayer(page, "set_attack_automation", [
      home.id, neutral.id, ATTACK_AUTOMATION_THRESHOLD_MIN,
    ]);
    expect(stillRefused).toContain(`Threshold must be between ${levelFloor} and`);
    expect(await callAsPlayer(page, "set_attack_automation", [home.id, neutral.id, levelFloor])).toBe("");
    await callAsPlayer(page, "clear_attack_automation", [home.id]);
  });

  test("clearing automation that was never set is refused", async ({ page }) => {
    await enterGame(page);
    const { home } = await bodies(page);

    expect(await callAsPlayer(page, "clear_attack_automation", [home.id])).toContain(
      "No attack automation for this planet",
    );
    expect(await callAsPlayer(page, "clear_upgrade_automation", [home.id])).toContain(
      "No upgrade automation for this planet",
    );
  });
});

test.describe("Chat guards", () => {
  test("a message of exactly the limit is accepted and one character more is not", async ({ page }) => {
    await enterGame(page);

    expect(await callAsPlayer(page, "send_chat_message", ["a".repeat(CHAT_MAX_LENGTH)])).toBe("");
    expect(
      await callAsPlayer(page, "send_chat_message", ["a".repeat(CHAT_MAX_LENGTH + 1)]),
    ).toContain(`Message too long (max ${CHAT_MAX_LENGTH} characters)`);
  });

  test("a message that is only whitespace is refused", async ({ page }) => {
    await enterGame(page);

    // The server trims before measuring, so a blank-looking message and an empty one are
    // the same case, and both must be refused rather than stored as an empty row.
    expect(await callAsPlayer(page, "send_chat_message", [""])).toContain(
      "Message cannot be empty",
    );
    expect(await callAsPlayer(page, "send_chat_message", ["   \n  "])).toContain(
      "Message cannot be empty",
    );
  });

  test("clan chat without a clan is refused", async ({ page }) => {
    await enterGame(page);

    expect(await callAsPlayer(page, "send_clan_chat_message", ["hello"])).toContain(
      "You are not in a clan",
    );
  });
});

test.describe("Account and cosmetics guards", () => {
  test("a guest cannot set a username", async ({ page }) => {
    await enterGame(page);

    expect(await callAsPlayer(page, "set_username", ["someone"])).toContain(
      "Must verify email before setting username",
    );
  });

  test("an out-of-range hue is refused before the account is looked at", async ({ page }) => {
    await enterGame(page);

    // A guest is unverified, so if the range check ever moves below `require_verified_player`
    // this returns the verification error instead and the assertion fails. That ordering is
    // the whole test. Note the EN DASH in the message — it is copied from lib.rs, not typed.
    expect(await callAsPlayer(page, "set_color", [360])).toContain("Hue must be 0–359");

    // A hue inside the range gets past it and lands on the account check, proving the two
    // guards are distinguishable and that the first one is not simply refusing everything.
    expect(await callAsPlayer(page, "set_color", [180])).toContain(
      "Verify your email to use premium features",
    );
  });

  test("an unknown skin is refused, and an unowned one cannot be equipped", async ({ page }) => {
    await enterGame(page);

    // Animation 0 is "None" and is not purchasable; anything at or above the count does
    // not exist. Both are rejected ahead of the credit check, so no balance is needed.
    expect(await callAsPlayer(page, "buy_skin", [0])).toContain("Unknown skin");
    expect(await callAsPlayer(page, "buy_skin", [ANIMATION_COUNT])).toContain("Unknown skin");
    expect(await callAsPlayer(page, "set_animation", [1])).toContain("Skin not owned");
  });

  test("an unknown particle effect is refused, and an unowned one cannot be equipped", async ({ page }) => {
    await enterGame(page);

    // Effect 0 is "None" and is not purchasable; anything at or above the count does not
    // exist. Both are rejected ahead of the credit check, so no balance is needed.
    expect(await callAsPlayer(page, "buy_particle_effect", [0])).toContain("Unknown particle effect");
    expect(await callAsPlayer(page, "buy_particle_effect", [PARTICLE_EFFECT_COUNT])).toContain(
      "Unknown particle effect",
    );
    expect(await callAsPlayer(page, "set_particle_effect", [1])).toContain("Particle effect not owned");
  });
});

test.describe("Tech guards", () => {
  test("an unknown tech type is refused", async ({ page }) => {
    await enterGame(page);

    // One past the last live id.
    expect(await callAsPlayer(page, "upgrade_player_tech", [TECH_COUNT])).toContain(
      "Invalid upgrade type",
    );
  });

  test("a player with no energy is quoted the price of the first step", async ({ page }) => {
    await enterGame(page);

    // Energy comes from suns on a sixty-second tick and a fresh spawn owns none, so this
    // player has zero and stays there for the length of the test.
    // The server prices tech at the curve its migration markers select, and
    // `global-setup.ts` never runs `migration_update`: until some spec has, a fresh
    // database still charges the oldest curve. Run it (a no-op once it has run) so the
    // server quotes the depth price the client mirrors.
    expect(await runMigrations()).toBe(true);
    // Construction, the root: the only tech no other tech gates.
    const err = await callAsPlayer(page, "upgrade_player_tech", [TECH_ROOT]);
    const match = err.match(/Not enough energy \(need (\d+), have (\d+)\)/);
    expect(match, `unexpected tech error: ${err}`).not.toBeNull();
    expect(Number(match![1])).toBe(techStepCost(TECH_ROOT, 0));
    expect(Number(match![2])).toBe(0);
  });

  test("a guest cannot re-spec, whatever they have spent", async ({ page }) => {
    await enterGame(page);

    // Re-spec is credit-priced, so the premium gate runs first. A guest never reaches
    // "No upgrades to reset" — if they do, the paid action lost its gate.
    expect(await callAsPlayer(page, "reset_player_tech", [])).toContain(
      "Verify your email to use premium features",
    );
    // The single-tech refund is priced the same way and gated the same way.
    expect(await callAsPlayer(page, "refund_player_tech", [0])).toContain(
      "Verify your email to use premium features",
    );
  });
});

test.describe("Argument parsing", () => {
  test("a malformed identity is rejected rather than parsed", async ({ page }) => {
    await enterGame(page);

    // `parse_identity` is the front door for every reducer that names another player by
    // hex. A lenient parse here would let a caller address a truncated or padded identity.
    expect(await callAsPlayer(page, "invite_to_clan", ["not-an-identity"])).toContain(
      "Invalid identity hex",
    );
    expect(await callAsPlayer(page, "invite_to_clan", ["abc123"])).toContain(
      "Invalid identity hex",
    );
  });
});

test.describe("Gifting disabled", () => {
  test("give_bodies is disabled", async ({ page }) => {
    await enterGame(page);
    const { home } = await bodies(page);
    const id = await identityOf(page);

    expect(await callAsPlayer(page, "give_bodies", [0, id, [home.id]])).toContain(
      "Gifting is currently disabled",
    );
  });
});

// Gifting is disabled (see `GIFTING_ENABLED` in client/src/gifting.ts and
// server/spacetimedb/src/command.rs), so `give_bodies` now rejects every call before
// reaching any of the validation this block pins. Re-enable when the flags flip back.
test.describe.skip("Give guards", () => {
  // `give_bodies(kind, to_hex, body_ids)`. The recipient guards abort the whole call,
  // where a bad body is skipped, so both halves need pinning: a widened recipient check
  // hands bodies to strangers, and an aborting body check turns a box-select containing
  // one neutral planet into a no-op.
  const PLANET = 0;
  const BASE = 3;

  test("an empty selection is refused", async ({ page }) => {
    await enterGame(page);
    const id = await identityOf(page);

    expect(await callAsPlayer(page, "give_bodies", [PLANET, id, []])).toContain(
      "No bodies selected",
    );
  });

  test("a selection over the batch cap is refused", async ({ page }) => {
    await enterGame(page);
    const id = await identityOf(page);

    const tooMany = Array.from({ length: 201 }, (_, i) => i + 1);
    expect(await callAsPlayer(page, "give_bodies", [PLANET, id, tooMany])).toContain(
      "Too many bodies in one call",
    );
  });

  test("an unknown body kind is refused", async ({ page }) => {
    await enterGame(page);
    const { home } = await bodies(page);
    const id = await identityOf(page);

    // Checked before the length cap and before the recipient: a kind the server does not
    // know means the client and the module disagree about the wire, and nothing after it
    // can be trusted.
    expect(await callAsPlayer(page, "give_bodies", [9, id, [home.id]])).toContain(
      "Unknown body kind",
    );
  });

  test("base is a known kind, so it fails on the recipient gate rather than the kind check", async ({ page }) => {
    await enterGame(page);
    const id = await identityOf(page);

    // Pins BASE into the `matches!` set in `give_bodies`: giving to yourself with a body id
    // that does not even exist still reaches the self check, proving the kind byte was
    // accepted rather than rejected as unknown.
    expect(await callAsPlayer(page, "give_bodies", [BASE, id, [1]])).toContain("already own");
  });

  test("a malformed recipient is rejected rather than parsed", async ({ page }) => {
    await enterGame(page);
    const { home } = await bodies(page);

    expect(
      await callAsPlayer(page, "give_bodies", [PLANET, "not-an-identity", [home.id]]),
    ).toContain("Invalid identity hex");
  });

  test("you cannot give a body to yourself, and nothing moves", async ({ page }) => {
    await enterGame(page);
    const { home } = await bodies(page);
    const id = await identityOf(page);

    // Load-bearing order: `are_allied` short-circuits a == b to true, so without the self
    // branch first this would pass the clanmate check.
    expect(await callAsPlayer(page, "give_bodies", [PLANET, id, [home.id]])).toContain(
      "already own",
    );

    const after = await querySql(`SELECT owner_key FROM planet WHERE planet_id = ${home.id}`);
    expect(hex(col(after[0], "owner_key", 0))).toBe(id);
  });

  test("you cannot give a body to someone who is not a clanmate", async ({ browser, page }) => {
    // The guard the whole feature rests on. A widened check here hands bodies to anyone
    // whose identity a caller can name, which is every player on the leaderboard.
    await enterGame(page);
    const { home } = await bodies(page);
    const mine = await identityOf(page);

    const other = await browser.newContext();
    const stranger = await other.newPage();
    await enterGame(stranger, { freshIdentity: true });
    const strangerId = await identityOf(stranger);
    expect(strangerId).not.toBe(mine);

    expect(await callAsPlayer(page, "give_bodies", [PLANET, strangerId, [home.id]])).toContain(
      "clanmate",
    );

    const after = await querySql(`SELECT owner_key FROM planet WHERE planet_id = ${home.id}`);
    expect(hex(col(after[0], "owner_key", 0))).toBe(mine);

    await other.close();
  });

  test("a body the caller does not own is skipped, not fatal", async ({ page }) => {
    await enterGame(page);
    const { neutral } = await bodies(page);
    const id = await identityOf(page);

    // Skip-don't-abort, the contract every bulk reducer in this module keeps. The call
    // still fails here — on the self check, which runs first — but a neutral planet in
    // the list must never be what decides that.
    const err = await callAsPlayer(page, "give_bodies", [PLANET, id, [neutral.id]]);
    expect(err).toContain("already own");

    const after = await querySql(
      `SELECT owner_key FROM planet WHERE planet_id = ${neutral.id}`,
    );
    expect(hex(col(after[0], "owner_key", 0))).toBe(UNOWNED_KEY);
  });

  test("a black hole the caller does not own cannot be given away", async ({ browser, page }) => {
    const BLACK_HOLE = 2;
    await enterGame(page);

    const other = await browser.newContext();
    const clanmate = await other.newPage();
    await enterGame(clanmate, { freshIdentity: true });
    const mateId = await identityOf(clanmate);

    // Not in a clan, so the recipient check refuses before the ownership check is
    // reached. That is the point: a stranger cannot probe which black holes exist by
    // reading back which id produces "you don't own this" rather than "not found".
    const galaxies = await querySql("SELECT galaxy_id FROM black_hole LIMIT 1");
    expect(galaxies.length, "the world has no black hole").toBeGreaterThan(0);
    const galaxyId = Number(col(galaxies[0], "galaxy_id", 0));

    expect(
      await callAsPlayer(page, "give_bodies", [BLACK_HOLE, mateId, [galaxyId]]),
    ).toContain("clanmate");

    const after = await querySql(
      `SELECT owner_id FROM black_hole WHERE galaxy_id = ${galaxyId}`,
    );
    expect(after.length).toBe(1);

    await other.close();
  });
});
