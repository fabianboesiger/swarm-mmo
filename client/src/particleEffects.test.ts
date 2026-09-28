import { beforeAll, describe, expect, it } from "vitest";
import { ANIMATIONS } from "./animations";
import { ALPHA_STEPS, DotBatch } from "./dotBatch";
import {
  COSMETIC_BODY_REACH,
  COSMETIC_TRANSIT_REACH,
  PARTICLE_EFFECTS,
  type EmitDots,
  glowRadius,
  withParticleEffect,
} from "./particleEffects";

class FakePath {
  moveTo(): void {}
  arc(): void {}
}

/** Just enough of a canvas for the glow sprite to be built against. */
function fakeCanvas() {
  return {
    width: 0,
    height: 0,
    getContext: () => ({
      fillStyle: "",
      createRadialGradient: () => ({ addColorStop: () => {} }),
      fillRect: () => {},
    }),
  };
}

beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.Path2D = FakePath;
  g.document = { createElement: () => fakeCanvas() };
});

/**
 * A context that records what each draw call ran under. `shadowBlur` is sampled at every
 * fill and stamp, since a blurred draw is the cost this suite exists to keep out.
 */
function recordingCtx() {
  const counts = { fill: 0, drawImage: 0, blurred: 0, alphaWrites: 0 };
  const stack: { op: string; blur: number }[] = [];
  let alpha = 1;
  const ctx = {
    fillStyle: "",
    shadowBlur: 0,
    shadowColor: "",
    globalCompositeOperation: "source-over",
    get globalAlpha() { return alpha; },
    set globalAlpha(v: number) { alpha = v; counts.alphaWrites++; },
    save() { stack.push({ op: this.globalCompositeOperation, blur: this.shadowBlur }); },
    restore() {
      const s = stack.pop()!;
      this.globalCompositeOperation = s.op;
      this.shadowBlur = s.blur;
    },
    fill() { counts.fill++; if (this.shadowBlur > 0) counts.blurred++; },
    drawImage() { counts.drawImage++; if (this.shadowBlur > 0) counts.blurred++; },
  };
  return { ctx, counts };
}

const STYLES = ANIMATIONS.filter((a) => a.drawBody && a.drawTransit);
const CASES = STYLES.flatMap((a) =>
  PARTICLE_EFFECTS.flatMap((e) => [
    [a.label, e.label, "body", a.id, e.id] as const,
    [a.label, e.label, "swarm", a.id, e.id] as const,
  ]),
);

function run(styleId: number, effectId: number, on: "body" | "swarm") {
  const { ctx, counts } = recordingCtx();
  const a = ANIMATIONS[styleId];
  const dots = new DotBatch();
  const emit: EmitDots = on === "body"
    ? (s, t) => a.drawBody!(s, 120, 120, 16, 20_000, t)
    : (s, t) => a.drawTransit!(s, 120, 120, 20_000, t, true, 0.7);
  emit(dots, 12345);
  withParticleEffect(ctx as unknown as CanvasRenderingContext2D, effectId, "hsl(200, 80%, 60%)", 12345, emit);
  return { ctx, counts, dots: dots.length };
}

/**
 * The regression this guards against: Glow used to draw each style three times under a
 * 22 px `shadowBlur`, which made every opacity bucket of every glowing body a full blur of
 * its bounding box, thousands per frame on a busy map.
 */
describe("particle effects stay cheap", () => {
  it.each(CASES)("%s + %s on a %s draws nothing blurred", (_s, _e, on, styleId, effectId) => {
    expect(run(styleId, effectId, on).counts.blurred).toBe(0);
  });

  it.each(CASES)("%s + %s on a %s issues a bounded number of draws", (_s, effect, on, styleId, effectId) => {
    const { counts, dots } = run(styleId, effectId, on);
    if (effect === "Trail") {
      expect(counts.fill).toBeLessThanOrEqual(5 * ALPHA_STEPS);
      expect(counts.drawImage).toBe(0);
    } else if (effect === "Glow") {
      expect(counts.fill).toBeLessThanOrEqual(ALPHA_STEPS);
      expect(counts.drawImage).toBe(dots);
      // One opacity write per level for the halo and for the dots, plus a reset each.
      expect(counts.alphaWrites).toBeLessThanOrEqual(2 * (ALPHA_STEPS + 1));
    } else {
      expect(counts.fill).toBeLessThanOrEqual(ALPHA_STEPS);
      expect(counts.drawImage).toBe(0);
    }
  });

  it.each(CASES)("%s + %s on a %s hands back a clean context", (_s, _e, on, styleId, effectId) => {
    const { ctx } = run(styleId, effectId, on);
    expect(ctx.globalAlpha).toBe(1);
    expect(ctx.globalCompositeOperation).toBe("source-over");
  });

  it("refuses a colour it cannot fade, rather than stamping opaque squares", () => {
    const { ctx } = recordingCtx();
    expect(() =>
      withParticleEffect(ctx as unknown as CanvasRenderingContext2D, 1, "red", 0, (s) => s.dot(0, 0, 2, 1)),
    ).toThrow(/unsupported colour/);
  });
});

/**
 * GameCanvas culls a cosmetic on these reaches, so a style that drew past them would have
 * its particles pop in and out at the screen edge. Measured over probe counts, times,
 * headings and both swarm kinds, including the glow halo around each dot.
 */
describe("cosmetics stay inside their cull reach", () => {
  const COUNTS = [1, 40, 120, 500, 20_000];
  const TIMES = Array.from({ length: 400 }, (_, i) => i * 37.3);

  function farthest(emit: (s: DotBatch, t: number) => void, cx: number, cy: number): number {
    const b = new DotBatch();
    let max = 0;
    for (const t of TIMES) {
      b.clear();
      emit(b, t);
      b.forEach((x, y, r) => {
        max = Math.max(max, Math.hypot(x - cx, y - cy) + glowRadius(r));
      });
    }
    return max;
  }

  it.each(STYLES.map((a) => [a.label, a.id] as const))("%s on a body", (_l, id) => {
    const bodyR = 16;
    for (const count of COUNTS) {
      const reach = farthest((s, t) => ANIMATIONS[id].drawBody!(s, 0, 0, bodyR, count, t), 0, 0) - bodyR;
      expect(reach, `count ${count}`).toBeLessThanOrEqual(COSMETIC_BODY_REACH);
    }
  });

  it.each(STYLES.map((a) => [a.label, a.id] as const))("%s on a swarm head", (_l, id) => {
    for (const count of COUNTS) for (const isSuper of [false, true]) for (const angle of [0, 1, 2.5, -2]) {
      const reach = farthest((s, t) => ANIMATIONS[id].drawTransit!(s, 0, 0, count, t, isSuper, angle), 0, 0);
      expect(reach, `count ${count} super ${isSuper}`).toBeLessThanOrEqual(COSMETIC_TRANSIT_REACH);
    }
  });
});
