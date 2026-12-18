/**
 * The keys that stand in for a turn of the send dial: a digit for a share of the garrison,
 * C for the exact send — the one that takes a target off its owner, or that buys a friendly
 * planet its next level.
 *
 * Held during a launch drag they decide the drop without ever opening the dial; pressed
 * while the dial is open they commit it. Both readings have to agree on what `0` means, so
 * the mapping lives here rather than being spelled out at each of the six places that read
 * it (the drag readout, the four drop branches, and the dial itself).
 */

/**
 * The share of the garrison a digit key sends, or `undefined` for any other key.
 *
 * `0` is all of it. A key that sent nothing would be no use, and the row of digits then
 * reads as one scale from 10% up to the whole stockpile.
 */
export function percentForDigitKey(key: string): number | undefined {
  if (key.length !== 1 || key < "0" || key > "9") return undefined;
  const d = Number(key);
  return d === 0 ? 100 : d * 10;
}

/**
 * The quick-send percentage among a set of held keys, or `undefined` when none is held.
 *
 * Holding two digits at once picks the lower one, `0` first: an arbitrary rule, but a fixed
 * one, so a drop never depends on which key the player happened to press first.
 */
export function heldQuickPercent(keys: ReadonlySet<string>): number | undefined {
  for (let d = 0; d <= 9; d++) {
    const pct = keys.has(String(d)) ? percentForDigitKey(String(d)) : undefined;
    if (pct !== undefined) return pct;
  }
  return undefined;
}

/** Whether a key is the exact-send modifier, in either case. */
export function isExactSendKey(key: string): boolean {
  return key === "c" || key === "C";
}

/** Whether the exact-send modifier is among a set of held keys. */
export function heldExactSend(keys: ReadonlySet<string>): boolean {
  return keys.has("c") || keys.has("C");
}

/**
 * The defend-send modifier: G, for guard. Sends exactly what keeps one of your planets
 * through every hostile swarm already flying at it. Not D, which pans the camera, and not B
 * or F, which toggle Select mode and the Focus panel.
 */
export function isDefendSendKey(key: string): boolean {
  return key === "g" || key === "G";
}

/** Whether the defend-send modifier is among a set of held keys. */
export function heldDefendSend(keys: ReadonlySet<string>): boolean {
  return keys.has("g") || keys.has("G");
}
