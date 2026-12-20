// The arithmetic of a clip: which part of the map it shows, at what size, in which file
// format, under what name. Pure, tested in clipFormat.test.ts; the browser half that
// actually records is clipRecorder.ts.

export type Aspect = "portrait" | "landscape" | "square";
export const ASPECTS: readonly Aspect[] = ["portrait", "landscape", "square"];

/** Width over height. Portrait is the 9:16 of short-video apps. */
export function aspectRatio(a: Aspect): number {
  return a === "portrait" ? 9 / 16 : a === "landscape" ? 16 / 9 : 1;
}

/** Clip lengths offered, in seconds. */
export const CLIP_SECONDS: readonly number[] = [15, 30, 60];

/** Recording frame rate. The map draws at 30 fps on touch devices, so higher would only
 *  repeat frames there. */
export const CLIP_FPS = 30;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The largest rectangle of aspect `ratio` centred in a `w` by `h` area. */
export function centredCrop(w: number, h: number, ratio: number): Rect {
  if (!(w > 0 && h > 0 && ratio > 0)) throw new Error(`bad crop ${w}x${h} @ ${ratio}`);
  let cw = w, ch = w / ratio;
  if (ch > h) {
    ch = h;
    cw = h * ratio;
  }
  return { x: (w - cw) / 2, y: (h - ch) / 2, w: cw, h: ch };
}

/** Output size of a clip: the short side is `shortSide` pixels. */
export function outputSize(a: Aspect, shortSide: number): { w: number; h: number } {
  const r = aspectRatio(a);
  return r >= 1 ? { w: Math.round(shortSide * r), h: shortSide } : { w: shortSide, h: Math.round(shortSide / r) };
}

/** The canvas pixel ratio that makes a crop of `cropCssW` CSS pixels as wide as the output,
 *  capped so a small window does not ask the map for an enormous backing store. Never
 *  below `baseDpr`, the ratio the map already draws at. */
export function captureDpr(cropCssW: number, outW: number, baseDpr: number, maxDpr: number): number {
  return Math.max(baseDpr, Math.min(maxDpr, outW / cropCssW));
}

/** The first container the browser can record, preferring MP4 (what phones share and short
 *  video apps take without conversion), then WebM. Null when it can record neither. */
export function pickMimeType(isSupported: (t: string) => boolean): string | null {
  const candidates = [
    "video/mp4;codecs=avc1.42E01E",
    "video/mp4;codecs=avc1",
    "video/mp4",
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  return candidates.find((t) => isSupported(t)) ?? null;
}

export function extensionFor(mime: string): "mp4" | "webm" {
  return mime.startsWith("video/mp4") ? "mp4" : "webm";
}

/** `swarm-2026-12-20-1530.mp4`, in local time. */
export function clipFileName(at: Date, ext: string): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `swarm-${at.getFullYear()}-${p(at.getMonth() + 1)}-${p(at.getDate())}-${p(at.getHours())}${p(at.getMinutes())}.${ext}`;
}

/**
 * The rolling "last 30 seconds" buffer keeps two recorders running, the second started half
 * a window after the first, each restarting when it reaches a full window. At any moment one
 * of them holds between one and two halves of footage, never less than `windowMs / 2`. This
 * picks it: the one that has recorded longest without exceeding the window.
 */
export function pickBufferedRecorder(startedAt: readonly number[], now: number, windowMs: number): number {
  let best = -1;
  let bestAge = -1;
  startedAt.forEach((s, i) => {
    const age = now - s;
    if (age <= windowMs && age > bestAge) {
      best = i;
      bestAge = age;
    }
  });
  return best;
}
