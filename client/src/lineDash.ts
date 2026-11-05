// Line drawing policy for the map: which lines a player has chosen to see, and how a
// dashed line is dashed at a given zoom.
//
// The canvas draws in world units, scaled by the camera zoom. A dash pattern given in
// world units therefore shrinks with the zoom: an 8-unit dash at zoom 0.01 is 0.08 screen
// pixels, and a galaxy-long line turns into tens of thousands of sub-pixel dashes that the
// rasteriser still has to walk one by one. That was the zoomed-out lag. Dashes here are
// sized in screen pixels instead, and dropped altogether once they would no longer read.

import { ZOOMED_OUT_GRID_THRESHOLD } from "./constants";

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
 * count are not a line and draw in every mode.
 */
export function linesShown(mode: LineMode): { automations: boolean; swarmTrails: boolean } {
  return { automations: mode === "all", swarmTrails: mode !== "none" };
}

/** The same cycle for the zoomed-out map modes. */
export type MapMode = "default" | "strategic" | "logistics";

export const MAP_MODES: readonly MapMode[] = ["default", "strategic", "logistics"];

export function nextMapMode(mode: MapMode): MapMode {
  return MAP_MODES[(MAP_MODES.indexOf(mode) + 1) % MAP_MODES.length];
}

/**
 * A dash pattern given in screen pixels, converted to the world units the canvas draws
 * in at `zoom`. Null below `solidBelow`: the line should be drawn solid there, which is
 * also the zoomed-out map, where a dash would be a pixel-long speck at best.
 */
export function dashPatternFor(
  screenDash: readonly number[],
  zoom: number,
  solidBelow: number = ZOOMED_OUT_GRID_THRESHOLD,
): number[] | null {
  if (!(zoom >= solidBelow)) return null;
  return screenDash.map((d) => d / zoom);
}

/**
 * The crawl offset for an animated dash, in world units. `speed` is screen pixels per
 * millisecond; `period` is the pattern's total length in screen pixels.
 */
export function dashOffsetFor(now: number, speed: number, period: number, zoom: number): number {
  return -((now * speed) % period) / zoom;
}
