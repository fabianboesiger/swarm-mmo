import { describe, expect, it } from "vitest";
import { Identity } from "spacetimedb";
import type { DbConnection } from "./generated";
import { boundClans, keptApart, napBlocks, pactBinds, pactViews, refusedForAttackInFlight, refusedJoinForAttackInFlight, ATTACK_IN_FLIGHT_ERR, JOIN_ATTACK_IN_FLIGHT_ERR } from "./nap";

// The same cases as the Rust tests in server/spacetimedb/src/tests.rs, so the two copies of
// the rules cannot drift apart unnoticed.
describe("non-aggression pacts", () => {
  it("binds once accepted and until its notice runs out", () => {
    expect(pactBinds(null, null, 1000)).toBe(false);
    expect(pactBinds(0, null, 1000)).toBe(true);
    expect(pactBinds(0, 1001, 1000)).toBe(true);
    expect(pactBinds(0, 1000, 1000)).toBe(false);
  });

  it("covers joiners immediately and keeps leavers bound by the old clan", () => {
    expect(boundClans(null, [])).toEqual([]);
    expect(boundClans(3n, [])).toEqual([3n]);
    expect(boundClans(3n, [{ clanId: 3n, left: false }])).toEqual([3n]);
    expect(boundClans(null, [{ clanId: 3n, left: false }])).toEqual([]);
    expect(boundClans(3n, [{ clanId: 7n, left: true }])).toEqual([3n, 7n]);
    expect(boundClans(7n, [{ clanId: 7n, left: true }, { clanId: 7n, left: false }])).toEqual([7n]);
  });

  it("keeps two clans apart but never two clanmates", () => {
    const pact = (x: bigint, y: bigint) => (x === 1n && y === 2n) || (x === 2n && y === 1n);
    expect(keptApart([1n], [2n], false, pact)).toBe(true);
    expect(keptApart([1n], [3n], false, pact)).toBe(false);
    expect(keptApart([], [2n], false, pact)).toBe(false);
    expect(keptApart([2n, 1n], [2n], true, pact)).toBe(false);
    expect(keptApart([1n], [2n, 1n], false, pact)).toBe(true);
  });

  it("ends departure restrictions at the hold or pact deadline, in both directions", () => {
    const attacker = new Identity("1".padStart(64, "0"));
    const leaver = new Identity("2".padStart(64, "0"));
    const at = (ms: number) => ({ toMillis: () => BigInt(ms) });
    const hour = 3_600_000;
    const pact = { clanA: 1n, clanB: 2n, acceptedAt: at(0), endsAt: undefined as ReturnType<typeof at> | undefined };
    const conn = { db: {
      clan_member2: { iter: () => [{ playerId: attacker, clanId: 1n }] },
      clan_nap: { iter: () => [pact] },
      clan_nap_hold: { iter: () => [{ playerId: leaver, clanId: 2n, left: true, until: at(24 * hour) }] },
    } } as unknown as DbConnection;
    const blocks = (now: number) => [
      napBlocks(conn, attacker.toHexString(), leaver.toHexString(), now),
      napBlocks(conn, leaver.toHexString(), attacker.toHexString(), now),
    ];
    expect(blocks(24 * hour - 1)).toEqual([true, true]);
    expect(blocks(24 * hour)).toEqual([false, false]);
    pact.endsAt = at(2 * hour);
    expect(blocks(2 * hour - 1)).toEqual([true, true]);
    expect(blocks(2 * hour)).toEqual([false, false]);
  });

  it("lists a clan's pacts from its own side, offers to it first", () => {
    const row = (napId: bigint, clanA: bigint, clanB: bigint, offeredByClan: bigint, acceptedAtMs: number | null, endsAtMs: number | null) =>
      ({ napId, clanA, clanB, nameA: `c${clanA}`, nameB: `c${clanB}`, offeredByClan, acceptedAtMs, endsAtMs });
    const now = 10 * 3_600_000;
    const views = pactViews(
      [
        row(1n, 1n, 2n, 1n, null, null), // we offered
        row(2n, 1n, 3n, 0n, 0, null), // in force
        row(3n, 4n, 5n, 4n, null, null), // not ours
        row(4n, 1n, 6n, 6n, null, null), // offered to us
        row(5n, 1n, 7n, 0n, 0, now + 5.5 * 3_600_000), // ending, 6 hours left rounded up
        row(6n, 1n, 8n, 0n, 0, now - 1), // over, awaiting the sweep
        row(7n, 1n, 9n, 9n, 0, now + 3_600_000), // they offer to renew
      ],
      1n,
      now,
    );
    expect(views.map((v) => [v.napId, v.state])).toEqual([
      [4n, "offeredToUs"],
      [7n, "renewalToUs"],
      [2n, "inForce"],
      [5n, "ending"],
      [1n, "offeredByUs"],
    ]);
    expect(views.find((v) => v.napId === 5n)?.hoursLeft).toBe(6);
    expect(views.find((v) => v.napId === 4n)?.otherName).toBe("c6");
  });

  it("recognises the server's in-flight refusal", () => {
    expect(refusedForAttackInFlight(new Error(ATTACK_IN_FLIGHT_ERR))).toBe(true);
    expect(refusedForAttackInFlight(new Error("Clan not found"))).toBe(false);
    expect(refusedJoinForAttackInFlight(new Error(JOIN_ATTACK_IN_FLIGHT_ERR))).toBe(true);
    expect(refusedJoinForAttackInFlight(new Error(ATTACK_IN_FLIGHT_ERR))).toBe(false);
  });
});
