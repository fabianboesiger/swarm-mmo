/**
 * Building an OWNED source of every body kind, for the launch-source matrix.
 *
 * A launch needs a source and a target, and the five body kinds have five different id
 * columns, five different garrison columns (`probe_count` vs `superprobes`), and five
 * different ownership idioms. Comet/sun's own recipes already live in `meteorites.spec.ts`
 * and `helpers/tech.ts` respectively; this hoists them into one shape and adds the two that
 * did not exist before this feature — base and black hole as SOURCES rather than targets —
 * plus the grant reducers that make them affordable to set up.
 *
 * `owner_id` is an `Option<Identity>` on every one of these tables, which SpacetimeDB SQL
 * can neither write nor filter (see `helpers/db.ts`'s `execSql` doc comment), so none of
 * this can be built by seeding rows directly. Each factory below therefore ends in a real
 * capture, either played (raising a base costs nothing, so that half is real) or granted
 * through a service-only reducer that routes through the same combat function a live
 * capture does (`grant_sun`, and the `grant_base` / `grant_meteorite` / `grant_black_hole`
 * this feature adds beside it).
 */
import { expect, type Page } from "@playwright/test";
import { callAsOwner, callAsPlayer, querySql, spawnMeteorite } from "./test-utils";
import { col, execSql, hex, identityOf, UNOWNED_KEY } from "./db";
import { grantSunIn, planetsOf, planetState, type ParkedSun } from "./tech";

/** The five bodies a launch can leave from or land on. */
export type BodyKind = "planet" | "comet" | "sun" | "base" | "blackhole";

export const BODY_KINDS: readonly BodyKind[] = ["planet", "comet", "sun", "base", "blackhole"];

/** Which rung of the 100:1 unit ladder a body sits on. Mirrors `TIER` in targeting.ts. */
export const TIER: Record<BodyKind, 0 | 1 | 2> = {
  planet: 0,
  comet: 0,
  sun: 1,
  base: 1,
  blackhole: 2,
};

/** Every (source, target) pair a launch may legally take: the same rung, or one up. */
export const LEGAL_PAIRS: readonly [BodyKind, BodyKind][] = BODY_KINDS.flatMap((s) =>
  BODY_KINDS.filter((t) => {
    const step = TIER[t] - TIER[s];
    return step === 0 || step === 1;
  }).map((t): [BodyKind, BodyKind] => [s, t]),
);

/** A cell far from any galaxy, so nothing generated can collide with it and a swarm between
 *  two such cells flies at the flat rim rate (`core_proximity` clamps to 0 out here): one
 *  grid unit per 15 s, deterministic. Offset per run, the same reasoning `base-building`'s
 *  `RUN_OFFSET` carries: the suite shares one world and a fixed cell would make a retry
 *  collide with what its own first attempt left behind. */
const PARK_RUN_OFFSET = Math.floor(Math.random() * 100000) * 20;
export function parkCell(n: number): { x: number; y: number } {
  return { x: 2_000_000 + PARK_RUN_OFFSET + n * 5, y: 2_000_000 };
}

/** An owned body of `kind`, with `garrison` left standing, and where it was parked. */
export interface OwnedSource {
  kind: BodyKind;
  id: string;
  x: number;
  y: number;
  garrison: number;
}

/** The shielded galaxy the entered player actually spawned in. */
async function homeGalaxyId(identity: string): Promise<number> {
  const planetIds = await planetsOf(identity);
  expect(planetIds.length, "a spawned player should hold a home planet").toBeGreaterThan(0);
  const { galaxyId } = await planetState(planetIds[0]);
  return galaxyId;
}

/**
 * Hand `page`'s player an owned body of `kind`, parked at `at` with `garrison` standing.
 *
 * `at` is almost always a `parkCell(n)`: every kind ends up at an arbitrary position because
 * every recipe below moves its body there once ownership is settled, the same way
 * `meteorites.spec.ts`'s `captureMeteorite` parks a comet at `PARK_X`. The one exception is
 * `sun`, which `grantSunIn` already places at the RIM of the player's own galaxy for the same
 * flight-speed reason — moving a granted sun by raw SQL would drop it out of whatever
 * viewport subscription a canvas-driven caller is relying on, so its `at` is reported rather
 * than requested. A reducer-driven caller (this matrix) never touches the canvas, so that
 * distinction does not bite here.
 */
export async function ownedSource(
  page: Page,
  kind: BodyKind,
  garrison: number,
  at: { x: number; y: number },
): Promise<OwnedSource> {
  const me = await identityOf(page);
  switch (kind) {
    case "planet": {
      const [planetId] = await planetsOf(me);
      expect(planetId, "a spawned player should hold a home planet").toBeTruthy();
      await execSql(`UPDATE planet SET probe_count = ${garrison} WHERE planet_id = ${planetId}`);
      const s = await planetState(planetId);
      return { kind, id: String(planetId), x: s.x, y: s.y, garrison: s.probes };
    }
    case "comet": {
      const galaxyId = await homeGalaxyId(me);
      const before = new Set(
        (await querySql(`SELECT meteorite_id FROM meteorite2 WHERE galaxy_id = ${galaxyId}`)).map((r) =>
          String(col(r, "meteorite_id", 0)),
        ),
      );
      expect(await spawnMeteorite(galaxyId), "spawn_meteorite failed").toBe(true);
      const after = await querySql(`SELECT meteorite_id FROM meteorite2 WHERE galaxy_id = ${galaxyId}`);
      const meteoriteId = after.map((r) => String(col(r, "meteorite_id", 0))).find((id) => !before.has(id));
      expect(meteoriteId, "spawn_meteorite reported success but added no row").toBeTruthy();
      expect(await callAsOwner("grant_meteorite", [Number(meteoriteId), me, garrison])).toBe("");
      await execSql(
        `UPDATE meteorite2 SET position_x = ${at.x}, position_y = ${at.y} WHERE meteorite_id = ${meteoriteId}`,
      );
      return { kind, id: meteoriteId!, x: at.x, y: at.y, garrison };
    }
    case "sun": {
      const galaxyId = await homeGalaxyId(me);
      const sun: ParkedSun = await grantSunIn(me, galaxyId, garrison);
      return { kind, id: String(sun.sunId), x: sun.x, y: sun.y, garrison };
    }
    case "base": {
      expect(await callAsPlayer(page, "raise_base", [at.x, at.y])).toBe("");
      const rows = await querySql(
        `SELECT base_id FROM base WHERE position_x = ${at.x} AND position_y = ${at.y}`,
      );
      expect(rows.length, "raise_base reported success but added no row").toBe(1);
      const baseId = String(col(rows[0], "base_id", 0));
      expect(await callAsOwner("grant_base", [Number(baseId), me, garrison])).toBe("");
      return { kind, id: baseId, x: at.x, y: at.y, garrison };
    }
    case "blackhole": {
      const galaxyId = await homeGalaxyId(me);
      const rows = await querySql(
        `SELECT position_x, position_y FROM black_hole WHERE galaxy_id = ${galaxyId}`,
      );
      expect(rows.length, "the player's own galaxy has no black hole").toBe(1);
      expect(await callAsOwner("grant_black_hole", [galaxyId, me, garrison])).toBe("");
      return {
        kind,
        id: String(galaxyId),
        x: Number(col(rows[0], "position_x", 0)),
        y: Number(col(rows[0], "position_y", 1)),
        garrison,
      };
    }
  }
}

/** The table and column holding a body kind's garrison. */
const GARRISON_COLUMN: Record<BodyKind, { table: string; idCol: string; garrisonCol: string }> = {
  planet: { table: "planet", idCol: "planet_id", garrisonCol: "probe_count" },
  comet: { table: "meteorite2", idCol: "meteorite_id", garrisonCol: "probe_count" },
  sun: { table: "sun2", idCol: "sun_id", garrisonCol: "probe_count" },
  base: { table: "base", idCol: "base_id", garrisonCol: "superprobes" },
  blackhole: { table: "black_hole", idCol: "galaxy_id", garrisonCol: "probe_count" },
};

/** The current garrison standing on a body, whatever its kind and column name. */
export async function garrisonOf(kind: BodyKind, id: string): Promise<number> {
  const { table, idCol, garrisonCol } = GARRISON_COLUMN[kind];
  const rows = await querySql(`SELECT ${garrisonCol} FROM ${table} WHERE ${idCol} = ${id}`);
  expect(rows.length, `${kind} ${id} is gone`).toBe(1);
  return Number(col(rows[0], garrisonCol, 0));
}

/**
 * The owner standing on a body, whatever its kind, as 64 bare hex chars. `UNOWNED_KEY` when
 * neutral, `null` when the row is gone (a base or comet can despawn or expire out from
 * under a test).
 *
 * A black hole has no `owner_key` mirror (see the module doc comment on that gap), so its
 * `owner_id` is read directly and decoded by hand: SQL cannot FILTER an `Option<Identity>`,
 * which is the restriction the mirror columns work around on every other table, but it can
 * still SELECT one and return its sum-type shape — `[0, [hex]]` for `Some`, `[1, []]` for
 * `None` — for a caller willing to decode it.
 */
export async function ownerKeyOf(kind: BodyKind, id: string): Promise<string | null> {
  if (kind === "blackhole") {
    const rows = await querySql(`SELECT owner_id FROM black_hole WHERE galaxy_id = ${id}`);
    if (rows.length === 0) return null;
    const variant = col(rows[0], "owner_id", 0) as [number, unknown[]];
    return variant[0] === 1 ? UNOWNED_KEY : hex(variant[1][0]);
  }
  const { table, idCol } = GARRISON_COLUMN[kind];
  const rows = await querySql(`SELECT owner_key FROM ${table} WHERE ${idCol} = ${id}`);
  if (rows.length === 0) return null;
  return hex(col(rows[0], "owner_key", 0));
}

export { UNOWNED_KEY };
