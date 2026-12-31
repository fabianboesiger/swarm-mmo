/** The parts of a React keydown event this reads. */
interface KeyPress {
  key: string;
  nativeEvent: { isComposing: boolean; keyCode: number };
}

/**
 * Whether a keydown is an Enter meant to submit the field. The Enter that accepts an input
 * method's suggestion (Chinese, Japanese, Korean) is not one: it arrives while composing, or
 * in Safari just after, marked only by key code 229.
 */
export const isSubmitEnter = (e: KeyPress): boolean =>
  e.key === "Enter" && !e.nativeEvent.isComposing && e.nativeEvent.keyCode !== 229;
