import { useEffect, useRef } from "react";

/**
 * Escape closes the top-most open layer (a side panel, a dialog, a popover) and nothing
 * else. Every layer registers here instead of binding its own window listener. "Top-most"
 * is the layer with the highest `zIndex`, which is what the player sees in front; among
 * equals, the one opened last.
 *
 * Separate capture-phase listeners on window cannot express "top-most wins": they run in
 * the order they were bound, so a side panel opened before a confirmation it spawned would
 * see Escape first and close underneath the dialog. One listener over an explicit stack
 * decides by stacking order instead. Opening order alone is not enough either: the tips,
 * patch notes and install prompt can all mount in the same render.
 *
 * The listener runs in the capture phase and stops the event, so GameCanvas's own Escape
 * handling ("close the menu, else clear the selection, else leave box select") only ever
 * sees an Escape no layer claimed. With the stack empty the key passes through untouched.
 */
export interface EscapeTarget {
  addEventListener(type: "keydown", fn: (e: KeyboardEvent) => void, capture: boolean): void;
  removeEventListener(type: "keydown", fn: (e: KeyboardEvent) => void, capture: boolean): void;
}

export function createEscapeStack(target: EscapeTarget) {
  // Mutable by design: the stack is the shared state between otherwise unrelated layers.
  // It is only touched through `push` and the returned release functions.
  const stack: { close: () => void; zIndex: number }[] = [];

  const top = () =>
    stack.reduce((best, e) => (e.zIndex >= best.zIndex ? e : best), stack[0]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || stack.length === 0) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    top().close();
  };

  return {
    /** Register a layer as open. The returned function unregisters it; call it once. */
    push(close: () => void, zIndex: number): () => void {
      if (stack.length === 0) target.addEventListener("keydown", onKey, true);
      const entry = { close, zIndex };
      stack.push(entry);
      return () => {
        const i = stack.indexOf(entry);
        if (i >= 0) stack.splice(i, 1);
        if (stack.length === 0) target.removeEventListener("keydown", onKey, true);
      };
    },
    get depth() {
      return stack.length;
    },
  };
}

const windowStack = typeof window === "undefined" ? null : createEscapeStack(window);

/**
 * While `open`, Escape calls `onClose`, unless a layer above this one is also open. Pass
 * the layer's own `zIndex`. `onClose` may change on every render; the latest one is called.
 */
export function useEscapeToClose(open: boolean, onClose: () => void, zIndex: number) {
  // Holds the latest callback so the layer keeps its place in the stack across renders;
  // re-registering on every render would move it to the top.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!open || !windowStack) return;
    return windowStack.push(() => closeRef.current(), zIndex);
  }, [open, zIndex]);
}
