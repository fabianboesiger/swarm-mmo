import { describe, expect, it } from "vitest";
import { isShortcut, mapOwnsKey, type KeyTarget } from "./mapKeys";

const body: KeyTarget = { tagName: "BODY" };
const canvas: KeyTarget = { tagName: "CANVAS" };
const map = { canvas, body };
const menuItem: KeyTarget = { tagName: "BUTTON" };
const tab: KeyTarget = { tagName: "BUTTON" };
const input: KeyTarget = { tagName: "INPUT" };
const editable: KeyTarget = { tagName: "DIV", isContentEditable: true };

describe("isShortcut", () => {
  it("leaves Ctrl and Cmd chords to the browser, but not Escape", () => {
    const press = (key: string, mods: { ctrlKey?: boolean; metaKey?: boolean } = {}) =>
      isShortcut({ key, ctrlKey: false, metaKey: false, ...mods });
    expect(press("c")).toBe(false);
    expect(press("c", { metaKey: true })).toBe(true);
    expect(press("b", { ctrlKey: true })).toBe(true);
    expect(press("Escape", { ctrlKey: true })).toBe(false);
  });
});

describe("mapOwnsKey", () => {
  it("gives arrow keys to a focused control, such as a ring item or a tab", () => {
    for (const key of ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown", "Enter"]) {
      expect(mapOwnsKey(key, menuItem, map)).toBe(false);
      expect(mapOwnsKey(key, tab, map)).toBe(false);
    }
  });

  it("gives arrow keys to the map when focus is on the page or the map", () => {
    expect(mapOwnsKey("ArrowRight", body, map)).toBe(true);
    expect(mapOwnsKey("ArrowRight", canvas, map)).toBe(true);
    expect(mapOwnsKey("ArrowRight", null, map)).toBe(true);
  });

  it("keeps letters, symbols and Space map-wide, so WASD pans and held modifiers work with a button focused", () => {
    for (const key of ["w", "a", "s", "d", "b", "+", "-", "5", "c", "m", " "]) {
      expect(mapOwnsKey(key, menuItem, map)).toBe(true);
    }
  });

  it("never takes a key typed into a field", () => {
    for (const key of ["w", "ArrowRight", " ", "Enter"]) {
      expect(mapOwnsKey(key, input, map)).toBe(false);
      expect(mapOwnsKey(key, editable, map)).toBe(false);
    }
  });
});
