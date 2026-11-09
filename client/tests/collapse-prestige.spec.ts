import { test, expect } from "./helpers/base-test";
import { enterGame, querySql } from "./helpers/test-utils";

const EXPRESS = "http://127.0.0.1:8081";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SQL rows are dynamically shaped
function col(row: any, name: string, index: number) {
  return Array.isArray(row) ? row[index] : row[name];
}

/** True when a nullable column came back as SQL NULL / SATS `None`.
 *  The SQL endpoint encodes an Option as a `[tag, value]` pair with tag 1 = None
 *  (so an unowned body reads `[1, []]`, which is truthy in JS). */
function isNone(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  return Array.isArray(v) && v[0] === 1;
}

// What this file can and cannot reach.
//
// Collapsing needs 1,000 megaprobes (~1e7 probes of production, routed through two
// 100:1 conversions) AND ownership of every sun in the galaxy. Neither is achievable in
// a test run, and there is no state-seeding helper in this harness — specs observe a
// freshly generated world over raw SQL. So the collapse itself, the prestige increment
// and prestige-scaled sun income are covered by Rust unit tests over the pure functions
// (`collapse_eligibility`, `sun_energy_per_tick`) rather than end-to-end.
//
// What IS reachable, and is asserted below: the new column ships and defaults correctly,
// a fresh world's black hole is neutral, and the public copy describes the rules. What a
// player sees on a black hole they do not own is in z-collapse-requirements.spec.ts.
test.describe("Collapse prestige", () => {
  test("collapse_count ships and defaults to zero for a new player", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(2000);

    // Doubles as a schema smoke test: if the column were missing the query returns [].
    const players = await querySql(
      "SELECT collapse_count FROM player WHERE eliminated = false"
    );
    expect(players.length).toBeGreaterThan(0);
    for (const row of players) {
      expect(Number(col(row, "collapse_count", 0))).toBe(0);
    }
  });

  test("a freshly generated galaxy has a neutral, un-stockpiled black hole", async ({ page }) => {
    await enterGame(page);
    await page.waitForTimeout(2000);

    const holes = await querySql("SELECT owner_id, probe_count FROM black_hole");
    expect(holes.length).toBeGreaterThan(0);
    for (const row of holes) {
      // Neutral: nobody can collapse it, though anyone can read its requirements.
      expect(isNone(col(row, "owner_id", 0))).toBe(true);
      // And nowhere near the 1,000 megaprobes a collapse now needs.
      expect(Number(col(row, "probe_count", 1))).toBe(0);
    }
  });

  test("wiki documents the new collapse rules and prestige reward", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/wiki/black-holes`);
    expect(res.status()).toBe(200);
    const html = await res.text();

    // The three requirements.
    expect(html).toContain("You own the black hole");
    expect(html).toContain("1,000 megaprobes");
    expect(html).toContain("10,000,000 probes");
    expect(html).toContain("100% of the galaxy's suns");
    // The reward: a prestige level, and the fact that it is neither energy nor credits.
    expect(html).toContain("prestige");
    expect(html).toContain("and nothing else: no energy, no credits");
    // The old flat prize must be gone everywhere it used to be stated.
    expect(html).not.toContain("10,000 megaprobes");
    expect(html).not.toContain("10,000 energy");
  });

  test("wiki energy page no longer advertises a win payout", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/wiki/energy-and-tech`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).not.toContain("10,000 energy");
    expect(html).toContain("pays no energy directly");
  });

  test("wiki clans page describes prestige going to every sun holder", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/wiki/clans`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).not.toContain("10,000-energy reward");
    // Assert the two rules, not the prose around them — an earlier version of this
    // test pinned the phrase "taking turns" and broke on a harmless copy edit.
    expect(html).toContain("% of the galaxy's suns");
    expect(html).toContain("holds a sun");
    // The member limit, which players could not find anywhere.
    expect(html).toContain("10 members");
    // The rule this replaced, so the page cannot drift back to it.
    expect(html).not.toContain("not to the whole clan");
  });

  test("wiki has a prestige page stating the per-sun rate", async ({ request }) => {
    const res = await request.get(`${EXPRESS}/wiki/prestige`);
    expect(res.status()).toBe(200);
    const html = await res.text();

    // The rule the whole mechanic reduces to (`sun_energy_per_tick`).
    expect(html).toContain("1 + your prestige level");
    // The gate, restated so the page stands on its own.
    expect(html).toContain("1,000 megaprobes");
    // The cost, and the fact that a collapse does not remove anyone from the game.
    expect(html).toContain("nobody is removed from the game");
    expect(html).toContain('rel="canonical" href="https://www.swarm-mmo.com/wiki/prestige"');
  });

  test("wiki hub and sitemap list the prestige page", async ({ request }) => {
    const hub = await request.get(`${EXPRESS}/wiki`);
    expect(hub.status()).toBe(200);
    expect(await hub.text()).toContain('href="/wiki/prestige"');

    const sitemap = await request.get(`${EXPRESS}/sitemap.xml`);
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain("<loc>https://www.swarm-mmo.com/wiki/prestige</loc>");
  });
});
