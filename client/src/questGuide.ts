// Which body the map marks for the quest a player is on.
//
// Pure, so the choice is unit-tested without a canvas: GameCanvas hands it what it has in
// its caches and draws whatever comes back.
import {
  QUEST_CONQUER_PLANET,
  QUEST_CONQUER_SUN,
  QUEST_EXPAND,
  QUEST_GATHER,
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
 * - Conquer and Expand: the neutral planet nearest the player's planets.
 * - Gather: the player's strongest planet, fed from their second strongest.
 * - Sun: the sun nearest the player's planets that is not theirs, a neutral one first.
 * - Upgrade: nothing. A planet that can afford an upgrade already pulses.
 *
 * `bodies` is whatever the caller has loaded, which is the area around the camera; a
 * target outside it is simply not marked.
 */
export function questTarget(kind: number | undefined, bodies: GuideBody[]): GuideTarget | null {
  const mine = bodies.filter((b) => b.owner === "mine" && b.kind === "planet");
  if (mine.length === 0) return null;
  switch (kind) {
    case QUEST_CONQUER_PLANET:
    case QUEST_EXPAND: {
      const target = nearestTo(mine, bodies, "planet", (b) => b.owner === "neutral");
      return target ? { target } : null;
    }
    case QUEST_GATHER: {
      if (mine.length < 2) return null;
      const [target, source] = [...mine].sort((a, b) => b.probes - a.probes);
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
