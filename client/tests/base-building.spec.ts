import { test, expect, type Page } from "./helpers/base-test";
import { enterGame, callAsPlayer, focusPlayer, querySql, execSql } from "./helpers/test-utils";
import { col, hex, identityOf, querySqlAsOwner } from "./helpers/db";
import { SUPERPROBE_COST } from "../src/balance.generated";
import { baseUpgradeCost, GRID_UNIT } from "../src/constants";
import { baseReach } from "../src/baseModules";
import { freeCellNear, openSteps } from "./helpers/tech";

/**
 * Bases: the one body a player builds rather than finds.
 *
 * The shape under test: raising a cell is free and produces a base the raiser owns, at
 * level 1 and holding nothing. An empty base is DORMANT: it pays and projects nothing,
 * and it stays on its cell, level intact, until supplied, including after it runs dry.
 * Most of the assertions below exist because a plausible implementation gets one of those
 * wrong: despawning a base at zero as it used to, or letting the one-dormant slot stay
 * locked once the base is supplied.
 *
 * Capture of a dormant base by an ENEMY is not driven here: it needs a second player with
 * a planet beside the cell, which the world does not hand out. It is the ordinary
 * `resolve_combat` rule (anything beats a garrison of zero).
 *
 * Driven through the reducers rather than the canvas. The gesture that opens the
 * confirmation is one drag to an empty cell, which `game-interactions.spec.ts` already
 * covers the mechanics of; what is worth spending an e2e on here is the world state, and
 * that is only observable through SQL.
 */

/** Every base row, newest last. */
async function bases() {
  return await querySql(
    "SELECT base_id, owner_key, superprobes, level, position_x, position_y, raised_by FROM base",
  );
}

const baseId = (r: unknown) => Number(col(r, "base_id", 0));
const ownerKey = (r: unknown) => hex(col(r, "owner_key", 1));
const superprobes = (r: unknown) => Number(col(r, "superprobes", 2));
const level = (r: unknown) => Number(col(r, "level", 3));

/**
 * A cell far from any galaxy, so nothing generated can collide with it.
 *
 * Offset per run because the suite shares one world and never resets it: a fixed cell would
 * make a retry collide with the base its own first attempt left behind, and the failure
 * would read as "already on that cell" rather than whatever actually went wrong.
 */
const RUN_OFFSET = Math.floor(Math.random() * 100000) * 20;
function deepSpaceCell(n: number) {
  return { x: 900000 + RUN_OFFSET + n * 5, y: 900000 };
}

/**
 * Raise a base one cell from `page`'s home and supply it with `superprobes` from there,
 * returning its id. A real swarm, not SQL, because delivery to a dormant base is part of
 * what is under test.
 */
async function raiseAndSupply(page: Page, superprobesSent: number): Promise<{ id: number; home: number }> {
  const me = await identityOf(page);
  const home = await querySql(
    `SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = 0x${me}`,
  );
  expect(home.length, "player owns no planet").toBeGreaterThan(0);
  const hx = Number(col(home[0], "position_x", 1));
  const hy = Number(col(home[0], "position_y", 2));
  const cellX = await freeCellNear(hx, hy);

  expect(await callAsPlayer(page, "raise_base", [cellX, hy])).toBe("");
  await expect
    .poll(async () => (await bases()).filter((r) => Number(col(r, "position_x", 4)) === cellX).length, { timeout: 15000 })
    .toBe(1);
  const id = baseId((await bases()).find((r) => Number(col(r, "position_x", 4)) === cellX));

  const probes = superprobesSent * SUPERPROBE_COST;
  const planetId = await stockedHome(page, probes);
  expect(await callAsPlayer(page, "launch_swarm_at_base", [planetId, id, probes])).toBe("");
  await expect
    .poll(async () => {
      const row = (await bases()).find((r) => baseId(r) === id);
      return row ? superprobes(row) : -1;
    }, { timeout: 90000 })
    .toBeGreaterThan(0);
  return { id, home: planetId };
}

/** The caller's home planet, stocked with `probes` so it can pay for a capture. */
async function stockedHome(page: Page, probes: number) {
  const id = await identityOf(page);
  const rows = await querySql(
    `SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = 0x${id}`,
  );
  expect(rows.length, "player owns no planet").toBeGreaterThan(0);
  const planetId = Number(col(rows[0], "planet_id", 0));
  expect(
    await execSql(`UPDATE planet SET probe_count = ${probes} WHERE planet_id = ${planetId}`),
    "could not stock the home planet",
  ).toBe(true);
  return planetId;
}

test.describe("Bases", () => {
  test("raising puts a dormant base of the raiser's own on the cell", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const cell = deepSpaceCell(1);

    const before = (await bases()).length;
    expect(await callAsPlayer(page, "raise_base", [cell.x, cell.y])).toBe("");

    await expect
      .poll(async () => (await bases()).length, { timeout: 10000 })
      .toBe(before + 1);

    const row = (await bases()).find((r) => Number(col(r, "position_x", 4)) === cell.x);
    expect(row, "no base at the raised cell").toBeDefined();
    // Owned from birth and empty: free to raise, and nothing to pay out until supplied.
    expect(ownerKey(row)).toBe(me);
    expect(superprobes(row)).toBe(0);
    expect(level(row)).toBe(1);
    expect(hex(col(row, "raised_by", 6))).toBe(me);
  });

  test("a second raise is refused while the first is still empty", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    expect(await callAsPlayer(page, "raise_base", [deepSpaceCell(2).x, deepSpaceCell(2).y])).toBe("");

    const err = await callAsPlayer(page, "raise_base", [deepSpaceCell(3).x, deepSpaceCell(3).y]);
    expect(err).toContain("still empty");
  });

  test("the canvas shows the refusal, not silence, when a second raise is attempted", async ({ page }) => {
    // The reducer-level refusal above is the rule; this is the client actually telling the
    // player about it. `raiseBase`'s onConfirm used to fire the reducer and close the dialog
    // without looking at the result, so a refused second raise looked identical to a
    // successful one. Drives the real drag-drop-confirm gesture rather than `callAsPlayer`,
    // and reads the refusal back through `window.__flashText`, the canvas-text test hook
    // (`window.__diskLabels` is the existing example of the same pattern) since the flash is
    // drawn on the canvas and unreachable through a DOM selector.
    const pageErrors: string[] = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));

    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const home = await querySql(`SELECT position_x, position_y FROM planet WHERE owner_key = 0x${me}`);
    expect(home.length, "player owns no planet").toBeGreaterThan(0);
    const hx = Number(col(home[0], "position_x", 0));
    const hy = Number(col(home[0], "position_y", 1));

    await focusPlayer(page);
    const box = (await page.locator("canvas").boundingBox())!;
    const source = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    // Bounded by how far the drag can actually travel and stay on the canvas, unlike
    // `freeCellNear` elsewhere in this file: a cell offset turns into that many `GRID_UNIT`
    // screen pixels, and a drop outside the canvas element does not land on the map.
    const maxCellOffset = Math.max(1, Math.floor((box.width / 2 - 40) / GRID_UNIT));
    const nearbyFreeCell = async (fromX: number) => {
      for (let x = fromX + 1; x <= hx + maxCellOffset; x++) {
        const taken =
          (await querySql(`SELECT planet_id FROM planet WHERE position_x = ${x} AND position_y = ${hy}`)).length +
          (await querySql(`SELECT sun_id FROM sun2 WHERE position_x = ${x} AND position_y = ${hy}`)).length +
          (await querySql(`SELECT base_id FROM base WHERE position_x = ${x} AND position_y = ${hy}`)).length;
        if (taken === 0) return x;
      }
      throw new Error("no free cell within drag range of home");
    };
    const firstCellX = await nearbyFreeCell(hx);
    const secondCellX = await nearbyFreeCell(firstCellX);

    const raiseAt = async (cellX: number) => {
      await page.mouse.move(source.x, source.y);
      await page.mouse.down();
      // Several steps, not one jump: the drop needs to clear the click threshold or it
      // opens the source planet's own menu instead of dropping on the target cell.
      await page.mouse.move(source.x + (cellX - hx) * GRID_UNIT, source.y, { steps: 8 });
      await page.mouse.up();
      await page.getByRole("button", { name: "Raise", exact: true }).click();
    };

    await raiseAt(firstCellX);
    await expect
      .poll(async () => (await bases()).filter((r) => Number(col(r, "position_x", 4)) === firstCellX).length, { timeout: 15000 })
      .toBe(1);

    await raiseAt(secondCellX);
    await expect
      .poll(async () => page.evaluate(() => (window as unknown as { __flashText?: string }).__flashText), { timeout: 5000 })
      .toContain("still empty");
    // And it must not have landed: the refused raise creates no second base row.
    expect((await bases()).filter((r) => Number(col(r, "position_x", 4)) === secondCellX).length).toBe(0);

    expect(pageErrors, `unhandled rejection reached the page: ${pageErrors.join(", ")}`).toEqual([]);
  });

  test("raising is refused on a cell that is already taken", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const cell = deepSpaceCell(4);
    expect(await callAsPlayer(page, "raise_base", [cell.x, cell.y])).toBe("");
    // Same player, same cell: the cell guard has to fire before the one-at-a-time guard,
    // or the player is told the wrong thing about why their drop did nothing.
    const err = await callAsPlayer(page, "raise_base", [cell.x, cell.y]);
    expect(err).toContain("already on that cell");
  });

  test("raising is refused on a cell already holding a sun", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const [sun] = await querySql("SELECT position_x, position_y FROM sun2 LIMIT 1");
    const x = Number(col(sun, "position_x", 0));
    const y = Number(col(sun, "position_y", 1));
    const err = await callAsPlayer(page, "raise_base", [x, y]);
    expect(err).toContain("already on that cell");
  });

  test("raising is refused on a cell already holding a black hole", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const [galaxy] = await querySql("SELECT center_x, center_y FROM galaxy LIMIT 1");
    const x = Number(col(galaxy, "center_x", 0));
    const y = Number(col(galaxy, "center_y", 1));
    const err = await callAsPlayer(page, "raise_base", [x, y]);
    expect(err).toContain("already on that cell");
  });

  test("supplying a dormant base delivers the whole payload", async ({ page }) => {
    test.setTimeout(180000); // a swarm has to fly, which can outlast the default timeout
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const { id } = await raiseAndSupply(page, 500);

    const row = (await bases()).find((r) => baseId(r) === id);
    expect(ownerKey(row)).toBe(me);
    // The clock restarts on delivery, so the time it stood dormant is not charged; at most
    // a tick of upkeep can have run since.
    expect(superprobes(row)).toBeLessThanOrEqual(500);
    expect(superprobes(row)).toBeGreaterThanOrEqual(499);
    expect(level(row)).toBe(1);
  });

  test("upgrading spends the base's own super-probes", async ({ page }) => {
    test.setTimeout(180000); // supplies first, so it waits on a swarm too
    await enterGame(page, { freshIdentity: true });
    const { id } = await raiseAndSupply(page, 5000);

    expect(await callAsPlayer(page, "upgrade_base", [id])).toBe("");
    await expect
      .poll(async () => {
        const row = (await bases()).find((r) => baseId(r) === id);
        return row ? level(row) : 0;
      }, { timeout: 20000 })
      .toBe(2);

    // The first level costs 100 super-probes, taken from the base's own garrison. Upkeep
    // may have burned a little on top, so this is a ceiling rather than an equality.
    const row = (await bases()).find((r) => baseId(r) === id);
    expect(superprobes(row)).toBeLessThanOrEqual(5000 - baseUpgradeCost(1));
    expect(superprobes(row)).toBeGreaterThan(5000 - baseUpgradeCost(1) - 100);
  });

  test("a base that runs dry goes dormant and keeps its cell and level", async ({ page }) => {
    // Waits on two clocks: a full production interval has to elapse before the base owes
    // a tick at all, then the 30 s sweep has to come round. Measured at ~90 s, and the
    // suite-wide per-test timeout is 60 s, so it needs its own.
    test.setTimeout(300000);
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const cell = deepSpaceCell(6);
    expect(await callAsPlayer(page, "raise_base", [cell.x, cell.y])).toBe("");
    await expect.poll(async () => (await bases()).filter((r) => Number(col(r, "position_x", 4)) === cell.x).length, { timeout: 10000 }).toBe(1);
    const id = baseId((await bases()).find((r) => Number(col(r, "position_x", 4)) === cell.x));

    // One super-probe: the next sweep after a tick is owed burns it. Seeded over SQL, which
    // leaves the raise-time clock in place, so a tick comes due a minute after the raise.
    expect(await execSql(`UPDATE base SET superprobes = 1 WHERE base_id = ${id}`)).toBe(true);
    // Read the seed back. `execSql` reports the HTTP status, not the row count, so a WHERE
    // that matched nothing looks exactly like a successful write.
    expect(
      superprobes((await bases()).find((r) => baseId(r) === id)),
      "seeding the garrison matched no row",
    ).toBe(1);

    await expect
      .poll(async () => {
        const row = (await bases()).find((r) => baseId(r) === id);
        return row ? superprobes(row) : -1;
      }, { timeout: 180000 })
      .toBe(0);
    // Still there, still ours, still level 1: dormant, not despawned. -1 above would have
    // meant the row was gone, which is the old behaviour this replaces.
    const row = (await bases()).find((r) => baseId(r) === id);
    expect(ownerKey(row)).toBe(me);
    expect(level(row)).toBe(1);
  });

  test("a running base pays its owner without its row being rewritten", async ({ page }) => {
    // The traffic property. `base` is subscribed whole by every client, so the sweep must
    // pay a base that is still running without writing its row: the client counts the
    // garrison down from the row's anchor by itself. Waits on a production interval and a
    // sweep, like the run-dry test below.
    test.setTimeout(300000);
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const cell = deepSpaceCell(8);
    expect(await callAsPlayer(page, "raise_base", [cell.x, cell.y])).toBe("");
    await expect.poll(async () => (await bases()).filter((r) => Number(col(r, "position_x", 4)) === cell.x).length, { timeout: 10000 }).toBe(1);
    const id = baseId((await bases()).find((r) => Number(col(r, "position_x", 4)) === cell.x));
    // A new base pays nothing until something is built on its energy line, which opens
    // in the tech tree.
    await openSteps(page, me, { energy: 1 });
    expect(await callAsPlayer(page, "build_base_module", [id, 0]), "build a Refinery").toBe("");

    // Seeded over SQL, which keeps the raise-time clock, so a tick falls due a minute
    // after the raise and the garrison lasts far longer than this test.
    expect(await execSql(`UPDATE base SET superprobes = 1000 WHERE base_id = ${id}`)).toBe(true);
    const anchor = async () =>
      JSON.stringify(await querySql(`SELECT superprobes, last_update_tick FROM base WHERE base_id = ${id}`));
    const seeded = await anchor();
    expect(seeded, "seeding the garrison matched no row").toContain("1000");

    const energy = async () => {
      const rows = await querySqlAsOwner(`SELECT energy FROM player_private WHERE identity = 0x${me}`);
      return Number(col(rows[0], "energy", 0));
    };
    const before = await energy();
    await expect.poll(energy, { timeout: 180000 }).toBeGreaterThan(before);
    expect(await anchor(), "the sweep rewrote a running base's row").toBe(seeded);
  });

  test("supplying frees the raiser's slot", async ({ page }) => {
    test.setTimeout(180000); // supplies first, so it waits on a swarm too
    // The guard counts the caller's EMPTY bases, not every base they hold; counting the
    // latter would allow one base per player, ever.
    await enterGame(page, { freshIdentity: true });
    await raiseAndSupply(page, 100);

    const cell = deepSpaceCell(7);
    expect(await callAsPlayer(page, "raise_base", [cell.x, cell.y])).toBe("");
    await expect
      .poll(async () => (await bases()).filter((r) => Number(col(r, "position_x", 4)) === cell.x).length, { timeout: 15000 })
      .toBe(1);
  });

  test("a planet out of range of every base is unaffected: production and upgrade cost are unchanged", async ({ page }) => {
    // Bases have their own table, their own upkeep path, and no tech applies to a base
    // itself. That leaves exactly one way a base can reach a planet at all: a SUPPLIED base
    // grants the same tech gate a sun does, inside `baseRadius(level)` (see
    // z-tech-base-radius.spec.ts, which proves that half). This test is the other half: a
    // planet outside every base's radius must be untouched.
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const rows = await querySql(
      `SELECT planet_id, position_x, position_y, level, probe_count FROM planet WHERE owner_key = 0x${me}`,
    );
    expect(rows.length).toBeGreaterThan(0);
    const planetId = Number(col(rows[0], "planet_id", 0));
    const px = Number(col(rows[0], "position_x", 1));
    const py = Number(col(rows[0], "position_y", 2));

    // The premise, asserted rather than assumed: if a base happened to be in range, the
    // rest of this test would still pass trivially (a fresh identity's Terraforming is 0,
    // so the discount is 0% either way), which would make it pass for the wrong reason.
    // Bounded to a box around the planet (a base's widest possible radius is 12 grid units,
    // a Projector) rather than scanning the whole shared world's base table.
    const BOX = 20;
    const nearby = await querySql(
      `SELECT position_x, position_y, level, modules FROM base ` +
        `WHERE position_x >= ${px - BOX} AND position_x <= ${px + BOX} ` +
        `AND position_y >= ${py - BOX} AND position_y <= ${py + BOX}`,
    );
    for (const r of nearby) {
      const bx = Number(col(r, "position_x", 0));
      const by = Number(col(r, "position_y", 1));
      const lvl = Number(col(r, "level", 2));
      const modules = Number(col(r, "modules", 3));
      expect(
        Math.hypot(bx - px, by - py),
        "a base is in range; this planet is not a control",
      ).toBeGreaterThan(baseReach({ level: lvl, modules }));
    }

    expect(await execSql(`UPDATE planet SET probe_count = 100, level = 1 WHERE planet_id = ${planetId}`)).toBe(true);

    // 100 probes is exactly one level at level 1, and it must still buy exactly one.
    expect(await callAsPlayer(page, "upgrade_planet", [planetId])).toBe("");
    await expect
      .poll(async () => {
        const r = await querySql(`SELECT planet_id, level FROM planet WHERE planet_id = ${planetId}`);
        return r.length ? Number(col(r[0], "level", 1)) : 0;
      }, { timeout: 15000 })
      .toBe(2);
  });
  test("abandoning an empty base removes it and frees the raiser's slot", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const first = deepSpaceCell(20);
    expect(await callAsPlayer(page, "raise_base", [first.x, first.y])).toBe("");
    const row = (await bases()).find((r) => Number(col(r, "position_x", 4)) === first.x);
    expect(row, "no base at the raised cell").toBeDefined();

    expect(await callAsPlayer(page, "abandon_base", [baseId(row)])).toBe("");
    await expect
      .poll(async () => (await bases()).filter((r) => baseId(r) === baseId(row)).length, { timeout: 10000 })
      .toBe(0);

    // The slot the empty base held is free again at once, without supplying anything.
    const second = deepSpaceCell(21);
    expect(await callAsPlayer(page, "raise_base", [second.x, second.y])).toBe("");
  });

  test("only the owner can abandon a base", async ({ page, browser }) => {
    await enterGame(page, { freshIdentity: true });
    const cell = deepSpaceCell(22);
    expect(await callAsPlayer(page, "raise_base", [cell.x, cell.y])).toBe("");
    const row = (await bases()).find((r) => Number(col(r, "position_x", 4)) === cell.x);
    expect(row, "no base at the raised cell").toBeDefined();

    const other = await (await browser.newContext()).newPage();
    await enterGame(other, { freshIdentity: true });
    expect(await callAsPlayer(other, "abandon_base", [baseId(row)])).toContain("don't own");
    expect((await bases()).filter((r) => baseId(r) === baseId(row)).length).toBe(1);
    await other.context().close();
  });

  test("abandoning an empty base under attack hands it to the attacker", async ({ page, browser }) => {
    test.setTimeout(180000); // a swarm has to fly, which can outlast the default timeout
    // The exploit this guards: the owner empties a base an enemy swarm is flying at and
    // abandons it, and the removal used to delete the swarm along with the base.
    const attacker = await (await browser.newContext()).newPage();
    await enterGame(attacker, { freshIdentity: true });
    const them = await identityOf(attacker);
    const home = await querySql(`SELECT position_x, position_y FROM planet WHERE owner_key = 0x${them}`);
    const hx = Number(col(home[0], "position_x", 0));
    const hy = Number(col(home[0], "position_y", 1));

    // Even a one-cell flight takes far longer than the abandon call, which the in-flight
    // check below confirms rather than assumes.
    await enterGame(page, { freshIdentity: true });
    const cellX = await freeCellNear(hx, hy);
    expect(await callAsPlayer(page, "raise_base", [cellX, hy])).toBe("");
    await expect
      .poll(async () => (await bases()).filter((r) => Number(col(r, "position_x", 4)) === cellX).length, { timeout: 15000 })
      .toBe(1);
    const id = baseId((await bases()).find((r) => Number(col(r, "position_x", 4)) === cellX));

    const sent = 5;
    const planetId = await stockedHome(attacker, sent * SUPERPROBE_COST);
    expect(await callAsPlayer(attacker, "launch_swarm_at_base", [planetId, id, sent * SUPERPROBE_COST])).toBe("");
    expect(await callAsPlayer(page, "abandon_base", [id])).toBe("");

    // Abandoned before the swarm landed: the site stays, empty and owned by nobody.
    const inFlight = (await querySql(`SELECT swarm_id FROM swarm WHERE target_base_id = ${id}`)).length;
    expect(inFlight, "the swarm landed before the abandon, so this run tests nothing").toBeGreaterThan(0);
    const site = (await bases()).find((r) => baseId(r) === id);
    expect(site, "an abandoned base with a swarm inbound must stay on its cell").toBeDefined();
    expect(superprobes(site)).toBe(0);

    await expect
      .poll(async () => {
        const row = (await bases()).find((r) => baseId(r) === id);
        return row ? `${ownerKey(row)}:${superprobes(row)}` : "gone";
      }, { timeout: 90000 })
      .toBe(`${them}:${sent}`);
    await attacker.context().close();
  });

  test("a supplied base that is abandoned turns neutral instead of vanishing", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const { id } = await raiseAndSupply(page, 500);
    expect(await callAsPlayer(page, "abandon_base", [id])).toBe("");
    const row = (await bases()).find((r) => baseId(r) === id);
    expect(row, "a supplied base must stay on its cell until it drains").toBeDefined();
    expect(ownerKey(row)).not.toBe(me);
    expect(superprobes(row)).toBeGreaterThan(0);
  });

  test("the base ring menu offers Abandon, and confirming it removes the base", async ({ page }) => {
    await enterGame(page, { freshIdentity: true });
    const me = await identityOf(page);
    const home = await querySql(`SELECT position_x, position_y FROM planet WHERE owner_key = 0x${me}`);
    const hx = Number(col(home[0], "position_x", 0));
    const hy = Number(col(home[0], "position_y", 1));
    const cell = { x: await freeCellNear(hx, hy), y: hy };
    expect(await callAsPlayer(page, "raise_base", [cell.x, cell.y])).toBe("");
    const row = (await bases()).find(
      (r) => Number(col(r, "position_x", 4)) === cell.x && Number(col(r, "position_y", 5)) === cell.y,
    );
    expect(row, "no base at the raised cell").toBeDefined();

    await focusPlayer(page);
    await page.waitForTimeout(500);
    const box = (await page.locator("canvas").boundingBox())!;
    await page.mouse.click(
      box.x + box.width / 2 + (cell.x - hx) * GRID_UNIT,
      box.y + box.height / 2 + (cell.y - hy) * GRID_UNIT,
    );
    await page.getByTestId("radial-abandon").click();
    await page.getByRole("button", { name: "Abandon", exact: true }).click();

    await expect
      .poll(async () => (await bases()).filter((r) => baseId(r) === baseId(row)).length, { timeout: 10000 })
      .toBe(0);
  });
});
