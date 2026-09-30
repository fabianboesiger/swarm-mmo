import { describe, it, expect } from "vitest";
import { isPhoneLayout } from "./useViewport";

describe("isPhoneLayout", () => {
  it("lays out a phone in portrait as a phone", () => {
    expect(isPhoneLayout(390, 844, true)).toBe(true);
  });

  it("lays out a phone in landscape as a phone, though it is wider than one", () => {
    expect(isPhoneLayout(844, 390, true)).toBe(true);
  });

  it("keeps a short desktop window on the wide layout, since it has a mouse", () => {
    expect(isPhoneLayout(1280, 480, false)).toBe(false);
  });

  it("keeps a tablet on the wide layout", () => {
    expect(isPhoneLayout(1024, 768, true)).toBe(false);
  });
});
