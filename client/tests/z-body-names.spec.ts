import { test, expect, type Page } from "./helpers/base-test";
import {
  ageGalaxy,
  callAsOwner,
  callAsPlayer,
  enterGame,
  enterGameVerified,
  execSql,
  focusPlayer,
  querySql,
  resetModuleState,
} from "./helpers/test-utils";
import { col } from "./helpers/db";
import { grantSunIn } from "./helpers/tech";
import { BLACK_HOLE_INSTABILITY_MS } from "../src/constants";

/**
 * Body names: an owner names a planet, sun, base or black hole; the name is unique across
 * the world ignoring case, survives a capture, and goes with the body.
 *
 * `z-` prefixed and resetting, because it hands suns and a black hole to test players and
 * destroys a galaxy at the end, the same reasons `z-gifting.spec.ts` gives.
 */

test.beforeAll(async () => { await resetModuleState(); });

type Kind = "planet" | "sun" | "base" | "black_hole";

/** A `NamedBody` argument as the HTTP call endpoint takes it: variants are camelCase. */
function named(kind: Kind, id: number) {
  return { [kind === "black_hole" ? "blackHole" : kind]: id };
}

/** The 56-bit `body_key` of a body, the same encoding as `NamedBody::key`. */
function bodyKey(kind: Kind, id: number): string {
  const tag = { planet: 0n, sun: 1n, base: 2n, black_hole: 3n }[kind];
  return ((tag << 56n) | BigInt(id)).toString();
}

async function nameOf(kind: Kind, id: number): Promise<string | null> {
  const rows = await querySql(`SELECT name FROM body_name WHERE body_key = ${bodyKey(kind, id)}`);
  return rows.length ? String(col(rows[0], "name", 0)) : null;
}

async function homePlanetOf(identity: string): Promise<{ planetId: number; galaxyId: number }> {
  const rows = await querySql(`SELECT planet_id, galaxy_id FROM planet WHERE owner_key = x'${identity}'`);
  expect(rows.length, "the player owns no planet").toBeGreaterThan(0);
  return { planetId: Number(col(rows[0], "planet_id", 0)), galaxyId: Number(col(rows[0], "galaxy_id", 1)) };
}

async function clickCentre(page: Page) {
  const box = (await page.locator("canvas").first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/** A name nobody else in the run has picked. */
function uniqueName(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}`;
}

test.describe("Body names", () => {
  test("an owner names their planet from the ring, and the name shows on the map and in Focus", async ({ page }) => {
    const me = await enterGameVerified(page);
    const { planetId } = await homePlanetOf(me);
    const name = uniqueName("Kepler");

    await clickCentre(page);
    await page.getByTestId("radial-rename").click({ timeout: 10000 });
    const input = page.getByTestId("rename-input");
    await input.fill(`  ${name}  `);
    await input.press("Enter");
    await expect(page.getByTestId("rename-dialog")).toHaveCount(0, { timeout: 10000 });
    await expect.poll(() => nameOf("planet", planetId)).toBe(name);

    // Drawn under the planet, and shown as a tooltip while the pointer is on it.
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __nameDraws?: { name: string }[] }).__nameDraws?.map((d) => d.name) ?? []))
      .toContain(name);
    const box = (await page.locator("canvas").first().boundingBox())!;
    await page.mouse.move(box.x + box.width / 2 + 2, box.y + box.height / 2 + 2);
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __hoverName?: string }).__hoverName))
      .toBe(name);

    // The ring's centre carries it the next time it opens.
    await clickCentre(page);
    await expect(page.getByTestId("radial-menu").getByText(name, { exact: true })).toBeVisible({ timeout: 10000 });
    await page.keyboard.press("Escape");

    await page.getByTestId("btn-focus").click();
    await expect(page.getByTestId("body-name").filter({ hasText: name })).toBeVisible({ timeout: 10000 });
  });

  test("the dialog refuses a name another body holds in any case", async ({ page, browser }) => {
    const taken = uniqueName("Vega");
    const other = await browser.newPage();
    try {
      const them = await enterGameVerified(other);
      const { planetId } = await homePlanetOf(them);
      expect(await callAsPlayer(other, "rename_body", [named("planet", planetId), taken])).toBe("");
    } finally {
      await other.close();
    }

    const me = await enterGameVerified(page);
    const { planetId } = await homePlanetOf(me);
    await clickCentre(page);
    await page.getByTestId("radial-rename").click({ timeout: 10000 });
    await page.getByTestId("rename-input").fill(taken.toUpperCase());
    await page.getByTestId("rename-save").click();
    await expect(page.getByTestId("rename-error")).toHaveText("That name is already taken", { timeout: 10000 });
    await expect(page.getByTestId("rename-dialog")).toBeVisible();
    expect(await nameOf("planet", planetId)).toBeNull();
  });

  test("a body may change the case of its own name, and a blank name clears it", async ({ page }) => {
    const me = await enterGameVerified(page);
    const { planetId } = await homePlanetOf(me);
    const name = uniqueName("altair");

    expect(await callAsPlayer(page, "rename_body", [named("planet", planetId), name])).toBe("");
    expect(await callAsPlayer(page, "rename_body", [named("planet", planetId), name.toUpperCase()])).toBe("");
    await expect.poll(() => nameOf("planet", planetId)).toBe(name.toUpperCase());

    expect(await callAsPlayer(page, "rename_body", [named("planet", planetId), "   "])).toBe("");
    await expect.poll(() => nameOf("planet", planetId)).toBeNull();
  });

  test("only the owner of a verified account may name a body", async ({ page, browser }) => {
    const me = await enterGameVerified(page);
    const { planetId: mine } = await homePlanetOf(me);

    const guest = await (await browser.newContext()).newPage();
    try {
      await enterGame(guest, { freshIdentity: true });
      // A guest's ring has no Rename entry, and the reducer refuses them before it looks
      // at whose body it is.
      await clickCentre(guest);
      await expect(guest.getByTestId("radial-menu")).toBeVisible({ timeout: 10000 });
      await expect(guest.getByTestId("radial-rename")).toHaveCount(0);
      expect(await callAsPlayer(guest, "rename_body", [named("planet", mine), uniqueName("Theft")])).toContain("Verify your email");
    } finally {
      await guest.context().close();
    }

    const other = await browser.newPage();
    try {
      await enterGameVerified(other);
      expect(await callAsPlayer(other, "rename_body", [named("planet", mine), uniqueName("Theft")])).toContain("don't own");
    } finally {
      await other.close();
    }
    expect(await nameOf("planet", mine)).toBeNull();

    // Too long is refused rather than cut.
    expect(await callAsPlayer(page, "rename_body", [named("planet", mine), "x".repeat(25)])).toContain("at most");
  });

  test("a captured sun keeps its name, and only its new owner can change it", async ({ page, browser }) => {
    const me = await enterGameVerified(page);
    const { galaxyId } = await homePlanetOf(me);
    const sun = await grantSunIn(me, galaxyId);
    const name = uniqueName("Rigel");
    expect(await callAsPlayer(page, "rename_body", [named("sun", sun.sunId), name])).toBe("");
    await expect.poll(() => nameOf("sun", sun.sunId)).toBe(name);

    const other = await browser.newPage();
    try {
      const them = await enterGameVerified(other);
      expect(await callAsOwner("grant_sun", [sun.sunId, them, 5])).toBe("");
      await expect.poll(async () => {
        const rows = await querySql(`SELECT owner_key FROM sun2 WHERE sun_id = ${sun.sunId}`);
        return String(col(rows[0], "owner_key", 0)).replace(/^0x/, "");
      }).toBe(them);
      expect(await nameOf("sun", sun.sunId)).toBe(name);

      expect(await callAsPlayer(page, "rename_body", [named("sun", sun.sunId), uniqueName("Back")])).toContain("don't own");
      const renamed = uniqueName("Deneb");
      expect(await callAsPlayer(other, "rename_body", [named("sun", sun.sunId), renamed])).toBe("");
      await expect.poll(() => nameOf("sun", sun.sunId)).toBe(renamed);
    } finally {
      await other.close();
    }
  });

  test("a black hole's name is its galaxy's name in the disk view, and goes when the galaxy does", async ({ page }) => {
    const me = await enterGameVerified(page);
    const { galaxyId } = await homePlanetOf(me);
    expect(await callAsOwner("grant_black_hole", [galaxyId, me, 1])).toBe("");
    const galaxyName = uniqueName("Andromeda");
    expect(await callAsPlayer(page, "rename_body", [named("black_hole", galaxyId), galaxyName])).toBe("");
    await expect.poll(() => nameOf("black_hole", galaxyId)).toBe(galaxyName);
    const sun = await grantSunIn(me, galaxyId);
    const sunName = uniqueName("Sirius");
    expect(await callAsPlayer(page, "rename_body", [named("sun", sun.sunId), sunName])).toBe("");

    await focusPlayer(page);
    await expect.poll(() => page.evaluate(() =>
      (window as unknown as { __nameDraws?: { name: string }[] }).__nameDraws?.map((d) => d.name) ?? [],
    )).toContain(galaxyName);
    await page.evaluate(() => {
      /* eslint-disable @typescript-eslint/no-explicit-any -- instrument the live SDK */
      const w = window as any;
      w.__nameScans = 0;
      for (const index of [w.__spacetimeDbConn.db.body_name.bodyKey, w.__spacetimeDbConn.db.black_hole.galaxyId]) {
        const find = index.find.bind(index);
        index.find = (id: bigint) => { w.__nameScans++; return find(id); };
      }
      // Cleared so the poll below waits for a frame drawn after the counters went in.
      w.__nameDraws = undefined;
      /* eslint-enable @typescript-eslint/no-explicit-any */
    });
    await expect.poll(() => page.evaluate(() =>
      (window as unknown as { __nameDraws?: { name: string }[] }).__nameDraws?.map((d) => d.name) ?? [],
    )).toContain(galaxyName);
    expect(await page.evaluate(() => (window as unknown as { __nameScans: number }).__nameScans)).toBe(0);

    // Out to the galaxy-disk view, the way black-hole-instability.spec.ts gets there.
    const box = (await page.locator("canvas").first().boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    const diskNames = () =>
      page.evaluate(() => (window as unknown as { __diskNames?: string[] }).__diskNames ?? []);
    let names: string[] = [];
    for (let i = 0; i < 70 && !names.includes(galaxyName); i++) {
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(30);
      names = await diskNames();
    }
    expect(names).toContain(galaxyName);
    expect(await page.evaluate(() => (window as unknown as { __nameScans: number }).__nameScans)).toBe(0);

    // An unstable black hole with an empty garrison destroys its galaxy, and every name in
    // it goes too.
    expect(await execSql(
      `UPDATE black_hole SET probe_count = 0, consumed_megaprobes = 0 WHERE galaxy_id = ${galaxyId}`,
    )).toBe(true);
    expect(await ageGalaxy(galaxyId, BLACK_HOLE_INSTABILITY_MS + 60_000)).toBe(true);
    await expect.poll(() => nameOf("black_hole", galaxyId), { timeout: 90_000 }).toBeNull();
    expect(await nameOf("sun", sun.sunId)).toBeNull();
  });
});
