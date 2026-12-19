// Pan and zoom arithmetic, shared by the map (GameCanvas.tsx) and the tech tree
// (TechTreeView.tsx). Pure, so the one rule both rely on, that the content point under the
// pointer stays under the pointer while zooming, is tested once (panZoom.test.ts).
//
// Two ways of writing the same transform are in use:
//
// - A `View` maps content to screen as `screen = content * s + t`. The tech tree is a CSS
//   transform, `translate(tx, ty) scale(s)`, which is exactly this.
// - A `Camera` names the content point at the centre of the screen and the zoom, which is
//   how the map keeps its state: `screen = (world - cam) * zoom + centre`. That is a View
//   with `t = centre - cam * zoom`, so the map converts, applies the View rule, and
//   converts back, rather than keeping a second copy of the zoom math.

/** `screen = content * s + (tx, ty)`. */
export interface View {
  s: number;
  tx: number;
  ty: number;
}

/** The map's camera: the world point at the screen centre, and the zoom. */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface Point {
  x: number;
  y: number;
}

/** Clamps a scale into the range a view allows. */
export type ScaleClamp = (s: number) => number;

/** A clamp to `[min, max]`. */
export function scaleClamp(min: number, max: number): ScaleClamp {
  if (!(min > 0 && max >= min)) throw new Error(`bad scale range [${min}, ${max}]`);
  return (s) => Math.min(max, Math.max(min, s));
}

/** Where content point `p` lands on screen under `view`. */
export function toScreen(view: View, p: Point): Point {
  return { x: p.x * view.s + view.tx, y: p.y * view.s + view.ty };
}

/** The content point under screen point `p`. */
export function toContent(view: View, p: Point): Point {
  return { x: (p.x - view.tx) / view.s, y: (p.y - view.ty) / view.s };
}

/** `view` moved by a screen delta. */
export function panBy(view: View, dx: number, dy: number): View {
  return { s: view.s, tx: view.tx + dx, ty: view.ty + dy };
}

/**
 * `view` scaled by `factor` about screen point `p`, the scale clamped. The content point
 * under `p` stays there: the translation is rescaled by the factor actually applied, so at
 * a clamp the view neither zooms nor drifts.
 */
export function zoomAt(view: View, p: Point, factor: number, clamp: ScaleClamp): View {
  const s = clamp(view.s * factor);
  const k = s / view.s;
  return { s, tx: p.x - (p.x - view.tx) * k, ty: p.y - (p.y - view.ty) * k };
}

/** Two fingers on the screen, as one pinch reads them. */
export interface Pinch {
  /** The point between the fingers. */
  mid: Point;
  /** The distance between them. */
  dist: number;
}

/** The pinch two points make. */
export function pinchOf(a: Point, b: Point): Pinch {
  return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, dist: Math.hypot(a.x - b.x, a.y - b.y) };
}

/**
 * One step of a two-finger gesture from `prev` to `next`: the view follows the midpoint
 * first, so a pinch that also drags pans by exactly that much, then zooms about the new
 * midpoint by the change in finger distance. A zero previous distance (the fingers started
 * on one spot) only pans.
 */
export function pinchStep(view: View, prev: Pinch, next: Pinch, clamp: ScaleClamp): View {
  const panned = panBy(view, next.mid.x - prev.mid.x, next.mid.y - prev.mid.y);
  return prev.dist > 0 ? zoomAt(panned, next.mid, next.dist / prev.dist, clamp) : panned;
}

/** Largest wheel delta one event may zoom by: about 1.27x per notch at `WHEEL_ZOOM_RATE`. */
export const WHEEL_ZOOM_MAX_DELTA = 60;
/** Zoom per pixel of wheel delta. */
export const WHEEL_ZOOM_RATE = 0.004;
/** Pixels per line and per page of a wheel delta reported in lines or pages. */
export const WHEEL_LINE_PX = 16;
export const WHEEL_PAGE_PX = 800;

/**
 * The zoom factor of one trackpad-pinch or ctrl + wheel event. A trackpad sends many small
 * deltas and a mouse wheel few large ones; clamping the delta keeps one notch from jumping
 * several steps, and the exponential makes zooming in and back out by the same delta land
 * where it started.
 */
export function wheelZoomFactor(deltaY: number, deltaMode = 0): number {
  // Firefox reports mouse wheels in lines (deltaMode 1, about 3 per notch) and rarely in
  // pages (2); scale both to pixels so a notch zooms the same in every browser.
  const px = deltaMode === 1 ? deltaY * WHEEL_LINE_PX : deltaMode === 2 ? deltaY * WHEEL_PAGE_PX : deltaY;
  const d = Math.max(-WHEEL_ZOOM_MAX_DELTA, Math.min(WHEEL_ZOOM_MAX_DELTA, px));
  return Math.exp(-d * WHEEL_ZOOM_RATE);
}

/**
 * The view that shows content `contentWidth` wide in a viewport `viewportWidth` wide: as
 * much of the width as fits, but never below `minFit` (a readable size; the rest is a drag
 * away) nor above 1, centred when it fits and `pad` in from the top-left otherwise.
 */
export function fitWidth(
  contentWidth: number,
  viewportWidth: number,
  pad: number,
  minFit: number,
  clamp: ScaleClamp,
): View {
  const s = clamp(Math.max(minFit, Math.min(1, (viewportWidth - pad * 2) / contentWidth)));
  return { s, tx: Math.max(pad, (viewportWidth - contentWidth * s) / 2), ty: pad };
}

/** The view at scale `s` that puts content point `p` at screen point `at`. */
export function centerOn(p: Point, at: Point, s: number, clamp: ScaleClamp): View {
  const cs = clamp(s);
  return { s: cs, tx: at.x - p.x * cs, ty: at.y - p.y * cs };
}

/** The smallest pan that brings the content box `box` (content units) inside the viewport,
 *  `margin` px clear of its edges; `view` unchanged when it is already in view. For a box
 *  larger than the viewport the top-left edge wins. */
export function panIntoView(
  view: View,
  box: { x: number; y: number; w: number; h: number },
  viewport: { w: number; h: number },
  margin: number,
): View {
  const left = box.x * view.s + view.tx;
  const top = box.y * view.s + view.ty;
  const right = left + box.w * view.s;
  const bottom = top + box.h * view.s;
  const shift = (lo: number, hi: number, size: number) =>
    lo < margin ? margin - lo : hi > size - margin ? Math.max(margin - lo, size - margin - hi) : 0;
  return panBy(view, shift(left, right, viewport.w), shift(top, bottom, viewport.h));
}

/** A camera as a View, for a screen whose centre is `centre`. */
export function cameraToView(cam: Camera, centre: Point): View {
  return { s: cam.zoom, tx: centre.x - cam.x * cam.zoom, ty: centre.y - cam.y * cam.zoom };
}

/** The camera a View is, for a screen whose centre is `centre`. */
export function viewToCamera(view: View, centre: Point): Camera {
  return { x: (centre.x - view.tx) / view.s, y: (centre.y - view.ty) / view.s, zoom: view.s };
}

/** `zoomAt` for a camera: the world point under `p` stays under it. */
export function zoomCameraAt(cam: Camera, p: Point, centre: Point, factor: number, clamp: ScaleClamp): Camera {
  return viewToCamera(zoomAt(cameraToView(cam, centre), p, factor, clamp), centre);
}

/** `pinchStep` for a camera. */
export function pinchCamera(cam: Camera, prev: Pinch, next: Pinch, centre: Point, clamp: ScaleClamp): Camera {
  return viewToCamera(pinchStep(cameraToView(cam, centre), prev, next, clamp), centre);
}
