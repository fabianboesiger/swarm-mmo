import { describe, expect, it } from "vitest";
import { decodeRows, identityCell, numberCell, timestampCellMs } from "./sqlRows";
import { parseAttestationRows, parseLinkRows } from "./socketIdentity";

/** Copied from a SpacetimeDB 2.8.3 answer to `SELECT * FROM human_attestation2`. */
const ATTESTATIONS = [{
  schema: {
    elements: [
      { name: { some: "identity" }, algebraic_type: { Product: { elements: [{ name: { some: "__identity__" }, algebraic_type: { U256: [] } }] } } },
      { name: { some: "expires_at" }, algebraic_type: { Product: { elements: [{ name: { some: "__timestamp_micros_since_unix_epoch__" }, algebraic_type: { I64: [] } }] } } },
      { name: { some: "ip_key" }, algebraic_type: { String: [] } },
    ],
  },
  rows: [[["0xC20095dd9183da622dff926ec61ffefd772a11e31cc7383ea368155fe608a332"], [1798724393589927], "abc"]],
  total_duration_micros: 174,
}];

describe("reading /sql answers", () => {
  it("reads an attestation row as the server sends it", () => {
    // The timestamp is wrapped like the identity is. Read as a bare number, every row was
    // dropped and nobody ever counted as attested.
    expect(parseAttestationRows(ATTESTATIONS)).toEqual([{
      identityHex: "c20095dd9183da622dff926ec61ffefd772a11e31cc7383ea368155fe608a332",
      expiresAtMs: 1798724393590,
    }]);
  });

  it("reads identity links", () => {
    const data = [{ schema: { elements: [{ name: "identity" }, { name: "primary_identity" }] }, rows: [[["0xAA"], ["0xbb"]]] }];
    expect(parseLinkRows(data)).toEqual([{ deviceHex: "aa", primaryHex: "bb" }]);
  });

  it("takes rows that are already objects", () => {
    expect(decodeRows([{ rows: [{ a: 1 }, null, 3] }])).toEqual([{ a: 1 }]);
  });

  it("answers no rows for anything that is not a result", () => {
    for (const data of [null, undefined, [], [null], [{}], "error", [{ rows: "x" }]]) {
      expect(decodeRows(data)).toEqual([]);
    }
  });

  it("reads each cell wrapped or bare", () => {
    expect(identityCell("0xAB")).toBe("ab");
    expect(identityCell(["0xAB"])).toBe("ab");
    expect(identityCell(7)).toBeNull();
    expect(timestampCellMs([1_500_000])).toBe(1500);
    expect(timestampCellMs("1500000")).toBe(1500);
    expect(timestampCellMs(["-1000"])).toBe(-1);
    expect(timestampCellMs({})).toBeNull();
    expect(numberCell("12345678901")).toBe(12345678901);
    expect(numberCell([5])).toBe(5);
    expect(numberCell(null)).toBe(0);
  });
});
