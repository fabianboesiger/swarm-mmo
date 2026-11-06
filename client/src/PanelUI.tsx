/* eslint-disable react-refresh/only-export-components --
   The style helpers belong next to the components that share their tokens; splitting
   them into a second module would only move the import. Nothing here holds state. */
import React, { createContext, useContext, useId, useRef } from "react";
import { CYAN, FONT_FAMILY, TEXT_COLOR } from "./constants";
import { useFocusLayer } from "./focusTrap";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cssVar } from "./palette";
import { useEscapeToClose } from "./escapeLayer";
import { useT } from "./i18n";

/**
 * The visual language of the side panels. Every panel that renders into `SidePanel`
 * draws its cards, inputs and buttons from here, so a treatment is defined once and
 * changing it changes every panel.
 *
 * These tokens stay module-local rather than moving into `constants.ts`, which holds
 * game rules mirrored from the server and colours the canvas also paints (see the
 * SURFACE_* note there). Panel chrome is neither. `IconButton` keeps its own tokens
 * for the same reason.
 */
export const PANEL_BG = "#0d0d18"; // card fill
export const PANEL_BORDER = "#1a1a2e"; // card border, panel edge, dividers
const PANEL_INPUT_BG = "#05050c";
export const PANEL_INPUT_BORDER = "#22223a"; // input border, and a disabled button's
const PANEL_BORDER_STRONG = "#33334d"; // secondary button border
export const PANEL_TINT = "#12303a"; // filled cyan button, active tab
// One tint for "this row is mine". The panels used to carry four of them
// (rgba(0,229,255,0.04/0.05/0.06/0.08)) for the same idea.
export const PANEL_ROW_ACTIVE = "rgba(0, 229, 255, 0.06)";

// Text ramp, brightest to dimmest. TEXT_COLOR (#c0c0d0) sits between STRONG and MUTED
// and is the default body colour. Every step down to GHOST reads at 4.5:1 or better on
// PANEL_BG, the WCAG AA minimum for small text (pinned by PanelUI.contrast.test.ts); the
// old FAINT and GHOST were 3.4:1 and 2.6:1, and they carry column headers, timestamps and
// every "why is this off" note.
export const TEXT_STRONG = "#fff";
export const TEXT_MUTED = "#a8a8bc";
export const TEXT_DIM = "#9696ac";
export const TEXT_FAINT = "#8a8aa0";
export const TEXT_GHOST = "#7a7a8e";
export const TEXT_DISABLED = "#444";

// Danger, success and warn follow the Colour vision setting through CSS variables (see
// palette.ts); in Default they are #ff4444, #44ff88 and #c9a227 as before.
export const TONE_DANGER = cssVar.danger;
export const TONE_SUCCESS = cssVar.success;
export const TONE_GOLD = "#ffd700";
export const TONE_INFO = "#7fdfff";
export const TONE_WARN = cssVar.warn;

export type PanelTone = "cyan" | "neutral" | "danger" | "success" | "gold" | "info";

const TONE_FG: Record<PanelTone, string> = {
  cyan: CYAN,
  neutral: TEXT_COLOR,
  danger: TONE_DANGER,
  success: TONE_SUCCESS,
  gold: TONE_GOLD,
  info: TONE_INFO,
};

const TONE_BORDER: Record<PanelTone, string> = {
  cyan: CYAN,
  neutral: PANEL_BORDER_STRONG,
  danger: TONE_DANGER,
  success: TONE_SUCCESS,
  gold: TONE_GOLD,
  info: TONE_INFO,
};

const TONE_FILL: Record<PanelTone, string> = {
  cyan: PANEL_TINT,
  neutral: "#1b1b2b",
  danger: `color-mix(in srgb, ${TONE_DANGER} 12%, transparent)`,
  success: `color-mix(in srgb, ${TONE_SUCCESS} 12%, transparent)`,
  gold: "rgba(255, 215, 0, 0.12)",
  info: "rgba(127, 223, 255, 0.12)",
};

const BUTTON_SIZES = {
  sm: { fontSize: "0.65rem", padding: "2px 6px" },
  md: { fontSize: "0.72rem", padding: "6px 10px" },
  lg: { fontSize: "0.78rem", padding: "8px 12px" },
} as const;

export interface PanelButtonOptions {
  /** Accent colour. Default cyan; `neutral` is the quieter secondary action. */
  tone?: PanelTone;
  /** Default true. False greys the border and text and drops the pointer cursor;
   *  set `disabled` on the element separately. */
  enabled?: boolean;
  /** Tinted fill in the tone colour. Marks the one action a section is about. */
  filled?: boolean;
  /** `sm` for a button inside a row, `md` inline, `lg` for a panel's full-width call
   *  to action. Default `md`. */
  size?: "sm" | "md" | "lg";
  /** Stretch to the panel width. */
  block?: boolean;
}

/**
 * The panel button. Returned as a style rather than a component because call sites
 * spread layout onto it (`{ ...panelButtonStyle(), display: "flex", gap: 4 }`) and
 * attach it to buttons that differ in everything but their look.
 *
 * Borders are emitted as longhands so a call site overriding only `borderColor` wins
 * regardless of key order; the `border` shorthand would clobber it half the time.
 */
export function panelButtonStyle({
  tone = "cyan",
  enabled = true,
  filled = false,
  size = "md",
  block = false,
}: PanelButtonOptions = {}): React.CSSProperties {
  return {
    background: enabled && filled ? TONE_FILL[tone] : "transparent",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: enabled ? TONE_BORDER[tone] : PANEL_INPUT_BORDER,
    borderRadius: 3,
    color: enabled ? TONE_FG[tone] : TEXT_DISABLED,
    cursor: enabled ? "pointer" : "default",
    // Form controls do not inherit the panel's font.
    fontFamily: FONT_FAMILY,
    ...BUTTON_SIZES[size],
    width: block ? "100%" : undefined,
  };
}

/** One segment of a segmented control: Players|Clans, Global|Clan, Planets|Suns|Black holes. */
export function panelTabStyle(active: boolean): React.CSSProperties {
  return {
    flex: 1,
    background: active ? PANEL_TINT : "transparent",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: active ? CYAN : PANEL_INPUT_BORDER,
    borderRadius: 3,
    color: active ? CYAN : TEXT_DIM,
    cursor: "pointer",
    fontFamily: FONT_FAMILY,
    fontSize: "0.72rem",
    padding: "5px 4px",
  };
}

/**
 * A sortable column header: a button that orders the list by its column, pressed again
 * to flip the direction. The lists it heads are not tables, so there is no `aria-sort` to
 * carry the state; the button's name says it instead ("Sort by level, sorted descending"),
 * which the chevron alone only shows.
 */
export function SortHeader<K extends string>({
  column,
  label,
  name,
  sort,
  onSort,
  align,
  testId,
}: {
  column: K;
  label: string;
  /** The button's accessible name ("Sort by level"). */
  name: string;
  sort: { key: K; dir: "asc" | "desc" };
  onSort: (key: K) => void;
  align: "left" | "right";
  testId?: string;
}) {
  const t = useT();
  const active = sort.key === column;
  const Arrow = sort.dir === "asc" ? ChevronUp : ChevronDown;
  return (
    <button
      onClick={() => onSort(column)}
      aria-label={active ? `${name}, ${t(sort.dir === "asc" ? "a11y.sortedAsc" : "a11y.sortedDesc")}` : name}
      data-testid={testId}
      data-sort-dir={active ? sort.dir : undefined}
      style={{
        alignItems: "center",
        background: "none",
        border: "none",
        color: active ? TEXT_DIM : TEXT_GHOST,
        cursor: "pointer",
        display: "flex",
        fontSize: "0.7rem",
        gap: 2,
        justifyContent: align === "right" ? "flex-end" : "flex-start",
        padding: 0,
      }}
    >
      {label}
      {active && <Arrow size={10} aria-hidden="true" />}
    </button>
  );
}

/**
 * A row of tabs that a screen reader knows are tabs: `role="tablist"` with a name, each tab
 * `role="tab"` with `aria-selected`, one tab stop for the row, and the arrow keys (plus Home
 * and End) moving between tabs and selecting as they go. Drawn with `panelTabStyle`.
 */
export function TabList<T extends string>({
  label,
  tabs,
  value,
  onSelect,
  wrap = false,
  style,
}: {
  label: string;
  tabs: readonly { id: T; label: string; testId?: string }[];
  value: T;
  onSelect: (id: T) => void;
  /** Let the tabs wrap onto a second line instead of sharing one row equally. */
  wrap?: boolean;
  style?: React.CSSProperties;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const last = tabs.length - 1;
    const next =
      e.key === "ArrowRight" ? (i === last ? 0 : i + 1)
        : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1)
          : e.key === "Home" ? 0
            : e.key === "End" ? last
              : -1;
    if (next < 0) return;
    e.preventDefault();
    onSelect(tabs[next].id);
    refs.current[next]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} style={{ display: "flex", flexWrap: wrap ? "wrap" : undefined, gap: 6, ...style }}>
      {tabs.map((tab, i) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(el) => { refs.current[i] = el; }}
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            data-testid={tab.testId}
            onClick={() => onSelect(tab.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            style={wrap ? { ...panelTabStyle(selected), flex: "1 0 auto" } : panelTabStyle(selected)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

/** Spread onto an `<input>` or `<select>`; override the width where a field is narrow. */
export const panelInputStyle: React.CSSProperties = {
  background: PANEL_INPUT_BG,
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: PANEL_INPUT_BORDER,
  borderRadius: 3,
  boxSizing: "border-box",
  color: TEXT_COLOR,
  fontFamily: FONT_FAMILY,
  fontSize: "0.75rem",
  padding: "3px 6px",
  width: "100%",
};

/**
 * The card. Takes every div prop, so a clickable row (a log entry, a skin) is the same
 * primitive as a static block. `style` merges last.
 */
export function PanelBox({ style, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      {...rest}
      style={{
        background: PANEL_BG,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: PANEL_BORDER,
        borderRadius: 4,
        padding: 10,
        ...style,
      }}
    />
  );
}

/**
 * Whether the primary pointer can hover. Hover colour changes are gated on it: a tap on a
 * touchscreen fires a compatibility mouseover and no mouseout, so the colour stuck on
 * whatever was last tapped.
 */
export function canHover(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(hover: hover)").matches;
}

/**
 * Props that make a clickable `div` row behave like a button for the keyboard: a tab
 * stop, a role, and Enter or Space to activate. For rows that cannot be a `<button>`
 * because they hold one (a log group header holds its switch). Pass `checked` for a row
 * that is itself an on/off switch.
 */
export function pressable<T extends HTMLElement = HTMLDivElement>(
  onActivate: () => void,
  opts: { checked?: boolean; expanded?: boolean } = {},
): React.HTMLAttributes<T> {
  return {
    role: opts.checked === undefined ? "button" : "switch",
    tabIndex: 0,
    "aria-checked": opts.checked,
    "aria-expanded": opts.expanded,
    onClick: (e) => {
      e.stopPropagation();
      onActivate();
    },
    onKeyDown: (e) => {
      // Only the row's own key presses: Enter on a button inside the row belongs to that
      // button, not to the row around it.
      if (e.target !== e.currentTarget) return;
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      e.stopPropagation();
      onActivate();
    },
  };
}

/** Heading above a group of controls. Renders uppercase; write the label as prose. An h3
 *  under the panel's h2, so a screen reader can jump between a panel's sections. */
export function SectionLabel({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <h3
      style={{
        margin: 0,
        color: TEXT_FAINT,
        fontSize: "0.65rem",
        fontWeight: 400,
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        marginBottom: 6,
        ...style,
      }}
    >
      {children}
    </h3>
  );
}

/**
 * A horizontal fill bar for a resource with a known ceiling. `value` and `max` are in the
 * resource's own units; `pending` shades the slice a queued spend would take, drawn over
 * the fill so a player can see the cost against the pool rather than reading two numbers
 * and subtracting.
 *
 * Renders as a `progressbar` with the aria value fields set, so a test and a screen reader
 * both read the pool without parsing the label beside it.
 */
export function MeterBar({
  value,
  max,
  pending = 0,
  tone = TONE_INFO,
  pendingTone = TONE_DANGER,
  label,
}: {
  value: number;
  max: number;
  pending?: number;
  tone?: string;
  pendingTone?: string;
  label?: string;
}) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  // The pending slice is clamped to what the pool actually holds: an unaffordable command
  // would otherwise draw past the end of the track and read as if it fit.
  const pendingPct = max > 0 ? Math.max(0, Math.min(pct, (pending / max) * 100)) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={Math.round(max)}
      style={{
        background: PANEL_INPUT_BG,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: PANEL_INPUT_BORDER,
        borderRadius: 3,
        height: 8,
        overflow: "hidden",
        position: "relative",
        width: "100%",
      }}
    >
      <div style={{ background: tone, height: "100%", width: `${pct}%` }} />
      {pendingPct > 0 && (
        <div
          style={{
            background: pendingTone,
            height: "100%",
            position: "absolute",
            right: `${100 - pct}%`,
            top: 0,
            width: `${pendingPct}%`,
          }}
        />
      )}
    </div>
  );
}

/** The modal card's own background, repeated where something has to cover its content. */
const MODAL_CARD_BG = "rgba(12, 12, 24, 0.99)";

/**
 * The dimmed backdrop and bordered card shared by every full-screen modal
 * (ConfirmDialog, TipsPanel): clicking the backdrop or pressing Escape calls
 * `onDismiss`, clicking the card does not. Escape goes through the shared layer stack
 * (`escapeLayer.ts`), so only the top-most modal closes. Callers still portal to `document.body` themselves — a transformed
 * panel ancestor becomes the containing block for `position: fixed`, so rendering in
 * place would scope the backdrop to the panel instead of the viewport.
 *
 * `zIndex` is a prop rather than a fixed value because two portalled modals can be
 * open at once and need a stable stacking order; resolving by DOM order instead would
 * make it depend on mount timing.
 */
export function ModalOverlay({
  onDismiss,
  zIndex,
  width,
  maxWidth = "90vw",
  testId,
  children,
}: {
  onDismiss: () => void;
  zIndex: number;
  width: number;
  /** CSS cap on the card's width. A panel meant to fill a phone passes a near-full width. */
  maxWidth?: string;
  testId?: string;
  children: React.ReactNode;
}) {
  useEscapeToClose(true, onDismiss, zIndex);
  // A dialog to assistive technology: named by its ModalTitle, modal, and holding focus
  // while it is open (the page behind is dimmed and not meant to be reached).
  const titleId = useId();
  const cardRef = useRef<HTMLDivElement>(null);
  useFocusLayer(cardRef, true);
  return (
    <div
      onClick={onDismiss}
      data-testid={testId}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.6)",
        zIndex,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT_FAMILY,
        // Clear of the notch and the home indicator, so the card never sits under either.
        padding:
          "env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)",
      }}
    >
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        data-modal-card
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{
          width,
          maxWidth,
          // A long card (nine clanmates to give to, a phone in landscape) scrolls inside
          // itself instead of running off the screen with its footer out of reach.
          maxHeight: "calc(100dvh - 32px - env(safe-area-inset-top) - env(safe-area-inset-bottom))",
          overflowY: "auto",
          background: MODAL_CARD_BG,
          border: `1px solid ${CYAN}`,
          borderRadius: 10,
          padding: 20,
          display: "flex",
          flexDirection: "column",
          gap: 12,
          boxShadow: "0 8px 40px rgba(0, 0, 0, 0.6)",
        }}
      >
        <ModalTitleIdContext.Provider value={titleId}>{children}</ModalTitleIdContext.Provider>
      </div>
    </div>
  );
}

/** The id ModalOverlay names its dialog by, handed to the ModalTitle inside it. */
const ModalTitleIdContext = createContext<string | undefined>(undefined);

/**
 * The line under a control that says why it is greyed out, or what just happened to it.
 * Said in text rather than in a `title` tooltip, which a touch screen never shows.
 */
export function PanelNote({ children, testId }: { children: React.ReactNode; testId?: string }) {
  return (
    <div data-testid={testId} style={{ color: TEXT_FAINT, fontSize: "0.7rem", marginTop: 6 }}>
      {children}
    </div>
  );
}

/**
 * The borderless secondary button: "Don't show again", "Log out", "Restart". It sits
 * below a card's real actions and should not compete with them.
 */
export const textButtonStyle: React.CSSProperties = {
  fontSize: "0.72rem",
  fontFamily: FONT_FAMILY,
  padding: "4px 0",
  background: "none",
  color: TEXT_FAINT,
  border: "none",
  cursor: "pointer",
};

/** A modal's title line: the one bold line at the top of every dialog card. */
export function ModalTitle({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  // A heading, and the dialog's accessible name through ModalOverlay's aria-labelledby.
  // `style` restyles it where a dialog's heading is a small caption rather than a title.
  const id = useContext(ModalTitleIdContext);
  return (
    <h2 id={id} style={{ margin: 0, color: TEXT_STRONG, fontSize: "0.95rem", fontWeight: 700, ...style }}>
      {children}
    </h2>
  );
}

/** Wraps a modal's footer buttons (Cancel/Confirm, Close/Next). Sticky at the bottom of the
 *  card, so a card that scrolls keeps its way out on screen. */
export const modalActionsRowStyle: React.CSSProperties = {
  display: "flex",
  gap: 8,
  marginTop: 4,
  position: "sticky",
  bottom: -20,
  paddingBottom: 20,
  marginBottom: -20,
  background: MODAL_CARD_BG,
};

/** A footer button's layout: half the row wide, icon and label centered beside it. */
const MODAL_BUTTON_LAYOUT: React.CSSProperties = {
  flex: 1,
  padding: "9px 0",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: 6,
};

/** `panelButtonStyle` sized and laid out for a modal footer. For a button that isn't
 *  in the panel tone system (ConfirmDialog's solid confirm button), spread
 *  `modalActionButtonLayout` directly instead. */
export function modalActionButtonStyle(options: PanelButtonOptions = {}): React.CSSProperties {
  return { ...panelButtonStyle(options), ...MODAL_BUTTON_LAYOUT };
}

/** The layout half of `modalActionButtonStyle`, for a footer button with its own
 *  colours instead of the panel tone system. */
export const modalActionButtonLayout: React.CSSProperties = MODAL_BUTTON_LAYOUT;

/** Stands in for a list that has nothing in it yet. */
export function PanelEmpty({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ color: TEXT_GHOST, fontSize: "0.8rem", textAlign: "center", padding: 12 }}>
      {children}
    </div>
  );
}

/**
 * Page back and forward through a long list. Hides itself when there is only one page,
 * so a caller can render it unconditionally.
 *
 * `page` is zero-based; the readout shows it one-based, the way a reader counts.
 */
export function PanelPager({
  page,
  totalPages,
  onPage,
}: {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
}) {
  const t = useT();
  if (totalPages <= 1) return null;
  const atStart = page === 0;
  const atEnd = page >= totalPages - 1;
  const arrowStyle = (spent: boolean): React.CSSProperties => ({
    background: "none",
    border: "none",
    color: spent ? TEXT_DISABLED : CYAN,
    cursor: spent ? "default" : "pointer",
    fontSize: "0.85rem",
    fontWeight: "bold",
  });
  return (
    <div
      style={{ display: "flex", justifyContent: "center", gap: 12, alignItems: "center", marginTop: 4 }}
    >
      <button
        onClick={() => onPage(Math.max(0, page - 1))}
        disabled={atStart}
        style={arrowStyle(atStart)}
        title={t("common.previousPage")}
        aria-label={t("common.previousPage")}
      >
        &lsaquo;
      </button>
      <span style={{ color: TEXT_FAINT, fontSize: "0.75rem" }}>
        {page + 1} / {totalPages}
      </span>
      <button
        onClick={() => onPage(Math.min(totalPages - 1, page + 1))}
        disabled={atEnd}
        style={arrowStyle(atEnd)}
        title={t("common.nextPage")}
        aria-label={t("common.nextPage")}
      >
        &rsaquo;
      </button>
    </div>
  );
}

/** A body row's id column in the Focus panel and the Command Center: the id, and the
 *  body's name after it when it has one. */
export function BodyIdCell({ id, name }: { id: bigint; name: string | undefined }) {
  return (
    <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
      <span style={{ color: TEXT_FAINT }}>#{id.toString()}</span>
      {name && <span data-user-content data-testid="body-name"> {name}</span>}
    </span>
  );
}
