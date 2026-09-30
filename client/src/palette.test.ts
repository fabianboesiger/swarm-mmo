import { describe, expect, it } from "vitest";
import { COLOUR_VISION_MODES } from "./colourVision";
import { withAlpha } from "./constants";
import { cssVar, PALETTES, type PaletteKey } from "./palette";

describe("palette", () => {
  it("keeps Default exactly as the game looked before the setting", () => {
    expect(PALETTES.default).toEqual({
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
    });
  });

  it("uses the ally and enemy colours for good and bad in every colour vision mode", () => {
    for (const mode of COLOUR_VISION_MODES.filter((m) => m !== "default")) {
      const p = PALETTES[mode];
      expect(p.success).toBe(p.ally);
      expect(p.danger).toBe(p.enemy);
      expect(p.alert).toBe(p.enemy);
      expect([p.logSunBad, p.logBhBad]).toEqual([p.enemy, p.enemy]);
      expect([p.logSunGood, p.logBhGood]).toEqual([p.ally, p.ally]);
      expect([p.warn, p.logIncoming, p.logBhIncoming]).toEqual([p.meteorite, p.meteorite, p.meteorite]);
    }
  });

  it("keeps the colours shown together distinct in every mode", () => {
    for (const mode of COLOUR_VISION_MODES) {
      const p = PALETTES[mode];
      expect(new Set([p.self, p.ally, p.enemy, p.meteorite, p.neutralRing]).size).toBe(5);
    }
  });

  it("stores every colour as #rrggbb, the form withAlpha and the Glow effect can take an alpha out of", () => {
    for (const mode of COLOUR_VISION_MODES) {
      for (const colour of Object.values(PALETTES[mode])) {
        expect(colour).toMatch(/^#[0-9a-f]{6}$/);
        expect(withAlpha(colour, 0.5)).toMatch(/^rgba\(/);
      }
    }
  });

  it("gives every CSS variable Default's colour as its fallback", () => {
    for (const key of Object.keys(PALETTES.default) as PaletteKey[]) {
      expect(cssVar[key]).toBe(`var(--c-${key}, ${PALETTES.default[key]})`);
    }
  });
});
