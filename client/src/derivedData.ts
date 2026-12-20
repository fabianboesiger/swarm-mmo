// The derived aggregates the canvas draws from, and the tech bonuses read off them.
//
// Probe techs apply everywhere, so most previews need only the owner's levels. What still
// depends on WHERE a body stands is the field effects (Habitat, Staging, ...) of the bases
// around it, and the "near friendly sun" location fact the Command Center filters on. Both
// are answered here, once, so the canvas, the menus and the Command Center cannot disagree.
//
// What a base does depends on its owner's tech (a built step works only while the owner has
// it open), and `player_tech` changes do not rebuild the body half. Everything that reads a
// base's effect is therefore resolved lazily per `DerivedData` object (`derivedCache`), which
// the canvas replaces whenever either half changes.
import {
  baseProjection,
  effectiveModules,
  fieldBasesOf,
  fieldMult,
  fieldTotalsAt,
  isWarpGate,
  jumpLossPct,
  openFit,
  type FieldBase,
  type Fit,
} from "./baseModules";
import { DbConnection } from "./generated";
import { superprobesOf } from "./units";
import type { Identity } from "spacetimedb";
import type { Base, BlackHole, Meteorite } from "./generated/types";
import {
  SUN_RADIUS,
  UNREACHABLE_LOSS_PCT,
  baseDrain,
  baseUpkeepPerTick,
  capTechMult,
  constructionInterval,
  productionPerTick,
  techBonus,
  tollAtNavigation,
  upgradeCost,
  upgradeCostAtTerraforming,
} from "./constants";
import { unitCost } from "./launchSpec";
import { baseGalaxyId, crossLossPctFor } from "./gameLogic";
import { TECH_EXPRESS_PER_LEVEL, TECH_VELOCITY_PER_LEVEL } from "./balance.generated";
import { NO_FIELDS, type CombatFields } from "./combat";
import { NO_TECH, TECH_KEYS, fieldEffectBit, techLevel, type FieldEffect, type TechLevels } from "./techTree";
import { hexOf, hexOfOrNull } from "./identityHex";
import type { PlanetEntry } from "./planetIndex";

/**
 * Player-scoped aggregates: clan membership and tech upgrade levels. Derived from
 * `clan_member` and `player_tech`, both of which are subscribed globally, so
 * these change whenever any player anywhere joins a clan or buys an upgrade.
 * Kept separate from `BodyData` precisely because of that: a stranger's upgrade
 * must not force a rebuild of the planet and sun maps.
 */
export interface PlayerData {
  /** player identity hex -> clan id */
  playerClanMap: Map<string, number>;
  /** player identity hex -> every tech level. A player with no row has bought nothing:
   *  read it through `levelsOf`, which answers `NO_TECH` for them. */
  playerUpgrades: Map<string, TechLevels>;
  /** clan id -> set of member identity hexes */
  clanMemberSets: Map<number, Set<string>>;
  /** my identity + clanmates (for sun control indicator) */
  myGroup: Set<string>;
}

/**
 * Aggregates over the planet, sun and meteorite tables. These are the big ones,
 * rebuilt whenever a body row changes — which under normal server tick churn is
 * many times per second — so everything here is a single linear pass.
 *
 * `clanInfluence`/`soloInfluence` also depend on clan membership, so a `clan_member` change
 * invalidates this section too. That is rare compared to planet churn.
 */
export interface BodyStats {
  /** clan id -> the friendly-sun circles that clan's members hold. Suns only: a base's
   *  circle depends on its owner's tech and is added lazily (`friendlyInfluenceForOwner`). */
  clanInfluence: Map<number, InfluenceCircle[]>;
  /** owner hex -> the same, for clan-less ("solo") players */
  soloInfluence: Map<string, InfluenceCircle[]>;
  /** "posX,posY" -> sun owner hex (null if unowned). For zoomed-out maps. */
  sunOwnerHexByPos: Map<string, string | null>;
  /** sun id -> grid position, owner hex and galaxy. Replaces the SDK's O(n) `find()`. */
  sunById: Map<bigint, { x: number; y: number; ownerHex: string | null; galaxyId: bigint }>;
  /** comet id -> its row, and "posX,posY" -> the same. Subscribed whole, so both are
   *  complete regardless of which chunks the viewport holds. A comet is NOT a planet row:
   *  nothing that walks `planet` will find one. */
  meteoriteById: Map<bigint, Meteorite>;
  meteoriteByPos: Map<string, Meteorite>;
  /**
   * "posX,posY" -> base, and base id -> base. Bases are subscribed whole, so both maps are
   * complete regardless of which chunks the viewport holds.
   *
   * A base is NOT a planet row: its garrison is in super-probes and it belongs to no
   * galaxy. Nothing that walks `planet` will find one.
   */
  baseByPos: Map<string, Base>;
  baseById: Map<bigint, Base>;
  /** galaxy id -> black hole. A black hole's identity is the galaxy it sits in, and the
   *  table is subscribed whole, so this is complete regardless of viewport. Replaces the
   *  SDK's O(n) `find()` in the two draw passes that resolve a relay's black-hole target
   *  and in `movements.ts`'s target-owner lookup. */
  blackHoleById: Map<bigint, BlackHole>;
}

/** The body tables plus the canvas's live planet lookup. */
export interface BodyData extends BodyStats {
  /** planet id -> grid position, level, galaxy and owner. Replaces the SDK's O(n) `find()`.
   *  Carries `ownerHex` for the same reason `sunById` does: a consumer resolving a planet
   *  id (`movements.ts`'s target-owner lookup, in particular) needs the owner and nothing
   *  else, and re-deriving it from a second lookup would defeat the point of this map. */
  planetById: ReadonlyMap<bigint, PlanetEntry>;
}

/** What production, prices and field effects read: everything but the planet lookup. */
export type StatsData = PlayerData & BodyStats;

/** The two sections together, as the draw passes and input handlers consume them. */
export type DerivedData = PlayerData & BodyData;

/**
 * One "near friendly sun" circle: a sun at SUN_RADIUS, or a base at its `baseProjection`
 * radius. Read only by the Command Center's location filters (ids 18/19); no tech is gated
 * on it any more.
 */
export interface InfluenceCircle {
  x: number;
  y: number;
  /** Pre-squared, because the only thing that ever reads it is a squared-distance compare. */
  r2: number;
}

export type { TechLevels };

export function buildPlayerData(conn: DbConnection, myIdentity: string): PlayerData {
  // Per-player upgrade levels, owner hex -> levels. One row per player, named columns rather
  // than the row-per-upgrade shape of `player_upgrade` — that table is still the server's
  // source of truth, but this is the shape the client subscribes to, because holding it for
  // every player is the point. Every column is carried: a base's effect depends on its
  // owner's levels, so a rival's tech is as much an input as one's own.
  const playerUpgrades = new Map<string, TechLevels>();
  for (const t of conn.db.player_tech.iter()) {
    const row = t as unknown as Partial<Record<string, number>>;
    const levels = { ...NO_TECH };
    for (const k of TECH_KEYS) levels[k] = row[k] ?? 0;
    playerUpgrades.set(hexOf(t.playerId), levels);
  }

  // Player -> clan id, and clan id -> member set
  const playerClanMap = new Map<string, number>();
  const clanMemberSets = new Map<number, Set<string>>();
  for (const m of conn.db.clan_member2.iter()) {
    const hex = hexOf(m.playerId);
    const cid = Number(m.clanId);
    playerClanMap.set(hex, cid);
    let s = clanMemberSets.get(cid);
    if (!s) { s = new Set(); clanMemberSets.set(cid, s); }
    s.add(hex);
  }

  // My group (me + clanmates)
  const myGroup = new Set<string>([myIdentity]);
  const myClanId = playerClanMap.get(myIdentity);
  if (myClanId !== undefined) {
    const s = clanMemberSets.get(myClanId);
    if (s) for (const h of s) myGroup.add(h);
  }

  return { playerClanMap, playerUpgrades, clanMemberSets, myGroup };
}

/**
 * `planetById` is passed in rather than built here: the canvas keeps one live
 * `PlanetIndex` current from the table's callbacks, so a planet change no longer forces
 * this whole rebuild.
 */
export function buildBodyData(
  conn: DbConnection,
  players: PlayerData,
  planetById: ReadonlyMap<bigint, PlanetEntry>,
): BodyData {
  return { ...buildBodyStats(conn, players), planetById };
}

/**
 * Production, prices and field effects for one-shot callers (menus, the empire summary).
 * They never need the planet lookup, and indexing every cached planet to build one would
 * cost a pass over a whole pinned empire.
 */
export function buildStatsData(conn: DbConnection, myIdentity: string): StatsData {
  const players = buildPlayerData(conn, myIdentity);
  return { ...players, ...buildBodyStats(conn, players) };
}

function buildBodyStats(conn: DbConnection, players: PlayerData): BodyStats {
  // Friendly suns, grouped per clan for clan members and per owner for clan-less players.
  const clanInfluence = new Map<number, InfluenceCircle[]>();
  const soloInfluence = new Map<string, InfluenceCircle[]>();
  const sunOwnerHexByPos = new Map<string, string | null>();
  const sunById = new Map<bigint, { x: number; y: number; ownerHex: string | null; galaxyId: bigint }>();
  const SUN_R2 = SUN_RADIUS * SUN_RADIUS;
  for (const sun of conn.db.sun2.iter()) {
    const sunOwnerHex = hexOfOrNull(sun.ownerId);
    sunOwnerHexByPos.set(`${sun.positionX},${sun.positionY}`, sunOwnerHex);
    sunById.set(sun.sunId, { x: sun.positionX, y: sun.positionY, ownerHex: sunOwnerHex, galaxyId: sun.galaxyId });
    if (!sunOwnerHex) continue;
    const c = { x: sun.positionX, y: sun.positionY, r2: SUN_R2 };
    const clanId = players.playerClanMap.get(sunOwnerHex);
    if (clanId !== undefined) {
      const arr = clanInfluence.get(clanId) ?? [];
      arr.push(c);
      clanInfluence.set(clanId, arr);
    } else {
      const arr = soloInfluence.get(sunOwnerHex) ?? [];
      arr.push(c);
      soloInfluence.set(sunOwnerHex, arr);
    }
  }

  // Meteorites are subscribed whole, so this map is complete even for planets
  // outside the current chunk subscription.
  const meteoriteById = new Map<bigint, Meteorite>();
  const meteoriteByPos = new Map<string, Meteorite>();
  for (const m of conn.db.meteorite2.iter()) {
    meteoriteById.set(m.meteoriteId, m);
    meteoriteByPos.set(`${m.positionX},${m.positionY}`, m);
  }

  const baseByPos = new Map<string, Base>();
  const baseById = new Map<bigint, Base>();
  for (const b of conn.db.base.iter()) {
    baseByPos.set(`${b.positionX},${b.positionY}`, b);
    baseById.set(b.baseId, b);
  }

  const blackHoleById = new Map<bigint, BlackHole>();
  for (const bh of conn.db.black_hole.iter()) {
    blackHoleById.set(bh.galaxyId, bh);
  }

  return {
    clanInfluence, soloInfluence,
    sunOwnerHexByPos, sunById, meteoriteById, meteoriteByPos, baseByPos, baseById, blackHoleById,
  };
}

/**
 * A base's garrison right now, counting down from its last settled value.
 *
 * The stored number is an anchor: the server rewrites it only when something happens to
 * the base (a delivery, an attack, an upgrade, a gift, running dry), not as it drains, so
 * it can be far above the live garrison. This mirrors `base_drain` so the count on the
 * body ticks down live, the way `computeProbes` does for a planet. Never read
 * `base.superprobes` for the live count.
 *
 * Unlike a planet, a base drains whether or not it is owned: a neutral one is running down
 * too, which is what eventually clears its cell. An owned one that reaches zero is dormant.
 */
export function baseSuperprobesNow(base: BaseLike, nowMs: number): number {
  const elapsed = Math.max(0, nowMs - Number(base.lastUpdateTick.toDate().getTime()));
  return baseDrain(superprobesOf(base), baseUpkeepPerTick(base.level), elapsed).remaining;
}

/** The fields of a base any of these helpers reads. */
export interface BaseLike {
  superprobes: number;
  superprobesHi: number;
  level: number;
  lastUpdateTick: { toDate(): Date };
}

// ─── Tech and alliances ──────────────────────────────────────────────────────

/** Every tech level `ownerHex` holds; all zero for a player with no `player_tech` row. */
export function levelsOf(players: PlayerData, ownerHex: string): TechLevels {
  return players.playerUpgrades.get(ownerHex) ?? NO_TECH;
}

/** `levelsOf` as a lookup by tech id, the shape `openFit` and the tree helpers take. */
export function levelLookup(players: PlayerData, ownerHex: string): (type: number) => number {
  const levels = levelsOf(players, ownerHex);
  return (type) => techLevel(levels, type);
}

/** The base-line steps `ownerHex`'s tech has opened. Mirror of `owner_open_fit`. */
export function ownerOpenFit(players: PlayerData, ownerHex: string): Fit {
  return openFit(levelLookup(players, ownerHex));
}

/** The `modules` value a base actually runs on, given its owner's open steps (nothing for a
 *  neutral base). Mirror of `base_effective_fit`. */
export function baseEffectiveModules(
  players: PlayerData,
  base: { modules: number; ownerId?: Identity | null },
): number {
  const ownerHex = hexOfOrNull(base.ownerId);
  return effectiveModules(base.modules, ownerHex === null ? null : ownerOpenFit(players, ownerHex));
}

/** Whether `a` and `b` are the same player or in the same clan. Mirror of `are_allied`. */
export function isAllied(players: PlayerData, a: string, b: string): boolean {
  if (a === b) return true;
  const ca = players.playerClanMap.get(a);
  return ca !== undefined && ca === players.playerClanMap.get(b);
}

// ─── Per-derived cache ───────────────────────────────────────────────────────

interface DerivedCache {
  /** Base circles per group key (clan id, or `solo:<hex>`). */
  baseCircles: Map<string, InfluenceCircle[]>;
  /** Owned, supplied bases carrying a field effect. */
  fieldBases: FieldBase[];
  /** A string that changes exactly when a Habitat/Siphon base's effect could. */
  productionFieldKey: string;
}

// Interior mutability, documented: a cache keyed by the `DerivedData` object itself, filled
// on first read. The canvas builds a new object whenever either half changes (getDerived in
// GameCanvas), so an entry can never outlive the rows and levels it was computed from, and
// a WeakMap lets it go with the object.
const derivedCache = new WeakMap<StatsData, DerivedCache>();

function groupKey(players: PlayerData, ownerHex: string): string {
  const clanId = players.playerClanMap.get(ownerHex);
  return clanId !== undefined ? `clan:${clanId}` : `solo:${ownerHex}`;
}

function cacheOf(derived: StatsData): DerivedCache {
  const hit = derivedCache.get(derived);
  if (hit) return hit;
  const baseCircles = new Map<string, InfluenceCircle[]>();
  for (const b of derived.baseById.values()) {
    const ownerHex = hexOfOrNull(b.ownerId);
    if (!ownerHex) continue;
    // A base projects out to its effective reach; a neutral or dormant one, or one whose
    // owner has no radius step open, projects nothing (`base_projection`).
    const r = baseProjection(b, ownerOpenFit(derived, ownerHex));
    if (r === null) continue;
    const key = groupKey(derived, ownerHex);
    const arr = baseCircles.get(key) ?? [];
    arr.push({ x: b.positionX, y: b.positionY, r2: r * r });
    baseCircles.set(key, arr);
  }
  const fieldBases = fieldBasesOf(derived.baseById.values(), (b) => hexOfOrNull(b.ownerId as Identity | null), (owner) => levelLookup(derived, owner));
  const production = fieldEffectBit("habitat") | fieldEffectBit("siphon");
  const productionFieldKey = fieldBases
    .filter((b) => (b.extra & production) !== 0)
    .map((b) => `${b.x},${b.y},${b.ownerHex},${b.extra & production},${b.reach},${b.level("habitat")},${b.level("siphon")}`)
    .join(";");
  const entry = { baseCircles, fieldBases, productionFieldKey };
  derivedCache.set(derived, entry);
  return entry;
}

/**
 * The "near friendly sun" circles for a body owned by `ownerHex`: friendly suns and friendly
 * bases together. Clan members share their clan's; clan-less players use their own.
 */
export function friendlyInfluenceForOwner(
  derived: StatsData,
  ownerHex: string,
): InfluenceCircle[] {
  const clanId = derived.playerClanMap.get(ownerHex);
  const suns = (clanId !== undefined ? derived.clanInfluence.get(clanId) : derived.soloInfluence.get(ownerHex)) ?? [];
  const bases = cacheOf(derived).baseCircles.get(groupKey(derived, ownerHex)) ?? [];
  return bases.length === 0 ? suns : [...suns, ...bases];
}

/**
 * Whether (x, y) sits inside the radius of a sun or a base friendly to `ownerHex`. A plain
 * location fact, mirror of the server's `pos_near_friendly_sun`: the Command Center's "near
 * friendly sun" filters (ids 18/19) read it, and no tech is gated on it.
 */
export function nearFriendlySun(derived: StatsData, ownerHex: string, x: number, y: number): boolean {
  for (const c of friendlyInfluenceForOwner(derived, ownerHex)) {
    const dx = x - c.x;
    const dy = y - c.y;
    if (dx * dx + dy * dy <= c.r2) return true;
  }
  return false;
}

// ─── Field effects ───────────────────────────────────────────────────────────

/** Owned, supplied bases carrying a field effect, with their effective reach and owners'
 *  levels resolved. */
export function fieldBases(derived: StatsData): readonly FieldBase[] {
  return cacheOf(derived).fieldBases;
}

/** `fieldTotalsAt` over this derived world: the stacked totals of each of `effects` acting
 *  on `subjectHex`'s body or swarm at (x, y). Mirror of `field_totals_at`. */
export function fieldTotals(
  derived: StatsData,
  x: number,
  y: number,
  effects: readonly FieldEffect[],
  subjectHex: string | null,
  actorHex: string | null = null,
): number[] {
  const bases = fieldBases(derived);
  if (bases.length === 0) return effects.map(() => 1);
  return fieldTotalsAt(bases, x, y, effects, subjectHex, actorHex, (a, b) => isAllied(derived, a, b));
}

/**
 * The production interval of a level-`level` planet at (x, y) held by `ownerHex`: the
 * owner's Construction, times Habitat over Siphon from `fields`. A planet that produces
 * nothing takes no field. Mirror of `effective_interval_and_rate`. Takes the field bases
 * and the alliance test rather than a `DerivedData` so callers holding only `PlayerData`
 * (the Command Center) share it.
 */
export function productionIntervalAt(
  fields: readonly FieldBase[],
  allied: (a: string, b: string) => boolean,
  ownerHex: string,
  construction: number,
  x: number,
  y: number,
  level: number,
): number {
  const [habitat, siphon] = productionPerTick(level) === 0 || fields.length === 0
    ? [1, 1]
    : fieldTotalsAt(fields, x, y, ["habitat", "siphon"], ownerHex, null, allied);
  return constructionInterval(construction, fieldMult(habitat, siphon));
}

/** `productionIntervalAt` over this derived world. */
export function productionInterval(derived: StatsData, ownerHex: string, x: number, y: number, level: number): number {
  return productionIntervalAt(
    fieldBases(derived),
    (a, b) => isAllied(derived, a, b),
    ownerHex,
    levelsOf(derived, ownerHex).construction,
    x,
    y,
    level,
  );
}

/** Accelerator at the launch point over Interdictor at the target, for a swarm of
 *  `ownerHex`. Mirror of `speed_field_mult`. */
export function speedFieldMult(
  derived: StatsData,
  from: { x: number; y: number },
  to: { x: number; y: number } | null,
  ownerHex: string,
): number {
  const [accelerator] = fieldTotals(derived, from.x, from.y, ["accelerator"], ownerHex);
  const [interdictor] = to === null ? [1] : fieldTotals(derived, to.x, to.y, ["interdictor"], ownerHex);
  return fieldMult(accelerator, interdictor);
}

/**
 * The field multipliers of a planet fight at `at` (Staging at the launch point over Shield
 * where it lands, Bunker over Breach at the defended planet). `NO_FIELDS` for reinforcement.
 * Mirror of `planet_combat_fields`.
 */
export function combatFields(
  derived: StatsData,
  launchedFrom: { x: number; y: number },
  at: { x: number; y: number },
  attackerHex: string,
  defenderHex: string | null,
): CombatFields {
  if (defenderHex !== null && isAllied(derived, attackerHex, defenderHex)) return NO_FIELDS;
  const [staging] = fieldTotals(derived, launchedFrom.x, launchedFrom.y, ["staging"], attackerHex);
  const [shield] = fieldTotals(derived, at.x, at.y, ["shield"], attackerHex);
  const [bunker, breach] = fieldTotals(derived, at.x, at.y, ["bunker", "breach"], defenderHex, attackerHex);
  return { attack: fieldMult(staging, shield), defence: fieldMult(bunker, breach) };
}

// ─── Previews ────────────────────────────────────────────────────────────────

/**
 * Effective production interval and rate for a planet. Returns [interval, rate]. The rate
 * is always the base rate; the interval is the owner's Construction under the Habitat and
 * Siphon bases in range, through the combined cap. An unowned planet runs at the base
 * interval. Mirror of the server's `effective_interval_and_rate`.
 */
export function effectiveStats(
  derived: StatsData,
  planet: { planetId: bigint; positionX: number; positionY: number; level: number; ownerId: Identity | null | undefined },
): [number, number] {
  const rate = productionPerTick(planet.level);
  const ownerHex = hexOfOrNull(planet.ownerId);
  if (!ownerHex) return [constructionInterval(0), rate];
  return [productionInterval(derived, ownerHex, planet.positionX, planet.positionY, planet.level), rate];
}

/**
 * Everything `effectiveStats` reads for a planet owned by `ownerHex` that is not on the
 * planet's own row: the owner's Construction level and the Habitat/Siphon bases. Two calls
 * return the same string exactly when every such planet would get the same answer from
 * both, which is what lets a `RowMemo` keep a planet's stats until its row or this key
 * changes.
 */
export function productionInputsKey(derived: StatsData, ownerHex: string): string {
  const construction = levelsOf(derived, ownerHex).construction;
  return `${ownerHex}|${construction}|${cacheOf(derived).productionFieldKey}`;
}

/**
 * The tech levels every `launchSpec` rule takes for a source: the two techs that price a
 * send from it. Both are probe techs, so they apply wherever the source stands.
 */
export function launchInputs(
  derived: StatsData,
  body: { ownerId: Identity | null | undefined },
): { conversionLevel: number; navigationLevel: number } {
  const ownerHex = hexOfOrNull(body.ownerId);
  if (!ownerHex) return { conversionLevel: 0, navigationLevel: 0 };
  const levels = levelsOf(derived, ownerHex);
  return { conversionLevel: levels.conversion, navigationLevel: levels.navigation };
}

/** The DEFENDER's Defense level for a planet under attack: its owner's, 0 for a neutral
 *  planet. Suns have no equivalent: the server's sun combat reads no probe tech. */
export function defenderDefenceLevel(
  derived: StatsData,
  planet: { ownerId: Identity | null | undefined },
): number {
  const ownerHex = hexOfOrNull(planet.ownerId);
  return ownerHex ? levelsOf(derived, ownerHex).defense : 0;
}

/** The ATTACKER's Assault level for a launch: its owner's. */
export function attackerAssaultLevel(
  derived: StatsData,
  source: { ownerId: Identity | null | undefined },
): number {
  const ownerHex = hexOfOrNull(source.ownerId);
  return ownerHex ? levelsOf(derived, ownerHex).assault : 0;
}

/**
 * What each level costs on this planet, as a function of the level being left, mirroring the
 * server's `upgrade_cost_for`: the owner's Terraforming, wherever the planet stands. An
 * unowned planet pays the full price.
 *
 * The ladder is a function and not a number because the PRICE still moves with the level:
 * Terraforming takes a share off a base of 100 · level², so a discount that is constant in
 * percent is not constant in probes.
 */
export function upgradeCostLadder(
  derived: StatsData,
  planet: { ownerId: Identity | null | undefined },
): (level: number) => number {
  const ownerHex = hexOfOrNull(planet.ownerId);
  if (!ownerHex) return (level) => upgradeCost(level);
  const terraforming = levelsOf(derived, ownerHex).terraforming;
  return (level) => upgradeCostAtTerraforming(upgradeCost(level), terraforming);
}

/** What the NEXT level costs on this planet. One rung of `upgradeCostLadder`. */
export function effectiveUpgradeCost(
  derived: StatsData,
  planet: { level: number; ownerId: Identity | null | undefined },
): number {
  return upgradeCostLadder(derived, planet)(planet.level);
}

/**
 * The border toll a launch from `source` actually pays after its owner's Navigation,
 * mirroring the server's `toll_after_navigation`. `rawToll` comes from `crossLossPctFor`,
 * and an unreachable border comes back unchanged; see `tollAtNavigation`.
 */
export function launchToll(
  derived: StatsData,
  source: { ownerId: Identity | null | undefined },
  rawToll: number,
): number {
  if (rawToll === 0 || rawToll >= UNREACHABLE_LOSS_PCT) return rawToll;
  const ownerHex = hexOfOrNull(source.ownerId);
  if (!ownerHex) return rawToll;
  return tollAtNavigation(rawToll, levelsOf(derived, ownerHex).navigation);
}

/**
 * Probes one super-probe costs for a swarm launched from this planet, mirroring the
 * server's `superprobe_conversion_cost`. Thin wrapper over the spec, kept because the
 * arrival preview reads it directly.
 */
export function superProbeCost(
  derived: StatsData,
  planet: { ownerId: Identity | null | undefined },
): number {
  return unitCost("planet->sun", launchInputs(derived, planet).conversionLevel);
}

/**
 * Travel-time multiplier for a launch, mirroring the server's `swarm_speed_mult_in_field`:
 * the owner's Velocity, their Express for a swarm launched from one of their bases
 * (`fromBase`), and the Accelerator bases around the launch point over the Interdictor
 * bases around `target` (when known), all through the combined cap.
 */
export function velocityMultiplier(
  derived: StatsData,
  source: { positionX: number; positionY: number; ownerId: Identity | null | undefined },
  opts: { target?: { x: number; y: number }; fromBase?: boolean } = {},
): number {
  const ownerHex = hexOfOrNull(source.ownerId);
  if (!ownerHex) return 1;
  const levels = levelsOf(derived, ownerHex);
  const field = speedFieldMult(derived, { x: source.positionX, y: source.positionY }, opts.target ?? null, ownerHex);
  return capTechMult(
    techBonus(TECH_VELOCITY_PER_LEVEL, levels.velocity)
      * techBonus(TECH_EXPRESS_PER_LEVEL, opts.fromBase ? levels.express : 0)
      * field,
  );
}

/**
 * The border toll a Warp Gate jump from `source` into a gate at `exit` pays after the jump
 * loss: the usual toll from the source gate's galaxy into the exit gate's, after Navigation
 * as a launch from the source gate gets it. 0 when the exit gate stands in deep space, and
 * UNREACHABLE_LOSS_PCT into a closed galaxy. Each gate counts as standing in the galaxy
 * it is native to (`baseGalaxyId`). Mirror of the server's `jump_toll`.
 */
export function jumpToll(
  derived: StatsData,
  galaxies: readonly {
    galaxyId: bigint; centerX: number; centerY: number; crossLossPct: number; createdAt: { toMillis(): bigint };
  }[],
  source: {
    positionX: number; positionY: number; ownerId: Identity | null | undefined; raisedAt: { toMillis(): bigint };
  },
  exit: { x: number; y: number; raisedAtMs: number },
): number {
  const raw = crossLossPctFor(
    galaxies,
    baseGalaxyId(galaxies, source.positionX, source.positionY, Number(source.raisedAt.toMillis())),
    baseGalaxyId(galaxies, exit.x, exit.y, exit.raisedAtMs),
  );
  return launchToll(derived, source, raw);
}

/** A friendly Warp Gate for the jump selector: where it is, and whose it is. */
export interface FriendlyGate {
  id: bigint;
  x: number;
  y: number;
  ownerHex: string;
  /** When the gate was raised, which decides the galaxy it counts as standing in. */
  raisedAtMs: number;
  /** Percent a jump exiting here loses: less at an Anchor (`jumpLossPct`). */
  jumpLoss: number;
}

/**
 * Every Warp Gate that can be used as a jump exit by a player whose alliance is `myGroup`
 * (their own hex plus their clanmates'): a base running a Warp Gate or an Anchor (its owner
 * has the step open), owned by someone in the group, and supplied right now. The server's
 * `jump_check` refuses anything else. `base` is subscribed whole, so an ally's gates are
 * always all here. `players` resolves each owner's open steps.
 */
export function friendlyGates(
  bases: Iterable<BaseLike & {
    baseId: bigint; positionX: number; positionY: number; modules: number; ownerId?: Identity | null;
    raisedAt: { toMillis(): bigint };
  }>,
  myGroup: ReadonlySet<string>,
  nowMs: number,
  players: PlayerData,
): FriendlyGate[] {
  const out: FriendlyGate[] = [];
  for (const b of bases) {
    const ownerHex = hexOfOrNull(b.ownerId);
    if (!ownerHex || !myGroup.has(ownerHex)) continue;
    const running = baseEffectiveModules(players, b);
    if (!isWarpGate(running)) continue;
    if (baseSuperprobesNow(b, nowMs) <= 0) continue;
    out.push({
      id: b.baseId, x: b.positionX, y: b.positionY, ownerHex,
      raisedAtMs: Number(b.raisedAt.toMillis()), jumpLoss: jumpLossPct(running),
    });
  }
  return out;
}
