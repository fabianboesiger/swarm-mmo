import { useEffect, type RefObject } from "react";

/** Everything Tab can land on inside a container, in document order. */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
  'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Where Tab (or Shift+Tab) goes from position `current` among `count` focusable elements,
 * wrapping at both ends. `current` is -1 when focus is not on any of them, in which case
 * Tab goes to the first and Shift+Tab to the last. Pure, for the unit test.
 */
export function nextFocusIndex(current: number, count: number, back: boolean): number {
  if (count === 0) return -1;
  if (current < 0) return back ? count - 1 : 0;
  return (current + (back ? count - 1 : 1)) % count;
}

function focusables(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  );
}

/**
 * Move keyboard focus into a layer while it is open, and give it back when it closes.
 *
 * On open: focus the first enabled `[data-autofocus]` inside `ref`, else the first
 * focusable, else the container itself (give it `tabIndex={-1}`). On close: focus goes back
 * to whatever had it before, if that is still on the page. With `trap`, Tab and Shift+Tab
 * wrap inside the container, for a modal that the rest of the page is inert behind; a side
 * panel passes `trap: false`, since the map beside it stays usable.
 *
 * A screen reader follows focus, so this is also what makes a dialog get read when it
 * opens rather than stay silent behind the element that opened it.
 */
export function useFocusLayer(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  { trap = true }: { trap?: boolean } = {},
) {
  useEffect(() => {
    if (!open) return;
    const container = ref.current;
    if (!container) return;
    const previous = document.activeElement as HTMLElement | null;
    const initial =
      container.querySelector<HTMLElement>("[data-autofocus]:not([disabled])") ??
      focusables(container)[0] ??
      container;
    initial.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (!trap || e.key !== "Tab") return;
      const items = focusables(container);
      if (items.length === 0) return;
      e.preventDefault();
      const i = items.indexOf(document.activeElement as HTMLElement);
      items[nextFocusIndex(i, items.length, e.shiftKey)].focus();
    };
    container.addEventListener("keydown", onKey);
    return () => {
      container.removeEventListener("keydown", onKey);
      if (previous && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [ref, open, trap]);
}
