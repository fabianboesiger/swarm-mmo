import { describe, expect, it } from "vitest";
import { COLOUR_VISION_MODES, parseColourVision } from "./colourVision";
import { hueToColor, strategicColor } from "./constants";
import { PALETTES } from "./palette";
import { withAlpha } from "./theme";

const hslParts = (c: string) => {
  const m = /^hsl\((\d+(?:\.\d+)?), (\d+)%, (\d+(?:\.\d+)?)%\)$/.exec(c);
  if (!m) throw new Error(`not an hsl() colour: ${c}`);
  return { h: Number(m[1]), s: Number(m[2]), l: Number(m[3]) };
};

describe("parseColourVision", () => {
  it("round-trips every mode", () => {
    for (const mode of COLOUR_VISION_MODES) expect(parseColourVision(mode)).toBe(mode);
  });

  it("falls back to default for anything else", () => {
    expect(parseColourVision(null)).toBe("default");
    expect(parseColourVision("")).toBe("default");
    expect(parseColourVision("deuteranopia")).toBe("default");
  });
});

describe("strategic palettes", () => {
  it("keeps the original default colours", () => {
    expect(strategicColor("self", "default")).toBe("#3388ff");
    expect(strategicColor("ally", "default")).toBe("#33ff88");
    expect(strategicColor("enemy", "default")).toBe("#ff3333");
  });

  it("gives three distinct colours in every mode", () => {
    for (const mode of COLOUR_VISION_MODES) {
      const p = PALETTES[mode];
      expect(new Set([p.self, p.ally, p.enemy]).size).toBe(3);
    }
  });
});

describe("hueToColor", () => {
  it("is unchanged in the default mode", () => {
    expect(hueToColor(190, "default")).toBe("hsl(190, 80%, 60%)");
  });

  it("keeps the player's hue in every mode", () => {
    for (const mode of COLOUR_VISION_MODES) {
      for (const hue of [0, 45, 120, 200, 300]) expect(hslParts(hueToColor(hue, mode)).h).toBe(hue);
    }
  });

  it("separates red from green by lightness for protan/deutan and high contrast", () => {
    for (const mode of ["protanDeutan", "highContrast"] as const) {
      expect(hslParts(hueToColor(0, mode)).l).toBeLessThanOrEqual(hslParts(hueToColor(120, mode)).l - 15);
    }
  });

  it("separates blue from yellow by lightness for tritan", () => {
    expect(hslParts(hueToColor(240, "tritan")).l).toBeLessThanOrEqual(hslParts(hueToColor(60, "tritan")).l - 15);
  });

  it("never draws a colour darker than default", () => {
    for (const mode of COLOUR_VISION_MODES) {
      for (let hue = 0; hue < 360; hue += 15) expect(hslParts(hueToColor(hue, mode)).l).toBeGreaterThanOrEqual(60);
    }
  });

  it("produces colours withAlpha can take an alpha out of", () => {
    for (const mode of COLOUR_VISION_MODES) {
      for (const hue of [0, 33, 187, 359]) expect(withAlpha(hueToColor(hue, mode), 0.5)).toMatch(/^hsla\(/);
    }
  });
});
