import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Angry, Bomb, Brain, CircleAlert, CircleQuestionMark, Laugh, Shield, Skull, Swords, type LucideIcon } from "lucide-react";
import { EMOTE_LIFETIME_MINUTES, EMOTE_PRICE_CREDITS, EMOTE_PRICE_CREDITS_DEFAULT } from "./balance.generated";
import type { en } from "./i18n/en";
import type { Key } from "./i18n/types";
import type { EmoteTarget } from "./generated/types";
import type { BodyKind } from "./targeting";

// Emote registry.
//
// An emote is a glyph a player pins on one of their own bodies; everyone sees it for
// EMOTE_LIFETIME_MINUTES. The picker ring, the Customize panel and the canvas renderer all
// derive from `EMOTES`, and the server only validates the id against `EMOTE_COUNT` and its
// price in `EMOTE_PRICE_CREDITS`.
//
// To add an emote:
//   1. Pick an icon at https://lucide.dev/icons, import it above and append
//      `{ id: <next index>, slug, icon, labelKey }` to `EMOTES`.
//   2. In shared/balance.json bump `EMOTE_COUNT` and give the id a price in
//      `EMOTE_PRICE_CREDITS` (0 = free to everyone). Then run `UPDATE_FIXTURES=1 cargo test`
//      in server/spacetimedb and `npm run generate:balance` here.
//   3. Add `labelKey` to all seven catalogues in src/i18n. It is a `rim.*` key because it
//      is drawn on a ring button's rim, so it has the RIM_MAX_CHARS budget.
//   4. Add a patch note.
// emotes.test.ts fails if step 1 and step 2 disagree, or if an id has no explicit price.

/** A catalogue key whose entry is a plain string, not a function taking arguments. */
type LabelKey = { [K in Key]: (typeof en)[K] extends string ? K : never }[Key];

export interface Emote {
  /** Matches `Emote.emote` on the server (= index in `EMOTES`). Never renumber one. */
  id: number;
  /** Stable name for test ids. */
  slug: string;
  icon: LucideIcon;
  labelKey: LabelKey;
}

export const EMOTES: readonly Emote[] = [
  { id: 0, slug: "shield", icon: Shield, labelKey: "rim.emoteShield" },
  { id: 1, slug: "swords", icon: Swords, labelKey: "rim.emoteSwords" },
  { id: 2, slug: "angry", icon: Angry, labelKey: "rim.emoteAngry" },
  { id: 3, slug: "laughing", icon: Laugh, labelKey: "rim.emoteLaughing" },
  { id: 4, slug: "question", icon: CircleQuestionMark, labelKey: "rim.emoteQuestion" },
  { id: 5, slug: "exclamation", icon: CircleAlert, labelKey: "rim.emoteExclamation" },
  { id: 6, slug: "skull", icon: Skull, labelKey: "rim.emoteSkull" },
  { id: 7, slug: "brain", icon: Brain, labelKey: "rim.emoteBrain" },
  { id: 8, slug: "bomb", icon: Bomb, labelKey: "rim.emoteBomb" },
];

export const EMOTE_LIFETIME_MS = EMOTE_LIFETIME_MINUTES * 60_000;

/** `PlayerUnlock.itemKind` of an emote (0 = skin, 1 = particle effect). */
export const ITEM_KIND_EMOTE = 2;

/** Credit price of an emote, mirroring the server's `emote_price_credits`. 0 = free. */
export function emotePrice(id: number): number {
  return EMOTE_PRICE_CREDITS[id] ?? EMOTE_PRICE_CREDITS_DEFAULT;
}

/**
 * Ids of every emote `myIdentity` may place: the free ones, plus the paid ones they hold a
 * `PlayerUnlock` for.
 */
export function usableEmotes(
  unlocks: Iterable<{ playerHex: string; itemKind: number; itemId: number }>,
  myIdentity: string,
): Set<number> {
  const usable = new Set(EMOTES.filter((e) => emotePrice(e.id) === 0).map((e) => e.id));
  for (const u of unlocks) {
    if (u.playerHex === myIdentity && u.itemKind === ITEM_KIND_EMOTE) usable.add(u.itemId);
  }
  return usable;
}

/** What an emote's row in the Customize panel offers. */
export type EmoteRowState =
  | { kind: "free" }
  | { kind: "owned" }
  | { kind: "buy"; price: number; enabled: boolean };

export function emoteRowState(price: number, owned: boolean, verified: boolean, credits: number): EmoteRowState {
  if (price === 0) return { kind: "free" };
  if (owned) return { kind: "owned" };
  return { kind: "buy", price, enabled: verified && credits >= price };
}

// ── Targets ──────────────────────────────────────────────────────────────────

/** The map's name for the body an emote target names. */
export function targetBody(target: EmoteTarget): { kind: BodyKind; id: bigint } {
  switch (target.tag) {
    case "Planet": return { kind: "planet", id: target.value };
    case "Sun": return { kind: "sun", id: target.value };
    case "Meteorite": return { kind: "comet", id: target.value };
    case "Base": return { kind: "base", id: target.value };
    case "BlackHole": return { kind: "blackhole", id: target.value };
  }
}

/** The emote target for one of the map's bodies. */
export function emoteTarget(kind: BodyKind, id: bigint): EmoteTarget {
  switch (kind) {
    case "planet": return { tag: "Planet", value: id };
    case "sun": return { tag: "Sun", value: id };
    case "comet": return { tag: "Meteorite", value: id };
    case "base": return { tag: "Base", value: id };
    case "blackhole": return { tag: "BlackHole", value: id };
  }
}

/**
 * How visible an emote is at `now`: it pops in over `popMs` after being set and fades out
 * over the last `fadeMs` before `expiresAtMs`. 0 once expired.
 */
export function emoteAlpha(now: number, expiresAtMs: number, popMs: number, fadeMs: number): number {
  const left = expiresAtMs - now;
  if (left <= 0) return 0;
  const age = EMOTE_LIFETIME_MS - left;
  const popIn = Math.min(1, Math.max(0, age / popMs));
  const fadeOut = Math.min(1, left / fadeMs);
  return Math.min(popIn, fadeOut);
}

// ── Canvas glyphs ────────────────────────────────────────────────────────────

/** Side of the cached glyph bitmap in pixels, drawn smaller; large enough for a 2x screen. */
const GLYPH_SPRITE_PX = 64;

/**
 * The glyph images, built once per emote and ink on first use and kept for the session. A Lucide
 * icon is a React component, so it is rendered into a detached node to get its SVG markup,
 * which is then loaded as an image the canvas can draw. Loading is asynchronous, so the
 * first frames after a new emote appears draw only its disc.
 */
const glyphCache = new Map<string, HTMLImageElement>();

/** Emote `id` stroked in `ink`, the colour `inkOn` picked for the disc behind it. */
export function emoteGlyph(id: number, ink: string): HTMLImageElement | null {
  const key = `${id}:${ink}`;
  const cached = glyphCache.get(key);
  if (cached) return cached.complete && cached.naturalWidth > 0 ? cached : null;
  const emote = EMOTES[id];
  if (!emote) return null;
  const host = document.createElement("div");
  const root = createRoot(host);
  flushSync(() => {
    root.render(createElement(emote.icon, { size: GLYPH_SPRITE_PX, color: ink, strokeWidth: 2.25 }));
  });
  const markup = host.innerHTML;
  root.unmount();
  const img = new Image(GLYPH_SPRITE_PX, GLYPH_SPRITE_PX);
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  glyphCache.set(key, img);
  return null;
}
