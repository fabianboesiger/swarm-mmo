import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

const ORIGIN = "https://game.test";

/** public/sw.js loaded with a network that is always down and `/play` in its cache. */
function offlineWorker() {
  const listeners = new Map<string, (event: unknown) => void>();
  runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
    URL,
    self: { location: { origin: ORIGIN }, addEventListener: (type: string, fn: (event: unknown) => void) => listeners.set(type, fn) },
    fetch: () => Promise.reject(new TypeError("offline")),
    caches: { match: (key: unknown) => Promise.resolve(key === "/play" ? "app shell" : undefined) },
  });
  return (path: string, mode = "cors") => {
    let answer: Promise<unknown> | undefined;
    listeners.get("fetch")!({
      request: { method: "GET", mode, url: ORIGIN + path },
      respondWith: (p: Promise<unknown>) => { answer = p; },
    });
    return answer;
  };
}

describe("service worker, offline", () => {
  it("leaves API calls alone, so they fail instead of answering with the app shell", () => {
    expect(offlineWorker()("/api/push/vapid-key")).toBeUndefined();
  });

  it("answers a navigation with the app shell", async () => {
    await expect(offlineWorker()("/play", "navigate")).resolves.toBe("app shell");
  });
});
