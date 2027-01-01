// Which key presses the map may act on. The map listens on the window, so without this it
// also hears keys meant for whatever has focus: an arrow key that moves between the items
// of a planet's ring, or between the tabs of a panel, used to pan the camera as well.

/** Keys a focused control uses to move or activate. Ours only when nothing else has focus.
 *  Space is not one of them: held through a drag it is the automation modifier, which has
 *  to work wherever focus was left, like the digits. */
const NAVIGATION_KEYS: ReadonlySet<string> = new Set([
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "Home", "End", "PageUp", "PageDown",
  "Enter",
]);

/** The parts of an event target this rule reads. Structural, so a test needs no DOM. */
export interface KeyTarget {
  tagName?: string;
  isContentEditable?: boolean;
}

/** Whether a key press is typing into a field, which the map never acts on. */
export function isTextEntry(target: KeyTarget | null): boolean {
  const tag = target?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!target?.isContentEditable;
}

/** Whether focus is on the page itself or on the map, rather than on some control. */
export function focusOnMap(target: KeyTarget | null, map: { canvas: KeyTarget | null; body: KeyTarget | null }): boolean {
  return target === null || target === map.body || target === map.canvas;
}

/** Whether a press is a browser or system shortcut (Ctrl+C, Cmd+S, Ctrl and +), not a map
 *  key. macOS also sends no keyup for a letter pressed under Cmd, so a map that took the C of
 *  Cmd+C would hold it for every later drag. Escape is never a shortcut here. */
export function isShortcut(e: { key: string; ctrlKey: boolean; metaKey: boolean }): boolean {
  return (e.ctrlKey || e.metaKey) && e.key !== "Escape";
}

/**
 * Whether the map may act on `key`, pressed with focus on `target`.
 *
 * Letters, digits and symbols (WASD, B, +, -, the held 0-9, C and Space) are the map's wherever
 * focus is, outside a text field: a player who just clicked a top-bar button can still pan.
 * Navigation keys belong to the focused control, and reach the map only when focus is on
 * the page itself or on the map.
 */
export function mapOwnsKey(
  key: string,
  target: KeyTarget | null,
  map: { canvas: KeyTarget | null; body: KeyTarget | null },
): boolean {
  if (isTextEntry(target)) return false;
  if (!NAVIGATION_KEYS.has(key)) return true;
  return focusOnMap(target, map);
}
