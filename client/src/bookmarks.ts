import { useSyncExternalStore } from "react";

import { safeLocal, type SafeStorage } from "./storage";

/**
 * Planets a player has bookmarked, kept in this browser per identity. Each keeps the
 * position it had when it was saved, so "go to" works for a planet that is not loaded.
 */
export interface Bookmark {
  /** The planet id, as a decimal string: localStorage holds JSON, which has no bigint. */
  id: string;
  /** The player's own label, or "" to show the planet's current name. */
  name: string;
  x: number;
  y: number;
}

export const MAX_BOOKMARK_NAME_LENGTH = 32;

const PREFIX = "bookmarks:";
const keyFor = (identity: string) => `${PREFIX}${identity}`;

/** Parses the stored list, dropping anything that is not a well-formed bookmark. */
export function parseBookmarks(raw: string | null): Bookmark[] {
  if (!raw) return [];
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter((b): b is Bookmark =>
      typeof b === "object" && b !== null
      && typeof b.id === "string" && /^\d+$/.test(b.id)
      && typeof b.name === "string"
      && typeof b.x === "number" && typeof b.y === "number");
  } catch {
    return [];
  }
}

/** Adds a bookmark at the end, or returns the list unchanged when the planet is already in it. */
export function addBookmark(list: readonly Bookmark[], b: Bookmark): Bookmark[] {
  if (list.some((e) => e.id === b.id)) return [...list];
  return [...list, { ...b, name: cleanName(b.name) }];
}

export function removeBookmark(list: readonly Bookmark[], id: string): Bookmark[] {
  return list.filter((b) => b.id !== id);
}

/** A blank name clears the label, so the planet's own name shows again. */
export function renameBookmark(list: readonly Bookmark[], id: string, name: string): Bookmark[] {
  const clean = cleanName(name);
  return list.map((b) => (b.id === id ? { ...b, name: clean } : b));
}

/** What a bookmark shows: the player's label, else the planet's current name, else its id. */
export function bookmarkLabel(b: Bookmark, planetName: string | undefined): string {
  return b.name || planetName || `#${b.id}`;
}

function cleanName(name: string): string {
  return [...name.replace(/\p{Cc}/gu, "").trim()].slice(0, MAX_BOOKMARK_NAME_LENGTH).join("");
}

// One cached list per storage and identity, so `useSyncExternalStore` sees a stable
// snapshot, and one listener set, so the selection tray and the panel update together.
const caches = new WeakMap<SafeStorage, Map<string, Bookmark[]>>();
const listeners = new Set<() => void>();

function cacheOf(storage: SafeStorage): Map<string, Bookmark[]> {
  let cache = caches.get(storage);
  if (!cache) caches.set(storage, (cache = new Map()));
  return cache;
}

export function getBookmarks(identity: string, storage: SafeStorage = safeLocal): Bookmark[] {
  const cache = cacheOf(storage);
  let list = cache.get(identity);
  if (!list) {
    list = parseBookmarks(storage.getItem(keyFor(identity)));
    cache.set(identity, list);
  }
  return list;
}

export function setBookmarks(identity: string, list: Bookmark[], storage: SafeStorage = safeLocal): void {
  cacheOf(storage).set(identity, list);
  storage.setItem(keyFor(identity), JSON.stringify(list));
  for (const l of listeners) l();
}

/**
 * Another tab of the same browser wrote bookmarks: drop the cached list so the next read
 * picks up its write, rather than this tab's next write overwriting it.
 */
export function onStorageChange(key: string | null, storage: SafeStorage = safeLocal): void {
  if (key !== null && !key.startsWith(PREFIX)) return;
  const cache = cacheOf(storage);
  if (key === null) cache.clear();
  else cache.delete(key.slice(PREFIX.length));
  for (const l of listeners) l();
}

const onStorageEvent = (e: StorageEvent) => onStorageChange(e.key);

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorageEvent);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorageEvent);
  };
}

export function useBookmarks(identity: string): Bookmark[] {
  return useSyncExternalStore(subscribe, () => getBookmarks(identity), () => getBookmarks(identity));
}
