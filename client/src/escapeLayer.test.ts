import { describe, it, expect, vi } from "vitest";
import { createEscapeStack, type EscapeTarget } from "./escapeLayer";

function fakeTarget() {
  let listener: ((e: KeyboardEvent) => void) | null = null;
  const target: EscapeTarget = {
    addEventListener: (_t, fn) => { listener = fn; },
    removeEventListener: (_t, fn) => { if (listener === fn) listener = null; },
  };
  const press = (key: string) => {
    const e = { key, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() };
    listener?.(e as unknown as KeyboardEvent);
    return e;
  };
  return { target, press, bound: () => listener !== null };
}

describe("createEscapeStack", () => {
  it("closes only the most recently opened layer", () => {
    const { target, press } = fakeTarget();
    const s = createEscapeStack(target);
    const panel = vi.fn();
    const dialog = vi.fn();
    s.push(panel, 1100);
    const releaseDialog = s.push(dialog, 1100);

    press("Escape");
    expect(dialog).toHaveBeenCalledOnce();
    expect(panel).not.toHaveBeenCalled();

    releaseDialog();
    press("Escape");
    expect(panel).toHaveBeenCalledOnce();
  });

  it("stops a claimed Escape and leaves other keys and an empty stack alone", () => {
    const { target, press, bound } = fakeTarget();
    const s = createEscapeStack(target);
    expect(bound()).toBe(false);

    const release = s.push(vi.fn(), 0);
    expect(press("Escape").stopImmediatePropagation).toHaveBeenCalled();
    expect(press("Enter").stopImmediatePropagation).not.toHaveBeenCalled();

    release();
    expect(bound()).toBe(false);
    expect(s.depth).toBe(0);
  });

  it("releasing a layer below the top keeps the top in charge", () => {
    const { target, press } = fakeTarget();
    const s = createEscapeStack(target);
    const a = vi.fn();
    const b = vi.fn();
    const releaseA = s.push(a, 0);
    s.push(b, 0);
    releaseA();
    press("Escape");
    expect(b).toHaveBeenCalledOnce();
    expect(a).not.toHaveBeenCalled();
  });

  it("prefers the higher layer over the more recently opened one", () => {
    // A confirmation (2000) and the tips card (1900) that mounted in the same render, the
    // tips card last.
    const { target, press } = fakeTarget();
    const s = createEscapeStack(target);
    const confirm = vi.fn();
    const tips = vi.fn();
    s.push(confirm, 2000);
    s.push(tips, 1900);
    press("Escape");
    expect(confirm).toHaveBeenCalledOnce();
    expect(tips).not.toHaveBeenCalled();
  });
});
