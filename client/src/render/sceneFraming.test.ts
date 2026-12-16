import { describe, expect, it } from "vitest";
import { PRESETS, TEXT_GAP, frameCamera, textShare } from "./scene";

describe("textShare", () => {
  it("covers the text and the gap", () => {
    // Text column from 270 to 750 on a 1260 px canvas starting at 0.
    expect(textShare(750, 0, 1260)).toBeCloseTo((750 + TEXT_GAP) / 1260);
  });

  it("measures from the canvas edge, not the window edge", () => {
    expect(textShare(850, 100, 1260)).toBeCloseTo(textShare(750, 0, 1260));
  });

  it("leaves at least 30% of a narrow canvas to the scene", () => {
    expect(textShare(760, 0, 800)).toBe(0.7);
  });

  it("is zero without text or width", () => {
    expect(textShare(0, 0, 1260)).toBeCloseTo(TEXT_GAP / 1260);
    expect(textShare(-500, 0, 1260)).toBe(0);
    expect(textShare(500, 0, 0)).toBe(0);
  });
});

describe("frameCamera with a measured share", () => {
  it("keeps every body right of the text", () => {
    const b = PRESETS.frontline.bounds;
    const W = 1260, H = 520;
    const share = textShare(750, 0, W);
    const cam = frameCamera(b, W, H, share);
    const leftEdgeOfBounds = W / 2 + (b.x0 - cam.x) * cam.z;
    expect(leftEdgeOfBounds).toBeGreaterThanOrEqual(W * share - 0.5);
  });
});
