/* eslint-disable react-refresh/only-export-components --
   `announce` and the host that speaks it are one feature: module state, so any part of the
   client can hand a screen reader a sentence without threading a callback through. */
import { useSyncExternalStore } from "react";

export type Politeness = "polite" | "assertive";

interface Message {
  text: string;
  /** Changes on every announcement, so the same sentence twice is read twice. */
  seq: number;
}

// Module state by design: one pair of live regions for the whole app. Written only by
// `announce`.
const current: Record<Politeness, Message | null> = { polite: null, assertive: null };
let seq = 0;
const listeners = new Set<() => void>();
let snapshot = { ...current };

/**
 * Have a screen reader read `text`. Polite waits for the reader to finish what it is
 * saying; assertive interrupts, for a refusal or a lost connection.
 *
 * Silent for a sighted player: the regions are visually hidden. Callers that also show the
 * text on screen hide that copy from assistive technology, so it is not read twice.
 */
export function announce(text: string, politeness: Politeness = "polite"): void {
  if (!text) return;
  current[politeness] = { text, seq: ++seq };
  snapshot = { ...current };
  for (const l of listeners) l();
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/**
 * The live regions. Rendered once and always mounted: a region inserted together with its
 * text is not announced by several screen reader and browser pairs, so the container has to
 * exist before anything is put in it. Each message is a fresh child, keyed by its sequence
 * number, which is what makes a repeat of the same text announced again.
 */
export function AnnouncerHost() {
  const msgs = useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
  return (
    <>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only" data-testid="announcer-polite">
        {msgs.polite && <span key={msgs.polite.seq}>{msgs.polite.text}</span>}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only" data-testid="announcer-assertive">
        {msgs.assertive && <span key={msgs.assertive.seq}>{msgs.assertive.text}</span>}
      </div>
    </>
  );
}
