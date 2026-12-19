// Attack-control descriptors: one per (source, target) combination, driving a single
// unified attack slider in GameCanvas. Each descriptor bundles the launch reducer,
// the automation set/clear/match reducers, the conversion floor (`minPayload`), and
// the threshold-dial config, so the four attack paths (planet→planet, planet→sun,
// sun→sun, sun→black-hole) share one open/send/auto/render code path.
//
// The conversion floor, the threshold range and what one arriving unit costs are NOT
// here: they vary by pairing and by the source's own circumstances (the Conversion tech
// discounts a planet→sun launch from inside a friendly sun's radius), so they live in
// launchSpec.ts, keyed on `key`, and are read per source. That is the same spec the
// server's launch reducers gate on.
import { DbConnection } from "./generated";
import type { AttackAutomation, BaseRelayAutomation, SunAttackAutomation } from "./generated/types";
import {
  BULK_KIND_PLANET_BASE,
  BULK_KIND_PLANET_COMET,
  BULK_KIND_PLANET_PLANET,
  BULK_KIND_PLANET_SUN,
  BULK_KIND_SUN_BLACK_HOLE,
  BULK_KIND_SUN_SUN,
} from "./balance.generated";
import { chunkBodies, type LaunchKind } from "./launchSpec";
import { trackOnce } from "./track";

/**
 * Cached automation rows, keyed by source id, that `matchAutomation` reads instead of the
 * SDK's `find()` — a full table scan, and the attack dial evaluates `matchAutomation` on
 * every render while open, once per selected source. Built and kept fresh in GameCanvas's
 * automation-cache effect (`attackAutoRef`/`sunAutoRef`), covering only the caller's own
 * bodies — the only ones the dial ever selects from.
 */
export interface AutomationLookup {
  planetAuto: ReadonlyMap<bigint, AttackAutomation>;
  sunAuto: ReadonlyMap<bigint, SunAttackAutomation>;
  baseAuto: ReadonlyMap<bigint, BaseRelayAutomation>;
}

/** A base is a source only once it has a Shipyard (see baseModules.ts). */
export type SourceKind = "planet" | "sun" | "base";
export type TargetKind = "planet" | "sun" | "blackhole" | "base" | "comet";

/**
 * Why the send dial has an exact-send detent: the payload takes the target off its owner, or
 * it buys a friendly planet its next level. The arithmetic behind the two is the same from
 * "how many units must arrive" onwards, so one detent carries both and only the copy differs.
 */
export type ExactSendReason = "capture" | "levelUp" | "defend";

/**
 * Identifies the exact-send detent to the dial's `onCommit` and `centerLabel`. Receiving one
 * means the player released on the mark, so the exact payload is sent instead of the
 * percentage under the handle.
 *
 * Two ids for one detent. A target is either takeable or friendly, never both, so only ever
 * one of them is drawn — but the id reaches the DOM as a `data-testid`, and the two outcomes
 * are worth telling apart there.
 *
 * Here rather than beside the dial in PlanetMenus.tsx: that file exports components, where an
 * exported object breaks fast refresh (`react-refresh/only-export-components`).
 */
export const EXACT_SNAP: Record<ExactSendReason, string> = {
  capture: "capture",
  levelUp: "level-up",
  // Its own detent rather than the one above: a planet of yours can have both a level to
  // buy and an attack to hold, and the dial offers both.
  defend: "defend",
};

export interface AttackThresholdConfig {
  /** Unit shown under the threshold dial (e.g. "probes", "super-probes"). */
  unit: string;
}

/** A matched automation whose source AND target line up with the current menu. */
export interface AutomationMatch {
  threshold: number;
}

/** One body of a bulk launch: a source and the payload computed for that source. */
export interface BulkLaunchSource {
  sourceId: bigint;
  count: number;
}

export interface AttackDescriptor {
  /** Also the pairing this descriptor launches at — `key` and `LaunchKind` are the same
   *  four strings, which is why the spec introduced no new vocabulary. */
  key: LaunchKind;
  sourceKind: SourceKind;
  targetKind: TargetKind;
  threshold: AttackThresholdConfig;
  /** Launch an immediate attack from one source at the target. `viaGateId` is the Warp
   *  Gate a base launch jumps through, absent or 0n to fly direct; other sources ignore it. */
  launch(
    conn: DbConnection, args: { sourceId: bigint; targetId: bigint; count: number; viaGateId?: bigint },
  ): Promise<unknown>;
  /** False for a pairing with no automation at all (a Shipyard has none). */
  automatable?: boolean;
  /** False for a pairing that can only be automated: a base relay has no send by hand. */
  launchable?: boolean;
  /** A Warp Gate jump: lands at once, with no flight and no border on the way. */
  gateJump?: boolean;
  /** The automation on `sourceId` IF it exists AND currently targets `targetId`; else undefined. */
  matchAutomation(auto: AutomationLookup, sourceId: bigint, targetId: bigint): AutomationMatch | undefined;
  /** Create/replace the automation from `sourceId` at `targetId`. */
  setAutomation(conn: DbConnection, args: { sourceId: bigint; targetId: bigint; threshold: number }): void;
  /** Remove any attack automation on `sourceId`. */
  clearAutomation(conn: DbConnection, sourceId: bigint): void;
  /** Launch from every source at one target. See `bulkCalls` for why these exist. Returns
   * one promise per reducer call, so the caller can report a refusal. */
  launchBulk(conn: DbConnection, args: { targetId: bigint; sources: BulkLaunchSource[] }): Promise<unknown>[];
  /** Point every source's automation at one target. */
  setAutomationBulk(
    conn: DbConnection,
    args: { targetId: bigint; sourceIds: bigint[]; threshold: number },
  ): void;
  /** Remove the attack automation on every source. */
  clearAutomationBulk(conn: DbConnection, sourceIds: bigint[]): void;
}

/**
 * The three bulk calls. A multi-select gesture used to fire one reducer per selected body,
 * which made an ordinary box-select indistinguishable from a script — and a selection is
 * uncapped, so the Command Center's "select the matches on the map" action could feed it
 * thousands. One call per gesture is what lets the server's burst-rate gate charge a
 * gesture one token per call instead of one per planet. Each source may appear only once
 * per call; a selection never repeats a body.
 *
 * Identical for every pairing bar the wire discriminant, so this is built once and spread
 * into each descriptor. The discriminant is passed in rather than derived from `key`: a base
 * and a comet share a `key` with the sun and planet pairings but have reducers of their own.
 * Chunked at `BULK_MAX_BODIES` because the server refuses more than that in one transaction.
 */
function bulkCalls(
  wireKind: number,
): Pick<AttackDescriptor, "launchBulk" | "setAutomationBulk" | "clearAutomationBulk"> {
  return {
    launchBulk: (conn, { targetId, sources }) =>
      chunkBodies(sources).map((chunk) =>
        conn.reducers.launchSwarmBulk({
          kind: wireKind,
          targetId,
          launches: chunk.map((s) => ({ sourceId: s.sourceId, probeCount: BigInt(s.count) })),
        })),
    setAutomationBulk: (conn, { targetId, sourceIds, threshold }) => {
      for (const chunk of chunkBodies(sourceIds)) {
        conn.reducers.setRelayBulk({ kind: wireKind, targetId, sourceIds: chunk, threshold });
      }
    },
    clearAutomationBulk: (conn, sourceIds) => {
      for (const chunk of chunkBodies(sourceIds)) {
        conn.reducers.clearRelayBulk({ kind: wireKind, sourceIds: chunk });
      }
    },
  };
}

const planetPlanet: AttackDescriptor = {
  key: "planet->planet",
  sourceKind: "planet",
  targetKind: "planet",
  threshold: { unit: "probes" },
  launch: (conn, { sourceId, targetId, count }) =>
    conn.reducers.launchSwarm({ sourcePlanetId: sourceId, targetPlanetId: targetId, probeCount: BigInt(count) }),
  matchAutomation: (auto, sourceId, targetId) => {
    const a = auto.planetAuto.get(sourceId);
    return a && a.targetSunId === 0n && a.targetPlanetId === targetId ? { threshold: a.threshold } : undefined;
  },
  setAutomation: (conn, { sourceId, targetId, threshold }) =>
    conn.reducers.setAttackAutomation({ sourcePlanetId: sourceId, targetPlanetId: targetId, threshold }),
  clearAutomation: (conn, sourceId) => conn.reducers.clearAttackAutomation({ sourcePlanetId: sourceId }),
  ...bulkCalls(BULK_KIND_PLANET_PLANET),
};

const planetSun: AttackDescriptor = {
  key: "planet->sun",
  sourceKind: "planet",
  targetKind: "sun",
  threshold: { unit: "probes" },
  launch: (conn, { sourceId, targetId, count }) =>
    conn.reducers.launchSwarmAtSun({ sourcePlanetId: sourceId, targetSunId: targetId, probeCount: BigInt(count) }),
  matchAutomation: (auto, sourceId, targetId) => {
    const a = auto.planetAuto.get(sourceId);
    return a && a.targetSunId === targetId ? { threshold: a.threshold } : undefined;
  },
  setAutomation: (conn, { sourceId, targetId, threshold }) =>
    conn.reducers.setPlanetSunAttackAutomation({ sourcePlanetId: sourceId, targetSunId: targetId, threshold }),
  clearAutomation: (conn, sourceId) => conn.reducers.clearAttackAutomation({ sourcePlanetId: sourceId }),
  ...bulkCalls(BULK_KIND_PLANET_SUN),
};

/**
 * A planet sending at a base, to capture a neutral one or reinforce one already held.
 *
 * `key` is deliberately `planet->sun`, not a new pairing. The payload arithmetic is the
 * same one: probes convert at SUPERPROBE_COST and the part above the last whole conversion
 * is trimmed at launch. What differs is the discount, and every caller expresses that by
 * passing `nearFriendlySun: false` — no tech applies at a base, so the flat cost is always
 * the right one. Adding a fifth `LaunchKind` would have meant a new arm in `unitCost`,
 * `payloadFloor` and `relayThresholdRange` on both sides of the wire, all of them copies of
 * the sun arm.
 *
 * The bulk calls carry their own wire discriminant for the same reason: the sun one would
 * reach the sun reducer.
 */
const planetBase: AttackDescriptor = {
  key: "planet->sun",
  sourceKind: "planet",
  targetKind: "base",
  threshold: { unit: "probes" },
  launch: (conn, { sourceId, targetId, count }) =>
    conn.reducers.launchSwarmAtBase({ sourcePlanetId: sourceId, targetBaseId: targetId, probeCount: BigInt(count) }),
  matchAutomation: (auto, sourceId, targetId) => {
    const a = auto.planetAuto.get(sourceId);
    return a && a.targetBaseId === targetId ? { threshold: a.threshold } : undefined;
  },
  setAutomation: (conn, { sourceId, targetId, threshold }) =>
    conn.reducers.setPlanetBaseAttackAutomation({ sourcePlanetId: sourceId, targetBaseId: targetId, threshold }),
  clearAutomation: (conn, sourceId) => conn.reducers.clearAttackAutomation({ sourcePlanetId: sourceId }),
  ...bulkCalls(BULK_KIND_PLANET_BASE),
};

/**
 * A planet sending at a comet: an ordinary planet fight against a body on its own table.
 *
 * `key` is `planet->planet`, and that is not a shortcut: a comet's garrison is in probes,
 * nothing converts on arrival, and the border toll is the ordinary one. The payload
 * arithmetic really is the planet-to-planet arithmetic.
 *
 * No automation entries that do anything: a comet expires within the hour, so it was never
 * a legal relay target, and now that it is not a planet the setter cannot even name one.
 */
const planetComet: AttackDescriptor = {
  key: "planet->planet",
  sourceKind: "planet",
  targetKind: "comet",
  threshold: { unit: "probes" },
  launch: (conn, { sourceId, targetId, count }) =>
    conn.reducers.launchSwarmAtMeteorite({ sourcePlanetId: sourceId, targetMeteoriteId: targetId, probeCount: BigInt(count) }),
  matchAutomation: () => undefined,
  setAutomation: () => {},
  clearAutomation: (conn, sourceId) => conn.reducers.clearAttackAutomation({ sourcePlanetId: sourceId }),
  ...bulkCalls(BULK_KIND_PLANET_COMET),
  setAutomationBulk: () => {},
};

const sunSun: AttackDescriptor = {
  key: "sun->sun",
  sourceKind: "sun",
  targetKind: "sun",
  threshold: { unit: "super-probes" },
  launch: (conn, { sourceId, targetId, count }) =>
    conn.reducers.launchSunSwarm({ sourceSunId: sourceId, targetSunId: targetId, probeCount: BigInt(count) }),
  matchAutomation: (auto, sourceId, targetId) => {
    const a = auto.sunAuto.get(sourceId);
    return a && !a.targetBlackHole && a.targetSunId === targetId ? { threshold: a.threshold } : undefined;
  },
  setAutomation: (conn, { sourceId, targetId, threshold }) =>
    conn.reducers.setSunAttackAutomation({ sourceSunId: sourceId, targetSunId: targetId, threshold }),
  clearAutomation: (conn, sourceId) => conn.reducers.clearSunAttackAutomation({ sourceSunId: sourceId }),
  ...bulkCalls(BULK_KIND_SUN_SUN),
};

const sunBlackHole: AttackDescriptor = {
  key: "sun->blackhole",
  sourceKind: "sun",
  targetKind: "blackhole",
  threshold: { unit: "super-probes" },
  launch: (conn, { sourceId, targetId, count }) =>
    conn.reducers.launchSunSwarmAtBlackHole({ sourceSunId: sourceId, targetGalaxyId: targetId, probeCount: BigInt(count) }),
  matchAutomation: (auto, sourceId, targetId) => {
    // Black-hole relays store the target galaxy id in `targetSunId` with target_black_hole set.
    const a = auto.sunAuto.get(sourceId);
    return a && a.targetBlackHole && a.targetSunId === targetId ? { threshold: a.threshold } : undefined;
  },
  setAutomation: (conn, { sourceId, targetId, threshold }) =>
    conn.reducers.setSunBlackHoleAttackAutomation({ sourceSunId: sourceId, targetGalaxyId: targetId, threshold }),
  clearAutomation: (conn, sourceId) => conn.reducers.clearSunAttackAutomation({ sourceSunId: sourceId }),
  ...bulkCalls(BULK_KIND_SUN_BLACK_HOLE),
};

/**
 * The base pairings. A Shipyard launches super-probes like a sun, so the arithmetic is the
 * sun arithmetic, but it has reducers of its own and no automation. Bases are few, so the
 * "bulk" call is one launch per source rather than a bulk reducer of its own.
 */
function baseCalls(): Pick<
  AttackDescriptor,
  "matchAutomation" | "setAutomation" | "clearAutomation" | "setAutomationBulk" | "clearAutomationBulk"
> & { automatable: false } {
  return {
    automatable: false,
    matchAutomation: () => undefined,
    setAutomation: () => {},
    clearAutomation: () => {},
    setAutomationBulk: () => {},
    clearAutomationBulk: () => {},
  };
}

const baseSun: AttackDescriptor = {
  key: "base->sun",
  sourceKind: "base",
  targetKind: "sun",
  threshold: { unit: "super-probes" },
  launch: (conn, { sourceId, targetId, count, viaGateId }) =>
    conn.reducers.launchBaseSwarm({
      sourceBaseId: sourceId,
      targetSunId: targetId,
      probeCount: BigInt(count),
      viaGateId: viaGateId ?? 0n,
    }),
  launchBulk: (conn, { targetId, sources }) =>
    sources.map((s) => baseSun.launch(conn, { sourceId: s.sourceId, targetId, count: s.count })),
  ...baseCalls(),
};

const baseBlackHole: AttackDescriptor = {
  key: "base->blackhole",
  sourceKind: "base",
  targetKind: "blackhole",
  threshold: { unit: "super-probes" },
  launch: (conn, { sourceId, targetId, count, viaGateId }) =>
    conn.reducers.launchBaseSwarmAtBlackHole({
      sourceBaseId: sourceId,
      targetGalaxyId: targetId,
      probeCount: BigInt(count),
      viaGateId: viaGateId ?? 0n,
    }),
  launchBulk: (conn, { targetId, sources }) =>
    sources.map((s) => baseBlackHole.launch(conn, { sourceId: s.sourceId, targetId, count: s.count })),
  ...baseCalls(),
};

/**
 * A base relay: a supplied base passing its super-probes above a threshold on to another
 * base of its owner's or an ally's, with no Shipyard. The swarm flies like a Shipyard launch.
 * Bases are few, so the "bulk" calls are one reducer call per source.
 */
function baseRelayCalls(): Pick<
  AttackDescriptor,
  "matchAutomation" | "setAutomation" | "clearAutomation" | "setAutomationBulk" | "clearAutomationBulk"
> {
  const set: AttackDescriptor["setAutomation"] = (conn, { sourceId, targetId, threshold }) =>
    void conn.reducers.setBaseRelay({ sourceBaseId: sourceId, targetBaseId: targetId, threshold });
  const clear: AttackDescriptor["clearAutomation"] = (conn, sourceId) =>
    void conn.reducers.clearBaseRelay({ sourceBaseId: sourceId });
  return {
    matchAutomation: (auto, sourceId, targetId) => {
      const a = auto.baseAuto.get(sourceId);
      return a && a.targetBaseId === targetId ? { threshold: a.threshold } : undefined;
    },
    setAutomation: set,
    clearAutomation: clear,
    setAutomationBulk: (conn, { targetId, sourceIds, threshold }) => {
      for (const sourceId of sourceIds) set(conn, { sourceId, targetId, threshold });
    },
    clearAutomationBulk: (conn, sourceIds) => {
      for (const sourceId of sourceIds) clear(conn, sourceId);
    },
  };
}

/**
 * A Warp Gate sending into another friendly gate: half is lost and the rest lands at once
 * in that gate's garrison. `key` is `base->sun` for the arithmetic only (same rung, nothing
 * converts); there is no flight and no border toll. Its Auto sets a base relay to the gate,
 * which flies rather than jumps.
 */
const baseGate: AttackDescriptor = {
  key: "base->sun",
  sourceKind: "base",
  targetKind: "base",
  gateJump: true,
  threshold: { unit: "super-probes" },
  launch: (conn, { sourceId, targetId, count }) =>
    conn.reducers.jumpToGate({ sourceBaseId: sourceId, gateBaseId: targetId, probeCount: BigInt(count) }),
  launchBulk: (conn, { targetId, sources }) =>
    sources.map((s) => baseGate.launch(conn, { sourceId: s.sourceId, targetId, count: s.count })),
  ...baseRelayCalls(),
};

/**
 * A base at a friendly base that is not a gate jump: only a relay. There is no send by
 * hand, so the dial offers Repeat alone.
 */
const baseRelay: AttackDescriptor = {
  key: "base->sun",
  sourceKind: "base",
  targetKind: "base",
  launchable: false,
  threshold: { unit: "super-probes" },
  launch: () => Promise.reject(new Error("a base relay has no send by hand")),
  launchBulk: () => [Promise.reject(new Error("a base relay has no send by hand"))],
  ...baseRelayCalls(),
};

/** Reports the player's first launch of any kind to analytics (see track.ts). */
function counted(d: AttackDescriptor): AttackDescriptor {
  return {
    ...d,
    launch: (conn, args) => {
      trackOnce("first_send", { kind: d.key });
      return d.launch(conn, args);
    },
    launchBulk: (conn, args) => {
      trackOnce("first_send", { kind: d.key });
      return d.launchBulk(conn, args);
    },
  };
}

export const ATTACK = {
  planetPlanet: counted(planetPlanet),
  planetSun: counted(planetSun),
  planetBase: counted(planetBase),
  planetComet: counted(planetComet),
  sunSun: counted(sunSun),
  sunBlackHole: counted(sunBlackHole),
  baseSun: counted(baseSun),
  baseBlackHole: counted(baseBlackHole),
  baseGate: counted(baseGate),
  baseRelay: baseRelay,
} as const;
