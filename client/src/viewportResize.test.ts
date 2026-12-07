import { describe, expect, it } from "vitest";
import { cameraYAfterResize } from "./viewportResize";

/** Screen y of world y `wy`, the way the canvas draws it. */
const screenY = (wy: number, camY: number, zoom: number, height: number) => height / 2 + (wy - camY) * zoom;

describe("cameraYAfterResize", () => {
  it("keeps every body at the same screen height when a toolbar takes 80 px", () => {
    const zoom = 1.5;
    const before = { width: 412, height: 839 };
    const after = { width: 412, height: 759 };
    const camY = 300;
    const next = cameraYAfterResize(camY, zoom, before, after);
    for (const wy of [-200, 0, 300, 812]) {
      expect(screenY(wy, next, zoom, after.height)).toBeCloseTo(screenY(wy, camY, zoom, before.height));
    }
  });

  it("leaves the camera alone when the width changes too", () => {
    expect(cameraYAfterResize(300, 1, { width: 412, height: 839 }, { width: 839, height: 412 })).toBe(300);
  });

  it("leaves the camera alone when nothing changed, or on the first measure", () => {
    expect(cameraYAfterResize(300, 1, { width: 412, height: 839 }, { width: 412, height: 839 })).toBe(300);
    expect(cameraYAfterResize(300, 1, { width: 412, height: 0 }, { width: 412, height: 839 })).toBe(300);
  });
});
