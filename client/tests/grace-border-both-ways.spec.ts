import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGame, execSql, OPEN_GALAXY_SQL, querySql } from "./helpers/test-utils";
import { col, identityOf, UNOWNED_KEY } from "./helpers/db";
import { UNREACHABLE_LOSS_PCT } from "../src/constants";

/**
 * A galaxy in its grace period is closed in both directions: nothing launched from inside
 * it reaches anywhere outside it. The pure rule is pinned by the Rust and Vitest tests; this
 * covers that the launch and relay reducers apply it to the source side, for every kind of
 * target outside: another player, a neutral, and a base in deep space.
 */

const BORDER_ERR = "grace period";

async function home(page: Page): Promise<{ id: number; galaxy: number }> {
  const me = await identityOf(page);
  const rows = await querySql(`SELECT planet_id, galaxy_id FROM planet WHERE owner_key = x'${me}'`);
  expect(rows.length, "player owns no planet").toBeGreaterThan(0);
  return { id: Number(col(rows[0], "planet_id", 0)), galaxy: Number(col(rows[0], "galaxy_id", 1)) };
}

async function setGalaxy(planetId: number, galaxyId: number) {
  expect(await execSql(`UPDATE planet SET galaxy_id = ${galaxyId} WHERE planet_id = ${planetId}`)).toBe(true);
}

async function setToll(galaxyId: number, pct: number) {
  expect(await execSql(`UPDATE galaxy SET cross_loss_pct = ${pct} WHERE galaxy_id = ${galaxyId}`)).toBe(true);
}

test.describe.serial("A galaxy in its grace period is closed outward", () => {
  let a: Page;
  let b: Page;

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    a = await (await browser.newContext()).newPage();
    b = await (await browser.newContext()).newPage();
    for (const p of [a, b]) await enterGame(p);
  });

  test("nothing launched from it reaches outside; once open it does", async () => {
    const homeA = await home(a);
    const homeB = await home(b);
    expect(await execSql(`UPDATE planet SET probe_count = 5000 WHERE planet_id = ${homeA.id}`)).toBe(true);

    // A real open galaxy as the far side, so a refusal can only come from the source. The
    // world provisions it in the background, so a fresh database may not have it yet.
    const openSql = `${OPEN_GALAXY_SQL} AND galaxy_id != ${homeA.galaxy}`;
    await expect
      .poll(async () => (await querySql(openSql)).length, { message: "the world holds no open galaxy", timeout: 60_000 })
      .toBeGreaterThan(0);
    const [open] = await querySql(openSql);
    const openGalaxy = Number(col(open, "galaxy_id", 0));
    const openToll = Number(col(open, "cross_loss_pct", 1));

    const [g] = await querySql(`SELECT cross_loss_pct FROM galaxy WHERE galaxy_id = ${homeA.galaxy}`);
    const tollBefore = Number(col(g, "cross_loss_pct", 0));
    const [n] = await querySql(
      `SELECT planet_id, galaxy_id FROM planet WHERE owner_key = x'${UNOWNED_KEY}' AND galaxy_id != ${homeA.galaxy} LIMIT 1`,
    );
    const neutral = Number(col(n, "planet_id", 0));
    const neutralGalaxy = Number(col(n, "galaxy_id", 1));

    await setToll(homeA.galaxy, UNREACHABLE_LOSS_PCT);
    await setToll(openGalaxy, 0);
    let baseId: number | null = null;
    try {
      await setGalaxy(homeB.id, openGalaxy);
      await setGalaxy(neutral, openGalaxy);

      // Another player, a neutral and a relay: all refused at the source's border.
      expect(await callAsPlayer(a, "launch_swarm", [homeA.id, homeB.id, 500])).toContain(BORDER_ERR);
      expect(await callAsPlayer(a, "launch_swarm", [homeA.id, neutral, 500])).toContain(BORDER_ERR);
      expect(await callAsPlayer(a, "set_attack_automation", [homeA.id, homeB.id, 100_000])).toContain(BORDER_ERR);

      // Deep space is outside too.
      const at = { x: 820000 + Math.floor(Math.random() * 100000) * 6, y: 820000 };
      expect(await callAsPlayer(b, "raise_base", [at.x, at.y])).toBe("");
      const [base] = await querySql(`SELECT base_id FROM base WHERE position_x = ${at.x} AND position_y = ${at.y}`);
      baseId = Number(col(base, "base_id", 0));
      expect(await callAsPlayer(a, "launch_swarm_at_base", [homeA.id, baseId, 500]))
        .toContain(BORDER_ERR);

      // Inside the galaxy nothing changes.
      await setGalaxy(homeB.id, homeA.galaxy);
      expect(await callAsPlayer(a, "launch_swarm", [homeA.id, homeB.id, 10])).toBe("");

      // Once the border opens, the same launch out goes through.
      await setGalaxy(homeB.id, openGalaxy);
      await setToll(homeA.galaxy, 0);
      expect(await callAsPlayer(a, "launch_swarm", [homeA.id, homeB.id, 500])).toBe("");
    } finally {
      await setGalaxy(homeB.id, homeB.galaxy);
      await setGalaxy(neutral, neutralGalaxy);
      await setToll(homeA.galaxy, tollBefore);
      await setToll(openGalaxy, openToll);
      if (baseId !== null) expect(await execSql(`DELETE FROM base WHERE base_id = ${baseId}`)).toBe(true);
      expect(await execSql(`DELETE FROM swarm WHERE owner_id = x'${await identityOf(a)}'`)).toBe(true);
    }
  });
});
