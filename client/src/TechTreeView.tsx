import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useT } from "./i18n";
import { MAX_UPGRADE_LEVEL } from "./balance.generated";
import {
  centerOn,
  fitWidth,
  panBy,
  panIntoView,
  pinchOf,
  pinchStep,
  scaleClamp,
  wheelZoomFactor,
  zoomAt,
  type Pinch,
  type Point,
  type View,
} from "./panZoom";
import TechIcon from "./TechIcon";
import { LAYOUT, TECH_TREE, edgeMet, layoutTree, lockOf, nodeNameKey, nodeTestId, type NodeKind } from "./techTreeModel";
import {
  ACCENT,
  BASE_TECH,
  BASE_TECH_LINE,
  BASE_TECH_SOFT,
  FIELD_EFFECT,
  FIELD_EFFECT_LINE,
  FIELD_EFFECT_SOFT,
  FONT_FAMILY,
  FS,
  INSET_BG,
  PANEL_BG,
  PANEL_BORDER,
  PANEL_INPUT_BORDER,
  RAISED_BG,
  TEXT_COLOR,
  TEXT_GHOST,
  TEXT_MUTED,
  TEXT_STRONG,
  TOUCH_TARGET,
} from "./theme";

/** The tree's scale range: small enough to see a whole chain on a phone, large enough to
 *  read the edge labels on a wide screen. */
const CLAMP = scaleClamp(0.35, 1.8);
/** Fit never goes below this: past it the names stop being readable, and the rest of the
 *  tree is a drag away. */
const FIT_MIN = 0.6;
/** Pointer travel, in px, after which a press is a drag and no longer a tap. */
const DRAG_SLOP = 6;
/** Arrow-key pan step and +/- zoom factor. */
const KEY_PAN = 60;
const KEY_ZOOM = 1.2;
const BUTTON_ZOOM = 1.25;

/** What a node is drawn in: its accent, its fill and its border. */
const KIND_STYLE: Record<NodeKind, { accent: string; fill: string; border: string }> = {
  probe: { accent: ACCENT, fill: RAISED_BG, border: PANEL_BORDER },
  base: { accent: BASE_TECH, fill: BASE_TECH_SOFT, border: BASE_TECH_LINE },
  helper: { accent: FIELD_EFFECT, fill: FIELD_EFFECT_SOFT, border: FIELD_EFFECT_LINE },
  hinderer: { accent: FIELD_EFFECT, fill: FIELD_EFFECT_SOFT, border: FIELD_EFFECT_LINE },
  step: { accent: TEXT_COLOR, fill: INSET_BG, border: PANEL_BORDER },
};

/** The viewport's size and where it sits on the page; a stand-in size before layout. */
function measure(el: HTMLElement | null) {
  const r = el?.getBoundingClientRect();
  return { w: r?.width || 800, h: r?.height || 600, left: r?.left ?? 0, top: r?.top ?? 0 };
}

/**
 * The tech tree in a pan and zoom viewport. One finger or the mouse drags, two fingers
 * pinch, a trackpad pinch or ctrl + wheel zooms at the pointer, a plain wheel scrolls the
 * panel; the -, + and Fit buttons, the arrow keys and + / - / 0 do the same from the
 * keyboard. A drag never counts as a tap on the node it started on.
 */
export default function TechTreeView({
  levelOf,
  selected,
  onSelect,
  height,
  narrow,
}: {
  levelOf: (type: number) => number;
  selected: string;
  onSelect: (key: string) => void;
  height: number | string;
  /** Phones open at full size and keep the zoom buttons clear of the rail below. */
  narrow: boolean;
}) {
  const t = useT();
  const layout = useMemo(() => layoutTree(), []);
  const viewportRef = useRef<HTMLDivElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);
  // The view lives in a ref and is written straight to the tree's transform: a drag moves
  // it on every pointer event, and nothing else in the panel depends on it.
  const view = useRef<View>({ s: 1, tx: 0, ty: 0 });

  const apply = useCallback(() => {
    const el = treeRef.current;
    if (!el) return;
    const v = view.current;
    el.style.transform = `translate(${v.tx}px, ${v.ty}px) scale(${v.s})`;
    el.dataset.scale = v.s.toFixed(4);
  }, []);
  const setView = useCallback((v: View) => {
    view.current = v;
    apply();
  }, [apply]);
  const size = () => measure(viewportRef.current);
  const centre = (): Point => {
    const { w, h } = size();
    return { x: w / 2, y: h / 2 };
  };
  const fit = useCallback(() => {
    setView(fitWidth(layout.width, measure(viewportRef.current).w, 16, FIT_MIN, CLAMP));
  }, [layout.width, setView]);

  // Open on the selected node: full size on a phone, a little smaller on a wide screen.
  const [initial] = useState(selected);
  useLayoutEffect(() => {
    const p = layout.pos.get(initial);
    const { w, h } = measure(viewportRef.current);
    if (!p) return fit();
    setView(centerOn(
      { x: p.x + LAYOUT.nodeW / 2, y: p.y + LAYOUT.nodeH / 2 },
      { x: w * 0.35, y: h / 2 },
      w < 600 ? 1 : 0.85,
      CLAMP,
    ));
  }, [layout, fit, setView, initial]);

  // Pointer gestures. Pointers are tracked from a press inside the viewport and followed
  // on the window, so a drag that leaves the viewport keeps going.
  const gesture = useRef({ pts: new Map<number, Point>(), moved: 0, pinch: null as Pinch | null });
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const g = gesture.current;
    const local = (e: { clientX: number; clientY: number }): Point => {
      const { left, top } = measure(vp);
      return { x: e.clientX - left, y: e.clientY - top };
    };
    const pair = () => {
      const [a, b] = [...g.pts.values()];
      return pinchOf(a, b);
    };
    const down = (e: PointerEvent) => {
      if (g.pts.size === 0) g.moved = 0;
      if ((e.target as Element).closest?.("[data-zoombar]")) return;
      g.pts.set(e.pointerId, local(e));
      if (g.pts.size === 2) g.pinch = pair();
    };
    const move = (e: PointerEvent) => {
      const prev = g.pts.get(e.pointerId);
      if (!prev) return;
      const cur = local(e);
      g.pts.set(e.pointerId, cur);
      if (g.pts.size === 1) {
        const dx = cur.x - prev.x, dy = cur.y - prev.y;
        g.moved += Math.abs(dx) + Math.abs(dy);
        if (g.moved > DRAG_SLOP) {
          vp.dataset.dragging = "true";
          setView(panBy(view.current, dx, dy));
        }
      } else if (g.pts.size === 2 && g.pinch) {
        const next = pair();
        setView(pinchStep(view.current, g.pinch, next, CLAMP));
        g.pinch = next;
        g.moved += DRAG_SLOP * 4;
      }
    };
    const up = (e: PointerEvent) => {
      g.pts.delete(e.pointerId);
      if (g.pts.size < 2) g.pinch = null;
      if (g.pts.size === 0) delete vp.dataset.dragging;
    };
    // Only a real pointer click that ended a drag is swallowed; keyboard activation
    // (detail 0) and the zoom buttons always go through.
    const click = (e: MouseEvent) => {
      if (g.moved > DRAG_SLOP && e.detail > 0 && !(e.target as Element).closest?.("[data-zoombar]")) {
        e.stopPropagation();
        e.preventDefault();
      }
      g.moved = 0;
    };
    // A plain wheel scrolls the panel; only a trackpad pinch or ctrl + wheel zooms.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      setView(zoomAt(view.current, local(e), wheelZoomFactor(e.deltaY), CLAMP));
    };
    // Focusing a node the browser would scroll into view scrolls this clipped box instead,
    // which shows nothing; turn it back into a pan.
    const scroll = () => {
      if (!vp.scrollLeft && !vp.scrollTop) return;
      const v = panBy(view.current, -vp.scrollLeft, -vp.scrollTop);
      vp.scrollLeft = 0;
      vp.scrollTop = 0;
      setView(v);
    };
    vp.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    vp.addEventListener("click", click, true);
    vp.addEventListener("wheel", wheel, { passive: false });
    vp.addEventListener("scroll", scroll);
    return () => {
      vp.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      vp.removeEventListener("click", click, true);
      vp.removeEventListener("wheel", wheel);
      vp.removeEventListener("scroll", scroll);
    };
  }, [setView]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const c = centre();
    const v = view.current;
    const next: View | null =
      e.key === "ArrowLeft" ? panBy(v, KEY_PAN, 0)
      : e.key === "ArrowRight" ? panBy(v, -KEY_PAN, 0)
      : e.key === "ArrowUp" ? panBy(v, 0, KEY_PAN)
      : e.key === "ArrowDown" ? panBy(v, 0, -KEY_PAN)
      : e.key === "+" || e.key === "=" ? zoomAt(v, c, KEY_ZOOM, CLAMP)
      : e.key === "-" ? zoomAt(v, c, 1 / KEY_ZOOM, CLAMP)
      : null;
    if (e.key === "0") {
      e.preventDefault();
      fit();
    } else if (next) {
      e.preventDefault();
      setView(next);
    }
  };

  // A node reached with Tab is panned into view rather than scrolled to.
  const onNodeFocus = (key: string) => {
    const p = layout.pos.get(key);
    if (!p) return;
    const { w, h } = size();
    setView(panIntoView(view.current, { x: p.x, y: p.y, w: LAYOUT.nodeW, h: LAYOUT.nodeH }, { w, h }, 16));
  };

  const nodes = [...TECH_TREE.values()];
  const zoomButton: React.CSSProperties = {
    minWidth: TOUCH_TARGET,
    height: TOUCH_TARGET,
    borderRadius: 10,
    border: `1px solid ${PANEL_INPUT_BORDER}`,
    background: RAISED_BG,
    color: TEXT_COLOR,
    fontSize: FS.lg,
    fontWeight: 600,
    padding: "0 12px",
    cursor: "pointer",
  };

  return (
    <div
      ref={viewportRef}
      data-testid="tech-tree"
      tabIndex={0}
      role="group"
      aria-label={t("tech.treeLabel")}
      onKeyDown={onKeyDown}
      style={{
        position: "relative",
        overflow: "hidden",
        height,
        minWidth: 0,
        touchAction: "none",
        cursor: "grab",
        userSelect: "none",
        WebkitUserSelect: "none",
        background: PANEL_BG,
      }}
    >
      <div
        ref={treeRef}
        data-testid="tech-tree-canvas"
        style={{ position: "absolute", left: 0, top: 0, width: layout.width, height: layout.height, transformOrigin: "0 0" }}
      >
        <svg
          width={layout.width}
          height={layout.height}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}
          aria-hidden="true"
        >
          {nodes.map((n) => {
            if (!n.parent) return null;
            const a = layout.pos.get(n.parent)!, b = layout.pos.get(n.key)!;
            const x0 = a.x + LAYOUT.nodeW, y0 = a.y + LAYOUT.nodeH / 2, x1 = b.x, y1 = b.y + LAYOUT.nodeH / 2;
            const mx = (x0 + x1) / 2;
            const met = edgeMet(n, levelOf);
            return (
              <g key={n.key}>
                <path
                  d={`M${x0} ${y0} C${mx} ${y0} ${mx} ${y1} ${x1} ${y1}`}
                  fill="none"
                  stroke={met ? KIND_STYLE[n.kind].accent : PANEL_INPUT_BORDER}
                  strokeWidth={1.5}
                  opacity={0.75}
                />
                <text
                  x={mx + 2}
                  y={(y0 + y1) / 2 + 4}
                  textAnchor="middle"
                  fontSize={FS.xs}
                  fontFamily={FONT_FAMILY}
                  paintOrder="stroke"
                  stroke={PANEL_BG}
                  strokeWidth={4}
                  fill={met ? TEXT_MUTED : TEXT_GHOST}
                >
                  {n.need}
                </text>
              </g>
            );
          })}
        </svg>
        {nodes.map((n) => {
          const p = layout.pos.get(n.key)!;
          const k = KIND_STYLE[n.kind];
          const locked = lockOf(n, levelOf) !== null;
          const on = n.key === selected;
          const level = n.line ? 0 : levelOf(n.tech);
          const open = n.line ? !locked : true;
          return (
            <button
              key={n.key}
              type="button"
              data-testid={nodeTestId(n)}
              data-locked={locked}
              aria-pressed={on}
              onClick={() => onSelect(n.key)}
              // Keyboard focus only: a press focuses the node too, and panning under a
              // pressed pointer would move the node away before the release.
              onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) onNodeFocus(n.key); }}
              style={{
                position: "absolute",
                left: p.x,
                top: p.y,
                width: LAYOUT.nodeW,
                height: LAYOUT.nodeH,
                display: "grid",
                gridTemplateColumns: "16px minmax(0, 1fr) auto",
                alignItems: "center",
                gap: 8,
                padding: "0 10px 2px",
                borderRadius: 10,
                border: `1px ${locked && !on ? "dashed" : "solid"} ${on ? k.accent : k.border}`,
                boxShadow: on ? `0 0 0 1px ${k.accent}` : "none",
                background: k.fill,
                opacity: locked && !on ? 0.5 : 1,
                color: TEXT_COLOR,
                textAlign: "left",
                fontFamily: FONT_FAMILY,
                cursor: "pointer",
              }}
            >
              <TechIcon kind={n.kind} />
              <span style={{ fontWeight: 600, fontSize: FS.sm, color: TEXT_STRONG, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {t(nodeNameKey(n))}
              </span>
              {n.line ? (
                <span style={{ display: "flex", gap: 3 }} aria-hidden="true">
                  {[1, 2, 3].map((i) => (
                    <i
                      key={i}
                      style={{
                        width: 8,
                        height: 8,
                        borderRadius: 2,
                        border: `1px solid ${i === n.step && open ? TEXT_COLOR : TEXT_GHOST}`,
                        background: i === n.step && open ? TEXT_COLOR : "transparent",
                        opacity: i === n.step ? 1 : 0.35,
                      }}
                    />
                  ))}
                </span>
              ) : (
                <span style={{ fontSize: FS.xs, color: TEXT_MUTED, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
                  {level >= MAX_UPGRADE_LEVEL ? t("tech.max") : t("tech.level", level)}
                </span>
              )}
              {!n.line && (
                <span
                  aria-hidden="true"
                  style={{ position: "absolute", left: 10, right: 10, bottom: 5, height: 3, borderRadius: 2, background: INSET_BG, overflow: "hidden" }}
                >
                  <i style={{ display: "block", height: "100%", width: `${(level / MAX_UPGRADE_LEVEL) * 100}%`, background: k.accent }} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div
        data-zoombar
        style={{
          position: "absolute",
          right: 12,
          ...(narrow ? { top: 12 } : { bottom: 12 }),
          display: "flex",
          gap: 6,
          zIndex: 2,
        }}
      >
        <button type="button" data-testid="tech-zoom-out" aria-label={t("tech.zoomOut")} style={zoomButton}
          onClick={() => setView(zoomAt(view.current, centre(), 1 / BUTTON_ZOOM, CLAMP))}>
          &minus;
        </button>
        <button type="button" data-testid="tech-zoom-in" aria-label={t("tech.zoomIn")} style={zoomButton}
          onClick={() => setView(zoomAt(view.current, centre(), BUTTON_ZOOM, CLAMP))}>
          +
        </button>
        <button type="button" data-testid="tech-zoom-fit" style={{ ...zoomButton, fontSize: FS.sm }} onClick={fit}>
          {t("tech.fit")}
        </button>
      </div>
    </div>
  );
}
