/* eslint-disable react-refresh/only-export-components --
   The group context belongs to the panel shell that renders its tabs. */
import React, { createContext, useContext, useId, useRef, useState } from "react";
import { useT } from "./i18n";
import { aboveHudBottom, belowTopBar, leftOfHudRail } from "./constants";
import { TabList, CloseButton } from "./PanelUI";
import { useEscapeToClose } from "./escapeLayer";
import { useFocusLayer } from "./focusTrap";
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
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Actions pinned under the body, right-aligned. */
  footer?: React.ReactNode;
  testId?: string;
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
  return (
    <aside
      ref={panelRef}
      aria-labelledby={titleId}
      className="side-panel"
      data-testid={testId}
      data-open={open}
      data-expanded={expanded}
      style={{
        position: "absolute",
        // Below the HUD's top edge rather than over it: the HUD is how a player switches
        // from one panel to another, and its unread dots are the only sign of new chat or
        // logs.
        top: belowTopBar(8),
        right: leftOfHudRail(0),
        bottom: aboveHudBottom(0),
        width: 400,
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
      <button
        className="sheet-grab"
        onClick={() => setExpanded((e) => !e)}
        aria-label={expanded ? t("panel.collapseSheet") : t("panel.expandSheet")}
        style={{ alignSelf: "center", background: "none", border: "none", padding: "8px 24px 0", cursor: "pointer" }}
      >
        <span aria-hidden="true" style={{ display: "block", width: 40, height: 5, borderRadius: RADIUS.pill, background: PANEL_INPUT_BORDER }} />
      </button>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "8px 8px 8px 16px",
          minHeight: 56,
          flexShrink: 0,
        }}
      >
        <h2
          id={titleId}
          tabIndex={-1}
          data-autofocus
          style={{ margin: 0, flex: 1, color: TEXT_STRONG, fontFamily: FONT_DISPLAY, fontWeight: 600, fontSize: FS.lg, outline: "none" }}
        >
          {title}
        </h2>
        <CloseButton onClick={onClose} testId="panel-close" />
      </div>
      {group && group.tabs.length > 1 && (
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
