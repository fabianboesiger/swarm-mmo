#!/usr/bin/env node
// Renders a vertical (9:16) video of a landing page scene (client/public/scene.js, bundled
// from the game's own render module, see scripts/build-scene.mjs) for use as
// TikTok/Reels/Shorts source footage.
//
// It loads scene.js completely unmodified in a headless browser, sized to a 1080x1920
// canvas, lets Playwright record the page, then re-encodes the recording to an
// H.264 MP4 with ffmpeg-static (bundled binary, no system ffmpeg required).
//
// Usage:
//   npm run generate:tiktok -- --preset expand --out out/expand.mp4
//   npm run generate:tiktok -- --all --out-dir out/
//
// --seconds (default 12) is one whole loop: every scene is a 12 s script that plays its
// caption from start to finish, so a clip opens on the first launch and ends on the last
// capture. --speed (default 2) plays it back faster and shortens the output to match.
// Pass --speed 1 for real-time playback.
//
// Presets are the scenes in src/render/scene.ts: frontline, expand, sun, blackhole, clan,
// meteorite. Each fits itself to the canvas, so the 9:16 frame needs no zoom of its own.
import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync, existsSync, renameSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import ffmpegPath from "ffmpeg-static";
import { inlineFontFaces } from "./inlineFonts.mjs";
import { PRESET_NAMES } from "../src/render/scene.ts";
import { ACCENT, FONT_DISPLAY, FONT_FAMILY, MAP_BG, TEXT_COLOR, TEXT_STRONG } from "../src/theme.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLIENT_ROOT = resolve(__dirname, "..");
const SCENE_JS_PATH = join(CLIENT_ROOT, "public", "scene.js");

const WIDTH = 1080;
const HEIGHT = 1920;
// The page load before the scene's first frame, trimmed off the front of the recording.
const WARMUP_MS = 250;

const ALL_PRESETS = PRESET_NAMES;

function parseArgs(argv) {
  const args = { seconds: 12, outDir: "out", preset: null, all: false, speed: 2 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--preset") args.preset = argv[++i];
    else if (a === "--seconds") args.seconds = Number(argv[++i]);
    else if (a === "--speed") args.speed = Number(argv[++i]);
    else if (a === "--out") args.out = argv[++i];
    else if (a === "--out-dir") args.outDir = argv[++i];
    else if (a === "--all") args.all = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (args.seconds <= 0 || args.seconds > 12) {
    throw new Error(
      "--seconds must be between 0 and 12, one scene loop (measured before --speed is applied)",
    );
  }
  if (args.speed <= 0) {
    throw new Error("--speed must be greater than 0");
  }
  if (!args.all && !args.preset) {
    throw new Error("Pass --preset <name> or --all");
  }
  if (args.preset && !ALL_PRESETS.includes(args.preset)) {
    throw new Error(`Unknown preset "${args.preset}". Known presets: ${ALL_PRESETS.join(", ")}`);
  }
  return args;
}

// Header and call to action burned into the frame as plain DOM over the canvas, so the
// recording composites them like any page. Each scene fits itself to the frame with plain
// map above and below it, which is where the text sits: nothing has to be darkened.
const OVERLAY_CSS = `
  ${inlineFontFaces()}
  .header { position: absolute; top: 120px; left: 0; right: 0; text-align: center;
    font: 700 72px ${FONT_DISPLAY}; letter-spacing: 6px; color: ${TEXT_STRONG}; }
  .cta { position: absolute; bottom: 140px; left: 0; right: 0; text-align: center;
    font: 500 40px ${FONT_FAMILY}; color: ${TEXT_COLOR}; }
  .cta b { color: ${ACCENT}; font-weight: 600; }
`;

function harnessHtml(sceneJs, preset) {
  // scene.js is inlined rather than referenced by <script src>, so this works from a
  // file:// URL with no dev server and no relative-path guessing.
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<style>
  html, body { margin: 0; padding: 0; background: ${MAP_BG}; overflow: hidden; }
  canvas { display: block; width: ${WIDTH}px; height: ${HEIGHT}px; }
  ${OVERLAY_CSS}
</style>
</head>
<body>
<canvas data-scene="${preset}"></canvas>
<div class="header">SWARM MMO</div>
<div class="cta">Play for free at <b>swarm-mmo.com</b></div>
<script>${sceneJs}</script>
</body>
</html>`;
}

async function recordPreset(browser, preset, seconds, speed, outPath) {
  mkdirSync(dirname(outPath), { recursive: true });
  const recordDir = outPath + ".recording";
  mkdirSync(recordDir, { recursive: true });

  const sceneJs = readFileSync(SCENE_JS_PATH, "utf8");
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    recordVideo: { dir: recordDir, size: { width: WIDTH, height: HEIGHT } },
  });
  const page = await context.newPage();
  await page.setContent(harnessHtml(sceneJs, preset), { waitUntil: "load" });
  await page.waitForTimeout(WARMUP_MS);
  await page.waitForTimeout(seconds * 1000);

  const video = page.video();
  await page.close();
  await context.close();

  const rawPath = await video.path();
  const webmPath = outPath.replace(/\.mp4$/, ".webm");
  renameSync(rawPath, webmPath);
  rmSync(recordDir, { recursive: true, force: true });

  // Re-encode: H.264 + yuv420p is what TikTok's upload pipeline expects; +faststart moves
  // the moov atom to the front so the file is playable while still uploading. Trimmed to
  // exactly `seconds` because the warmup wait means the raw capture starts from page load,
  // not from the point recording should "count". `setpts` runs after that trim, so `speed`
  // scales real recorded time rather than the pre-trim warmup: speed 2 turns `seconds`
  // seconds of captured motion into `seconds / 2` seconds of output.
  const ffmpegResult = spawnSync(
    ffmpegPath,
    [
      "-y",
      "-i",
      webmPath,
      "-ss",
      String(WARMUP_MS / 1000),
      "-t",
      String(seconds),
      "-vf",
      `scale=${WIDTH}:${HEIGHT}:flags=lanczos,setpts=PTS/${speed}`,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-preset",
      "medium",
      "-crf",
      "18",
      "-movflags",
      "+faststart",
      "-an",
      outPath,
    ],
    { stdio: "inherit" },
  );
  if (ffmpegResult.status !== 0) {
    throw new Error(`ffmpeg failed for preset "${preset}" (exit ${ffmpegResult.status})`);
  }
  rmSync(webmPath, { force: true });
  return outPath;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!existsSync(SCENE_JS_PATH)) {
    throw new Error(`scene.js not found at ${SCENE_JS_PATH}`);
  }

  const presets = args.all ? ALL_PRESETS : [args.preset];
  const browser = await chromium.launch();
  try {
    for (const preset of presets) {
      const outPath = args.all
        ? join(CLIENT_ROOT, args.outDir, `${preset}.mp4`)
        : resolve(CLIENT_ROOT, args.out ?? join(args.outDir, `${preset}.mp4`));
      const outSeconds = args.seconds / args.speed;
      console.log(
        `[${preset}] recording ${args.seconds}s at ${WIDTH}x${HEIGHT}, ${args.speed}x speed (${outSeconds}s output)...`,
      );
      await recordPreset(browser, preset, args.seconds, args.speed, outPath);
      console.log(`[${preset}] wrote ${outPath}`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
