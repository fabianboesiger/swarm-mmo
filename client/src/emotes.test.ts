import { describe, expect, it } from "vitest";
import { EMOTE_COUNT, EMOTE_PRICE_CREDITS } from "./balance.generated";
import {
  EMOTES,
  EMOTE_LIFETIME_MS,
  ITEM_KIND_EMOTE,
  emoteAlpha,
  emoteRowState,
  emoteTarget,
  targetBody,
  usableEmotes,
} from "./emotes";
import { en } from "./i18n/en";
import { BODY_KINDS } from "./targeting";

describe("the emote registry", () => {
  it("has one entry per emote the server accepts", () => {
    expect(EMOTES.length).toBe(EMOTE_COUNT);
  });

  it("numbers every entry by its index, which is the id the server stores", () => {
    EMOTES.forEach((e, i) => expect(e.id).toBe(i));
  });

  it("gives every emote a distinct slug", () => {
    expect(new Set(EMOTES.map((e) => e.slug)).size).toBe(EMOTES.length);
  });

  it("gives every emote a label in the catalogue", () => {
    for (const e of EMOTES) expect(typeof en[e.labelKey]).toBe("string");
  });

  it("prices every emote explicitly, so none is free or cheap by omission", () => {
    for (const e of EMOTES) expect(EMOTE_PRICE_CREDITS[e.id], `emote ${e.slug}`).toBeDefined();
  });
});

describe("usableEmotes", () => {
  const me = "aa";
  const free = EMOTES.filter((e) => EMOTE_PRICE_CREDITS[e.id] === 0).map((e) => e.id);

  it("includes every free emote with no unlocks at all", () => {
    expect([...usableEmotes([], me)].sort()).toEqual(free.sort());
  });

  it("adds an emote the player unlocked, and ignores other players and other kinds", () => {
    const usable = usableEmotes(
      [
        { playerHex: me, itemKind: ITEM_KIND_EMOTE, itemId: 40 },
        { playerHex: "bb", itemKind: ITEM_KIND_EMOTE, itemId: 41 },
        { playerHex: me, itemKind: 1, itemId: 42 },
      ],
      me,
    );
    expect(usable.has(40)).toBe(true);
    expect(usable.has(41)).toBe(false);
    expect(usable.has(42)).toBe(false);
  });
});

describe("emoteRowState", () => {
  it("shows a free emote as free whatever the account", () => {
    expect(emoteRowState(0, false, false, 0)).toEqual({ kind: "free" });
  });

  it("shows a bought emote as owned", () => {
    expect(emoteRowState(150, true, true, 0)).toEqual({ kind: "owned" });
  });

  it("offers a paid emote for sale, enabled only for a verified account that can afford it", () => {
    expect(emoteRowState(150, false, true, 150)).toEqual({ kind: "buy", price: 150, enabled: true });
    expect(emoteRowState(150, false, true, 149)).toEqual({ kind: "buy", price: 150, enabled: false });
    expect(emoteRowState(150, false, false, 1000)).toEqual({ kind: "buy", price: 150, enabled: false });
  });
});

describe("emoteAlpha", () => {
  const expires = 1_000_000;
  const setAt = expires - EMOTE_LIFETIME_MS;

  it("fades in after being set", () => {
    expect(emoteAlpha(setAt, expires, 200, 30_000)).toBe(0);
    expect(emoteAlpha(setAt + 100, expires, 200, 30_000)).toBeCloseTo(0.5);
    expect(emoteAlpha(setAt + 200, expires, 200, 30_000)).toBe(1);
  });

  it("fades out over the end of its life and is gone once expired", () => {
    expect(emoteAlpha(expires - 15_000, expires, 200, 30_000)).toBeCloseTo(0.5);
    expect(emoteAlpha(expires, expires, 200, 30_000)).toBe(0);
    expect(emoteAlpha(expires + 1, expires, 200, 30_000)).toBe(0);
  });
});

describe("emote targets", () => {
  it("round-trips every body kind", () => {
    for (const kind of BODY_KINDS) {
      expect(targetBody(emoteTarget(kind, 7n))).toEqual({ kind, id: 7n });
    }
  });
});
