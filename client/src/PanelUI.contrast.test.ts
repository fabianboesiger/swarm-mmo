import { describe, it, expect } from "vitest";
import { PANEL_BG, TEXT_DIM, TEXT_FAINT, TEXT_GHOST, TEXT_MUTED, TEXT_STRONG } from "./PanelUI";
import { TEXT_COLOR, SURFACE_TEXT } from "./constants";

/** WCAG relative luminance of a #rgb or #rrggbb colour. */
function luminance(hex: string): number {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("panel text contrast", () => {
  const ramp = { TEXT_STRONG, TEXT_COLOR, SURFACE_TEXT, TEXT_MUTED, TEXT_DIM, TEXT_FAINT, TEXT_GHOST };

  it("reads at 4.5:1 or better on the panel background, every step of the ramp", () => {
    for (const [name, colour] of Object.entries(ramp)) {
      expect(contrast(colour, PANEL_BG), name).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the ramp in order, brightest to dimmest", () => {
    const order = [TEXT_MUTED, TEXT_DIM, TEXT_FAINT, TEXT_GHOST].map((c) => contrast(c, PANEL_BG));
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeLessThan(order[i - 1]);
  });
});
