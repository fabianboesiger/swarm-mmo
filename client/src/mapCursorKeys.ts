// The keyboard cursor on the galaxy map: what each key does. The canvas passes in what it
// knows (the loaded bodies, how to open a menu or the send dial) as `MapCursorDeps`, so the
// whole key map runs in a unit test against a hand-made layout.
//
// Sending uses the map's own selection rather than a cursor-only mark: Space adds the body
// under the cursor to the selection, and Enter on a target does what a tap there does, which
// with a selection live is to send it. A sighted player sees the selection rings the mouse
// would have drawn; a screen reader hears the same thing.
import type { TFunc } from "./i18n";
import type { Fmt } from "./i18n/format";
import type { Politeness } from "./announcer";
import {
  ARROW_COMPASS,
  compassWord,
  cycleOwn,
  describeBody,
  describeRadar,
  describeStep,
  describeWhereabouts,
  nearestBody,
  radar,
  sameBody,
  stepCursor,
  whereabouts,
  bearing,
  type ArrowDir,
  type BodyRef,
  type GalaxyDisk,
  type MapBody,
  type Relation,
} from "./mapCursor";

/** A hostile swarm on its way to one of your bodies. */
export interface IncomingSwarm {
  sourceX: number;
  sourceY: number;
  targetX: number;
  targetY: number;
  probes: number;
  arrivalMs: number;
}

export interface MapCursorDeps {
  t: TFunc;
  fmt: Fmt;
  now: number;
  /** Speak a sentence, and show it in the caption under the map. */
  say: (text: string, politeness?: Politeness) => void;
  /** Every body currently loaded, with its state brought up to now. */
  bodies: readonly MapBody[];
  galaxies: readonly GalaxyDisk[];
  incoming: readonly IncomingSwarm[];
  /** Middle of the view, in grid cells. */
  viewCenter: { x: number; y: number };
  /** Centre the camera on a grid position, keeping the zoom. */
  centerOn: (x: number, y: number) => void;
  /** Move the camera about one screen towards a direction, so the next area loads. */
  panToward: (dir: ArrowDir) => void;
  /** Centre on your empire, as the locate button does. */
  goHome: () => void;
  /** Open the ring a tap on one of your own bodies opens. False if it did not open. */
  openRing: (b: MapBody) => boolean;
  /** Send the live selection at `target`, as a tap does. False when there is none to send. */
  sendSelectionAt: (target: MapBody) => boolean;
  openOwnerCard: (ownerHex: string) => void;
  /** Toggle a body in the selection. The selection size after, or null for a kind that
   *  cannot be selected. */
  toggleSelected: (b: MapBody) => number | null;
  /** What sending the live selection at `target` would take. Null with no selection. */
  quoteSelection: (target: MapBody) => SelectionQuote | null;
}

/** A send from the selection: no pairing, nothing in reach, or the travel time (a range
 *  when the selection holds sources at different distances). */
export type SelectionQuote =
  | { kind: "cannot" }
  | { kind: "outOfRange" }
  | { kind: "time"; label: string };

export interface CursorState {
  cursor: BodyRef | null;
  /** Who held the cursor's body when it was last read, so a capture under it is said. */
  cursorRelation?: Relation;
}

export const EMPTY_CURSOR: CursorState = { cursor: null };

export interface KeyInput {
  key: string;
  shiftKey: boolean;
}

const ARROWS: Record<string, ArrowDir> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

function find(bodies: readonly MapBody[], ref: BodyRef | null): MapBody | null {
  if (!ref) return null;
  return bodies.find((b) => sameBody(b, ref)) ?? null;
}

/** Read a body, adding what a send from the selection would take when one is live. */
function withQuote(deps: MapCursorDeps, text: string, b: MapBody): string {
  const q = deps.quoteSelection(b);
  if (!q) return text;
  if (q.kind === "cannot") return `${text}. ${deps.t("cursor.cannotSend")}`;
  if (q.kind === "outOfRange") return `${text}. ${deps.t("cursor.outOfRange")}`;
  return `${text}. ${deps.t("cursor.sendTime", q.label)}`;
}

/** Put the cursor on a body: move the camera there and read it. */
function landOn(deps: MapCursorDeps, state: CursorState, b: MapBody, text: string): CursorState {
  deps.centerOn(b.x, b.y);
  deps.say(withQuote(deps, text, b));
  return { ...state, cursor: { kind: b.kind, id: b.id }, cursorRelation: b.relation };
}

/**
 * The cursor as the map gains focus: wherever it was, if that body is still loaded, else
 * the body nearest the middle of the view.
 */
export function enterMap(state: CursorState, deps: MapCursorDeps): CursorState {
  const b = find(deps.bodies, state.cursor) ?? nearestBody(deps.viewCenter, deps.bodies);
  const intro = deps.t("cursor.on");
  if (!b) {
    deps.say(`${intro} ${deps.t("cursor.empty")}`);
    return { ...state, cursor: null };
  }
  return landOn(deps, state, b, `${intro} ${describeBody(deps.t, deps.fmt, b)}`);
}

/**
 * Put the cursor on a body the mouse pressed, and read it. The camera stays where it is:
 * the player is already looking there.
 */
export function placeCursor(state: CursorState, deps: MapCursorDeps, ref: BodyRef): CursorState {
  const b = find(deps.bodies, ref);
  if (!b) return state;
  deps.say(withQuote(deps, describeBody(deps.t, deps.fmt, b), b));
  return { ...state, cursor: { kind: b.kind, id: b.id }, cursorRelation: b.relation };
}

/**
 * Handle one key press while the map has focus. Returns whether the key was the cursor's
 * (the caller then stops it reaching the panning and drag-modifier handling) and the new
 * state.
 */
export function handleMapCursorKey(
  e: KeyInput,
  state: CursorState,
  deps: MapCursorDeps,
): { handled: boolean; state: CursorState } {
  const { t, fmt, bodies } = deps;
  const here = find(bodies, state.cursor);
  const origin = here ?? deps.viewCenter;

  const dir = ARROWS[e.key];
  if (dir) {
    const accept = e.shiftKey && here ? (b: MapBody) => b.relation === here.relation : undefined;
    const next = stepCursor(here ?? origin, dir, bodies, accept);
    if (!next) {
      deps.say(t("cursor.nothing", compassWord(t, ARROW_COMPASS[dir])));
      deps.panToward(dir);
      return { handled: true, state };
    }
    return { handled: true, state: landOn(deps, state, next, describeStep(t, fmt, origin, next)) };
  }

  switch (e.key) {
    case "PageDown":
    case "PageUp": {
      const next = cycleOwn(state.cursor, bodies, e.key === "PageDown" ? 1 : -1);
      if (!next) {
        deps.say(t("cursor.noOwn"));
        return { handled: true, state };
      }
      return { handled: true, state: landOn(deps, state, next, describeStep(t, fmt, origin, next)) };
    }
    case "Home": {
      deps.goHome();
      const own = bodies.filter((b) => b.relation === "self");
      const strongest = own.reduce<MapBody | null>((best, b) => (!best || b.probes > best.probes ? b : best), null);
      if (!strongest) {
        deps.say(t("cursor.noOwn"));
        return { handled: true, state };
      }
      return { handled: true, state: landOn(deps, state, strongest, describeStep(t, fmt, origin, strongest)) };
    }
    case "r":
    case "R":
      deps.say(describeRadar(t, radar({ ...origin, ...state.cursor }, bodies)));
      return { handled: true, state };
    case "l":
    case "L": {
      const parts = [describeWhereabouts(t, whereabouts(origin, deps.galaxies))];
      const home = nearestBody(origin, bodies, (b) => b.relation === "self" && !sameBody(b, state.cursor));
      if (home) {
        const dx = home.x - origin.x;
        const dy = home.y - origin.y;
        parts.push(t("cursor.nearestOwn", Math.round(Math.hypot(dx, dy)), compassWord(t, bearing(dx, dy))));
      }
      if (here) parts.push(describeBody(t, fmt, here));
      deps.say(parts.join(". "));
      return { handled: true, state };
    }
    case "i":
    case "I": {
      const at = here && here.relation === "self"
        ? deps.incoming.filter((s) => s.targetX === here.x && s.targetY === here.y)
        : [];
      const list = (at.length > 0 ? at : deps.incoming).slice().sort((a, b) => a.arrivalMs - b.arrivalMs);
      if (list.length === 0) {
        deps.say(t("cursor.incomingNone"));
        return { handled: true, state };
      }
      const lines = list.slice(0, 5).map((s) => {
        const dx = s.sourceX - s.targetX;
        const dy = s.sourceY - s.targetY;
        const target = bodies.find((b) => b.x === s.targetX && b.y === s.targetY && b.relation === "self");
        return t(
          "cursor.incomingOne",
          s.probes,
          compassWord(t, bearing(dx, dy)),
          Math.max(0, Math.round((s.arrivalMs - deps.now) / 1000)),
          target ? describeBody(t, fmt, target) : "",
        );
      });
      deps.say([t("cursor.incoming", list.length), ...lines].join(". "), "assertive");
      return { handled: true, state };
    }
    case " ": {
      if (!here) return { handled: true, state };
      const size = deps.toggleSelected(here);
      if (size === null) deps.say(t("cursor.cannotSelect"));
      else deps.say(t("cursor.selection", size));
      return { handled: true, state };
    }
    case "Enter": {
      if (!here) return { handled: true, state };
      // A tap: with a selection, it sends (your own bodies included, as a reinforce);
      // without one, your own body opens its ring and anyone else's opens the owner card.
      if (deps.sendSelectionAt(here)) return { handled: true, state };
      if (here.relation === "self") {
        if (!deps.openRing(here)) deps.say(t("cursor.noMenu"));
        return { handled: true, state };
      }
      if (here.ownerHex) deps.openOwnerCard(here.ownerHex);
      else deps.say(describeBody(t, fmt, here));
      return { handled: true, state };
    }
    // Escape is the canvas's: it backs out of menus, the selection and box select before it
    // leaves cursor mode, and only the canvas knows which of those are open.
    default:
      return { handled: false, state };
  }
}

/**
 * What to say when the body under the cursor has changed hands since it was last read. A
 * cursor body that is merely not loaded (the camera was panned away by hand) is kept,
 * silently: it is read again once it streams back in.
 */
export function reconcileCursor(
  state: CursorState,
  bodies: readonly MapBody[],
  t: TFunc,
  fmt: Fmt,
): { state: CursorState; notice: string | null } {
  const c = find(bodies, state.cursor);
  if (!c || c.relation === state.cursorRelation) return { state, notice: null };
  const notice = state.cursorRelation ? t("cursor.changedHands", describeBody(t, fmt, c)) : null;
  return { state: { ...state, cursorRelation: c.relation }, notice };
}
