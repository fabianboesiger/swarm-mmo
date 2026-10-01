import { describe, expect, it } from "vitest";
import { ATTACK, type AttackDescriptor } from "./attackControls";
import {
  BULK_KIND_PLANET_BASE,
  BULK_KIND_PLANET_COMET,
  BULK_KIND_PLANET_PLANET,
  BULK_KIND_PLANET_SUN,
  BULK_KIND_SUN_BLACK_HOLE,
  BULK_KIND_SUN_SUN,
} from "./balance.generated";
import type { DbConnection } from "./generated";
import { BULK_MAX_BODIES } from "./launchSpec";

/** A connection whose every reducer records its name and arguments. */
function recordingConn(): { conn: DbConnection; calls: { name: string; args: Record<string, unknown> }[] } {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const reducers = new Proxy(
    {},
    { get: (_, name) => (args: Record<string, unknown>) => calls.push({ name: String(name), args }) },
  );
  return { conn: { reducers } as unknown as DbConnection, calls };
}

const WIRE_KIND: [keyof typeof ATTACK, number][] = [
  ["planetPlanet", BULK_KIND_PLANET_PLANET],
  ["planetSun", BULK_KIND_PLANET_SUN],
  ["planetBase", BULK_KIND_PLANET_BASE],
  ["planetComet", BULK_KIND_PLANET_COMET],
  ["sunSun", BULK_KIND_SUN_SUN],
  ["sunBlackHole", BULK_KIND_SUN_BLACK_HOLE],
];

describe("multi-select sends", () => {
  // One reducer call per selected planet is what trips the server's burst-rate gate, so
  // every pairing must reach the bulk reducers, one call per chunk, with its own wire kind.
  const count = BULK_MAX_BODIES + 10;
  const sources = Array.from({ length: count }, (_, i) => ({ sourceId: BigInt(i + 1), count: 100 }));
  const sourceIds = sources.map((s) => s.sourceId);
  const chunks = Math.ceil(count / BULK_MAX_BODIES);

  it.each(WIRE_KIND)("%s launches in one call per chunk", (name, kind) => {
    const { conn, calls } = recordingConn();
    (ATTACK[name] as AttackDescriptor).launchBulk(conn, { targetId: 7n, sources });
    expect(calls.map((c) => c.name)).toEqual(Array(chunks).fill("launchSwarmBulk"));
    expect(calls.every((c) => c.args.kind === kind && c.args.targetId === 7n)).toBe(true);
  });

  it.each(WIRE_KIND)("%s clears relays in one call per chunk", (name, kind) => {
    const { conn, calls } = recordingConn();
    (ATTACK[name] as AttackDescriptor).clearAutomationBulk(conn, sourceIds);
    expect(calls.map((c) => c.name)).toEqual(Array(chunks).fill("clearRelayBulk"));
    expect(calls.every((c) => c.args.kind === kind)).toBe(true);
  });

  it.each(WIRE_KIND.filter(([name]) => name !== "planetComet"))(
    "%s sets relays in one call per chunk",
    (name, kind) => {
      const { conn, calls } = recordingConn();
      (ATTACK[name] as AttackDescriptor).setAutomationBulk(conn, { targetId: 7n, sourceIds, threshold: 50 });
      expect(calls.map((c) => c.name)).toEqual(Array(chunks).fill("setRelayBulk"));
      expect(calls.every((c) => c.args.kind === kind)).toBe(true);
    },
  );

  it("a comet is never a relay target", () => {
    const { conn, calls } = recordingConn();
    ATTACK.planetComet.setAutomationBulk(conn, { targetId: 7n, sourceIds, threshold: 50 });
    expect(calls).toEqual([]);
  });
});
