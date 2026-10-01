/* eslint-disable react-refresh/only-export-components --
   `snapT` and `dialRelease` are this component's own lock-on and release rules, split out
   only so they can be tested without a DOM, and `valueToT` is the scale callers need to
   place a detent at a value. All belong next to the dial they describe; a separate module
   would hide them. */
import React, { useEffect, useId, useRef, useState } from "react";
import { useFocusLayer } from "./focusTrap";
import RadialCaption, { CAPTION_LINE_H } from "./RadialCaption";
import { safeAreaInsets } from "./safeArea";
import { clampRingCenter } from "./radialPlacement";
import { haptic } from "./haptics";
import { TEXT_COLOR, FONT_FAMILY, CYAN, Z_RADIAL } from "./constants";

// The arc is an open ring with a gap at the bottom (for the Cancel/Auto controls).
// Angles are in the SVG y-down convention: 0°=right, 90°=bottom, 180°=left, 270°=top.
// Wide enough that the three controls in the gap (Cancel, Auto, Send) sit clear of both
// ends of the arc: at 80° the Send button covered the 100% end, so a press meant for the
// full send could land on Send and launch the previous aim instead.
const GAP_DEG = 110;
const SWEEP_DEG = 360 - GAP_DEG; // arc travel
const START_DEG = 90 + GAP_DEG / 2; // left edge of the bottom gap
// Pointer must land within this many px of the ring to begin a drag.
const HIT_BAND = 36;
// `topLabel` is a headline plus one line of consequence. Fixed, so the caption knows
// its height without measuring.
const WARNING_LINES = 2;
// How close the pointer has to come before a detent takes it, in degrees of arc. About
// 10 px at the default radius: wide enough to fall into, narrow enough that the rest of
// the arc still runs free.
const SNAP_DEG = 6;
// Tick half-length in px, either side of the track.
const TICK_LEN = 5;
const TICK_LEN_EMPHASIS = 9;

export type RadialSliderMode = "percent" | "threshold";

/**
 * A value a single key press commits, given as the position the handle jumps to first. The
 * dial is modal, so while it is open the keyboard is the same control as the ring: pressing
 * one of these keys is a release on that position, guards and all.
 */
export interface RadialCommitKey {
  value: number;
  /** Passed through to `onCommit` exactly as a release on that detent would pass it. */
  snapId?: string;
}

/**
 * A position the dial locks onto. Given as an arc fraction rather than a value, because a
 * detent's whole point is that it can carry a position the pointer could never land on:
 * the attack dial's percent scale is integer, so the send that exactly captures a planet
 * usually sits between two reachable percentages.
 *
 * `id` comes back through `onCommit` and `centerLabel`, so a caller that put a detent
 * somewhere unreachable can act on the value it actually meant instead of the rounded one
 * the dial displays.
 */
export interface RadialSnap {
  /** Arc fraction in [0, 1]. Use the exported `valueToT` to convert from a value. */
  t: number;
  /** Identifies this detent to `onCommit` / `centerLabel`. */
  id?: string;
  /** Short word drawn outside the ring, so the detent is findable without dragging over it. */
  label?: string;
  /** Drawn longer and in the accent colour. */
  emphasis?: boolean;
}

/**
 * Nearest detent within `tol` of `raw`, else `raw` untouched. An emphasised detent wins a
 * tie, which only comes up when two sit within `2·tol` of each other.
 *
 * Pure and exported for the unit test: this is the whole feel of the control.
 */
export function snapT(
  raw: number,
  snaps: readonly RadialSnap[],
  tol: number,
): { t: number; id?: string } {
  let best: RadialSnap | undefined;
  let bestD = Infinity;
  for (const s of snaps) {
    const d = Math.abs(s.t - raw);
    if (d > tol) continue;
    if (d < bestD || (d === bestD && s.emphasis && !best?.emphasis)) {
      best = s;
      bestD = d;
    }
  }
  return best ? { t: best.t, id: best.id } : { t: raw };
}

/**
 * What lifting the pointer after a drag on the ring does. Releasing within the grab band
 * leaves the handle where it is, aimed; releasing further away than that, inside the ring
 * or outside it, puts the handle back where it was before the drag. Neither sends: the
 * dial only commits through its Send control or a commit key, so a thumb that brushes the
 * ring, or slides off it to think again, never launches anything.
 *
 * `dist` is the pointer's distance from the ring's centre.
 */
export function dialRelease(dist: number, radius: number, band: number): "aim" | "revert" {
  return Math.abs(dist - radius) <= band ? "aim" : "revert";
}

/**
 * Where a key moves the handle, as an arc fraction, or null for a key that is not a step.
 * Arrow keys make the smallest step (1% of the garrison, or a fiftieth of the logarithmic
 * threshold scale), PageUp/PageDown ten times that, Home/End the ends. Clamped to [0, 1].
 * Pure, for the unit test; the dial is a slider to a screen reader and this is its keyboard.
 */
export function stepT(t: number, key: string, mode: RadialSliderMode): number | null {
  const small = mode === "percent" ? 0.01 : 0.02;
  const delta =
    key === "ArrowRight" || key === "ArrowUp" ? small
      : key === "ArrowLeft" || key === "ArrowDown" ? -small
        : key === "PageUp" ? small * 10
          : key === "PageDown" ? -small * 10
            : null;
  if (key === "Home") return 0;
  if (key === "End") return 1;
  if (delta === null) return null;
  return Math.min(1, Math.max(0, t + delta));
}

function polar(cx: number, cy: number, r: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number) {
  const s = polar(cx, cy, r, startDeg);
  const e = polar(cx, cy, r, endDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  // sweep-flag 1: increasing angle (clockwise in y-down screen space).
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}

// Map the arc fraction t∈[0,1] to a value. `threshold` is logarithmic over
// [tMin, tMax] so the low end is fine-grained; `percent` is linear 1..100.
function tToValue(t: number, mode: RadialSliderMode, tMin: number, tMax: number): number {
  if (mode === "threshold") return Math.round(tMin * Math.pow(tMax / tMin, t));
  return Math.max(1, Math.round(t * 100));
}

/** Exported so callers can place a `RadialSnap` at a value without knowing the scale. */
export function valueToT(value: number, mode: RadialSliderMode, tMin: number, tMax: number): number {
  if (mode === "threshold") {
    const clamped = Math.min(tMax, Math.max(tMin, value));
    return Math.log(clamped / tMin) / Math.log(tMax / tMin);
  }
  return Math.min(1, Math.max(0, value / 100));
}

export default function RadialSlider({
  x: rawX,
  y: rawY,
  mode,
  initialValue,
  centerLabel,
  valueText,
  sliderLabel,
  topLabel,
  onCommit,
  onCancel,
  radius = 92,
  bottomControls,
  thresholdMin = 10,
  thresholdMax = 1000,
  snaps,
  commitKeys,
}: {
  x: number;
  y: number;
  mode: RadialSliderMode;
  initialValue?: number;
  centerLabel?: (value: number, snapId?: string) => React.ReactNode;
  /** The readout as a sentence, for a screen reader: what the slider's value means ("45%,
   *  about 120 arrive, 0:40"). Falls back to the bare value. */
  valueText?: (value: number, snapId?: string) => string;
  /** The slider's name to a screen reader ("Probes to send"). */
  sliderLabel?: string;
  /** Two lines of caption shown clear of the dial, on the same overlay surface as the
   *  radial menu's item details. Used for warnings that must be read before committing
   *  (e.g. the intergalactic probe loss). Never intercepts pointer events. */
  topLabel?: React.ReactNode;
  onCommit: (value: number, snapId?: string) => void;
  onCancel: () => void;
  radius?: number;
  /** The controls in the bottom gap. Given `commit`, which sends the value the handle is
   *  on through `onCommit`, exactly as Enter does; a Send control calls it. */
  bottomControls?: (commit: () => void) => React.ReactNode;
  /** Lower/upper bound of the logarithmic `threshold` dial (ignored in percent mode). */
  thresholdMin?: number;
  thresholdMax?: number;
  /** Positions the dial locks onto. See `RadialSnap`. */
  snaps?: readonly RadialSnap[];
  /** Keys that commit a value outright, by `KeyboardEvent.key`. See `RadialCommitKey`.
   *  Enter needs no entry: it always commits whatever the handle is already on. */
  commitKeys?: Readonly<Record<string, RadialCommitKey>>;
}) {
  // Opened at the body's screen position, which near a viewport edge puts part of the arc
  // — and with it part of the grab band — where no finger can reach. Clamped once here so
  // the drawn ring, the readout, the bottom controls and `tFromPointer`'s angle math all
  // share one centre; clamping only the drawing would commit a value the player never saw
  // under the handle. `HIT_BAND` is the widest thing hanging off the ring, wider than both
  // the detent labels and the bottom control row, so it sets the edge.
  const { x, y } = clampRingCenter(
    rawX,
    rawY,
    radius + HIT_BAND,
    typeof window === "undefined" ? Infinity : window.innerWidth,
    typeof window === "undefined" ? Infinity : window.innerHeight,
    safeAreaInsets(),
  );

  const [t, setT] = useState(() =>
    initialValue != null ? valueToT(initialValue, mode, thresholdMin, thresholdMax) : 1
  );
  const [snapId, setSnapId] = useState<string | undefined>(undefined);
  const draggingRef = useRef(false);
  // Where the handle was when the current drag began, for a release that reverts.
  const preDragRef = useRef<{ t: number; id?: string }>({ t: 0 });
  const backdropPressRef = useRef(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  // Focus goes to the slider on open and stays inside the dial (Tab reaches Cancel, Auto
  // and Send), then returns to whatever opened it.
  useFocusLayer(overlayRef, true);
  const warningId = useId();
  // The detents are live data — the attack dial's capture mark moves as the defender
  // produces — so a drag holds the set it started with. Otherwise the value shown on the
  // last pointermove and the value committed on pointerup could come from different
  // detents, and with a detent that carries an exact payload that means launching
  // something the player never saw.
  const dragSnapsRef = useRef<readonly RadialSnap[]>(snaps ?? []);

  const value = tToValue(t, mode, thresholdMin, thresholdMax);

  // Pointer angle → clamped arc fraction, then onto a detent if one is near. Points inside
  // the bottom gap go to whichever end (0 or 1) they're nearest.
  const tFromPointer = (clientX: number, clientY: number): { t: number; id?: string } => {
    const deg = (Math.atan2(clientY - y, clientX - x) * 180) / Math.PI;
    const rel = (((deg - START_DEG) % 360) + 360) % 360;
    let raw: number;
    if (rel > SWEEP_DEG) {
      // Inside the bottom gap: go to whichever end of the arc is nearer.
      raw = rel < (SWEEP_DEG + 360) / 2 ? 1 : 0;
    } else {
      raw = Math.min(1, Math.max(0, rel / SWEEP_DEG));
    }
    return snapT(raw, dragSnapsRef.current, SNAP_DEG / SWEEP_DEG);
  };

  const apply = (clientX: number, clientY: number) => {
    const next = tFromPointer(clientX, clientY);
    // A tick as the handle locks onto a detent: under a thumb the mark itself is hidden.
    if (next.id !== undefined && next.id !== snapId) haptic("tick");
    setT(next.t);
    setSnapId(next.id);
    return next;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const dx = e.clientX - x;
    const dy = e.clientY - y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (Math.abs(dist - radius) <= HIT_BAND) {
      draggingRef.current = true;
      preDragRef.current = { t, id: snapId };
      dragSnapsRef.current = snaps ?? [];
      overlayRef.current?.setPointerCapture(e.pointerId);
      apply(e.clientX, e.clientY);
      e.stopPropagation();
    } else {
      backdropPressRef.current = true;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    apply(e.clientX, e.clientY);
  };

  const revert = () => {
    setT(preDragRef.current.t);
    setSnapId(preDragRef.current.id);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (draggingRef.current) {
      draggingRef.current = false;
      overlayRef.current?.releasePointerCapture?.(e.pointerId);
      const dist = Math.hypot(e.clientX - x, e.clientY - y);
      if (dialRelease(dist, radius, HIT_BAND) === "revert") revert();
      else apply(e.clientX, e.clientY);
    } else if (backdropPressRef.current) {
      backdropPressRef.current = false;
      onCancel();
    }
  };

  // The OS took the gesture (an edge swipe, a notification): nothing the player chose, so
  // the aim goes back and the next lift is not mistaken for the end of this drag.
  const onPointerCancel = () => {
    if (draggingRef.current) {
      draggingRef.current = false;
      revert();
    }
    backdropPressRef.current = false;
  };

  const commit = () => {
    haptic("confirm");
    onCommit(value, snapId);
  };

  // The keyboard drives the same commit the ring does. Capture phase and
  // stopImmediatePropagation for the keys taken, the way ConfirmDialog claims Escape and
  // Enter: the dial is modal, and the canvas behind it records every keydown into its
  // held-key set, where a digit pressed here would linger as a modifier on the next drag.
  //
  // Only the keys actually taken are stopped, so a press the dial has no meaning for still
  // reaches the canvas, Escape included — backing out stays one handler's job.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A held key repeats; the first press has already committed.
      if (e.repeat) return;
      // Cmd+C is a copy, not a launch. No commit key carries a modifier.
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const take = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };

      if (e.key === "Enter") {
        take();
        onCommit(value, snapId);
        return;
      }
      // `hasOwn` rather than a bare lookup: `e.key` is arbitrary text, and a key named
      // after something on Object.prototype would otherwise resolve to that instead.
      if (!commitKeys || !Object.hasOwn(commitKeys, e.key)) return;
      const commit = commitKeys[e.key];
      take();
      // Move the handle before committing. A commit the caller refuses (a percentage that
      // would land nothing) leaves the dial open, and it has to be open on the position
      // that was pressed — the readout there is the only account of why nothing launched.
      setT(valueToT(commit.value, mode, thresholdMin, thresholdMax));
      setSnapId(commit.snapId);
      onCommit(commit.value, commit.snapId);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [commitKeys, mode, onCommit, snapId, thresholdMax, thresholdMin, value]);

  // The keyboard as a slider: steps without committing, the way dragging the ring aims.
  const onSliderKey = (e: React.KeyboardEvent) => {
    const next = stepT(t, e.key, mode);
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    // A step lands on a detent within its snap window, the same as a drag would, except
    // the detent it is leaving: its window is wider than one arrow step, so snapping back
    // onto it would hold the handle there however often the key was pressed.
    const snapped = snapT(next, snaps ?? [], SNAP_DEG / SWEEP_DEG);
    const leaving = snapId !== undefined && snapped.id === snapId;
    if (leaving) {
      setT(next);
      setSnapId(undefined);
      return;
    }
    if (snapped.id !== undefined) haptic("tick");
    setT(snapped.t);
    setSnapId(snapped.id);
  };

  const fillEnd = START_DEG + t * SWEEP_DEG;
  const handle = polar(x, y, radius, fillEnd);
  const gapCenter = polar(x, y, radius, 90); // bottom — where the controls sit

  return (
    <div
      ref={overlayRef}
      className="gesture-surface"
      style={{ position: "fixed", inset: 0, zIndex: Z_RADIAL, touchAction: "none" }}
      // The mouse's own default, as on the canvas: a press here starts no selection.
      onMouseDown={(e) => e.preventDefault()}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <svg width="100%" height="100%" style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible" }}>
        {/* Wide transparent hit ring so the thin visible track is easy to grab. */}
        <path d={describeArc(x, y, radius, START_DEG, START_DEG + SWEEP_DEG)} fill="none" stroke="transparent" strokeWidth={HIT_BAND * 2} />
        <path d={describeArc(x, y, radius, START_DEG, START_DEG + SWEEP_DEG)} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth={6} strokeLinecap="round" />
        {t > 0 ? (
          <path d={describeArc(x, y, radius, START_DEG, fillEnd)} fill="none" stroke={CYAN} strokeWidth={6} strokeLinecap="round" />
        ) : null}
        {/* Detent ticks, over the fill so they stay visible on the filled side of the arc
            and under the handle so the one being sat on reads as covered. An emphasised
            detent also gets a word outside the ring: the tick alone is only discoverable
            by dragging across it, and on a touchscreen a finger covers it. */}
        {snaps?.map((s, i) => {
          const deg = START_DEG + s.t * SWEEP_DEG;
          const len = s.emphasis ? TICK_LEN_EMPHASIS : TICK_LEN;
          const inner = polar(x, y, radius - len, deg);
          const outer = polar(x, y, radius + len, deg);
          const text = polar(x, y, radius + TICK_LEN_EMPHASIS + 12, deg);
          const cos = Math.cos((deg * Math.PI) / 180);
          return (
            <g key={s.id ?? `snap-${i}`}>
              <line
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
                stroke={s.emphasis ? CYAN : "rgba(255,255,255,0.45)"}
                strokeWidth={s.emphasis ? 3 : 2}
              />
              {/* testid on this circle, not the line: a `<line>`'s bounding box is purely
                  its two endpoints, so a detent sitting at due north or south of the ring
                  (the 50% mark always does, by construction of START_DEG/SWEEP_DEG) reports
                  zero width and reads as hidden to anything that checks for a real box. An
                  invisible circle at the same point carries a genuine area, so a test can
                  find and press every detent the same way, without changing what's drawn. */}
              <circle
                data-testid={s.id ? `dial-snap-${s.id}` : "dial-snap"}
                cx={inner.x + (outer.x - inner.x) / 2}
                cy={inner.y + (outer.y - inner.y) / 2}
                r={TICK_LEN_EMPHASIS}
                fill="transparent"
              />
              {s.label ? (
                <text
                  x={text.x}
                  y={text.y}
                  fill={s.emphasis ? CYAN : TEXT_COLOR}
                  fontFamily={FONT_FAMILY}
                  fontSize={11}
                  fontWeight={700}
                  textAnchor={Math.abs(cos) < 0.3 ? "middle" : cos > 0 ? "start" : "end"}
                  dominantBaseline="middle"
                  style={{ textShadow: "0 0 4px rgba(0,0,0,0.8)" }}
                >
                  {s.label}
                </text>
              ) : null}
            </g>
          );
        })}
        <circle cx={handle.x} cy={handle.y} r={10} fill="#fff" stroke={CYAN} strokeWidth={3} />
      </svg>

      {/* Warning caption. Above the dial by default and flipped below when the dial
          opens near the top of the viewport, where the old fixed position clipped it.
          Never swallows pointer events, so a drag started here still moves the dial. */}
      {topLabel ? (
        <RadialCaption
          id={warningId}
          x={x}
          y={y}
          ringEdge={radius + 16}
          height={WARNING_LINES * CAPTION_LINE_H + 8}
          prefer="above"
        >
          {topLabel}
        </RadialCaption>
      ) : null}

      {/* The slider itself, for the keyboard and a screen reader: the ring is drawn in SVG
          and has no role of its own. Sits under the readout, the size of the dial's
          middle, so it takes focus there and shows the focus ring round the readout. */}
      <div
        role="slider"
        tabIndex={0}
        data-autofocus
        data-testid="dial-slider"
        aria-label={sliderLabel}
        aria-valuemin={mode === "percent" ? 1 : thresholdMin}
        aria-valuemax={mode === "percent" ? 100 : thresholdMax}
        aria-valuenow={value}
        aria-valuetext={valueText ? valueText(value, snapId) : String(value)}
        aria-describedby={topLabel ? warningId : undefined}
        onKeyDown={onSliderKey}
        onPointerDown={(e) => e.stopPropagation()}
        style={{
          position: "absolute",
          left: x - radius / 2,
          top: y - radius / 2,
          width: radius,
          height: radius,
          borderRadius: "50%",
        }}
      />
      {/* Live value readout in the center. Hidden from assistive technology: the slider
          above carries the same value as its text. */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: x,
          top: y,
          transform: "translate(-50%, -50%)",
          textAlign: "center",
          color: TEXT_COLOR,
          fontFamily: FONT_FAMILY,
          fontSize: 13,
          fontWeight: 600,
          lineHeight: 1.2,
          pointerEvents: "none",
          textShadow: "0 0 4px rgba(0,0,0,0.8)",
          whiteSpace: "nowrap",
        }}
      >
        {centerLabel ? centerLabel(value, snapId) : value}
      </div>

      {/* Controls in the bottom gap. stopPropagation so pressing them never starts a drag. */}
      {bottomControls ? (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: "absolute",
            left: gapCenter.x,
            top: gapCenter.y,
            transform: "translate(-50%, -50%)",
            display: "flex",
            gap: 10,
            alignItems: "center",
          }}
        >
          {bottomControls(commit)}
        </div>
      ) : null}
    </div>
  );
}
