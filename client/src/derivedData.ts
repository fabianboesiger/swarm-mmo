// The derived aggregates the canvas draws from, and the tech bonuses read off them.
//
// A planet's production and swarm speed both depend on whether it sits inside the radius
// of a sun OR A BASE friendly to its owner, and that predicate needs three things at once:
// who owns the body, whether that owner is a clan-mate of the planet's owner, and the
// distance. It was written out three times in GameCanvas and re-derived from scratch a
// fourth time in PlanetMenus, straight off the `sun` and `clan_member` tables. The copies
// had already drifted on the Construction coefficient. This module is the one
// implementation; the Command Center keeps its own `InfluenceIndex` in
// commandCenterFacts.ts, which indexes a different set of sources for a different access
// pattern.
//
// Suns and bases share one list (`clanInfluence`/`soloInfluence`) rather than two, because
// the server asks one question (`pos_near_friendly_sun`) and every tech inherits the
// answer — a client that kept them apart would have two chances to disagree with it.
import { baseProjection, isWarpGate } from "./baseModules";
import { DbConnection } from "./generated";
import { superprobesOf } from "./units";
import type { Identity } from "spacetimedb";
import type { Base, BlackHole, Meteorite } from "./generated/types";
import {
  PRODUCTION_INTERVAL_MS,
  SUN_RADIUS,
  UNREACHABLE_LOSS_PCT,
  baseDrain,
  baseUpkeepPerTick,
  constructionInterval,
  productionPerTick,
  tollAtNavigation,
  upgradeCost,
  upgradeCostAtTerraforming,
} from "./constants";
import { unitCost } from "./launchSpec";
import { baseGalaxyId, crossLossPctFor } from "./gameLogic";
import { TECH_VELOCITY_PER_LEVEL } from "./balance.generated";
import { hexOf, hexOfOrNull } from "./identityHex";
import { PlanetIndex, type PlanetEntry } from "./planetIndex";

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
  /** player identity hex -> upgrade levels the previews need.
   *  `defense` is read for the DEFENDER of an attack and `assault` for the ATTACKER, not
   *  both for the acting player: the attack dial has to know how far a target's garrison
   *  counts for, and how far its own send does, before it can say what takes it. */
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
export interface BodyData {
  /** clan id -> the influence circles that clan's members project */
  clanInfluence: Map<number, InfluenceCircle[]>;
  /** owner hex -> the same, for clan-less ("solo") players */
  soloInfluence: Map<string, InfluenceCircle[]>;
  /** planet id -> grid position, level, galaxy and owner. Replaces the SDK's O(n) `find()`.
   *  Carries `ownerHex` for the same reason `sunById` does: a consumer resolving a planet
   *  id (`movements.ts`'s target-owner lookup, in particular) needs the owner and nothing
   *  else, and re-deriving it from a second lookup would defeat the point of this map. */
  planetById: ReadonlyMap<bigint, PlanetEntry>;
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
   * galaxy. No tech applies TO a base, but an owned one GRANTS a gate to what stands around
   * it — see `clanInfluence`/`soloInfluence`. Nothing that walks `planet` will find one.
   */
  baseByPos: Map<string, Base>;
  baseById: Map<bigint, Base>;
  /** galaxy id -> black hole. A black hole's identity is the galaxy it sits in, and the
   *  table is subscribed whole, so this is complete regardless of viewport. Replaces the
   *  SDK's O(n) `find()` in the two draw passes that resolve a relay's black-hole target
   *  and in `movements.ts`'s target-owner lookup. */
  blackHoleById: Map<bigint, BlackHole>;
}

/** The two sections together, as the draw passes and input handlers consume them. */
export type DerivedData = PlayerData & BodyData;

/**
 * One circle that opens the tech gate: a sun at SUN_RADIUS, or a base at its `baseProjection` radius.
 *
 * Carrying the radius per entry rather than implying a shared one is the whole reason suns
 * and bases share one list. The two sources are indistinguishable once they are in here,
 * which is exactly the server's rule — `pos_near_friendly_sun` asks one question and all
 * nine techs inherit the answer.
 */
export interface InfluenceCircle {
  x: number;
  y: number;
  /** Pre-squared, because the only thing that ever reads it is a squared-distance compare. */
  r2: number;
}

/** The tech levels a preview can need for any player, mine or someone else's. */
export interface TechLevels {
  velocity: number;
  construction: number;
  conversion: number;
  defense: number;
  assault: number;
  navigation: number;
  terraforming: number;
}

export function buildPlayerData(conn: DbConnection, myIdentity: string): PlayerData {
  // Per-player upgrade levels, owner hex -> levels. One row per player, named columns rather
  // than the row-per-upgrade shape of `player_upgrade` — that table is still the server's
  // source of truth, but this is the shape the client subscribes to, because holding it for
  // every player is the point.
  // `toughness` is deliberately not carried: it only changes what a garrison has left
  // after holding, which no preview reports.
  const playerUpgrades = new Map<string, TechLevels>();
  for (const t of conn.db.player_tech.iter()) {
    playerUpgrades.set(hexOf(t.playerId), {
      velocity: t.velocity,
      construction: t.construction,
      conversion: t.conversion,
      defense: t.defense,
      assault: t.assault,
      navigation: t.navigation,
      terraforming: t.terraforming,
    });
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
 * this whole rebuild. One-shot callers (a menu, a test) take the default, a fresh index.
 */
export function buildBodyData(
  conn: DbConnection,
  players: PlayerData,
  planetById: ReadonlyMap<bigint, PlanetEntry> = PlanetIndex.of(conn.db.planet.iter()).byId,
): BodyData {
  // Friendly influence: the circles inside which a tech bonus applies, grouped per clan for
  // clan members and per owner for clan-less players (so soloists still benefit from their
  // own). Suns and bases go in the same list on purpose — the server asks one question
  // (`pos_near_friendly_sun`) and every tech inherits the answer, so a client that kept them
  // apart would have two chances to disagree with it.
  const clanInfluence = new Map<number, InfluenceCircle[]>();
  const soloInfluence = new Map<string, InfluenceCircle[]>();
  const addInfluence = (ownerHex: string, c: InfluenceCircle) => {
    const clanId = players.playerClanMap.get(ownerHex);
    if (clanId !== undefined) {
      const arr = clanInfluence.get(clanId) || [];
      arr.push(c);
      clanInfluence.set(clanId, arr);
    } else {
      const arr = soloInfluence.get(ownerHex) || [];
      arr.push(c);
      soloInfluence.set(ownerHex, arr);
    }
  };

  const sunOwnerHexByPos = new Map<string, string | null>();
  const sunById = new Map<bigint, { x: number; y: number; ownerHex: string | null; galaxyId: bigint }>();
  const SUN_R2 = SUN_RADIUS * SUN_RADIUS;
  for (const sun of conn.db.sun2.iter()) {
    const sunOwnerHex = hexOfOrNull(sun.ownerId);
    sunOwnerHexByPos.set(`${sun.positionX},${sun.positionY}`, sunOwnerHex);
    sunById.set(sun.sunId, { x: sun.positionX, y: sun.positionY, ownerHex: sunOwnerHex, galaxyId: sun.galaxyId });
    if (!sun.ownerId) continue;
    addInfluence(hexOf(sun.ownerId), { x: sun.positionX, y: sun.positionY, r2: SUN_R2 });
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
    // A base projects the same gate a sun does, out to its level. A neutral or dormant one
    // projects nothing, exactly like a neutral sun (see `baseProjects`).
    const r = baseProjection(b);
    if (!b.ownerId || r === null) continue;
    addInfluence(hexOf(b.ownerId), { x: b.positionX, y: b.positionY, r2: r * r });
  }

  const blackHoleById = new Map<bigint, BlackHole>();
  for (const bh of conn.db.black_hole.iter()) {
    blackHoleById.set(bh.galaxyId, bh);
  }

  return {
    clanInfluence, soloInfluence, planetById,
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

/**
 * The circles that confer a tech bonus on a body owned by `ownerHex`: friendly suns and
 * friendly bases together. Clan members share their clan's; clan-less players use their own.
 */
export function friendlyInfluenceForOwner(
  derived: DerivedData,
  ownerHex: string,
): InfluenceCircle[] | undefined {
  const clanId = derived.playerClanMap.get(ownerHex);
  if (clanId !== undefined) return derived.clanInfluence.get(clanId);
  return derived.soloInfluence.get(ownerHex);
}

/**
 * Whether (x, y) sits inside the radius of a sun or a base friendly to `ownerHex`. The
 * single gate on every tech bonus: outside one, no upgrade does anything — which is what
 * the server's `pos_near_friendly_sun` enforces for all nine techs at once.
 *
 * A boolean, not a count, and that is the mechanic and not an optimisation: the bonus does
 * NOT stack. A planet covered by a sun and two level-10 bases gets exactly what one circle
 * gives it. Returning early on the first hit is what makes that true by construction.
 *
 * The name still says "sun" because the server's predicate does, and because the Command
 * Center's `near_friendly_sun` filter is pinned on the wire at id 18 (shared/balance.json).
 * Read it as "near friendly influence"; a base inside its radius is a sun for this purpose.
 */
export function nearFriendlySun(derived: DerivedData, ownerHex: string, x: number, y: number): boolean {
  const circles = friendlyInfluenceForOwner(derived, ownerHex);
  if (!circles) return false;
  for (const c of circles) {
    const dx = x - c.x;
    const dy = y - c.y;
    if (dx * dx + dy * dy <= c.r2) return true;
  }
  return false;
}

/**
 * Effective production interval and rate for a planet, derived from cached
 * upgrade/sun aggregates. Returns [interval, rate]; base values for unowned
 * planets or owners not near a friendly sun. The rate is always the base rate;
 * only the Construction upgrade (interval) varies near a friendly sun. A meteorite
 * produces nothing, mirroring the server's `effective_interval_and_rate`.
 */
export function effectiveStats(
  derived: DerivedData,
  planet: { planetId: bigint; positionX: number; positionY: number; level: number; ownerId: Identity | null | undefined },
): [number, number] {
  const base = productionPerTick(planet.level);
  const ownerHex = hexOfOrNull(planet.ownerId);
  if (!ownerHex || !nearFriendlySun(derived, ownerHex, planet.positionX, planet.positionY)) {
    return [PRODUCTION_INTERVAL_MS, base];
  }
  return [constructionInterval(derived.playerUpgrades.get(ownerHex)?.construction ?? 0), base];
}

/**
 * Everything `effectiveStats` reads for a planet owned by `ownerHex` that is not on the
 * planet's own row: the owner's friendly circles and Construction level. Two calls return
 * the same string exactly when every such planet would get the same answer from both, which
 * is what lets a `RowMemo` keep a planet's stats until its row or this key changes.
 */
export function productionInputsKey(derived: DerivedData, ownerHex: string): string {
  const construction = derived.playerUpgrades.get(ownerHex)?.construction ?? 0;
  const circles = friendlyInfluenceForOwner(derived, ownerHex) ?? [];
  return `${ownerHex}|${construction}|${circles.map((c) => `${c.x},${c.y},${c.r2}`).join(";")}`;
}

/**
 * The circumstantial inputs every `launchSpec` rule takes for a source: whether the launch
 * point sits inside a friendly sun's radius, and the levels of the two techs that price a
 * send from it.
 *
 * Resolving them here, once, is what lets the attack menu, the drag preview and the
 * Command Center's fact builder all reach the same floors as the server's launch
 * reducers — they differ only in which pairing they then ask about.
 */
export function launchInputs(
  derived: DerivedData,
  body: { positionX: number; positionY: number; ownerId: Identity | null | undefined },
): { nearFriendlySun: boolean; conversionLevel: number; navigationLevel: number } {
  const ownerHex = hexOfOrNull(body.ownerId);
  if (!ownerHex || !nearFriendlySun(derived, ownerHex, body.positionX, body.positionY)) {
    return { nearFriendlySun: false, conversionLevel: 0, navigationLevel: 0 };
  }
  const levels = derived.playerUpgrades.get(ownerHex);
  return {
    nearFriendlySun: true,
    conversionLevel: levels?.conversion ?? 0,
    navigationLevel: levels?.navigation ?? 0,
  };
}

/**
 * The DEFENDER's Defense level for a planet under attack, mirroring the server's
 * `planet_near_friendly_sun` gate at arrival: the bonus counts only for an owned planet
 * inside the radius of a sun its own owner or one of their allies holds. 0 for a neutral
 * planet and for one out in the open, which is the same as no bonus.
 *
 * The counterpart of `launchInputs` for the far end of an attack. Suns have no equivalent:
 * the server's sun combat never reads a tech level.
 */
export function defenderDefenceLevel(
  derived: DerivedData,
  planet: { positionX: number; positionY: number; ownerId: Identity | null | undefined },
): number {
  const ownerHex = hexOfOrNull(planet.ownerId);
  if (!ownerHex || !nearFriendlySun(derived, ownerHex, planet.positionX, planet.positionY)) return 0;
  return derived.playerUpgrades.get(ownerHex)?.defense ?? 0;
}

/**
 * The ATTACKER's Assault level for a launch, mirroring the server's re-resolve on arrival:
 * the bonus counts only when the launch point sits inside the radius of a sun its own owner
 * or an ally holds. The mirror of `defenderDefenceLevel` at the near end of an attack.
 *
 * Suns have no equivalent, for the same reason: the server's sun combat reads no tech level.
 */
export function attackerAssaultLevel(
  derived: DerivedData,
  source: { positionX: number; positionY: number; ownerId: Identity | null | undefined },
): number {
  const ownerHex = hexOfOrNull(source.ownerId);
  if (!ownerHex || !nearFriendlySun(derived, ownerHex, source.positionX, source.positionY)) return 0;
  return derived.playerUpgrades.get(ownerHex)?.assault ?? 0;
}

/**
 * What each level costs on this planet, as a function of the level being left, mirroring the
 * server's `upgrade_cost_near`.
 *
 * The gate is the planet's own position, not the acting player's: a level is bought on the
 * planet, so it is that planet's sun that discounts it. Both circumstantial inputs are
 * resolved once and closed over, which is what makes the returned ladder valid for every
 * level this planet will ever buy: a planet does not move, so neither its proximity to a
 * friendly sun nor its owner's Terraforming level changes as it climbs. The server's own
 * climb hoists `planet_near_friendly_sun` out of its `while` for the same reason.
 *
 * The ladder is a function and not a number because the PRICE still moves with the level:
 * Terraforming takes a share off a base of 100 · level², so a discount that is
 * constant in percent is not constant in probes.
 */
export function upgradeCostLadder(
  derived: DerivedData,
  planet: { positionX: number; positionY: number; ownerId: Identity | null | undefined },
): (level: number) => number {
  const ownerHex = hexOfOrNull(planet.ownerId);
  if (!ownerHex || !nearFriendlySun(derived, ownerHex, planet.positionX, planet.positionY)) {
    return (level) => upgradeCost(level);
  }
  const terraforming = derived.playerUpgrades.get(ownerHex)?.terraforming ?? 0;
  return (level) => upgradeCostAtTerraforming(upgradeCost(level), terraforming);
}

/** What the NEXT level costs on this planet. One rung of `upgradeCostLadder`. */
export function effectiveUpgradeCost(
  derived: DerivedData,
  planet: { level: number; positionX: number; positionY: number; ownerId: Identity | null | undefined },
): number {
  return upgradeCostLadder(derived, planet)(planet.level);
}

/**
 * The border toll a launch from `source` actually pays, mirroring the server's
 * `toll_after_navigation`.
 *
 * Its own resolver rather than a third field on `launchInputs`, because the gate is not the
 * same one. `launchInputs` answers a question about CONVERSION, and a sun source is
 * deliberately excluded from that — it launches super-probes it already holds, so nothing
 * converts on the way out. A sun crossing a border pays the toll like anything else, and it
 * sits inside its own radius, so Navigation applies to it.
 *
 * `rawToll` comes from `crossLossPctFor`, and an unreachable border comes back unchanged;
 * see `tollAtNavigation`.
 */
export function launchToll(
  derived: DerivedData,
  source: { positionX: number; positionY: number; ownerId: Identity | null | undefined },
  rawToll: number,
): number {
  if (rawToll === 0 || rawToll >= UNREACHABLE_LOSS_PCT) return rawToll;
  const ownerHex = hexOfOrNull(source.ownerId);
  if (!ownerHex || !nearFriendlySun(derived, ownerHex, source.positionX, source.positionY)) {
    return rawToll;
  }
  return tollAtNavigation(rawToll, derived.playerUpgrades.get(ownerHex)?.navigation ?? 0);
}

/**
 * Probes one super-probe costs for a swarm launched from this planet, mirroring the
 * server's `superprobe_conversion_cost`. Thin wrapper over the spec, kept because the
 * arrival preview reads it directly.
 */
export function superProbeCost(
  derived: DerivedData,
  planet: { positionX: number; positionY: number; ownerId: Identity | null | undefined },
): number {
  const { nearFriendlySun: near, conversionLevel } = launchInputs(derived, planet);
  return unitCost("planet->sun", near, conversionLevel);
}

/**
 * Velocity travel-time multiplier for a launch, mirroring the server: the Velocity
 * upgrade (`1 + TECH_VELOCITY_PER_LEVEL·level`) applies whenever the launch point is near a friendly
 * sun, whether the swarm leaves from a planet or from the sun itself. Returns 1
 * otherwise.
 */
export function velocityMultiplier(
  derived: DerivedData,
  source: { positionX: number; positionY: number; ownerId: Identity | null | undefined },
): number {
  const ownerHex = hexOfOrNull(source.ownerId);
  if (!ownerHex || !nearFriendlySun(derived, ownerHex, source.positionX, source.positionY)) return 1;
  return 1 + TECH_VELOCITY_PER_LEVEL * (derived.playerUpgrades.get(ownerHex)?.velocity ?? 0);
}


/**
 * The border toll a Warp Gate jump from `source` into a gate at `exit` pays after the jump
 * loss: the usual toll from the source gate's galaxy into the exit gate's, after Navigation
 * as a launch from the source gate gets it. 0 when the exit gate stands in deep space, and
 * UNREACHABLE_LOSS_PCT into a closed galaxy. Each gate counts as standing in the galaxy
 * it is native to (`baseGalaxyId`). Mirror of the server's `jump_toll`.
 */
export function jumpToll(
  derived: DerivedData,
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
}

/**
 * Every Warp Gate that can be used as a jump exit by a player whose alliance is `myGroup`
 * (their own hex plus their clanmates'): a base on the launch line's last step, owned by
 * someone in the group, and supplied right now. The server's `jump_check` refuses anything
 * else. `base` is subscribed whole, so an ally's gates are always all here.
 */
export function friendlyGates(
  bases: Iterable<BaseLike & {
    baseId: bigint; positionX: number; positionY: number; modules: number; ownerId?: Identity | null;
    raisedAt: { toMillis(): bigint };
  }>,
  myGroup: ReadonlySet<string>,
  nowMs: number,
): FriendlyGate[] {
  const out: FriendlyGate[] = [];
  for (const b of bases) {
    const ownerHex = hexOfOrNull(b.ownerId);
    if (!ownerHex || !myGroup.has(ownerHex)) continue;
    if (!isWarpGate(b.modules)) continue;
    if (baseSuperprobesNow(b, nowMs) <= 0) continue;
    out.push({ id: b.baseId, x: b.positionX, y: b.positionY, ownerHex, raisedAtMs: Number(b.raisedAt.toMillis()) });
  }
  return out;
}
