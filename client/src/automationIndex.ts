// The player's own automations, keyed by source body, as the map's menus read them. Every
// automation stamps `lastFiredAt` on its row each time it fires, which nothing on the client
// shows; these comparisons ignore it, so a firing automation does not re-render the map.
import type { AttackAutomation, BaseRelayAutomation, SunAttackAutomation } from "./generated/types";

export function sameAttackAutomation(a: AttackAutomation, b: AttackAutomation): boolean {
  return a.targetPlanetId === b.targetPlanetId
    && a.targetSunId === b.targetSunId
    && a.targetBaseId === b.targetBaseId
    && a.threshold === b.threshold;
}

export function sameSunAttackAutomation(a: SunAttackAutomation, b: SunAttackAutomation): boolean {
  return a.targetSunId === b.targetSunId
    && a.targetBlackHole === b.targetBlackHole
    && a.threshold === b.threshold;
}

export function sameBaseRelay(a: BaseRelayAutomation, b: BaseRelayAutomation): boolean {
  return a.targetBaseId === b.targetBaseId && a.threshold === b.threshold;
}

/** Same keys, and `same` holds for each key's rows. */
export function sameRows<K, R>(a: ReadonlyMap<K, R>, b: ReadonlyMap<K, R>, same: (x: R, y: R) => boolean): boolean {
  if (a.size !== b.size) return false;
  for (const [k, x] of a) {
    const y = b.get(k);
    if (y === undefined || !same(x, y)) return false;
  }
  return true;
}

export function sameSet<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}
