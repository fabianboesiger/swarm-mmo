import { test, expect } from "./helpers/base-test";
import {
  enterGame,
  ageGalaxy,
  runMigrations,
  getServiceToken,
  waitForSpawnableWorld,
  SPAWNABLE_GALAXY_SQL,
} from "./helpers/test-utils";
import {
  BLACK_HOLE_INSTABILITY_MS,
  GALAXY_GRACE_PERIOD_MS,
  BORDER_TOLL_OPEN_DAYS,
  megaprobesConsumedBy,
} from "../src/constants";
import { querySqlAsOwner } from "./helpers/db";

const TEST_SPACETIMEDB_PORT = 3001;
const TEST_DB_NAME = "swarm-mmo-test";
const DAY_MS = 24 * 60 * 60 * 1000;
/** The maintenance loop's period, so a poll knows how long a tick can take to land. */
const MAINTENANCE_MS = 30_000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SQL rows are dynamically shaped
async function querySql(sql: string): Promise<any[]> {
  const res = await fetch(
    `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/sql`,
    { method: "POST", headers: { "Content-Type": "text/plain" }, body: sql },
  );
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) && data.length > 0 && Array.isArray(data[0].rows) ? data[0].rows : [];
}

/** A write through the same endpoint; the owner token is what authorizes it. */
async function execSql(sql: string): Promise<boolean> {
  const res = await fetch(
    `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/${TEST_DB_NAME}/sql`,
    {
      method: "POST",
      headers: { "Content-Type": "text/plain", Authorization: `Bearer ${getServiceToken()}` },
      body: sql,
    },
  );
  return res.ok;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SQL rows are dynamically shaped
function col(row: any, index: number) {
  return Array.isArray(row) ? row[index] : row;
}

/** Milliseconds for a SATS `Timestamp`, which the SQL endpoint returns as `[micros]`. */
function timestampMs(v: unknown): number {
  return Number(Array.isArray(v) ? v[0] : v) / 1000;
}

/** Poll until `check` passes or the budget runs out. Consumption is driven by a scheduled
 *  reducer on a 30 s period, so nothing here lands at an exact moment. */
async function waitFor<T>(
  fn: () => Promise<T>,
  check: (v: T) => boolean,
  timeoutMs = 2.5 * MAINTENANCE_MS,
): Promise<T> {
  const start = Date.now();
  let last = await fn();
  while (!check(last) && Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 500));
    last = await fn();
  }
  return last;
}

/**
 * A ready galaxy to experiment on, and its black hole's starting state.
 *
 * Deliberately a shielded one. The world also keeps a galaxy created with no shield so there
 * is always somewhere to attack, and the toll assertions below would pass against that one
 * for the wrong reason: it reads 0 from birth, so a test that ages it and then checks the
 * toll has fallen proves nothing.
 */
async function readyGalaxy(): Promise<number> {
  const rows = await waitFor(
    () => querySql(SPAWNABLE_GALAXY_SQL),
    (r) => r.length > 0,
  );
  expect(rows.length, "no shielded galaxy ever became ready").toBeGreaterThan(0);
  return Number(col(rows[0], 0));
}

async function blackHole(galaxyId: number) {
  const rows = await querySql(
    `SELECT probe_count, consumed_megaprobes FROM black_hole WHERE galaxy_id = ${galaxyId}`,
  );
  if (rows.length === 0) return null;
  return {
    probeCount: Number(col(rows[0], 0)),
    consumedMegaprobes: Number(col(rows[0], 1)),
  };
}

// What this file reaches, and what it leaves to the Rust tests.
//
// The curve itself — the rate, the cumulative, the countdown — is pure and pinned by
// server/spacetimedb/src/tests.rs and by src/blackHoleInstability.parity.test.ts. What only
// an end-to-end run can show is the part that needs a live scheduler and a live world: that
// the maintenance tick really does subtract from a garrison, that an empty one really does
// take its galaxy, that NOBODY IS PAID when it does, and that the migration dates the
// galaxies that predate `created_at` instead of destroying them.
//
// Timers are compressed with the service-only `age_galaxy` reducer, the way meteorites.spec
// compresses an hour into two seconds.
//
// Every test here ages a galaxy past its grace period, which retires it as a spawn target:
// only a galaxy whose border still refuses everything accepts new players. The next test to
// call `enterGame` therefore has to wait for the maintenance tick to provision a replacement
// and for it to finish generating, which is why the whole file waits for a spawnable world up
// front and runs on a longer budget than the suite default. Without both, the first test to
// enter after an ageing one spends `enterGame`'s retry budget and times out.
test.describe("Unstable black holes", () => {
  test.beforeEach(async () => {
    test.setTimeout(150_000);
    await waitForSpawnableWorld();
  });

  test("the instability clock starts only after the border toll is gone", async ({ page }) => {
    // A rule the whole display rests on: the label shows the toll, then the wait for
    // instability. If instability arrived first, one spot would have two things to say.
    expect(BLACK_HOLE_INSTABILITY_MS).toBeGreaterThan(BORDER_TOLL_OPEN_DAYS * DAY_MS);
    expect(BLACK_HOLE_INSTABILITY_MS).toBeGreaterThan(GALAXY_GRACE_PERIOD_MS);

    await enterGame(page);
    const galaxyId = await readyGalaxy();

    // Aged to a hair past a zero toll: open to everyone, not yet eating itself.
    expect(await ageGalaxy(galaxyId, BORDER_TOLL_OPEN_DAYS * DAY_MS + MAINTENANCE_MS)).toBe(true);
    const toll = await querySql(
      `SELECT cross_loss_pct FROM galaxy WHERE galaxy_id = ${galaxyId}`,
    );
    expect(Number(col(toll[0], 0))).toBe(0);

    // Still stable, so nothing has been eaten and the galaxy is still there.
    const bh = await waitFor(
      () => blackHole(galaxyId),
      () => true,
      MAINTENANCE_MS * 1.5,
    );
    expect(bh, "the galaxy was destroyed before it turned unstable").not.toBeNull();
    expect(bh!.consumedMegaprobes).toBe(0);
  });

  test("the border opens the moment the grace countdown ends", async () => {
    // The countdown on the black hole reads the grace period; the border reads the toll. A
    // minute past grace the two must agree, or the label sits on "1m" while the galaxy is
    // still closed. Truncating the decay held it at 100 for a tenth of a day.
    const galaxyId = await readyGalaxy();
    expect(await ageGalaxy(galaxyId, GALAXY_GRACE_PERIOD_MS + 60_000)).toBe(true);
    const toll = await querySql(
      `SELECT cross_loss_pct FROM galaxy WHERE galaxy_id = ${galaxyId}`,
    );
    expect(Number(col(toll[0], 0)), "the galaxy is still closed after its grace period").toBe(99);
  });

  test("an unstable black hole eats its own garrison", async ({ page }) => {
    await enterGame(page);
    const galaxyId = await readyGalaxy();

    // A garrison worth several days at the starting rate, so the tick has something to take
    // and the galaxy does not vanish mid-assertion. Seeded by SQL because there is no
    // reducer that grants megaprobes, the same way meteorites.spec parks planets by SQL.
    expect(await execSql(
      `UPDATE black_hole SET probe_count = 500, consumed_megaprobes = 0 WHERE galaxy_id = ${galaxyId}`,
    )).toBe(true);
    // Six days unstable: the rate has doubled six times, so a tick's worth is visible
    // immediately rather than after a day of waiting.
    const unstableFor = 6 * DAY_MS;
    expect(await ageGalaxy(galaxyId, BLACK_HOLE_INSTABILITY_MS + unstableFor)).toBe(true);

    const after = await waitFor(
      () => blackHole(galaxyId),
      (bh) => bh === null || bh.consumedMegaprobes > 0,
    );
    expect(after, "the galaxy collapsed with 500 megaprobes still on it").not.toBeNull();
    // What the curve says it owes by then, which is what the tick should have applied.
    expect(after!.consumedMegaprobes).toBe(megaprobesConsumedBy(unstableFor));
    expect(after!.probeCount).toBe(500 - megaprobesConsumedBy(unstableFor));
  });

  test("an ungarrisoned black hole takes its galaxy, and pays nobody", async ({ page }) => {
    await enterGame(page);
    const galaxyId = await readyGalaxy();

    // More than one galaxy, so destroying this one leaves a world behind and the run stays
    // usable. Reliably true now rather than incidentally: the world keeps a shielded galaxy
    // for spawns and a free open one to attack, so there are always at least two.
    const before = await querySql("SELECT galaxy_id FROM galaxy");
    // Everyone's prestige and credits before, so "nobody was paid" is a measurement rather
    // than a claim. This is the assertion that separates instability from a real collapse.
    const prestigeBefore = await querySql("SELECT collapse_count FROM player");
    const creditsBefore = await querySqlAsOwner("SELECT credits FROM player_private");
    const totalPrestige = (rows: unknown[]) =>
      rows.reduce((sum, r) => sum + Number(col(r, 0)), 0);

    expect(await execSql(
      `UPDATE black_hole SET probe_count = 0, consumed_megaprobes = 0 WHERE galaxy_id = ${galaxyId}`,
    )).toBe(true);
    expect(await ageGalaxy(galaxyId, BLACK_HOLE_INSTABILITY_MS + 60_000)).toBe(true);

    // The black hole row and the galaxy row both go.
    const gone = await waitFor(() => blackHole(galaxyId), (bh) => bh === null);
    expect(gone, "an unstable, ungarrisoned black hole survived").toBeNull();
    const galaxyRow = await querySql(`SELECT galaxy_id FROM galaxy WHERE galaxy_id = ${galaxyId}`);
    expect(galaxyRow.length).toBe(0);

    // Nobody gained a prestige level or a credit from it.
    const prestigeAfter = await querySql("SELECT collapse_count FROM player");
    const creditsAfter = await querySqlAsOwner("SELECT credits FROM player_private");
    expect(totalPrestige(prestigeAfter)).toBe(totalPrestige(prestigeBefore));
    expect(totalPrestige(creditsAfter)).toBe(totalPrestige(creditsBefore));

    // And the world is never left empty: something is still there to play in.
    const after = await waitFor(
      () => querySql("SELECT galaxy_id FROM galaxy"),
      (rows) => rows.length > 0,
    );
    expect(after.length).toBeGreaterThan(0);
    expect(before.length).toBeGreaterThan(0);
  });

  test("the galaxy-disk view puts each galaxy's countdown in the middle of its disk", async ({ page }) => {
    // Zoomed in, the countdown hangs under the black hole's garrison count. Zoomed all the
    // way out there is no black hole drawn at all, only the disk, so the same line moves to
    // the disk's centre. Read through `window.__diskLabels`, since canvas text cannot be
    // located from the DOM.
    await enterGame(page);
    const galaxyId = await readyGalaxy();

    // Past the grace period and past the toll, so the label is the wait for instability
    // rather than either of the two earlier phases.
    expect(await ageGalaxy(galaxyId, BORDER_TOLL_OPEN_DAYS * DAY_MS + MAINTENANCE_MS)).toBe(true);

    const box = (await page.locator("canvas").boundingBox())!;
    const diskLabels = () =>
      page.evaluate(() => (window as unknown as { __diskLabels?: string[] }).__diskLabels ?? []);

    // Nothing at the zoom the game starts at: the disks are not drawn yet.
    expect(await diskLabels()).toEqual([]);

    // Out to the galaxy-disk view. Each notch is a factor of 0.9 and the view starts below
    // 0.002, so this takes upwards of sixty of them; the loop stops as soon as the labels
    // appear rather than guessing the count.
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    let labels: string[] = [];
    for (let i = 0; i < 70 && labels.length === 0; i++) {
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(30);
      labels = await diskLabels();
    }

    expect(labels.length, "no galaxy disk drew a countdown").toBeGreaterThan(0);
    // Every one of them is a countdown or a toll percentage, never an empty string.
    for (const label of labels) expect(label).toMatch(/^(\d+d \d+h|\d+h \d+m|\d+m|\d+%)$/);
  });

  test("the migration dates galaxies that predate created_at, and is idempotent", async ({ page }) => {
    await enterGame(page);
    const galaxyId = await readyGalaxy();

    // Put the row back to the column's default, which is what a galaxy created before
    // `created_at` shipped actually holds. Left alone it reads as "created long ago", so
    // without the migration this galaxy would be unstable and destroyed on the next tick.
    //
    // Through `age_galaxy` rather than SQL: the column default is Timestamp::UNIX_EPOCH
    // exactly and the migration selects on that exact value, but SQL cannot write a
    // Timestamp from an integer literal. An age past the current unix time is the reducer's
    // documented route to the epoch.
    expect(await ageGalaxy(galaxyId, Date.now() + DAY_MS)).toBe(true);
    expect(await execSql(
      `UPDATE black_hole SET probe_count = 0, consumed_megaprobes = 0 WHERE galaxy_id = ${galaxyId}`,
    )).toBe(true);

    // `global-setup.ts` publishes and runs `init`, never `migration_update`, so the spec
    // has to fire it.
    expect(await runMigrations()).toBe(true);

    const read = async () => {
      const rows = await querySql(
        `SELECT created_at, cross_loss_pct FROM galaxy WHERE galaxy_id = ${galaxyId}`,
      );
      expect(rows.length, "the migration destroyed the galaxy it was meant to date").toBe(1);
      return { createdAt: timestampMs(col(rows[0], 0)), toll: Number(col(rows[0], 1)) };
    };

    const first = await read();
    const ageMs = Date.now() - first.createdAt;
    // Dated to just past the age at which the toll bottoms out, so the galaxy reads 0% and
    // still has the run-up to instability in front of it.
    expect(ageMs).toBeGreaterThan(BORDER_TOLL_OPEN_DAYS * DAY_MS);
    expect(ageMs).toBeLessThan(BLACK_HOLE_INSTABILITY_MS);
    expect(first.toll).toBe(0);

    // Idempotent: a second deploy must not move a galaxy it has already dated, or every
    // deploy would silently reset the world's clock.
    expect(await runMigrations()).toBe(true);
    const second = await read();
    expect(second.createdAt).toBe(first.createdAt);
    expect(second.toll).toBe(0);
  });
});
