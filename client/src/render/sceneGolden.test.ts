// Golden images of every landing scene at a fixed moment, drawn on a node canvas by the same
// calls the game uses. A change to the map's drawing shows up here as a diff on every scene
// at once; when the change is intended, regenerate with
//
//   UPDATE_FIXTURES=1 npx vitest run src/render/sceneGolden.test.ts
//
// and commit the PNGs. The comparison tolerates small differences in antialiasing and font
// rasterisation between machines, not a changed shape.
import { describe, expect, it } from "vitest";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { existsSync, mkdirSync, writeFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
// @ts-expect-error: a plain .mjs helper with no type declarations.
import { registerGameFonts } from "../../scripts/canvasFonts.mjs";
import { PRESETS, PRESET_NAMES, SceneRunner } from "./scene";
import type { Ctx } from "./draw";

const DIR = resolve(dirname(fileURLToPath(import.meta.url)), "__golden__");
const W = 480;
const H = 300;
const NOW = 100_000;
/** A channel this far off counts the pixel as changed. */
const CHANNEL_TOLERANCE = 40;
/** Share of changed pixels a scene may have and still match. */
const PIXEL_TOLERANCE = 0.004;

registerGameFonts();

function render(preset: string) {
  const canvas = createCanvas(W, H);
  const runner = new SceneRunner(PRESETS[preset]);
  runner.settle(NOW, 3200);
  runner.draw(canvas.getContext("2d") as unknown as Ctx, W, H, 1, NOW + 3200, { still: true });
  return canvas;
}

describe("landing scenes match their golden images", () => {
  for (const preset of PRESET_NAMES) {
    it(preset, async () => {
      const path = resolve(DIR, `${preset}.png`);
      const canvas = render(preset);
      if (process.env.UPDATE_FIXTURES || !existsSync(path)) {
        mkdirSync(DIR, { recursive: true });
        writeFileSync(path, canvas.toBuffer("image/png"));
        if (!process.env.UPDATE_FIXTURES) throw new Error(`wrote missing golden image ${path}; commit it`);
        return;
      }
      const golden = await loadImage(path);
      const ref = createCanvas(W, H);
      ref.getContext("2d").drawImage(golden, 0, 0);
      const a = canvas.getContext("2d").getImageData(0, 0, W, H).data;
      const b = ref.getContext("2d").getImageData(0, 0, W, H).data;
      let changed = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) > CHANNEL_TOLERANCE || Math.abs(a[i + 1] - b[i + 1]) > CHANNEL_TOLERANCE
          || Math.abs(a[i + 2] - b[i + 2]) > CHANNEL_TOLERANCE) changed++;
      }
      const share = changed / (W * H);
      expect(share, `${preset}: ${(share * 100).toFixed(2)}% of pixels differ from ${path}`).toBeLessThanOrEqual(PIXEL_TOLERANCE);
    });
  }
});
