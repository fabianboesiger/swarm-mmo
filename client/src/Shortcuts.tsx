/* eslint-disable react-refresh/only-export-components --
   `openShortcuts` and the host that renders the list are one feature: the open flag is
   module state so the map controls, the tips card and the ? key can all open it. */
import { useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useT } from "./i18n";
import type { Key } from "./i18n";
import {
  ModalOverlay,
  ModalTitle,
  modalActionButtonStyle,
  modalActionsRowStyle,
} from "./PanelUI";
import { FS, TEXT_MUTED } from "./theme";

/** Every keyboard and mouse binding the map has, in the order a new player needs them. */
export const SHORTCUT_KEYS = [
  "shortcuts.pan",
  "shortcuts.zoom",
  "shortcuts.box",
  "shortcuts.ctrlDrag",
  "shortcuts.digits",
  "shortcuts.exact",
  "shortcuts.defend",
  "shortcuts.space",
  "shortcuts.escape",
  "shortcuts.clearClick",
  "shortcuts.enemy",
  "shortcuts.mapFocus",
  "shortcuts.mapShift",
  "shortcuts.mapPages",
  "shortcuts.mapInfo",
  "shortcuts.mapSend",
  "shortcuts.record",
  "shortcuts.help",
] as const satisfies readonly Key[];

// Module state, shared by design: one list for the whole app. Written only by
// `openShortcuts` and `closeShortcuts`.
let open = false;
const listeners = new Set<() => void>();
function set(next: boolean) {
  if (open === next) return;
  open = next;
  for (const l of listeners) l();
}
export const openShortcuts = () => set(true);
export const closeShortcuts = () => set(false);
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Whether a key press belongs to a text field rather than to the map. */
function typing(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null;
  const tag = el?.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!el?.isContentEditable;
}

/**
 * The list of keyboard and mouse bindings. Before this, the only place most of them were
 * written down was one random tip per load, and the tips can be turned off for good.
 * Rendered once, in the game view; `?` toggles it anywhere outside a text field.
 */
export function ShortcutsHost() {
  const t = useT();
  const isOpen = useSyncExternalStore(subscribe, () => open, () => false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "?" || typing(e)) return;
      e.preventDefault();
      set(!open);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (!isOpen) return null;
  return createPortal(
    <ModalOverlay onDismiss={closeShortcuts} zIndex={1980} width={420} testId="shortcuts">
      <ModalTitle>{t("shortcuts.title")}</ModalTitle>
      <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 6 }}>
        {SHORTCUT_KEYS.map((k) => (
          <li key={k} style={{ color: TEXT_MUTED, fontSize: FS.sm, lineHeight: 1.45 }}>
            {t(k)}
          </li>
        ))}
      </ul>
      <div style={modalActionsRowStyle}>
        <button onClick={closeShortcuts} style={modalActionButtonStyle({ tone: "neutral", size: "lg" })}>
          <X size={15} />
          {t("common.close")}
        </button>
      </div>
    </ModalOverlay>,
    document.body,
  );
}
