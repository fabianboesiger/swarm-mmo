// Whether the map colours bodies by their owner's own colour or by relation: you, your
// clan, everyone else. Relation colours used to be what the Strategic map mode did on the
// zoomed-out map; now it is a preference that applies at every zoom, beside Colour vision.
//
// A browser preference like Colour vision: localStorage, no reducer, and a listener set so
// the Account panel's change reaches the canvas without a reload.
import { useSyncExternalStore } from "react";
import { MAP_COLOURS_KEY } from "./constants";
import { safeLocal } from "./storage";

/** The old map-mode key. A player who had settled on the Strategic map keeps relation
 *  colours. */
const LEGACY_MAP_MODE_KEY = "mapMode";

/** True when the map draws relation colours. */
export function relationColours(): boolean {
  if (typeof window === "undefined") return false;
  const stored = safeLocal.getItem(MAP_COLOURS_KEY);
  if (stored !== null) return stored === "relations";
  return safeLocal.getItem(LEGACY_MAP_MODE_KEY) === "strategic";
}

// Interior mutability, deliberately: the mounted subscribers, and nothing else.
const listeners = new Set<() => void>();

export function setRelationColours(on: boolean): void {
  if (typeof window === "undefined") return;
  safeLocal.setItem(MAP_COLOURS_KEY, on ? "relations" : "players");
  safeLocal.removeItem(LEGACY_MAP_MODE_KEY);
  for (const l of listeners) l();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current choice, re-rendering the caller when it changes. */
export function useRelationColours(): boolean {
  return useSyncExternalStore(subscribe, relationColours, () => false);
}
