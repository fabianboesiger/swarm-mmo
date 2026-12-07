import { describe, it, expect } from "vitest";
import { zoomedOutBodySize, GRID_UNIT, GALAXY_VIEW_ZOOM, GALAXY_ENTITY_MIN_PX, MIN_ZOOM, hueToColor } from "./constants";
import { COLOUR_VISION_MODES } from "./colourVision";
import { PALETTES } from "./palette";
import { colorToRgb, contrastRatio, inkOn } from "./theme";

// The world-space square a sun/black hole draws as on the zoomed-out map, and the same
// size hit-testing (findSunAt/findBlackHoleAt in GameCanvas) reads for its click radius.
// A mismatch here means a body visible on the minimap is not clickable, or vice versa.
describe("zoomedOutBodySize", () => {
  const constantSize = GRID_UNIT * 0.92;

  it("is the flat GRID_UNIT-based size above the galaxy-cluster threshold", () => {
    expect(zoomedOutBodySize(GALAXY_VIEW_ZOOM)).toBeCloseTo(constantSize);
    expect(zoomedOutBodySize(1)).toBeCloseTo(constantSize);
  });

  it("stays continuous just below the threshold, where the per-pixel floor has not yet overtaken it", () => {
    // GALAXY_ENTITY_MIN_PX / zoom only exceeds the flat size once zoom drops below
    // GALAXY_ENTITY_MIN_PX / constantSize, which is well under GALAXY_VIEW_ZOOM.
    const justBelow = GALAXY_VIEW_ZOOM - 0.0001;
    expect(zoomedOutBodySize(justBelow)).toBeCloseTo(constantSize);
  });

  it("floors to GALAXY_ENTITY_MIN_PX screen pixels far enough out", () => {
    const size = zoomedOutBodySize(MIN_ZOOM);
    expect(size).toBeCloseTo(GALAXY_ENTITY_MIN_PX / MIN_ZOOM);
    expect(size).toBeGreaterThan(constantSize);
  });

  it("never drops below the flat size, at any zoom", () => {
    for (const zoom of [MIN_ZOOM, 0.001, 0.01, GALAXY_VIEW_ZOOM, 0.1, 1, 5]) {
      expect(zoomedOutBodySize(zoom)).toBeGreaterThanOrEqual(constantSize - 1e-9);
    }
  });
});

describe("emote glyph contrast", () => {
  it("measures contrast the WCAG way", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21);
    expect(contrastRatio("#3388ff", "#3388ff")).toBeCloseTo(1);
    expect(contrastRatio("hsl(0, 0%, 100%)", "#ffffff")).toBeCloseTo(1);
  });

  it("reads both colour formats the game produces and refuses others", () => {
    expect(colorToRgb("#ff0000")).toEqual([1, 0, 0]);
    const [r, g, b] = colorToRgb("hsl(120, 100%, 50%)");
    expect([r, g, b].map((c) => Math.round(c * 255))).toEqual([0, 255, 0]);
    expect(() => colorToRgb("red")).toThrow();
  });

  it("puts a glyph at 4.5:1 or better on every colour a disc can have", () => {
    const colours: string[] = [];
    for (const mode of COLOUR_VISION_MODES) {
      for (let hue = 0; hue < 360; hue++) colours.push(hueToColor(hue, mode));
      // The renderer's other two disc colours: your own in strategic view, and the
      // fallback for an owner whose player row has not arrived.
      colours.push(PALETTES[mode].self, PALETTES[mode].alert);
    }
    for (const c of colours) expect(contrastRatio(c, inkOn(c)), c).toBeGreaterThanOrEqual(4.5);
  });

  it("picks black on yellow and white on the default blue", () => {
    expect(inkOn(hueToColor(60, "default"))).toBe("#000000");
    expect(inkOn(hueToColor(240, "default"))).toBe("#ffffff");
  });
});
