/* eslint-disable react-refresh/only-export-components --
   The group context belongs to the panel shell that renders its tabs. */
import React, { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { useT } from "./i18n";
import { aboveHudBottom, belowTopBar, leftOfHudRail } from "./constants";
import { TabList, CloseButton } from "./PanelUI";
import { useEscapeToClose } from "./escapeLayer";
import { useFocusLayer } from "./focusTrap";
import { sheetDragOutcome } from "./sheetGesture";
import { FONT_DISPLAY, FONT_FAMILY, FS, PANEL_BG, PANEL_BORDER, PANEL_INPUT_BORDER, RADIUS, SHADOW, TEXT_STRONG, Z_PANEL } from "./theme";

/** One tab of a panel group: Empire holds Focus, Command Center and Tech, and so on. */
export interface PanelGroupTab {
  id: string;
  label: string;
  testId: string;
}

/** The group the open panel belongs to, provided by the HUD. A panel in a group shows the
 *  group's tabs under its header, so its siblings are one tap away. */
export const PanelGroupContext = createContext<{
  tabs: PanelGroupTab[];
  active: string;
  onSelect: (id: string) => void;
} | null>(null);

/** How many panels are open right now. More than one can be mounted for a moment while one
 *  replaces another, so this is a count rather than a flag. Module state because the flag it
 *  drives sits on the single root element. */
let openPanels = 0;

/**
 * Mark the root with `data-panel-open` while any panel is open, for the stylesheet rules that
 * move the HUD aside. A root attribute instead of `main:has(.side-panel[data-open])`, which
 * the browser re-evaluates on every change anywhere under `main`, the canvas HUD included.
 */
function usePanelOpenFlag(open: boolean) {
  useEffect(() => {
    if (!open) return;
    openPanels++;
    document.documentElement.dataset.panelOpen = "true";
    return () => {
      openPanels--;
      if (openPanels === 0) delete document.documentElement.dataset.panelOpen;
    };
  }, [open]);
}

/**
 * The shell every side panel renders into: header with the title and a close button,
 * the group's tabs when there are siblings, a scrolling body and an optional footer of
 * actions. A column on the right on a wide screen, a bottom sheet over the navigation bar
 * on a phone held upright, a sheet on the left of the rail on a phone on its side; the
 * global stylesheet switches between them.
 */
export default function SidePanel({
  title,
  open,
  onClose,
  children,
  footer,
  testId,
  width = 400,
  fullscreen = false,
  headActions,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Actions pinned under the body, right-aligned. */
  footer?: React.ReactNode;
  testId?: string;
  /** Width on a wide screen; a phone sheet is always full width. */
  width?: number | string;
  /** Fill the space beside the HUD instead of a column on the right; on a phone, open at
   *  full height. */
  fullscreen?: boolean;
  /** Controls placed in the header, before the close button. */
  headActions?: React.ReactNode;
}) {
  const t = useT();
  const group = useContext(PanelGroupContext);
  useEscapeToClose(open, onClose, Z_PANEL);
  // A labelled landmark whose heading takes focus when it opens, so a screen reader reads
  // which panel this is, and focus goes back to the HUD button when it closes. No Tab
  // trap: the map beside the panel stays usable on a wide screen.
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  useFocusLayer(panelRef, open, { trap: false });
  // A bottom sheet opens at about two thirds of the screen; its handle takes it to full
  // height and back.
  const [expanded, setExpanded] = useState(false);
  const drag = useSheetDrag(panelRef, open, expanded, setExpanded, onClose);
  usePanelOpenFlag(open);
  const grouped = !!group && group.tabs.length > 1;
  return (
    <aside
      ref={panelRef}
      aria-labelledby={titleId}
      className="side-panel"
      data-testid={testId}
      data-open={open}
      data-expanded={expanded || fullscreen}
      data-fullscreen={fullscreen}
      data-grouped={grouped}
      style={{
        position: "absolute",
        // Below the HUD's top edge rather than over it: the HUD is how a player switches
        // from one panel to another, and its unread dots are the only sign of new chat or
        // logs.
        top: belowTopBar(8),
        right: leftOfHudRail(0),
        bottom: aboveHudBottom(0),
        ...(fullscreen ? { left: 8 } : { width }),
        background: PANEL_BG,
        borderLeft: `1px solid ${PANEL_BORDER}`,
        boxShadow: SHADOW,
        transform: open ? "translateX(0)" : "translateX(100%)",
        transition: "transform 0.22s ease, height 0.22s ease",
        zIndex: Z_PANEL,
        display: "flex",
        flexDirection: "column",
        pointerEvents: open ? "auto" : "none",
        fontFamily: FONT_FAMILY,
      }}
    >
      {/* On a phone the handle and the header around it drag the sheet: up to full
          height, down to two thirds, further down to close. A tap on the handle toggles. */}
      <div {...drag.handlers} style={{ flexShrink: 0, touchAction: "none" }}>
      <button
        className="sheet-grab"
        // Taps and keyboard both toggle here; a drag that just ended has already acted.
        onClick={() => { if (!drag.consumeClick()) setExpanded((x) => !x); }}
        aria-label={expanded ? t("panel.collapseSheet") : t("panel.expandSheet")}
        style={{ width: "100%", background: "none", border: "none", padding: "10px 0 4px", cursor: "grab" }}
      >
        <span aria-hidden="true" style={{ display: "block", margin: "0 auto", width: 40, height: 5, borderRadius: RADIUS.pill, background: PANEL_INPUT_BORDER }} />
      </button>
      {/* On a phone a panel with tabs drops this row: the tabs already name it, and the
          close button moves up beside the handle (globalStyles.ts). */}
      <div className="side-panel-head">
        <h2
          id={titleId}
          tabIndex={-1}
          data-autofocus
          style={{ margin: 0, flex: 1, color: TEXT_STRONG, fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: FS.lg, outline: "none" }}
        >
          {title}
        </h2>
        {headActions}
        <CloseButton onClick={onClose} testId="panel-close" />
      </div>
      </div>
      {grouped && (
        <div style={{ padding: "0 12px 10px", flexShrink: 0 }}>
          <TabList
            label={title}
            tabs={group.tabs}
            value={group.active}
            onSelect={group.onSelect}
          />
        </div>
      )}

      {/* Content. Focusable, so a keyboard can scroll it even when nothing inside can take
          focus (a Tech panel with every upgrade out of reach). */}
      <div
        className="side-panel-body"
        tabIndex={0}
        role="region"
        aria-labelledby={titleId}
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "4px 16px 16px",
          display: "flex",
          flexDirection: "column",
          gap: 12,
          borderTop: `1px solid ${PANEL_BORDER}`,
          paddingTop: 16,
        }}
      >
        {children}
      </div>
      {footer && (
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", padding: "12px 16px", borderTop: `1px solid ${PANEL_BORDER}`, flexShrink: 0 }}>
          {footer}
        </div>
      )}
    </aside>
  );
}

/** The same width rule as the bottom-sheet media query in globalStyles.ts. */
const SHEET_QUERY = "(max-width: 600px)";

/**
 * Pointer handlers that let a bottom sheet follow the finger. While dragging, the sheet's
 * height (and, below its collapsed height, its offset) is written inline with `important`,
 * since the sheet's sizes come from `!important` media rules; on release the inline values
 * are dropped and the outcome is applied through state.
 */
function useSheetDrag(
  panelRef: React.RefObject<HTMLElement | null>,
  open: boolean,
  expanded: boolean,
  setExpanded: (v: boolean) => void,
  onClose: () => void,
) {
  // Set when a drag ends, so a click the browser fires after it does not also toggle.
  const handled = useRef(false);
  const state = useRef<{
    id: number; y0: number; h0: number; collapsedPx: number; expandedPx: number;
    lastY: number; lastT: number; velocity: number; dy: number;
  } | null>(null);

  const clearInline = () => {
    const el = panelRef.current;
    if (!el) return;
    for (const p of ["height", "transform", "transition", "animation"]) el.style.removeProperty(p);
  };
  // A sheet dragged shut keeps its closing offset until it opens again.
  useEffect(() => { if (open) clearInline(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Both resting heights, read by briefly putting the sheet in each state. */
  const measure = (el: HTMLElement) => {
    el.style.setProperty("transition", "none", "important");
    const heightIn = (v: boolean) => {
      el.dataset.expanded = String(v);
      return el.getBoundingClientRect().height;
    };
    const collapsedPx = heightIn(false);
    const expandedPx = heightIn(true);
    el.dataset.expanded = String(expanded);
    return { collapsedPx, expandedPx };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const el = panelRef.current;
    if (!el || !window.matchMedia(SHEET_QUERY).matches) return;
    // The close button keeps its own click.
    const target = e.target as HTMLElement;
    if (target.closest("button") && !target.closest(".sheet-grab")) return;
    handled.current = false;
    const { collapsedPx, expandedPx } = measure(el);
    state.current = {
      id: e.pointerId, y0: e.clientY, h0: expanded ? expandedPx : collapsedPx,
      collapsedPx, expandedPx, lastY: e.clientY, lastT: e.timeStamp, velocity: 0, dy: 0,
    };
    el.style.setProperty("animation", "none", "important");
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const s = state.current;
    const el = panelRef.current;
    if (!s || !el || e.pointerId !== s.id) return;
    const dt = e.timeStamp - s.lastT;
    if (dt > 0) s.velocity = (e.clientY - s.lastY) / dt;
    s.lastY = e.clientY;
    s.lastT = e.timeStamp;
    s.dy = e.clientY - s.y0;
    const h = s.h0 - s.dy;
    el.style.setProperty("height", `${Math.min(s.expandedPx, Math.max(s.collapsedPx, h))}px`, "important");
    el.style.setProperty("transform", `translateY(${Math.max(0, s.collapsedPx - h)}px)`, "important");
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const s = state.current;
    const el = panelRef.current;
    if (!s || !el || e.pointerId !== s.id) return;
    state.current = null;
    const outcome = sheetDragOutcome({ expanded, dy: s.dy, velocity: s.velocity, collapsedPx: s.collapsedPx, expandedPx: s.expandedPx });
    // A tap is left to the handle's click. Acting here would move the sheet before the
    // click lands, and the click would then hit whatever slid under the finger.
    if (outcome === "toggle") { clearInline(); return; }
    handled.current = true;
    if (outcome === "close") {
      el.style.setProperty("transition", "transform 0.18s ease", "important");
      el.style.setProperty("transform", "translateY(110%)", "important");
      onClose();
      return;
    }
    clearInline();
    if (outcome === "expand") setExpanded(true);
    else if (outcome === "collapse") setExpanded(false);
  };

  // A gesture the browser took over (a system swipe) changes nothing.
  const onPointerCancel = () => {
    state.current = null;
    clearInline();
  };

  const consumeClick = () => {
    const was = handled.current;
    handled.current = false;
    return was;
  };

  return { handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel }, consumeClick };
}
