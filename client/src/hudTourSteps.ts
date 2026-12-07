// The HUD tour's stops, kept apart from the component so tests and the e2e helpers can
// read them.
import type { Key } from "./i18n";

/** Set once the tour has been seen or skipped, so the first quest only starts it once. */
export const HUD_TOUR_DONE_KEY = "swarm_hud_tour_done";

/** The tour's stops: the HUD control each points at (by test id) and what it says. */
export const HUD_TOUR_STEPS: { target: string; copy: Key }[] = [
  { target: "resource-bar", copy: "tour.resources" },
  { target: "quest-panel", copy: "tour.goal" },
  { target: "btn-focus", copy: "tour.empire" },
  { target: "btn-help", copy: "tour.help" },
];

