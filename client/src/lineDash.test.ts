import { describe, expect, it } from "vitest";
import { linesShown, nextLineMode, parseLineMode } from "./lineDash";

describe("line mode", () => {
  it("cycles all -> swarms -> none -> all", () => {
    expect(nextLineMode("all")).toBe("swarms");
    expect(nextLineMode("swarms")).toBe("none");
    expect(nextLineMode("none")).toBe("all");
  });

  it("reads back a stored value and defaults to all", () => {
    expect(parseLineMode("swarms")).toBe("swarms");
    expect(parseLineMode("none")).toBe("none");
    expect(parseLineMode(null)).toBe("all");
    expect(parseLineMode("garbage")).toBe("all");
  });

  it("hides automations before swarm trails", () => {
    expect(linesShown("all")).toEqual({ automations: true, swarmTrails: true });
    expect(linesShown("swarms")).toEqual({ automations: false, swarmTrails: true });
    expect(linesShown("none")).toEqual({ automations: false, swarmTrails: false });
  });
});
