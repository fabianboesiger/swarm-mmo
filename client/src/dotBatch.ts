// Batched dot particles.
//
// Every cosmetic style (animations.ts) and the impact sparks scatter dozens of dots, each at
// its own opacity. Drawn one at a time that is a `globalAlpha` write, a `beginPath` and a
// `fill` per dot. Quantising opacity and collecting each level into one path turns that
// into at most ALPHA_STEPS draw calls per batch, whatever the dot count, built on the
// context's own path so a batch allocates nothing. Same trade and the
// same step count as the map's own square and halo batches; a sixteenth of an alpha step is
// not distinguishable on a dot this size.
//
// Producers write into a `DotSink` and never touch the context, so they stay pure functions
// of their inputs and a particle effect (particleEffects.ts) can draw the same dots twice,
// once as a glow and once crisp, without generating them twice.

/** The most fills (or alpha levels) one batch issues. */
export const ALPHA_STEPS = 16;

/** Receives the dots a style or effect produces. */
export interface DotSink {
  dot(x: number, y: number, r: number, alpha: number): void;
}

/** Quantise an opacity to a bucket in 1..ALPHA_STEPS. */
function alphaStep(alpha: number): number {
  return Math.max(1, Math.min(ALPHA_STEPS, Math.round(alpha * ALPHA_STEPS)));
}

/**
 * A reusable list of dots. `clear` resets it without freeing the arrays, so one batch can be
 * refilled every frame for every body without allocating.
 */
export class DotBatch implements DotSink {
  private xs: number[] = [];
  private ys: number[] = [];
  private rs: number[] = [];
  private alphas: number[] = [];
  private n = 0;
  // Scratch for `bucket`: each dot's opacity level, the dot indices sorted by level, and the
  // first index of each level in that order (two spare slots so `starts[q + 1]` is its end).
  private levels: number[] = [];
  private order: number[] = [];
  private starts = new Array<number>(ALPHA_STEPS + 2).fill(0);
  private cursor = new Array<number>(ALPHA_STEPS + 1).fill(0);

  get length(): number {
    return this.n;
  }

  clear(): void {
    this.n = 0;
  }

  dot(x: number, y: number, r: number, alpha: number): void {
    const i = this.n++;
    this.xs[i] = x;
    this.ys[i] = y;
    this.rs[i] = r;
    this.alphas[i] = alpha;
  }

  /** Visit every dot collected so far. */
  forEach(fn: (x: number, y: number, r: number, alpha: number) => void): void {
    for (let i = 0; i < this.n; i++) fn(this.xs[i], this.ys[i], this.rs[i], this.alphas[i]);
  }

  /**
   * Group the dots by quantised opacity (scaled by `alphaScale`) with a counting sort into
   * reused arrays: afterwards `order[starts[q]..starts[q + 1])` holds the indices of the dots
   * at level q. One pass, no allocation, so a frame with hundreds of batches makes no garbage.
   */
  private bucket(alphaScale: number): void {
    const counts = this.starts;
    counts.fill(0);
    for (let i = 0; i < this.n; i++) {
      const q = alphaStep(this.alphas[i] * alphaScale);
      this.levels[i] = q;
      counts[q + 1]++;
    }
    for (let q = 1; q <= ALPHA_STEPS + 1; q++) counts[q] += counts[q - 1];
    const next = this.cursor;
    for (let q = 0; q <= ALPHA_STEPS; q++) next[q] = counts[q];
    for (let i = 0; i < this.n; i++) this.order[next[this.levels[i]]++] = i;
  }

  /**
   * Fill every dot in `color`, one `fill` per opacity level. `alphaScale` dims the whole
   * batch, which is how a trail fades its earlier copies without a new colour string.
   * Leaves the context at full opacity.
   */
  fill(ctx: CanvasRenderingContext2D, color: string, alphaScale = 1): void {
    if (this.n === 0) return;
    this.bucket(alphaScale);
    ctx.fillStyle = color;
    for (let q = 1; q <= ALPHA_STEPS; q++) {
      const end = this.starts[q + 1];
      let k = this.starts[q];
      if (k === end) continue;
      ctx.beginPath();
      for (; k < end; k++) {
        const i = this.order[k];
        const x = this.xs[i];
        const y = this.ys[i];
        const r = this.rs[i];
        // `arc` continues the current subpath, so circles appended back to back would be
        // strung together by a straight line. Moving to the start of each one first is what
        // keeps them separate.
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, Math.PI * 2);
      }
      ctx.globalAlpha = q / ALPHA_STEPS;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Stamp `sprite` centred on every dot, sized `radius(r)`, at the dot's own opacity times
   * `alphaScale` (clamped to 1). Opacity is quantised like `fill`, so a batch writes
   * `globalAlpha` at most ALPHA_STEPS times however many dots it holds. The caller sets the
   * composite mode. Leaves the context at full opacity.
   */
  stamp(
    ctx: CanvasRenderingContext2D,
    sprite: CanvasImageSource,
    radius: (r: number) => number,
    alphaScale: number,
  ): void {
    if (this.n === 0) return;
    this.bucket(1);
    for (let q = 1; q <= ALPHA_STEPS; q++) {
      const end = this.starts[q + 1];
      let k = this.starts[q];
      if (k === end) continue;
      ctx.globalAlpha = Math.min(1, (q / ALPHA_STEPS) * alphaScale);
      for (; k < end; k++) {
        const i = this.order[k];
        const R = radius(this.rs[i]);
        ctx.drawImage(sprite, this.xs[i] - R, this.ys[i] - R, R * 2, R * 2);
      }
    }
    ctx.globalAlpha = 1;
  }
}
