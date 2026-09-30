import { describe, it, expect } from "vitest";
import { clampRingCenter, placeItemDetail, DETAIL_GAP, DETAIL_MIN_SIDE_WIDTH } from "./radialPlacement";
import { CAPTION_MARGIN } from "./RadialCaption";

// The radial menu's ring: radius 72, 52px buttons, 8px of air.
const MENU_EDGE = 72 + 26 + 8;
// The attack dial's: radius 92 plus the 36px grab band.
const DIAL_EDGE = 92 + 36;
const W = 390; // a phone in portrait
const H = 844;

describe("clampRingCenter", () => {
  it("leaves a ring that already fits where it was opened", () => {
    expect(clampRingCenter(195, 400, MENU_EDGE, W, H)).toEqual({ x: 195, y: 400 });
  });

  it("pulls a ring in from each edge", () => {
    expect(clampRingCenter(4, 400, MENU_EDGE, W, H).x).toBe(MENU_EDGE);
    expect(clampRingCenter(386, 400, MENU_EDGE, W, H).x).toBe(W - MENU_EDGE);
    expect(clampRingCenter(195, 10, MENU_EDGE, W, H).y).toBe(MENU_EDGE);
    expect(clampRingCenter(195, 840, MENU_EDGE, W, H).y).toBe(H - MENU_EDGE);
  });

  it("pulls a corner in on both axes at once", () => {
    // A planet tapped in the bottom-right corner: the old placement put three of four
    // buttons off-screen.
    expect(clampRingCenter(388, 842, MENU_EDGE, W, H)).toEqual({
      x: W - MENU_EDGE,
      y: H - MENU_EDGE,
    });
  });

  it("centres a ring too wide for the viewport rather than picking an edge", () => {
    // The dial is 256px across; a 200px-wide window fits it on neither side.
    expect(clampRingCenter(10, 400, DIAL_EDGE, 200, H).x).toBe(100);
    expect(clampRingCenter(190, 400, DIAL_EDGE, 200, H).x).toBe(100);
  });

  it("clamps each axis independently", () => {
    // Wider than the viewport, taller than the ring: x centres, y clamps.
    const { x, y } = clampRingCenter(10, 5, DIAL_EDGE, 200, H);
    expect(x).toBe(100);
    expect(y).toBe(DIAL_EDGE);
  });

  it("leaves the centre alone when there is no viewport (SSR)", () => {
    expect(clampRingCenter(10, 10, MENU_EDGE, Infinity, Infinity)).toEqual({ x: 10, y: 10 });
  });
});

describe("placeItemDetail", () => {
  const half = 26;
  const radius = 72;
  const H = 22; // one caption line plus padding
  /** The button angles RadialMenu uses: slot 0 at 12 o'clock, clockwise. */
  const angleOf = (i: number, n: number) => (i / n) * Math.PI * 2 - Math.PI / 2;
  const at = (cx: number, cy: number, i: number, n: number) => {
    const angle = angleOf(i, n);
    return { angle, bx: cx + radius * Math.cos(angle), by: cy + radius * Math.sin(angle) };
  };

  it("puts the planet menu's upper-right Upgrade detail to its right, level with it", () => {
    // Planet menu: Close, Upgrade, Auto, Give, Select. Upgrade is slot 1 of 5.
    const b = at(500, 400, 1, 5);
    const p = placeItemDetail({ ...b, half, naturalWidth: 110, height: H, viewportW: 1280, viewportH: 800 });
    expect(p).toEqual({ kind: "side", dir: "right", anchorX: b.bx + half + DETAIL_GAP, y: b.by, maxWidth: expect.any(Number) });
  });

  it("mirrors to the left for a left-hand button", () => {
    // 4-item menu, slot 3 is 9 o'clock.
    const b = at(500, 400, 3, 4);
    const p = placeItemDetail({ ...b, half, naturalWidth: 110, height: H, viewportW: 1280, viewportH: 800 });
    expect(p.kind).toBe("side");
    if (p.kind === "side") {
      expect(p.dir).toBe("left");
      expect(p.anchorX).toBeCloseTo(b.bx - half - DETAIL_GAP);
    }
  });

  it("puts the 12 and 6 o'clock buttons' detail above and below them", () => {
    const top = at(500, 400, 0, 4);
    const bottom = at(500, 400, 2, 4);
    const pt = placeItemDetail({ ...top, half, naturalWidth: 110, height: H, viewportW: 1280, viewportH: 800 });
    const pb = placeItemDetail({ ...bottom, half, naturalWidth: 110, height: H, viewportW: 1280, viewportH: 800 });
    expect(pt).toMatchObject({ kind: "vertical", dir: "above", anchorY: top.by - half - DETAIL_GAP });
    expect(pb).toMatchObject({ kind: "vertical", dir: "below", anchorY: bottom.by + half + DETAIL_GAP });
  });

  it("every button of a 2- to 5-item menu gets a detail on its own outward side", () => {
    for (let n = 2; n <= 5; n++) {
      for (let i = 0; i < n; i++) {
        const b = at(640, 400, i, n);
        const p = placeItemDetail({ ...b, half, naturalWidth: 110, height: H, viewportW: 1280, viewportH: 800 });
        // Outward means away from the ring centre along the axis the chip hangs off.
        if (p.kind === "side") {
          expect(Math.sign(p.anchorX - b.bx)).toBe(Math.sign(b.bx - 640));
        } else {
          expect(Math.sign(p.anchorY - b.by)).toBe(Math.sign(b.by - 400) || 1);
        }
      }
    }
  });

  it("wraps a side chip that does not fit on a phone, down to the minimum width", () => {
    // Black hole Collapse at 3 o'clock with the ring clamped against the left edge of a
    // 390 px phone: 382 - (106 + 72 + 32) = 172 px of room.
    const b = at(106, 400, 1, 4);
    const p = placeItemDetail({ ...b, half, naturalWidth: 220, height: 5 * 14 + 8, viewportW: 390, viewportH: 844 });
    expect(p).toMatchObject({ kind: "side", dir: "right" });
    if (p.kind === "side") expect(p.maxWidth).toBeCloseTo(390 - CAPTION_MARGIN - (b.bx + half + DETAIL_GAP));
    expect(DETAIL_MIN_SIDE_WIDTH).toBeLessThan(172);
  });

  it("falls back to below the button when the side has less room than the minimum", () => {
    // Right-hand button pushed against the right edge: no room on its right.
    const b = { angle: 0, bx: 360, by: 400 };
    const p = placeItemDetail({ ...b, half, naturalWidth: 200, height: H, viewportW: 390, viewportH: 844 });
    expect(p).toMatchObject({ kind: "vertical", dir: "below", anchorY: 400 + half + DETAIL_GAP });
    // Pulled inside the viewport, and never reaching back past the button's inner edge
    // towards the ring.
    if (p.kind === "vertical") {
      expect(p.x + 100).toBeLessThanOrEqual(390 - CAPTION_MARGIN);
      expect(p.x - 100).toBeLessThanOrEqual(360 - half);
    }
  });

  it("runs a side button's fallback chip outward from the button's inner edge", () => {
    // A phone's 4-item menu at 3 o'clock with 83 px of room: too little to wrap into.
    const b = { angle: 0, bx: 267, by: 422 };
    const p = placeItemDetail({ ...b, half, naturalWidth: 96, height: H, viewportW: 390, viewportH: 844 });
    expect(p).toMatchObject({ kind: "vertical", dir: "below" });
    // Its left edge is the button's left edge, clear of the 6 o'clock button at x <= 221.
    if (p.kind === "vertical") expect(p.x - 48).toBeCloseTo(267 - half);
  });

  it("falls back above an upper-right button, clear of the button below it", () => {
    // A phone's five-item planet menu: Upgrade is slot 1, up and right, with Auto below it
    // in slot 2. Too little room on the right, so the chip goes above, not onto Auto.
    const b = at(195, 422, 1, 5);
    const auto = at(195, 422, 2, 5);
    const p = placeItemDetail({ ...b, half, naturalWidth: 96, height: H, viewportW: 390, viewportH: 844 });
    expect(p).toMatchObject({ kind: "vertical", dir: "above", anchorY: b.by - half - DETAIL_GAP });
    expect(b.by - half - DETAIL_GAP).toBeLessThan(auto.by - half);
  });

  it("falls back below an upper-right button with no room above it", () => {
    const b = { angle: -0.3, bx: 360, by: 30 };
    const p = placeItemDetail({ ...b, half, naturalWidth: 200, height: H, viewportW: 390, viewportH: 844 });
    expect(p).toMatchObject({ kind: "vertical", dir: "below" });
  });

  it("falls back above when there is no room below either", () => {
    const b = { angle: 0, bx: 360, by: 830 };
    const p = placeItemDetail({ ...b, half, naturalWidth: 200, height: H, viewportW: 390, viewportH: 844 });
    expect(p).toMatchObject({ kind: "vertical", dir: "above" });
  });

  it("keeps the preferred side before the chip has been measured, and without a window", () => {
    const b = at(500, 400, 1, 4);
    expect(placeItemDetail({ ...b, half, naturalWidth: 0, height: H, viewportW: 1280, viewportH: 800 }).kind).toBe("side");
    expect(placeItemDetail({ ...b, half, naturalWidth: 300, height: H, viewportW: Infinity, viewportH: Infinity }).kind).toBe("side");
  });
});

describe("clampRingCenter with safe-area insets", () => {
  it("keeps the ring clear of the notch and the home indicator", () => {
    const insets = { top: 47, right: 0, bottom: 34, left: 0 };
    const top = clampRingCenter(200, 10, MENU_EDGE, W, H, insets);
    expect(top.y).toBe(47 + MENU_EDGE);
    const bottom = clampRingCenter(200, H - 5, MENU_EDGE, W, H, insets);
    expect(bottom.y).toBe(H - 34 - MENU_EDGE);
  });

  it("centres a ring that cannot fit between the insets", () => {
    const insets = { top: 0, right: 30, bottom: 0, left: 30 };
    expect(clampRingCenter(10, 400, 200, W, H, insets).x).toBe(W / 2);
  });
});
