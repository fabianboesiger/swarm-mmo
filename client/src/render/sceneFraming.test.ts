import { describe, expect, it } from "vitest";
import { PRESETS, SceneRunner, frameCamera, frameScene } from "./scene";

describe("frameScene for the full-bleed hero", () => {
  const { bounds, narrow } = PRESETS.hero;

  it("fills the height and centres on a wide canvas", () => {
    const cam = frameScene(PRESETS.hero, 1440, 580, 0);
    expect(cam.z).toBeCloseTo(580 / (bounds.y1 - bounds.y0));
    expect(cam.x).toBeCloseTo((bounds.x0 + bounds.x1) / 2);
  });

  it("keeps the frontline in view on a narrow canvas", () => {
    expect(frameScene(PRESETS.hero, 390, 260, 0)).toEqual(frameCamera(narrow!, 390, 260, 0));
  });
});

describe("SceneRunner.settle", () => {
  it("gives the same world when settled again, as a resize under reduced motion does", () => {
    for (const preset of Object.values(PRESETS)) {
      const runner = new SceneRunner(preset);
      const counts = () => [...runner.at(1000 + 3000).world.bodies.values()].map((b) => b.count);
      runner.settle(1000, 3000);
      const first = counts();
      runner.settle(1000, 3000);
      expect(counts()).toEqual(first);
    }
  });
});
