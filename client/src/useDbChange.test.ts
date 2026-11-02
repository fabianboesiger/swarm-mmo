import { describe, expect, it } from "vitest";
import { sameTables } from "./useDbChange";

describe("sameTables", () => {
  const a = {};
  const b = {};

  it("treats a fresh array of the same handles as unchanged", () => {
    expect(sameTables([a, b], [a, b])).toBe(true);
  });

  it("detects a new handle for the same table after a reconnect", () => {
    expect(sameTables([a, b], [a, {}])).toBe(false);
  });

  it("detects a different number of tables", () => {
    expect(sameTables([a], [a, b])).toBe(false);
  });
});
