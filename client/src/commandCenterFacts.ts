// Turns the local SpacetimeDB cache into the flat `BodyFacts` rows the Command
// Center evaluator works on. Kept out of the panel so the panel is only layout, and
// so the expensive parts (spatial lookups, live probe counts) live in one place.
//
// These are PREVIEW facts. Two things make them approximate, both deliberately:
// probe counts are extrapolated from the last materialized tick the same way the
// radial menus do it, and the player only has their own bodies subscribed, so an
// ally's sun that is off-screen cannot be seen. The server re-derives everything
// from authoritative state when Apply runs.
import { DbConnection } from "./generated";
import type { Identity } from "spacetimedb";
import { probesOf } from "./units";
import { MAX_LEVEL, upgradeCost, productionPerTick, constructionInterval, BLACK_HOLE_COLLAPSE_THRESHOLD, sunControlMet, tollAtNavigation, upgradeCostAtTerraforming, baseUpgradeCost } from "./constants";
import { baseProjection, fieldBasesOf, fieldMult, fieldTotalsAt } from "./baseModules";
import { computeProbes, countGalaxySunControl, galaxyLossPct, type SunControlInput } from "./gameLogic";
import { baseSuperprobesNow, buildPlayerData, isAllied, levelLookup, levelsOf, ownerOpenFit } from "./derivedData";
import { getAllianceHexes } from "./dbHelpers";
import { CellGrid } from "./cellGrid";
import { hexKey, hexOf, hexOfOrNull, identityIs } from "./identityHex";
import {
  FLOOR_UNREACHABLE,
  SUN_RADIUS,
  getAction,
  queryLaunchKind,
  queryRelayKind,
  type BodyFacts,
  type FactNeeds,
  type Query,
  targetPlayerFor,
} from "./commandCenter";
import { payloadFloor, planetRelayThresholdRange, relayThresholdRange } from "./launchSpec";
import { bodyOwnerHex, napBlocks } from "./nap";

/**
 * The two floors a body's action is gated on, from the query's pairings and the body's own
 * circumstances. Both come from `launchSpec`, so they are the numbers the server's launch
 * reducer and automation setter will actually use — mirror of `body_floors`.
 *
 * The two tolls are separate and must not be collapsed. A launch pays the border after the
 * owner's Navigation; a standing relay is held to the undiscounted one, because the order
 * goes on firing after the sun that granted the discount changes hands. Mirror of the
 * server's `BorderTolls`.
 *
 * `level` is the source's own level — 0 for a sun, which has none and whose relay kinds
 * ("sun->sun", "sun->blackhole") ignore it. Only a planet-sourced relay ("planet->planet",
 * "planet->sun") is additionally held to `sourceLevelFloor(level)`, mirroring the server's
 * `planet_relay_threshold_range`.
 */
/** The query's two pairings, resolved once per rebuild rather than once per body. */
interface QueryKinds {
  launch: ReturnType<typeof queryLaunchKind>;
  relay: ReturnType<typeof queryRelayKind>;
}

function queryKinds(q: Query): QueryKinds {
  return { launch: queryLaunchKind(q), relay: queryRelayKind(q) };
}

function bodyFloors(
  { launch, relay }: QueryKinds,
  conversionLevel: number,
  navigationLevel: number,
  lossPct: number,
  level: number,
): { payloadFloor: number; thresholdFloor: number } {
  const launchToll = tollAtNavigation(lossPct, navigationLevel);
  const relayRange =
    relay === "planet->planet" || relay === "planet->sun"
      ? planetRelayThresholdRange(relay, lossPct, level)
      : relay
        ? relayThresholdRange(relay, lossPct)
        : null;
  return {
    payloadFloor: launch
      ? payloadFloor(launch, conversionLevel, launchToll) ?? FLOOR_UNREACHABLE
      : 0,
    thresholdFloor: relay ? relayRange?.[0] ?? FLOOR_UNREACHABLE : 0,
  };
}

export interface SunPoint {
  id: bigint;
  x: number;
  y: number;
  galaxyId: bigint;
}

/** A friendly base's gate: its centre and the square of its `baseProjection` radius. */
export interface BasePoint {
  x: number;
  y: number;
  r2: number;
}

/**
 * "Is (x, y) inside a friendly sun's or a friendly base's radius" — the Command Center's
 * copy of `pos_near_friendly_sun`, answered once per owned planet per rebuild. A plain
 * location fact for the "near friendly sun" filters; no tech is gated on it.
 *
 * Two structures and not one, because the two sources are nothing alike in cardinality. An
 * alliance holds hundreds of suns, so a linear scan would be O(planets x suns) — the empire
 * size this index exists for. It holds a handful of bases: only a supplied base projects,
 * and keeping one supplied costs its level in super-probes every minute, so a bucket lookup
 * would cost more in key hashing than the scan it saves. Folding bases into the grid would also force the cell size from 2*SUN_RADIUS up to
 * 2*baseRadius(MAX_LEVEL), widening every sun cell by half again for those few rows.
 *
 * The answer is one boolean OR, which is what makes the bonus non-stackable: a planet inside
 * a sun's radius and two bases' radii reads exactly like one inside a single circle. Mirror
 * of `nearFriendlySun` in derivedData.ts — these copies have drifted before, hence the
 * agreement test in commandCenterFacts.test.ts.
 *
 * Exported for that test only; `collectBodies` is the real entry point.
 */
export class InfluenceIndex {
  // Cell size 2*SUN_RADIUS means the 3x3 block around a point always covers the full sun
  // radius, so no sun candidate is ever missed. It says nothing about bases, which is
  // precisely why they are not in here.
  private readonly suns = new CellGrid<SunPoint>(SUN_RADIUS * 2);
  private readonly bases: BasePoint[];

  constructor(suns: SunPoint[], bases: BasePoint[]) {
    for (const s of suns) this.suns.add(s.x, s.y, s);
    this.bases = bases;
  }

  covers(x: number, y: number): boolean {
    const inSun = this.suns.someNear(x, y, (s) => {
      const ex = s.x - x;
      const ey = s.y - y;
      return ex * ex + ey * ey <= SUN_RADIUS * SUN_RADIUS;
    });
    if (inSun) return true;
    for (const b of this.bases) {
      const ex = b.x - x;
      const ey = b.y - y;
      if (ex * ex + ey * ey <= b.r2) return true;
    }
    return false;
  }
}

/**
 * Points bucketed on a grid of `radius`-sized cells, for counting how many lie within
 * `radius` of a position without walking all of them: the 3x3 block of cells around a
 * point always covers the full radius.
 */
export class PointGrid {
  private readonly grid: CellGrid<{ x: number; y: number }>;
  private readonly radius: number;

  constructor(points: { x: number; y: number }[], radius: number) {
    this.radius = radius;
    this.grid = new CellGrid(radius);
    for (const p of points) this.grid.add(p.x, p.y, p);
  }

  countWithin(x: number, y: number): number {
    const r2 = this.radius * this.radius;
    let n = 0;
    this.grid.someNear(x, y, (p) => {
      const ex = p.x - x;
      const ey = p.y - y;
      if (ex * ex + ey * ey <= r2) n++;
      return false;
    });
    return n;
  }
}

/**
 * Nearest sun to (x, y) among `suns`, lowest id on a tie. Mirror of `nearest_sun_id`.
 *
 * The tie is compared explicitly rather than left to whichever candidate came first in
 * `suns`. This side walks the local row cache and the server walks a btree index, so with
 * "first wins" two equidistant friendly suns resolved differently on the two sides and the
 * preview named a target Apply did not use.
 *
 * Exported for the unit test only; `collectBodies` is the real entry point.
 */
export function nearestSun(suns: SunPoint[], x: number, y: number): bigint {
  let bestId = 0n;
  let bestD2 = Infinity;
  for (const s of suns) {
    const dx = s.x - x;
    const dy = s.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestD2 || (d2 === bestD2 && s.id < bestId)) {
      bestD2 = d2;
      bestId = s.id;
    }
  }
  return bestId;
}

/**
 * `now` is passed in rather than read here so this stays a pure function of its
 * inputs: probe counts are extrapolated from each body's last materialized tick, and
 * a hidden wall-clock read would make the result unstable across a re-render.
 */
export function collectBodies(
  conn: DbConnection,
  myIdentity: string,
  query: Query,
  needs: FactNeeds,
  now: number,
  pickedGalaxyId: bigint | null = null
): BodyFacts[] {
  const subject = query.subject;
  const allyHexes = getAllianceHexes(conn, myIdentity);

  if (subject === "blackhole") return collectBlackHoles(conn, myIdentity, allyHexes, needs);
  // Placed above the friendly-sun / picked-target setup below, the same way the
  // black-hole early-return already sits above it: a base query never reads either, so
  // it should not pay for building them.
  if (subject === "base") return collectBases(conn, myIdentity, now);

  // Suns owned by the player or a clan-mate, which is what "friendly" means for
  // both the proximity bonus and the relay target.
  const friendlySuns: SunPoint[] = [];
  for (const sun of conn.db.sun2.iter()) {
    const hex = hexOfOrNull(sun.ownerId);
    if (!hex || !allyHexes.has(hex)) continue;
    friendlySuns.push({ id: sun.sunId, x: sun.positionX, y: sun.positionY, galaxyId: sun.galaxyId });
  }

  // The picked target galaxy's border toll, resolved once for the whole slice like the
  // server's `SliceContext` does. Only bodies outside that galaxy pay it; the per-body
  // targeting actions never cross a border, so this is the only toll a slice can charge.
  // The one target the whole request aims at, a picked body or a named player, priced at
  // the hostile rate when another player holds it. Mirrors `SliceContext.fixed_target_hostile`.
  const hostile = (hex: string | null) => hex !== null && !allyHexes.has(hex);
  const namedPlayer = targetPlayerFor(query);
  const picked: PickedTarget = {
    galaxyId: pickedGalaxyId,
    toll: pickedGalaxyId === null ? 0 : galaxyLossPct(conn.db.galaxy.iter(), pickedGalaxyId),
    hostile:
      namedPlayer !== ""
        ? hostile(namedPlayer)
        : getAction(query.action)?.target !== undefined && query.targetId !== 0n
          ? hostile(bodyOwnerHex(conn, query.targetIsSun ? "sun" : "planet", query.targetId))
          : false,
  };

  if (subject === "sun") return collectSuns(conn, myIdentity, allyHexes, query, needs, picked, now);
  return collectPlanets(conn, myIdentity, allyHexes, friendlySuns, query, needs, now, picked);
}

/** The map-picked target galaxy and its border toll, resolved once per slice. */
interface PickedTarget {
  galaxyId: bigint | null;
  toll: number;
  /** Another player holds the request's one target. */
  hostile: boolean;
}

/** What a body in `galaxyId` pays to reach the picked target: nothing when it is already
 *  in that galaxy, or when the action needs no picked target at all. */
function tollForBody(picked: PickedTarget, galaxyId: bigint): number {
  return picked.galaxyId !== null && picked.galaxyId !== galaxyId ? picked.toll : 0;
}

function collectPlanets(
  conn: DbConnection,
  myIdentity: string,
  allyHexes: Set<string>,
  friendlySuns: SunPoint[],
  query: Query,
  needs: FactNeeds,
  now: number,
  picked: PickedTarget
): BodyFacts[] {
  const kinds = queryKinds(query);
  // Bases friendly to the caller, projecting the same gate a sun does out to their level.
  // Walked here and not in `collectBodies` because only this subject reads them — the same
  // reasoning that keeps the base and black-hole branches above the friendly-sun setup.
  //
  // `base` is subscribed whole (db.ts), so unlike the sun list this one is complete at every
  // zoom and in every viewport: no ally's base is ever missed the way an off-screen ally sun
  // can be. That makes this half of the preview strictly more accurate than the other.
  // Every player's tech and clan, because what a base does depends on its owner's.
  const players = buildPlayerData(conn, myIdentity);
  const friendlyBases: BasePoint[] = [];
  for (const base of conn.db.base.iter()) {
    const hex = hexOfOrNull(base.ownerId);
    if (!hex || !allyHexes.has(hex)) continue;
    const r = baseProjection(base, ownerOpenFit(players, hex));
    if (r === null) continue;
    friendlyBases.push({ x: base.positionX, y: base.positionY, r2: r * r });
  }
  const grid = new InfluenceIndex(friendlySuns, friendlyBases);
  // Habitat and Siphon decide the production interval, so the probe count reads them
  // whether a filter asked for anything or not.
  const fields = fieldBasesOf(conn.db.base.iter(), (b) => hexOfOrNull(b.ownerId as Identity | null), (o) => levelLookup(players, o));
  const allied = (a: string, b: string) => isAllied(players, a, b);

  // Friendly suns bucketed by galaxy: "nearest friendly sun" never crosses a
  // galaxy border, because a cross-galaxy launch loses most of the swarm.
  const sunsByGalaxy = new Map<string, SunPoint[]>();
  if (needs.nearestTarget) {
    for (const s of friendlySuns) {
      const key = s.galaxyId.toString();
      const bucket = sunsByGalaxy.get(key);
      if (bucket) bucket.push(s);
      else sunsByGalaxy.set(key, [s]);
    }
  }

  const attacked = new Set<bigint>();
  if (needs.underAttack) {
    for (const s of conn.db.swarm.iter()) {
      if (s.targetSunId !== 0n || s.targetPlanetId === 0n) continue;
      if (allyHexes.has(hexOf(s.ownerId))) continue;
      attacked.add(s.targetPlanetId);
    }
  }

  const upgradeAuto = new Set<bigint>();
  for (const a of conn.db.upgrade_automation.iter()) upgradeAuto.add(a.planetId);
  const attackAuto = new Map<bigint, { target: bigint; tier: "same" | "upper" | "base"; threshold: number }>();
  for (const a of conn.db.attack_automation.iter()) {
    // Three legal targets, not two: a planet relay can also aim at a base, which is
    // neither "same tier" nor "the tier above" — see `BodyFacts.autoTargetTier`.
    const tier = a.targetSunId !== 0n ? "upper" : a.targetBaseId !== 0n ? "base" : "same";
    const target = a.targetSunId !== 0n ? a.targetSunId : a.targetBaseId !== 0n ? a.targetBaseId : a.targetPlanetId;
    attackAuto.set(a.sourcePlanetId, { target, tier, threshold: a.threshold });
  }

  // Probe techs apply to every planet the owner holds (mirror of
  // `effective_interval_and_rate`, `upgrade_cost_for` and the launch floors).
  const { construction, conversion, navigation, terraforming } = levelsOf(players, myIdentity);
  const out: BodyFacts[] = [];
  const me = hexKey(myIdentity);
  for (const p of conn.db.planet.iter()) {
    if (!identityIs(p.ownerId, me)) continue;
    const rate = productionPerTick(p.level);
    const [habitat, siphon] = rate === 0 || fields.length === 0
      ? [1, 1]
      : fieldTotalsAt(fields, p.positionX, p.positionY, ["habitat", "siphon"], myIdentity, null, allied);
    const interval = constructionInterval(construction, fieldMult(habitat, siphon));
    const elapsed = Math.max(0, now - Number(p.lastUpdateTick.toMillis()));
    const probes = computeProbes(
      probesOf(p), p.level, true, elapsed, interval, rate
    );
    const auto = attackAuto.get(p.planetId);

    out.push({
      id: p.planetId,
      probes,
      level: p.level,
      galaxyId: p.galaxyId,
      x: p.positionX,
      y: p.positionY,
      // The preview has to quote the price Apply will charge, Terraforming included.
      upgradeCost: p.level >= MAX_LEVEL ? 0 : upgradeCostAtTerraforming(upgradeCost(p.level), terraforming),
      hasUpgradeAuto: upgradeAuto.has(p.planetId),
      hasAttackAuto: auto !== undefined,
      autoTargetId: auto?.target ?? 0n,
      autoTargetTier: auto?.tier ?? "same",
      autoThreshold: auto?.threshold ?? 0,
      nearFriendlySun: grid.covers(p.positionX, p.positionY),
      underAttack: attacked.has(p.planetId),
      ownerRel: "mine",
      nearbyPlanets: 0,
      sunControlPct: 0,
      collapseReady: false,
      nearestTarget: needs.nearestTarget
        ? nearestSun(sunsByGalaxy.get(p.galaxyId.toString()) ?? [], p.positionX, p.positionY)
        : 0n,
      ...bodyFloors(kinds, conversion, navigation, tollForBody(picked, p.galaxyId), p.level),
      targetHostile: picked.hostile,
    });
  }
  return out;
}

function collectSuns(
  conn: DbConnection,
  myIdentity: string,
  allyHexes: Set<string>,
  query: Query,
  needs: FactNeeds,
  picked: PickedTarget,
  now: number
): BodyFacts[] {
  const kinds = queryKinds(query);
  const attacked = new Set<bigint>();
  if (needs.underAttack) {
    // A sun can be hit from either tier: a planet's converted swarm, or another
    // sun's relay. A sun-swarm row aimed at a black hole carries a GALAXY id in
    // `targetSunId`, so the flag has to be checked first.
    for (const s of conn.db.swarm.iter()) {
      if (s.targetSunId === 0n) continue;
      if (allyHexes.has(hexOf(s.ownerId))) continue;
      attacked.add(s.targetSunId);
    }
    for (const s of conn.db.sun_swarm2.iter()) {
      if (s.targetBlackHole) continue;
      if (allyHexes.has(hexOf(s.ownerId))) continue;
      attacked.add(s.targetSunId);
    }
  }

  // A sun's relay has only two shapes, sun-to-sun or sun-to-black-hole; a sun cannot
  // relay into a base.
  const relays = new Map<bigint, { target: bigint; tier: "same" | "upper"; threshold: number }>();
  for (const a of conn.db.sun_attack_automation.iter()) {
    relays.set(a.sourceSunId, {
      target: a.targetSunId,
      tier: a.targetBlackHole ? "upper" : "same",
      threshold: a.threshold,
    });
  }

  const myPlanets: { x: number; y: number }[] = [];
  if (needs.nearbyPlanets) {
    for (const p of conn.db.planet.iter()) {
      if (hexOfOrNull(p.ownerId) === myIdentity) myPlanets.push({ x: p.positionX, y: p.positionY });
    }
  }

  // Bucketed so the per-sun count below is not a walk of every owned planet per sun.
  const myPlanetGrid = new PointGrid(myPlanets, SUN_RADIUS);

  const galaxiesWithBlackHole = new Set<bigint>();
  // Galaxies whose black hole another player holds: feeding one is an attack.
  const hostileBlackHoles = new Set<bigint>();
  for (const bh of conn.db.black_hole.iter()) {
    // A pact partner's black hole is no target, as on the server.
    const ownerHex = bh.ownerId ? hexOf(bh.ownerId) : null;
    if (!needs.nearestTarget || !napBlocks(conn, myIdentity, ownerHex, now)) galaxiesWithBlackHole.add(bh.galaxyId);
    if (ownerHex !== null && !allyHexes.has(ownerHex)) hostileBlackHoles.add(bh.galaxyId);
  }

  const navigation = levelsOf(buildPlayerData(conn, myIdentity), myIdentity).navigation;
  const out: BodyFacts[] = [];
  for (const s of conn.db.sun2.iter()) {
    if (hexOfOrNull(s.ownerId) !== myIdentity) continue;
    const relay = relays.get(s.sunId);
    out.push({
      id: s.sunId,
      probes: probesOf(s),
      level: 0,
      galaxyId: s.galaxyId,
      x: s.positionX,
      y: s.positionY,
      upgradeCost: 0,
      hasUpgradeAuto: false,
      hasAttackAuto: relay !== undefined,
      autoTargetId: relay?.target ?? 0n,
      autoTargetTier: relay?.tier ?? "same",
      autoThreshold: relay?.threshold ?? 0,
      nearFriendlySun: false,
      underAttack: attacked.has(s.sunId),
      ownerRel: "mine",
      nearbyPlanets: needs.nearbyPlanets ? myPlanetGrid.countWithin(s.positionX, s.positionY) : 0,
      sunControlPct: 0,
      collapseReady: false,
      // A sun's per-body target is its own galaxy's black hole, identified by the
      // galaxy id (black holes are keyed by galaxy).
      nearestTarget: galaxiesWithBlackHole.has(s.galaxyId) ? s.galaxyId : 0n,
      // A sun launches super-probes it already holds, so nothing converts on the way out:
      // its pairings ignore Conversion. Navigation applies to it as to any launch.
      // A sun has no level; its own relay kinds ("sun->sun", "sun->blackhole") ignore it.
      ...bodyFloors(kinds, 0, navigation, tollForBody(picked, s.galaxyId), 0),
      targetHostile:
        picked.hostile ||
        (needs.nearestTarget && galaxiesWithBlackHole.has(s.galaxyId) && hostileBlackHoles.has(s.galaxyId)),
    });
  }
  return out;
}

function collectBlackHoles(
  conn: DbConnection,
  myIdentity: string,
  allyHexes: Set<string>,
  needs: FactNeeds
): BodyFacts[] {
  // Sun control needs every sun of the galaxy, not just the player's, which is why
  // the panel widens its subscription for this subject. Note this loop runs over
  // every black hole in the world (that table is global), so the widened
  // subscription genuinely needs every galaxy's suns, not just the current one.
  //
  // Bucketed by galaxy up front: `countGalaxySunControl` scans whatever array it is
  // given, so passing the full list once per black hole made this O(galaxies x suns).
  const sunsByGalaxy = new Map<bigint, SunControlInput[]>();
  if (needs.sunControl) {
    for (const s of conn.db.sun2.iter()) {
      let arr = sunsByGalaxy.get(s.galaxyId);
      if (!arr) { arr = []; sunsByGalaxy.set(s.galaxyId, arr); }
      arr.push({ galaxyId: s.galaxyId, ownerHex: hexOfOrNull(s.ownerId) });
    }
  }

  const out: BodyFacts[] = [];
  for (const bh of conn.db.black_hole.iter()) {
    const ownerHex = hexOfOrNull(bh.ownerId) ?? null;
    const ownerRel: BodyFacts["ownerRel"] =
      ownerHex === null ? "neutral" : ownerHex === myIdentity ? "mine" : "hostile";

    let sunControlPct = 0;
    let collapseReady = false;
    if (needs.sunControl) {
      const galaxySuns = sunsByGalaxy.get(bh.galaxyId) ?? [];
      const { friendly, total } = countGalaxySunControl(galaxySuns, bh.galaxyId, allyHexes);
      sunControlPct = total === 0 ? 0 : Math.floor((friendly * 100) / total);
      collapseReady =
        ownerRel === "mine" &&
        probesOf(bh) >= BLACK_HOLE_COLLAPSE_THRESHOLD &&
        sunControlMet(friendly, total);
    }

    out.push({
      // Black holes are keyed by galaxy, so that id is their identity everywhere.
      id: bh.galaxyId,
      probes: probesOf(bh),
      level: 0,
      galaxyId: bh.galaxyId,
      x: bh.positionX,
      y: bh.positionY,
      upgradeCost: 0,
      hasUpgradeAuto: false,
      hasAttackAuto: false,
      autoTargetId: 0n,
      autoTargetTier: "same",
      autoThreshold: 0,
      nearFriendlySun: false,
      underAttack: false,
      ownerRel,
      nearbyPlanets: 0,
      sunControlPct,
      collapseReady,
      nearestTarget: 0n,
      // Black holes take no action, so no floor applies.
      payloadFloor: 0,
      thresholdFloor: 0,
      targetHostile: false,
    });
  }
  return out;
}

/**
 * Every base in the world, not only the caller's, the way `collectBlackHoles` already
 * covers every black hole — mirror of the server's `base_facts`.
 *
 * `probes` comes from the live-drain projection `baseSuperprobesNow`, not the stored
 * column: a base's garrison drains between the events the server settles it on, the same
 * reason `BaseRadialMenu` reads it this way rather than off the row directly.
 */
function collectBases(conn: DbConnection, myIdentity: string, now: number): BodyFacts[] {
  const out: BodyFacts[] = [];
  for (const base of conn.db.base.iter()) {
    const ownerHex = hexOfOrNull(base.ownerId) ?? null;
    const ownerRel: BodyFacts["ownerRel"] =
      ownerHex === null ? "neutral" : ownerHex === myIdentity ? "mine" : "hostile";
    out.push({
      id: base.baseId,
      probes: baseSuperprobesNow(base, now),
      level: base.level,
      // A base has no galaxy: see `Base`'s own doc comment server-side. The `in_galaxy`
      // filter is excluded for this subject, so this value is never read.
      galaxyId: 0n,
      x: base.positionX,
      y: base.positionY,
      upgradeCost: base.level >= MAX_LEVEL ? 0 : baseUpgradeCost(base.level),
      // No tech, no relay, no launch reaches a base: everything below but `ownerRel` is
      // the tier-agnostic value a base never reads.
      hasUpgradeAuto: false,
      hasAttackAuto: false,
      autoTargetId: 0n,
      autoTargetTier: "same",
      autoThreshold: 0,
      nearFriendlySun: false,
      underAttack: false,
      ownerRel,
      nearbyPlanets: 0,
      sunControlPct: 0,
      collapseReady: false,
      nearestTarget: 0n,
      payloadFloor: 0,
      thresholdFloor: 0,
      targetHostile: false,
    });
  }
  return out;
}
