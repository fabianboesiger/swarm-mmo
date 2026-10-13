import { describe, it, expect } from "vitest";
import { trackOnce } from "./track";

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
}

describe("trackOnce", () => {
  it("sends the first call and skips the rest", () => {
    const storage = memoryStorage();
    const sent: [string, Record<string, unknown>][] = [];
    const send = (n: string, p: Record<string, unknown>) => void sent.push([n, p]);

    expect(trackOnce("first_send", { kind: "planet" }, storage, send)).toBe(true);
    expect(trackOnce("first_send", { kind: "sun" }, storage, send)).toBe(false);

    expect(sent).toEqual([["first_send", { kind: "planet" }]]);
  });

  it("keeps each event name separate", () => {
    const storage = memoryStorage();
    const sent: string[] = [];
    const send = (n: string) => void sent.push(n);

    trackOnce("first_send", {}, storage, send);
    trackOnce("first_capture", {}, storage, send);

    expect(sent).toEqual(["first_send", "first_capture"]);
  });

  it("re-sends when storage drops writes, rather than losing the step", () => {
    const storage = { getItem: () => null, setItem: () => {} };
    let count = 0;
    const send = () => void (count += 1);

    trackOnce("first_send", {}, storage, send);
    trackOnce("first_send", {}, storage, send);

    expect(count).toBe(2);
  });
});
