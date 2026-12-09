// Arrivals: what a swarm does when it lands on a planet, a sun, a base or a black hole.
// A hit sends one ring outward in the attacker's colour, a reinforcement draws one ring in,
// and either way the change floats up as a number. The geometry lives in render/effects.ts,
// which the landing scenes use too.
//
// Pure, so the parts that are easy to get wrong — deciding that a swarm row actually
// arrived rather than scrolling out of the subscription, and keeping the animation
// bounded — are unit-testable without a canvas. GameCanvas owns the drawing.

/** One arrival being animated. */
export interface Impact {
  /** Centre in world pixels: the body the swarm landed on. */
  x: number;
  y: number;
  /** That body's radius in world pixels. The whole shape is scaled off it. */
  r: number;
  /** The sender, so the colour is resolved at draw time and follows a recolour. */
  ownerHex: string;
  /** Date.now() when it started. */
  start: number;
  /** Whether the sender was on the target's side when the swarm landed, read off the
   *  target's owner after the landing. A capture also reads as friendly then, which is why
   *  the hit-or-reinforce decision waits for the draw (see `impactKind`). */
  friendly: boolean;
  /** The number that floats up: the swarm's count as its pill showed it. */
  amount: number;
  /** Direction the swarm came from, radians, so a capture sweeps from that side. */
  fromAngle: number;
}

export type ImpactKind = "hit" | "reinforce";

/** How long an arrival stays listed: the floating number is the longest part of it. */
export const IMPACT_MS = 1300;

/**
 * Most arrivals on screen at once. A galaxy-wide exchange can land hundreds of swarms in
 * one server tick; past a couple of dozen rings and numbers overlap into noise anyway.
 */
export const MAX_IMPACTS = 24;

/**
 * How far before its arrival timestamp a vanished swarm still counts as arrived.
 *
 * `isArrivalDelete` is called with `serverNow()` (see `serverClock.ts`), not `Date.now()`,
 * so this no longer covers clock skew between the browser and the module host. What is
 * left is delivery and frame jitter: the row-delete message and the render loop that reads
 * it do not land in the same instant `serverNow()` crosses the arrival time. Kept small:
 * the wider this is, the more swarms that merely scrolled out of view during a pan would
 * flash as if they had landed.
 */
export const ARRIVAL_SLACK_MS = 400;

/**
 * Why a row left the client cache, from `ctx.event.tag`. "Reducer" and "Transaction"
 * are the server changing the world; the Subscribe/Unsubscribe variants are the
 * viewport window moving, which deletes rows for swarms that are still in flight.
 */
export type DeleteCause = "Reducer" | "Transaction" | "SubscribeApplied" | "UnsubscribeApplied" | "Error";

/**
 * Did this swarm land, or did its row just leave the client?
 *
 * Both halves are load-bearing. Without the cause, panning the camera flashes every
 * swarm that scrolls out of the window. Without the arrival time, a galaxy collapse
 * (which deletes in-flight swarms by reducer) flashes a landing for every swarm that
 * was still on its way.
 */
export function isArrivalDelete(cause: string, arrivalMs: number, now: number): boolean {
  if (cause !== "Reducer" && cause !== "Transaction") return false;
  return now >= arrivalMs - ARRIVAL_SLACK_MS;
}

/** Add a shockwave, dropping the oldest when the list is full. */
export function addImpact(list: Impact[], impact: Impact): void {
  if (list.length >= MAX_IMPACTS) list.splice(0, list.length - MAX_IMPACTS + 1);
  list.push(impact);
}

/** Drop finished shockwaves. Called every frame, including while zoomed out. */
export function pruneImpacts(list: Impact[], now: number): void {
  for (let i = list.length - 1; i >= 0; i--) {
    if (now - list[i].start >= IMPACT_MS) list.splice(i, 1);
  }
}

/** Progress through the animation, 0 at the landing and 1 when it is over. */
export function impactProgress(impact: Impact, now: number): number {
  return Math.min(1, Math.max(0, (now - impact.start) / IMPACT_MS));
}

/**
 * How far from the centre an arrival reaches, for viewport culling: the floating number
 * drifts up and right of the body, past the ring.
 */
export function impactReach(r: number): number {
  return r * 3;
}

/**
 * Hit or reinforcement. A swarm joining its own side's garrison is a reinforcement; one
 * landing on anyone else's body is a hit, and a hit that takes the body still is one (the
 * capture sweep is drawn separately, from the owner change).
 */
export function impactKind(senderFriendlyToTarget: boolean, captured: boolean): ImpactKind {
  return senderFriendlyToTarget && !captured ? "reinforce" : "hit";
}
