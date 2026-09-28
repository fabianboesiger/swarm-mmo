// The Colour vision setting: which palette the strategic map and player colours use.
//
// A browser preference, like the tips toggle: it lives in localStorage, does not follow the
// player to another device and has no reducer behind it. The palettes themselves are pure
// functions in constants.ts (`strategicColor`, `hueToColor`) that take the mode as an
// argument; this module only stores the choice and tells React when it changes.
import { useSyncExternalStore } from "react";
import { COLOUR_VISION_KEY } from "./constants";
import { safeLocal } from "./storage";

export type ColourVision = "default" | "protanDeutan" | "tritan" | "highContrast";

/** Every mode, in the order the Account panel lists them. */
export const COLOUR_VISION_MODES: readonly ColourVision[] = ["default", "protanDeutan", "tritan", "highContrast"];

/** The one conversion from a stored or submitted string. Anything unrecognised is Default. */
export function parseColourVision(raw: string | null): ColourVision {
  return COLOUR_VISION_MODES.find((m) => m === raw) ?? "default";
}

/** The stored mode. Default when nothing is stored, storage is blocked, or during SSR. */
export function colourVision(): ColourVision {
  if (typeof window === "undefined") return "default";
  return parseColourVision(safeLocal.getItem(COLOUR_VISION_KEY));
}

// Interior mutability, deliberately: the set of mounted `useColourVision` subscribers.
// It is the only module state, it holds nothing but callbacks, and it exists so a change in
// the Account panel reaches the canvas and every open panel without a reload.
const listeners = new Set<() => void>();

/**
 * Records the mode and notifies every subscriber. Default removes the key, so the stored
 * state matches a browser that has never touched the setting.
 */
export function setColourVision(mode: ColourVision): void {
  if (typeof window === "undefined") return;
  if (mode === "default") safeLocal.removeItem(COLOUR_VISION_KEY);
  else safeLocal.setItem(COLOUR_VISION_KEY, mode);
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current mode, re-rendering the caller when it changes. */
export function useColourVision(): ColourVision {
  return useSyncExternalStore(subscribe, colourVision, () => "default");
}
