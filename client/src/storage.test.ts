import { describe, expect, it, vi } from "vitest";
import { hiddenFlagEnabled, safeStorage, setHiddenFlagEnabled } from "./storage";

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => { m.set(k, v); },
    removeItem: (k) => { m.delete(k); },
  };
}

describe("safeStorage", () => {
  it("reads as absent and drops writes when storage throws, warning once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const blocked = safeStorage("test", () => { throw new DOMException("denied", "SecurityError"); });
    expect(blocked.getItem("k")).toBeNull();
    expect(() => blocked.setItem("k", "v")).not.toThrow();
    expect(() => blocked.removeItem("k")).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("passes through to working storage", () => {
    const store = memoryStorage();
    const t = safeStorage("test", () => store);
    t.setItem("k", "v");
    expect(t.getItem("k")).toBe("v");
    t.removeItem("k");
    expect(t.getItem("k")).toBeNull();
  });
});

describe("hidden flags", () => {
  it("absent means enabled; off writes the flag and on removes it", () => {
    const store = memoryStorage();
    const s = safeStorage("test", () => store);
    expect(hiddenFlagEnabled("f", s)).toBe(true);
    setHiddenFlagEnabled("f", false, s);
    expect(store.getItem("f")).toBe("1");
    expect(hiddenFlagEnabled("f", s)).toBe(false);
    setHiddenFlagEnabled("f", true, s);
    expect(store.length).toBe(0);
  });

  it("a blocked storage reads as enabled", () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const s = safeStorage("test", () => { throw new Error("blocked"); });
    expect(hiddenFlagEnabled("f", s)).toBe(true);
  });
});
