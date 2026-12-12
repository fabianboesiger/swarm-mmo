import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGame, execSql, querySql } from "./helpers/test-utils";
import { col, identityOf, UNOWNED_KEY } from "./helpers/db";
import { UNREACHABLE_LOSS_PCT } from "../src/constants";

/**
 * A player launching from a galaxy still inside its grace period may not attack another
 * player's body in a different galaxy. Inside the galaxy, in deep space and at neutral
 * bodies, nothing changes. The pure rule is pinned by the Rust and Vitest tests; this covers that the launch
 * and automation reducers consult it and hand back its message.
 *
 * Galaxy 9999 has no row, which is how the other galaxy is faked without generating one
 * (see the border test in reducer-guards.spec.ts).
 */

const SHIELD_ERR = "cannot attack players in other galaxies";
const OTHER_GALAXY = 9999;

async function home(page: Page): Promise<{ id: number; galaxy: number }> {
  const me = await identityOf(page);
  const rows = await querySql(`SELECT planet_id, galaxy_id FROM planet WHERE owner_key = x'${me}'`);
  expect(rows.length, "player owns no planet").toBeGreaterThan(0);
  return { id: Number(col(rows[0], "planet_id", 0)), galaxy: Number(col(rows[0], "galaxy_id", 1)) };
}

async function setGalaxy(planetId: number, galaxyId: number) {
  expect(await execSql(`UPDATE planet SET galaxy_id = ${galaxyId} WHERE planet_id = ${planetId}`)).toBe(true);
}

test.describe.serial("Attacks out of a shielded galaxy", () => {
  let a: Page;
  let b: Page;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    a = await (await browser.newContext()).newPage();
    b = await (await browser.newContext()).newPage();
    for (const p of [a, b]) await enterGame(p);
  });

  test("another player's body outside the galaxy is refused; neutrals and the own galaxy are not", async () => {
    const homeA = await home(a);
    const homeB = await home(b);
    expect(await execSql(`UPDATE planet SET probe_count = 1000 WHERE planet_id = ${homeA.id}`)).toBe(true);

    const [g] = await querySql(`SELECT cross_loss_pct FROM galaxy WHERE galaxy_id = ${homeA.galaxy}`);
    const tollBefore = Number(col(g, "cross_loss_pct", 0));
    const [n] = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${UNOWNED_KEY}' LIMIT 1`);
    const neutral = Number(col(n, "planet_id", 0));
    const [ng] = await querySql(`SELECT galaxy_id FROM planet WHERE planet_id = ${neutral}`);
    const neutralGalaxy = Number(col(ng, "galaxy_id", 0));

    expect(await execSql(`UPDATE galaxy SET cross_loss_pct = ${UNREACHABLE_LOSS_PCT} WHERE galaxy_id = ${homeA.galaxy}`)).toBe(true);
    try {
      // A home galaxy is normally still in grace already, so the write above rarely changes
      // anything; check nothing has lowered it before relying on it.
      const [now] = await querySql(`SELECT cross_loss_pct FROM galaxy WHERE galaxy_id = ${homeA.galaxy}`);
      expect(Number(col(now, "cross_loss_pct", 0))).toBe(UNREACHABLE_LOSS_PCT);

      // Another player, another galaxy: refused, by launch and by standing order.
      await setGalaxy(homeB.id, OTHER_GALAXY);
      expect(await callAsPlayer(a, "launch_swarm", [homeA.id, homeB.id, 10])).toContain(SHIELD_ERR);
      expect(await callAsPlayer(a, "set_attack_automation", [homeA.id, homeB.id, 100_000])).toContain(SHIELD_ERR);

      // A neutral in that galaxy is not covered by the rule. The launch still fails, on the
      // other galaxy's own closed border, which is a different refusal.
      await setGalaxy(neutral, OTHER_GALAXY);
      const neutralErr = await callAsPlayer(a, "launch_swarm", [homeA.id, neutral, 10]);
      expect(neutralErr).not.toContain(SHIELD_ERR);
      expect(neutralErr).toContain("border destroys everything");

      // Deep space is open: a base parked just outside to stage an invasion can be taken.
      const at = { x: 820000 + Math.floor(Math.random() * 100000) * 6, y: 820000 };
      expect(await callAsPlayer(b, "raise_base", [at.x, at.y])).toBe("");
      const [base] = await querySql(`SELECT base_id FROM base WHERE position_x = ${at.x} AND position_y = ${at.y}`);
      const baseErr = await callAsPlayer(a, "launch_swarm_at_base", [homeA.id, Number(col(base, "base_id", 0)), 10]);
      expect(baseErr).not.toContain(SHIELD_ERR);

      // The same player inside the shielded galaxy can be attacked.
      await setGalaxy(homeB.id, homeA.galaxy);
      expect(await callAsPlayer(a, "launch_swarm", [homeA.id, homeB.id, 10])).toBe("");
    } finally {
      await setGalaxy(homeB.id, homeB.galaxy);
      await setGalaxy(neutral, neutralGalaxy);
      expect(await execSql(`UPDATE galaxy SET cross_loss_pct = ${tollBefore} WHERE galaxy_id = ${homeA.galaxy}`)).toBe(true);
      expect(await execSql(`DELETE FROM swarm WHERE owner_id = x'${await identityOf(a)}'`)).toBe(true);
    }
  });
});
