import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useT } from "./i18n";
import type { Key } from "./i18n/types";
import { techStepCost } from "./constants";
import { formatGraceRemaining } from "./gameLogic";
import { PanelNote, panelButtonStyle } from "./PanelUI";
import { moveEntry, queueEntries, queueProblem, removeEntry } from "./researchQueue";
import { techNameKey } from "./techTree";
import { minutesUntil } from "./techTreeModel";
import { FS, INSET_BG, PANEL_BORDER, TEXT_COLOR, TEXT_GHOST, TEXT_MUTED } from "./theme";

const iconButton: React.CSSProperties = {
  ...panelButtonStyle({ size: "sm" }),
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 4,
};

/**
 * The research queue above the tech tree: the levels lined up, front first, with how long
 * until the front one is bought. Every change sends the whole new list.
 */
export default function ResearchQueueList({
  items,
  levelOf,
  energy,
  incomePerMin,
  active,
  busy,
  onChange,
}: {
  items: readonly number[];
  levelOf: (type: number) => number;
  energy: number;
  incomePerMin: number;
  /** The Command Center is rented: the queue runs. */
  active: boolean;
  busy: boolean;
  onChange: (items: number[]) => void;
}) {
  const t = useT();
  const entries = queueEntries(items, levelOf);
  const head = entries[0];
  const headCost = techStepCost(head.type, head.toLevel - 1);
  const eta = minutesUntil(headCost - energy, incomePerMin);
  const status = !active
    ? t("tech.queue.paused")
    : eta === null
      ? t("tech.queue.noIncome")
      : eta === 0
        ? t("tech.queue.nextNow")
        : t("tech.queue.nextIn", formatGraceRemaining(eta * 60_000));
  const canMove = (i: number, d: -1 | 1) => queueProblem(moveEntry(items, i, d), levelOf) === null && i + d >= 0 && i + d < items.length;

  return (
    <section data-testid="research-queue" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <h3 style={{ margin: 0, fontSize: FS.sm, fontWeight: 600, color: TEXT_COLOR }}>{t("tech.queue.title")}</h3>
        <button
          type="button"
          data-testid="research-queue-clear"
          disabled={busy}
          onClick={() => onChange([])}
          style={panelButtonStyle({ size: "sm", enabled: !busy })}
        >
          {t("tech.queue.clear")}
        </button>
      </div>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexWrap: "wrap", gap: 6 }}>
        {entries.map((e, i) => (
          <li
            key={i}
            data-testid="research-queue-entry"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 6px 4px 10px", borderRadius: 8, border: `1px solid ${PANEL_BORDER}`, background: INSET_BG, fontSize: FS.sm, color: TEXT_COLOR, fontVariantNumeric: "tabular-nums" }}
          >
            <span>{t("tech.queue.entry", t(techNameKey(e.type) as Key), e.toLevel)}</span>
            <button type="button" aria-label={t("tech.queue.moveUp")} title={t("tech.queue.moveUp")} disabled={busy || !canMove(i, -1)} onClick={() => onChange(moveEntry(items, i, -1))} style={iconButton}>
              <ChevronUp size={14} aria-hidden="true" />
            </button>
            <button type="button" aria-label={t("tech.queue.moveDown")} title={t("tech.queue.moveDown")} disabled={busy || !canMove(i, 1)} onClick={() => onChange(moveEntry(items, i, 1))} style={iconButton}>
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            <button type="button" data-testid="research-queue-remove" aria-label={t("tech.queue.remove")} title={t("tech.queue.remove")} disabled={busy} onClick={() => onChange(removeEntry(items, i, levelOf))} style={iconButton}>
              <X size={14} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
      <PanelNote testId="research-queue-status">
        <span style={{ color: active ? TEXT_GHOST : TEXT_MUTED }}>{status}</span>
      </PanelNote>
    </section>
  );
}
