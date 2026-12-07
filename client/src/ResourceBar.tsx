import { Coins, Globe2, Orbit } from "lucide-react";
import type { DbConnection } from "./generated";
import { useFmt, useT } from "./i18n";
import { useDbChange } from "./useDbChange";
import { findPlayerPrivateByHex } from "./dbHelpers";
import { useEmpireSummary } from "./empireLive";
import { cssVar } from "./palette";
import { FONT_DISPLAY, FS, GOLD, RADIUS, SURFACE_BG, SURFACE_BORDER, TEXT_COLOR } from "./theme";

/**
 * Credits, probes with the rate they grow at, and planets owned: the economy at a glance,
 * top left on every layout. `bump` replays a short pulse on the credit figure, which the
 * quest-complete toast uses to point at where a reward landed.
 */
export default function ResourceBar({ conn, myIdentity, bump }: { conn: DbConnection; myIdentity: string; bump: number }) {
  const t = useT();
  const fmt = useFmt();
  useDbChange([conn.db.player_private]);
  const credits = Number(findPlayerPrivateByHex(conn, myIdentity)?.credits ?? 0n);

  const summary = useEmpireSummary(conn, myIdentity);

  const item = { display: "inline-flex", alignItems: "center", gap: 5, padding: "0 8px", whiteSpace: "nowrap" } as const;
  const num = { fontFamily: FONT_DISPLAY, fontWeight: 600, fontVariantNumeric: "tabular-nums" } as const;
  return (
    <div
      data-testid="resource-bar"
      role="group"
      aria-label={t("hud.resources")}
      style={{
        display: "flex",
        alignItems: "center",
        minHeight: 44,
        padding: "0 4px",
        background: SURFACE_BG,
        border: `1px solid ${SURFACE_BORDER}`,
        borderRadius: RADIUS.md,
        color: TEXT_COLOR,
        fontSize: FS.sm,
        minWidth: 0,
        overflow: "hidden",
      }}
    >
      {/* Keyed on `bump`, so each reward remounts the figure and replays the pulse. */}
      <span key={bump} className={bump ? "pill-bump" : undefined} style={{ ...item, color: GOLD }} title={t("hud.creditsTitle")} data-testid="hud-credits">
        <Coins size={15} aria-hidden="true" />
        <span style={num}>{fmt.n(credits)}</span>
        <span className="sr-only">{t("noun.credit", credits)}</span>
      </span>
      <span style={item} title={t("hud.probesTitle")} data-testid="hud-probes">
        <Orbit size={15} aria-hidden="true" />
        <span style={num}>{fmt.n(summary.probes)}</span>
        <span className="sr-only">{t("noun.probe", summary.probes)}</span>
        <span style={{ ...num, color: cssVar.success }} data-testid="hud-rate">{t("hud.perMinute", fmt.n(summary.perMinute))}</span>
      </span>
      <span style={item} title={t("hud.planetsTitle")} data-testid="hud-planets">
        <Globe2 size={15} aria-hidden="true" />
        <span style={num}>{fmt.n(summary.planets)}</span>
        <span className="sr-only">{t("noun.planet", summary.planets)}</span>
      </span>
    </div>
  );
}
