import { describe, expect, it } from "vitest";
import { isSubmitEnter } from "./submitKey";

const press = (key: string, isComposing = false, keyCode = 13) => ({ key, nativeEvent: { isComposing, keyCode } });

describe("isSubmitEnter", () => {
  it("takes a plain Enter and no other key", () => {
    expect(isSubmitEnter(press("Enter"))).toBe(true);
    expect(isSubmitEnter(press("a"))).toBe(false);
  });

  it("ignores the Enter that accepts an input method's suggestion", () => {
    expect(isSubmitEnter(press("Enter", true))).toBe(false);
    expect(isSubmitEnter(press("Enter", false, 229))).toBe(false);
  });
});
