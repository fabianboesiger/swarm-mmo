import { test, expect, type Page } from "./helpers/base-test";
import { callAsOwner, callAsPlayer, enterGame, execSql, focusPlayer, querySql } from "./helpers/test-utils";
import { querySqlAsOwner, timestampMs } from "./helpers/db";
import { PRODUCTION_INTERVAL_MS } from "../src/balance.generated";
import { aimDialAt, sendDial } from "./helpers/canvas";

// One grid cell in world pixels. `focusPlayer` pins the camera at zoom 1, so a cell is also
// 120 screen pixels — that is what makes a neighbour's position computable from the canvas
// centre. Mirrors GRID_UNIT in src/constants.ts, as body-rendering.spec.ts does.
const GRID_UNIT = 120;

// How far out to look for a neutral planet to attack. The galaxy is dense enough that a
// neighbour turns up within a cell or two, and anything this close is both on screen and
// inside the viewport subscription once the camera centres on home.
const NEIGHBOUR_SEARCH_CELLS = 3;

// The numbers the whole spec turns on. A neutral garrison of 99 needs 100 arriving probes:
// the server captures on a strict `>`, and inside one galaxy a probe arrives for a probe.
const TARGET_GARRISON = 99;
const CAPTURE_PROBES = TARGET_GARRISON + 1;
const SOURCE_PROBES = 500;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- SQL rows are dynamically shaped
function col(row: any, name: string, index: number) {
  return Array.isArray(row) ? row[index] : row[name];
}

/** True when a nullable column came back as SQL NULL / SATS `None` (`[1, []]`). */
function isNone(v: unknown): boolean {
  if (v === null || v === undefined) return true;
  return Array.isArray(v) && v[0] === 1;
}

async function waitFor<T>(fn: () => Promise<T>, check: (v: T) => boolean, timeoutMs = 20000): Promise<T> {
  const start = Date.now();
  let last = await fn();
  while (!check(last) && Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 400));
    last = await fn();
  }
  return last;
}

async function identityOf(page: Page): Promise<string> {
  const hex = await page.evaluate(
    () => (window as unknown as { __testIdentity?: string }).__testIdentity || ""
  );
  expect(hex, "page never resolved an identity").toBeTruthy();
  return hex;
}

/** What the browser's own cache holds for a planet, or null when it has not arrived. */
async function cachedPlanet(page: Page, planetId: string) {
  return page.evaluate((id) => {
    /* eslint-disable @typescript-eslint/no-explicit-any -- generated row types */
    const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
    if (!conn) return null;
    const p = [...conn.db.planet.iter()].find((r: any) => String(r.planetId) === id);
    return p ? { x: p.positionX, y: p.positionY, probes: p.probeCount, level: p.level } : null;
    /* eslint-enable @typescript-eslint/no-explicit-any */
  }, planetId);
}

/**
 * A fresh player, their home planet, and a neutral planet a couple of cells away, both with
 * garrisons this spec chose. Returns the two ids and the screen positions they render at.
 *
 * Nothing is moved. Repositioning a body by raw SQL takes it out of the viewport
 * subscription it was delivered under, and the browser then never sees it again; only the
 * garrisons are written, which update in place.
 */
async function setUpDuel(page: Page) {
  // Fresh identity, so the player holds exactly one planet. `focusPlayer` centres on the
  // first owned planet it finds, and with a reused account that is whichever of several the
  // cache happens to yield first.
  await enterGame(page, { freshIdentity: true });
  const hex = await identityOf(page);

  const home = await waitFor(
    () => querySql(`SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${hex}'`),
    (r) => r.length > 0
  );
  expect(home.length, "a fresh player should hold exactly their home planet").toBe(1);
  const homeId = String(col(home[0], "planet_id", 0));
  const hx = Number(col(home[0], "position_x", 1));
  const hy = Number(col(home[0], "position_y", 2));

  // The nearest neutral neighbour, in cells. Ownership cannot be filtered in SQL
  // (`Option<Identity>`), so the rows come back and the filtering happens here.
  const near = await querySql(
    `SELECT planet_id, position_x, position_y, owner_id FROM planet ` +
      `WHERE position_x >= ${hx - NEIGHBOUR_SEARCH_CELLS} AND position_x <= ${hx + NEIGHBOUR_SEARCH_CELLS} ` +
      `AND position_y >= ${hy - NEIGHBOUR_SEARCH_CELLS} AND position_y <= ${hy + NEIGHBOUR_SEARCH_CELLS}`
  );
  // Only rows of the map no HUD element can cover. The camera centres the home planet in the
  // 1280x720 viewport and a cell is GRID_UNIT (120 px) of screen, so a neighbour two or more
  // cells below lands at y >= 600, under the selection tray and the toasts, and one three
  // cells above lands under the top bar. A click on the target then hit the HUD instead, and
  // whether it did depended only on where in the shared world this player happened to spawn.
  const clearOfHud = (dy: number) => dy >= -2 && dy <= 1;
  // Nor one a swarm of an earlier spec's player is still flying at: `swarmsAt` would count it.
  const inbound = new Set((await querySql("SELECT target_planet_id FROM swarm")).map((r) => String(col(r, "target_planet_id", 0))));
  const candidates = near
    .filter((r) => String(col(r, "planet_id", 0)) !== homeId && isNone(col(r, "owner_id", 3)) && !inbound.has(String(col(r, "planet_id", 0))))
    .map((r) => ({
      id: String(col(r, "planet_id", 0)),
      dx: Number(col(r, "position_x", 1)) - hx,
      dy: Number(col(r, "position_y", 2)) - hy,
    }))
    .filter((c) => clearOfHud(c.dy))
    .sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy));
  expect(candidates.length, "no neutral planet within reach of the home planet, clear of the HUD").toBeGreaterThan(0);
  const neighbour = candidates[0];

  // Centre the camera and let both bodies arrive BEFORE the garrisons are written, so the
  // only camera move in the fixture cannot race the write.
  //
  // The order used to be the other way round, and it was the flake: moving the camera
  // swaps the viewport subscription, and a swap deliberately holds the old and the new one
  // at once (see SubscriptionSlot in src/db.ts), so a body inside both arrives twice and
  // the old subscription's unsubscribe is applied on top of the copy the new one
  // delivered. The SDK's `delete` writes its own copy of the row back into the cache when
  // it is not the last reference, and it emits no callback for it, so the pre-write
  // garrison could reappear and simply stay there. The wait below then spent its whole
  // budget watching a number the database had moved past several seconds earlier.
  await focusPlayer(page);
  const present = await waitFor(
    async () => ({
      source: await cachedPlanet(page, homeId),
      target: await cachedPlanet(page, neighbour.id),
    }),
    (v) => v.source !== null && v.target !== null,
    15000
  );
  expect(present.source, "the browser never cached the source planet").not.toBeNull();
  expect(present.target, "the browser never cached the target planet").not.toBeNull();

  // Garrisons only. 500 at home is comfortably more than the 100 the target will need, and
  // the level-1 production of 1/min cannot move either number enough to matter.
  expect(await execSql(`UPDATE planet SET probe_count = ${SOURCE_PROBES} WHERE planet_id = ${homeId}`)).toBe(true);
  expect(await execSql(`UPDATE planet SET probe_count = ${TARGET_GARRISON} WHERE planet_id = ${neighbour.id}`)).toBe(true);

  // Both bodies have to be in the browser's cache with the garrisons just written, or the
  // drag lands on a stale preview.
  const cached = await waitFor(
    async () => ({
      source: await cachedPlanet(page, homeId),
      target: await cachedPlanet(page, neighbour.id),
    }),
    (v) => v.source?.probes === SOURCE_PROBES && v.target?.probes === TARGET_GARRISON,
    15000
  );
  expect(cached.source?.probes, "the browser never saw the source garrison").toBe(SOURCE_PROBES);
  expect(cached.target?.probes, "the browser never saw the target garrison").toBe(TARGET_GARRISON);

  const box = (await page.locator("canvas").boundingBox())!;
  const source = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  // `focusPlayer` centres on the owned planet at zoom 1, so a cell offset is that many
  // GRID_UNITs of screen.
  const target = { x: source.x + neighbour.dx * GRID_UNIT, y: source.y + neighbour.dy * GRID_UNIT };
  return { homeId, targetId: neighbour.id, source, target };
}

/**
 * Drag from the source body to the target body. On release this opens the send dial, unless
 * `hold` names a modifier — a held key launches straight away instead, which is the whole
 * point of the shortcuts.
 */
async function dragToTarget(
  page: Page,
  source: { x: number; y: number },
  target: { x: number; y: number },
  hold?: string,
) {
  if (hold) await page.keyboard.down(hold);
  await page.mouse.move(source.x, source.y);
  await page.mouse.down();
  // Several steps, not one jump: the drop needs `movedDist >= CLICK_THRESHOLD` or it counts
  // as a click and opens the source's own menu.
  await page.mouse.move(target.x, target.y, { steps: 8 });
  await page.mouse.up();
  if (hold) await page.keyboard.up(hold);
}

/** Drag with no modifier, so the release opens the dial. */
const openDial = (page: Page, source: { x: number; y: number }, target: { x: number; y: number }) =>
  dragToTarget(page, source, target);

/** Swarm rows currently flying at `targetId`. */
async function swarmsAt(targetId: string) {
  return querySql(`SELECT swarm_id, probe_count FROM swarm WHERE target_planet_id = ${targetId}`);
}

// ── Level-up send fixture ────────────────────────────────────────────────────────────────
// A planet of your own, short of its next level, with a source rich enough that the exact
// deficit is unmistakably not "the whole garrison".
const TARGET_LEVEL = 3;
/** What level 3 costs: 100 · level², the planet upgrade curve in shared/balance.json. */
const LEVEL_COST = 900;
const TARGET_PROBES = 400;
/** The level a maxed planet sits at, where there is no next level to fund. */
const MAX_LEVEL = 10;
/**
 * Far more than the deficit, so the tolerance band `expectDeficit` allows cannot possibly be
 * satisfied by a 100% send. That is the whole point of the count assertion: what leaves is
 * the requirement, not the garrison.
 */
const RICH_SOURCE_PROBES = 7777;

/**
 * A fresh player, their home planet loaded up, and a second planet of their own a hop away
 * sitting below its next level with upgrade automation running.
 *
 * The second planet comes from the service-only `grant_planets`, which is also why it
 * arrives with `last_update_tick` set to now: the deficit is priced off the garrison at
 * ARRIVAL, so a stale tick would have the client projecting in production the test never
 * accounted for. Ownership cannot be written from the SQL endpoint at all — `owner_id` is an
 * `Option<Identity>`, which is why the `owner_key` mirror exists — so the grant is the only
 * way to reach a friendly target without winning one in combat first.
 *
 * Same ordering discipline as `setUpDuel`: the camera moves and both bodies land in the
 * cache BEFORE anything is written, because a viewport swap holds two subscriptions at once
 * and can put a pre-write copy of a row back after the write.
 */
async function setUpLevelUp(
  page: Page,
  opts: { level?: number; probes?: number; automate?: boolean } = {},
) {
  const level = opts.level ?? TARGET_LEVEL;
  const probes = opts.probes ?? TARGET_PROBES;
  const automate = opts.automate ?? true;

  await enterGame(page, { freshIdentity: true });
  const hex = await identityOf(page);

  const home = await waitFor(
    () => querySql(`SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${hex}'`),
    (r) => r.length > 0
  );
  expect(home.length, "a fresh player should hold exactly their home planet").toBe(1);
  const homeId = String(col(home[0], "planet_id", 0));
  const hx = Number(col(home[0], "position_x", 1));
  const hy = Number(col(home[0], "position_y", 2));

  // The nearest unowned planet to home, handed over EMPTY. The garrison comes later on
  // purpose: `focusPlayer` centres on the largest holding, and a granted planet that
  // already outweighed home's ten starting probes would take the camera with it — which
  // silently invalidates every screen position computed from the canvas centre below.
  expect(await callAsOwner("grant_planets", [hex, 1, 0]), "grant_planets refused").toBe("");
  const owned = await waitFor(
    () => querySql(`SELECT planet_id, position_x, position_y FROM planet WHERE owner_key = x'${hex}'`),
    (r) => r.length === 2,
    15000
  );
  expect(owned.length, "the grant never landed").toBe(2);
  const granted = owned.find((r) => String(col(r, "planet_id", 0)) !== homeId)!;
  const targetId = String(col(granted, "planet_id", 0));
  const dx = Number(col(granted, "position_x", 1)) - hx;
  const dy = Number(col(granted, "position_y", 2)) - hy;
  // A grant in home's own cell would make the drag a click on the source, which cancels.
  // Fail saying so rather than through a launch that never happened.
  expect(Math.abs(dx) + Math.abs(dy), "the granted planet landed in home's own cell").toBeGreaterThan(0);

  await focusPlayer(page);
  const present = await waitFor(
    async () => ({
      source: await cachedPlanet(page, homeId),
      target: await cachedPlanet(page, targetId),
    }),
    (v) => v.source !== null && v.target !== null,
    15000
  );
  expect(present.source, "the browser never cached the source planet").not.toBeNull();
  expect(present.target, "the browser never cached the target planet").not.toBeNull();

  expect(await execSql(`UPDATE planet SET level = ${level}, probe_count = ${probes} WHERE planet_id = ${targetId}`)).toBe(true);
  expect(await execSql(`UPDATE planet SET probe_count = ${RICH_SOURCE_PROBES} WHERE planet_id = ${homeId}`)).toBe(true);
  // After the level is written, never before: `set_upgrade_automation` books the next
  // wake-up at the cost of the level the planet holds when it runs.
  if (automate) {
    expect(await callAsPlayer(page, "set_upgrade_automation", [Number(targetId)]), "automation refused").toBe("");
  }

  const cached = await waitFor(
    async () => ({
      source: await cachedPlanet(page, homeId),
      target: await cachedPlanet(page, targetId),
    }),
    (v) => v.source?.probes === RICH_SOURCE_PROBES && v.target?.level === level && v.target?.probes === probes,
    15000
  );
  expect(cached.source?.probes, "the browser never saw the source garrison").toBe(RICH_SOURCE_PROBES);
  expect(cached.target?.level, "the browser never saw the target level").toBe(level);
  expect(cached.target?.probes, "the browser never saw the target garrison").toBe(probes);

  const box = (await page.locator("canvas").boundingBox())!;
  const source = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const target = { x: source.x + dx * GRID_UNIT, y: source.y + dy * GRID_UNIT };
  return { homeId, targetId, source, target };
}

/** What the target still needs, read off the cache the quote itself is priced from. */
async function deficitNow(page: Page, targetId: string): Promise<number> {
  const t = (await cachedPlanet(page, targetId))!;
  return LEVEL_COST - t.probes;
}

/**
 * The launched count against the deficit computed a moment earlier. Not exact: the target
 * keeps producing while the browser is driven, and the quote prices the garrison at ARRIVAL,
 * so a production tick falling inside the drag or the flight shaves its level off the
 * requirement. Four ticks of a level-3 planet is the whole tolerance, which still leaves the
 * band nowhere near RICH_SOURCE_PROBES — the point of the assertion is that the exact
 * requirement left, not the whole garrison.
 */
function expectDeficit(sent: number, expected: number) {
  expect(sent, "the send was more than the deficit").toBeLessThanOrEqual(expected);
  expect(sent, "the send fell further below the deficit than production explains")
    .toBeGreaterThanOrEqual(expected - 4 * TARGET_LEVEL);
}

// The dial's detents, and the one that matters: a mark at the send that exactly takes the
// target. The maths behind it is unit-tested (src/combat.test.ts pins the requirement and
// the payload inverse; src/RadialSlider.test.ts pins the lock-on). What only an end-to-end
// run can show is that the mark is drawn where the requirement actually is, and that
// releasing on it launches that exact count rather than the percentage under the handle.
test.describe("Attack dial", () => {
  test("marks the send that takes the target, and launches exactly that many", async ({ page }) => {
    const { targetId, source, target } = await setUpDuel(page);

    await openDial(page, source, target);

    const mark = page.locator("[data-testid='dial-snap-capture']");
    await expect(mark, "no capture mark on a neutral target the source can afford").toBeVisible();
    // Drawn on the ring, and the dial opens on it: the action bar says in words what it does.
    await expect(page.getByTestId("dial-summary")).toContainText("Takes it");

    // Press the tick. It sits on the ring, inside the dial's grab band, and the pointer
    // lands a few pixels off it on purpose: the readout proving the exact count means the
    // handle locked on rather than reporting wherever the pointer was.
    const tick = (await mark.boundingBox())!;
    await page.mouse.move(tick.x + tick.width / 2 + 3, tick.y + tick.height / 2);
    await page.mouse.down();

    // The readout switches from a percentage to the count that will be sent.
    await expect(page.getByText(String(CAPTURE_PROBES), { exact: false }).first()).toBeVisible();

    // Lifting only aims: the dial stays open and nothing leaves until Send.
    await page.mouse.up();
    await expect(mark, "releasing on the ring closed the dial").toBeVisible();
    expect(await swarmsAt(targetId), "releasing on the ring launched on its own").toEqual([]);
    await sendDial(page);

    const swarms = await waitFor(() => swarmsAt(targetId), (rows) => rows.length > 0, 10000);
    expect(swarms.length, "sending from the capture mark launched nothing").toBe(1);
    expect(
      Number(col(swarms[0], "probe_count", 1)),
      "the mark sent a rounded percentage instead of the exact requirement"
    ).toBe(CAPTURE_PROBES);
  });

  test("dragging off the ring puts the aim back and sends nothing", async ({ page }) => {
    const { targetId, source, target } = await setUpDuel(page);
    await openDial(page, source, target);

    // The dial opens aimed at the capture mark. Grab the 25% tick, then slide into the
    // middle of the dial and let go: the aim returns to the mark.
    await expect(page.getByText(String(CAPTURE_PROBES), { exact: false }).first()).toBeVisible();
    const quarter = (await page.locator("[data-testid='dial-snap']").first().boundingBox())!;
    await page.mouse.move(quarter.x + quarter.width / 2, quarter.y + quarter.height / 2);
    await page.mouse.down();
    await expect(page.getByText("25%").first()).toBeVisible();
    // Far off the ring, into a corner of the screen: well outside the grab band whatever
    // the dial's clamped centre.
    await page.mouse.move(8, 8, { steps: 6 });
    await page.mouse.up();

    await expect(page.getByText(String(CAPTURE_PROBES), { exact: false }).first(), "the aim did not come back").toBeVisible();
    expect(await swarmsAt(targetId), "cancelling the aim launched").toEqual([]);
  });

  // Aiming is clicking and dragging on the ring, and two clicks in a row are a double-click
  // to the browser, which selected the nearest word ("takes" from the capture mark's label).
  // A drag across the dial could select its labels the same way.
  test("clicking and dragging on the ring selects no text", async ({ page }) => {
    const { source, target } = await setUpDuel(page);
    await openDial(page, source, target);
    const selected = () => page.evaluate(() => window.getSelection()?.toString() ?? "");

    const quarter = (await page.locator("[data-testid='dial-snap']").first().boundingBox())!;
    const capture = (await page.locator("[data-testid='dial-snap-capture']").boundingBox())!;
    await page.mouse.dblclick(quarter.x + quarter.width / 2, quarter.y + quarter.height / 2);
    expect(await selected(), "clicking the ring twice selected text").toBe("");

    await page.mouse.move(quarter.x + quarter.width / 2, quarter.y + quarter.height / 2);
    await page.mouse.down();
    await page.mouse.move(capture.x + capture.width / 2, capture.y + capture.height / 2, { steps: 6 });
    const label = (await page.getByTestId("dial-slider").boundingBox())!;
    await page.mouse.move(label.x + label.width / 2, label.y + label.height / 2, { steps: 6 });
    expect(await selected(), "dragging across the dial selected text").toBe("");
    await page.mouse.up();
    expect(await selected(), "the drag left text selected").toBe("");
  });

  test("Repeat then Set turns the dial's threshold into an automation", async ({ page }) => {
    const { homeId, targetId, source, target } = await setUpDuel(page);
    const hex = await identityOf(page);
    await openDial(page, source, target);

    await page.getByTestId("dial-repeat").click();
    // Set accepts the pre-filled threshold without touching the ring.
    await page.getByTestId("dial-send").click();

    const autos = await waitFor(
      () =>
        querySqlAsOwner(
          `SELECT source_planet_id, target_planet_id FROM attack_automation WHERE owner_id = x'${hex}'`,
        ),
      (rows) => rows.length > 0,
      10000,
    );
    expect(String(col(autos[0], "source_planet_id", 0))).toBe(String(homeId));
    expect(String(col(autos[0], "target_planet_id", 1))).toBe(String(targetId));
    expect(await swarmsAt(targetId), "Set launched a swarm").toEqual([]);
  });

  test("draws no capture mark when the source cannot afford one", async ({ page }) => {
    const { homeId, targetId, source, target } = await setUpDuel(page);

    // Put the garrison out of reach. Ten probes cannot take 5000 however the dial is turned,
    // so there is no send to mark and the dial must not invent one.
    expect(await execSql(`UPDATE planet SET probe_count = 10 WHERE planet_id = ${homeId}`)).toBe(true);
    expect(await execSql(`UPDATE planet SET probe_count = 5000 WHERE planet_id = ${targetId}`)).toBe(true);
    await waitFor(
      () => cachedPlanet(page, targetId),
      (p) => p?.probes === 5000,
      10000
    );

    await openDial(page, source, target);

    // The dial still opens, with its round-percentage detents.
    await expect(page.locator("[data-testid='dial-snap']").first()).toBeVisible();
    await expect(page.locator("[data-testid='dial-snap-capture']")).toHaveCount(0);
  });

  // The C modifier: the same send as the mark, reached without the dial. It joins the digit
  // and SPACE modifiers, so what matters is that it launches the exact count and that the
  // dial never appears — a shortcut that still opens the dial has saved nobody anything.
  test("holding C launches the exact capture send without opening the dial", async ({ page }) => {
    const { targetId, source, target } = await setUpDuel(page);

    await dragToTarget(page, source, target, "c");

    const swarms = await waitFor(() => swarmsAt(targetId), (rows) => rows.length > 0, 10000);
    expect(swarms.length, "the C modifier launched nothing").toBe(1);
    expect(
      Number(col(swarms[0], "probe_count", 1)),
      "the modifier did not send the exact capture requirement"
    ).toBe(CAPTURE_PROBES);
    // The dial is what the modifier exists to skip.
    await expect(page.locator("[data-testid='dial-snap']")).toHaveCount(0);
    await expect(page.locator("[data-testid='dial-snap-capture']")).toHaveCount(0);
  });

  // The digit modifier held THROUGH a drag, which is a different path from a digit pressed
  // on an already-open dial (that one is `commitKeys` in RadialSlider and is covered above).
  // Here the percentage is read at the drop and the dial never opens at all.
  test("holding a digit through the drag sends that percentage without opening the dial", async ({ page }) => {
    const { targetId, source, target } = await setUpDuel(page);

    await dragToTarget(page, source, target, "5");

    const swarms = await waitFor(() => swarmsAt(targetId), (rows) => rows.length > 0, 10000);
    expect(swarms.length, "the held digit launched nothing").toBe(1);
    const sent = Number(col(swarms[0], "probe_count", 1));
    // Same tolerance as the dial's digit test: the source keeps producing while the browser
    // is driven, so the half is taken from 500 plus whatever the last minute added.
    expect(sent, "the held 5 did not send half the garrison").toBeGreaterThanOrEqual(SOURCE_PROBES / 2);
    expect(sent, "the held 5 sent more than half the garrison").toBeLessThan(SOURCE_PROBES / 2 + 10);
    await expect(page.locator("[data-testid='dial-snap']")).toHaveCount(0);
  });

  // SPACE swaps the launch for an automation. Nothing else in the suite drives this gesture:
  // every other automation fixture writes the row through the reducer directly, which leaves
  // the modifier itself — the part a player actually uses — unverified.
  test("holding SPACE through the drag sets an automation instead of launching", async ({ page }) => {
    const { homeId, targetId, source, target } = await setUpDuel(page);
    const hex = await identityOf(page);

    await dragToTarget(page, source, target, " ");

    const autos = await waitFor(
      () =>
        querySqlAsOwner(
          `SELECT source_planet_id, target_planet_id FROM attack_automation ` +
            `WHERE owner_id = x'${hex}'`,
        ),
      (rows) => rows.length > 0,
      10000,
    );
    expect(autos.length, "SPACE+drag set no automation").toBe(1);
    expect(String(col(autos[0], "source_planet_id", 0)), "the automation has the wrong source")
      .toBe(String(homeId));
    expect(String(col(autos[0], "target_planet_id", 1)), "the automation has the wrong target")
      .toBe(String(targetId));
    // An automation instead of a launch: no swarm, and no dial to pick a payload on.
    expect(await swarmsAt(targetId), "SPACE+drag launched a swarm as well").toEqual([]);
    await expect(page.locator("[data-testid='dial-snap']")).toHaveCount(0);
  });

  /**
   * Losing focus mid-gesture must clear the held keys. Without the `blur` handler a key
   * pressed on the canvas and released somewhere that swallows the keyup stays "held", and
   * the next drag silently sends a percentage — or sets an automation — that the player
   * never asked for. The bug is invisible: nothing on screen says a modifier is stuck.
   */
  test("a blur between drags clears a held modifier, so the next drag sends everything", async ({ page }) => {
    const { targetId, source, target } = await setUpDuel(page);

    // Press the digit and never release it; the blur is what has to undo it.
    await page.keyboard.down("5");
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    await page.mouse.move(source.x, source.y);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y, { steps: 8 });
    await page.mouse.up();

    // With the modifier cleared the drop opens the dial, exactly as an unmodified drag does.
    await expect(
      page.locator("[data-testid='dial-snap']").first(),
      "a stuck modifier launched instead of opening the dial",
    ).toBeVisible({ timeout: 10000 });
    expect(await swarmsAt(targetId), "a stuck modifier launched a swarm").toEqual([]);
    await page.keyboard.up("5");
  });

  test("holding C launches nothing against a garrison out of reach", async ({ page }) => {
    const { homeId, targetId, source, target } = await setUpDuel(page);

    expect(await execSql(`UPDATE planet SET probe_count = 10 WHERE planet_id = ${homeId}`)).toBe(true);
    expect(await execSql(`UPDATE planet SET probe_count = 5000 WHERE planet_id = ${targetId}`)).toBe(true);
    await waitFor(
      () => cachedPlanet(page, targetId),
      (p) => p?.probes === 5000,
      10000
    );

    await dragToTarget(page, source, target, "c");

    // Nothing launched, and no dial either: the drop is refused outright, the way a held
    // digit is refused when its percentage rounds below the launch floor. The flash that
    // says what it would have taken is drawn onto the canvas, so it is not assertable from
    // the DOM (map-controls.spec.ts records the same limit for the other canvas readouts).
    await page.waitForTimeout(1500);
    expect(await swarmsAt(targetId), "an unaffordable capture launched a swarm anyway").toEqual([]);
    await expect(page.locator("[data-testid='dial-snap']")).toHaveCount(0);
  });

  // A send is not the end of a selection: the group stays picked so the next target can be
  // chosen straight away. Both dial exits are covered, the capture detent and an ordinary
  // percentage, because each used to clear the selection on its own path.
  test("a send from a selection leaves the selection standing", async ({ page }) => {
    const { source, target } = await setUpDuel(page);

    // Select the home planet from its own radial menu. A drag-launch is deliberately still a
    // single-source gesture that drops the selection, so the dial has to be opened the group
    // way: click the target while a selection is live.
    await page.mouse.click(source.x, source.y);
    await page.getByRole("menuitemcheckbox", { name: "Select", exact: true }).click();
    const readout = page.getByText("1 planet selected");
    await expect(readout).toBeVisible();

    await page.mouse.click(target.x, target.y);
    const mark = page.locator("[data-testid='dial-snap-capture']");
    await expect(mark).toBeVisible();
    await aimDialAt(page, mark);
    await sendDial(page);
    await expect(mark).toHaveCount(0);
    await expect(readout, "the capture send cleared the selection").toBeVisible();

    // Again through the percentage path, which launches in bulk rather than by exact count.
    await page.mouse.click(target.x, target.y);
    const snap = page.locator("[data-testid='dial-snap']").first();
    await expect(snap).toBeVisible();
    await aimDialAt(page, snap);
    await sendDial(page);
    await expect(snap).toHaveCount(0);
    await expect(readout, "the percentage send cleared the selection").toBeVisible();
  });

  // The same keys the drag modifiers use, on the dial that opened instead. Reaching the
  // dial and reaching for the keyboard used to be exclusive: once the ring was up, the only
  // way to commit was a pointer drag on it.
  //
  // The counts are asserted as a narrow range rather than an exact figure. A planet keeps
  // producing while the test drives the browser, so the source garrison the percentage is
  // taken from is 500 plus however many probes the last minute added; the range is far
  // tighter than the difference between any two of the sends being told apart.
  test("a digit on the open dial sends that percentage", async ({ page }) => {
    const { targetId, source, target } = await setUpDuel(page);

    await openDial(page, source, target);
    await expect(page.locator("[data-testid='dial-snap']").first()).toBeVisible();

    await page.keyboard.press("5");

    await expect(page.locator("[data-testid='dial-snap']"), "the dial stayed open").toHaveCount(0);
    const swarms = await waitFor(() => swarmsAt(targetId), (rows) => rows.length > 0, 10000);
    expect(swarms.length, "the digit launched nothing").toBe(1);
    const sent = Number(col(swarms[0], "probe_count", 1));
    expect(sent, "5 did not send half the garrison").toBeGreaterThanOrEqual(SOURCE_PROBES / 2);
    expect(sent, "5 sent more than half the garrison").toBeLessThan(SOURCE_PROBES / 2 + 10);
  });

  test("C on the open dial sends exactly enough to take the target", async ({ page }) => {
    const { targetId, source, target } = await setUpDuel(page);

    await openDial(page, source, target);
    await expect(page.locator("[data-testid='dial-snap-capture']")).toBeVisible();

    await page.keyboard.press("c");

    await expect(page.locator("[data-testid='dial-snap']"), "the dial stayed open").toHaveCount(0);
    const swarms = await waitFor(() => swarmsAt(targetId), (rows) => rows.length > 0, 10000);
    expect(swarms.length, "C launched nothing from the dial").toBe(1);
    expect(
      Number(col(swarms[0], "probe_count", 1)),
      "C sent a rounded percentage instead of the exact requirement"
    ).toBe(CAPTURE_PROBES);
  });

  // Enter commits whatever the handle is on, so the handle is moved first: the dial opens
  // pre-aimed at the capture send, and a test that pressed Enter straight away could not
  // tell "the value under the handle" from "the capture send" at all.
  test("Enter sends the amount the dial is set to", async ({ page }) => {
    const { targetId, source, target } = await setUpDuel(page);

    await openDial(page, source, target);
    // 25, 50, 75, 100, in that order, plus the separately-named capture mark. The readout
    // check below is what actually pins which one was grabbed.
    const snaps = page.locator("[data-testid='dial-snap']");
    await expect(snaps).toHaveCount(4);
    const full = (await snaps.last().boundingBox())!;

    // Aimed with the pointer, then committed with the key instead of Send.
    await page.mouse.move(full.x + full.width / 2, full.y + full.height / 2);
    await page.mouse.down();
    await page.mouse.up();
    await expect(page.getByText("100%").first(), "the handle is not on the 100% mark").toBeVisible();

    await page.keyboard.press("Enter");

    await expect(snaps, "the dial stayed open").toHaveCount(0);
    const swarms = await waitFor(() => swarmsAt(targetId), (rows) => rows.length > 0, 10000);
    expect(swarms.length, "Enter launched nothing").toBe(1);
    const sent = Number(col(swarms[0], "probe_count", 1));
    expect(sent, "Enter sent the value the dial opened on, not the one it was set to")
      .toBeGreaterThanOrEqual(SOURCE_PROBES);
    expect(sent, "Enter sent more than the whole garrison").toBeLessThan(SOURCE_PROBES + 10);
  });
});

// The same mark and the same key over a planet you already own, where there is nothing to
// capture but a level to buy. The arithmetic is unit-tested (src/upgradeFunding.test.ts pins
// the projection and the deficit; src/launchSpec.test.ts pins the payload inverse). What only
// an end-to-end run can show is that the dial reads "Levels it up" rather than "Takes it", that
// the exact deficit is what leaves, and that one press buys exactly one level.
//
// Not covered here: a meteorite, where the quote is `none` for the same reason max level is.
// `spawn_meteorite` picks its own planet anywhere in the galaxy, so putting one within a
// swarm hop of home would mean moving a body by SQL, which drops it out of the viewport
// subscription it was delivered under (see the ordering note in `setUpLevelUp`). The branch
// is one `meteoriteByPlanetId` check ahead of the projection.
test.describe("Level-up send", () => {
  test("marks the send that buys the friendly target its next level, and launches exactly that many", async ({ page }) => {
    const { targetId, source, target } = await setUpLevelUp(page);

    await openDial(page, source, target);

    // The level-up mark, and NOT the capture mark: a planet of your own cannot be taken.
    const mark = page.locator("[data-testid='dial-snap-level-up']");
    await expect(mark, "no level-up mark on an own planet short of its next level").toBeVisible();
    await expect(page.locator("[data-testid='dial-snap-capture']")).toHaveCount(0);
    await expect(page.getByTestId("dial-summary")).toContainText("Levels it up");

    // Press the tick a few pixels off centre, as the capture test does: the readout naming
    // the detent means the handle locked on rather than reporting wherever the pointer was.
    //
    // The count is asserted on the swarm below rather than in the readout. Unlike the
    // neutral target the capture test uses, an owned planet keeps producing and the dial
    // re-prices itself every second, so the rendered number is not a fixed string.
    const expected = await deficitNow(page, targetId);
    const tick = (await mark.boundingBox())!;
    await page.mouse.move(tick.x + tick.width / 2 + 3, tick.y + tick.height / 2);
    await page.mouse.down();
    await expect(page.getByTestId("dial-summary"), "the handle did not lock onto the mark").toContainText("Levels it up");
    await page.mouse.up();
    await sendDial(page);

    const swarms = await waitFor(() => swarmsAt(targetId), (rows) => rows.length > 0, 10000);
    expect(swarms.length, "sending from the level-up mark launched nothing").toBe(1);
    expectDeficit(Number(col(swarms[0], "probe_count", 1)), expected);
  });

  test("holding C over a friendly planet sends exactly the deficit without opening the dial", async ({ page }) => {
    const { targetId, source, target } = await setUpLevelUp(page);

    const expected = await deficitNow(page, targetId);
    await dragToTarget(page, source, target, "c");

    const swarms = await waitFor(() => swarmsAt(targetId), (rows) => rows.length > 0, 10000);
    expect(swarms.length, "the C modifier launched nothing").toBe(1);
    expectDeficit(Number(col(swarms[0], "probe_count", 1)), expected);
    // The dial is what the modifier exists to skip.
    await expect(page.locator("[data-testid='dial-snap']")).toHaveCount(0);
    await expect(page.locator("[data-testid='dial-snap-level-up']")).toHaveCount(0);
  });

  test("the landing buys one level and no more", async ({ page }) => {
    // A swarm's real travel time is in this one: the rim rate is a tile per 15 s, and the
    // granted planet is the nearest unowned one to home.
    test.setTimeout(120_000);
    const { targetId, source, target } = await setUpLevelUp(page);

    await dragToTarget(page, source, target, "c");
    await waitFor(() => swarmsAt(targetId), (rows) => rows.length > 0, 10000);

    // Exactly one level. `resolve_planet_combat` adds the payload and the arrival path then
    // calls `reschedule_planet_automation`, whose greedy climb spends what it can — so a
    // payload that overshot would show up here as two levels rather than one.
    const after = await waitFor(
      () => querySql(`SELECT level, probe_count FROM planet WHERE planet_id = ${targetId}`),
      (rows) => rows.length > 0 && Number(col(rows[0], "level", 0)) > TARGET_LEVEL,
      90000
    );
    expect(Number(col(after[0], "level", 0)), "the top-up did not buy exactly one level")
      .toBe(TARGET_LEVEL + 1);
  });

  test("a friendly planet that already covers its next level opens the dial instead", async ({ page }) => {
    // No automation, so the surplus is not spent and the deficit really is zero. With
    // automation running this state is unreachable, which is the point: the projection buys
    // every level the planet can afford, so a positive deficit is structural.
    const { targetId, source, target } = await setUpLevelUp(page, { probes: LEVEL_COST, automate: false });

    await dragToTarget(page, source, target, "c");

    await expect(page.locator("[data-testid='dial-snap']").first(), "C did not fall through to the dial").toBeVisible();
    await expect(page.locator("[data-testid='dial-snap-level-up']")).toHaveCount(0);
    expect((await swarmsAt(targetId)).length, "C launched at a planet with nothing to fund").toBe(0);
  });

  test("a friendly planet at max level opens the dial instead", async ({ page }) => {
    const { targetId, source, target } = await setUpLevelUp(page, { level: MAX_LEVEL, automate: false });

    await dragToTarget(page, source, target, "c");

    await expect(page.locator("[data-testid='dial-snap']").first(), "C did not fall through to the dial").toBeVisible();
    await expect(page.locator("[data-testid='dial-snap-level-up']")).toHaveCount(0);
    expect((await swarmsAt(targetId)).length, "C launched at a planet with no level left").toBe(0);
  });
});

// ── Defend send fixture ──────────────────────────────────────────────────────────────────
// The level-up fixture's two planets with no automation, plus a second player who launches
// at the granted one from about ten cells out. Home is a cell or two from the target, so the
// defence always lands first, and the hostile swarm is far enough away that the planet's own
// production while it flies is part of the answer.
const HOSTILE_OFFSET_CELLS = 10;
const HOSTILE_PROBES = 2000;

async function launchHostileAt(
  browser: import("@playwright/test").Browser,
  page: Page,
  targetId: string,
): Promise<{ arriving: number; arrivalMs: number }> {
  const target = await querySql(`SELECT position_x, position_y FROM planet WHERE planet_id = ${targetId}`);
  const tx = Number(col(target[0], "position_x", 0));
  const ty = Number(col(target[0], "position_y", 1));

  const enemy = await (await browser.newContext()).newPage();
  await enterGame(enemy, { freshIdentity: true });
  const enemyHex = await identityOf(enemy);
  const before = new Set(
    (await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${enemyHex}'`)).map((r) => String(col(r, "planet_id", 0))),
  );
  expect(await execSql(`UPDATE player SET home_x = ${tx + HOSTILE_OFFSET_CELLS}, home_y = ${ty} WHERE identity = x'${enemyHex}'`)).toBe(true);
  expect(await callAsOwner("grant_planets", [enemyHex, 1, HOSTILE_PROBES * 2]), "grant_planets refused").toBe("");
  const after = await querySql(`SELECT planet_id FROM planet WHERE owner_key = x'${enemyHex}'`);
  const sourceId = after.map((r) => String(col(r, "planet_id", 0))).find((id) => !before.has(id));
  expect(sourceId, "the enemy was granted nothing").toBeDefined();
  expect(await callAsPlayer(enemy, "launch_swarm", [Number(sourceId), Number(targetId), HOSTILE_PROBES]), "the attack was refused").toBe("");
  await enemy.context().close();

  const rows = await querySql(
    `SELECT probe_count, arrival_time FROM swarm WHERE target_planet_id = ${targetId} AND owner_id = x'${enemyHex}'`,
  );
  expect(rows.length, "the attack never left").toBe(1);
  const hostile = { arriving: Number(col(rows[0], "probe_count", 0)), arrivalMs: timestampMs(col(rows[0], "arrival_time", 1)) };

  // The quote is priced from the browser's cache, so the attack has to be in it first.
  const seen = await waitFor(
    () => page.evaluate((id) => {
      /* eslint-disable @typescript-eslint/no-explicit-any -- generated row types */
      const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
      return conn ? [...conn.db.swarm.iter()].some((r: any) => String(r.targetPlanetId) === id) : false;
      /* eslint-enable @typescript-eslint/no-explicit-any */
    }, targetId),
    (v) => v,
    15000,
  );
  expect(seen, "the browser never saw the incoming attack").toBe(true);
  return hostile;
}

/** What has to land for the target to hold: the attack less the garrison it meets. Level 3
 *  outside any sun makes 3 probes a minute, counted in whole minutes from the row's tick. */
async function defenceNeeded(targetId: string, hostile: { arriving: number; arrivalMs: number }): Promise<number> {
  const [row] = await querySql(`SELECT probe_count, level, last_update_tick FROM planet WHERE planet_id = ${targetId}`);
  const probes = Number(col(row, "probe_count", 0));
  const level = Number(col(row, "level", 1));
  const lastTick = timestampMs(col(row, "last_update_tick", 2));
  const ticks = Math.floor((hostile.arrivalMs - lastTick) / PRODUCTION_INTERVAL_MS);
  return hostile.arriving - (probes + ticks * level);
}

async function myDefenceAt(page: Page, targetId: string) {
  const me = await identityOf(page);
  return waitFor(
    () => querySql(`SELECT probe_count FROM swarm WHERE target_planet_id = ${targetId} AND owner_id = x'${me}'`),
    (rows) => rows.length > 0,
    10000,
  );
}

test.describe("Defend send", () => {
  test("holding G over your planet under attack sends exactly what holds it", async ({ page, browser }) => {
    const { targetId, source, target } = await setUpLevelUp(page, { automate: false });
    const hostile = await launchHostileAt(browser, page, targetId);

    await dragToTarget(page, source, target, "g");

    await expect(page.locator("[data-testid='dial-snap']"), "G opened the dial").toHaveCount(0);
    const mine = await myDefenceAt(page, targetId);
    expect(mine.length, "G launched nothing").toBe(1);
    expect(Number(col(mine[0], "probe_count", 0)), "G sent something other than the shortfall").toBe(
      await defenceNeeded(targetId, hostile),
    );
  });

  test("G on the open dial sends the same", async ({ page, browser }) => {
    const { targetId, source, target } = await setUpLevelUp(page, { automate: false });
    const hostile = await launchHostileAt(browser, page, targetId);

    await openDial(page, source, target);
    await expect(page.locator("[data-testid='dial-snap']").first()).toBeVisible();
    await page.keyboard.press("g");

    await expect(page.locator("[data-testid='dial-snap']"), "the dial stayed open").toHaveCount(0);
    const mine = await myDefenceAt(page, targetId);
    expect(mine.length, "G launched nothing from the dial").toBe(1);
    expect(Number(col(mine[0], "probe_count", 0))).toBe(await defenceNeeded(targetId, hostile));
  });

  test("G launches nothing while the planet is on Auto-upgrade", async ({ page, browser }) => {
    const { targetId, source, target } = await setUpLevelUp(page, { automate: true });
    await launchHostileAt(browser, page, targetId);

    await dragToTarget(page, source, target, "g");

    // Refused with a flash on the map, not by opening the dial.
    await expect(page.locator("[data-testid='dial-snap']"), "G opened the dial").toHaveCount(0);
    const me = await identityOf(page);
    await page.waitForTimeout(1500);
    expect(await querySql(`SELECT swarm_id FROM swarm WHERE target_planet_id = ${targetId} AND owner_id = x'${me}'`)).toHaveLength(0);
  });

  test("G launches nothing from a planet whose relay would send the help back out", async ({ page, browser }) => {
    const { homeId, targetId, source, target } = await setUpLevelUp(page, { automate: false });
    expect(
      await callAsPlayer(page, "set_attack_automation", [Number(targetId), Number(homeId), 5000]),
      "the relay was refused",
    ).toBe("");
    await waitFor(
      () => page.evaluate((id) => {
        /* eslint-disable @typescript-eslint/no-explicit-any -- generated row types */
        const conn = (window as unknown as { __spacetimeDbConn?: any }).__spacetimeDbConn;
        return conn ? [...conn.db.attack_automation.iter()].some((r: any) => String(r.sourcePlanetId) === id) : false;
        /* eslint-enable @typescript-eslint/no-explicit-any */
      }, targetId),
      (v) => v,
      15000,
    );
    await launchHostileAt(browser, page, targetId);

    await dragToTarget(page, source, target, "g");

    await expect(page.locator("[data-testid='dial-snap']"), "G opened the dial").toHaveCount(0);
    const me = await identityOf(page);
    await page.waitForTimeout(1500);
    expect(await querySql(`SELECT swarm_id FROM swarm WHERE target_planet_id = ${targetId} AND owner_id = x'${me}'`)).toHaveLength(0);
  });
});
