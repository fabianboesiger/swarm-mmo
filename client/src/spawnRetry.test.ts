import { describe, expect, it } from "vitest";
import { HUMAN_CHECK_ERROR } from "./attestation";
import { spawnFailureReason, WORLD_GENERATING_MARKER } from "./spawnRetry";

describe("spawnFailureReason", () => {
  it("names a timeout first, whatever the message", () => {
    expect(spawnFailureReason(`world ${WORLD_GENERATING_MARKER}`, true)).toBe("timeout");
  });
  it("recognises the world-generating refusal", () => {
    expect(spawnFailureReason(`The world is ${WORLD_GENERATING_MARKER}`, false)).toBe("world_generating");
  });
  it("recognises the browser-check refusal", () => {
    expect(spawnFailureReason(HUMAN_CHECK_ERROR, false)).toBe("human_check");
  });
  it("falls back to other", () => {
    expect(spawnFailureReason("something broke", false)).toBe("other");
  });
});
