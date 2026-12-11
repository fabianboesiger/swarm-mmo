// Non-aggression pacts between clans: the client mirror of server/spacetimedb/src/nap.rs.
//
// The server is the authority: it refuses a launch at a pact partner and drops a swarm that
// lands on one. This copy exists so the map can refuse the send up front with a reason,
// because a bulk send skips a refused source without an error. Keep the rules in step with
// the Rust file; the pure functions here match its pure functions one for one.
import type { DbConnection } from "./generated";
import type { BodyKind } from "./targeting";
import { hexOf } from "./identityHex";

/** A pact row reduced to what the rules read, with times in milliseconds. */
export interface PactFacts {
  clanA: bigint;
  clanB: bigint;
  acceptedAtMs: number | null;
  endsAtMs: number | null;
}

/** Whether a pact stops attacks right now: accepted, and not past the end of its notice. */
export function pactBinds(acceptedAtMs: number | null, endsAtMs: number | null, nowMs: number): boolean {
  return acceptedAtMs !== null && (endsAtMs === null || nowMs < endsAtMs);
}

/**
 * The clans whose pacts bind a player: their current clan, plus every clan they left
 * within the notice period. Legacy joining delays are ignored. `holds` are unexpired.
 */
export function boundClans(current: bigint | null, holds: { clanId: bigint; left: boolean }[]): bigint[] {
  const out: bigint[] = [];
  if (current !== null) out.push(current);
  for (const h of holds) {
    if (h.left && !out.includes(h.clanId)) out.push(h.clanId);
  }
  return out;
}

/** Whether two players are kept apart. Clanmates never are. */
export function keptApart(
  aClans: bigint[],
  bClans: bigint[],
  sameClan: boolean,
  binds: (x: bigint, y: bigint) => boolean,
): boolean {
  if (sameClan) return false;
  return aClans.some((x) => bClans.some((y) => x !== y && binds(x, y)));
}

function clanOfHex(conn: DbConnection, hex: string): bigint | null {
  for (const m of conn.db.clan_member2.iter()) {
    if (hexOf(m.playerId) === hex) return m.clanId;
  }
  return null;
}

function boundClansOf(conn: DbConnection, hex: string, nowMs: number): bigint[] {
  const holds: { clanId: bigint; left: boolean }[] = [];
  for (const h of conn.db.clan_nap_hold.iter()) {
    if (hexOf(h.playerId) === hex && nowMs < Number(h.until.toMillis())) holds.push({ clanId: h.clanId, left: h.left });
  }
  return boundClans(clanOfHex(conn, hex), holds);
}

export function pactFacts(row: {
  clanA: bigint;
  clanB: bigint;
  acceptedAt: { toMillis(): bigint } | undefined;
  endsAt: { toMillis(): bigint } | undefined;
}): PactFacts {
  return {
    clanA: row.clanA,
    clanB: row.clanB,
    acceptedAtMs: row.acceptedAt ? Number(row.acceptedAt.toMillis()) : null,
    endsAtMs: row.endsAt ? Number(row.endsAt.toMillis()) : null,
  };
}

/** Whether a pact forbids `senderHex` from sending probes at a body held by `ownerHex`. */
export function napBlocks(conn: DbConnection, senderHex: string, ownerHex: string | null, nowMs: number): boolean {
  if (ownerHex === null || ownerHex === senderHex) return false;
  const binding = [...conn.db.clan_nap.iter()]
    .map(pactFacts)
    .filter((p) => pactBinds(p.acceptedAtMs, p.endsAtMs, nowMs));
  if (binding.length === 0) return false;
  const mine = boundClansOf(conn, senderHex, nowMs);
  if (mine.length === 0) return false;
  const theirs = boundClansOf(conn, ownerHex, nowMs);
  const myClan = clanOfHex(conn, senderHex);
  const sameClan = myClan !== null && myClan === clanOfHex(conn, ownerHex);
  return keptApart(mine, theirs, sameClan, (x, y) =>
    binding.some((p) => (p.clanA === x && p.clanB === y) || (p.clanA === y && p.clanB === x)),
  );
}

/** The owner of a body, as a hex identity, or null when it is neutral or not loaded. */
export function bodyOwnerHex(conn: DbConnection, kind: BodyKind, id: bigint): string | null {
  const owner =
    kind === "planet" ? conn.db.planet.planetId.find(id)?.ownerId
    : kind === "sun" ? conn.db.sun2.sun_id.find(id)?.ownerId
    : kind === "comet" ? conn.db.meteorite2.meteoriteId.find(id)?.ownerId
    : kind === "base" ? conn.db.base.baseId.find(id)?.ownerId
    : conn.db.black_hole.galaxyId.find(id)?.ownerId;
  return owner ? hexOf(owner) : null;
}

/** How a pact row reads from one clan's side. */
export type PactState =
  | "offeredByUs"
  | "offeredToUs"
  | "inForce"
  | "ending"
  | "renewalByUs"
  | "renewalToUs";

export interface PactView {
  napId: bigint;
  otherClanId: bigint;
  otherName: string;
  state: PactState;
  /** Whole hours until a cancelled pact stops binding, rounded up. 0 unless ending. */
  hoursLeft: number;
}

/**
 * The pacts and offers that involve `myClanId`, as the clan panel lists them: offers to us
 * first, then pacts in force, then the rest. Rows past the end of their notice are left
 * out; the server sweeps them.
 */
export function pactViews(
  rows: (PactFacts & { napId: bigint; nameA: string; nameB: string; offeredByClan: bigint })[],
  myClanId: bigint,
  nowMs: number,
): PactView[] {
  const order: PactState[] = ["offeredToUs", "renewalToUs", "inForce", "ending", "renewalByUs", "offeredByUs"];
  const out: PactView[] = [];
  for (const r of rows) {
    if (r.clanA !== myClanId && r.clanB !== myClanId) continue;
    if (r.endsAtMs !== null && nowMs >= r.endsAtMs) continue;
    const otherIsB = r.clanA === myClanId;
    const offer = r.offeredByClan === 0n ? null : r.offeredByClan === myClanId ? "us" : "them";
    const state: PactState =
      r.acceptedAtMs === null
        ? offer === "us" ? "offeredByUs" : "offeredToUs"
        : r.endsAtMs === null
          ? "inForce"
          : offer === "us" ? "renewalByUs" : offer === "them" ? "renewalToUs" : "ending";
    out.push({
      napId: r.napId,
      otherClanId: otherIsB ? r.clanB : r.clanA,
      otherName: otherIsB ? r.nameB : r.nameA,
      state,
      hoursLeft: r.endsAtMs === null ? 0 : Math.ceil((r.endsAtMs - nowMs) / 3_600_000),
    });
  }
  return out.sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state));
}

/** The server's refusal while a swarm is in flight between the two clans. */
export const ATTACK_IN_FLIGHT_ERR = "Not while either clan has a swarm on its way to the other";
export const JOIN_ATTACK_IN_FLIGHT_ERR = "Cannot join while a swarm is flying between you and a clan pact partner";

export function refusedJoinForAttackInFlight(err: unknown): boolean {
  return err instanceof Error && err.message.includes(JOIN_ATTACK_IN_FLIGHT_ERR);
}

/** Whether a refused offer or acceptance was refused because of a swarm in flight. */
export function refusedForAttackInFlight(err: unknown): boolean {
  return err instanceof Error && err.message.includes(ATTACK_IN_FLIGHT_ERR);
}
