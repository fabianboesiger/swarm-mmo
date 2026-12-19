// The game's visual tokens: every colour, font, type size, spacing step, radius, shadow and
// stacking layer the client draws with, DOM and canvas alike. Nothing else in `src/` may
// spell a colour or a font family; `theme.test.ts` fails the build if one does. The one
// other file allowed colours is `palette.ts`, which holds the colours the Colour vision
// setting swaps (self, ally, enemy, status, neutral bodies) and is not duplicated here.
//
// No React and no DOM here, so the canvas, the server-rendered site, the emails and
// `vite.config.ts` (which builds the global stylesheet from `globalStyles.ts`) can all
// import it.
//
// Decoration rules the tokens are built for, and that review holds every surface to: no
// accent border on only one side of anything, no small uppercase label above a heading, no
// glow or soft halo, no gradient fill. Selection and focus are a fill change or a full
// outline.

// ---------------------------------------------------------------------------------------
// Colour

/** The map behind everything. */
export const MAP_BG = "#0a0f1c";
/** Grid lines on the map. */
export const MAP_GRID = "#172038";
/** The cross marking each grid corner on the zoomed-in map. */
export const MAP_GRID_MARK = "#1e2844";
/** Every tenth corner, a little heavier, so distance reads at a glance. */
export const MAP_GRID_MAJOR = "#2d3859";

/** A panel, sheet or dialog. */
export const PANEL_BG = "#111829";
/** Something raised inside a panel: a hovered or selected row, a selected tab, an input. */
export const RAISED_BG = "#18213a";
/** Wells: an input's field, a meter's track, a tab row's trough. */
export const INSET_BG = "#0a0f1c";
/** Hairlines, panel edges, dividers, an idle control's border. */
export const PANEL_BORDER = "#27314f";
/** A secondary button's border and an input's border. */
export const PANEL_INPUT_BORDER = "#3a4670";

/** The floating surface over the map: HUD pills, the goal chip, toasts, the dial readout.
 *  Slightly see-through so the map still reads behind a corner of it. */
export const SURFACE_BG = "rgba(17, 24, 41, 0.94)";
export const SURFACE_BORDER = PANEL_BORDER;
export const SURFACE_TEXT = "#e7ecf6";

/** Dims the map behind a modal or a coach mark. */
export const SCRIM = "rgba(3, 6, 14, 0.6)";
/** Shadow under anything floating. */
export const SHADOW = "0 8px 24px rgba(0, 0, 0, 0.45)";

// Text ramp, brightest to dimmest. Every step reads at 4.5:1 or better on PANEL_BG and on
// RAISED_BG (pinned by theme.test.ts).
export const TEXT_STRONG = "#ffffff";
/** Body text. */
export const TEXT_COLOR = "#e7ecf6";
export const TEXT_MUTED = "#b8c1d6";
export const TEXT_DIM = "#a7b1c8";
export const TEXT_FAINT = "#98a3bc";
export const TEXT_GHOST = "#8f9ab4";
/** A disabled control's text. Deliberately below 4.5:1: WCAG exempts inactive controls. */
export const TEXT_DISABLED = "#5d6782";

/** The brand accent: primary actions, focus, the current goal. */
export const ACCENT = "#59d4ec";
export const ACCENT_HOVER = "#7ee0f2";
export const ACCENT_PRESSED = "#3fbad2";
/** Text and icons drawn on an ACCENT fill. */
export const ACCENT_INK = "#052530";
/** A tinted fill for a selected or "on" control. */
export const ACCENT_SOFT = "rgba(89, 212, 236, 0.14)";
/** The faint tint for "this row is mine". */
export const ROW_ACTIVE = "rgba(89, 212, 236, 0.07)";

/** Credits and anything paid for with them. */
export const GOLD = "#f2c94c";
export const GOLD_SOFT = "rgba(242, 201, 76, 0.14)";
/** Base techs in the tech tree: techs that act on your bases only. */
export const BASE_TECH = "#7fd9a3";
/** Text on a BASE_TECH fill. */
export const BASE_TECH_INK = "#06210f";
export const BASE_TECH_SOFT = "rgba(127, 217, 163, 0.10)";
export const BASE_TECH_LINE = "rgba(127, 217, 163, 0.35)";
/** Field effects: what a base does inside its radius, in the tech tree and the Build panel. */
export const FIELD_EFFECT = "#b69cff";
/** Text on a FIELD_EFFECT fill. */
export const FIELD_EFFECT_INK = "#1c1235";
export const FIELD_EFFECT_SOFT = "rgba(182, 156, 255, 0.12)";
export const FIELD_EFFECT_LINE = "rgba(182, 156, 255, 0.35)";
/** Informational highlights (a hint, a link inside prose). */
export const INFO = "#8ad8f2";
export const INFO_SOFT = "rgba(138, 216, 242, 0.12)";
/** The guest-account and sanction warnings: an orange that is not the palette's warn. */
export const CAUTION = "#f0a43a";
export const CAUTION_SOFT = "rgba(240, 164, 58, 0.12)";
export const CAUTION_LINE = "rgba(240, 164, 58, 0.35)";
/** The banned / blocked notice: a pink on a dark wine fill. */
export const NOTICE_BAD_TEXT = "#ffb4c4";
export const NOTICE_BAD_BG = "rgba(40, 8, 16, 0.94)";
export const NOTICE_BAD_LINE = "rgba(255, 120, 150, 0.4)";

// Canvas-only colours: the flat colours the map draws knock-outs, flashes and outlines
// with. A body's fill is not here: it is mixed from its owner's colour by `bodyFill`.
export const NEUTRAL_SUN = "#b0b8cc";
/** Selection and the map cursor: the HUD's focus colour, so "selected" reads the same on
 *  the map as in a panel. */
export const SELECTION = ACCENT;
export const CANVAS_TEXT = "#e7ecf6";
export const CANVAS_TEXT_SOFT = "#c8cfdf";
export const BLACK = "#000000";
export const WHITE = "#ffffff";
/** Clan marker colours a clan officer picks from. */
export const MARKER_COLORS = { blue: "#4fc3ff", red: "#ff5a5a", yellow: "#ffd34d" } as const;

// Colour arithmetic, for the canvas (which cannot use `color-mix`) and the contrast tests.

/**
 * The same colour at a given alpha, for the few places that need a translucent stop
 * inside a gradient rather than a globalAlpha over a solid fill.
 *
 * Player colours are hsl() strings from hueToColor and the fixed ones are #rrggbb, so
 * both forms are handled; anything else is returned unchanged, which degrades to a
 * fully opaque stop rather than an invalid colour the canvas would ignore.
 */
/** The two colour formats the game produces: `hueToColor`'s `hsl()` and the palettes' hex. */
const HSL_RE = /^hsl\(\s*([\d.]+)[,\s]+([\d.]+)%[,\s]+([\d.]+)%\s*\)$/;
const HEX_RE = /^#([0-9a-f]{6})$/i;

// Interior mutability, deliberately: the map asks for the same few translucent colours for
// every body on every frame, and parsing one is a regex and a string build. Keyed by colour and
// alpha; the set of colours in play is small, and the cache is dropped if it ever grows past
// MEMO_LIMIT, which only a stream of new colours could cause.
const MEMO_LIMIT = 1024;
const alphaMemo = new Map<string, string>();
const fillMemo = new Map<string, string>();

export function withAlpha(color: string, alpha: number): string {
  const key = `${color}|${alpha}`;
  const hit = alphaMemo.get(key);
  if (hit !== undefined) return hit;
  if (alphaMemo.size >= MEMO_LIMIT) alphaMemo.clear();
  const out = withAlphaUncached(color, alpha);
  alphaMemo.set(key, out);
  return out;
}

function withAlphaUncached(color: string, alpha: number): string {
  const hsl = HSL_RE.exec(color);
  if (hsl) return `hsla(${hsl[1]}, ${hsl[2]}%, ${hsl[3]}%, ${alpha})`;
  const hex = HEX_RE.exec(color);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }
  return color;
}

/**
 * sRGB channels in [0, 1] of a colour in either of the game's two formats. Throws on any
 * other format: every colour the renderer can pass is covered by a test, so an unknown one
 * is a new colour source that needs adding there, not something to guess at.
 */
export function colorToRgb(color: string): [number, number, number] {
  const hsl = HSL_RE.exec(color);
  if (hsl) {
    const h = Number(hsl[1]) % 360;
    const s = Number(hsl[2]) / 100;
    const l = Number(hsl[3]) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const channel = (n: number) => {
      const k = (n + h / 30) % 12;
      return l - (c / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    };
    return [channel(0), channel(8), channel(4)];
  }
  const hex = HEX_RE.exec(color);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  throw new Error(`colorToRgb: unsupported colour format ${color}`);
}

/**
 * `t` of `color` over `base` (t = 1 is `color`, 0 is `base`), as `#rrggbb`. The canvas
 * cannot use `color-mix`, and the result stays in one of the two formats the rest of the
 * colour arithmetic accepts.
 */
export function mixColor(color: string, base: string, t: number): string {
  const a = colorToRgb(color);
  const b = colorToRgb(base);
  const hex = (i: number) => Math.round((a[i] * t + b[i] * (1 - t)) * 255).toString(16).padStart(2, "0");
  return `#${hex(0)}${hex(1)}${hex(2)}`;
}

/** Share of the owner's colour in a body's fill: enough to read as theirs without the fill
 *  competing with the white count on it. */
export const BODY_FILL_TINT = 0.2;

/** A body's fill: its owner's colour sunk into the map background. */
export function bodyFill(color: string): string {
  const hit = fillMemo.get(color);
  if (hit !== undefined) return hit;
  if (fillMemo.size >= MEMO_LIMIT) fillMemo.clear();
  const out = mixColor(color, MAP_BG, BODY_FILL_TINT);
  fillMemo.set(color, out);
  return out;
}

/** WCAG 2 relative luminance. */
export function relativeLuminance(color: string): number {
  const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = colorToRgb(color);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/** WCAG 2 contrast ratio, 1 (none) to 21 (black on white). */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Black or white, whichever reads better on `background`. At least 4.5:1 on any colour. */
export function inkOn(background: string): typeof BLACK | typeof WHITE {
  return contrastRatio(background, BLACK) >= contrastRatio(background, WHITE) ? BLACK : WHITE;
}


// ---------------------------------------------------------------------------------------
// Type

/** UI text. Inter is bundled (main.tsx imports it), so the fallbacks only cover the
 *  scripts it lacks, Chinese chiefly. */
export const FONT_FAMILY = "'Inter Variable', Inter, system-ui, -apple-system, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif";
/** Headings and the numbers on the map and in the HUD. */
export const FONT_DISPLAY = "'Space Grotesk Variable', 'Space Grotesk', 'Inter Variable', Inter, system-ui, sans-serif";
/** Codes and ids shown as data. */
export const FONT_MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

/** The type scale in px. Nothing a player reads is smaller than `xs`. */
export const FS = { xs: 12, sm: 13, md: 14, lg: 17, xl: 22, xxl: 28 } as const;
export type FontSizeToken = keyof typeof FS;
/** Type on the generated preview card (1200 x 630), which a feed shows at about 500 px wide. */
export const CARD_FS = { wordmark: 112, lead: 32, url: 24 } as const;

// ---------------------------------------------------------------------------------------
// Space, shape, layers

/** Spacing on a 4 px grid: `space(3)` is 12 px. */
export const space = (steps: number) => steps * 4;
export const RADIUS = { sm: 8, md: 12, lg: 18, pill: 999 } as const;
/** The smallest thing a finger is asked to hit. */
export const TOUCH_TARGET = 44;

// Stacking layers for everything drawn over the map, lowest first. Modals take their own
// values through `ModalOverlay`'s `zIndex` (Z_MODAL and up), all above these.
export const Z_MAP_UI = 20; // map controls, selection toolbar
export const Z_TOP_BAR = 1000; // the HUD: top bar, goal chip, bottom navigation
export const Z_RADIAL = 1050; // radial menus and the send dial: above the HUD, below a panel
export const Z_PANEL = 1100; // side panels and bottom sheets
export const Z_COACH = 1150; // coach marks and the HUD tour, over a panel they point into
export const Z_NOTICE = 1200; // toasts and banners: readable while a full-width panel is open
export const Z_POPOVER = 1250; // the HUD's own popovers, which drop over a panel
export const Z_MODAL = 1900; // the lowest modal; stacked modals go up from here
