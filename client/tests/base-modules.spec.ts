import { test, expect, type Page } from "./helpers/base-test";
import { ageGalaxy, callAsOwner, callAsPlayer, enterGame, enterGameVerified, focusPlayer, OPEN_GALAXY_SQL, querySql } from "./helpers/test-utils";
import { col, execSql, hex, identityOf, querySqlAsOwner, timestampMs } from "./helpers/db";
import { freeCellNear, grantSunIn } from "./helpers/tech";
import { GRID_UNIT } from "../src/constants";
import { LEGACY_MODULES, packFit, EMPTY_FIT } from "../src/baseModules";

/**
 * Base modules: slots, the four lines, the Build panel, Shipyard launches and Warp Gate
 * jumps. The arithmetic (slots, steps, energy, radius, the defence resolver, `jump_check`)
 * is pinned by pure tests on both sides; these drive the wiring on a live world.
 */

const RUN = Math.floor(Math.random() * 100000) * 40;
/** A deep-space cell no generated body can collide with, unique per run. */
const deep = (n: number) => ({ x: 810000 + RUN + n * 6, y: 810000 });

/** What a launch refused by a closed border says; the shield refusal shares "grace period". */
const BORDER_ERR = "border destroys everything";
/** What a launch refused by the outbound shield says. */
const SHIELD_ERR = "cannot attack players in other galaxies";

const LINE = { energy: 0, radius: 1, launch: 2, defence: 3 } as const;

async function baseRow(id: number) {
  const rows = await querySql(
    `SELECT base_id, owner_key, superprobes, level, modules FROM base WHERE base_id = ${id}`,
  );
  expect(rows.length, `base ${id} is gone`).toBe(1);
  return {
    owner: hex(col(rows[0], "owner_key", 1)),
    superprobes: Number(col(rows[0], "superprobes", 2)),
    level: Number(col(rows[0], "level", 3)),
    modules: Number(col(rows[0], "modules", 4)),
  };
}

/** Raise a base at `at` for `page`'s player and return its id. Dormant and empty. */
async function raise(page: Page, at: { x: number; y: number }): Promise<number> {
  expect(await callAsPlayer(page, "raise_base", [at.x, at.y]), "raise_base").toBe("");
  const rows = await querySql(`SELECT base_id FROM base WHERE position_x = ${at.x} AND position_y = ${at.y}`);
  expect(rows.length, "raise_base added no row").toBe(1);
  return Number(col(rows[0], "base_id", 0));
}

/**
 * A base of `page`'s player at `at`, at `level`, supplied with `garrison` super-probes and
 * the given steps built through the real reducer.
 */
async function builtBase(
  page: Page,
  at: { x: number; y: number },
  level: number,
  garrison: number,
  steps: Partial<Record<keyof typeof LINE, number>>,
): Promise<number> {
  const me = await identityOf(page);
  const id = await raise(page, at);
  expect(await callAsOwner("grant_base", [id, me, garrison]), "grant_base").toBe("");
  await execSql(`UPDATE base SET level = ${level} WHERE base_id = ${id}`);
  for (const [line, n] of Object.entries(steps)) {
    for (let i = 0; i < (n ?? 0); i++) {
      expect(
        await callAsPlayer(page, "build_base_module", [id, LINE[line as keyof typeof LINE]]),
        `build ${line} step ${i + 1}`,
      ).toBe("");
    }
  }
  return id;
}

async function home(page: Page) {
  const me = await identityOf(page);
  const rows = await querySql(
    `SELECT planet_id, position_x, position_y, galaxy_id FROM planet WHERE owner_key = 0x${me}`,
  );
  expect(rows.length, "player owns no planet").toBeGreaterThan(0);
  return {
    id: Number(col(rows[0], "planet_id", 0)),
    x: Number(col(rows[0], "position_x", 1)),
    y: Number(col(rows[0], "position_y", 2)),
    galaxyId: Number(col(rows[0], "galaxy_id", 3)),
  };
}

/** A free cell on the home row within reach of a click from the centred view. */
async function clickableCellNear(page: Page, hx: number, hy: number): Promise<number> {
  const box = (await page.locator("canvas").boundingBox())!;
  const max = Math.max(1, Math.floor((box.width / 2 - 40) / GRID_UNIT));
  for (let x = hx + 1; x <= hx + max; x++) {
    const taken =
      (await querySql(`SELECT planet_id FROM planet WHERE position_x = ${x} AND position_y = ${hy}`)).length +
      (await querySql(`SELECT sun_id FROM sun2 WHERE position_x = ${x} AND position_y = ${hy}`)).length +
      (await querySql(`SELECT base_id FROM base WHERE position_x = ${x} AND position_y = ${hy}`)).length +
      (await querySql(`SELECT meteorite_id FROM meteorite2 WHERE position_x = ${x} AND position_y = ${hy}`)).length;
    if (taken === 0) return x;
  }
  throw new Error("no free cell within click range of home");
}

/** Raise a base next to home, centre the view, and open its Build panel through the ring. */
async function openBuildPanel(page: Page, level = 1): Promise<{ id: number; cell: { x: number; y: number } }> {
  const h = await home(page);
  await focusPlayer(page);
  await page.waitForTimeout(500);
  const cellX = await clickableCellNear(page, h.x, h.y);
  const id = await raise(page, { x: cellX, y: h.y });
  if (level > 1) await execSql(`UPDATE base SET level = ${level} WHERE base_id = ${id}`);
  const box = (await page.locator("canvas").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2 + (cellX - h.x) * GRID_UNIT, box.y + box.height / 2);
  await page.getByTestId("radial-build").click({ timeout: 10000 });
  await expect(page.getByTestId("build-panel")).toBeVisible();
  return { id, cell: { x: cellX, y: h.y } };
}

async function confirmBuild(page: Page, line: keyof typeof LINE) {
  await page.getByTestId(`build-action-${line}`).click();
  await page.getByTestId("confirm-dialog").getByRole("button", { name: "Build", exact: true }).click();
}

async function allyPlayers(a: Page, b: Page) {
  const bId = await identityOf(b);
  const name = `Gate${Math.random().toString(36).slice(2, 8)}`;
  expect(await callAsPlayer(a, "create_clan", [name]), "create_clan").toBe("");
  expect(await callAsPlayer(a, "invite_to_clan", [bId]), "invite_to_clan").toBe("");
  const [invite] = await querySqlAsOwner(`SELECT invite_id FROM clan_invite2 WHERE to_player = x'${bId}'`);
  expect(invite, "no invite").toBeDefined();
  expect(await callAsPlayer(b, "accept_clan_invite", [Number(col(invite, "invite_id", 0))])).toBe("");
}

async function sunSwarmsOf(identity: string) {
  const rows = await querySql(
    `SELECT swarm_id, source_x, source_y, probe_count, target_black_hole FROM sun_swarm2 WHERE owner_id = x'${identity}'`,
  );
  return rows.map((r) => ({
    id: Number(col(r, "swarm_id", 0)),
    sourceX: Number(col(r, "source_x", 1)),
    sourceY: Number(col(r, "source_y", 2)),
    probes: Number(col(r, "probe_count", 3)),
    blackHole: Boolean(col(r, "target_black_hole", 4)),
  }));
}

test.describe("Base modules: the Build panel", () => {
  test("the ring item opens the panel, and a confirmed build lands", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const { id } = await openBuildPanel(page);

    for (const line of Object.keys(LINE)) {
      await expect(page.getByTestId(`build-row-${line}`)).toBeVisible();
    }
    const cells = page.getByTestId("build-slots").locator("[data-cell]");
    await expect(cells).toHaveCount(10);
    await expect(page.getByTestId("build-slots").locator("[data-cell=free]")).toHaveCount(1);

    await confirmBuild(page, "energy");
    await expect.poll(async () => (await baseRow(id)).modules, { timeout: 10000 })
      .toBe(packFit({ ...EMPTY_FIT, energy: 1 }));
    // The panel stays open and follows the subscription.
    await expect(page.getByTestId("build-panel")).toBeVisible();
    await expect(page.getByTestId("build-slots").locator("[data-cell=used]")).toHaveCount(1);
  });

  test("a line upgrades Refinery to Generator to Reactor, then shows Complete", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const { id } = await openBuildPanel(page, 10);
    for (const step of [1, 2, 3]) {
      await confirmBuild(page, "energy");
      await expect.poll(async () => (await baseRow(id)).modules, { timeout: 10000 })
        .toBe(packFit({ ...EMPTY_FIT, energy: step }));
    }
    await expect(page.getByTestId("build-action-energy")).toHaveText("Complete");
    await expect(page.getByTestId("build-action-energy")).toBeDisabled();
  });

  test("running out of slots disables the rest with a reason, and nothing can be removed", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    await openBuildPanel(page, 1);
    await confirmBuild(page, "radius");
    await expect(page.getByTestId("build-action-energy")).toBeDisabled({ timeout: 10000 });
    await expect(page.getByTestId("build-reason-energy")).toHaveText(
      "Needs 1 more slot, upgrade the base to level 2",
    );
    // The launch line asks for supply rather than slots only once slots are not the issue;
    // here slots are, so slots win.
    await expect(page.getByTestId("build-reason-launch")).toContainText("Needs 3 more slots");
    await expect(page.getByTestId("build-panel").getByRole("button", { name: /remove|downgrade/i })).toHaveCount(0);
  });

  test("the reducer refuses a complete line and a build that does not fit", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const id = await raise(page, deep(1));
    expect(await callAsPlayer(page, "build_base_module", [id, LINE.energy])).toBe("");
    expect(await callAsPlayer(page, "build_base_module", [id, LINE.energy])).toContain("more slot");
    await execSql(`UPDATE base SET level = 10 WHERE base_id = ${id}`);
    for (let i = 0; i < 2; i++) expect(await callAsPlayer(page, "build_base_module", [id, LINE.energy])).toBe("");
    expect(await callAsPlayer(page, "build_base_module", [id, LINE.energy])).toContain("complete");
    // A line that does not exist.
    expect(await callAsPlayer(page, "build_base_module", [id, 7])).toContain("Unknown");
  });
});

test.describe("Base modules: effects", () => {
  test("nothing on the energy line pays nothing; a legacy base pays until its first build", async ({ page }) => {
    test.setTimeout(420_000);
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const energy = async () => {
      const rows = await querySqlAsOwner(`SELECT energy FROM player_private WHERE identity = 0x${me}`);
      return Number(col(rows[0], "energy", 0));
    };
    const paidThrough = async (id: number) => {
      const rows = await querySqlAsOwner(`SELECT paid_through_ms FROM base_payout WHERE base_id = ${id}`);
      return rows.length ? Number(col(rows[0], "paid_through_ms", 0)) : 0;
    };

    // A supplied base with nothing built: the sweep runs its ticks and pays 0 for them.
    const empty = await raise(page, deep(2));
    expect(await callAsOwner("grant_base", [empty, me, 1000])).toBe("");
    const before = await energy();
    await expect.poll(() => paidThrough(empty), { timeout: 200_000 }).toBeGreaterThan(0);
    expect(await energy(), "an empty base paid energy").toBe(before);

    // The same kind of base on the legacy rules pays the per-level rate.
    const legacy = await raise(page, deep(3));
    expect(await callAsOwner("grant_base", [legacy, me, 1000])).toBe("");
    await execSql(`UPDATE base SET modules = ${LEGACY_MODULES} WHERE base_id = ${legacy}`);
    const legacyBefore = await energy();
    await expect.poll(energy, { timeout: 200_000 }).toBeGreaterThan(legacyBefore);

    // Its first build switches only that base, to an empty fit plus the one step.
    expect(await callAsPlayer(page, "build_base_module", [legacy, LINE.defence])).toContain("more slot");
    await execSql(`UPDATE base SET level = 2 WHERE base_id = ${legacy}`);
    expect(await callAsPlayer(page, "build_base_module", [legacy, LINE.defence])).toBe("");
    expect((await baseRow(legacy)).modules).toBe(packFit({ ...EMPTY_FIT, defence: 1 }));
    expect((await baseRow(empty)).modules).toBe(0);
  });

  test("the radius disc follows the radius line: Beacon 4, Array 8", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const h = await home(page);
    const cellX = await freeCellNear(h.x, h.y);
    const id = await raise(page, { x: cellX, y: h.y });
    expect(await callAsOwner("grant_base", [id, me, 10000])).toBe("");
    await execSql(`UPDATE base SET level = 3 WHERE base_id = ${id}`);
    await focusPlayer(page);
    const disc = async () =>
      page.evaluate((bid) => {
        const d = (window as unknown as { __baseDiscs?: { baseId: string; r: number }[] }).__baseDiscs ?? [];
        return d.find((x) => x.baseId === bid)?.r ?? 0;
      }, String(id));
    await expect.poll(disc, { timeout: 5000 }).toBe(0);
    expect(await callAsPlayer(page, "build_base_module", [id, LINE.radius])).toBe("");
    await expect.poll(disc, { timeout: 10000 }).toBe(4);
    expect(await callAsPlayer(page, "build_base_module", [id, LINE.radius])).toBe("");
    await expect.poll(disc, { timeout: 10000 }).toBe(8);
  });

  test("a Citadel holds against an attack a bare base would lose", async ({ browser }) => {
    test.setTimeout(240_000);
    const defender = await (await browser.newContext()).newPage();
    const attacker = await (await browser.newContext()).newPage();
    await enterGame(defender, { freshIdentity: true });
    await enterGame(attacker, { freshIdentity: true });
    const a = await home(attacker);
    const cellX = await freeCellNear(a.x, a.y);
    // 100 super-probes behind a Citadel count as 300.
    const id = await builtBase(defender, { x: cellX, y: a.y }, 5, 100, { defence: 2 });
    const me = await identityOf(defender);

    await execSql(`UPDATE planet SET probe_count = 25000 WHERE planet_id = ${a.id}`);
    expect(await callAsPlayer(attacker, "launch_swarm_at_base", [a.id, id, 25000])).toBe("");
    // 250 arrive against an effective 300: the base holds with (300 - 250) / 3 = 16 left,
    // less whatever upkeep the flight took.
    await expect.poll(async () => (await baseRow(id)).superprobes, { timeout: 180_000 }).toBeLessThan(40);
    const row = await baseRow(id);
    expect(row.owner).toBe(me);
    expect(row.superprobes).toBeGreaterThan(0);
  });
});

test.describe("Base modules: launches", () => {
  test("a Shipyard launches at a sun and at a black hole", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const h = await home(page);
    const sun = await grantSunIn(me, h.galaxyId, 5);
    const cellX = await freeCellNear(sun.x, sun.y);
    const id = await builtBase(page, { x: cellX, y: sun.y }, 3, 5000, { launch: 1 });

    expect(await callAsPlayer(page, "launch_base_swarm", [id, sun.sunId, 10, 0])).toBe("");
    expect(await callAsPlayer(page, "launch_base_swarm_at_black_hole", [id, h.galaxyId, 200, 0])).toBe("");
    const swarms = await sunSwarmsOf(me);
    const fromBase = swarms.filter((s) => s.sourceX === cellX && s.sourceY === sun.y);
    expect(fromBase.filter((s) => !s.blackHole).map((s) => s.probes)).toContain(10);
    expect(fromBase.some((s) => s.blackHole)).toBe(true);

    // A base without a Shipyard cannot launch.
    const bare = await raise(page, deep(4));
    expect(await callAsOwner("grant_base", [bare, me, 100])).toBe("");
    expect(await callAsPlayer(page, "launch_base_swarm", [bare, sun.sunId, 10, 0])).toContain("no Shipyard");
  });

  test("a selected Warp Gate opens the send dial on a click at another gate", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const h = await home(page);
    await focusPlayer(page);
    await page.waitForTimeout(500);
    const sourceX = await clickableCellNear(page, h.x, h.y);
    await builtBase(page, { x: sourceX, y: h.y }, 5, 5000, { launch: 2 });
    const targetX = await clickableCellNear(page, h.x, h.y);
    const target = await raise(page, { x: targetX, y: h.y });
    expect(await callAsOwner("grant_base", [target, me, 100])).toBe("");

    const box = (await page.locator("canvas").boundingBox())!;
    const screenX = (x: number) => box.x + box.width / 2 + (x - h.x) * GRID_UNIT;
    const screenY = box.y + box.height / 2;

    await page.mouse.click(screenX(sourceX), screenY);
    await page.getByTestId("radial-select").click({ timeout: 10000 });
    await expect(page.getByTestId("radial-menu")).toBeHidden();

    // A plain click, no drag: the selection is sent at the clicked gate.
    await page.mouse.click(screenX(targetX), screenY);
    await expect(page.getByTestId("dial-send")).toBeVisible({ timeout: 10000 });
    await expect(page.getByTestId("radial-menu")).toBeHidden();
  });

  test.describe("Warp Gate jumps", () => {
    let me: Page;
    let ally: Page;
    let myId: string;
    let myGate: number;
    let allyGate: number;
    let allyGateCell: { x: number; y: number };
    let sun: { sunId: number; x: number; y: number };
    let homeGalaxy: number;
    let homeToll: number;

    test.beforeAll(async ({ browser }) => {
      test.setTimeout(180_000);
      me = await (await browser.newContext()).newPage();
      ally = await (await browser.newContext()).newPage();
      await enterGameVerified(me);
      await enterGameVerified(ally);
      await allyPlayers(me, ally);
      myId = await identityOf(me);
      const h = await home(me);
      homeGalaxy = h.galaxyId;
      // My gate stands in deep space, so every jump into the home galaxy pays its border.
      // A fresh home galaxy is still in its grace period and closed; the tests that are not
      // about the toll run with the border open, and the toll tests set their own.
      const [g] = await querySql(`SELECT cross_loss_pct FROM galaxy WHERE galaxy_id = ${homeGalaxy}`);
      homeToll = Number(col(g, "cross_loss_pct", 0));
      await execSql(`UPDATE galaxy SET cross_loss_pct = 0 WHERE galaxy_id = ${homeGalaxy}`);
      sun = await grantSunIn(myId, h.galaxyId, 5);
      myGate = await builtBase(me, deep(10), 5, 5000, { launch: 2 });
      allyGateCell = { x: await freeCellNear(sun.x, sun.y), y: sun.y };
      allyGate = await builtBase(ally, allyGateCell, 5, 5000, { launch: 2 });
    });

    test("through an ally's gate to a sun: half leaves the ally's gate, the swarm is mine", async () => {
      const before = (await baseRow(allyGate)).superprobes;
      expect(await callAsPlayer(me, "launch_base_swarm", [myGate, sun.sunId, 100, allyGate])).toBe("");
      const jumped = (await sunSwarmsOf(myId)).filter(
        (s) => s.sourceX === allyGateCell.x && s.sourceY === allyGateCell.y,
      );
      expect(jumped.map((s) => s.probes)).toContain(50);
      expect((await baseRow(allyGate)).superprobes, "the ally's garrison moved").toBe(before);
    });

    test("jumping into an ally's gate reinforces it", async () => {
      const before = (await baseRow(allyGate)).superprobes;
      expect(await callAsPlayer(me, "jump_to_gate", [myGate, allyGate, 100])).toBe("");
      const after = await baseRow(allyGate);
      expect(after.owner).toBe(await identityOf(ally));
      // +50, less any upkeep the settle burned for time already elapsed.
      expect(after.superprobes - before).toBeGreaterThan(40);
      expect(after.superprobes - before).toBeLessThanOrEqual(50);
    });

    test.afterAll(async () => {
      await execSql(`UPDATE galaxy SET cross_loss_pct = ${homeToll} WHERE galaxy_id = ${homeGalaxy}`);
    });

    test("a jump pays the border toll into the exit gate's galaxy after the jump loss", async () => {
      await execSql(`UPDATE galaxy SET cross_loss_pct = 30 WHERE galaxy_id = ${homeGalaxy}`);
      try {
        const before = new Set((await sunSwarmsOf(myId)).map((s) => s.id));
        expect(await callAsPlayer(me, "launch_base_swarm", [myGate, sun.sunId, 1000, allyGate])).toBe("");
        const fresh = (await sunSwarmsOf(myId)).filter((s) => !before.has(s.id));
        // 1000 halves to 500 on the jump, and a 30% border keeps 350.
        expect(fresh.map((s) => s.probes)).toEqual([350]);
      } finally {
        await execSql(`UPDATE galaxy SET cross_loss_pct = 0 WHERE galaxy_id = ${homeGalaxy}`);
      }
    });

    test("a galaxy in its grace period cannot be jumped into", async () => {
      await execSql(`UPDATE galaxy SET cross_loss_pct = 100 WHERE galaxy_id = ${homeGalaxy}`);
      try {
        const garrison = (await baseRow(allyGate)).superprobes;
        expect(await callAsPlayer(me, "launch_base_swarm", [myGate, sun.sunId, 1000, allyGate]))
          .toContain(BORDER_ERR);
        expect(await callAsPlayer(me, "jump_to_gate", [myGate, allyGate, 1000])).toContain(BORDER_ERR);
        expect((await baseRow(allyGate)).superprobes, "something landed").toBeLessThanOrEqual(garrison);
      } finally {
        await execSql(`UPDATE galaxy SET cross_loss_pct = 0 WHERE galaxy_id = ${homeGalaxy}`);
      }
    });

    test("a shielded galaxy cannot attack out through an ally's gate, only through its own", async ({ browser }) => {
      test.setTimeout(120_000);
      const enemy = await (await browser.newContext()).newPage();
      await enterGame(enemy);
      const [open] = await querySql(`${OPEN_GALAXY_SQL} AND galaxy_id != ${homeGalaxy}`);
      expect(open, "the world holds no open galaxy").toBeDefined();
      const target = await grantSunIn(await identityOf(enemy), Number(col(open, "galaxy_id", 0)), 5, true);
      // A gate of mine native to the home galaxy, and an ally's exit gate out in deep space.
      const inside = await builtBase(me, { x: await freeCellNear(sun.x, sun.y + 6), y: sun.y + 6 }, 5, 5000, { launch: 2 });
      const allyOutside = await builtBase(ally, deep(30), 5, 5000, { launch: 2 });
      await execSql(`UPDATE galaxy SET cross_loss_pct = 100 WHERE galaxy_id = ${homeGalaxy}`);
      try {
        expect(await callAsPlayer(me, "launch_base_swarm", [inside, target.sunId, 100, 0]))
          .toContain(SHIELD_ERR);
        expect(await callAsPlayer(me, "launch_base_swarm", [inside, target.sunId, 100, allyOutside]))
          .toContain(SHIELD_ERR);
        // My own gate out in deep space is a beachhead of mine: the shield does not apply.
        expect(await callAsPlayer(me, "launch_base_swarm", [inside, target.sunId, 100, myGate]))
          .not.toContain(SHIELD_ERR);
      } finally {
        await execSql(`UPDATE galaxy SET cross_loss_pct = 0 WHERE galaxy_id = ${homeGalaxy}`);
        await enemy.context().close();
      }
    });

    test("a dormant gate cannot be used as an exit", async () => {
      await execSql(`UPDATE base SET superprobes = 0 WHERE base_id = ${allyGate}`);
      expect(await callAsPlayer(me, "launch_base_swarm", [myGate, sun.sunId, 100, allyGate]))
        .toContain("not supplied");
      expect(await callAsPlayer(me, "jump_to_gate", [myGate, allyGate, 100])).toContain("not supplied");
    });
  });
});

test.describe("Bases and a galaxy's grace period", () => {
  test("only a player with a planet in a galaxy still in grace can raise a base there", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const h = await home(page);
    const galaxies = await querySql("SELECT galaxy_id, center_x, center_y, cross_loss_pct FROM galaxy WHERE ready = true");
    const mine = new Set(
      (await querySql(`SELECT galaxy_id FROM planet WHERE owner_key = 0x${me}`)).map((r) => Number(col(r, "galaxy_id", 0))),
    );
    const foreign = galaxies.find((g) => !mine.has(Number(col(g, "galaxy_id", 0))));
    expect(foreign, "the world holds no galaxy without this player's planets").toBeDefined();
    const foreignId = Number(col(foreign, "galaxy_id", 0));
    const foreignToll = Number(col(foreign, "cross_loss_pct", 3));
    const homeToll = Number(col((await querySql(`SELECT cross_loss_pct FROM galaxy WHERE galaxy_id = ${h.galaxyId}`))[0], "cross_loss_pct", 0));
    await execSql(`UPDATE galaxy SET cross_loss_pct = 100 WHERE galaxy_id = ${foreignId}`);
    await execSql(`UPDATE galaxy SET cross_loss_pct = 100 WHERE galaxy_id = ${h.galaxyId}`);
    try {
      const cy = Number(col(foreign, "center_y", 2));
      const cellX = await freeCellNear(Number(col(foreign, "center_x", 1)), cy);
      expect(await callAsPlayer(page, "raise_base", [cellX, cy])).toContain("grace period");
      expect(await querySql(`SELECT base_id FROM base WHERE position_x = ${cellX} AND position_y = ${cy}`)).toHaveLength(0);

      // At home the same closed border is no obstacle.
      await raise(page, { x: await freeCellNear(h.x, h.y), y: h.y });
    } finally {
      await execSql(`UPDATE galaxy SET cross_loss_pct = ${foreignToll} WHERE galaxy_id = ${foreignId}`);
      await execSql(`UPDATE galaxy SET cross_loss_pct = ${homeToll} WHERE galaxy_id = ${h.galaxyId}`);
    }
  });

  test("a base standing where a galaxy later formed cannot launch into it during grace", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const h = await home(page);
    const [g] = await querySql(`SELECT created_at, cross_loss_pct, center_x FROM galaxy WHERE galaxy_id = ${h.galaxyId}`);
    const createdAtMs = timestampMs(col(g, "created_at", 0));
    const homeToll = Number(col(g, "cross_loss_pct", 1));
    const centreX = Number(col(g, "center_x", 2));
    const sun = await grantSunIn(me, h.galaxyId, 5, true);
    // The sun can sit on the rim, so the base goes on the side of it facing the centre,
    // where the free cell `freeCellNear` finds is still inside the disk.
    const cellX = await freeCellNear(sun.x > centreX ? sun.x - 41 : sun.x, sun.y);
    const id = await builtBase(page, { x: cellX, y: sun.y }, 3, 5000, { launch: 1 });
    await execSql(`UPDATE galaxy SET cross_loss_pct = 100 WHERE galaxy_id = ${h.galaxyId}`);
    try {
      // Raised inside the galaxy: it belongs to it and launches at its sun toll-free.
      expect(await callAsPlayer(page, "launch_base_swarm", [id, sun.sunId, 10, 0])).toBe("");

      // Re-date the galaxy to now, so the base predates it, as if the disk had been
      // generated around a base standing in the void.
      expect(await ageGalaxy(h.galaxyId, 0)).toBe(true);
      expect(await callAsPlayer(page, "launch_base_swarm", [id, sun.sunId, 10, 0])).toContain(BORDER_ERR);
      expect(await callAsPlayer(page, "launch_base_swarm_at_black_hole", [id, h.galaxyId, 200, 0])).toContain(BORDER_ERR);
    } finally {
      expect(await ageGalaxy(h.galaxyId, Math.max(0, Date.now() - createdAtMs))).toBe(true);
      await execSql(`UPDATE galaxy SET cross_loss_pct = ${homeToll} WHERE galaxy_id = ${h.galaxyId}`);
    }
  });
});
