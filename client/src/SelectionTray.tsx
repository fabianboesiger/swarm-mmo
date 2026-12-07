import { useLayoutEffect, useRef, type ReactNode } from "react";
import { aboveHudBottom } from "./constants";
import { cardSurfaceStyle } from "./PanelUI";
import { FS, Z_MAP_UI } from "./theme";

/** The CSS variable the tray publishes its height (plus its gap) in while it is up. */
export const SELECTION_TRAY_VAR = "--select-tray";
const GAP = 12;

/**
 * What is selected and what can be done with it, docked at the bottom of the map like the
 * send dial's actions. It used to float under the top bar, which is where the map centres
 * and where the planet a player wants to tap next usually is.
 *
 * While it is up it publishes its height as `--select-tray`, so the notices and, on a
 * phone, the map tools stand on it rather than under it.
 */
export default function SelectionTray({ phone, summary, children }: {
  phone: boolean;
  /** One or two lines: the count, and what a tap on the map does now. */
  summary: ReactNode;
  /** The actions, as IconButton tiles. */
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement.style;
    const publish = () => root.setProperty(SELECTION_TRAY_VAR, `${el.offsetHeight + GAP}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.removeProperty(SELECTION_TRAY_VAR);
    };
  }, []);

  return (
    <div
      ref={ref}
      data-testid="selection-tray"
      className="hud"
      style={{
        position: "absolute",
        bottom: aboveHudBottom(GAP),
        ...(phone
          ? { left: "calc(12px + env(safe-area-inset-left))", right: "calc(12px + env(safe-area-inset-right))" }
          : { left: "50%", transform: "translateX(-50%)", maxWidth: "calc(100vw - 200px)" }),
        display: "flex",
        flexDirection: "column",
        alignItems: "stretch",
        gap: 10,
        padding: 12,
        ...cardSurfaceStyle,
        fontSize: FS.sm,
        textAlign: "center",
        zIndex: Z_MAP_UI,
      }}
    >
      <div data-testid="selection-summary">{summary}</div>
      {/* Wraps rather than running off a narrow phone when a selection has five actions. */}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>{children}</div>
    </div>
  );
}
