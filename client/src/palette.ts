// Every colour that carries meaning in a pair a colour-blind player could confuse, one set
// per Colour vision mode. The canvas reads `PALETTES[mode]` once per frame; the DOM reads
// the same values through CSS custom properties (`cssVar`), which `applyPaletteToDocument`
// sets on the root element, so every open panel follows a change without re-rendering.
//
// Not in here, because they are the same in every mode: the brand cyan, gold, the text
// and panel greys, backgrounds, white flashes, and player colours (`hueToColor`, which
// takes the mode itself).
//
// Default is exactly the colours the game had before the setting existed. The other modes
// were picked by simulating each colour vision type (Machado 2009) and maximising the
// smallest CIEDE2000 distance within each group that appears together, with every colour
// at 4.5:1 or more against BG_COLOR: self / ally / enemy first, then the meteorite colour
// and the neutral grey against those three. Good and bad in the panels reuse ally and
// enemy, so one colour means one thing everywhere.
//
// Every value is `#rrggbb`: `withAlpha` parses only that and hsl(), and the Glow effect
// throws on a colour it cannot take an alpha out of.
import type { ColourVision } from "./colourVision";

export interface Palette {
  /** Strategic-map relations: you, your clan, everyone else. */
  self: string;
  ally: string;
  enemy: string;
  /** Panel status: a good or bad outcome, a caution, and the warning/error colour. */
  success: string;
  danger: string;
  warn: string;
  alert: string;
  /** Meteorites, unclaimed bases, comet timers and unstable black holes. */
  meteorite: string;
  /** Unowned planets, comets and suns: fill, rim and text. */
  neutralFill: string;
  neutralRing: string;
  neutralText: string;
  /** Log colours by body. Default keeps a colour per body; the other modes use good / bad. */
  logSunBad: string;
  logSunGood: string;
  logIncoming: string;
  logBhBad: string;
  logBhGood: string;
  logBhIncoming: string;
}

export type PaletteKey = keyof Palette;

/**
 * A colour vision mode's palette from its four chosen colours. Status and log colours
 * follow the relations, and caution shares the meteorite colour, so each mode adds only
 * colours that were checked against each other.
 */
function colourBlindPalette(p: {
  self: string; ally: string; enemy: string; meteorite: string;
  neutralFill: string; neutralRing: string; neutralText: string;
}): Palette {
  return {
    ...p,
    success: p.ally,
    danger: p.enemy,
    warn: p.meteorite,
    alert: p.enemy,
    logSunBad: p.enemy,
    logSunGood: p.ally,
    logIncoming: p.meteorite,
    logBhBad: p.enemy,
    logBhGood: p.ally,
    logBhIncoming: p.meteorite,
  };
}

export const PALETTES: Record<ColourVision, Palette> = {
  default: {
    self: "#3388ff",
    ally: "#33ff88",
    enemy: "#ff3333",
    success: "#44ff88",
    danger: "#ff4444",
    warn: "#c9a227",
    alert: "#ff2d78",
    meteorite: "#ffb648",
    neutralFill: "#33334e",
    neutralRing: "#5c5c8c",
    neutralText: "#7878b8",
    logSunBad: "#ff8844",
    logSunGood: "#ffd166",
    logIncoming: "#ffaa44",
    logBhBad: "#ff6b6b",
    logBhGood: "#c792ea",
    logBhIncoming: "#ff8fa3",
  },
  protanDeutan: colourBlindPalette({
    self: "#4d6aff", ally: "#b2fff9", enemy: "#e83030", meteorite: "#ffff00",
    neutralFill: "#4e4e4e", neutralRing: "#8c8c8c", neutralText: "#b7b7b7",
  }),
  tritan: colourBlindPalette({
    self: "#4d6aff", ally: "#f0ff4d", enemy: "#e83030", meteorite: "#ffb866",
    neutralFill: "#3a343d", neutralRing: "#695e6e", neutralText: "#8a7b90",
  }),
  // Separates under every type at once, for a player who does not know which they have.
  highContrast: colourBlindPalette({
    self: "#6666ff", ally: "#b2ffdf", enemy: "#e63900", meteorite: "#ffff33",
    neutralFill: "#3a343d", neutralRing: "#695e6e", neutralText: "#8a7b90",
  }),
};

const PALETTE_KEYS = Object.keys(PALETTES.default) as PaletteKey[];

const cssName = (key: PaletteKey) => `--c-${key}`;

/**
 * The DOM's way in: `var(--c-<key>, <default>)`. The fallback is Default's colour, so a
 * style is valid before `applyPaletteToDocument` has run and on server-rendered pages.
 */
export const cssVar = Object.fromEntries(
  PALETTE_KEYS.map((key) => [key, `var(${cssName(key)}, ${PALETTES.default[key]})`]),
) as Record<PaletteKey, string>;

/** Sets every `--c-<key>` on the root element to the mode's colour. */
export function applyPaletteToDocument(mode: ColourVision): void {
  if (typeof document === "undefined") return;
  const style = document.documentElement.style;
  for (const key of PALETTE_KEYS) style.setProperty(cssName(key), PALETTES[mode][key]);
}
