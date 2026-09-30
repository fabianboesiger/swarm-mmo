// Pins the client's copy of the base economy against the server's.
//
// What a base burns, pays, costs to upgrade and reaches are formulas, not balance leaves, so
// they exist twice: `base_*` in server/spacetimedb/src/lib.rs and the `base*` helpers in
// constants.ts. shared/fixtures/base-economy.json is generated from the server's copies by
// `base_economy_fixture_is_current`, so retuning one side fails this suite until the other
// follows.
import { readFileSync } from "fs";
import { describe, it, expect } from "vitest";
import {
  PRODUCTION_INTERVAL_MS,
  MAX_LEVEL,
  baseDrain,
  baseEnergyPerTick,
  baseRadius,
  baseUpgradeCost,
  baseUpkeepPerTick,
} from "./constants";

interface LevelRow {
  level: number;
  upkeep: number;
  energy: number;
  upgradeCost: number;
  radius: number;
}

interface DrainRow {
  superprobes: number;
  upkeep: number;
  elapsedMs: number;
  intervalMs: number;
  remaining: number;
  ticksRun: number;
}

const fixture: { levels: LevelRow[]; drains: DrainRow[] } = JSON.parse(
  readFileSync(new URL("../../shared/fixtures/base-economy.json", import.meta.url), "utf-8"),
);

describe("base economy parity with the server", () => {
  it("burns, pays, prices and reaches what the server does at every level", () => {
    expect(fixture.levels.map((r) => r.level)).toEqual(
      Array.from({ length: MAX_LEVEL }, (_, i) => i + 1),
    );
    for (const row of fixture.levels) {
      expect(baseUpkeepPerTick(row.level), `upkeep at ${row.level}`).toBe(row.upkeep);
      expect(baseEnergyPerTick(row.level), `energy at ${row.level}`).toBe(row.energy);
      expect(baseRadius(row.level), `radius at ${row.level}`).toBe(row.radius);
      if (row.level < MAX_LEVEL) {
        expect(baseUpgradeCost(row.level), `upgrade cost at ${row.level}`).toBe(row.upgradeCost);
      }
    }
  });

  it("drains exactly as the server does, dregs included", () => {
    expect(fixture.drains.length).toBeGreaterThan(0);
    for (const row of fixture.drains) {
      // The client helper reads the interval from constants rather than taking it.
      expect(row.intervalMs).toBe(PRODUCTION_INTERVAL_MS);
      const got = baseDrain(row.superprobes, row.upkeep, row.elapsedMs);
      expect(got, JSON.stringify(row)).toEqual({ remaining: row.remaining, ticksRun: row.ticksRun });
    }
  });
});
