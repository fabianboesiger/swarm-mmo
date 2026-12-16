import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { sitePath, useLocale, useT } from "./i18n";
import type { Key } from "./i18n";
import SidePanel from "./SidePanel";
import { panelButtonStyle, SectionLabel, TabList } from "./PanelUI";
import { SHORTCUT_KEYS } from "./Shortcuts";
import { isTouchDevice } from "./useViewport";
import { FS, PANEL_BORDER, TEXT_COLOR, TEXT_MUTED } from "./theme";

/** The basics, in the order a new player meets them. Each is a title and one sentence. */
const BASICS = ["garrison", "take", "send", "produce", "upgrade", "suns"] as const;
/** Every gesture the map takes on a touchscreen. */
const TOUCH = ["tapPlanet", "drag", "dial", "pan", "clear", "pinch", "select", "back"] as const;

/** The window name the wiki opens in, so a second tap on "Full guide" reuses the tab the
 *  first one opened instead of stacking another. */
export const WIKI_WINDOW = "swarm-wiki";

type Tab = "basics" | "touch" | "keys";

/**
 * How to play, without leaving the game: the basics, the touch gestures, and the keyboard
 * and mouse bindings (the same list as the shortcuts dialog). The full wiki is one link
 * away and always opens in the same tab.
 */
export default function HelpPanel({ onClose, onReplayTour }: { onClose: () => void; onReplayTour: () => void }) {
  const t = useT();
  const locale = useLocale();
  const [tab, setTab] = useState<Tab>(isTouchDevice() ? "touch" : "basics");
  const row = { padding: "10px 0", borderBottom: `1px solid ${PANEL_BORDER}`, display: "flex", flexDirection: "column", gap: 2 } as const;

  return (
    <SidePanel
      title={t("help.title")}
      open
      onClose={onClose}
      testId="help-panel"
      footer={
        <>
          <button data-testid="help-replay-tour" onClick={onReplayTour} style={panelButtonStyle({ tone: "neutral" })}>
            {t("help.replayTour")}
          </button>
          <a
            data-testid="help-wiki"
            href={sitePath(locale, "/wiki")}
            target={WIKI_WINDOW}
            rel="noopener"
            style={{ ...panelButtonStyle({ tone: "cyan" }), display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}
          >
            <ExternalLink size={15} aria-hidden="true" />
            {t("help.fullGuide")}
          </a>
        </>
      }
    >
      <TabList
        label={t("help.title")}
        value={tab}
        onSelect={setTab}
        tabs={[
          { id: "basics", label: t("help.tab.basics"), testId: "help-tab-basics" },
          { id: "touch", label: t("help.tab.touch"), testId: "help-tab-touch" },
          { id: "keys", label: t("help.tab.keys"), testId: "help-tab-keys" },
        ]}
      />
      {tab === "basics" && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {BASICS.map((k) => (
            <li key={k} style={row}>
              <SectionLabel style={{ marginBottom: 0 }}>{t(`help.basics.${k}.title` as Key)}</SectionLabel>
              <span style={{ color: TEXT_COLOR, fontSize: FS.sm, lineHeight: 1.5 }}>{t(`help.basics.${k}` as Key)}</span>
            </li>
          ))}
        </ul>
      )}
      {tab === "touch" && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {TOUCH.map((k) => (
            <li key={k} style={{ ...row, color: TEXT_COLOR, fontSize: FS.sm, lineHeight: 1.5 }}>{t(`help.touch.${k}` as Key)}</li>
          ))}
        </ul>
      )}
      {tab === "keys" && (
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {SHORTCUT_KEYS.map((k) => (
            <li key={k} style={{ ...row, color: TEXT_MUTED, fontSize: FS.sm, lineHeight: 1.5 }}>{t(k)}</li>
          ))}
        </ul>
      )}
    </SidePanel>
  );
}
