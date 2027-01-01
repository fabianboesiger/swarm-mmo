/**
 * Browser storage that cannot throw.
 *
 * `localStorage` and `sessionStorage` throw when storage is blocked (Brave shields, an
 * enterprise policy, some private-browsing modes, a third-party iframe) and on a full quota.
 * Several reads happen inside `useState` initializers and on the connect path, where an
 * uncaught throw unmounted the whole app to a blank screen. Everything goes through here
 * instead, with one rule: a read that fails is a read of an absent key, and a write that
 * fails is dropped. So a browser without storage plays like a first visit every load (a new
 * guest, tips shown again) rather than not at all. The first failure per storage area is
 * logged, so the degradation is visible in the console.
 */

export interface SafeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** `area` is resolved lazily: on some browsers merely reading `window.localStorage` throws. */
export function safeStorage(label: string, area: () => Storage): SafeStorage {
  let warned = false;
  const fail = (err: unknown) => {
    if (warned) return;
    warned = true;
    console.warn(`${label} unavailable, continuing without it:`, err);
  };
  return {
    getItem(key) {
      try { return area().getItem(key); } catch (err) { fail(err); return null; }
    },
    setItem(key, value) {
      try { area().setItem(key, value); } catch (err) { fail(err); }
    },
    removeItem(key) {
      try { area().removeItem(key); } catch (err) { fail(err); }
    },
  };
}

export const safeLocal = safeStorage("localStorage", () => window.localStorage);
export const safeSession = safeStorage("sessionStorage", () => window.sessionStorage);

/** The player's session token, written by db.ts on connect. */
export const TOKEN_KEY = "spacetimedb_token";

/**
 * A preference stored as "hidden": an absent key means enabled, turning it off writes
 * `"1"`, and turning it back on removes the key, so the stored state matches a browser that
 * has never touched the setting.
 */
export function hiddenFlagEnabled(key: string, storage: SafeStorage = safeLocal): boolean {
  return storage.getItem(key) !== "1";
}

export function setHiddenFlagEnabled(key: string, enabled: boolean, storage: SafeStorage = safeLocal): void {
  if (enabled) storage.removeItem(key);
  else storage.setItem(key, "1");
}
