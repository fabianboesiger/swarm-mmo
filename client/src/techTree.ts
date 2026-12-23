// The tech tree: what each tech is, which upgrades a player must already hold before a given
// one unlocks, which techs open which base-line steps, and the field effects.
//
// Hand-written mirror of `tech_prerequisites` and `tech_kind` in server/spacetimedb/src/lib.rs
// and of `BaseLine::gate_techs` / `FieldEffect` in base_modules.rs, pinned against them by
// shared/fixtures/tech-tree.json (see techTree.parity.test.ts). The panel needs it to draw a
// locked row and say what would unlock it, which is a question the server only ever answers
// by refusing a purchase.
//
// One root, Construction, and four chains off it. Each chain is two probe techs and a base
// tech, carries two field effects (a helper and a hinderer), and opens the three steps of one
// base line:
//
//                          Construction
//         +-------------+------+------+---------------+
//    Conversion       Assault       Defense         Velocity
//    Terraforming     Salvage       Toughness       Navigation
//    Refining         Bombard       Ramparts        Express
//
//    Habitat  <- Terraforming   Staging <- Salvage   Bunker <- Toughness   Accelerator <- Navigation
//    Siphon   <- Refining       Breach  <- Bombard   Shield <- Ramparts    Interdictor <- Express
//
import { FIELD_EFFECT_SLOTS, TECH_NEED_LEVELS } from "./balance.generated";
// Type-only: baseModules.ts imports this file, and a value import back would be a cycle.
import type { BaseLine } from "./baseModules";

/** `upgrade_type` on the wire, as the panel and the server both index it. The keys are the
 *  `player_tech` column names, so a row can be read by key. */
export const TECH_TYPE = {
  velocity: 0,
  construction: 1,
  defense: 2,
  toughness: 3,
  conversion: 4,
  assault: 5,
  salvage: 6,
  navigation: 7,
  terraforming: 8,
  refining: 9,
  bombard: 10,
  ramparts: 11,
  express: 12,
  habitat: 13,
  siphon: 14,
  staging: 15,
  breach: 16,
  bunker: 17,
  shield: 18,
  accelerator: 19,
  interdictor: 20,
} as const;

export type TechKey = keyof typeof TECH_TYPE;

/** How many techs exist; the wire ids are `0..TECH_COUNT`. Mirror of `TECH_COUNT`. */
export const TECH_COUNT = Object.keys(TECH_TYPE).length;

/** Every tech key, indexed by its wire id. */
export const TECH_KEYS: readonly TechKey[] = (() => {
  const keys = new Array<TechKey>(TECH_COUNT);
  for (const [k, id] of Object.entries(TECH_TYPE)) keys[id] = k as TechKey;
  return keys;
})();

/** The catalogue key of a tech's name, from its wire id as a number or as the string a log
 *  row carries it in. An unknown id names no key, so a lookup with it reads undefined. */
export function techNameKey(id: number | string): `tech.${TechKey}` {
  return `tech.${TECH_KEYS[Number(id)]}`;
}

/** Every tech's level, keyed like `TECH_TYPE`. The shape of a `player_tech` row. */
export type TechLevels = Record<TechKey, number>;

/** All zero: a player who has bought nothing, and has no `player_tech` row. */
export const NO_TECH: TechLevels = Object.fromEntries(TECH_KEYS.map((k) => [k, 0])) as TechLevels;

/** The level of tech `type` in `levels`, 0 for an unknown id. */
export function techLevel(levels: TechLevels | undefined, type: number): number {
  const key = TECH_KEYS[type];
  return key === undefined || levels === undefined ? 0 : levels[key];
}

/**
 * What a tech is. Mirror of `TechKind`: a probe tech acts on the owner's planets and swarms
 * everywhere, a base tech on the owner's bases and what they launch, and a field effect is
 * built onto a base and acts inside its radius.
 */
export type TechKind = "probe" | "base" | "field";

/** The kind of `type`, or null for an id that is not a tech. Mirror of `tech_kind`. */
export function techKind(type: number): TechKind | null {
  if (type >= TECH_TYPE.velocity && type <= TECH_TYPE.terraforming) return "probe";
  if (type >= TECH_TYPE.refining && type <= TECH_TYPE.express) return "base";
  if (type >= TECH_TYPE.habitat && type <= TECH_TYPE.interdictor) return "field";
  return null;
}

/** What one upgrade needs before its first level can be bought. */
export interface TechRequirement {
  type: number;
  level: number;
}

// By kind of edge, as on the server: a chain start off Construction, the next step along a
// chain, and a field effect. TECH_NEED_LEVELS[2] gates the third base-line step instead.
const [START, STEP, , FIELD] = TECH_NEED_LEVELS;

const req = (type: number, level: number): readonly TechRequirement[] => [{ type, level }];

const PREREQUISITES: Record<number, readonly TechRequirement[]> = {
  [TECH_TYPE.construction]: [],
  [TECH_TYPE.conversion]: req(TECH_TYPE.construction, START),
  [TECH_TYPE.terraforming]: req(TECH_TYPE.conversion, STEP),
  [TECH_TYPE.refining]: req(TECH_TYPE.terraforming, STEP),
  [TECH_TYPE.assault]: req(TECH_TYPE.construction, START),
  [TECH_TYPE.salvage]: req(TECH_TYPE.assault, STEP),
  [TECH_TYPE.bombard]: req(TECH_TYPE.salvage, STEP),
  [TECH_TYPE.defense]: req(TECH_TYPE.construction, START),
  [TECH_TYPE.toughness]: req(TECH_TYPE.defense, STEP),
  [TECH_TYPE.ramparts]: req(TECH_TYPE.toughness, STEP),
  [TECH_TYPE.velocity]: req(TECH_TYPE.construction, START),
  [TECH_TYPE.navigation]: req(TECH_TYPE.velocity, STEP),
  [TECH_TYPE.express]: req(TECH_TYPE.navigation, STEP),
  [TECH_TYPE.habitat]: req(TECH_TYPE.terraforming, FIELD),
  [TECH_TYPE.siphon]: req(TECH_TYPE.refining, FIELD),
  [TECH_TYPE.staging]: req(TECH_TYPE.salvage, FIELD),
  [TECH_TYPE.breach]: req(TECH_TYPE.bombard, FIELD),
  [TECH_TYPE.bunker]: req(TECH_TYPE.toughness, FIELD),
  [TECH_TYPE.shield]: req(TECH_TYPE.ramparts, FIELD),
  [TECH_TYPE.accelerator]: req(TECH_TYPE.navigation, FIELD),
  [TECH_TYPE.interdictor]: req(TECH_TYPE.express, FIELD),
};

/** What `upgradeType` needs before its first level. Empty for the root. */
export function techPrerequisites(upgradeType: number): readonly TechRequirement[] {
  return PREREQUISITES[upgradeType] ?? [];
}

/** Prerequisite edges between `upgradeType` and the root: 0 for Construction, 1 for a
 *  chain's first tech, 2 for its second, 3 for its base tech. Mirror of `tech_depth`. */
export function techDepth(upgradeType: number): number {
  let depth = 0;
  let tech = upgradeType;
  for (let parent = techPrerequisites(tech)[0]; parent; parent = techPrerequisites(tech)[0]) {
    depth += 1;
    if (depth > TECH_COUNT) throw new Error(`tech ${upgradeType}'s prerequisites form a cycle`);
    tech = parent.type;
  }
  return depth;
}

/**
 * The first prerequisite `levels` does not meet, or null.
 *
 * Mirrors the server's `unmet_tech_prerequisite`, including the part that decides when it is
 * asked: a prerequisite unlocks a tech rather than holding it open, so a player already
 * holding levels in one is never blocked, whatever the tree says today.
 */
export function unmetPrerequisite(
  upgradeType: number,
  currentLevel: number,
  levels: (type: number) => number,
): TechRequirement | null {
  if (currentLevel > 0) return null;
  return techPrerequisites(upgradeType).find((r) => levels(r.type) < r.level) ?? null;
}

/**
 * The first tech holding levels that has `upgradeType` as a prerequisite, or null: what
 * keeps `upgradeType` from being refunded on its own. Mirror of the server's
 * `refund_blocker`, built on the same prerequisite table the parity suite pins.
 */
export function refundBlocker(upgradeType: number, levels: (type: number) => number): number | null {
  for (let child = 0; child < TECH_COUNT; child++) {
    if (levels(child) > 0 && techPrerequisites(child).some((r) => r.type === upgradeType)) return child;
  }
  return null;
}

/** The root every chain starts from. */
export const TECH_ROOT = TECH_TYPE.construction;

/** One chain of the tree: its three techs in order, the base line they open step by step,
 *  and the two field effects hanging off it. */
export interface TechChain {
  key: "economy" | "offense" | "defense" | "logistics";
  /** Probe, probe, base tech, in unlock order. Tech `i` opens step `i + 1` of `line`. */
  techs: readonly [number, number, number];
  line: BaseLine;
  helper: number;
  hinderer: number;
}

export const TECH_CHAINS: readonly TechChain[] = [
  {
    key: "economy",
    techs: [TECH_TYPE.conversion, TECH_TYPE.terraforming, TECH_TYPE.refining],
    line: "energy",
    helper: TECH_TYPE.habitat,
    hinderer: TECH_TYPE.siphon,
  },
  {
    key: "offense",
    techs: [TECH_TYPE.assault, TECH_TYPE.salvage, TECH_TYPE.bombard],
    line: "radius",
    helper: TECH_TYPE.staging,
    hinderer: TECH_TYPE.breach,
  },
  {
    key: "defense",
    techs: [TECH_TYPE.defense, TECH_TYPE.toughness, TECH_TYPE.ramparts],
    line: "defence",
    helper: TECH_TYPE.bunker,
    hinderer: TECH_TYPE.shield,
  },
  {
    key: "logistics",
    techs: [TECH_TYPE.velocity, TECH_TYPE.navigation, TECH_TYPE.express],
    line: "launch",
    helper: TECH_TYPE.accelerator,
    hinderer: TECH_TYPE.interdictor,
  },
];

/** The branch an upgrade belongs to, for grouping the panel: each chain with its field
 *  effects, and the root in the economy branch. */
export const TECH_BRANCHES: ReadonlyArray<{ key: TechChain["key"]; types: readonly number[] }> =
  TECH_CHAINS.map((c) => ({
    key: c.key,
    types: [...(c.key === "economy" ? [TECH_ROOT] : []), ...c.techs, c.helper, c.hinderer],
  }));

/** The techs that open steps 1, 2 and 3 of `line`. Mirror of `BaseLine::gate_techs`. */
export function lineGateTechs(line: BaseLine): readonly [number, number, number] {
  const chain = TECH_CHAINS.find((c) => c.line === line);
  if (!chain) throw new Error(`no chain opens the ${line} line`);
  return chain.techs;
}

/** Level the gate tech of 1-based `step` must reach for that step to be open:
 *  TECH_NEED_LEVELS[step - 1] (10, 20, 30). Mirror of `step_need_level`. */
export function stepNeedLevel(step: number): number {
  if (step < 1 || step > 3) throw new Error(`line step ${step} out of range`);
  return TECH_NEED_LEVELS[step - 1];
}

// ─── Field effects ─────────────────────────────────────────────────────────────

/** The eight field effects, in tech-id order. Bit `i` of `Base.extra_modules` is
 *  `FIELD_EFFECTS[i]`. Mirror of `FieldEffect`. */
export const FIELD_EFFECTS = [
  "habitat",
  "siphon",
  "staging",
  "breach",
  "bunker",
  "shield",
  "accelerator",
  "interdictor",
] as const satisfies readonly TechKey[];

export type FieldEffect = (typeof FIELD_EFFECTS)[number];

/** The field effect a tech id names, or null for any other tech. */
export function fieldEffectOfTech(type: number): FieldEffect | null {
  return FIELD_EFFECTS[type - TECH_TYPE.habitat] ?? null;
}

/** The tech id whose level sets `fx`'s strength. */
export function fieldEffectTech(fx: FieldEffect): number {
  return TECH_TYPE[fx];
}

/** Its bit in `Base.extra_modules`. */
export function fieldEffectBit(fx: FieldEffect): number {
  return 1 << FIELD_EFFECTS.indexOf(fx);
}

/** A hinderer weakens the base owner's enemies; a helper strengthens the owner. */
export function isHinderer(fx: FieldEffect): boolean {
  return fx === "siphon" || fx === "breach" || fx === "shield" || fx === "interdictor";
}

/** Slots `fx` occupies on a base: FIELD_EFFECT_SLOTS[0] for a helper, [1] for a hinderer. */
export function fieldEffectSlotCost(fx: FieldEffect): number {
  return FIELD_EFFECT_SLOTS[isHinderer(fx) ? 1 : 0];
}

/** The chain `fx` hangs off: its helper/hinderer partner shares it. */
export function fieldEffectChain(fx: FieldEffect): TechChain {
  const tech = fieldEffectTech(fx);
  const chain = TECH_CHAINS.find((c) => c.helper === tech || c.hinderer === tech);
  if (!chain) throw new Error(`no chain carries ${fx}`);
  return chain;
}
