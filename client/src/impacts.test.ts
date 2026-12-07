import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { PLANET_RADIUS, SUN_BODY_RADIUS_PX, hueToColor } from "./constants";
import {
  ARRIVAL_SLACK_MS,
  IMPACT_MS,
  IMPACT_SPARKS,
  MAX_IMPACTS,
  addImpact,
  impactProgress,
  impactReach,
  impactShape,
  impactSpark,
  isArrivalDelete,
  pruneImpacts,
  type Impact,
} from "./impacts";
import { ACCENT, withAlpha } from "./theme";

const impact = (start: number, ownerHex = "aa"): Impact => ({ x: 0, y: 0, r: 20, ownerHex, start });

describe("isArrivalDelete", () => {
  const arrival = 10_000;

  it("fires for a swarm the server removed at its arrival time", () => {
    expect(isArrivalDelete("Reducer", arrival, arrival)).toBe(true);
    expect(isArrivalDelete("Transaction", arrival, arrival + 50)).toBe(true);
  });

  it("does not fire when the row only left the subscription window", () => {
    // Panning and zooming re-subscribe, which deletes rows for swarms still in flight.
    // Flashing a landing for each of those is the failure this guards against.
    expect(isArrivalDelete("UnsubscribeApplied", arrival, arrival)).toBe(false);
    expect(isArrivalDelete("SubscribeApplied", arrival, arrival)).toBe(false);
    expect(isArrivalDelete("Error", arrival, arrival)).toBe(false);
  });

  it("does not fire for a swarm removed while still in flight", () => {
    // A galaxy collapse deletes in-flight swarms by reducer. They never landed.
    expect(isArrivalDelete("Reducer", arrival, arrival - 5_000)).toBe(false);
  });

  it("tolerates a client clock behind the server, up to the slack", () => {
    expect(isArrivalDelete("Reducer", arrival, arrival - ARRIVAL_SLACK_MS)).toBe(true);
    expect(isArrivalDelete("Reducer", arrival, arrival - ARRIVAL_SLACK_MS - 1)).toBe(false);
  });
});

describe("the impact list stays bounded", () => {
  it("keeps the newest MAX_IMPACTS when a battle lands more at once", () => {
    const list: Impact[] = [];
    for (let i = 0; i < MAX_IMPACTS + 40; i++) addImpact(list, impact(i, `owner${i}`));
    expect(list.length).toBe(MAX_IMPACTS);
    // The oldest are the ones dropped, so what is on screen is what just landed.
    expect(list[list.length - 1].ownerHex).toBe(`owner${MAX_IMPACTS + 39}`);
    expect(list.some((i) => i.ownerHex === "owner0")).toBe(false);
  });

  it("drops impacts once they have played out", () => {
    const list = [impact(0), impact(500), impact(1_000)];
    pruneImpacts(list, 1_000);
    expect(list.map((i) => i.start)).toEqual([500, 1_000]);
    pruneImpacts(list, 5_000);
    expect(list).toEqual([]);
  });
});

describe("the shape stays inside sane bounds", () => {
  const r = 24;

  it("clamps progress to 0..1", () => {
    expect(impactProgress(impact(1_000), 500)).toBe(0);
    expect(impactProgress(impact(1_000), 1_000 + IMPACT_MS * 2)).toBe(1);
  });

  it("expands monotonically and never inverts", () => {
    let prevRing = -1;
    let prevFlare = -1;
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const s = impactShape(r, Math.min(1, t));
      expect(s.ringR).toBeGreaterThanOrEqual(prevRing);
      expect(s.flareR).toBeGreaterThanOrEqual(prevFlare);
      prevRing = s.ringR;
      prevFlare = s.flareR;
      // A negative line width throws in canvas; a >1 alpha silently clamps and looks
      // wrong on the way out.
      expect(s.ringWidth).toBeGreaterThan(0);
      for (const alpha of [s.ringAlpha, s.innerAlpha, s.flareInner, s.flareMid]) {
        expect(alpha).toBeGreaterThanOrEqual(0);
        expect(alpha).toBeLessThanOrEqual(1);
      }
    }
  });

  it("starts at the body edge and fades as it leaves", () => {
    const start = impactShape(r, 0);
    const end = impactShape(r, 1);
    expect(start.ringR).toBeCloseTo(r * 1.05);
    expect(end.ringR).toBeCloseTo(r * 3.15);
    expect(end.ringAlpha).toBeLessThan(start.ringAlpha);
    expect(end.innerAlpha).toBe(0);
  });

  it("scales with the body it landed on", () => {
    // A planet and a sun get the same shape at different sizes, which is what keeps a sun
    // landing from looking like a planet landing. Both radii are the drawn ones.
    expect(
      impactShape(SUN_BODY_RADIUS_PX, 0.5).ringR / impactShape(PLANET_RADIUS, 0.5).ringR,
    ).toBeCloseTo(SUN_BODY_RADIUS_PX / PLANET_RADIUS);
  });
});

describe("sparks", () => {
  it("throws every spark outward, inside the culling reach", () => {
    for (let t = 0; t <= 1; t += 0.1) {
      for (let i = 0; i < IMPACT_SPARKS; i++) {
        const s = impactSpark(100, -50, 20, t, i);
        // The spark's own radius counts: culling on the centres would clip the
        // outermost ones at the edge of the viewport.
        const d = Math.hypot(s.x - 100, s.y + 50) + s.radius;
        expect(d).toBeGreaterThan(0);
        expect(d).toBeLessThanOrEqual(impactReach(20));
        expect(s.alpha).toBeGreaterThanOrEqual(0);
        expect(s.alpha).toBeLessThanOrEqual(1);
        expect(s.radius).toBeGreaterThan(0);
      }
    }
  });

  it("is deterministic and spread around the body", () => {
    const a = impactSpark(0, 0, 20, 0.5, 3);
    const b = impactSpark(0, 0, 20, 0.5, 3);
    expect(a).toEqual(b);

    // Not all bunched on one side: the sparks should cover every quadrant.
    const quadrants = new Set<string>();
    for (let i = 0; i < IMPACT_SPARKS; i++) {
      const s = impactSpark(0, 0, 20, 0.5, i);
      quadrants.add(`${s.x >= 0}${s.y >= 0}`);
    }
    expect(quadrants.size).toBe(4);
  });
});

describe("the flare gradient's colours", () => {
  it("takes an alpha out of both colour forms the game uses", () => {
    // Player colours are hsl() from hueToColor, the fixed ones are #rrggbb. A stop the
    // canvas cannot parse is ignored silently, which shows up as a missing flare.
    expect(withAlpha(hueToColor(190, "default"), 0.5)).toBe("hsla(190, 80%, 60%, 0.5)");
    expect(withAlpha(ACCENT, 0.25)).toBe("rgba(89, 212, 236, 0.25)");
    expect(withAlpha("rgb(1,2,3)", 0.5)).toBe("rgb(1,2,3)");
  });
});

describe("the game and the promo scenes agree", () => {
  // public/scene.js drives the landing page's canvases with its own copy of this
  // animation (it is a plain browser asset and cannot import this module). The point of
  // the feature is that the game shows what the landing page shows, so the two numbers
  // most likely to drift are checked against that file directly.
  const scene = readFileSync(
    resolve(dirname(fileURLToPath(import.meta.url)), "../public/scene.js"),
    "utf-8",
  );

  it("plays for the same length of time", () => {
    const seconds = Number(/var IMPACT_TIME = ([\d.]+);/.exec(scene)?.[1]);
    expect(seconds, "scene.js no longer declares IMPACT_TIME").toBeGreaterThan(0);
    expect(seconds * 1000).toBe(IMPACT_MS);
  });

  it("throws the same number of sparks", () => {
    // The spark loop in drawImpactFront.
    expect(scene).toContain(`for (var i = 0; i < ${IMPACT_SPARKS}; i++) {`);
  });
});
