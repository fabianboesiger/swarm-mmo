// The images that represent the game off the site: the preview card a link unfurls into,
// and the app icon. Drawn with the same calls as the map, so they stay in step with it.
// scripts/generate-og-image.mjs and scripts/generate-icon.mjs write the files.
import { ACCENT, CANVAS_TEXT, CARD_FS, FONT_DISPLAY, FONT_FAMILY, MAP_BG, WHITE } from "../theme";
import type { Ctx } from "./draw";
import { SceneWorld, renderScene } from "./scene";

export const CARD_W = 1200;
export const CARD_H = 630;

/**
 * The preview card: a capture caught halfway. Three of your swarms converge on a planet
 * whose outline is flipping to your colour, a rival's swarm arrives too late, and the
 * title sits on the plain map to the left. Composed for the size a feed shows it at, about
 * 500 px wide: few bodies, drawn large. `now` only has to be a stable instant.
 */
export function drawPreviewCard(ctx: Ctx, now: number): void {
  const w = new SceneWorld();
  const add = (id: string, x: number, y: number, owner: "me" | "rival" | null, level: number, count: number) =>
    w.add({ id, kind: "planet", x, y, owner, level, count });
  add("t", 175, 0, "me", 7, 180);
  add("m", -15, 125, "me", 6, 420);
  add("a", -170, -330, "me", 5, 300);
  add("b", -90, 340, "me", 8, 900);
  add("k", 300, -125, "rival", 8, 1500);
  add("n", 305, 150, null, 2, 60);
  w.launch(now, { id: "s1", from: "a", to: "t", owner: "me", count: 640, dur: 9000, phase: 0.66 });
  w.launch(now, { id: "s2", from: "b", to: "t", owner: "me", count: 420, dur: 9000, phase: 0.62 });
  w.launch(now, { id: "s3", from: "m", to: "t", owner: "me", count: 300, dur: 9000, phase: 0.5 });
  w.launch(now, { id: "s4", from: "k", to: "t", owner: "rival", count: 380, dur: 9000, phase: 0.42 });
  const t = w.body("t");
  t.capture = { start: now - 330, old: "rival", fromAngle: Math.atan2(125, -190) };
  w.arrival(t, "me", now - 200, true, "+180");
  w.step(now);
  renderScene(ctx, w, { x: 0, y: 0, z: 1.7 }, CARD_W, CARD_H, 1, now, true);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  wordmark(ctx, "SWARM", 66, 300, CARD_FS.wordmark);
  ctx.font = `500 ${CARD_FS.lead}px ${FONT_FAMILY}`;
  ctx.fillStyle = CANVAS_TEXT;
  ctx.fillText("Free online space", 70, 362);
  ctx.fillText("strategy game", 70, 404);
  ctx.font = `600 ${CARD_FS.url}px ${FONT_DISPLAY}`;
  ctx.fillStyle = ACCENT;
  ctx.fillText("swarm-mmo.com", 70, 478);
}

/**
 * The wordmark, bold. Drawn with a stroke over the fill as well as the 700 weight: the
 * node canvas the generators run on does not apply a variable font's weight axis, and the
 * stroke makes the weight the same there as in a browser.
 */
export function wordmark(ctx: Ctx, text: string, x: number, y: number, px: number): void {
  const spaced = ctx as Ctx & { letterSpacing?: string };
  ctx.font = `700 ${px}px ${FONT_DISPLAY}`;
  ctx.fillStyle = WHITE;
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = px * 0.045;
  ctx.lineJoin = "round";
  if ("letterSpacing" in spaced) spaced.letterSpacing = `${Math.round(px * 0.09)}px`;
  ctx.fillText(text, x, y);
  ctx.strokeText(text, x, y);
  if ("letterSpacing" in spaced) spaced.letterSpacing = "0px";
}

/**
 * The app mark: a swarm in flight, a V of dots climbing straight up, cyan on the map
 * colour. Keeps its shape down to the 16 px tab icon, where it drops to five larger dots.
 * Everything sits inside the circle Android's maskable icons keep (radius 0.4 S).
 */
export function drawAppIcon(ctx: Ctx, S: number): void {
  ctx.fillStyle = MAP_BG;
  ctx.fillRect(0, 0, S, S);
  for (const d of appIconDots(S)) {
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fillStyle = ACCENT;
    ctx.fill();
  }
}

/** The icon's dots in pixels at size S, for the canvas and for the favicon SVG. */
export function appIconDots(S: number): Array<{ x: number; y: number; r: number }> {
  const arms = [(54 / 180) * Math.PI, (126 / 180) * Math.PI];
  const small = S <= 32;
  const tip = small ? [0.5, 0.25] : [0.5, 0.27];
  const spacing = small ? 0.23 : 0.165;
  const radii = small ? [0.1, 0.082, 0.068] : [0.068, 0.058, 0.05, 0.043];
  const out = [{ x: tip[0] * S, y: tip[1] * S, r: radii[0] * S }];
  for (let i = 1; i < radii.length; i++) {
    for (const a of arms) {
      out.push({ x: (tip[0] + Math.cos(a) * spacing * i) * S, y: (tip[1] + Math.sin(a) * spacing * i) * S, r: radii[i] * S });
    }
  }
  return out;
}

/** The favicon: the same dots as an SVG, so the browser scales it crisply. */
export function faviconSvg(): string {
  const S = 32;
  const dots = appIconDots(S)
    .map((d) => `<circle cx="${d.x.toFixed(2)}" cy="${d.y.toFixed(2)}" r="${d.r.toFixed(2)}"/>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">`
    + `<rect width="${S}" height="${S}" rx="6" fill="${MAP_BG}"/><g fill="${ACCENT}">${dots}</g></svg>\n`;
}
