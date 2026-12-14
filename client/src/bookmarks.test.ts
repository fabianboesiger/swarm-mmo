import { describe, expect, it } from "vitest";

import {
  addBookmark,
  bookmarkLabel,
  getBookmarks,
  MAX_BOOKMARK_NAME_LENGTH,
  onStorageChange,
  parseBookmarks,
  removeBookmark,
  renameBookmark,
  setBookmarks,
  type Bookmark,
} from "./bookmarks";
import type { SafeStorage } from "./storage";

const a: Bookmark = { id: "1", name: "Home", x: 10, y: 20 };
const b: Bookmark = { id: "2", name: "", x: -5, y: 3 };

function memoryStorage(): SafeStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, v); },
    removeItem: (k) => { data.delete(k); },
  };
}

describe("bookmarks", () => {
  it("adds once per planet and keeps order", () => {
    const list = addBookmark(addBookmark([], a), b);
    expect(list.map((e) => e.id)).toEqual(["1", "2"]);
    expect(addBookmark(list, { ...a, name: "Other" })).toEqual(list);
  });

  it("shows the label, else the planet's current name, else its id", () => {
    expect(bookmarkLabel(a, "Kepler")).toBe("Home");
    expect(bookmarkLabel(b, "Kepler")).toBe("Kepler");
    expect(bookmarkLabel(b, undefined)).toBe("#2");
  });

  it("renames only the matching bookmark, trimmed and capped; blank clears the label", () => {
    const long = "x".repeat(MAX_BOOKMARK_NAME_LENGTH + 10);
    const list = renameBookmark([a, b], "2", `  ${long}  `);
    expect(list[0]).toEqual(a);
    expect(list[1].name).toBe("x".repeat(MAX_BOOKMARK_NAME_LENGTH));
    expect(renameBookmark([a], "1", "   ")[0].name).toBe("");
  });

  it("removes by id", () => {
    expect(removeBookmark([a, b], "1")).toEqual([b]);
  });

  it("drops malformed stored entries", () => {
    expect(parseBookmarks(null)).toEqual([]);
    expect(parseBookmarks("not json")).toEqual([]);
    expect(parseBookmarks(JSON.stringify({ id: "1" }))).toEqual([]);
    expect(parseBookmarks(JSON.stringify([a, { id: "x", name: "bad", x: 0, y: 0 }, { id: "3" }]))).toEqual([a]);
  });

  it("stores a list per identity, and per storage", () => {
    const one = memoryStorage();
    const two = memoryStorage();
    setBookmarks("me", [a], one);
    expect(parseBookmarks(one.data.get("bookmarks:me") ?? null)).toEqual([a]);
    expect(getBookmarks("someone-else", one)).toEqual([]);
    expect(getBookmarks("me", two)).toEqual([]);
  });

  it("re-reads a list another tab wrote", () => {
    const storage = memoryStorage();
    expect(getBookmarks("me", storage)).toEqual([]);
    storage.data.set("bookmarks:me", JSON.stringify([b]));
    onStorageChange("unrelated", storage);
    expect(getBookmarks("me", storage)).toEqual([]);
    onStorageChange("bookmarks:me", storage);
    expect(getBookmarks("me", storage)).toEqual([b]);
  });
});
