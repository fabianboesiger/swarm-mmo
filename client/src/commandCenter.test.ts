import { describe, it, expect } from "vitest";
import {
  FILTERS,
  ACTIONS,
  SUBJECTS,
  MAX_FILTERS,
  THRESHOLD_MIN,
  THRESHOLD_MAX,
  CPU_MAX,
  CPU_REGEN_INTERVAL_MS,
  CPU_REGEN_PER_MIN,
  queryLaunchKind,
  queryRelayKind,
  actionCpuCost,
  actionOutcome,
  actionsFor,
  bodyCpuCost,
  CPU_HOSTILE_TARGET_COST,
  partialFit,
  computeCpu,
  cpuRegenPerMin,
  boostSpec,
  BOOST_CPU_REGEN,
  CPU_BOOST_INTERVAL_MS,
  computeCpuFraction,
  cpuWaitMs,
  allFiltersMatch,
  decode,
  emptyQuery,
  encode,
  factNeeds,
  filterMatches,
  filtersFor,
  getAction,
  getFilter,
  payloadFor,
  FLOOR_UNREACHABLE,
  retargetQuery,
  sortMatches,
  DEFAULT_MATCH_SORT,
  tally,
  targetPlayerFor,
  validate,
  type ActiveFilter,
  type BodyFacts,
  type Query,
  type Subject,
  watchQuietUntil,
  WATCH_DEDUP_MS,
  queryNeedsTrigger,
  TRIGGERS,
} from "./commandCenter";
import {
  ATTACK_THRESHOLD_MAX,
  ATTACK_THRESHOLD_MIN,
  MAX_LEVEL,
  MAX_UPGRADE_LEVEL,
  MEGAPROBE_COST,
  SUN_ATTACK_AUTO_THRESHOLD,
  SUPERPROBE_COST,
  minPayloadFor,
  superProbeCostAtConversion,
  tieredThresholdFloor,
  upgradeCost,
} from "./constants";
import { LAUNCH_KINDS, payloadFloor, relayThresholdRange } from "./launchSpec";
import { nearestSun } from "./commandCenterFacts";

/** A body with no floors, for the filter tests. Any test that exercises a send or a
 *  relay outcome must use `factsFor`, so its floors are the ones `collectBodies` would
 *  actually have produced. */
function facts(over: Partial<BodyFacts> = {}): BodyFacts {
  return {
    id: 7n,
    probes: 500,
    level: 3,
    galaxyId: 1n,
    x: 10,
    y: 20,
    upgradeCost: upgradeCost(3),
    hasUpgradeAuto: false,
    hasAttackAuto: false,
    autoTargetId: 0n,
    autoTargetTier: "same" as const,
    autoThreshold: 0,
    nearFriendlySun: false,
    underAttack: false,
    ownerRel: "mine",
    nearbyPlanets: 0,
    sunControlPct: 0,
    collapseReady: false,
    nearestTarget: 0n,
    payloadFloor: 0,
    thresholdFloor: 0,
    targetHostile: false,
    ...over,
  };
}

/** A body as `collectBodies` would build it for `q`: floors through the same `launchSpec`
 *  calls the server's reducers gate on, so a test cannot assert against a floor the
 *  server would never produce. */
function factsFor(
  q: Query,
  opts: { conversion?: number; toll?: number } & Partial<BodyFacts> = {},
): BodyFacts {
  const { conversion = 0, toll = 0, ...over } = opts;
  const launch = queryLaunchKind(q);
  const relay = queryRelayKind(q);
  return facts({
    payloadFloor: launch
      ? payloadFloor(launch, conversion, toll) ?? FLOOR_UNREACHABLE
      : 0,
    thresholdFloor: relay ? relayThresholdRange(relay, toll)?.[0] ?? FLOOR_UNREACHABLE : 0,
    ...over,
  });
}

const flag = (id: string): ActiveFilter => ({ id, values: [] });
const cmp = (id: string, v: number): ActiveFilter => ({ id, values: [v] });

function query(over: Partial<Query> = {}): Query {
  return { ...emptyQuery("planet"), ...over };
}

describe("registry integrity", () => {
  it("has no duplicate filter or action ids", () => {
    expect(new Set(FILTERS.map((f) => f.id)).size).toBe(FILTERS.length);
    expect(new Set(ACTIONS.map((a) => a.id)).size).toBe(ACTIONS.length);
  });

  it("gives every subject at least one filter and one action", () => {
    for (const s of SUBJECTS) {
      expect(filtersFor(s.id).length).toBeGreaterThan(0);
      expect(actionsFor(s.id).length).toBeGreaterThan(0);
    }
  });

  it("only references filter ids that exist in conflicts and requires", () => {
    for (const f of FILTERS) {
      for (const c of f.conflicts ?? []) {
        expect(getFilter(c), `${f.id} conflicts with unknown ${c}`).toBeDefined();
      }
      if (f.requires) expect(getFilter(f.requires), `${f.id} requires unknown`).toBeDefined();
      if (f.rangePartner) expect(getFilter(f.rangePartner)).toBeDefined();
    }
  });

  it("keeps conflicts symmetric so order of adding cannot matter", () => {
    for (const f of FILTERS) {
      for (const c of f.conflicts ?? []) {
        const other = getFilter(c)!;
        const mutual = other.conflicts?.includes(f.id) ?? false;
        expect(mutual, `${c} does not list ${f.id} back`).toBe(true);
      }
    }
  });

  it("only conflicts filters that share a subject", () => {
    for (const f of FILTERS) {
      for (const c of f.conflicts ?? []) {
        const other = getFilter(c)!;
        const shared = f.subjects.some((s) => other.subjects.includes(s));
        expect(shared, `${f.id} and ${c} can never coexist anyway`).toBe(true);
      }
    }
  });

  it("gives every operand a default inside its own bounds", () => {
    for (const f of FILTERS) {
      for (const o of f.operands) {
        expect(o.default).toBeGreaterThanOrEqual(o.min);
        expect(o.default).toBeLessThanOrEqual(o.max);
      }
    }
    for (const a of ACTIONS) {
      if (!a.operand) continue;
      expect(a.operand.default).toBeGreaterThanOrEqual(a.operand.min);
      expect(a.operand.default).toBeLessThanOrEqual(a.operand.max);
    }
  });

  it("gives black holes no server-side action that writes", () => {
    // A watch is the one exception: it reaches the server, but only to count.
    for (const a of actionsFor("blackhole")) {
      expect(a.clientOnly || a.id === "notify", `${a.id} would write on the server`).toBe(true);
    }
  });

  // Saving a preset puts the action on the wire whatever the panel does with it, into a
  // u8. `select_on_map` used to carry a client-side sentinel of -1, which the server read
  // as 255 and refused, so every preset holding it was silently dropped. A `clientOnly`
  // action still needs an op the server knows.
  it("gives every action a real wire op, clientOnly included", () => {
    for (const a of ACTIONS) {
      expect(Number.isInteger(a.op), `${a.id} has a non-integer op`).toBe(true);
      expect(a.op, `${a.id} would not survive a u8`).toBeGreaterThanOrEqual(0);
      expect(a.op, `${a.id} would not survive a u8`).toBeLessThanOrEqual(255);
    }
    const ops = ACTIONS.map((a) => a.op);
    expect(new Set(ops).size, "two actions share an op").toBe(ops.length);
  });

  it("round-trips a select_on_map query through the wire", () => {
    for (const subject of ["planet", "sun", "blackhole", "base"] as const) {
      const q = { ...query({ action: "select_on_map" }), subject };
      expect(validate(q)).toBeNull();
      expect(decode(encode(q), "")).toEqual(q);
    }
  });

  it("marks every probe-launching or automation-destroying action for confirmation", () => {
    const destructive = ["send_", "clear_", "unset_"];
    for (const a of ACTIONS) {
      if (destructive.some((p) => a.id.startsWith(p))) {
        expect(a.confirm, `${a.id} should be confirmed`).toBe(true);
      }
    }
  });
});

describe("filter evaluation", () => {
  it("compares probes strictly", () => {
    const b = facts({ probes: 500 });
    expect(filterMatches(cmp("probes_gt", 499), b)).toBe(true);
    expect(filterMatches(cmp("probes_gt", 500), b)).toBe(false);
    expect(filterMatches(cmp("probes_lt", 501), b)).toBe(true);
    expect(filterMatches(cmp("probes_lt", 500), b)).toBe(false);
  });

  it("tracks the real upgrade cost curve", () => {
    const b = facts({ level: 3, upgradeCost: upgradeCost(3), probes: 899 });
    expect(filterMatches(flag("can_upgrade"), b)).toBe(false);
    expect(filterMatches(flag("can_upgrade"), { ...b, probes: 900 })).toBe(true);
  });

  it("never lets a maxed planet count as upgradeable", () => {
    const b = facts({ level: MAX_LEVEL, upgradeCost: 0, probes: Number.MAX_SAFE_INTEGER });
    expect(filterMatches(flag("can_upgrade"), b)).toBe(false);
    expect(filterMatches(flag("max_level"), b)).toBe(true);
    expect(filterMatches(flag("not_max_level"), b)).toBe(false);
  });

  it("treats automation detail filters as false without automation", () => {
    const b = facts({ hasAttackAuto: false, autoTargetTier: "upper", autoThreshold: 5000 });
    expect(filterMatches(flag("auto_targets_upper_tier"), b)).toBe(false);
    expect(filterMatches(flag("auto_targets_same_tier"), b)).toBe(false);
    expect(filterMatches(cmp("auto_threshold_gt", 100), b)).toBe(false);
    expect(filterMatches(flag("auto_targets_upper_tier"), { ...b, hasAttackAuto: true })).toBe(true);
  });

  it("means neither kind by idle", () => {
    expect(filterMatches(flag("no_automation"), facts())).toBe(true);
    expect(filterMatches(flag("no_automation"), facts({ hasUpgradeAuto: true }))).toBe(false);
    expect(filterMatches(flag("no_automation"), facts({ hasAttackAuto: true }))).toBe(false);
  });

  it("uses circular distance, not a bounding box", () => {
    const b = facts({ x: 3, y: 4 });
    const within = (d: number): ActiveFilter => ({ id: "within_radius", values: [0, 0, d] });
    expect(filterMatches(within(5), b)).toBe(true);
    expect(filterMatches(within(4), b)).toBe(false);
  });

  it("requires every filter to hold", () => {
    const fs = [cmp("probes_gt", 100), cmp("probes_lt", 400)];
    expect(allFiltersMatch(fs, facts({ probes: 500 }))).toBe(false);
    expect(allFiltersMatch(fs, facts({ probes: 300 }))).toBe(true);
  });
});

describe("validation", () => {
  it("accepts a plain query", () => {
    expect(validate(query({ action: "set_upgrade_auto", filters: [cmp("probes_gt", 100)] }))).toBeNull();
  });

  it("rejects a filter that does not belong to the subject", () => {
    const q = query({ subject: "sun", action: "clear_relay", filters: [cmp("level_gt", 3)] });
    expect(validate(q)).not.toBeNull();
  });

  it("rejects an action that does not belong to the subject", () => {
    expect(validate(query({ subject: "sun", action: "set_upgrade_auto" }))).not.toBeNull();
  });

  it("rejects every conflicting pair regardless of order", () => {
    for (const f of FILTERS) {
      for (const c of f.conflicts ?? []) {
        const other = getFilter(c)!;
        const subject = f.subjects.find((s) => other.subjects.includes(s)) as Subject;
        const build = (a: string, b: string) =>
          query({
            subject,
            action: actionsFor(subject)[0].id,
            filters: [
              { id: a, values: getFilter(a)!.operands.map((o) => o.default) },
              { id: b, values: getFilter(b)!.operands.map((o) => o.default) },
            ],
          });
        expect(validate(build(f.id, c)), `${f.id} + ${c}`).not.toBeNull();
        expect(validate(build(c, f.id)), `${c} + ${f.id}`).not.toBeNull();
      }
    }
  });

  it("rejects a duplicate filter", () => {
    const q = query({ filters: [cmp("probes_gt", 100), cmp("probes_gt", 200)] });
    expect(validate(q)).not.toBeNull();
  });

  it("rejects a range with no integer inside it", () => {
    expect(validate(query({ filters: [cmp("probes_gt", 100), cmp("probes_lt", 101)] }))).not.toBeNull();
    expect(validate(query({ filters: [cmp("probes_gt", 900), cmp("probes_lt", 400)] }))).not.toBeNull();
    expect(validate(query({ filters: [cmp("probes_gt", 100), cmp("probes_lt", 102)] }))).toBeNull();
  });

  it("requires the automation filter before its detail filters", () => {
    expect(validate(query({ filters: [flag("auto_targets_upper_tier")] }))).not.toBeNull();
    const ok = query({ filters: [flag("has_attack_auto"), flag("auto_targets_upper_tier")] });
    expect(validate(ok)).toBeNull();
  });

  it("rejects an operand outside its bounds", () => {
    expect(validate(query({ filters: [cmp("level_gt", 0)] }))).not.toBeNull();
    expect(validate(query({ filters: [cmp("level_gt", MAX_LEVEL + 1)] }))).not.toBeNull();
    expect(validate(query({ filters: [cmp("level_gt", 5)] }))).toBeNull();
  });

  it("rejects a non-numeric operand", () => {
    expect(validate(query({ filters: [cmp("probes_gt", NaN)] }))).not.toBeNull();
  });

  it("clamps automation thresholds", () => {
    for (const v of [0, 99, THRESHOLD_MAX + 1]) {
      expect(validate(query({ action: "relay_nearest_sun", actionValue: v })), `${v}`).not.toBeNull();
    }
    for (const v of [THRESHOLD_MIN, 1000, THRESHOLD_MAX]) {
      expect(validate(query({ action: "relay_nearest_sun", actionValue: v })), `${v}`).toBeNull();
    }
  });

  it("clamps send percentages to 1..100", () => {
    for (const v of [0, 101]) {
      expect(validate(query({ action: "send_nearest_sun", actionValue: v }))).not.toBeNull();
    }
    for (const v of [1, 50, 100]) {
      expect(validate(query({ action: "send_nearest_sun", actionValue: v }))).toBeNull();
    }
  });

  it("demands a picked target for the picked-target actions", () => {
    const q = query({ action: "send_picked_target", actionValue: 50 });
    expect(validate(q)).not.toBeNull();
    expect(validate({ ...q, targetId: 42n })).toBeNull();
  });

  it("demands a sun, not a planet, for the sun-only picked actions", () => {
    const q = query({
      subject: "sun",
      action: "send_picked_sun",
      actionValue: 50,
      targetId: 42n,
      targetIsSun: false,
    });
    expect(validate(q)).not.toBeNull();
    expect(validate({ ...q, targetIsSun: true })).toBeNull();
  });

  it("rejects more filters than the server accepts", () => {
    const filters = Array.from({ length: MAX_FILTERS + 1 }, (_, i) => cmp("in_galaxy", i));
    expect(validate(query({ filters }))).not.toBeNull();
  });
});

describe("subject switching", () => {
  it("drops filters and the action that no longer apply", () => {
    const q = query({
      filters: [cmp("level_gt", 3), cmp("probes_gt", 100)],
      action: "set_upgrade_auto",
    });
    const moved = retargetQuery(q, "sun");
    expect(moved.filters.map((f) => f.id)).toEqual(["probes_gt"]);
    expect(getAction(moved.action)!.subjects).toContain("sun");
    expect(validate(moved)).toBeNull();
  });

  it("keeps an action that applies to both subjects", () => {
    const q = query({ action: "select_on_map", filters: [flag("under_attack")] });
    const moved = retargetQuery(q, "sun");
    expect(moved.action).toBe("select_on_map");
    expect(moved.filters.map((f) => f.id)).toEqual(["under_attack"]);
  });

  it("always leaves a valid query behind, for every subject pair", () => {
    for (const from of SUBJECTS) {
      for (const to of SUBJECTS) {
        const q: Query = {
          ...emptyQuery(from.id),
          // Skip range halves: two of them at their shared default would bound an
          // empty range, which validate rightly rejects. That is covered above.
          filters: filtersFor(from.id)
            .filter((f) => !f.requires && !f.conflicts?.length && !f.rangePartner)
            .slice(0, 2)
            .map((f) => ({ id: f.id, values: f.operands.map((o) => o.default) })),
        };
        const moved = retargetQuery(q, to.id);
        expect(validate(moved), `${from.id} -> ${to.id}`).toBeNull();
      }
    }
  });
});

describe("action outcomes", () => {
  it("reports setting auto-upgrade twice as a no-op", () => {
    const q = query({ action: "set_upgrade_auto" });
    expect(actionOutcome(q, facts())).toBe("change");
    expect(actionOutcome(q, facts({ hasUpgradeAuto: true }))).toBe("noop");
  });

  it("reports auto-upgrade on a maxed planet as a no-op", () => {
    const q = query({ action: "set_upgrade_auto" });
    expect(actionOutcome(q, facts({ level: MAX_LEVEL }))).toBe("noop");
  });

  it("needs the probes on hand to upgrade", () => {
    const q = query({ action: "upgrade_once" });
    const b = facts({ level: 3, upgradeCost: upgradeCost(3) });
    expect(actionOutcome(q, { ...b, probes: 899 })).toBe("noop");
    expect(actionOutcome(q, { ...b, probes: 900 })).toBe("change");
  });

  it("reports a payload under the conversion floor as skipped, not changed", () => {
    const low = query({ action: "send_nearest_sun", actionValue: 10 });
    const high = query({ action: "send_nearest_sun", actionValue: 20 });
    expect(actionOutcome(low, factsFor(low, { probes: 500, nearestTarget: 3n }))).toBe("under-floor");
    expect(actionOutcome(high, factsFor(high, { probes: 500, nearestTarget: 3n }))).toBe("change");
  });

  it("reports a send with no reachable target as a no-op, not a skip", () => {
    const q = query({ action: "send_nearest_sun", actionValue: 100 });
    expect(actionOutcome(q, factsFor(q, { nearestTarget: 0n }))).toBe("noop");
  });

  it("reports a relay that already points there as a no-op", () => {
    const b = facts({
      nearestTarget: 9n,
      hasAttackAuto: true,
      autoTargetId: 9n,
      autoTargetTier: "upper",
      autoThreshold: 1000,
    });
    expect(actionOutcome(query({ action: "relay_nearest_sun", actionValue: 1000 }), b)).toBe("noop");
    expect(actionOutcome(query({ action: "relay_nearest_sun", actionValue: 2000 }), b)).toBe("change");
    expect(
      actionOutcome(query({ action: "relay_nearest_sun", actionValue: 1000 }), { ...b, autoTargetId: 11n })
    ).toBe("change");
  });

  it("never sends a body at itself", () => {
    const b = facts({ id: 7n });
    const q = query({ action: "send_picked_target", actionValue: 100, targetId: 7n });
    expect(actionOutcome(q, b)).toBe("noop");
    // The same id as a sun is a different body entirely.
    expect(actionOutcome({ ...q, targetIsSun: true }, b)).toBe("change");
  });

  it("floors payloads rather than rounding them", () => {
    expect(payloadFor(50, 999)).toBe(499);
    expect(payloadFor(1, 99)).toBe(0);
    expect(payloadFor(100, 12345)).toBe(12345);
  });

  it("uses the tier costs as conversion floors", () => {
    expect(payloadFloor("planet->sun", 0, 0)).toBe(SUPERPROBE_COST);
    expect(payloadFloor("sun->blackhole", 0, 0)).toBe(MEGAPROBE_COST);
    expect(payloadFloor("planet->planet", 0, 0)).toBe(1);
    expect(payloadFloor("sun->sun", 0, 0)).toBe(1);
  });

  it("compounds the border toll into every floor", () => {
    // The toll is taken before the conversion, so a target in another galaxy needs a
    // bigger payload in proportion to it — the same number the launch reducers gate on.
    expect(payloadFloor("planet->sun", 0, 90)).toBe(1000);
    expect(payloadFloor("planet->planet", 0, 90)).toBe(10);
    expect(payloadFloor("sun->sun", 0, 90)).toBe(10);
    expect(payloadFloor("planet->sun", 0, 50)).toBe(200);
    // An unreachable galaxy has no floor at all.
    expect(payloadFloor("planet->sun", 0, 100)).toBeNull();
  });

  it("prices a sun send at the source's own conversion cost", () => {
    // THE regression the unification exists for: `launch_swarm_at_sun` prices its floor
    // at the source's discounted cost, so the preview has to as well or it reports a
    // launch the launcher would have accepted as skipped and never attempts it.
    for (const level of [0, 2, 50, MAX_UPGRADE_LEVEL]) {
      for (const toll of [0, 50, 90, 99, 100]) {
        expect(payloadFloor("planet->sun", level, toll))
          .toBe(minPayloadFor(superProbeCostAtConversion(level), toll));
      }
    }
    // Not vacuous: the discount really does move the floor.
    expect(payloadFloor("planet->sun", MAX_UPGRADE_LEVEL, 0)!)
      .toBeLessThan(payloadFloor("planet->sun", 0, 0)!);
  });

  it("floors a sun-to-sun relay's threshold at a payload the border leaves something of", () => {
    // The bottom of the dial for this pairing, which is also the setting that keeps the
    // behaviour it had before it took a threshold at all: forward as soon as there is
    // anything to forward.
    for (const toll of [0, 50, 90]) {
      expect(relayThresholdRange("sun->sun", toll)![0])
        .toBe(payloadFloor("sun->sun", 0, toll));
    }
    expect(relayThresholdRange("sun->sun", 0)![0]).toBe(SUN_ATTACK_AUTO_THRESHOLD);
    expect(relayThresholdRange("sun->sun", 90)![0]).toBe(10);
  });

  it("reports a sun-to-sun relay under its floor as skipped", () => {
    // The threshold is the player's now, so it is checked against the floor like every
    // other pairing's. It used to be ignored, and the panel reported a change whatever the
    // panel happened to hold.
    const outcomeAt = (actionValue: number) => {
      const q = query({
        subject: "sun",
        action: "relay_picked_sun",
        actionValue,
        targetId: 42n,
        targetIsSun: true,
      });
      return actionOutcome(q, factsFor(q, { id: 7n }));
    };
    expect(outcomeAt(0)).toBe("under-floor");
    for (const actionValue of [SUN_ATTACK_AUTO_THRESHOLD, 100, 7777]) {
      expect(outcomeAt(actionValue), `threshold ${actionValue}`).toBe("change");
    }
  });

  it("only discounts the planet-to-sun conversion", () => {
    for (const kind of ["planet->planet", "sun->sun", "sun->blackhole"] as const) {
      expect(payloadFloor(kind, MAX_UPGRADE_LEVEL, 0))
        .toBe(payloadFloor(kind, 0, 0));
    }
  });

  it("does not report a discounted send as skipped", () => {
    // 15% of 500 is 75 probes. At Conversion 100 that is exactly one super-probe and the
    // launcher accepts it; the panel used to call it "skipped below the conversion floor"
    // and never try.
    const q = query({ action: "send_nearest_sun", actionValue: 15 });
    const discounted = factsFor(q, { conversion: MAX_UPGRADE_LEVEL, nearestTarget: 3n });
    expect(actionOutcome(q, discounted)).toBe("change");
    expect(actionOutcome(q, factsFor(q, { nearestTarget: 3n }))).toBe("under-floor");
  });

  it("reports a cross-border send the launcher would refuse as skipped", () => {
    const q = query({ action: "send_picked_target", actionValue: 100, targetId: 42n, targetIsSun: true });
    // In-galaxy 500 probes is five super-probes; across a border they arrive as 50.
    expect(actionOutcome(q, factsFor(q))).toBe("change");
    expect(actionOutcome(q, factsFor(q, { toll: 90 }))).toBe("under-floor");
    // An unreachable galaxy takes no payload at all, however large.
    expect(actionOutcome(q, factsFor(q, { toll: 100, probes: Number.MAX_SAFE_INTEGER })))
      .toBe("under-floor");
  });

  it("reports a cross-border relay under the threshold floor as skipped", () => {
    const q = query({ action: "relay_picked_target", actionValue: 100, targetId: 42n, targetIsSun: true });
    expect(actionOutcome(q, factsFor(q))).toBe("change");
    expect(actionOutcome(q, factsFor(q, { toll: 90 }))).toBe("under-floor");
    const raised = { ...q, actionValue: 1000 };
    expect(actionOutcome(raised, factsFor(raised, { toll: 90 }))).toBe("change");
    // Into an unreachable galaxy there is no threshold at all, so every relay skips.
    expect(actionOutcome(raised, factsFor(raised, { toll: 100 }))).toBe("under-floor");
  });

  it("never discounts a relay floor", () => {
    // Deliberate asymmetry with the send floor: a relay fires for as long as it is set,
    // so a floor priced at today's discount would keep firing after the sun that granted
    // it changed hands.
    for (const toll of [0, 50, 90, 99]) {
      expect(relayThresholdRange("planet->sun", toll)![0])
        .toBe(tieredThresholdFloor(SUPERPROBE_COST, toll));
    }
    // A planet target converts nothing, so the non-tiered range.
    expect(relayThresholdRange("planet->planet", 0))
      .toEqual([ATTACK_THRESHOLD_MIN, ATTACK_THRESHOLD_MAX]);
    // No pairing has a range into a galaxy nothing crosses into.
    for (const kind of LAUNCH_KINDS) {
      expect(relayThresholdRange(kind, 100), kind).toBeNull();
    }
  });
});

describe("unclaimed-target actions", () => {
  const UNCLAIMED = [
    "send_nearest_neutral_planet",
    "send_nearest_neutral_sun",
    "send_nearest_neutral_sun_from_sun",
  ];

  it("hands the count to the server instead of guessing", () => {
    for (const id of UNCLAIMED) {
      expect(getAction(id)!.serverPreview, id).toBe(true);
    }
    // Everything the local evaluator can judge stays local.
    expect(getAction("send_nearest_sun")!.serverPreview).toBeUndefined();
  });

  it("still counts as a change without a locally known target", () => {
    // The client has no unclaimed bodies subscribed, so nearestTarget is always 0n.
    // Mirroring the server's zero-target no-op here would report a confident zero and
    // disable Apply, which is why these actions deliberately skip that guard.
    const b = facts({ probes: 50_000, nearestTarget: 0n });
    for (const id of UNCLAIMED) {
      expect(actionOutcome(query({ action: id, actionValue: 100 }), b), id).toBe("change");
    }
    // The friendly-sun send does mirror the server, because it can.
    expect(actionOutcome(query({ action: "send_nearest_sun", actionValue: 100 }), b)).toBe("noop");
  });

  it("applies the conversion floor of the tier it attacks", () => {
    // Planet→sun converts 100:1: 50 probes arrive as nothing.
    const low = query({ action: "send_nearest_neutral_sun", actionValue: 10 });
    const high = query({ action: "send_nearest_neutral_sun", actionValue: 20 });
    expect(actionOutcome(low, factsFor(low, { probes: 500 }))).toBe("under-floor");
    expect(actionOutcome(high, factsFor(high, { probes: 500 }))).toBe("change");
    // Planet→planet stays in tier, so 50 probes is a real attack.
    const samesTier = query({ action: "send_nearest_neutral_planet", actionValue: 10 });
    expect(actionOutcome(samesTier, factsFor(samesTier, { probes: 500 }))).toBe("change");
  });

  it("needs no map pick and takes a percentage", () => {
    for (const id of UNCLAIMED) {
      const def = getAction(id)!;
      expect(def.target, id).toBeUndefined();
      // The unit is display text and lives in the catalogue now; what the registry has
      // to get right is the range that makes it a percentage.
      expect(def.operand?.min, id).toBe(1);
      expect(def.operand?.max, id).toBe(100);
      expect(def.confirm, id).toBe(true);
    }
  });

  it("is listed and accepted now that CPU prices it", () => {
    for (const id of UNCLAIMED) {
      const def = getAction(id)!;
      expect(actionsFor(def.subjects[0]).map((a) => a.id), id).toContain(id);
      expect(validate(query({ subject: def.subjects[0], action: id, actionValue: 50 })), id)
        .toBeNull();
    }
  });

  it("costs more CPU than any action that does not resolve its own target", () => {
    // Attacking a chosen player is dearer still, so the bar is every action that
    // aims at something the player already picked, not every action outright.
    const ordinary = ACTIONS.filter(
      (a) => !UNCLAIMED.includes(a.id) && a.id !== "send_nearest_player_planet"
    ).map((a) => actionCpuCost(a.id));
    for (const id of UNCLAIMED) {
      expect(actionCpuCost(id), id).toBeGreaterThan(Math.max(...ordinary));
    }
  });

  it("costs no local spatial work", () => {
    // Unlike the friendly-sun actions, there is nothing in the cache to search.
    for (const id of UNCLAIMED) {
      expect(factNeeds(query({ action: id })).nearestTarget, id).toBe(false);
    }
    expect(factNeeds(query({ action: "send_nearest_sun" })).nearestTarget).toBe(true);
  });

  it("belongs to one subject each", () => {
    expect(getAction("send_nearest_neutral_planet")!.subjects).toEqual(["planet"]);
    expect(getAction("send_nearest_neutral_sun")!.subjects).toEqual(["planet"]);
    expect(getAction("send_nearest_neutral_sun_from_sun")!.subjects).toEqual(["sun"]);
  });
});

describe("attacking a chosen player", () => {
  const ACTION = "send_nearest_player_planet";
  const SOMEONE = "ab".repeat(32);

  it("needs a player before it will run", () => {
    const without = query({ action: ACTION, actionValue: 50 });
    expect(validate(without)).not.toBeNull();
    expect(validate({ ...without, targetPlayerHex: SOMEONE })).toBeNull();
  });

  it("drops a player left over from a previous action", () => {
    // The panel keeps one query object, so switching action leaves the old hex behind.
    // Reading it through `targetPlayerFor` means it cannot ride along on a request the
    // server would reject for carrying it.
    const other = query({ action: "set_upgrade_auto", targetPlayerHex: SOMEONE });
    expect(targetPlayerFor(other)).toBe("");
    expect(validate(other)).toBeNull();
    expect(targetPlayerFor(query({ action: ACTION, actionValue: 50, targetPlayerHex: SOMEONE })))
      .toBe(SOMEONE);
  });

  it("is a planet-subject send the server counts", () => {
    const def = getAction(ACTION)!;
    expect(def.subjects).toEqual(["planet"]);
    expect(def.targetPlayer).toBe(true);
    expect(def.serverPreview).toBe(true);
    expect(def.confirm).toBe(true);
    // Resolved per body, so nothing is picked on the map.
    expect(def.target).toBeUndefined();
  });

  it("costs the hostile rate", () => {
    expect(actionCpuCost(ACTION)).toBe(CPU_HOSTILE_TARGET_COST);
  });

  it("still counts as a change without a locally known target", () => {
    // Other players' planets are not subscribed either, so the same optimistic rule as
    // the unclaimed sends applies until `previewCommand` answers.
    const q = query({ action: ACTION, actionValue: 100, targetPlayerHex: SOMEONE });
    expect(actionOutcome(q, factsFor(q, { probes: 5000, nearestTarget: 0n }))).toBe("change");
  });

  it("costs no local spatial work", () => {
    expect(factNeeds(query({ action: ACTION })).nearestTarget).toBe(false);
  });
});

describe("tally", () => {
  it("separates matched, changed and skipped", () => {
    const bodies = [
      facts({ id: 1n, probes: 5000, hasUpgradeAuto: false }),
      facts({ id: 2n, probes: 5000, hasUpgradeAuto: true }), // matches, no-op
      facts({ id: 3n, probes: 10, hasUpgradeAuto: false }), // filtered out
    ];
    const q = query({ action: "set_upgrade_auto", filters: [cmp("probes_gt", 100)] });
    const { tally: counts, matches } = tally(q, bodies);
    expect(counts).toMatchObject({ matched: 2, changed: 1, skipped: 0 });
    expect(matches.map((m) => m.id)).toEqual([1n, 2n]);
  });

  it("counts below-floor sends separately from no-ops", () => {
    const q = query({ action: "send_nearest_sun", actionValue: 10 });
    const bodies = [
      factsFor(q, { id: 1n, probes: 500, nearestTarget: 3n }), // 10% = 50, under floor
      factsFor(q, { id: 2n, probes: 5000, nearestTarget: 3n }), // 10% = 500, fine
      factsFor(q, { id: 3n, probes: 5000, nearestTarget: 0n }), // nowhere to send
    ];
    expect(tally(q, bodies).tally).toMatchObject({ matched: 3, changed: 1, skipped: 1 });
  });
});

describe("sortMatches", () => {
  const rows = [
    facts({ id: 10n, level: 4, probes: 300 }),
    facts({ id: 9n, level: 7, probes: 300 }),
    facts({ id: 100n, level: 1, probes: 900 }),
  ];

  it("orders by probes, biggest first, by default", () => {
    expect(DEFAULT_MATCH_SORT).toEqual({ key: "probes", dir: "desc" });
    expect(sortMatches(rows, DEFAULT_MATCH_SORT).map((m) => m.id)).toEqual([100n, 9n, 10n]);
  });

  it("reverses on direction", () => {
    expect(sortMatches(rows, { key: "probes", dir: "asc" }).map((m) => m.probes)).toEqual([
      300, 300, 900,
    ]);
    expect(sortMatches(rows, { key: "level", dir: "desc" }).map((m) => m.level)).toEqual([7, 4, 1]);
    expect(sortMatches(rows, { key: "level", dir: "asc" }).map((m) => m.level)).toEqual([1, 4, 7]);
  });

  it("compares ids as numbers, not as text", () => {
    // The ids are bigint, so "100" sorting before "9" is the mistake a string compare or a
    // subtraction into Number would make.
    expect(sortMatches(rows, { key: "id", dir: "asc" }).map((m) => m.id)).toEqual([9n, 10n, 100n]);
    expect(sortMatches(rows, { key: "id", dir: "desc" }).map((m) => m.id)).toEqual([100n, 10n, 9n]);
  });

  it("breaks ties on the id, ascending, whichever way the column runs", () => {
    // Probe counts and levels tie constantly. Without the tie-break the rows under one
    // would keep the cache order, which moves on its own as the cache is written.
    const tied = [facts({ id: 3n, probes: 300 }), facts({ id: 1n, probes: 300 })];
    expect(sortMatches(tied, { key: "probes", dir: "desc" }).map((m) => m.id)).toEqual([1n, 3n]);
    expect(sortMatches(tied, { key: "probes", dir: "asc" }).map((m) => m.id)).toEqual([1n, 3n]);
  });

  it("leaves the input alone", () => {
    const before = rows.map((m) => m.id);
    sortMatches(rows, { key: "id", dir: "desc" });
    expect(rows.map((m) => m.id)).toEqual(before);
  });
});

describe("encoding", () => {
  it("maps ids to the wire ops the server expects", () => {
    const q = query({
      subject: "planet",
      filters: [cmp("probes_gt", 100), flag("no_upgrade_auto")],
      action: "relay_nearest_sun",
      actionValue: 1000,
    });
    const wire = encode(q);
    expect(wire.subject).toBe(0);
    expect(wire.action).toBe(getAction("relay_nearest_sun")!.op);
    expect(wire.actionValue).toBe(1000);
    expect(wire.filters).toEqual([
      { op: getFilter("probes_gt")!.op, values: [100n] },
      { op: getFilter("no_upgrade_auto")!.op, values: [] },
    ]);
  });

  it("encodes the sun subject and its target", () => {
    const q = query({
      subject: "sun",
      action: "send_picked_sun",
      actionValue: 25,
      targetId: 88n,
      targetIsSun: true,
    });
    const wire = encode(q);
    expect(wire.subject).toBe(1);
    expect(wire.targetId).toBe(88n);
    expect(wire.targetIsSun).toBe(true);
  });

  it("truncates fractional operands rather than sending a float", () => {
    const wire = encode(query({ filters: [cmp("probes_gt", 100.9)] }));
    expect(wire.filters[0].values).toEqual([100n]);
  });

  it("round-trips a query through a saved preset", () => {
    // What loading a preset does. A drift between the two halves would restore a
    // different sweep from the one the player saved, silently.
    const cases: Query[] = [
      query({
        subject: "planet",
        filters: [cmp("probes_gt", 100), flag("no_upgrade_auto")],
        action: "relay_nearest_sun",
        actionValue: 1000,
      }),
      query({
        subject: "planet",
        filters: [{ id: "within_radius", values: [-40, 75, 300] }],
        action: "send_picked_target",
        actionValue: 50,
        targetId: 12n,
        targetIsSun: false,
      }),
      query({
        subject: "sun",
        action: "send_black_hole",
        actionValue: 25,
      }),
      query({
        subject: "blackhole",
        filters: [cmp("sun_control_gte", 60)],
        action: "select_on_map",
      }),
    ];
    for (const q of cases) {
      expect(decode(encode(q), targetPlayerFor(q))).toEqual(q);
    }
  });

  it("keeps a target player only for the action that reads one", () => {
    const aimed = query({ action: "send_nearest_player_planet", actionValue: 50 });
    expect(decode(encode(aimed), "ab12")?.targetPlayerHex).toBe("ab12");
    // A hex stored beside an action that takes no player is dropped rather than riding
    // along into a request the server would reject.
    const unaimed = query({ action: "relay_nearest_sun", actionValue: 1000 });
    expect(decode(encode(unaimed), "ab12")?.targetPlayerHex).toBe("");
  });

  it("returns null for an op this build does not know", () => {
    const q = encode(query({ filters: [cmp("probes_gt", 100)] }));
    expect(decode({ ...q, filters: [{ op: 254, values: [] }] }, "")).toBeNull();
    expect(decode({ ...q, action: 254 }, "")).toBeNull();
    expect(decode({ ...q, subject: 254 }, "")).toBeNull();
  });
});

describe("nearestSun", () => {
  const at = (id: bigint, x: number, y: number) => ({ id, x, y, galaxyId: 1n });

  it("picks the closest sun", () => {
    expect(nearestSun([at(7n, 50, 0), at(3n, 5, 0)], 0, 0)).toBe(3n);
  });

  it("returns 0 for an empty candidate list", () => {
    // A galaxy with no friendly sun leaves the action a no-op rather than an error.
    expect(nearestSun([], 0, 0)).toBe(0n);
  });

  it("breaks a tie on the lowest id, whatever order the candidates arrive in", () => {
    // This side walks the local row cache and the server walks a btree index, so a
    // first-wins tie-break let the two resolve two equidistant suns differently: the
    // preview named one target and Apply used the other. Mirror of the Rust
    // `nearest_sun_id_breaks_a_tie_on_the_lowest_id`.
    const low = at(4n, 10, 0);
    const high = at(9n, -10, 0);
    expect(nearestSun([low, high], 0, 0)).toBe(4n);
    expect(nearestSun([high, low], 0, 0)).toBe(4n);
  });
});

describe("CPU", () => {
  const T0 = 1_700_000_000_000;

  it("gains one point per regen interval", () => {
    expect(computeCpu(0, T0, T0 + 10 * CPU_REGEN_INTERVAL_MS, 0)).toBe(10);
  });

  it("does not round the partial interval away", () => {
    // The stored value only moves a whole point at a time, so a half interval is still
    // the value before it. Mirror of the Rust `cpu_regen_preserves_the_partial_interval`.
    const half = CPU_REGEN_INTERVAL_MS / 2;
    expect(computeCpu(100, T0, T0 + half, 0)).toBe(100);
    expect(computeCpu(100, T0, T0 + 2 * half, 0)).toBe(101);
    expect(computeCpuFraction(100, T0, T0 + half, 0)).toBeCloseTo(0.5);
  });

  it("clamps at a full pool, and an unstamped tick reads as full", () => {
    expect(computeCpu(CPU_MAX - 1, 0, T0, 0)).toBe(CPU_MAX);
    // A player who has never run a command: the server's column default is (0, 0).
    expect(computeCpu(0, 0, T0, 0)).toBe(CPU_MAX);
    // Nothing to creep toward once it is full, so the bar holds still.
    expect(computeCpuFraction(0, 0, T0, 0)).toBe(0);
  });

  it("never goes backwards on a tick in the future", () => {
    expect(computeCpu(50, T0 + 5_000, T0, 0)).toBe(50);
  });

  it("regens two points per second, and 1,500 unclaimed planets fill a pool", () => {
    expect(CPU_REGEN_INTERVAL_MS).toBe(500);
    expect(CPU_MAX / actionCpuCost("send_nearest_neutral_planet")).toBe(1_500);
  });

  it("prices a change aimed at another player at the hostile rate", () => {
    expect(bodyCpuCost("send_picked_target", false)).toBe(1);
    expect(bodyCpuCost("send_picked_target", true)).toBe(CPU_HOSTILE_TARGET_COST);
    expect(bodyCpuCost("relay_black_hole", true)).toBe(CPU_HOSTILE_TARGET_COST);
    expect(bodyCpuCost("send_nearest_neutral_sun", false)).toBe(actionCpuCost("send_nearest_neutral_sun"));
  });

  it("totals a tally body by body, in id order", () => {
    const q = query({ subject: "sun", action: "relay_black_hole", actionValue: 50 });
    const own = facts({ id: 9n, nearestTarget: 1n, hasAttackAuto: false });
    const enemy = facts({ id: 3n, nearestTarget: 2n, hasAttackAuto: false, targetHostile: true });
    const { tally: t } = tally(q, [own, enemy]);
    expect(t.changed).toBe(2);
    expect(t.cpu).toBe(1 + CPU_HOSTILE_TARGET_COST);
    // Body 3 comes first on the server, and it is the dear one.
    expect(t.firstCost).toBe(CPU_HOSTILE_TARGET_COST);
    expect(t.costs).toEqual([CPU_HOSTILE_TARGET_COST, 1]);
  });

  it("runs a partial command on as many whole changes as the pool covers, in order", () => {
    const H = CPU_HOSTILE_TARGET_COST;
    const t = { changed: 4, cpu: 3 + H, firstCost: 1, costs: [1, 1, H, 1] };
    expect(partialFit(t, 3 + H)).toBe(4);
    // Stops at the first change it cannot pay for, even with cheaper ones after it.
    expect(partialFit(t, 10)).toBe(2);
    expect(partialFit({ ...t, firstCost: H, costs: [H, 1, 1, 1] }, 10)).toBe(0);
    // The server's count has no per-change prices: estimated from the average.
    expect(partialFit({ changed: 5, cpu: 100, firstCost: 20 }, 60)).toBe(3);
    expect(partialFit({ changed: 5, cpu: 100, firstCost: 20 }, 19)).toBe(0);
  });

  it("charges nothing for the client-only action", () => {
    // `select_on_map` never reaches the server, so it must never be priced.
    expect(actionCpuCost("select_on_map")).toBe(0);
  });

  it("says how long an unaffordable command has to wait", () => {
    expect(cpuWaitMs(500, 500, T0, 0)).toBe(0);
    expect(cpuWaitMs(500, 600, T0, 0)).toBe(100 * CPU_REGEN_INTERVAL_MS);
    // Past a full pool no wait helps; the player has to narrow the filter.
    expect(cpuWaitMs(0, CPU_MAX + 1, T0, 0)).toBe(Infinity);
  });

  it("doubles the regen while the boost runs, and not the pool", () => {
    const hour = 3_600_000;
    expect(CPU_BOOST_INTERVAL_MS).toBe(CPU_REGEN_INTERVAL_MS / 2);
    expect(cpuRegenPerMin(T0 + hour, T0)).toBe(2 * CPU_REGEN_PER_MIN);
    expect(cpuRegenPerMin(T0 - 1, T0)).toBe(CPU_REGEN_PER_MIN);
    expect(computeCpu(0, T0, T0 + 10_000, T0 + hour)).toBe(40);
    expect(computeCpu(0, 0, T0, T0 + hour)).toBe(CPU_MAX);
  });

  it("waits at the boosted rate until the boost ends, then at the base rate", () => {
    // 4 s of boost left is 16 points; the other 4 come at two a second.
    expect(cpuWaitMs(0, 16, T0, T0 + 4_000)).toBe(16 * CPU_BOOST_INTERVAL_MS);
    expect(cpuWaitMs(0, 20, T0, T0 + 4_000)).toBe(4_000 + 4 * CPU_REGEN_INTERVAL_MS);
  });

  it("prices a boost only when it is in the catalogue", () => {
    expect(boostSpec(BOOST_CPU_REGEN)?.multiplierPct).toBe(200);
    expect(boostSpec(200)).toBeNull();
  });
});

describe("watches", () => {
  it("are quiet for the dedup window after an alert, and never before the first", () => {
    expect(watchQuietUntil(0, 5_000)).toBeNull();
    expect(watchQuietUntil(1_000, 1_000 + WATCH_DEDUP_MS - 1)).toBe(1_000 + WATCH_DEDUP_MS);
    // The window is exclusive of its end, as on the server.
    expect(watchQuietUntil(1_000, 1_000 + WATCH_DEDUP_MS)).toBeNull();
  });

  it("offer a watch on every subject, scheduled only, with a threshold of at least one", () => {
    const notify = getAction("notify");
    expect(notify?.scheduleOnly).toBe(true);
    expect(notify?.operand?.min).toBe(1);
    for (const subject of ["planet", "sun", "blackhole", "base"] as const) {
      expect(actionsFor(subject).some((a) => a.id === "notify"), subject).toBe(true);
    }
    // Black holes still open on selecting, as before they had a second action.
    expect(actionsFor("blackhole")[0].id).toBe("select_on_map");
  });
});

describe("triggers", () => {
  it("know which queries only a trigger can run", () => {
    const base = { action: "set_upgrade_auto", filters: [] as { id: string }[] };
    expect(queryNeedsTrigger(base)).toBe(false);
    expect(queryNeedsTrigger({ ...base, action: "send_trigger_target" })).toBe(true);
    expect(queryNeedsTrigger({ ...base, filters: [{ id: "near_trigger" }] })).toBe(true);
  });

  it("list every event the server accepts, each once", () => {
    const kinds = TRIGGERS.map((tr) => tr.kind);
    expect(new Set(kinds).size).toBe(kinds.length);
    expect(kinds).not.toContain(0);
  });
});
