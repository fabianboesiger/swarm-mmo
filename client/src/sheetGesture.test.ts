import { describe, expect, it } from "vitest";
import { sheetDragOutcome } from "./sheetGesture";

const size = { collapsedPx: 500, expandedPx: 740 };

describe("sheetDragOutcome", () => {
  it("treats a few pixels of movement as a tap", () => {
    expect(sheetDragOutcome({ ...size, expanded: false, dy: 3, velocity: 0 })).toBe("toggle");
    expect(sheetDragOutcome({ ...size, expanded: true, dy: -4, velocity: 0 })).toBe("toggle");
  });

  it("expands on a long or fast drag up, and stays on a short slow one", () => {
    expect(sheetDragOutcome({ ...size, expanded: false, dy: -100, velocity: -0.1 })).toBe("expand");
    expect(sheetDragOutcome({ ...size, expanded: false, dy: -30, velocity: -1 })).toBe("expand");
    expect(sheetDragOutcome({ ...size, expanded: false, dy: -30, velocity: -0.1 })).toBe("stay");
  });

  it("collapses an expanded sheet on a drag down, and closes it when dragged well past", () => {
    expect(sheetDragOutcome({ ...size, expanded: true, dy: 100, velocity: 0.1 })).toBe("collapse");
    expect(sheetDragOutcome({ ...size, expanded: true, dy: 30, velocity: 1 })).toBe("collapse");
    expect(sheetDragOutcome({ ...size, expanded: true, dy: 30, velocity: 0.1 })).toBe("stay");
    expect(sheetDragOutcome({ ...size, expanded: true, dy: 240 + 200, velocity: 0.1 })).toBe("close");
  });

  it("closes a collapsed sheet dragged down by a quarter of its height or flicked down", () => {
    expect(sheetDragOutcome({ ...size, expanded: false, dy: 130, velocity: 0.1 })).toBe("close");
    expect(sheetDragOutcome({ ...size, expanded: false, dy: 40, velocity: 1 })).toBe("close");
    expect(sheetDragOutcome({ ...size, expanded: false, dy: 60, velocity: 0.1 })).toBe("stay");
  });
});
