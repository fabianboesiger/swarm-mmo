// Line drawing policy for the map: which lines a player has chosen to see. How a line is
// drawn lives in render/draw.ts, which sizes its dashes in screen pixels for the same reason
// this file used to: a dash in world units shrinks with the zoom into sub-pixel specks.

/** What the line toggle shows. Cycles in this order. */
export type LineMode = "all" | "swarms" | "none";

export const LINE_MODES: readonly LineMode[] = ["all", "swarms", "none"];

export function nextLineMode(mode: LineMode): LineMode {
  return LINE_MODES[(LINE_MODES.indexOf(mode) + 1) % LINE_MODES.length];
}

/** Read a stored value back, falling back to showing everything. */
export function parseLineMode(raw: string | null | undefined): LineMode {
  return raw === "swarms" || raw === "none" ? raw : "all";
}

/**
 * Which line kinds draw under a mode. `automations` covers the standing automation and
 * sun-relay lines; `swarmTrails` the line under an in-flight swarm. A swarm's head and
 * count are not a line and draw in every mode. A hostile swarm aimed at you or your clan
 * follows the same rule for its line; only the countdown ring on its target draws in every mode.
 */
export function linesShown(mode: LineMode): { automations: boolean; swarmTrails: boolean } {
  return { automations: mode === "all", swarmTrails: mode !== "none" };
}
