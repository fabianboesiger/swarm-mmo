import { beforeAll, describe, expect, it } from "vitest";
import { ANIMATIONS, EVENT_HORIZON_FLARE_FROM, EVENT_HORIZON_JETS_FROM, skinPrice } from "./animations";
import { ALPHA_STEPS, DotBatch } from "./dotBatch";
import { ANIMATION_COUNT, SKIN_PRICE_CREDITS } from "./balance.generated";

/**
 * A `Path2D` that records nothing. The styles only ever build paths and hand them to the
 * context, so the geometry does not have to be real for a draw-call count to be.
 */
class FakePath {
  moveTo(): void {}
  lineTo(): void {}
  arc(): void {}
}

beforeAll(() => {
  (globalThis as Record<string, unknown>).Path2D = FakePath;
});

/** A context that counts the calls that actually cost something, and draws nothing. */
function countingCtx() {
  const counts = { fill: 0, stroke: 0 };
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    globalAlpha: 1,
    lineWidth: 1,
    fill: () => { counts.fill++; },
    stroke: () => { counts.stroke++; },
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, counts };
}

/** Emit a style's dots into a batch and fill it once, the way an effect-less cosmetic draws. */
function drawn(emit: (sink: DotBatch) => void) {
  const { ctx, counts } = countingCtx();
  const batch = new DotBatch();
  emit(batch);
  batch.fill(ctx, "#0ff");
  return { ctx, counts };
}

function bodyCalls(id: number, count: number) {
  return drawn((s) => ANIMATIONS.find((a) => a.id === id)!.drawBody?.(s, 120, 120, 16, count, 12345)).counts;
}

function transitCalls(id: number, count: number) {
  return drawn((s) => ANIMATIONS.find((a) => a.id === id)!.drawTransit?.(s, 120, 120, count, 12345, true, 0.7)).counts;
}

const DRAWING = ANIMATIONS.filter((a) => a.drawBody || a.drawTransit).map((a) => [a.label, a.id] as const);

/** The most fills one batched pass can issue. */
const MAX_FILLS = ALPHA_STEPS;
/** Every style is dots; a stroke would mean a style bypassed the batch. */
const MAX_STROKES = 0;

/**
 * The property that keeps the cosmetic layer affordable: a style's cost is set by how many
 * opacity levels it uses, not by how many particles it draws. A large empire renders one
 * of these per owned body per frame, and the LOD gate in GameCanvas is sized on the
 * assumption that each is a handful of draw calls rather than one per particle.
 *
 * The caps are what a batched pass can reach; drawing per particle would exceed them
 * (60 fills for a firefly body, 44 for a V-formation), which is what makes this a
 * regression test rather than a restatement of the code.
 */
describe("cosmetic skins batch their particles", () => {
  it.each(DRAWING)("%s draws a bounded number of times on a body", (_label, id) => {
    const counts = bodyCalls(id, 20_000);
    expect(counts.fill).toBeLessThanOrEqual(MAX_FILLS);
    expect(counts.stroke).toBeLessThanOrEqual(MAX_STROKES);
  });

  it.each(DRAWING)("%s draws a bounded number of times on a swarm head", (_label, id) => {
    const counts = transitCalls(id, 20_000);
    expect(counts.fill).toBeLessThanOrEqual(MAX_FILLS);
    expect(counts.stroke).toBeLessThanOrEqual(MAX_STROKES);
  });

  it.each(DRAWING)("%s costs no more at 20k probes than the cap allows", (_label, id) => {
    // Particle counts are capped, so past saturation more probes must not cost more draws.
    expect(bodyCalls(id, 2_000_000)).toEqual(bodyCalls(id, 20_000));
  });

  it("leaves the context at full opacity", () => {
    for (const [, id] of DRAWING) {
      const { ctx } = drawn((s) => ANIMATIONS.find((a) => a.id === id)!.drawBody?.(s, 120, 120, 16, 500, 1234));
      expect(ctx.globalAlpha, `style ${id} left globalAlpha changed`).toBe(1);
    }
  });
});

/**
 * The registry is the client half of a contract with the server: `buy_skin` and
 * `set_animation` accept an id below `ANIMATION_COUNT` and charge `skin_price_credits`,
 * both of which are generated from shared/balance.json and know nothing about this file.
 * Adding a style without its price entry is the failure that would not show up anywhere
 * else: `skinPrice` would read `undefined`, the panel would offer it for 0, and the buy
 * would then be charged the server's fallback price.
 */
describe("the skin registry matches what the server will sell", () => {
  it("has one entry per animation the server accepts", () => {
    expect(ANIMATIONS.length).toBe(ANIMATION_COUNT);
    expect(ANIMATIONS.map((a) => a.id)).toEqual(ANIMATIONS.map((_, i) => i));
  });

  it("prices every buyable skin at the shared constant", () => {
    for (const a of ANIMATIONS.slice(1)) {
      expect(skinPrice(a.id), `skin ${a.id} (${a.label}) has no price`).toBeGreaterThan(0);
      expect(skinPrice(a.id), `skin ${a.id} (${a.label}) is priced off the shared constant`).toBe(
        SKIN_PRICE_CREDITS[a.id],
      );
    }
  });

  it("leaves id 0 free", () => {
    expect(skinPrice(0)).toBe(0);
  });
});

/**
 * Event Horizon adds layers as a stack grows: the disk alone, then the jets, then the flare
 * ring. Counting dots at a moment the ring is out (the release is 90% into a 6 s cycle) shows
 * each threshold switching its layer on, which is the part a player pays to see.
 */
describe("Event Horizon grows with the stack", () => {
  const RING_OUT_AT = 6000 * 0.9 + 500;
  function bodyDots(count: number): number {
    const b = new DotBatch();
    ANIMATIONS.find((a) => a.label === "Event Horizon")!.drawBody!(b, 0, 0, 38, count, RING_OUT_AT);
    return b.length;
  }

  it("adds the jets at their threshold", () => {
    const below = bodyDots(EVENT_HORIZON_JETS_FROM - 1);
    const at = bodyDots(EVENT_HORIZON_JETS_FROM);
    expect(at - below).toBeGreaterThanOrEqual(12);
  });

  it("adds the flare ring at its threshold", () => {
    const below = bodyDots(EVENT_HORIZON_FLARE_FROM - 1);
    const at = bodyDots(EVENT_HORIZON_FLARE_FROM);
    expect(at - below).toBeGreaterThanOrEqual(36);
  });

  it("is the most expensive skin", () => {
    const eh = ANIMATIONS.find((a) => a.label === "Event Horizon")!;
    for (const a of ANIMATIONS) if (a !== eh) expect(skinPrice(eh.id)).toBeGreaterThan(skinPrice(a.id));
  });
});
