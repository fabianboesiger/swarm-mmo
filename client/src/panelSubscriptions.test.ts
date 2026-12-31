import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * A reconnect resets every subscription slot (`onConnect` in db.ts) and hands an open panel
 * a new `conn`. A panel whose subscription effect does not depend on `conn` never asks
 * again, and stays empty until it is closed and reopened. Read from the source because the
 * suite has no DOM to mount a panel in.
 */
describe("panel-owned subscriptions", () => {
  const dir = new URL(".", import.meta.url);
  const effects = readdirSync(dir)
    .filter((f) => f.endsWith(".tsx") && f !== "GameCanvas.tsx") // the canvas is not a panel
    .flatMap((file) => {
      const source = readFileSync(new URL(file, dir), "utf8");
      return [...source.matchAll(/return \(\) => (set\w+Subscription|update\w+Subscription)\([^)]*\);\s*\}, \[([^\]]*)\]\)/g)]
        .map((m) => ({ name: `${file}: ${m[1]}`, deps: m[2].split(",").map((d) => d.trim()) }));
    });

  it("finds the panels that own one", () => {
    expect(effects.length).toBeGreaterThanOrEqual(6);
  });

  it.each(effects)("$name re-arms on a new connection", ({ deps }) => {
    expect(deps).toContain("conn");
  });
});
