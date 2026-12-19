// Frame-time measurement with a large empire. Not part of the suite: it only runs under the
// `perf-*` projects (`npx playwright test --project=perf-chromium --project=perf-firefox`),
// and it prints numbers rather than asserting thresholds, because they depend on the machine.
// Run it before and after a performance change, on the same machine, and compare.
import { test, expect, type Page } from "../helpers/base-test";
import {
  callAsOwner,
  callAsPlayer,
  enterGame,
  focusPlayer,
  getServiceToken,
  TEST_SPACETIMEDB_PORT,
} from "../helpers/test-utils";
import { col } from "../helpers/db";
import { BULK_KIND_PLANET_PLANET } from "../../src/balance.generated";

const SQL_URL = `http://127.0.0.1:${TEST_SPACETIMEDB_PORT}/v1/database/swarm-mmo-test/sql`;
const PLANETS = Number(process.env.PERF_PLANETS ?? 1500);
const ATTACK_AUTOMATIONS = Number(process.env.PERF_ATTACKS ?? 600);
const UPGRADE_AUTOMATIONS = Number(process.env.PERF_UPGRADES ?? 400);
const SAMPLE_MS = 5000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SQL rows are dynamically shaped
async function querySql(sql: string): Promise<any[]> {
  const res = await fetch(SQL_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain", Authorization: `Bearer ${getServiceToken()}` },
    body: sql,
  });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) && data.length > 0 && Array.isArray(data[0].rows) ? data[0].rows : [];
}

/**
 * Times every requestAnimationFrame callback, which is where the map draws. Installed before
 * the app loads, so it wraps the game's own loop without any hook in the source. This is the
 * script cost of a frame; the GPU's share is not in it.
 */
function installFrameTimer(page: Page) {
  return page.addInitScript(() => {
    const w = window as unknown as { __rafCost: number[] | null };
    w.__rafCost = null;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf((t) => {
      const start = performance.now();
      cb(t);
      if (w.__rafCost) w.__rafCost.push(performance.now() - start);
    });
  });
}

interface Sample {
  frames: number;
  /** Script time inside animation-frame callbacks, per frame that did any work. */
  costMedianMs: number;
  costP95Ms: number;
  costMaxMs: number;
  medianMs: number;
  p95Ms: number;
  over33Pct: number;
  longTasks: number;
  longTaskMs: number;
}

/** Frame intervals and long tasks over `ms`, while `during` runs. */
async function sample(page: Page, during: () => Promise<void>, ms = SAMPLE_MS): Promise<Sample> {
  await page.evaluate(() => {
    const w = window as unknown as { __perf: { frames: number[]; long: number[]; stop: boolean } };
    w.__perf = { frames: [], long: [], stop: false };
    (window as unknown as { __rafCost: number[] }).__rafCost = [];
    let last = performance.now();
    const tick = (t: number) => {
      w.__perf.frames.push(t - last);
      last = t;
      if (!w.__perf.stop) requestAnimationFrame(tick);
    };
    requestAnimationFrame((t) => { last = t; requestAnimationFrame(tick); });
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) w.__perf.long.push(e.duration);
      }).observe({ type: "longtask", buffered: false });
    } catch { /* Firefox has no longtask entries */ }
  });
  const end = Date.now() + ms;
  while (Date.now() < end) await during();
  const raw = await page.evaluate(() => {
    const w = window as unknown as { __perf: { frames: number[]; long: number[]; stop: boolean } };
    w.__perf.stop = true;
    const c = window as unknown as { __rafCost: number[] | null };
    const cost = c.__rafCost ?? [];
    c.__rafCost = null;
    return { frames: w.__perf.frames, long: w.__perf.long, cost };
  });
  const f = [...raw.frames].sort((a, b) => a - b);
  const q = (p: number) => f[Math.min(f.length - 1, Math.floor(p * f.length))] ?? 0;
  // Frames the 60 fps gate skipped cost almost nothing; they are not draws.
  const c = raw.cost.filter((x) => x > 0.3).sort((a, b) => a - b);
  const qc = (p: number) => c[Math.min(c.length - 1, Math.floor(p * c.length))] ?? 0;
  return {
    frames: f.length,
    costMedianMs: +qc(0.5).toFixed(2),
    costP95Ms: +qc(0.95).toFixed(2),
    costMaxMs: +(c[c.length - 1] ?? 0).toFixed(1),
    medianMs: +q(0.5).toFixed(1),
    p95Ms: +q(0.95).toFixed(1),
    over33Pct: +((100 * f.filter((x) => x > 33.4).length) / Math.max(1, f.length)).toFixed(1),
    longTasks: raw.long.length,
    longTaskMs: Math.round(raw.long.reduce((a, b) => a + b, 0)),
  };
}

/** Give the page's player a large empire with automations running on it. */
async function seedEmpire(page: Page) {
  const id = await page.evaluate(() => (window as unknown as { __testIdentity?: string }).__testIdentity ?? "");
  expect(id).not.toBe("");
  for (let left = PLANETS; left > 0; left -= 2000) {
    expect(await callAsOwner("grant_planets", [id, Math.min(2000, left), 300])).toBe("");
  }
  const rows = await querySql(`SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${id}'`);
  const planets = rows.map((r) => ({ id: Number(col(r, "planet_id", 0)), x: Number(col(r, "position_x", 1)), y: Number(col(r, "position_y", 2)) }));
  expect(planets.length).toBeGreaterThan(PLANETS * 0.9);

  // A player action costs from a budget of 50, so the automations go out in bulk: upgrades
  // in batches, relays grouped by the hub they feed, one call per hub.
  const bulk = async (reducer: string, args: unknown[]) => {
    const err = await callAsPlayer(page, reducer, args);
    if (err) console.log(`${reducer}:`, err.slice(0, 200));
  };
  const upgrades = planets.slice(ATTACK_AUTOMATIONS, ATTACK_AUTOMATIONS + UPGRADE_AUTOMATIONS).map((p) => p.id);
  for (let i = 0; i < upgrades.length; i += 200) await bulk("set_upgrade_automation_bulk", [upgrades.slice(i, i + 200), true]);
  const relaying = planets.slice(0, ATTACK_AUTOMATIONS);
  const hubs = relaying.filter((_, i) => i % 25 === 0);
  const feeds = new Map<number, number[]>();
  for (const p of relaying) {
    if (hubs.includes(p)) continue;
    let best = hubs[0], bestD = Infinity;
    for (const h of hubs) {
      const d = (h.x - p.x) ** 2 + (h.y - p.y) ** 2;
      if (d < bestD) { bestD = d; best = h; }
    }
    feeds.set(best.id, [...(feeds.get(best.id) ?? []), p.id]);
  }
  for (const [hub, sources] of feeds) {
    for (let i = 0; i < sources.length; i += 200) await bulk("set_relay_bulk", [0, hub, sources.slice(i, i + 200), 100]);
  }
  const autos = await querySql(`SELECT source_planet_id FROM attack_automation WHERE owner_id = x'${id}'`);
  const ups = await querySql(`SELECT planet_id FROM upgrade_automation WHERE owner_id = x'${id}'`);
  console.log(`automations: attack=${autos.length} upgrade=${ups.length}`);
  return planets.length;
}

test.use({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: Number(process.env.PERF_DPR ?? 1),
});

test("frame times with a large empire", async ({ page, browserName }, info) => {
  test.setTimeout(240_000);
  await installFrameTimer(page);
  await enterGame(page, { freshIdentity: true });
  const owned = await seedEmpire(page);
  // Let the subscription catch up and the first automations fire.
  await page.waitForTimeout(6000);
  // A slower laptop, where the browser allows emulating one (Chromium only).
  const cpu = Number(process.env.PERF_CPU ?? 1);
  if (cpu > 1 && browserName === "chromium") {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  }

  const view = page.viewportSize()!;
  const cx = view.width / 2, cy = view.height / 2;
  const idle = async () => { await page.waitForTimeout(250); };
  // Held arrow keys pan the camera continuously, the way a player sweeps across an empire,
  // without a drag that could start a send.
  let dir = true;
  const pan = async () => {
    await page.keyboard.down(dir ? "ArrowRight" : "ArrowLeft");
    await page.waitForTimeout(500);
    await page.keyboard.up(dir ? "ArrowRight" : "ArrowLeft");
    dir = !dir;
  };

  await page.locator("canvas").first().focus();
  const results: Record<string, Sample> = {};
  const shots = process.env.PERF_SHOTS;
  const cam = () => page.evaluate(() => JSON.stringify((window as unknown as { __camera?: unknown }).__camera));
  if (shots) { await page.screenshot({ path: `${shots}/${browserName}-in.png` }); console.log("camera in", await cam()); }
  results["zoomed in, idle"] = await sample(page, idle);
  results["zoomed in, panning"] = await sample(page, pan);
  await page.locator("canvas").first().focus();
  await page.mouse.move(cx, cy);
  for (let i = 0; i < Number(process.env.PERF_WHEEL ?? 12); i++) await page.mouse.wheel(0, 400);
  await page.waitForTimeout(800);
  if (shots) { await page.screenshot({ path: `${shots}/${browserName}-out.png` }); console.log("camera out", await cam()); }
  results["zoomed out, idle"] = await sample(page, idle);
  results["zoomed out, panning"] = await sample(page, pan);

  // The empire summary the resource bar and goal chip keep current: what one run costs.
  const summary = await page.evaluate(async () => {
    const w = window as unknown as { __spacetimeDbConn: unknown; __testIdentity: string };
    const mod = await import(/* @vite-ignore */ "/src/empireLive.ts");
    const runs: number[] = [];
    for (let i = 0; i < 10; i++) {
      const t = performance.now();
      mod.summariseEmpire(w.__spacetimeDbConn, w.__testIdentity);
      runs.push(performance.now() - t);
    }
    runs.sort((a, b) => a - b);
    const conn = w.__spacetimeDbConn as { db: { planet: { count(): number } } };
    return { medianMs: +runs[5].toFixed(1), maxMs: +runs[9].toFixed(1), cachedPlanets: Number(conn.db.planet.count()) };
  });
  console.log("  summariseEmpire", JSON.stringify(summary));
  const dpr = await page.evaluate(() => window.devicePixelRatio);
  const header = `perf ${browserName} dpr=${dpr} cpu=${cpu}x planets=${owned} attacks=${ATTACK_AUTOMATIONS} upgrades=${UPGRADE_AUTOMATIONS}`;
  console.log(header);
  for (const [k, v] of Object.entries(results)) console.log(`  ${k.padEnd(22)} ${JSON.stringify(v)}`);
  await info.attach("perf.json", { body: JSON.stringify({ header, results }, null, 2), contentType: "application/json" });
});

// A busy clan galaxy: a few thousand large swarms in flight around the camera, each at the
// 16-dot formation cap. The empire case above has almost none in flight, which is how the
// swarm layer's cost went unmeasured. The player is granted the planets nearest home and
// every one of them sends at hubs among them, in waves to different hubs; at swarm speed
// the flights last minutes, so they are all still in the air for the whole sample.
const SWARM_PLANETS = Number(process.env.PERF_SWARM_PLANETS ?? 2000);
const SWARM_WAVES = Number(process.env.PERF_SWARM_WAVES ?? 2);

test("frame times with thousands of swarms in flight", async ({ page, browserName }, info) => {
  test.setTimeout(300_000);
  await installFrameTimer(page);
  await enterGame(page, { freshIdentity: true });
  const id = await page.evaluate(() => (window as unknown as { __testIdentity?: string }).__testIdentity ?? "");
  expect(id).not.toBe("");
  for (let left = SWARM_PLANETS; left > 0; left -= 2000) {
    expect(await callAsOwner("grant_planets", [id, Math.min(2000, left), 1_000_000])).toBe("");
  }
  const rows = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${id}'`);
  const planets = rows.map((r) => Number(col(r, "planet_id", 0)));
  expect(planets.length).toBeGreaterThan(SWARM_PLANETS * 0.9);

  // 100,000 probes a swarm: well past the count that fills a formation.
  for (let wave = 0; wave < SWARM_WAVES; wave++) {
    for (let i = 0; i < planets.length; i += 200) {
      const chunk = planets.slice(i, i + 200);
      const hub = planets[(i + 97 + wave * 1013) % planets.length];
      const launches = chunk.filter((p) => p !== hub).map((p) => ({ source_id: p, probe_count: 100_000 }));
      const err = await callAsPlayer(page, "launch_swarm_bulk", [BULK_KIND_PLANET_PLANET, hub, launches]);
      if (err) console.log("launch_swarm_bulk:", err.slice(0, 200));
    }
  }
  const inFlight = (await querySql(`SELECT swarm_id FROM swarm WHERE owner_id = x'${id}'`)).length;
  console.log(`swarms in flight: ${inFlight}`);
  expect(inFlight).toBeGreaterThan(SWARM_PLANETS * 0.5);

  const view = page.viewportSize()!;
  await page.locator("canvas").first().focus();
  await page.mouse.move(view.width / 2, view.height / 2);
  // 9 notches from 1 is about 0.39, the zoom the report was measured at; more notches take
  // in more of the granted planets.
  await focusPlayer(page);
  for (let i = 0; i < Number(process.env.PERF_SWARM_WHEEL ?? 9); i++) await page.mouse.wheel(0, 120);
  await page.waitForTimeout(3000);
  const heads = await page.evaluate(() => ((window as unknown as { __swarmHeadTargets?: number[] }).__swarmHeadTargets?.length ?? 0) / 2);
  const dotCap = await page.evaluate(() => (window as unknown as { __formationDotCap?: number }).__formationDotCap);
  const zoom = await page.evaluate(() => (window as unknown as { __camera?: { zoom: number } }).__camera?.zoom);

  const idle = async () => { await page.waitForTimeout(250); };
  let dir = true;
  const pan = async () => {
    await page.keyboard.down(dir ? "ArrowRight" : "ArrowLeft");
    await page.waitForTimeout(500);
    await page.keyboard.up(dir ? "ArrowRight" : "ArrowLeft");
    dir = !dir;
  };
  const results: Record<string, Sample> = {};
  results["swarms, idle"] = await sample(page, idle);
  results["swarms, panning"] = await sample(page, pan);
  const header = `perf ${browserName} swarms=${inFlight} headsOnScreen=${heads} dotCap=${dotCap} zoom=${zoom}`;
  console.log(header);
  for (const [k, v] of Object.entries(results)) console.log(`  ${k.padEnd(22)} ${JSON.stringify(v)}`);
  await info.attach("perf.json", { body: JSON.stringify({ header, results }, null, 2), contentType: "application/json" });
});
