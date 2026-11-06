import { describe, expect, it } from "vitest";
import { connectTimeoutFor } from "./db";

/**
 * The initial-connect watchdog. A fixed 15s deadline over the whole snapshot download cut
 * off every attempt on a slow link, so a player whose connection needed 20s could never get
 * in. These pin the escalation that lets a slow link through on a later attempt.
 */
describe("connectTimeoutFor", () => {
  it("starts at 15s so a dead socket on a normal network still fails fast", () => {
    expect(connectTimeoutFor(0)).toBe(15_000);
  });

  it("doubles after each timeout", () => {
    expect(connectTimeoutFor(1)).toBe(30_000);
    expect(connectTimeoutFor(2)).toBe(60_000);
  });

  it("is capped at two minutes", () => {
    expect(connectTimeoutFor(3)).toBe(120_000);
    expect(connectTimeoutFor(50)).toBe(120_000);
  });

  it("treats garbage from storage as no history", () => {
    expect(connectTimeoutFor(Number.NaN)).toBe(15_000);
    expect(connectTimeoutFor(-3)).toBe(15_000);
  });
});
