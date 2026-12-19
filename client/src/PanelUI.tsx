/* eslint-disable react-refresh/only-export-components --
   The style helpers belong next to the components that share their tokens; splitting
   them into a second module would only move the import. Nothing here holds state. */
import React, { createContext, useContext, useId, useRef } from "react";
import { useFocusLayer } from "./focusTrap";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { cssVar } from "./palette";
import { useEscapeToClose } from "./escapeLayer";
import { useT } from "./i18n";
import {
  ACCENT, ACCENT_INK, FONT_DISPLAY, FONT_FAMILY, FS, GOLD, INFO, INSET_BG, PANEL_BG, PANEL_BORDER, PANEL_INPUT_BORDER,
  RADIUS, RAISED_BG, SCRIM, SHADOW, TEXT_COLOR, TEXT_DIM, TEXT_DISABLED, TEXT_FAINT, TEXT_GHOST,
  TEXT_STRONG, TOUCH_TARGET, NOTICE_BAD_BG, NOTICE_BAD_LINE, NOTICE_BAD_TEXT, Z_NOTICE,
} from "./theme";
import { belowTopBar } from "./constants";

/**
 * The shared components every panel, dialog and HUD surface is built from: buttons, tabs,
 * cards, inputs, meters, notes, modals. A treatment is defined once here, so changing it
 * changes every surface. Colours, type sizes and radii come from `theme.ts`; hover, focus
 * and pressed states come from the global stylesheet (`globalStyles.ts`), since an inline
 * style cannot express them.
 */
// Re-exported for the panels, which import their chrome from here.
export {
  PANEL_BG, PANEL_BORDER, PANEL_INPUT_BORDER, TEXT_STRONG, TEXT_MUTED, TEXT_DIM, TEXT_FAINT,
  TEXT_GHOST, TEXT_DISABLED,
} from "./theme";

// Danger, success and warn follow the Colour vision setting through CSS variables (see
// palette.ts).
export const TONE_DANGER = cssVar.danger;
export const TONE_SUCCESS = cssVar.success;
export const TONE_WARN = cssVar.warn;

export type PanelTone = "cyan" | "neutral" | "danger" | "success" | "gold" | "info";

const TONE_FG: Record<PanelTone, string> = {
  cyan: ACCENT,
  neutral: TEXT_COLOR,
  danger: TONE_DANGER,
  success: TONE_SUCCESS,
  gold: GOLD,
  info: INFO,
};

/** A tinted fill and a softened border in a tone, for the filled and outlined variants. */
const tint = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, transparent)`;

const BUTTON_SIZES = {
  sm: { fontSize: FS.xs, padding: "6px 10px", minHeight: 32 },
  md: { fontSize: FS.sm, padding: "8px 14px", minHeight: 36 },
  lg: { fontSize: FS.md, padding: "10px 16px", minHeight: TOUCH_TARGET },
} as const;

export interface PanelButtonOptions {
  /** Colour. Default cyan, the accent; `neutral` is the quieter secondary action. */
  tone?: PanelTone;
  /** Default true. False greys the button and drops the pointer cursor; set `disabled`
   *  on the element separately. */
  enabled?: boolean;
  /** The primary action: a solid accent fill (cyan), or a tinted fill in another tone.
   *  Marks the one action a section is about. */
  filled?: boolean;
  /** `sm` for a button inside a row, `md` inline, `lg` for a panel's full-width call
   *  to action. Default `md`. Every size grows to 44 px on a touchscreen. */
  size?: "sm" | "md" | "lg";
  /** Stretch to the panel width. */
  block?: boolean;
  /** A raised dark surface instead of a fill, for a button whose content is coloured text
   *  that a fill would drown (the credit packs). Takes precedence over `filled`. */
  card?: boolean;
}

/**
 * The button. Returned as a style rather than a component because call sites spread
 * layout onto it (`{ ...panelButtonStyle(), display: "flex", gap: 4 }`) and attach it to
 * buttons that differ in everything but their look. Hover, focus and pressed come from the
 * global stylesheet, which tints any button in a panel, dialog or HUD the same way.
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
  card = false,
}: PanelButtonOptions = {}): React.CSSProperties {
  const fg = TONE_FG[tone];
  const solid = filled && !card && tone === "cyan";
  return {
    background: !enabled || card ? RAISED_BG : solid ? ACCENT : filled ? tint(fg, 14) : "transparent",
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: !enabled ? RAISED_BG : solid ? ACCENT : filled && !card ? "transparent"
      : tone === "cyan" || tone === "neutral" ? PANEL_INPUT_BORDER : tint(fg, 55),
    // A full-height (44 px) button is shaped like the HUD's controls; the smaller ones
    // inside panels keep the tighter corner.
    borderRadius: size === "lg" ? RADIUS.md : RADIUS.sm,
    color: !enabled ? TEXT_DISABLED : solid ? ACCENT_INK : fg,
    cursor: enabled ? "pointer" : "default",
    // Form controls do not inherit the panel's font.
    fontFamily: FONT_FAMILY,
    fontWeight: 600,
    lineHeight: 1.2,
    ...BUTTON_SIZES[size],
    width: block ? "100%" : undefined,
  };
}

/** One segment of a segmented control: Players|Clans, Global|Clan, Planets|Suns|Black holes.
 *  The selected segment is a raised fill; nothing else marks it. */
export function panelTabStyle(active: boolean): React.CSSProperties {
  return {
    flex: 1,
    background: active ? RAISED_BG : "transparent",
    border: "none",
    borderRadius: 6,
    color: active ? TEXT_STRONG : TEXT_DIM,
    cursor: "pointer",
    fontFamily: FONT_FAMILY,
    fontSize: FS.sm,
    fontWeight: 600,
    minHeight: 36,
    padding: "8px 8px",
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
        fontSize: FS.xs,
        gap: 2,
        justifyContent: align === "right" ? "flex-end" : "flex-start",
        minWidth: 0,
        padding: 0,
      }}
    >
      {/* A heading wider than its column is cut with an ellipsis rather than spilling into
          the next one; the full name is the button's accessible name. */}
      <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
      {active && <Arrow size={10} aria-hidden="true" style={{ flexShrink: 0 }} />}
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
    <div
      role="tablist"
      aria-label={label}
      className="nav-scroll"
      style={{
        display: "flex",
        // Never squeezed by a column it sits in: with its own overflow it would otherwise be
        // allowed to shrink to nothing and clip its tabs.
        flexShrink: 0,
        flexWrap: wrap ? "wrap" : undefined,
        // Unwrapped, a row with more tabs than fit scrolls sideways instead of squeezing
        // labels onto two lines or past the edge.
        overflowX: wrap ? undefined : "auto",
        scrollbarWidth: "none",
        gap: 4,
        padding: 3,
        background: INSET_BG,
        border: `1px solid ${PANEL_BORDER}`,
        borderRadius: RADIUS.sm,
        ...style,
      }}
    >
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
            style={wrap ? { ...panelTabStyle(selected), flex: "1 0 auto" } : { ...panelTabStyle(selected), flex: "1 0 auto", whiteSpace: "nowrap" }}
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
  background: INSET_BG,
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: PANEL_INPUT_BORDER,
  borderRadius: RADIUS.sm,
  boxSizing: "border-box",
  color: TEXT_COLOR,
  fontFamily: FONT_FAMILY,
  fontSize: FS.md,
  minHeight: 36,
  padding: "7px 10px",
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
        borderRadius: RADIUS.md,
        padding: 12,
        ...style,
      }}
    />
  );
}

/**
 * The surface of every card that floats over the game: dialogs, the send dial's actions,
 * the selection tray, the coach card, the away recap, the reward toast, popovers. Callers
 * add position, size, padding and layout.
 */
export const cardSurfaceStyle: React.CSSProperties = {
  background: PANEL_BG,
  border: `1px solid ${PANEL_INPUT_BORDER}`,
  borderRadius: RADIUS.lg,
  boxShadow: SHADOW,
  fontFamily: FONT_FAMILY,
  color: TEXT_COLOR,
};

/**
 * The red banner under the top bar for something that blocks play: a ban, a failed
 * browser check. Callers add their width and content layout.
 */
export const blockingNoticeStyle: React.CSSProperties = {
  position: "absolute",
  // Below the top bar and the notch, so the message explaining why every action fails is
  // not drawn under the bar's buttons.
  top: belowTopBar(8),
  left: "50%",
  transform: "translateX(-50%)",
  zIndex: Z_NOTICE,
  padding: "10px 14px",
  borderRadius: RADIUS.md,
  background: NOTICE_BAD_BG,
  border: `1px solid ${NOTICE_BAD_LINE}`,
  color: NOTICE_BAD_TEXT,
  fontFamily: FONT_FAMILY,
  fontSize: FS.sm,
  lineHeight: 1.35,
  pointerEvents: "none",
};

/** The X that closes a panel, a card or a popover: icon only, a full touch target. */
export function CloseButton({ onClick, testId, label }: {
  onClick: () => void;
  testId?: string;
  /** Defaults to "Close". */
  label?: string;
}) {
  const t = useT();
  return <HeaderIconButton onClick={onClick} testId={testId} label={label ?? t("common.close")} icon={<X size={18} aria-hidden="true" />} />;
}

/** An icon-only control in a panel or card header, the same size and look as its close X. */
export function HeaderIconButton({ onClick, testId, label, icon, pressed }: {
  onClick: () => void;
  testId?: string;
  label: string;
  icon: React.ReactNode;
  /** For a toggle: whether it is on, announced to a screen reader. */
  pressed?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      data-testid={testId}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      style={{
        width: TOUCH_TARGET,
        height: TOUCH_TARGET,
        flexShrink: 0,
        display: "grid",
        placeItems: "center",
        padding: 0,
        background: "none",
        border: "none",
        borderRadius: RADIUS.md,
        color: TEXT_FAINT,
        cursor: "pointer",
      }}
    >
      {icon}
    </button>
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

/** Heading above a group of controls, in sentence case. An h3 under the panel's h2, so a
 *  screen reader can jump between a panel's sections. */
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
        color: TEXT_STRONG,
        fontFamily: FONT_DISPLAY,
        fontSize: FS.md,
        fontWeight: 600,
        marginBottom: 8,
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
  tone = INFO,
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
        background: INSET_BG,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: PANEL_BORDER,
        borderRadius: RADIUS.pill,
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
const MODAL_CARD_BG = PANEL_BG;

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
        background: SCRIM,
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
          ...cardSurfaceStyle,
          background: MODAL_CARD_BG,
          padding: 20,
          display: "flex",
          flexDirection: "column",
          gap: 12,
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
    <div data-testid={testId} style={{ color: TEXT_FAINT, fontSize: FS.xs, marginTop: 6 }}>
      {children}
    </div>
  );
}

/**
 * A button that reads as text inside a line: a player's name, or Report beside a chat
 * message. It keeps the surrounding font and colour, and `.inline-link` keeps it from
 * growing to a touch target in running text.
 */
export function InlineLink({ underline = false, className, style, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  underline?: boolean;
}) {
  return (
    <button
      className={["inline-link", className].filter(Boolean).join(" ")}
      style={{
        font: "inherit",
        color: "inherit",
        background: "none",
        border: "none",
        padding: 0,
        cursor: "pointer",
        textDecoration: underline ? "underline" : undefined,
        ...style,
      }}
      {...rest}
    />
  );
}

/**
 * The borderless secondary button: "Don't show again", "Log out", "Restart". It sits
 * below a card's real actions and should not compete with them.
 */
export const textButtonStyle: React.CSSProperties = {
  fontSize: FS.sm,
  fontFamily: FONT_FAMILY,
  fontWeight: 500,
  padding: "6px 0",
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
    <h2 id={id} style={{ margin: 0, color: TEXT_STRONG, fontFamily: FONT_DISPLAY, fontSize: FS.lg, fontWeight: 600, ...style }}>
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

/** `panelButtonStyle` sized and laid out for a modal footer. */
export function modalActionButtonStyle(options: PanelButtonOptions = {}): React.CSSProperties {
  return { ...panelButtonStyle(options), ...MODAL_BUTTON_LAYOUT };
}

/** Stands in for a list that has nothing in it yet. */
export function PanelEmpty({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ color: TEXT_GHOST, fontSize: FS.sm, textAlign: "center", padding: 12 }}>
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
    color: spent ? TEXT_DISABLED : ACCENT,
    cursor: spent ? "default" : "pointer",
    fontSize: FS.lg,
    fontWeight: 700,
    minWidth: TOUCH_TARGET,
    minHeight: 36,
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
      <span style={{ color: TEXT_FAINT, fontSize: FS.sm, fontVariantNumeric: "tabular-nums" }}>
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
