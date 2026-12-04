import { describe, expect, it } from "vitest";

import { logTitle, parseLogDetail, renderLogDetail, renderLogRow } from "./logDetail.js";
import { DEFAULT_LOCALE } from "./i18n/locale.js";
import { makeT } from "./i18n/t.js";

const t = makeT(DEFAULT_LOCALE);

const MARK = "\u0001";
const SEP = "\u001F";
const payload = (key: string, ...args: string[]) => MARK + [key, ...args].join(SEP);

describe("parsing", () => {
  it("reads a key and its arguments", () => {
    expect(parseLogDetail(payload("log.sentProbes", "Ada", "12"))).toEqual({
      key: "log.sentProbes",
      args: ["Ada", "12"],
    });
  });

  it("reads a key with no arguments", () => {
    expect(parseLogDetail(payload("log.capturedNeutralPlanet"))).toEqual({
      key: "log.capturedNeutralPlanet",
      args: [],
    });
  });

  it("treats a row written before the change as a finished sentence", () => {
    // These are the rows already in the database. They hold the English the player has
    // already seen, and are shown as-is until MAX_LOGS_PER_PLAYER pruning retires them.
    expect(parseLogDetail("Ada sent 12 probes")).toBeNull();
    expect(renderLogDetail("Ada sent 12 probes", t)).toBe("Ada sent 12 probes");
  });

  it("survives a username containing the old delimiter", () => {
    // Clan rows used to be "{clan}|{sender}" and usernames are validated for length only,
    // so a player called "a|b" split the row into the wrong fields. The separator is a
    // control character now, and the Rust side strips control characters from arguments.
    const rendered = renderLogDetail(payload("log.clanInvite", "a|b", "Ada"), t);
    expect(rendered).toBe("a|b — Ada");
  });
});

describe("rendering", () => {
  it("composes a sentence from the payload", () => {
    expect(renderLogDetail(payload("log.sentProbes", "Ada", "12"), t)).toBe("Ada sent 12 probes");
    expect(renderLogDetail(payload("log.sentProbes", "Ada", "1"), t)).toBe("Ada sent 1 probe");
  });

  it("groups numbers for the reader's language", () => {
    expect(renderLogDetail(payload("log.sentProbes", "Ada", "12400"), t)).toBe(
      "Ada sent 12,400 probes",
    );
  });

  it("falls back to the arguments for a key it does not know", () => {
    // A row written by a server module newer than this bundle. Showing "Ada 12" beats
    // showing "log.somethingNew", and neither may throw: this runs in a list render.
    const detail = payload("log.somethingTheClientHasNotShippedYet", "Ada", "12");
    expect(() => renderLogDetail(detail, t)).not.toThrow();
    expect(renderLogDetail(detail, t)).toBe("Ada 12");
  });

  it("titles a row from its type, and falls back for an unknown one", () => {
    expect(logTitle("attacked", t)).toBe("Planet Attacked");
    expect(logTitle("bh_conquered", t)).toBe("Black Hole Conquered");
    expect(logTitle("something_new", t)).toBe("Event");
  });
});

describe("the sentences the Rust module used to compose", () => {
  // The module built these strings itself and stored them. These assertions pin the exact
  // English it produced, so the move to payloads is provably a change of mechanism and not
  // of wording. The Rust unit tests assert the payload; this asserts what it renders to,
  // which is what a player actually reads.
  it.each([
    [payload("log.sunIncoming", "Ada", "500"), "Ada launched 500 probes at your sun"],
    [payload("log.incoming", "Ada", "500"), "Ada launched 500 probes"],
    [payload("log.sentSuperProbes", "Ada", "5"), "Ada sent 5 super-probes"],
    [payload("log.sentMegaprobes", "Ada", "5"), "Ada sent 5 megaprobes"],
    [payload("log.bhIncoming", "Ada", "5"), "Ada launched 5 super-probes at the black hole"],
    [payload("log.sunConqueredFrom", "Ada"), "Conquered by super-probes from Ada"],
    [payload("log.capturedNeutralSun"), "Captured neutral sun with super-probes"],
    [payload("log.sunLostTo", "Ada"), "Lost to super-probe attack from Ada"],
    [payload("log.takenFrom", "Ada"), "Taken from Ada"],
    [payload("log.capturedNeutralPlanet"), "Captured neutral planet"],
    [payload("log.capturedNeutralBlackHole"), "Captured neutral black hole"],
    [payload("log.lostTo", "Ada"), "Lost to Ada"],
    [payload("log.meteorite", "1"), "+1 credit"],
    [payload("log.meteorite", "3"), "+3 credits"],
    [payload("log.referral", "Ada", "1000", "100"), "Ada reached 1,000 energy. +100 credits"],
    // command_summary pluralised the noun in Rust with its own match arms.
    [payload("log.command", "planet", "1", "1"), "1 planet changed of 1 matched"],
    [payload("log.command", "planet", "3", "7"), "3 planets changed of 7 matched"],
    [payload("log.command", "sun", "1", "2"), "1 sun changed of 2 matched"],
    [payload("log.command", "sun", "4", "9"), "4 suns changed of 9 matched"],
    [
      payload("log.commandSkipped", "planet", "2", "5", "3"),
      "2 planets changed of 5 matched, 3 skipped as too small to land or held back",
    ],
    [
      payload("log.commandOutOfCpu", "planet", "3", "3"),
      "3 planets changed of 3 matched, stopped when CPU ran out",
    ],
    [
      payload("log.commandOutOfCpu", "planet", "2", "5", "3"),
      "2 planets changed of 5 matched, stopped when CPU ran out, 3 skipped as too small to land or held back",
    ],
  ])("%s", (detail, expected) => {
    expect(renderLogDetail(detail, t)).toBe(expected);
  });
});

describe("grouped rows", () => {
  it("adds the event count when repeats were merged into a row", () => {
    const detail = payload("log.sentProbes", "Slugcat", "320");
    expect(renderLogRow({ detail, eventCount: 14 }, t)).toBe("Slugcat sent 320 probes (14 times)");
  });

  it("leaves a single event as it was", () => {
    const detail = payload("log.sentProbes", "Slugcat", "5");
    expect(renderLogRow({ detail, eventCount: 1 }, t)).toBe("Slugcat sent 5 probes");
  });
});
