// Strings with a layout budget.
//
// Some UI has no room to grow. An icon button sets its label on one line under the icon,
// and a long word widens a map-tool tile past its column or makes the plate under a radial
// menu item run into its neighbour's. English happens to be short enough that the constraint has never bitten,
// which is exactly why it needs writing down before a translation exists.
//
// The budget is attached to a key prefix rather than to a call site, so a translator can
// see it from the key they are editing without reading IconButton.tsx. i18n.test.ts
// enforces it across every published locale, and against the pseudo-locale, whose ~40%
// expansion is what proves the budget is real rather than an accident of English.

/** Latin-width characters an icon button's one-line label can hold at the default size. */
export const RIM_MAX_CHARS = 9;

/**
 * Width of a label in the units RIM_MAX_CHARS counts.
 *
 * A CJK glyph occupies about two Latin character widths, so counting characters would let
 * a Chinese label of nine characters through at roughly twice the space the arc has. The
 * ranges below are the East Asian Wide and Fullwidth blocks: CJK ideographs, kana, Hangul
 * and fullwidth punctuation.
 */
export function displayWidth(label: string): number {
  let width = 0;
  for (const ch of label) {
    const c = ch.codePointAt(0)!;
    const wide =
      (c >= 0x1100 && c <= 0x115f) || // Hangul Jamo
      (c >= 0x2e80 && c <= 0xa4cf) || // CJK radicals, kana, ideographs
      (c >= 0xac00 && c <= 0xd7a3) || // Hangul syllables
      (c >= 0xf900 && c <= 0xfaff) || // CJK compatibility ideographs
      (c >= 0xfe30 && c <= 0xfe6f) || // CJK compatibility forms
      (c >= 0xff00 && c <= 0xff60) || // fullwidth forms
      (c >= 0xffe0 && c <= 0xffe6);
    width += wide ? 2 : 1;
  }
  return width;
}

/** Key prefix -> maximum rendered length. */
export const LENGTH_LIMITS: Record<string, number> = {
  "rim.": RIM_MAX_CHARS,
};
