/* eslint-disable react-refresh/only-export-components --
   The style helpers belong next to the components that share their tokens, as in PanelUI.
   Nothing here holds state. */
import React from "react";
import { TONE_DANGER } from "./PanelUI";
import { ACCENT, ACCENT_INK, ACCENT_PRESSED, FONT_DISPLAY, FONT_FAMILY, FS, INSET_BG, MAP_BG, PANEL_INPUT_BORDER, RADIUS, RAISED_BG, TEXT_DISABLED, TEXT_FAINT, TEXT_MUTED, TEXT_STRONG, TOUCH_TARGET } from "./theme";

/**
 * The visual language of the screens outside the game: the entry screen, the connecting
 * splash, and the email login page. PanelUI is the same idea for the side panels, and the
 * two are deliberately separate — panel chrome is small, dense and bordered, while these
 * are one centred column of large type on the page background.
 */

/** The full-viewport centred column every entry surface sits in. */
export function EntryScreen({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  return (
    <div
      style={{
        position: "relative",
        width: "100vw",
        height: "100dvh",
        background: MAP_BG,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        fontFamily: FONT_FAMILY,
        overflow: "hidden",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/**
 * The connecting indicator. The animation is a class rather than inline style because
 * keyframes cannot be expressed in a style object; `.connect-spinner` lives in the
 * `<style>` block in index.html, next to the other global classes.
 */
export function EntrySpinner() {
  return <div className="connect-spinner" data-testid="connect-spinner" />;
}

/**
 * One line of small text under whatever the screen is about: the connection step, the
 * hint above a field, or an error. `role="status"` so a reader that replaces the text in
 * place (connecting → loading → entering) is announced rather than silently swapped.
 */
export function EntryStatus({
  children,
  tone = "muted",
  ...rest
}: { tone?: "muted" | "danger" } & React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      role="status"
      {...rest}
      style={{
        color: tone === "danger" ? TONE_DANGER : TEXT_MUTED,
        fontSize: FS.md,
        lineHeight: 1.5,
        textAlign: "center",
        maxWidth: 360,
        padding: "0 20px",
        ...rest.style,
      }}
    >
      {children}
    </p>
  );
}

export interface EntryButtonOptions {
  /** `hero` is PLAY and RETRY; `md` is a form's submit. Default `hero`. */
  size?: "hero" | "md";
  /** False greys the button and drops the pointer cursor. */
  enabled?: boolean;
  /** The pressed state of PLAY, while a connect is starting. */
  filled?: boolean;
}

const ENTRY_BUTTON_SIZES = {
  hero: { fontFamily: FONT_DISPLAY, fontSize: FS.xl, minHeight: 56, padding: "0 40px", borderRadius: RADIUS.md },
  md: { fontFamily: FONT_FAMILY, fontSize: FS.md, minHeight: TOUCH_TARGET, padding: "0 28px", borderRadius: RADIUS.sm },
} as const;

/**
 * The entry screens' primary button, the same solid accent as the game's and the site's.
 * A style rather than a component, as in PanelUI: call sites attach it to buttons that
 * differ in everything but their look.
 */
export function entryButtonStyle({
  size = "hero",
  enabled = true,
  filled = false,
}: EntryButtonOptions = {}): React.CSSProperties {
  return {
    background: !enabled ? RAISED_BG : filled ? ACCENT_PRESSED : ACCENT,
    border: "none",
    color: enabled ? ACCENT_INK : TEXT_DISABLED,
    cursor: enabled ? "pointer" : "default",
    fontWeight: 600,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    transition: "background 0.2s",
    WebkitTapHighlightColor: "transparent",
    ...ENTRY_BUTTON_SIZES[size],
  };
}

/** Spread onto an `<input>` on an entry screen. */
export const entryInputStyle: React.CSSProperties = {
  fontSize: FS.lg,
  fontFamily: FONT_FAMILY,
  padding: "12px 16px",
  background: INSET_BG,
  color: TEXT_STRONG,
  borderWidth: 1,
  borderStyle: "solid",
  borderColor: PANEL_INPUT_BORDER,
  borderRadius: RADIUS.sm,
  width: "min(260px, 80vw)",
  textAlign: "center",
};

/**
 * The quiet way out of a screen: log in, play as guest instead, use a different email.
 * Renders a `<button>` so it is reachable by keyboard and named for a role locator; it
 * looks like a link because it is one action among several, none of them the point of the
 * screen.
 */
export function EntryLink({
  onClick,
  children,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      onClick={onClick}
      {...rest}
      onMouseOver={(e) => (e.currentTarget.style.color = ACCENT)}
      onMouseOut={(e) => (e.currentTarget.style.color = TEXT_FAINT)}
      style={{
        background: "none",
        border: "none",
        padding: 4,
        color: TEXT_FAINT,
        fontFamily: FONT_FAMILY,
        fontSize: FS.md,
        cursor: "pointer",
        transition: "color 0.2s",
        ...rest.style,
      }}
    >
      {children}
    </button>
  );
}
