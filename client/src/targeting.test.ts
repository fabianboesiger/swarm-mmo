import { describe, it, expect } from "vitest";
import {
  dropVerdict,
  tapOnOwnBodyWhileSelected,
  isEmptyDoubleClick,
  DOUBLE_CLICK_MS,
  DOUBLE_CLICK_SLOP_PX,
  DOUBLE_TAP_SLOP_PX,
  touchSlopPx,
  touchDropSlopPx,
  TOUCH_DROP_MIN_SLOP_PX,
  TOUCH_MIN_SLOP_PX,
  TOUCH_TARGET_RADIUS_PX,
  groupTargetAllowed,
  attackDescriptorFor,
  planetMenuControls,
  autoUpgradeToggle,
  baseMenuControls,
  groupPreviewAnchor,
  pairAllowed,
  BODY_KINDS,
  TIER,
  UNIT_KEY,
  type BodyKind,
  type PreviewDrag,
  belowFloorKey,
  liveSourcesOf,
  quickAutomationThreshold,
  QUICK_AUTOMATION_THRESHOLD,
} from "./targeting";
import { ATTACK } from "./attackControls";
import { relayThresholdRange } from "./launchSpec";
import {
  MAX_LEVEL,
  MAX_UPGRADE_LEVEL,
  upgradeCost,
  upgradeCostAtTerraforming,
} from "./constants";

describe("dropVerdict", () => {
  it("accepts a planet swarm at a planet or a sun", () => {
    expect(dropVerdict("planet", { kind: "planet", isSource: false }).ok).toBe(true);
    expect(dropVerdict("planet", { kind: "sun", isSource: false }).ok).toBe(true);
  });

  it("rejects a planet swarm at a black hole, with a reason", () => {
    const v = dropVerdict("planet", { kind: "blackhole", isSource: false });
    expect(v.ok).toBe(false);
    expect(v.reason).not.toBe("");
  });

  it("accepts a sun swarm at a sun or a black hole", () => {
    expect(dropVerdict("sun", { kind: "sun", isSource: false }).ok).toBe(true);
    expect(dropVerdict("sun", { kind: "blackhole", isSource: false }).ok).toBe(true);
  });

  it("rejects a sun swarm at a planet, with a reason", () => {
    const v = dropVerdict("sun", { kind: "planet", isSource: false });
    expect(v.ok).toBe(false);
    expect(v.reason).not.toBe("");
  });

  it("treats empty space and the source body as a silent cancel", () => {
    for (const kind of ["planet", "sun"] as const) {
      expect(dropVerdict(kind, null)).toEqual({ ok: false, reason: "" });
      expect(dropVerdict(kind, { kind, isSource: true })).toEqual({ ok: false, reason: "" });
    }
  });
});

describe("groupTargetAllowed", () => {
  const body = (kind: "planet" | "sun" | "blackhole") => ({ kind });

  it("sends a planet selection at any planet or sun, own and neutral included", () => {
    expect(groupTargetAllowed("planet", body("planet"))).toBe(true);
    expect(groupTargetAllowed("planet", body("sun"))).toBe(true);
  });

  it("sends a sun selection at any sun and at a black hole, own and neutral included", () => {
    expect(groupTargetAllowed("sun", body("sun"))).toBe(true);
    expect(groupTargetAllowed("sun", body("blackhole"))).toBe(true);
  });

  it("does not send a planet selection at a black hole, nor a sun selection at a planet", () => {
    expect(groupTargetAllowed("planet", body("blackhole"))).toBe(false);
    expect(groupTargetAllowed("sun", body("planet"))).toBe(false);
  });
});

describe("attackDescriptorFor", () => {
  it("maps every source/target pair to its descriptor", () => {
    expect(attackDescriptorFor("planet", "planet")).toBe(ATTACK.planetPlanet);
    expect(attackDescriptorFor("planet", "sun")).toBe(ATTACK.planetSun);
    expect(attackDescriptorFor("sun", "sun")).toBe(ATTACK.sunSun);
    expect(attackDescriptorFor("sun", "blackhole")).toBe(ATTACK.sunBlackHole);
  });

  it("returns null for the two pairs that have no attack", () => {
    expect(attackDescriptorFor("planet", "blackhole")).toBeNull();
    expect(attackDescriptorFor("sun", "planet")).toBeNull();
  });
});

// Which controls a click on your own planet offers. The radial menu only reads the live
// planet and hands the numbers here, so the rules are asserted without a canvas.
describe("planetMenuControls", () => {
  it("offers a live Upgrade to a planet that can afford its next level", () => {
    expect(
      planetMenuControls({
        level: 3,
        probes: upgradeCost(3),
        upgradeCost: upgradeCost(3),
      })
    ).toEqual({ showUpgrade: true, canUpgrade: true });
  });

  it("still draws Upgrade, dead, when the probes are short", () => {
    expect(
      planetMenuControls({
        level: 3,
        probes: upgradeCost(3) - 1,
        upgradeCost: upgradeCost(3),
      })
    ).toEqual({ showUpgrade: true, canUpgrade: false });
  });

  it("still draws Upgrade, dead, at max level", () => {
    expect(
      planetMenuControls({
        level: MAX_LEVEL,
        probes: Number.MAX_SAFE_INTEGER,
        upgradeCost: 0,
      })
    ).toEqual({ showUpgrade: true, canUpgrade: false });
  });

  it("gates on the price it is handed, not on the base curve", () => {
    // The whole reason the price is a parameter: a planet in a friendly sun's radius pays
    // its owner's Terraforming-discounted cost, and the menu has to offer Upgrade at that
    // price rather than at the one the curve alone would name.
    const discounted = upgradeCostAtTerraforming(upgradeCost(3), MAX_UPGRADE_LEVEL);
    expect(discounted).toBeLessThan(upgradeCost(3));
    expect(
      planetMenuControls({
        level: 3,
        probes: discounted,
        upgradeCost: discounted,
      })
    ).toEqual({ showUpgrade: true, canUpgrade: true });
  });
});

describe("groupPreviewAnchor", () => {
  const HOVER = { x: 10, y: 20 };

  it("anchors on the hover point when nothing is dragging", () => {
    expect(groupPreviewAnchor(HOVER, null)).toEqual(HOVER);
  });

  it("is null with no hover and no drag", () => {
    expect(groupPreviewAnchor(null, null)).toBeNull();
  });

  it("anchors on the press point while a launch drag is still a tap candidate", () => {
    const drag: PreviewDrag = {
      type: "launch",
      currentScreenX: 100,
      currentScreenY: 200,
      // movedAt undefined: has not crossed the click/tap slop yet.
    };
    expect(groupPreviewAnchor(HOVER, drag)).toEqual({ x: 100, y: 200 });
    // The drag anchor wins over a stale hover point once a drag exists.
    expect(groupPreviewAnchor(null, drag)).toEqual({ x: 100, y: 200 });
  });

  it("is null once the drag has moved past the click/tap slop", () => {
    const drag: PreviewDrag = {
      type: "launch",
      currentScreenX: 100,
      currentScreenY: 200,
      movedAt: 12345,
    };
    expect(groupPreviewAnchor(HOVER, drag)).toBeNull();
  });

  it("is null for a marquee, even before it has moved", () => {
    const drag: PreviewDrag = {
      type: "selectRect",
      currentScreenX: 100,
      currentScreenY: 200,
    };
    expect(groupPreviewAnchor(HOVER, drag)).toBeNull();
  });

  it("anchors on the press point for a pan drag that has not yet moved", () => {
    // A pan also starts from a press over a non-owned sun (see handleMouseDown), which is
    // exactly a valid group-launch target — an enemy or neutral sun. Only a marquee is
    // excluded; every other drag kind still gets the preview while it is still a tap.
    const drag: PreviewDrag = {
      type: "pan",
      currentScreenX: 100,
      currentScreenY: 200,
    };
    expect(groupPreviewAnchor(HOVER, drag)).toEqual({ x: 100, y: 200 });
  });
});

describe("dropVerdict over empty space", () => {
  it("raises a base when a planet drag ends on a free cell", () => {
    const v = dropVerdict("planet", null, true);
    expect(v.ok).toBe(true);
    expect(v.action).toBe("raise");
  });

  it("still cancels a planet drag released over nothing when the cell is taken", () => {
    // `emptyCell` is what separates "nothing under the cursor" from "a free grid cell".
    // A cell holding a body the hit test missed must not raise on top of it.
    expect(dropVerdict("planet", null, false)).toEqual({ ok: false, reason: "" });
  });

  it("never raises from a sun", () => {
    // A sun holds super-probes it cannot spend on construction, and cancelling silently is
    // what a sun drag has always done out here.
    expect(dropVerdict("sun", null, true)).toEqual({ ok: false, reason: "" });
  });
});

describe("dropVerdict at a base", () => {
  it("lets a planet send at one", () => {
    const v = dropVerdict("planet", { kind: "base", isSource: false });
    expect(v.ok).toBe(true);
    expect(v.action).toBe("launch");
  });

  it("refuses a sun in words rather than silently", () => {
    // Sun-to-base is not built yet, and the drop looks like it should work, so the player
    // gets told why instead of watching nothing happen.
    const v = dropVerdict("sun", { kind: "base", isSource: false });
    expect(v.ok).toBe(false);
    expect(v.reason).not.toBe("");
  });
});

describe("autoUpgradeToggle", () => {
  const p = (id: number, level: number, hasAuto: boolean) => ({ id: BigInt(id), level, hasAuto });

  it("clears when every planet below max is already automated", () => {
    expect(autoUpgradeToggle([p(1, 3, true), p(2, 5, true)])).toEqual({
      ids: [1n, 2n],
      enable: false,
    });
  });

  it("sets the ones not yet automated when at least one below max is not", () => {
    expect(autoUpgradeToggle([p(1, 3, true), p(2, 5, false)])).toEqual({
      ids: [2n],
      enable: true,
    });
  });

  // The regression: a maxed planet can never hold an automation row, so it must not count
  // against "every planet is automated" and must not be sent to the reducer. Without the
  // filter this would report `enable: true` (the maxed planet reads as "not automated")
  // and the toolbar's Auto button could never clear the two below max again.
  it("clears the planets below max even when the selection also has a maxed one", () => {
    expect(autoUpgradeToggle([p(1, MAX_LEVEL, false), p(2, 3, true), p(3, 5, true)])).toEqual({
      ids: [2n, 3n],
      enable: false,
    });
  });

  it("sets the planets below max, leaving the maxed one out of the ids", () => {
    expect(autoUpgradeToggle([p(1, MAX_LEVEL, false), p(2, 3, false)])).toEqual({
      ids: [2n],
      enable: true,
    });
  });

  it("is null when every selected planet is maxed", () => {
    expect(autoUpgradeToggle([p(1, MAX_LEVEL, false), p(2, MAX_LEVEL, false)])).toBeNull();
  });

  it("still offers to clear a maxed planet carrying a stale automation row", () => {
    expect(autoUpgradeToggle([p(1, MAX_LEVEL, true)])).toEqual({
      ids: [1n],
      enable: false,
    });
  });
});

describe("baseMenuControls", () => {
  it("offers Upgrade once the garrison covers the next level", () => {
    expect(baseMenuControls({ level: 1, superprobes: 100, upgradeCost: 100 }).canUpgrade).toBe(true);
    expect(baseMenuControls({ level: 1, superprobes: 99, upgradeCost: 100 }).canUpgrade).toBe(false);
  });

  it("closes Upgrade at max level", () => {
    expect(baseMenuControls({ level: MAX_LEVEL, superprobes: 1e9, upgradeCost: 0 }).canUpgrade).toBe(false);
  });
});

describe("the tier ladder", () => {
  it("puts the two bodies that share a unit on the same rung", () => {
    // The whole point of the table: a comet holds what a planet holds and a base holds what
    // a sun holds, so a launch between either pair converts nothing.
    expect(TIER.comet).toBe(TIER.planet);
    expect(TIER.base).toBe(TIER.sun);
    expect(TIER.blackhole).toBe(2);
  });

  it("names every body kind exactly once", () => {
    expect([...BODY_KINDS].sort()).toEqual(Object.keys(TIER).sort());
    expect(new Set(BODY_KINDS).size).toBe(BODY_KINDS.length);
  });

  it("has a unit noun for every rung", () => {
    for (const kind of BODY_KINDS) expect(UNIT_KEY[TIER[kind]]).toBeTruthy();
    // The bug this table replaced: a base arrival and a comet arrival were both called
    // megaprobes, because the old helper tested planet, then sun, then fell through.
    expect(UNIT_KEY[TIER.base]).toBe("noun.superProbe");
    expect(UNIT_KEY[TIER.comet]).toBe("noun.probe");
  });
});

describe("pairAllowed", () => {
  it("allows the same rung and exactly one up, and nothing else", () => {
    for (const source of BODY_KINDS) {
      for (const target of BODY_KINDS) {
        const step = TIER[target] - TIER[source];
        expect(
          pairAllowed(source, target),
          `${source} -> ${target} (step ${step})`,
        ).toBe(step === 0 || step === 1);
      }
    }
  });

  it("reads the pairings the game already has off the table", () => {
    const cases: [BodyKind, BodyKind, boolean][] = [
      ["planet", "planet", true],
      ["planet", "sun", true],
      ["planet", "base", true],
      ["planet", "comet", true],
      ["planet", "blackhole", false], // two rungs up
      ["sun", "sun", true],
      ["sun", "blackhole", true],
      ["sun", "planet", false], // a rung down
      ["blackhole", "blackhole", true],
      ["blackhole", "sun", false], // a rung down
    ];
    for (const [source, target, want] of cases) {
      expect(pairAllowed(source, target), `${source} -> ${target}`).toBe(want);
    }
  });
});

describe("tapOnOwnBodyWhileSelected", () => {
  it("toggles a body of the selected kind on touch, and sends with a mouse", () => {
    expect(tapOnOwnBodyWhileSelected({ touch: true, kind: "planet", selectedKind: "planet" })).toBe("toggle");
    expect(tapOnOwnBodyWhileSelected({ touch: false, kind: "planet", selectedKind: "planet" })).toBe("send");
  });

  it("sends to a body of another kind, which cannot be in the selection", () => {
    expect(tapOnOwnBodyWhileSelected({ touch: true, kind: "sun", selectedKind: "planet" })).toBe("send");
  });
});

describe("touchSlopPx", () => {
  it("keeps the old 12 px once a body is drawn big enough on its own", () => {
    expect(touchSlopPx(38, 1)).toBe(TOUCH_MIN_SLOP_PX);
  });

  it("widens the grace so a tiny zoomed-out body still spans a 44 px target", () => {
    // A planet at the launch floor is drawn about 4.6 px in radius.
    const slop = touchSlopPx(38, 0.12);
    expect(38 * 0.12 + slop).toBeCloseTo(TOUCH_TARGET_RADIUS_PX);
    expect(slop).toBeGreaterThan(TOUCH_MIN_SLOP_PX);
  });
});

describe("touchDropSlopPx", () => {
  it("reaches further than a press, so a near-miss release still lands on the planet", () => {
    expect(touchDropSlopPx(38, 1)).toBe(TOUCH_DROP_MIN_SLOP_PX);
    expect(touchDropSlopPx(38, 1)).toBeGreaterThan(touchSlopPx(38, 1));
  });

  it("stays within half a grid cell at zoom 1, so the closest planet still wins", () => {
    // Planets sit one 120 px cell apart; past half of that the next one is nearer anyway.
    expect(38 + touchDropSlopPx(38, 1)).toBeLessThan(120);
  });

  it("never shrinks below the press grace when zoomed far out", () => {
    expect(touchDropSlopPx(38, 0.12)).toBeGreaterThanOrEqual(touchSlopPx(38, 0.12));
  });
});

describe("quickAutomationThreshold", () => {
  const quick = (d: (typeof ATTACK)[keyof typeof ATTACK], lossPct: number) =>
    quickAutomationThreshold(d, relayThresholdRange(d.key, lossPct));

  it("sets a sun-to-sun relay at the range floor, not the probe-scale default", () => {
    // The drag readout used to quote 1,000 here while the release set the floor.
    expect(quick(ATTACK.sunSun, 0)).toBe(relayThresholdRange("sun->sun", 0)![0]);
    expect(quick(ATTACK.sunSun, 0)).toBeLessThan(QUICK_AUTOMATION_THRESHOLD);
  });

  it("raises a sun-to-sun relay to the crossing floor across a border", () => {
    expect(quick(ATTACK.sunSun, 50)).toBe(relayThresholdRange("sun->sun", 50)![0]);
  });

  it("banks the default for the other quick pairings, kept inside their range", () => {
    for (const d of [ATTACK.planetPlanet, ATTACK.planetSun, ATTACK.sunBlackHole]) {
      for (const loss of [0, 50, 90]) {
        const range = relayThresholdRange(d.key, loss);
        if (range === null) continue;
        expect(quick(d, loss)).toBe(Math.min(range[1], Math.max(range[0], QUICK_AUTOMATION_THRESHOLD)));
      }
    }
  });

  it("is null for an unreachable galaxy", () => {
    expect(quickAutomationThreshold(ATTACK.sunSun, null)).toBeNull();
  });

  it("is null for drops SPACE does not automate", () => {
    for (const d of [ATTACK.planetBase, ATTACK.planetComet, ATTACK.baseSun, ATTACK.baseBlackHole, ATTACK.baseGate]) {
      expect(quickAutomationThreshold(d, [1, 10_000])).toBeNull();
    }
  });
});

describe("liveSourcesOf", () => {
  it("finds whichever set holds something, bases included", () => {
    const none = new Set<bigint>();
    const some = new Set([4n]);
    expect(liveSourcesOf(none, none, none)).toBeNull();
    expect(liveSourcesOf(some, none, none)).toEqual({ kind: "planet", ids: some });
    expect(liveSourcesOf(none, some, none)).toEqual({ kind: "sun", ids: some });
    expect(liveSourcesOf(none, none, some)).toEqual({ kind: "base", ids: some });
  });
});

describe("belowFloorKey", () => {
  it("names what one arriving unit costs, or what the border leaves when nothing converts", () => {
    expect(belowFloorKey(ATTACK.sunBlackHole)).toBe("flash.belowMegaprobeFloor");
    expect(belowFloorKey(ATTACK.planetSun)).toBe("flash.belowSuperProbeFloor");
    expect(belowFloorKey(ATTACK.planetBase)).toBe("flash.belowSuperProbeFloor");
    expect(belowFloorKey(ATTACK.planetPlanet)).toBe("flash.belowBorderProbes");
    expect(belowFloorKey(ATTACK.planetComet)).toBe("flash.belowBorderProbes");
    expect(belowFloorKey(ATTACK.sunSun)).toBe("flash.belowBorderSuperProbes");
  });
});

describe("isEmptyDoubleClick", () => {
  const a = { t: 1000, x: 100, y: 100 };
  it("needs a previous click", () => {
    expect(isEmptyDoubleClick(null, a, false)).toBe(false);
  });
  it("accepts a quick second click close by", () => {
    expect(isEmptyDoubleClick(a, { t: 1000 + DOUBLE_CLICK_MS, x: 110, y: 105 }, false)).toBe(true);
  });
  it("rejects a slow second click", () => {
    expect(isEmptyDoubleClick(a, { t: 1001 + DOUBLE_CLICK_MS, x: 100, y: 100 }, false)).toBe(false);
  });
  it("rejects a second click far away", () => {
    expect(isEmptyDoubleClick(a, { t: 1100, x: 100 + DOUBLE_CLICK_SLOP_PX + 1, y: 100 }, false)).toBe(false);
  });
  it("gives a double tap the wider touch slop", () => {
    const b = { t: 1100, x: 100 + DOUBLE_CLICK_SLOP_PX + 1, y: 100 };
    expect(isEmptyDoubleClick(a, b, true)).toBe(true);
    expect(isEmptyDoubleClick(a, { ...b, x: 100 + DOUBLE_TAP_SLOP_PX + 1 }, true)).toBe(false);
  });
});
