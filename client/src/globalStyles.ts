// The app shell's global stylesheet, built from the theme tokens. `vite.config.ts` injects
// it into index.html's head, so it is there before the first paint and before any script
// runs, and index.html itself spells no colour.
//
// Only what an inline style cannot do lives here: hover, focus and pressed states, media
// queries, keyframes, and the few elements rendered outside React (the skip link before
// mount). Everything else is styled where it is drawn, from the same tokens.
import {
  ACCENT, ACCENT_SOFT, FONT_FAMILY, FS, MAP_BG, PANEL_BG, PANEL_BORDER, RADIUS, TOUCH_TARGET,
  WHITE, withAlpha,
} from "./theme";

/** The pointer-hover tint every button in a panel, dialog or the HUD shares. An inset
 *  shadow rather than a background change, so it reads on any fill without overriding the
 *  button's own inline background. */
const HOVER_TINT = `inset 0 0 0 999px ${withAlpha(WHITE, 0.07)}`;
const PRESS_TINT = `inset 0 0 0 999px ${withAlpha(WHITE, 0.12)}`;

/** Read by a screen reader, invisible on screen. Shared by `.sr-only` and the phone
 *  sheet's hidden title, which is hidden only below a breakpoint. */
const SR_ONLY_RULES = `position: absolute !important;
  width: 1px; height: 1px;
  margin: -1px; padding: 0; border: 0;
  overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%);
  white-space: nowrap;`;

export const GLOBAL_CSS = `
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body, #root { width: 100%; height: 100dvh; overflow: hidden; background: ${MAP_BG}; overscroll-behavior: none; }
body { font-family: ${FONT_FAMILY}; -webkit-font-smoothing: antialiased; }
canvas { touch-action: none; }
/* Without this, an iOS press-and-hold on a button (the zoom buttons' hold-to-ramp,
   chiefly) starts a text-selection or callout mid-gesture. */
button, a, input { touch-action: manipulation; user-select: none; -webkit-touch-callout: none; }
/* The send dial: clicking and dragging on it is aiming, and two clicks in a row otherwise
   double-click the nearest label into a text selection. */
.gesture-surface { user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }

/* One hover, focus and pressed look for every control. Keyboard focus only: a mouse click
   draws no ring. */
:focus-visible { outline: 2px solid ${ACCENT}; outline-offset: 2px; }
@media (hover: hover) {
  .side-panel button:not(:disabled):hover,
  [data-modal-card] button:not(:disabled):hover,
  .hud button:not(:disabled):hover,
  button.hud:not(:disabled):hover { box-shadow: ${HOVER_TINT}; }
}
.side-panel button:not(:disabled):active,
[data-modal-card] button:not(:disabled):active,
.hud button:not(:disabled):active,
button.hud:not(:disabled):active { box-shadow: ${PRESS_TINT}; }

/* The skip link: off screen until it takes keyboard focus. */
.skip-link { position: absolute; left: 8px; top: -60px; z-index: 3000; padding: 10px 14px;
  background: ${PANEL_BG}; color: ${ACCENT}; border: 1px solid ${PANEL_BORDER}; border-radius: ${RADIUS.sm}px;
  font: 600 ${FS.md}px ${FONT_FAMILY}; text-decoration: none; }
.skip-link:focus { top: 8px; }
/* Read by a screen reader, invisible on screen: live regions, and text that says what a
   colour or an icon only shows. */
.sr-only {
  ${SR_ONLY_RULES}
}

/* On a touchscreen every control in a panel, a dialog or the HUD is at least a 44 px
   target (the class is set in main.tsx). The drawn size stays as designed; only the hit
   area grows. \`.inline-link\` opts out, for a name inside running text. */
body.touch-ui .side-panel button:not(.inline-link),
body.touch-ui [data-modal-card] button:not(.inline-link),
body.touch-ui .hud button:not(.inline-link) {
  /* Over the inline minimum a component sets for the mouse (a small button is 32 px). */
  min-height: ${TOUCH_TARGET}px !important;
  min-width: ${TOUCH_TARGET}px !important;
}
body.touch-ui .touch-row { min-height: ${TOUCH_TARGET}px; }
body.touch-ui .touch-hit { min-height: ${TOUCH_TARGET}px; min-width: ${TOUCH_TARGET}px; }

/* Side panels: a column on the right on a wide screen, a bottom sheet above the navigation
   bar on a phone held upright, and a narrower column left of the rail on a phone on its
   side. Positions come inline from the HUD edges (SidePanel.tsx); these rules only reshape.
   The same width rule as isPhoneLayout in useViewport.ts. */
.side-panel { padding-right: env(safe-area-inset-right); }
@media (max-width: 600px) {
  .side-panel {
    top: auto !important;
    left: 0 !important;
    right: 0 !important;
    width: 100% !important;
    height: min(66dvh, calc(100dvh - var(--hud-bottom, 0px) - 120px - env(safe-area-inset-top))) !important;
    border-left: none !important;
    border-top: 1px solid ${PANEL_BORDER};
    border-radius: ${RADIUS.lg}px ${RADIUS.lg}px 0 0;
    padding-left: env(safe-area-inset-left);
    padding-right: env(safe-area-inset-right);
  }
  .side-panel[data-expanded="true"] { height: calc(100dvh - var(--hud-bottom, 0px) - 24px - env(safe-area-inset-top)) !important; }
  .side-panel[data-open="true"] { transform: translateY(0) !important; animation: sheet-in 0.22s ease-out; }
  .side-panel[data-open="false"] { transform: translateY(110%) !important; }
}
@media (pointer: coarse) and (max-height: 500px) and (min-width: 601px) {
  .side-panel { width: min(420px, 58vw) !important; }
}
@keyframes sheet-in { from { transform: translateY(40%); opacity: 0.4; } to { transform: translateY(0); opacity: 1; } }
/* The body scrolls, so nothing in it needs to shrink. Without this a child with its own
   overflow (a tab row, a list) may be squeezed to nothing once the content is taller than
   the panel. An inline flex value, such as the chat list's, still wins. */
.side-panel-body > * { flex-shrink: 0; }
.side-panel .sheet-grab { display: none; }
@media (max-width: 600px) { .side-panel .sheet-grab { display: block; } }
/* The panel's title row. Here rather than inline so the phone rule below can drop it. */
.side-panel-head { display: flex; align-items: center; gap: 8px; padding: 8px 8px 8px 16px; min-height: 56px; flex-shrink: 0; }
/* A phone sheet with tabs has no title row: the tabs name the panel, so the row's height
   goes to the content. The heading stays for screen readers, and the close button sits in
   the corner beside the handle, whose row is a full touch target tall to hold it. */
@media (max-width: 600px) {
  .side-panel[data-grouped="true"] .sheet-grab { min-height: ${TOUCH_TARGET}px; }
  .side-panel[data-grouped="true"] .side-panel-head {
    position: absolute; top: 0; right: calc(4px + env(safe-area-inset-right));
    min-height: 0; padding: 0;
  }
  .side-panel[data-grouped="true"] .side-panel-head h2 { ${SR_ONLY_RULES} }
}
/* The first-send coach points at the map; a panel open over the map hides it until it closes. */
[data-panel-open] [data-testid="first-send-coach"] { display: none !important; }
/* An open panel pushes the map tools left on a wide screen instead of covering them. */
@media (min-width: 601px) {
  [data-panel-open] .map-tools { right: calc(400px + 16px + env(safe-area-inset-right)) !important; }
}

/* The HUD's own scrollbar is hidden: the fade at whichever edge still has more buttons
   than fit (edgeFade.ts) marks the row as scrollable in its place. */
.nav-scroll { scrollbar-width: none; -ms-overflow-style: none; }
.nav-scroll::-webkit-scrollbar { display: none; }

/* The connecting spinner (see EntryUI.tsx). */
.connect-spinner {
  width: 38px;
  height: 38px;
  border: 3px solid ${ACCENT_SOFT};
  border-top-color: ${ACCENT};
  border-radius: 50%;
  animation: connect-spin 0.9s linear infinite;
}
@keyframes connect-spin { to { transform: rotate(360deg); } }

/* The control the current tutorial step points at: a full outline that steps out and back,
   never a glow. */
.quest-highlight { position: relative; }
.quest-highlight::after {
  content: "";
  position: absolute;
  inset: -4px;
  border: 2px solid ${ACCENT};
  border-radius: inherit;
  pointer-events: none;
  animation: quest-pulse 1.4s ease-in-out infinite;
}
/* Transform only, so the pulse runs on the compositor instead of repainting every frame. */
@keyframes quest-pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }

/* The coach mark's demonstration of a drag: a finger moving from one point to another. */
.coach-finger { animation: coach-drag 2.4s ease-in-out infinite; }
@keyframes coach-drag {
  0% { transform: translate(0, 0); opacity: 0; }
  12% { opacity: 1; }
  70% { transform: translate(var(--dx), var(--dy)); opacity: 1; }
  85%, 100% { transform: translate(var(--dx), var(--dy)); opacity: 0; }
}
/* Credits counting up after a reward. */
.pill-bump { animation: pill-bump 0.6s ease-out; }
@keyframes pill-bump { 0% { transform: scale(1); } 30% { transform: scale(1.12); } 100% { transform: scale(1); } }

@media (prefers-reduced-motion: reduce) {
  .connect-spinner { animation-duration: 3s; }
  .quest-highlight::after, .coach-finger, .pill-bump { animation: none; }
  .side-panel { transition: none !important; animation: none !important; }
}
`;
