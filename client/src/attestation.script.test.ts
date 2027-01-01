import { afterEach, expect, it, vi } from "vitest";

/** An element as far as attestation.ts uses one, registered by id when appended. */
function fakeDocument(onScript: (script: { onload?: () => void; onerror?: () => void }) => void) {
  const all: Array<{ tag: string; id?: string }> = [];
  const element = (tag: string) => {
    const el: { tag: string; id?: string; style: object; appendChild(): void; remove(): void } = { tag, style: {}, appendChild: () => {}, remove: () => {} };
    all.push(el);
    return el;
  };
  return {
    visibilityState: "visible",
    documentElement: { lang: "en" },
    addEventListener: () => {},
    createElement: element,
    getElementById: (id: string) => all.find((el) => el.id === id) ?? null,
    head: { appendChild: onScript },
    body: { appendChild: () => {} },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("loads the challenge script again after a failed load", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const win: Record<string, unknown> = {};
  let loads = 0;
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", fakeDocument((script) => {
    loads++;
    if (loads === 1) {
      queueMicrotask(() => script.onerror?.());
      return;
    }
    let solved: (token: string) => void = () => {};
    win.turnstile = {
      render: (_el: unknown, opts: { callback: (token: string) => void }) => { solved = opts.callback; return "w"; },
      execute: () => { setTimeout(() => solved("token"), 0); },
      reset: () => {},
      remove: () => {},
    };
    queueMicrotask(() => script.onload?.());
  }));
  vi.stubGlobal("fetch", (url: string) => Promise.resolve({
    ok: true,
    json: () => Promise.resolve(url.endsWith("/config") ? { enabled: true, siteKey: "k", ttlMs: 60_000 } : {}),
  }));

  const { attest, startAttestation, stopAttestation, lastCheckFailure } = await import("./attestation");
  startAttestation("ab", "session");
  expect(await attest()).toBe(false);
  expect(lastCheckFailure()).toContain("failed to load");

  // The player presses Play again on a network that is back.
  expect(await attest()).toBe(true);
  expect(loads).toBe(2);
  stopAttestation();
});
