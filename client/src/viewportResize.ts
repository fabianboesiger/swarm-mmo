/**
 * Where the camera goes when the viewport changes size, so the map does not jump.
 *
 * The camera sits at the centre of the screen, so a viewport that grows or shrinks by `d`
 * pixels in height moves every body on screen by `d / 2`. On a phone that happens mid-game,
 * whenever a browser's toolbar slides in or out, and the menus and the send dial that were
 * opened over a body would then point beside it. When only the height changes the camera
 * moves with it instead: everything stays where it was on screen, measured from the top,
 * and the strip gained or lost is at the bottom. A width change (a rotation, a resized
 * window) keeps the camera where it is, as before.
 */
export function cameraYAfterResize(
  camY: number,
  zoom: number,
  before: { width: number; height: number },
  after: { width: number; height: number },
): number {
  if (before.width !== after.width || before.height === after.height || before.height <= 0) return camY;
  return camY + (after.height - before.height) / (2 * zoom);
}
