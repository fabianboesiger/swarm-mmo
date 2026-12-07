import { useState } from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";

import ConfirmDialog from "./ConfirmDialog";
import {
  BASE_LINES,
  baseEnergyFor,
  baseReach,
  decodeFit,
  EMPTY_FIT,
  slotsUsed,
  baseDefencePct,
  stepNameKey,
  type BaseLine,
} from "./baseModules";
import { baseRadius, baseEnergyPerTick, baseUpkeepPerTick, MAX_LEVEL } from "./constants";
import type { DbConnection } from "./generated";
import { useT } from "./i18n";
import type { Key } from "./i18n/types";
import {
  ModalOverlay,
  ModalTitle,
  modalActionButtonStyle,
  modalActionsRowStyle,
  panelButtonStyle,
  PanelNote,
} from "./PanelUI";
import { buildMenuRows, slotBar, type BuildRow } from "./targeting";
import { baseSuperprobesNow } from "./derivedData";
import { serverNow } from "./serverClock";
import { useDbChange } from "./useDbChange";
import { ACCENT, FS, PANEL_BORDER, PANEL_INPUT_BORDER, TEXT_DIM, TEXT_MUTED, TEXT_STRONG } from "./theme";

/**
 * The Build panel for one of your own bases: the slot bar, then one row per module line with
 * its step track, what the current step does, and one action. Every rule comes from
 * `buildMenuRows`; this only renders it. The panel stays open after a build and updates from
 * the subscription.
 */
export default function BuildPanel({
  conn,
  baseId,
  baseName,
  onBuild,
  onClose,
}: {
  conn: DbConnection;
  baseId: bigint;
  baseName: string;
  onBuild: (baseId: bigint, line: number) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [confirm, setConfirm] = useState<BuildRow | null>(null);
  // Re-render on base table changes, so the panel follows a build as the row updates.
  useDbChange([conn.db.base]);
  const base = conn.db.base.baseId.find(baseId);
  if (!base) return null;

  const supplied = baseSuperprobesNow(base, serverNow()) > 0;
  const rows = buildMenuRows({ level: base.level, modules: base.modules, supplied });
  const fit = decodeFit(base.modules);
  const legacy = fit === null;
  const used = slotsUsed(fit ?? EMPTY_FIT);
  const bar = slotBar(base);
  const narrow = typeof window !== "undefined" && window.innerWidth < 520;

  const effect = (line: BaseLine, step: number): string => {
    if (step === 0) return t("build.nothing");
    switch (line) {
      case "energy": return t("build.effect.energy", baseEnergyFor(base));
      case "radius": return t("build.effect.radius", baseReach(base));
      case "launch": return t(step >= 2 ? "build.effect.warpGate" : "build.effect.shipyard");
      case "defence": return t("build.effect.defence", baseDefencePct(base.modules) / 100);
    }
  };

  const reasonText = (row: BuildRow): string | null => {
    const r = row.reason;
    if (!r) return null;
    if (r.kind === "supply") return t("build.reason.supply");
    if (r.kind === "slots") return t("build.reason.slots", r.missing, r.targetLevel);
    return t("build.reason.full", r.missing, MAX_LEVEL);
  };

  const actionLabel = (row: BuildRow): string => {
    if (row.action === "complete") return t("build.complete");
    const name = t(stepNameKey(row.next!));
    return row.action === "build"
      ? t("build.action.build", name, row.nextSlots)
      : t("build.action.upgrade", name, row.slotDelta);
  };

  return createPortal(
    <>
      <ModalOverlay
        onDismiss={onClose}
        zIndex={1500}
        width={narrow ? window.innerWidth - 16 : 440}
        maxWidth="calc(100vw - 16px)"
        testId="build-panel"
      >
        <ModalTitle>{t("build.title", baseName, base.level)}</ModalTitle>
        <div data-testid="build-slots" role="img" aria-label={t("build.slotsUsed", used, base.level)}
          style={{ display: "flex", gap: 4 }}>
          {bar.map((cell, i) => (
            <div
              key={i}
              data-cell={cell}
              style={{
                flex: 1,
                height: 12,
                borderRadius: 2,
                background: cell === "used" ? ACCENT : "transparent",
                border: `1px solid ${cell === "locked" ? PANEL_INPUT_BORDER : ACCENT}`,
                opacity: cell === "locked" ? 0.4 : 1,
              }}
            />
          ))}
        </div>
        <div style={{ color: TEXT_MUTED, fontSize: FS.xs, lineHeight: 1.5 }}>
          <div>{t("build.slotsUsed", used, base.level)}</div>
          <div>{t("build.economy", baseUpkeepPerTick(base.level), baseEnergyFor(base))}</div>
        </div>
        {legacy && (
          <PanelNote testId="build-legacy">
            {t("build.legacyNote", baseEnergyPerTick(base.level), baseRadius(base.level))}
          </PanelNote>
        )}
        {rows.map((row) => (
          <div
            key={row.line}
            data-testid={`build-row-${row.line}`}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              borderTop: `1px solid ${PANEL_BORDER}`,
              paddingTop: 10,
            }}
          >
            <div style={{ color: TEXT_STRONG, fontSize: FS.sm, fontWeight: 700 }}>
              {t(`build.line.${row.line}` as Key)}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center", fontSize: FS.xs }}>
              {row.steps.map((id, i) => {
                const step = i + 1;
                const built = step === row.current;
                const passed = step < row.current;
                return (
                  <span key={id} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    {i > 0 && <span aria-hidden style={{ color: TEXT_DIM }}>&gt;</span>}
                    <span
                      data-step-state={built ? "built" : passed ? "passed" : "pending"}
                      style={{
                        color: built ? ACCENT : passed ? TEXT_MUTED : TEXT_DIM,
                        fontWeight: built ? 700 : 400,
                        opacity: built || passed ? 1 : 0.6,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 2,
                      }}
                    >
                      {passed && <Check size={12} aria-hidden />}
                      {t(stepNameKey(id))}
                    </span>
                  </span>
                );
              })}
            </div>
            <div style={{ color: TEXT_MUTED, fontSize: FS.xs }}>{effect(row.line, row.current)}</div>
            <button
              data-testid={`build-action-${row.line}`}
              disabled={!row.enabled}
              onClick={() => setConfirm(row)}
              style={{ ...panelButtonStyle({ enabled: row.enabled, block: true }) }}
            >
              {actionLabel(row)}
            </button>
            {reasonText(row) && <PanelNote testId={`build-reason-${row.line}`}>{reasonText(row)}</PanelNote>}
          </div>
        ))}
        <div style={modalActionsRowStyle}>
          <button onClick={onClose} style={modalActionButtonStyle({ tone: "neutral", size: "lg" })}>
            <X size={15} />{t("radial.close")}
          </button>
        </div>
      </ModalOverlay>
      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.next ? t("build.confirmTitle", t(stepNameKey(confirm.next)), baseName) : ""}
        detail={
          confirm
            ? [
                t("build.confirmDetail", confirm.nextSlots),
                legacy ? t("build.legacyNote", baseEnergyPerTick(base.level), baseRadius(base.level)) : null,
              ].filter(Boolean).join(" ")
            : undefined
        }
        confirmLabel={t("build.confirm")}
        onConfirm={() => {
          if (confirm) onBuild(baseId, BASE_LINES.indexOf(confirm.line));
          setConfirm(null);
        }}
        onCancel={() => setConfirm(null)}
      />
    </>,
    document.body,
  );
}
