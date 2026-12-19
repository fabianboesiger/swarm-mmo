import { describe, expect, it } from "vitest";
import {
  cameraToView,
  centerOn,
  fitWidth,
  panIntoView,
  pinchCamera,
  pinchOf,
  pinchStep,
  scaleClamp,
  toContent,
  toScreen,
  viewToCamera,
  wheelZoomFactor,
  zoomAt,
  zoomCameraAt,
  WHEEL_ZOOM_MAX_DELTA,
  type View,
} from "./panZoom";

const clamp = scaleClamp(0.35, 1.8);
const close = (a: number, b: number) => expect(a).toBeCloseTo(b, 9);

describe("zoomAt", () => {
  it("keeps the content point under the pointer", () => {
    const view: View = { s: 0.8, tx: -120, ty: 40 };
    const p = { x: 310, y: 205 };
    const before = toContent(view, p);
    for (const factor of [1.25, 0.8, 1.01, 3]) {
      const after = zoomAt(view, p, factor, clamp);
      const under = toContent(after, p);
      close(under.x, before.x);
      close(under.y, before.y);
    }
  });

  it("clamps the scale and does not drift at the clamp", () => {
    const view: View = { s: 1.8, tx: 12, ty: -7 };
    const after = zoomAt(view, { x: 100, y: 100 }, 2, clamp);
    expect(after).toEqual(view);
    expect(zoomAt({ s: 0.4, tx: 0, ty: 0 }, { x: 0, y: 0 }, 0.1, clamp).s).toBe(0.35);
  });

  it("zooming in and back out by the same wheel delta returns to the start", () => {
    const view: View = { s: 1, tx: 30, ty: 60 };
    const p = { x: 200, y: 150 };
    const back = zoomAt(zoomAt(view, p, wheelZoomFactor(-40), clamp), p, wheelZoomFactor(40), clamp);
    close(back.s, view.s);
    close(back.tx, view.tx);
    close(back.ty, view.ty);
  });
});

describe("wheelZoomFactor", () => {
  it("zooms in for a negative delta and out for a positive one", () => {
    expect(wheelZoomFactor(-10)).toBeGreaterThan(1);
    expect(wheelZoomFactor(10)).toBeLessThan(1);
    expect(wheelZoomFactor(0)).toBe(1);
  });

  it("caps one event at the clamped step", () => {
    expect(wheelZoomFactor(1000)).toBe(wheelZoomFactor(WHEEL_ZOOM_MAX_DELTA));
    expect(wheelZoomFactor(-1000)).toBe(wheelZoomFactor(-WHEEL_ZOOM_MAX_DELTA));
    expect(wheelZoomFactor(-WHEEL_ZOOM_MAX_DELTA)).toBeLessThan(1.3);
  });

  it("zooms a line-mode wheel notch like a pixel-mode one", () => {
    // Firefox: 3 lines per notch; Chrome: about 100 px, clamped to the same step.
    expect(wheelZoomFactor(3, 1)).toBeCloseTo(wheelZoomFactor(3 * 16, 0));
    expect(wheelZoomFactor(-3, 1)).toBeGreaterThan(1.15);
    expect(wheelZoomFactor(1, 2)).toBe(wheelZoomFactor(WHEEL_ZOOM_MAX_DELTA));
  });
});

describe("pinchStep", () => {
  it("pans by the midpoint's movement when the fingers keep their distance", () => {
    const view: View = { s: 1, tx: 0, ty: 0 };
    const prev = pinchOf({ x: 100, y: 100 }, { x: 200, y: 100 });
    const next = pinchOf({ x: 130, y: 90 }, { x: 230, y: 90 });
    const after = pinchStep(view, prev, next, clamp);
    close(after.s, 1);
    close(after.tx, 30);
    close(after.ty, -10);
  });

  it("keeps the content under the fingers' midpoint while spreading", () => {
    const view: View = { s: 0.9, tx: -50, ty: 20 };
    const prev = pinchOf({ x: 150, y: 200 }, { x: 250, y: 200 });
    const next = pinchOf({ x: 125, y: 200 }, { x: 275, y: 200 });
    const before = toContent(view, prev.mid);
    const after = pinchStep(view, prev, next, clamp);
    close(after.s, 1.35);
    const under = toContent(after, next.mid);
    close(under.x, before.x);
    close(under.y, before.y);
  });

  it("only pans when the fingers started on one spot", () => {
    const view: View = { s: 1, tx: 0, ty: 0 };
    const after = pinchStep(view, { mid: { x: 0, y: 0 }, dist: 0 }, { mid: { x: 5, y: 5 }, dist: 40 }, clamp);
    expect(after).toEqual({ s: 1, tx: 5, ty: 5 });
  });
});

describe("fitWidth and centerOn", () => {
  it("fits a narrow tree at full size, centred", () => {
    const v = fitWidth(400, 800, 16, 0.6, clamp);
    expect(v.s).toBe(1);
    expect(v.tx).toBe(200);
    expect(v.ty).toBe(16);
  });

  it("never shrinks a wide tree below the readable minimum", () => {
    const v = fitWidth(2000, 400, 16, 0.6, clamp);
    expect(v.s).toBe(0.6);
    expect(v.tx).toBe(16);
  });

  it("puts a content point at the requested screen point", () => {
    const v = centerOn({ x: 500, y: 300 }, { x: 120, y: 200 }, 0.85, clamp);
    const at = toScreen(v, { x: 500, y: 300 });
    close(at.x, 120);
    close(at.y, 200);
  });
});

describe("panIntoView", () => {
  const viewport = { w: 300, h: 200 };

  it("leaves a box already in view alone", () => {
    const view: View = { s: 1, tx: 0, ty: 0 };
    expect(panIntoView(view, { x: 50, y: 50, w: 100, h: 40 }, viewport, 8)).toEqual(view);
  });

  it("brings a box off the right edge back in", () => {
    const view: View = { s: 1, tx: 0, ty: 0 };
    const after = panIntoView(view, { x: 400, y: 50, w: 100, h: 40 }, viewport, 8);
    expect(after.tx).toBe(300 - 8 - 500);
    expect(after.ty).toBe(0);
  });

  it("brings a box above the top edge back in", () => {
    const view: View = { s: 2, tx: 0, ty: -300 };
    const after = panIntoView(view, { x: 10, y: 100, w: 20, h: 20 }, viewport, 8);
    expect(toScreen(after, { x: 10, y: 100 }).y).toBe(8);
  });
});

describe("camera adapter", () => {
  const centre = { x: 640, y: 360 };

  it("round-trips a camera through a view", () => {
    const cam = { x: 1234.5, y: -987.25, zoom: 0.37 };
    const back = viewToCamera(cameraToView(cam, centre), centre);
    close(back.x, cam.x);
    close(back.y, cam.y);
    close(back.zoom, cam.zoom);
  });

  it("keeps the world point under the cursor, as the map's wheel does", () => {
    const mapClamp = scaleClamp(0.0002, 5);
    const cam = { x: 100, y: 200, zoom: 0.5 };
    const p = { x: 900, y: 100 };
    const world = toContent(cameraToView(cam, centre), p);
    const after = zoomCameraAt(cam, p, centre, 1.1, mapClamp);
    const under = toContent(cameraToView(after, centre), p);
    close(after.zoom, 0.55);
    close(under.x, world.x);
    close(under.y, world.y);
  });

  it("pinches a camera the way it pinches a view", () => {
    const mapClamp = scaleClamp(0.0002, 5);
    const cam = { x: 10, y: 20, zoom: 1 };
    const prev = pinchOf({ x: 600, y: 300 }, { x: 700, y: 300 });
    const next = pinchOf({ x: 590, y: 310 }, { x: 730, y: 310 });
    const viaView = viewToCamera(pinchStep(cameraToView(cam, centre), prev, next, mapClamp), centre);
    expect(pinchCamera(cam, prev, next, centre, mapClamp)).toEqual(viaView);
  });
});

describe("scaleClamp", () => {
  it("refuses an empty range", () => {
    expect(() => scaleClamp(2, 1)).toThrow();
    expect(() => scaleClamp(0, 1)).toThrow();
  });
});
