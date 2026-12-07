// Clan markers: Attack, Defend or Supply on a body, shown to the setter's clan.
//
// Pure rules mirrored from server/spacetimedb/src/clan_marker.rs. The table rows arrive
// already scoped to the caller's clan (the subscription joins against their own
// `clan_member2` row), so everything here can assume every row is the caller's clan's.
import { CLAN_MARKER_MAX_ACTIVE_PER_PLAYER } from "./balance.generated";
import type { Key } from "./i18n/types";
import { MARKER_COLORS } from "./theme";

/** Wire order: the `kind` argument of `setClanMarker`. */
export const MARKER_KINDS = ["attack", "defend", "supply"] as const;
export type MarkerKind = (typeof MARKER_KINDS)[number];

export function markerKindOf(kind: number): MarkerKind {
  return MARKER_KINDS[kind] ?? "attack";
}

export function markerLabelKey(kind: MarkerKind): Key {
  return `marker.${kind}` as Key;
}

/** Flag colours. Distinct hues that also read apart for the common colour-vision types. */
export const MARKER_COLOURS: Record<MarkerKind, string> = {
  attack: MARKER_COLORS.red,
  defend: MARKER_COLORS.blue,
  supply: MARKER_COLORS.yellow,
};

/** Mirror of `marker_placement`: whether one more marker fits, given how many are up. */
export function canPlaceMarker(activeMine: number, replacesOwn: boolean): boolean {
  return replacesOwn || activeMine < CLAN_MARKER_MAX_ACTIVE_PER_PLAYER;
}

/** Mirror of `may_clear_marker`. */
export function canClearMarker(isSetter: boolean, isLeader: boolean): boolean {
  return isSetter || isLeader;
}

/** What the marker picker offers on one body. */
export interface MarkerPickerState {
  /** The three kinds, each settable or not (the per-player cap). */
  kinds: { kind: MarkerKind; enabled: boolean; current: boolean }[];
  /** Whether Clear is offered: a marker is on the body and the caller may take it down. */
  canClear: boolean;
}

export function markerPicker(opts: {
  /** The clan's marker on this body, if any. */
  existing: { kind: number; setByMe: boolean } | null;
  /** Markers the caller has up anywhere. */
  activeMine: number;
  isLeader: boolean;
}): MarkerPickerState {
  const replacesOwn = opts.existing?.setByMe ?? false;
  const fits = canPlaceMarker(opts.activeMine, replacesOwn);
  return {
    kinds: MARKER_KINDS.map((kind, i) => ({
      kind,
      enabled: fits,
      current: opts.existing?.kind === i,
    })),
    canClear: opts.existing !== null && canClearMarker(opts.existing.setByMe, opts.isLeader),
  };
}

/** Whether two body references name the same body (`NamedBody` from the bindings). */
export function sameBody(a: { tag: string; value: bigint }, b: { tag: string; value: bigint }): boolean {
  return a.tag === b.tag && a.value === b.value;
}
