// Generates the app icon (public/icon-192.png, public/icon-512.png) and the favicon
// (public/favicon.svg) from the mark in src/render/promo.ts: a swarm in flight, a V of dots
// climbing straight up, cyan on the map colour. The PNGs are drawn at their own size, not
// scaled down, and keep everything inside the circle a maskable icon is cropped to.
//
// Run through tsx (it imports TypeScript):  npm run generate:icon
import { createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { drawAppIcon, faviconSvg } from "../src/render/promo.ts";

const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), "../public");

for (const size of [192, 512]) {
  const canvas = createCanvas(size, size);
  drawAppIcon(canvas.getContext("2d"), size);
  const buffer = canvas.toBuffer("image/png");
  const out = resolve(PUBLIC, `icon-${size}.png`);
  writeFileSync(out, buffer);
  console.log(`${out} (${buffer.length} bytes)`);
}

const svg = faviconSvg();
writeFileSync(resolve(PUBLIC, "favicon.svg"), svg);
console.log(`${resolve(PUBLIC, "favicon.svg")} (${svg.length} bytes)`);
