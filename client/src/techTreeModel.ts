// The tech panel's model: the tree as nodes (every tech plus the base-line steps the techs
// open), its left-to-right layout, and what the detail rail says about one node. Pure, so
// the panel only renders it (TechPanel.tsx, TechTreeView.tsx) and the arithmetic is tested
// in techTreeModel.test.ts.
//
// Nothing about the tree's shape is written here: the edges come from `techPrerequisites`
// and `TECH_CHAINS`/`stepNeedLevel` in techTree.ts, which the parity fixture pins against
// the server. This file only orders siblings and places them.
import {
  FIELD_EFFECT_PER_LEVEL,
  MAX_UPGRADE_LEVEL,
  TECH_ASSAULT_PER_LEVEL,
  TECH_BOMBARD_PER_LEVEL,
  TECH_CONSTRUCTION_PER_LEVEL,
  TECH_CONVERSION_PER_LEVEL,
  TECH_DEFENCE_PER_LEVEL,
  TECH_EXPRESS_PER_LEVEL,
  TECH_MULT_CAP_HI,
  TECH_NAVIGATION_PER_LEVEL,
  TECH_RAMPARTS_PER_LEVEL,
  TECH_REFINING_PER_LEVEL,
  TECH_SALVAGE_PER_LEVEL,
  TECH_TERRAFORMING_PER_LEVEL,
  TECH_TOUGHNESS_PER_LEVEL,
  TECH_VELOCITY_PER_LEVEL,
} from "./balance.generated";
import { LINE_STEPS, fieldBonus, lineSlots, stackFieldBonuses, stepNameKey, type BaseLine } from "./baseModules";
import type { Key } from "./i18n/types";
import { capTechMult, techBonus, techStepCost } from "./constants";
import {
  TECH_CHAINS,
  TECH_KEYS,
  TECH_ROOT,
  TECH_TYPE,
  fieldEffectOfTech,
  isHinderer,
  fieldEffectSlotCost,
  stepNeedLevel,
  techKind,
  techPrerequisites,
  unmetPrerequisite,
  type FieldEffect,
  type TechKey,
} from "./techTree";

// ─── Nodes ─────────────────────────────────────────────────────────────────────

/** How a node is drawn: a probe tech, a base tech, a field effect (helper or hinderer),
 *  or a base-line step, which has no level and no price of its own. */
export type NodeKind = "probe" | "base" | "helper" | "hinderer" | "step";

export interface TreeNode {
  /** `t<type>` for a tech, `s:<line>:<step>` for a line step. */
  key: string;
  kind: NodeKind;
  /** The tech id; -1 for a line step. */
  tech: number;
  /** For a line step: its line and 1-based step. */
  line: BaseLine | null;
  step: number;
  /** The node this one hangs off, and the level of it that opens this one. */
  parent: string | null;
  need: number;
  children: string[];
}

export const techNodeKey = (type: number) => `t${type}`;
export const stepNodeKey = (line: BaseLine, step: number) => `s:${line}:${step}`;

function techNodeKind(type: number): NodeKind {
  const kind = techKind(type);
  if (kind === "probe") return "probe";
  if (kind === "base") return "base";
  const fx = fieldEffectOfTech(type);
  if (kind === "field" && fx) return isHinderer(fx) ? "hinderer" : "helper";
  throw new Error(`tech ${type} has no kind`);
}

// Siblings in this order, top to bottom: the line step a tech opens, the next probe tech,
// the helper, the base tech, the hinderer. Within a kind, chain order (economy, offense,
// defense, logistics), which is what orders the four children of the root.
const SIBLING_RANK: Record<NodeKind, number> = { step: 0, probe: 1, helper: 2, base: 3, hinderer: 4 };

function chainIndex(n: TreeNode): number {
  const i = n.line
    ? TECH_CHAINS.findIndex((c) => c.line === n.line)
    : TECH_CHAINS.findIndex((c) => c.techs.includes(n.tech) || c.helper === n.tech || c.hinderer === n.tech);
  return i < 0 ? -1 : i;
}

function buildTree(): ReadonlyMap<string, TreeNode> {
  const nodes = new Map<string, TreeNode>();
  for (let type = 0; type < TECH_KEYS.length; type++) {
    const req = techPrerequisites(type);
    if (req.length > 1) throw new Error(`tech ${type} has more than one parent; the tree view draws one`);
    nodes.set(techNodeKey(type), {
      key: techNodeKey(type),
      kind: techNodeKind(type),
      tech: type,
      line: null,
      step: 0,
      parent: req.length ? techNodeKey(req[0].type) : null,
      need: req.length ? req[0].level : 0,
      children: [],
    });
  }
  for (const chain of TECH_CHAINS) {
    chain.techs.forEach((tech, i) => {
      const key = stepNodeKey(chain.line, i + 1);
      nodes.set(key, {
        key, kind: "step", tech: -1, line: chain.line, step: i + 1,
        parent: techNodeKey(tech), need: stepNeedLevel(i + 1), children: [],
      });
    });
  }
  for (const n of nodes.values()) {
    if (n.parent === null) continue;
    const p = nodes.get(n.parent);
    if (!p) throw new Error(`${n.key} hangs off missing ${n.parent}`);
    p.children.push(n.key);
  }
  for (const n of nodes.values()) {
    n.children.sort((a, b) => {
      const na = nodes.get(a)!, nb = nodes.get(b)!;
      return SIBLING_RANK[na.kind] - SIBLING_RANK[nb.kind] || chainIndex(na) - chainIndex(nb) || na.tech - nb.tech;
    });
  }
  const roots = [...nodes.values()].filter((n) => n.parent === null);
  if (roots.length !== 1 || roots[0].tech !== TECH_ROOT) throw new Error("the tech tree must have exactly one root");
  return nodes;
}

/** Every node of the tree, keyed by `TreeNode.key`. */
export const TECH_TREE: ReadonlyMap<string, TreeNode> = buildTree();
export const ROOT_KEY = techNodeKey(TECH_ROOT);

export function treeNode(key: string): TreeNode {
  const n = TECH_TREE.get(key);
  if (!n) throw new Error(`no tree node ${key}`);
  return n;
}

/** The i18n key of a node's name. */
export function nodeNameKey(n: TreeNode): Key {
  return n.line ? stepNameKey(LINE_STEPS[n.line][n.step - 1]) : (`tech.${TECH_KEYS[n.tech]}` as Key);
}

/** A stable test id: `tech-node-<tech key>`, or `tech-node-step-<line>-<step>`. */
export function nodeTestId(n: TreeNode): string {
  return n.line ? `tech-node-step-${n.line}-${n.step}` : `tech-node-${TECH_KEYS[n.tech]}`;
}

// ─── Layout ────────────────────────────────────────────────────────────────────

/** Column pitch, row pitch and node size, in CSS px at scale 1. */
export const LAYOUT = { colW: 210, rowH: 48, nodeW: 170, nodeH: 40, edgePad: 30 } as const;

export interface TreeLayout {
  pos: ReadonlyMap<string, { x: number; y: number }>;
  width: number;
  height: number;
}

/**
 * A tidy tree, left to right: depth sets the column, leaves take rows in depth-first order,
 * and a parent sits midway between its first and last child.
 */
export function layoutTree(nodes: ReadonlyMap<string, TreeNode> = TECH_TREE, root: string = ROOT_KEY): TreeLayout {
  const pos = new Map<string, { x: number; y: number }>();
  let leaf = 0;
  let depthMax = 0;
  const place = (key: string, depth: number) => {
    depthMax = Math.max(depthMax, depth);
    const kids = nodes.get(key)!.children;
    if (kids.length === 0) {
      pos.set(key, { x: depth * LAYOUT.colW, y: leaf++ * LAYOUT.rowH });
      return;
    }
    for (const c of kids) place(c, depth + 1);
    const first = pos.get(kids[0])!, last = pos.get(kids[kids.length - 1])!;
    pos.set(key, { x: depth * LAYOUT.colW, y: (first.y + last.y) / 2 });
  };
  place(root, 0);
  return {
    pos,
    width: depthMax * LAYOUT.colW + LAYOUT.nodeW + LAYOUT.edgePad,
    height: (leaf - 1) * LAYOUT.rowH + LAYOUT.nodeH,
  };
}

// ─── Values ────────────────────────────────────────────────────────────────────

/** Each tech's per-level value, and whether it reads as a multiplier or a percentage. */
const TECH_VALUE: Record<TechKey, [number, "x" | "pct"]> = {
  velocity: [TECH_VELOCITY_PER_LEVEL, "x"],
  construction: [TECH_CONSTRUCTION_PER_LEVEL, "x"],
  defense: [TECH_DEFENCE_PER_LEVEL, "x"],
  toughness: [TECH_TOUGHNESS_PER_LEVEL, "pct"],
  conversion: [TECH_CONVERSION_PER_LEVEL, "pct"],
  assault: [TECH_ASSAULT_PER_LEVEL, "x"],
  salvage: [TECH_SALVAGE_PER_LEVEL, "pct"],
  navigation: [TECH_NAVIGATION_PER_LEVEL, "pct"],
  terraforming: [TECH_TERRAFORMING_PER_LEVEL, "pct"],
  refining: [TECH_REFINING_PER_LEVEL, "x"],
  bombard: [TECH_BOMBARD_PER_LEVEL, "x"],
  ramparts: [TECH_RAMPARTS_PER_LEVEL, "x"],
  express: [TECH_EXPRESS_PER_LEVEL, "x"],
  habitat: [FIELD_EFFECT_PER_LEVEL, "x"],
  siphon: [FIELD_EFFECT_PER_LEVEL, "x"],
  staging: [FIELD_EFFECT_PER_LEVEL, "x"],
  breach: [FIELD_EFFECT_PER_LEVEL, "x"],
  bunker: [FIELD_EFFECT_PER_LEVEL, "x"],
  shield: [FIELD_EFFECT_PER_LEVEL, "x"],
  accelerator: [FIELD_EFFECT_PER_LEVEL, "x"],
  interdictor: [FIELD_EFFECT_PER_LEVEL, "x"],
};

/** A multiplier as the panel prints it: "1.250x". */
export const formatMult = (m: number) => `${m.toFixed(3)}x`;

/**
 * What tech `type` does at `level`, as the panel prints it: "1.250x" for a multiplier,
 * "25.0%" for a share. A hinderer prints the multiplier its enemies get (one base's worth),
 * which is below 1.
 */
export function techValue(type: number, level: number): string {
  const [perLevel, shape] = TECH_VALUE[TECH_KEYS[type]];
  if (shape === "pct") return `${(perLevel * 100 * Math.min(level, MAX_UPGRADE_LEVEL)).toFixed(1)}%`;
  const fx = fieldEffectOfTech(type);
  const m = techBonus(perLevel, level);
  return formatMult(fx && isHinderer(fx) ? 1 / m : m);
}

/** The value a tech's effect sentence (`tech.<key>.desc`) takes: the bare number for a
 *  multiplier or a share, whose sentence adds the "x" or "%" itself, and `techValue` for a
 *  hinderer, whose sentence quotes the multiplier as is. */
export function techDescValue(type: number, level: number): string {
  const fx = fieldEffectOfTech(type);
  if (fx && isHinderer(fx)) return techValue(type, level);
  return techValue(type, level).replace(/[x%]$/, "");
}

/** The probe tech whose quantity a helper multiplies, so the panel can show the two
 *  together under the cap: Habitat production (Construction), Staging attack (Assault),
 *  Bunker defense (Defense), Accelerator speed (Velocity). */
export const HELPER_PAIR: Partial<Record<FieldEffect, number>> = {
  habitat: TECH_TYPE.construction,
  staging: TECH_TYPE.assault,
  bunker: TECH_TYPE.defense,
  accelerator: TECH_TYPE.velocity,
};

/** A field effect's multiplier from `bases` overlapping bases at `level`: the stacked helper
 *  total, or its inverse for a hinderer. */
export function stackedFieldMult(fx: FieldEffect, level: number, bases: number): number {
  const total = stackFieldBonuses(Array.from({ length: bases }, () => fieldBonus(level)));
  return isHinderer(fx) ? 1 / total : total;
}

// ─── The detail rail ───────────────────────────────────────────────────────────

/** Energy to take tech `type` from `from` to `to` (exclusive), one step at a time. */
export function costBetween(type: number, from: number, to: number): number {
  let sum = 0;
  for (let l = from; l < Math.min(to, MAX_UPGRADE_LEVEL); l++) sum += techStepCost(type, l);
  return sum;
}

/** How many levels "+N levels" buys: five, or what is left below the maximum. */
export function bulkLevels(level: number): number {
  return Math.max(0, Math.min(5, MAX_UPGRADE_LEVEL - level));
}

/** Minutes until `need` more energy arrives at `incomePerMin`, or null without income. */
export function minutesUntil(need: number, incomePerMin: number): number | null {
  if (need <= 0) return 0;
  if (incomePerMin <= 0) return null;
  return Math.ceil(need / incomePerMin);
}

/** What still has to be bought before `node` opens: the parent and the level it needs, and
 *  the energy that costs from the parent's level now. Null when it is open. A tech already
 *  holding a level is open whatever its parent says (`unmetPrerequisite`). */
export function lockOf(
  node: TreeNode,
  levelOf: (type: number) => number,
): { tech: number; level: number; energy: number } | null {
  if (node.parent === null) return null;
  const parent = treeNode(node.parent);
  if (node.kind === "step") {
    const have = levelOf(parent.tech);
    return have >= node.need ? null : { tech: parent.tech, level: node.need, energy: costBetween(parent.tech, have, node.need) };
  }
  const req = unmetPrerequisite(node.tech, levelOf(node.tech), levelOf);
  return req === null
    ? null
    : { tech: req.type, level: req.level, energy: costBetween(req.type, levelOf(req.type), req.level) };
}

/** Whether the edge into `node` is met: its parent has reached `need`, or the node is a
 *  tech that already holds levels. */
export function edgeMet(node: TreeNode, levelOf: (type: number) => number): boolean {
  if (node.parent === null) return true;
  if (node.kind !== "step" && levelOf(node.tech) > 0) return true;
  return levelOf(treeNode(node.parent).tech) >= node.need;
}

/** The children of `node` its current level does not open yet, with the level each needs. */
export function opensLater(node: TreeNode, levelOf: (type: number) => number): { key: string; need: number }[] {
  if (node.kind === "step") return [];
  const level = levelOf(node.tech);
  return node.children
    .map((c) => treeNode(c))
    .filter((c) => level < c.need)
    .map((c) => ({ key: c.key, need: c.need }));
}

export interface FieldFacts {
  fx: FieldEffect;
  slots: number;
  /** Stacked over 2 and 3 overlapping bases, at the owner's level (level 1 if unbought). */
  two: number;
  three: number;
  /** For a helper: 3 bases together with the matching probe tech, under the cap. */
  pair: { tech: number; level: number; value: number; capped: boolean } | null;
}

/** The field-effect rows of the rail. */
export function fieldFacts(type: number, levelOf: (type: number) => number): FieldFacts | null {
  const fx = fieldEffectOfTech(type);
  if (!fx) return null;
  const level = Math.max(levelOf(type), 1);
  const three = stackedFieldMult(fx, level, 3);
  const pairTech = HELPER_PAIR[fx];
  let pair: FieldFacts["pair"] = null;
  if (pairTech !== undefined) {
    const [perLevel] = TECH_VALUE[TECH_KEYS[pairTech]];
    const pairLevel = levelOf(pairTech);
    const product = techBonus(perLevel, pairLevel) * three;
    pair = { tech: pairTech, level: pairLevel, value: capTechMult(product), capped: product > TECH_MULT_CAP_HI };
  }
  return { fx, slots: fieldEffectSlotCost(fx), two: stackedFieldMult(fx, level, 2), three, pair };
}

/** Slots a line step occupies on a base: its total. */
export function stepSlots(node: TreeNode): number {
  if (!node.line) throw new Error(`${node.key} is not a line step`);
  return lineSlots(node.line, node.step);
}
