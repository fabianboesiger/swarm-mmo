import { useId } from "react";

import { WARP_GATE_LOSS_PCT } from "./balance.generated";
import { CYAN, FONT_FAMILY } from "./constants";
import type { FriendlyGate } from "./derivedData";
import { useT } from "./i18n";
import { PANEL_BG, panelInputStyle, TEXT_MUTED } from "./PanelUI";

/**
 * The "Jump via" selector the send dial gets when the source is your own Warp Gate. Lists
 * every supplied friendly gate plus "fly direct"; changing it reprices the dial from the
 * exit gate. Drawn under the dial, clamped to the screen.
 */
export default function JumpSelector({
  jump,
  tollPct,
  x,
  y,
  gateName,
  ownerName,
  onChange,
}: {
  jump: { gates: FriendlyGate[]; via: bigint | null };
  /** The border toll the jump pays into the selected gate's galaxy, null with no jump. */
  tollPct: number | null;
  x: number;
  y: number;
  gateName: (g: FriendlyGate) => string;
  ownerName: (g: FriendlyGate) => string;
  onChange: (via: bigint | null) => void;
}) {
  const t = useT();
  const id = useId();
  const width = 240;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  const vh = typeof window !== "undefined" ? window.innerHeight : 768;
  const left = Math.min(Math.max(8, x - width / 2), vw - width - 8);
  const top = Math.min(y + 140, vh - 90);
  return (
    <div
      data-testid="jump-selector"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        position: "fixed",
        left,
        top,
        width,
        zIndex: 1300,
        background: PANEL_BG,
        border: `1px solid ${CYAN}`,
        borderRadius: 8,
        padding: 8,
        fontFamily: FONT_FAMILY,
        fontSize: "0.75rem",
        display: "flex",
        flexDirection: "column",
        gap: 4,
      }}
    >
      <label htmlFor={id} style={{ color: TEXT_MUTED }}>{t("jump.label")}</label>
      <select
        id={id}
        data-testid="jump-select"
        value={jump.via === null ? "" : jump.via.toString()}
        onChange={(e) => onChange(e.target.value === "" ? null : BigInt(e.target.value))}
        style={{ ...panelInputStyle, width: "100%" }}
      >
        <option value="">{t("jump.none")}</option>
        {jump.gates.map((g) => (
          <option key={g.id.toString()} value={g.id.toString()}>
            {t("jump.gate", gateName(g), ownerName(g))}
          </option>
        ))}
      </select>
      {jump.via !== null && (
        <div data-testid="jump-loss" style={{ color: TEXT_MUTED }}>
          {tollPct != null && tollPct > 0
            ? t("jump.lossToll", WARP_GATE_LOSS_PCT, tollPct)
            : t("jump.loss", WARP_GATE_LOSS_PCT)}
        </div>
      )}
    </div>
  );
}
