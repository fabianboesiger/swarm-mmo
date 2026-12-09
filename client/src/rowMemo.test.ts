import { describe, expect, it } from "vitest";
import { RowMemo } from "./rowMemo";

describe("RowMemo", () => {
  it("computes a row once per key, and again for a replaced row or a new key", () => {
    const memo = new RowMemo<number>();
    let calls = 0;
    const compute = (r: { v: number }) => { calls++; return r.v * 2; };
    const row = { v: 1 };
    memo.begin("a");
    expect(memo.get(row, compute)).toBe(2);
    expect(memo.get(row, compute)).toBe(2);
    expect(calls).toBe(1);

    // The SDK replaces a row on update; the new object is a miss even with the old key.
    memo.begin("a");
    expect(memo.get({ v: 5 }, compute)).toBe(10);
    expect(memo.get(row, compute)).toBe(2);
    expect(calls).toBe(2);

    memo.begin("b");
    expect(memo.get(row, compute)).toBe(2);
    expect(calls).toBe(3);
  });

  it("refuses a lookup before the first pass has named its key", () => {
    expect(() => new RowMemo<number>().get({}, () => 1)).toThrow();
  });
});
