// The live scenes on the landing page, the wiki cards and the itch.io page. Bundled into
// public/scene.js by scripts/build-scene.mjs (never edit that file by hand), and loaded with
// `defer` by the server-rendered pages (see SceneScript in src/ssr/components/blocks.tsx).
//
// It attaches itself to every canvas carrying a data-scene attribute:
//
//   <canvas data-scene="frontline" data-left-text="0.44"></canvas>
//
// `data-left-text` keeps that share of a wide canvas clear for text beside the scene. The
// value "auto" measures it instead: the share up to the right edge of the text in the
// canvas's sibling `.inner`, for text laid out on a centred column rather than a fixed share.
// The presets are in render/scene.ts: frontline, expand, sun, blackhole, clan, meteorite.
import { PRESETS, PRESET_NAMES, SceneRunner, textShare } from "../render/scene";

interface Attached {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  runner: SceneRunner;
  /** A fixed share, or "auto" to measure the text on every resize. */
  leftTextSpec: number | "auto";
  /** The share in use. Re-measured on resize when leftTextSpec is "auto". */
  leftText: number;
  visible: boolean;
}

/** The share to keep clear for `a`, measuring the sibling text when asked to. */
function measureLeftText(a: Attached): number {
  if (a.leftTextSpec !== "auto") return a.leftTextSpec;
  const text = a.canvas.parentElement?.querySelector(".inner");
  if (!text) return 0;
  let right = 0;
  for (const el of Array.from(text.children)) right = Math.max(right, el.getBoundingClientRect().right);
  const box = a.canvas.getBoundingClientRect();
  return textShare(right, box.left, box.width);
}

declare global {
  interface HTMLCanvasElement {
    __swarmScene?: Attached;
  }
  interface Window {
    SwarmScene?: { attach: typeof attach; attachAll: typeof attachAll; presets: readonly string[] };
  }
}

const scenes: Attached[] = [];
const reduce = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let running = false;

function paint(a: Attached, now: number): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = a.canvas.clientWidth;
  const H = a.canvas.clientHeight;
  if (W === 0 || H === 0) return;
  const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
  if (a.canvas.width !== pw || a.canvas.height !== ph) {
    a.canvas.width = pw;
    a.canvas.height = ph;
  }
  a.runner.draw(a.ctx, W, H, dpr, now, { still: reduce, leftText: a.leftText });
}

function frame(now: number): void {
  let any = false;
  for (const a of scenes) {
    if (!a.visible) continue;
    any = true;
    paint(a, now);
  }
  // Idle once every scene is off screen; the IntersectionObserver restarts the loop.
  if (any) requestAnimationFrame(frame);
  else running = false;
}

function start(): void {
  if (running || reduce) return;
  running = true;
  requestAnimationFrame(frame);
}

/** Attaches a scene to a canvas. Idempotent: two scenes in one canvas would fight. */
function attach(canvas: HTMLCanvasElement, name: string): Attached | null {
  if (canvas.__swarmScene) return canvas.__swarmScene;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const spec = canvas.dataset.leftText;
  const a: Attached = {
    canvas,
    ctx,
    runner: new SceneRunner(PRESETS[name] ?? PRESETS.frontline),
    leftTextSpec: spec === "auto" ? "auto" : Number(spec ?? 0) || 0,
    leftText: 0,
    visible: true,
  };
  a.leftText = measureLeftText(a);
  canvas.__swarmScene = a;
  scenes.push(a);

  // With reduced motion: one settled frame a few seconds into the loop, where swarms are
  // in flight, and nothing moving after it.
  const t0 = performance.now();
  const still = () => {
    a.runner.settle(t0, 3000);
    paint(a, t0 + 3000);
  };
  if (reduce) still();

  if (typeof ResizeObserver === "function") {
    new ResizeObserver(() => {
      a.leftText = measureLeftText(a);
      if (reduce) still();
      else paint(a, performance.now());
    }).observe(canvas);
  }
  if (typeof IntersectionObserver === "function") {
    new IntersectionObserver((entries) => {
      a.visible = entries[0].isIntersecting;
      if (a.visible) start();
    }, { rootMargin: "120px" }).observe(canvas);
  }
  start();
  return a;
}

/** Attaches every canvas carrying data-scene="<preset>". */
function attachAll(root: ParentNode = document): void {
  root.querySelectorAll<HTMLCanvasElement>("canvas[data-scene]").forEach((c) => attach(c, c.dataset.scene ?? ""));
}

window.SwarmScene = { attach, attachAll, presets: PRESET_NAMES };

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => attachAll());
else attachAll();
