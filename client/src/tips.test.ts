// The tip registry: that every entry is renderable, and that the eligibility rules leave
// something to render on every device.
//
// Derived from TIPS rather than listed, the way catalogCoverage.test.ts derives from the
// Command Center registries, so a tip added tomorrow is covered the moment it exists.
import { describe, expect, it } from "vitest";

import { eligibleTips, firstTipIndex, TIPS, type TipContext } from "./tips.js";
import { hasKey } from "./i18n/t.js";

/** Every device the panel can run on. */
const CONTEXTS: Array<[string, TipContext]> = [
  ["desktop with an install route", { touch: false, canInstall: true }],
  ["desktop without one", { touch: false, canInstall: false }],
  ["touchscreen with an install route", { touch: true, canInstall: true }],
  ["touchscreen without one", { touch: true, canInstall: false }],
];

describe("every tip is renderable", () => {
  it.each(TIPS.map((tip) => [tip.key, tip]))("%s has a title and a body", (_key, tip) => {
    expect(hasKey(`tips.${tip.key}.title`), `tips.${tip.key}.title`).toBe(true);
    expect(hasKey(`tips.${tip.key}.body`), `tips.${tip.key}.body`).toBe(true);
  });

  it("uses a distinct key per tip", () => {
    const keys = TIPS.map((tip) => tip.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("eligibility", () => {
  it("keeps the shortcut tips off a touchscreen and the touch tip off everything else", () => {
    const onPhone = eligibleTips({ touch: true, canInstall: true }).map((t) => t.key);
    const onDesktop = eligibleTips({ touch: false, canInstall: true }).map((t) => t.key);

    for (const key of ["sendModifiers", "automation", "boxSelect", "pan"]) {
      expect(onPhone, `${key} needs a keyboard`).not.toContain(key);
      expect(onDesktop).toContain(key);
    }
    expect(onPhone).toContain("touch");
    expect(onDesktop).not.toContain("touch");
  });

  it("drops the install tip when the browser offers no install route", () => {
    // The tip's Install button would have nothing to prompt with.
    expect(eligibleTips({ touch: false, canInstall: false }).map((t) => t.key)).not.toContain(
      "install",
    );
    expect(eligibleTips({ touch: false, canInstall: true }).map((t) => t.key)).toContain(
      "install",
    );
  });

  it("keeps the mechanic tips everywhere", () => {
    for (const [name, ctx] of CONTEXTS) {
      const keys = eligibleTips(ctx).map((t) => t.key);
      for (const key of ["invite", "borderToll", "collapse"]) {
        expect(keys, `${key} on ${name}`).toContain(key);
      }
    }
  });

  it.each(CONTEXTS)("leaves at least two tips on %s", (_name, ctx) => {
    // One would render but leave Next tip dead. Two is the floor that keeps the cycle real.
    expect(eligibleTips(ctx).length).toBeGreaterThanOrEqual(2);
  });
});

describe("firstTipIndex", () => {
  it("stays inside the list", () => {
    for (const [, ctx] of CONTEXTS) {
      const tips = eligibleTips(ctx);
      for (let i = 0; i < 200; i++) {
        const index = firstTipIndex(tips);
        expect(index).toBeGreaterThanOrEqual(0);
        expect(index).toBeLessThan(tips.length);
        expect(Number.isInteger(index)).toBe(true);
      }
    }
  });

  it("returns 0 for an empty list rather than NaN", () => {
    // The component guards on length, but an index of NaN would render `undefined` if the
    // guard ever moved.
    expect(firstTipIndex([])).toBe(0);
  });

  it("opens on every basic tip and never on an advanced one", () => {
    for (const [, ctx] of CONTEXTS) {
      const tips = eligibleTips(ctx);
      const seen = new Set(Array.from({ length: 2000 }, () => tips[firstTipIndex(tips)].key));
      expect([...seen].sort()).toEqual(tips.filter((t) => !t.advanced).map((t) => t.key).sort());
    }
  });

  it("starts anywhere when every tip is advanced", () => {
    const tips = TIPS.filter((t) => t.advanced);
    const seen = new Set(Array.from({ length: 2000 }, () => firstTipIndex(tips)));
    expect(seen.size).toBe(tips.length);
  });
});
