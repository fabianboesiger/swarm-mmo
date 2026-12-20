// Which body the map marks for the quest a player is on.
//
// Pure, so the choice is unit-tested without a canvas: GameCanvas hands it what it has in
// its caches and draws whatever comes back.
import {
  QUEST_CONQUER_PLANET,
  QUEST_CONQUER_RIM,
  QUEST_CONQUER_SUN,
  QUEST_EXPAND,
  QUEST_GATHER,
  QUEST_TAKE_RIM,
} from "./constants";

export interface GuideBody {
  kind: "planet" | "sun";
  id: bigint;
  /** Grid coordinates. */
  x: number;
  y: number;
  /** "mine" covers only the player's own bodies, not a clanmate's. */
  owner: "mine" | "neutral" | "other";
  probes: number;
}

export interface GuideTarget {
  target: GuideBody;
  /** Where to send from, when the quest has an obvious one. */
  source?: GuideBody;
}

function dist2(a: GuideBody, b: GuideBody): number {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

/** The body of `kind` nearest to any of `mine` that satisfies `keep`; ties go to the weaker. */
function nearestTo(
  mine: GuideBody[],
  bodies: GuideBody[],
  kind: GuideBody["kind"],
  keep: (b: GuideBody) => boolean,
): GuideBody | undefined {
  let best: { body: GuideBody; d: number } | undefined;
  for (const body of bodies) {
    if (body.kind !== kind || !keep(body)) continue;
    let d = Infinity;
    for (const own of mine) d = Math.min(d, dist2(own, body));
    if (!best || d < best.d || (d === best.d && body.probes < best.body.probes)) {
      best = { body, d };
    }
  }
  return best?.body;
}

/**
 * The body to mark for quest `kind`, or nothing.
 *
 * - The planet-count quests (Conquer, Take the Rim, Expand, Conquer the Rim): the neutral
 *   planet nearest the player's planets, sent to from the player's planet nearest it, so a
 *   new player is shown which planet is theirs.
 * - Gather: a planet nearest a neutral, fed from a stocked planet farther from neutrals.
 * - Sun: the sun nearest the player's planets that is not theirs, a neutral one first.
 * - Send from Many, Research and Upgrade: nothing. The first is a selection rather than a
 *   body, the second is in the Tech panel, and a planet that can afford an upgrade pulses.
 *
 * `bodies` is whatever the caller has loaded, which is the area around the camera; a
 * target outside it is simply not marked.
 */
export function questTarget(kind: number | undefined, bodies: GuideBody[]): GuideTarget | null {
  const mine = bodies.filter((b) => b.owner === "mine" && b.kind === "planet");
  if (mine.length === 0) return null;
  switch (kind) {
    case QUEST_CONQUER_PLANET:
    case QUEST_TAKE_RIM:
    case QUEST_EXPAND:
    case QUEST_CONQUER_RIM: {
      const target = nearestTo(mine, bodies, "planet", (b) => b.owner === "neutral");
      if (!target) return null;
      const source = nearestTo([target], mine, "planet", () => true);
      return { target, source };
    }
    case QUEST_GATHER: {
      if (mine.length < 2) return null;
      const neutral = nearestTo(mine, bodies, "planet", (b) => b.owner === "neutral");
      if (!neutral) return null;
      const target = nearestTo([neutral], mine, "planet", () => true)!;
      const neutrals = bodies.filter((b) => b.kind === "planet" && b.owner === "neutral");
      const distanceToFront = (p: GuideBody) => Math.min(...neutrals.map((n) => dist2(p, n)));
      const frontierDistance = distanceToFront(target);
      const source = nearestTo([target], mine, "planet", (p) =>
        p.id !== target.id && p.probes > 0 && distanceToFront(p) > frontierDistance);
      if (!source) return null;
      return { target, source };
    }
    case QUEST_CONQUER_SUN: {
      const target =
        nearestTo(mine, bodies, "sun", (b) => b.owner === "neutral") ??
        nearestTo(mine, bodies, "sun", (b) => b.owner === "other");
      return target ? { target } : null;
    }
    default:
      return null;
  }
}

export interface ViewBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * Where to draw the arrow that points at an off-screen quest target: the point where the
 * line from the view's centre to the target leaves the view, pulled in by `inset`, and the
 * angle from that point towards the target. Null when the target is already in view, where
 * the ring marks it instead.
 *
 * All values in one coordinate space (the caller passes world units). On a phone a target
 * a few cells sideways is off-screen at the default zoom, and without this the quest card
 * names a planet the player cannot see.
 */
export function edgeArrow(
  view: ViewBounds,
  target: { x: number; y: number },
  /** Kept clear of the screen edges, in world units: `side` for left and right, `bottom`
   *  for the bottom, and `top` (default `side`) for the top, where the HUD is. */
  inset: { side: number; bottom: number; top?: number },
): { x: number; y: number; angle: number } | null {
  if (target.x >= view.left && target.x <= view.right && target.y >= view.top && target.y <= view.bottom) {
    return null;
  }
  const cx = (view.left + view.right) / 2;
  const cy = (view.top + view.bottom) / 2;
  const dx = target.x - cx;
  const dy = target.y - cy;
  const halfW = Math.max(0, (view.right - view.left) / 2 - inset.side);
  const halfUp = Math.max(0, (view.bottom - view.top) / 2 - (inset.top ?? inset.side));
  const halfDown = Math.max(0, (view.bottom - view.top) / 2 - inset.bottom);
  // Scale the direction until it touches the inset box on whichever side comes first.
  const sx = dx === 0 ? Infinity : halfW / Math.abs(dx);
  const sy = dy === 0 ? Infinity : (dy > 0 ? halfDown : halfUp) / Math.abs(dy);
  const s = Math.min(sx, sy);
  return { x: cx + dx * s, y: cy + dy * s, angle: Math.atan2(dy, dx) };
}

/**
 * A camera (centre and zoom, world units) that shows both `a` and `b`, for a screen whose
 * bottom `bottomReserve` pixels are covered (the quest card on a phone). Zoom stays within
 * [minZoom, maxZoom]: never further in than the default, and never so far out that a drag
 * stops launching. Used once, at spawn, so the first quest's target is on screen.
 */
export function fitView(
  a: { x: number; y: number },
  b: { x: number; y: number },
  /** `topReserve` and `bottomReserve` are the px the HUD covers at the top and bottom. */
  screen: { width: number; height: number; bottomReserve: number; topReserve?: number },
  padPx: number,
  minZoom: number,
  maxZoom: number,
): { x: number; y: number; zoom: number } {
  const topReserve = screen.topReserve ?? 0;
  const usableH = Math.max(1, screen.height - screen.bottomReserve - topReserve);
  const spanX = Math.abs(a.x - b.x);
  const spanY = Math.abs(a.y - b.y);
  const zx = spanX > 0 ? Math.max(1, screen.width - 2 * padPx) / spanX : Infinity;
  const zy = spanY > 0 ? Math.max(1, usableH - 2 * padPx) / spanY : Infinity;
  const zoom = Math.min(maxZoom, Math.max(minZoom, Math.min(zx, zy)));
  // The camera centre is the screen centre; move the pair into the middle of the uncovered
  // band between the two reserves.
  const lift = (screen.height / 2 - (topReserve + usableH / 2)) / zoom;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + lift, zoom };
}
