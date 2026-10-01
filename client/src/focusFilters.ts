import type { FocusCandidate } from "./gameLogic";
import type { BodyKind } from "./targeting";

/** A Focus panel body kind, as the rest of the client names it. */
export const bodyKindOf = (kind: FocusCandidate["kind"]): BodyKind => (kind === "blackHole" ? "blackhole" : kind);

/**
 * The Focus panel's body filters: the way to find one planet among two hundred, and what
 * makes the list usable by keyboard and screen reader, where scanning the map is not an
 * option. Pure, so the rules are unit-tested; the panel only supplies the facts a body row
 * does not carry itself (its galaxy, its name, its automations).
 */

/** Automation state a body can be filtered by. Attack means auto-attack for a planet and
 *  the relay for a sun, which is the same standing order under another name. */
export type AutoFilter = "any" | "upgradeOn" | "upgradeOff" | "attackOn" | "attackOff";

export interface FocusFilter {
  /** Matches the body's id ("1234" or "#1234") or, case-insensitively, part of its name. */
  search: string;
  minLevel: number | null;
  maxLevel: number | null;
  minProbes: number | null;
  /** Only bodies in this galaxy. */
  galaxy: bigint | null;
  auto: AutoFilter;
}

export const NO_FILTER: FocusFilter = {
  search: "",
  minLevel: null,
  maxLevel: null,
  minProbes: null,
  galaxy: null,
  auto: "any",
};

/** What the filter needs to know about a body beyond its row. */
export interface FocusFacts {
  nameOf: (b: FocusCandidate) => string | undefined;
  galaxyOf: (b: FocusCandidate) => bigint | null;
  upgradeAuto: ReadonlySet<bigint>;
  /** Planets with an auto-attack, or suns with a relay, depending on the tab. */
  attackAuto: ReadonlySet<bigint>;
}

/** Whether anything in `f` narrows the list at all. */
export function filterActive(f: FocusFilter): boolean {
  return (
    f.search.trim() !== "" ||
    f.minLevel !== null ||
    f.maxLevel !== null ||
    f.minProbes !== null ||
    f.galaxy !== null ||
    f.auto !== "any"
  );
}

function matchesSearch(b: FocusCandidate, query: string, facts: FocusFacts): boolean {
  const q = query.trim().replace(/^#/, "").toLowerCase();
  if (q === "") return true;
  if (b.id.toString().startsWith(q)) return true;
  return facts.nameOf(b)?.toLowerCase().includes(q) ?? false;
}

/** The bodies `f` lets through, in their input order. */
export function filterBodies(bodies: readonly FocusCandidate[], f: FocusFilter, facts: FocusFacts): FocusCandidate[] {
  return bodies.filter((b) => {
    if (!matchesSearch(b, f.search, facts)) return false;
    if (f.minLevel !== null && b.level < f.minLevel) return false;
    if (f.maxLevel !== null && b.level > f.maxLevel) return false;
    if (f.minProbes !== null && b.probes < f.minProbes) return false;
    if (f.galaxy !== null && facts.galaxyOf(b) !== f.galaxy) return false;
    switch (f.auto) {
      case "upgradeOn": return facts.upgradeAuto.has(b.id);
      case "upgradeOff": return !facts.upgradeAuto.has(b.id);
      case "attackOn": return facts.attackAuto.has(b.id);
      case "attackOff": return !facts.attackAuto.has(b.id);
      default: return true;
    }
  });
}
