// Generates the images that show the game off the site, all drawn by the game's own render
// module (src/render), so they look like the map does today:
//
//   public/og-image.jpg            the preview card a shared link unfurls into, 1200 x 630
//   public/screenshot-wide.jpg     the install prompt's wide screenshot, 1280 x 720
//   public/screenshot-narrow.jpg   the install prompt's narrow screenshot, 720 x 1280
//   ../itch/cover.png              the itch.io cover image, 630 x 500
//
// Run through tsx (it imports TypeScript):  npm run generate:og
// After regenerating og-image.jpg, bump OG_IMAGE's ?v= in src/ssr/site.ts and the og:image
// tags in index.html, or crawlers keep the old card.
import { createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { registerGameFonts } from "./canvasFonts.mjs";
import { CARD_H, CARD_W, drawPreviewCard, wordmark } from "../src/render/promo.ts";
import { PRESETS, SceneRunner } from "../src/render/scene.ts";

const CLIENT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
registerGameFonts();

// JPEG for the photographs of the map: a dark scene with flat text compresses well, and
// every crawler fetches the card. 82 keeps the cyan text free of ringing on the dark ground.
const JPEG_QUALITY = 82;
// Any fixed instant: the scenes are deterministic in time.
const NOW = 100_000;

function write(path, canvas, type) {
  const buffer = type === "png" ? canvas.toBuffer("image/png") : canvas.toBuffer("image/jpeg", JPEG_QUALITY);
  writeFileSync(path, buffer);
  console.log(`${path} (${buffer.length} bytes)`);
}

/** A frozen frame of a landing scene, `t` ms into its loop. */
function sceneFrame(preset, W, H, t, leftText = 0) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const runner = new SceneRunner(PRESETS[preset]);
  runner.settle(NOW, t);
  runner.draw(ctx, W, H, 1, NOW + t, { still: true, leftText });
  return { canvas, ctx };
}

const card = createCanvas(CARD_W, CARD_H);
drawPreviewCard(card.getContext("2d"), NOW);
write(resolve(CLIENT, "public/og-image.jpg"), card);

write(resolve(CLIENT, "public/screenshot-wide.jpg"), sceneFrame("frontline", 1280, 720, 3200).canvas);
write(resolve(CLIENT, "public/screenshot-narrow.jpg"), sceneFrame("expand", 720, 1280, 4200).canvas);

// The itch cover: the frontline with the wordmark over its empty left side.
const cover = sceneFrame("frontline", 630, 500, 3200, 0);
cover.ctx.setTransform(1, 0, 0, 1, 0, 0);
cover.ctx.textAlign = "left";
cover.ctx.textBaseline = "alphabetic";
wordmark(cover.ctx, "SWARM", 28, 470, 56);
write(resolve(CLIENT, "../itch/cover.png"), cover.canvas, "png");
