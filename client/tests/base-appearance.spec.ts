/**
 * What a base looks like: module fittings and the slot gauge on the zoomed-in hull, and the
 * filled minimap marker with its Warp Gate ring.
 *
 * Read through two per-frame test hooks rather than sampled off the canvas, since a
 * fitting is a few pixels of stroke: `window.__baseDraws` (zoomed-in pass: lines drawn and
 * slot states) and `window.__mapBaseDraws` (zoomed-out pass: the dormant flag).
 */
import { test, expect, type Page } from "./helpers/base-test";
import { callAsOwner, callAsPlayer, enterGame, execSql, focusPlayer, querySql } from "./helpers/test-utils";
import { col, identityOf } from "./helpers/db";
import { canvasCentre, zoomOut } from "./helpers/canvas";
import { freeCellNear, planetsOf, openSteps } from "./helpers/tech";

type BaseDraw = { id: string; lines: string[]; slots: string[] | null };
type MapBaseDraw = { id: string; dormant: boolean };

const LINE = { energy: 0, radius: 1, launch: 2, defence: 3 } as const;

async function baseDraw(page: Page, id: number): Promise<BaseDraw | undefined> {
  return page.evaluate(
    (i) => (window as unknown as { __baseDraws?: BaseDraw[] }).__baseDraws?.find((b) => b.id === i),
    String(id),
  );
}

async function mapBaseDraw(page: Page, id: number): Promise<MapBaseDraw | undefined> {
  return page.evaluate(
    (i) => (window as unknown as { __mapBaseDraws?: MapBaseDraw[] }).__mapBaseDraws?.find((b) => b.id === i),
    String(id),
  );
}

test("a base shows its modules on the hull and reads as supplied on the minimap", async ({ page }) => {
  test.setTimeout(90_000);
  await enterGame(page, { freshIdentity: true });
  const me = await identityOf(page);
  const planetId = (await planetsOf(me))[0];
  const home = await querySql(`SELECT position_x, position_y FROM planet WHERE planet_id = ${planetId}`);
  const hx = Number(col(home[0], "position_x", 0));
  const hy = Number(col(home[0], "position_y", 1));

  const x = await freeCellNear(hx, hy);
  expect(await callAsPlayer(page, "raise_base", [x, hy])).toBe("");
  const rows = await querySql(`SELECT base_id FROM base WHERE position_x = ${x} AND position_y = ${hy}`);
  const id = Number(col(rows[0], "base_id", 0));

  // A fresh base has built nothing: bare hull, ten slots of which none is unlocked yet
  // past its level.
  await focusPlayer(page);
  await expect.poll(async () => (await baseDraw(page, id))?.lines, { timeout: 10000 }).toEqual([]);

  // Supplied, level 10, Reactor (3 slots) and Warp Gate (2 slots): 5 used, 5 free. Both
  // steps open in the tech tree first.
  await openSteps(page, me, { energy: 3, launch: 2 });
  expect(await callAsOwner("grant_base", [id, me, 5000])).toBe("");
  await execSql(`UPDATE base SET level = 10 WHERE base_id = ${id}`);
  for (let i = 0; i < 3; i++) expect(await callAsPlayer(page, "build_base_module", [id, LINE.energy])).toBe("");
  for (let i = 0; i < 2; i++) expect(await callAsPlayer(page, "build_base_module", [id, LINE.launch])).toBe("");

  await expect.poll(async () => (await baseDraw(page, id))?.lines, { timeout: 10000 }).toEqual(["energy", "launch"]);
  await expect.poll(async () => (await baseDraw(page, id))?.slots, { timeout: 10000 })
    .toEqual([...Array(5).fill("used"), ...Array(5).fill("free")]);

  // On the minimap: supplied, so a filled hexagon rather than a hollow one.
  await zoomOut(page, await canvasCentre(page), 0.1);
  await expect.poll(async () => (await mapBaseDraw(page, id))?.dormant, { timeout: 10000 }).toBe(false);
});
