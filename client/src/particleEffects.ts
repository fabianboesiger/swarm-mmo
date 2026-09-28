import { PARTICLE_EFFECT_PRICE_CREDITS } from "./balance.generated";
import { withAlpha } from "./constants";
import { DotBatch, type DotSink } from "./dotBatch";

// Particle effect registry.
//
// Unlike an `Animation` (a whole particle pattern), a particle effect is a modifier layered
// on top of whichever style is equipped: it changes how the individual particles look or
// move, not the pattern they form. The UI selector (CosmeticsPanel) and the renderer
// (GameCanvas) both derive from `PARTICLE_EFFECTS`, and the server only validates the chosen
// id against the registry length (`PARTICLE_EFFECT_COUNT` in server/spacetimedb/src/lib.rs).
//
// To add a new effect: append one `{ id, label, price }` entry here (id = next index), bump
// `PARTICLE_EFFECT_COUNT` on the server, and add a case to `withParticleEffect` below.

export interface ParticleEffect {
  /** Matches the stored `Player.particleEffect` value (= index in `PARTICLE_EFFECTS`). */
  id: number;
  /** Shown in the particle effect selector. */
  label: string;
  /**
   * Credit price to buy this effect (must mirror server `particle_effect_price_credits`).
   * Omitted/0 for id 0 ("None"), which is free and never purchased.
   */
  price?: number;
}

export const PARTICLE_EFFECTS: ParticleEffect[] = [
  { id: 0, label: "None" },
  { id: 1, label: "Glow", price: PARTICLE_EFFECT_PRICE_CREDITS[1] },
  { id: 2, label: "Trail", price: PARTICLE_EFFECT_PRICE_CREDITS[2] },
];

/** Resolve a stored particle effect id to its registry entry, falling back to "None". */
export function getParticleEffect(id: number): ParticleEffect {
  return PARTICLE_EFFECTS[id] ?? PARTICLE_EFFECTS[0];
}

/** Credit price of a particle effect. 0 = free. */
export function particleEffectPrice(id: number): number {
  return getParticleEffect(id).price ?? 0;
}

// --- Applying an effect ----------------------------------------------------------------

/** A style's `drawBody`/`drawTransit`, bound to one entity: emits its dots at time `now`. */
export type EmitDots = (sink: DotSink, now: number) => void;

/**
 * Glow halo radius around a dot of radius `r`, in the same world units as the dot. Scales
 * with zoom like the particles themselves do.
 */
export function glowRadius(r: number): number {
  return r * 2 + 11;
}
/** Peak opacity of one dot's halo, before the dot's own opacity is applied. */
const GLOW_INTENSITY = 0.5;
/** Side of the cached halo sprite in pixels. Soft enough that upscaling does not show. */
const GLOW_SPRITE_PX = 64;
/** More distinct colours than this and the cache is dropped and rebuilt. */
const GLOW_SPRITE_CACHE_MAX = 64;
const TRAIL_STEPS = 4;
const TRAIL_STEP_MS = 60;
const TRAIL_ALPHA = 0.85;

/**
 * How far past a body's rim, and past a swarm head, a cosmetic can draw: the farthest dot
 * any style emits (at any probe count) plus its glow halo. GameCanvas culls cosmetics on
 * these, and particleEffects.test.ts checks every style stays inside them.
 */
export const COSMETIC_BODY_REACH = 64;
export const COSMETIC_TRANSIT_REACH = 58;

// Interior mutability, documented: one scratch batch reused by every call (the render loop
// is single-threaded and no call nests another), and a colour -> sprite cache. Neither is
// observable from outside; both exist so a frame with hundreds of cosmetic bodies allocates
// no arrays and builds each halo sprite once.
const scratch = new DotBatch();
const glowSprites = new Map<string, HTMLCanvasElement>();

/** A radial falloff from `color` to transparent, drawn once per colour and stamped per dot. */
function glowSprite(color: string): HTMLCanvasElement {
  let sprite = glowSprites.get(color);
  if (sprite) return sprite;
  // `withAlpha` hands back unknown formats unchanged, which would stamp an opaque square.
  if (withAlpha(color, 0) === color) throw new Error(`glow sprite: unsupported colour ${color}`);
  if (glowSprites.size >= GLOW_SPRITE_CACHE_MAX) glowSprites.clear();
  sprite = document.createElement("canvas");
  sprite.width = sprite.height = GLOW_SPRITE_PX;
  const g = sprite.getContext("2d");
  if (!g) throw new Error("glow sprite: 2d context unavailable");
  const h = GLOW_SPRITE_PX / 2;
  const grad = g.createRadialGradient(h, h, 0, h, h, h);
  // Roughly Gaussian, so overlapping halos blend into one glow instead of showing rings.
  grad.addColorStop(0, withAlpha(color, 1));
  grad.addColorStop(0.15, withAlpha(color, 0.6));
  grad.addColorStop(0.35, withAlpha(color, 0.25));
  grad.addColorStop(0.6, withAlpha(color, 0.08));
  grad.addColorStop(1, withAlpha(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, GLOW_SPRITE_PX, GLOW_SPRITE_PX);
  glowSprites.set(color, sprite);
  return sprite;
}

/**
 * Draw one entity's cosmetic: collect the dots `emit` produces and render them with the
 * given particle effect. Styles never know which effect is on (see animations.ts), so every
 * effect works on all of them.
 *
 * - None: one batched fill, at most ALPHA_STEPS fills.
 * - Glow: a cached soft sprite stamped under each dot with additive blending, then the dots
 *   on top, crisp at their own opacity. The dots are generated once. There is deliberately
 *   no `shadowBlur`: a blurred fill makes the browser blur the whole path's bounding box,
 *   and at 16 fills times several passes per body that was thousands of blurs per frame.
 * - Trail: the same style re-emitted at a few earlier instants, each batch dimmed.
 */
export function withParticleEffect(
  ctx: CanvasRenderingContext2D,
  effectId: number,
  color: string,
  now: number,
  emit: EmitDots,
): void {
  switch (effectId) {
    case 1: { // Glow
      scratch.clear();
      emit(scratch, now);
      if (scratch.length === 0) return;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      scratch.stamp(ctx, glowSprite(color), glowRadius, GLOW_INTENSITY);
      ctx.restore();
      scratch.fill(ctx, color);
      break;
    }
    case 2: { // Trail
      for (let i = TRAIL_STEPS; i >= 0; i--) {
        scratch.clear();
        emit(scratch, now - i * TRAIL_STEP_MS);
        scratch.fill(ctx, color, i === 0 ? 1 : TRAIL_ALPHA * (1 - i / (TRAIL_STEPS + 1)));
      }
      break;
    }
    default:
      scratch.clear();
      emit(scratch, now);
      scratch.fill(ctx, color);
  }
}
