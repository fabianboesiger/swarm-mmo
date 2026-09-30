import { describe, expect, it } from "vitest";
import { MAX_BODY_NAME_LENGTH } from "./balance.generated";
import { bodyKey, bodyOfNamed, namedBody, renameErrorKind, validateBodyName } from "./bodyNames";

describe("bodyKey", () => {
  it("matches NamedBody::key on the server", () => {
    // The same vectors as `body_key_matches_the_client_mirror` in tests.rs.
    expect(bodyKey({ tag: "Planet", value: 5n })).toBe(5n);
    expect(bodyKey({ tag: "Sun", value: 5n })).toBe((1n << 56n) | 5n);
    expect(bodyKey({ tag: "Base", value: 5n })).toBe((2n << 56n) | 5n);
    expect(bodyKey({ tag: "BlackHole", value: 5n })).toBe((3n << 56n) | 5n);
  });

  it("refuses an id it cannot hold", () => {
    expect(() => bodyKey({ tag: "Planet", value: 1n << 56n })).toThrow();
  });
});

describe("namedBody", () => {
  it("round-trips every nameable kind", () => {
    for (const kind of ["planet", "sun", "base", "blackhole"] as const) {
      const target = namedBody(kind, 9n);
      expect(target).not.toBeNull();
      expect(bodyOfNamed(target!)).toEqual({ kind, id: 9n });
    }
  });

  it("has no name for a comet", () => {
    expect(namedBody("comet", 9n)).toBeNull();
  });
});

describe("validateBodyName", () => {
  it("trims and strips control characters like the server", () => {
    expect(validateBodyName("  Kepler\n ")).toEqual({ ok: true, name: "Kepler" });
  });

  it("treats a blank input as clearing the name", () => {
    expect(validateBodyName("   ")).toEqual({ ok: true, name: null });
  });

  it("counts characters, not UTF-16 units", () => {
    const astral = "\u{1F30C}".repeat(MAX_BODY_NAME_LENGTH);
    expect(astral.length).toBeGreaterThan(MAX_BODY_NAME_LENGTH);
    expect(validateBodyName(astral)).toEqual({ ok: true, name: astral });
    expect(validateBodyName("a".repeat(MAX_BODY_NAME_LENGTH + 1))).toEqual({ ok: false, reason: "length" });
  });
});

describe("renameErrorKind", () => {
  it("maps the server's messages", () => {
    expect(renameErrorKind("Name already taken")).toBe("taken");
    expect(renameErrorKind(`Name must be at most ${MAX_BODY_NAME_LENGTH} characters`)).toBe("length");
    expect(renameErrorKind("Verify your email to use premium features")).toBe("verify");
    expect(renameErrorKind("You don't own this body")).toBe("failed");
  });
});
