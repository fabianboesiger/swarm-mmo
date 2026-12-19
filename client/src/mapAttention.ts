// What on the map needs you: bodies of yours or your clan's that a hostile swarm is about to
// hit, and planets of yours that have nothing to do. These replace the Strategic and
// Logistics map modes: instead of a mode that makes them blink, the map always marks them
// and two counters in the corner step the camera through each list.
//
// Pure, so the rules are unit-tested (mapAttention.test.ts); GameCanvas feeds it rows.
import { MAX_LEVEL } from "./constants";
import type { BodyKind } from "./targeting";

/**
 * A planet of yours is idle when it sends nowhere on its own and has nothing left to buy on
 * its own: no relay, and either no auto-upgrade or already at the top level. The same rule
 * the Logistics map used to blink.
 */
export function planetIsIdle(hasRelay: boolean, hasAutoUpgrade: boolean, level: number): boolean {
  if (hasRelay) return false;
  return !hasAutoUpgrade || level >= MAX_LEVEL;
}

/** A swarm in flight, as the attention lists need it. */
export interface AttentionSwarm {
  /** Sender is you or a clan member. */
  senderFriendly: boolean;
  /** Target is owned by you or a clan member. */
  targetFriendly: boolean;
  target: { kind: BodyKind; id: bigint; x: number; y: number };
  arrivalMs: number;
}

export interface IncomingAttack {
  kind: BodyKind;
  id: bigint;
  /** Grid position. */
  x: number;
  y: number;
  /** Time until the first hostile swarm lands. */
  etaMs: number;
  /** How many hostile swarms are on their way to it. */
  swarms: number;
}

export interface IdlePlanet {
  id: bigint;
  x: number;
  y: number;
}

export interface Attention {
  /** Soonest first. One entry per body, however many swarms are aimed at it. */
  incoming: IncomingAttack[];
  /** In the order the planets were given. */
  idle: IdlePlanet[];
}

/** A planet, as the idle list needs it. */
export interface AttentionPlanet {
  id: bigint;
  x: number;
  y: number;
  mine: boolean;
  hasRelay: boolean;
  hasAutoUpgrade: boolean;
  level: number;
}

export function incomingAttention(swarms: Iterable<AttentionSwarm>, now: number): IncomingAttack[] {
  const byBody = new Map<string, IncomingAttack>();
  for (const s of swarms) {
    if (s.senderFriendly || !s.targetFriendly) continue;
    const key = `${s.target.kind}:${s.target.id}`;
    const eta = Math.max(0, s.arrivalMs - now);
    const prev = byBody.get(key);
    if (prev) {
      prev.swarms++;
      prev.etaMs = Math.min(prev.etaMs, eta);
    } else {
      byBody.set(key, { kind: s.target.kind, id: s.target.id, x: s.target.x, y: s.target.y, etaMs: eta, swarms: 1 });
    }
  }
  return [...byBody.values()].sort((a, b) => a.etaMs - b.etaMs);
}

/** Idle membership changes with ownership, level and automation, never with the clock. */
export class IdlePlanetIndex {
  private readonly idle = new Map<bigint, IdlePlanet>();
  private cached: IdlePlanet[] | null = [];

  update(p: AttentionPlanet): void {
    if (!p.mine || !planetIsIdle(p.hasRelay, p.hasAutoUpgrade, p.level)) {
      this.delete(p.id);
      return;
    }
    const previous = this.idle.get(p.id);
    if (previous?.x === p.x && previous.y === p.y) return;
    this.idle.set(p.id, { id: p.id, x: p.x, y: p.y });
    this.cached = null;
  }

  delete(id: bigint): void {
    if (this.idle.delete(id)) this.cached = null;
  }

  snapshot(): IdlePlanet[] {
    return this.cached ?? (this.cached = [...this.idle.values()]);
  }
}

export function mapAttention(swarms: Iterable<AttentionSwarm>, planets: Iterable<AttentionPlanet>, now: number): Attention {
  const incoming = incomingAttention(swarms, now);
  const idle: IdlePlanet[] = [];
  for (const p of planets) {
    if (p.mine && planetIsIdle(p.hasRelay, p.hasAutoUpgrade, p.level)) idle.push({ id: p.id, x: p.x, y: p.y });
  }
  return { incoming, idle };
}

/** Whether two results would show the same counters, so React can skip a re-render. */
export function sameAttention(a: Attention, b: Attention): boolean {
  if (a.idle.length !== b.idle.length || a.incoming.length !== b.incoming.length) return false;
  if (a.incoming.length === 0) return true;
  // The soonest countdown is on the chip, to the second.
  return Math.ceil(a.incoming[0].etaMs / 1000) === Math.ceil(b.incoming[0].etaMs / 1000)
    && a.incoming[0].id === b.incoming[0].id;
}
