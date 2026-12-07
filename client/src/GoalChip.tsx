import { ChevronDown, Flag } from "lucide-react";
import type { DbConnection } from "./generated";
import { useFmt, useT } from "./i18n";
import type { Key } from "./i18n";
import { useQuestProgress } from "./useQuestProgress";
import { useEmpireSummary } from "./empireLive";
import { questMeter } from "./quests";
import { ACCENT, FONT_FAMILY, FS, INSET_BG, PANEL_BORDER, RADIUS, SURFACE_BG, SURFACE_BORDER, TEXT_FAINT, TEXT_STRONG } from "./theme";

/**
 * The current tutorial goal in one line, with a meter where the quest has a number to count
 * towards. Replaces the quest card that used to sit over the map; tapping it opens the full
 * list as a sheet. Gone once the tutorial is done.
 */
export default function GoalChip({ conn, myIdentity, open, onToggle }: {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const fmt = useFmt();
  // The same projected numbers the resource bar and the planets on the map show.
  const empire = useEmpireSummary(conn, myIdentity);
  const { current } = useQuestProgress(conn, myIdentity);
  if (!current) return null;
  const meter = questMeter(current, { planets: empire.planets, maxGarrison: empire.maxProbes });
  const goal = t(`quest.${current.key}.goal` as Key);
  return (
    <button
      className="hud"
      data-testid="quest-panel"
      aria-expanded={open}
      aria-label={meter ? t("goal.aria", goal, `${fmt.n(meter.have)} / ${fmt.n(meter.need)}`) : t("goal.ariaPlain", goal)}
      onClick={onToggle}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        width: "100%",
        minHeight: 44,
        padding: "6px 12px",
        background: SURFACE_BG,
        border: `1px solid ${open ? ACCENT : SURFACE_BORDER}`,
        borderRadius: RADIUS.md,
        color: TEXT_STRONG,
        fontFamily: FONT_FAMILY,
        fontSize: FS.sm,
        fontWeight: 600,
        textAlign: "left",
        cursor: "pointer",
      }}
    >
      <Flag size={16} aria-hidden="true" style={{ color: ACCENT, flexShrink: 0 }} />
      <span aria-hidden="true" style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        <span data-testid="goal-text" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{goal}</span>
        {meter && (
          <span style={{ display: "block", height: 4, background: INSET_BG, border: `1px solid ${PANEL_BORDER}`, borderRadius: RADIUS.pill, overflow: "hidden" }}>
            <span style={{ display: "block", height: "100%", width: `${(meter.have / meter.need) * 100}%`, background: ACCENT }} />
          </span>
        )}
      </span>
      {meter && (
        <span aria-hidden="true" data-testid="goal-progress" style={{ color: TEXT_FAINT, fontSize: FS.xs, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
          {fmt.n(meter.have)} / {fmt.n(meter.need)}
        </span>
      )}
      <ChevronDown size={16} aria-hidden="true" style={{ color: TEXT_FAINT, flexShrink: 0, transform: open ? "rotate(180deg)" : undefined }} />
    </button>
  );
}
