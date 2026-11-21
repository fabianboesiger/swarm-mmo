import { test, expect, type Page } from "./helpers/base-test";
import { callAsPlayer, enterGame } from "./helpers/test-utils";
import { col, execSql, identityOf, querySqlAsOwner } from "./helpers/db";
import { planetsOf, planetState } from "./helpers/tech";

/**
 * Repeated attacks from one player on one body merge into a single unread log entry
 * instead of writing (and pushing) one row each. Driven through the hostile-launch
 * "incoming" log, which is written at launch time, so nothing here waits for a swarm to
 * land.
 */

const SEP = "\u001F";

interface Row {
  logId: bigint;
  count: number;
  args: string[];
}

async function incomingFor(victimHex: string): Promise<Row[]> {
  const rows = await querySqlAsOwner(
    `SELECT log_id, detail, event_count FROM game_log2 WHERE player_id = x'${victimHex}' AND log_type = 'incoming'`,
  );
  return rows
    .map((r) => ({
      logId: BigInt(String(col(r, "log_id", 0))),
      count: Number(col(r, "event_count", 2)),
      args: String(col(r, "detail", 1)).split(SEP).slice(1),
    }))
    .sort((a, b) => Number(a.logId - b.logId));
}

/** Mirrors `SWARM_MERGE_WINDOW_MS` in the module, plus slack for clock and round trips. */
const pastMergeWindow = (page: Page) => page.waitForTimeout(5_000 + 1_000);

/** A fresh player with a stocked home planet in `galaxyId`, ready to launch. */
async function attackerIn(page: Page, galaxyId: number): Promise<number> {
  await enterGame(page, { freshIdentity: true });
  const me = await identityOf(page);
  let planetId: number | undefined;
  await expect
    .poll(async () => (planetId = (await planetsOf(me))[0]), { timeout: 15000 })
    .toBeTruthy();
  await execSql(`UPDATE planet SET galaxy_id = ${galaxyId}, probe_count = 1000 WHERE planet_id = ${planetId}`);
  return planetId!;
}

test("repeated attacks from one player on one planet merge into one unread entry", async ({ page, browser }) => {
  const victimCtx = await browser.newContext();
  const victim = await victimCtx.newPage();
  await enterGame(victim, { freshIdentity: true });
  const victimHex = await identityOf(victim);
  const [victimPlanetId] = await planetsOf(victimHex);
  const { galaxyId } = await planetState(victimPlanetId);

  const sourceId = await attackerIn(page, galaxyId);
  const launch = (p: Page, from: number, n: number) =>
    callAsPlayer(p, "launch_swarm", [from, victimPlanetId, n]);

  expect(await launch(page, sourceId, 100)).toBe("");
  // A repeat from the same planet within the merge window joins the swarm in flight and
  // writes no log at all (see anti-bot.spec.ts), so space the launches past it.
  await pastMergeWindow(page);
  expect(await launch(page, sourceId, 50)).toBe("");

  let rows = await incomingFor(victimHex);
  expect(rows, "two launches wrote two rows instead of one").toHaveLength(1);
  expect(rows[0].count).toBe(2);
  expect(rows[0].args[1], "the probe counts were not summed").toBe("150");

  // The panel shows the total and the count. Opening it also marks the entry seen.
  await victim.locator("[title='Logs']").click();
  await expect(victim.getByText(/launched 150 probes \(2 times\)/)).toBeVisible({ timeout: 10000 });

  // A seen entry is closed: the next launch starts a new one. Wait for the panel's
  // mark-seen to land first, or the launch could still merge.
  const merged = rows[0].logId;
  await expect
    .poll(async () => {
      const pp = await querySqlAsOwner(
        `SELECT last_seen_log_id FROM player_private WHERE identity = x'${victimHex}'`,
      );
      return pp.length ? BigInt(String(col(pp[0], "last_seen_log_id", 0))) : 0n;
    }, { timeout: 10000 })
    .toBeGreaterThanOrEqual(merged);
  await pastMergeWindow(page);
  expect(await launch(page, sourceId, 25)).toBe("");
  rows = await incomingFor(victimHex);
  expect(rows).toHaveLength(2);
  expect(rows[0].count).toBe(2);
  expect(rows[1].count).toBe(1);
  expect(rows[1].args[1]).toBe("25");

  // A different attacker never joins someone else's entry.
  const otherCtx = await browser.newContext();
  const other = await otherCtx.newPage();
  const otherSource = await attackerIn(other, galaxyId);
  const before = (await incomingFor(victimHex)).length;
  expect(await launch(other, otherSource, 10)).toBe("");
  rows = await incomingFor(victimHex);
  expect(rows).toHaveLength(before + 1);
  expect(rows[rows.length - 1].args[1]).toBe("10");
  expect(rows[rows.length - 1].count).toBe(1);

  await otherCtx.close();
  await victimCtx.close();
});
