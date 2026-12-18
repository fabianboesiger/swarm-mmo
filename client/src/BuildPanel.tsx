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
  baseDefencePct,
  effectiveModules,
  stepNameKey,
  totalSlotsUsed,
  type BaseLine,
} from "./baseModules";
import { baseRadius, baseEnergyPerTick, baseUpkeepPerTick, MAX_LEVEL, refinedEnergy } from "./constants";
import { TECH_KEYS, isHinderer, techLevel } from "./techTree";
import TechIcon from "./TechIcon";
import { techDescValue } from "./techTreeModel";
import { ANCHOR_JUMP_LOSS_PCT } from "./balance.generated";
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
import { buildMenuRows, fieldEffectRows, inactiveStep, slotBar, type BuildRow, type FieldEffectRow } from "./targeting";
import { baseSuperprobesNow, buildPlayerData, levelsOf, ownerOpenFit } from "./derivedData";
import { hexOfOrNull } from "./identityHex";
import { serverNow } from "./serverClock";
import { useDbChange } from "./useDbChange";
import { ACCENT, FIELD_EFFECT, FS, PANEL_BORDER, PANEL_INPUT_BORDER, TEXT_DIM, TEXT_GHOST, TEXT_MUTED, TEXT_STRONG } from "./theme";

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
  onBuildFieldEffect,
  onClose,
}: {
  conn: DbConnection;
  baseId: bigint;
  baseName: string;
  onBuild: (baseId: bigint, line: number) => void;
  /** Build a field effect, by its tech id. */
  onBuildFieldEffect: (baseId: bigint, upgradeType: number) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [confirm, setConfirm] = useState<BuildRow | null>(null);
  const [confirmFx, setConfirmFx] = useState<FieldEffectRow | null>(null);
  // Re-render on base table changes, so the panel follows a build as the row updates.
  // And on tech changes: a step works only while its owner has it open.
  useDbChange([conn.db.base, conn.db.player_tech]);
  const base = conn.db.base.baseId.find(baseId);
  if (!base) return null;

  const supplied = baseSuperprobesNow(base, serverNow()) > 0;
  const players = buildPlayerData(conn, "");
  const ownerHex = hexOfOrNull(base.ownerId);
  const open = ownerHex === null ? EMPTY_FIT : ownerOpenFit(players, ownerHex);
  const refining = ownerHex === null ? 0 : levelsOf(players, ownerHex).refining;
  // What the base runs on: built steps above the owner's open ones do nothing.
  const running = { level: base.level, modules: effectiveModules(base.modules, ownerHex === null ? null : open) };
  const buildBase = { level: base.level, modules: base.modules, extraModules: base.extraModules, supplied, open };
  const rows = buildMenuRows(buildBase);
  const ownerLevels = ownerHex === null ? undefined : levelsOf(players, ownerHex);
  const fxRows = fieldEffectRows(buildBase, (type) => techLevel(ownerLevels, type));
  const techName = (type: number) => t(`tech.${TECH_KEYS[type]}` as Key);
  const fit = decodeFit(base.modules);
  const legacy = fit === null;
  const used = totalSlotsUsed(fit ?? EMPTY_FIT, base.extraModules);
  const bar = slotBar(base);
  const narrow = typeof window !== "undefined" && window.innerWidth < 520;

  const effect = (line: BaseLine, step: number): string => {
    if (step === 0) return t("build.nothing");
    switch (line) {
      case "energy": return t("build.effect.energy", refinedEnergy(baseEnergyFor(running), refining));
      case "radius": return t("build.effect.radius", baseReach(running));
      case "launch":
        return step >= 3
          ? t("build.effect.anchor", ANCHOR_JUMP_LOSS_PCT)
          : t(step >= 2 ? "build.effect.warpGate" : "build.effect.shipyard");
      case "defence": return t("build.effect.defence", baseDefencePct(running.modules) / 100);
    }
  };

  const reasonText = (row: BuildRow): string | null => {
    const r = row.reason;
    if (!r) return null;
    if (r.kind === "supply") return t("build.reason.supply");
    if (r.kind === "gate") return t("tech.requires", techName(r.tech), r.level);
    if (r.kind === "slots") return t("build.reason.slots", r.missing, r.targetLevel);
    return t("build.reason.full", r.missing, MAX_LEVEL);
  };

  const fxReasonText = (row: FieldEffectRow): string | null => {
    const r = row.reason;
    if (!r || r.kind === "built") return null;
    if (r.kind === "unlock") return t("build.reason.unlock");
    if (r.kind === "radius") return t("build.reason.radius");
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
          <div>{t("build.economy", baseUpkeepPerTick(base.level), refinedEnergy(baseEnergyFor(running), refining))}</div>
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
                // Built, but above what the owner's tree opens: it does nothing for now.
                const inactive = (built || passed) && step > open[row.line];
                return (
                  <span key={id} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    {i > 0 && <span aria-hidden style={{ color: TEXT_DIM }}>&gt;</span>}
                    <span
                      data-step-state={inactive ? "inactive" : built ? "built" : passed ? "passed" : "pending"}
                      style={{
                        color: inactive ? TEXT_GHOST : built ? ACCENT : passed ? TEXT_MUTED : TEXT_DIM,
                        fontWeight: built ? 700 : 400,
                        opacity: built || passed ? 1 : 0.6,
                        textDecoration: inactive ? "line-through" : "none",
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
            <div style={{ color: TEXT_MUTED, fontSize: FS.xs }}>{effect(row.line, Math.min(row.current, open[row.line]))}</div>
            {(() => {
              const off = ownerHex === null || legacy ? null : inactiveStep(row, open);
              return off && (
                <PanelNote testId={`build-inactive-${row.line}`}>
                  {t("build.inactive", t(stepNameKey(row.steps[row.current - 1])), techName(off.tech), off.level)}
                </PanelNote>
              );
            })()}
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
        <div
          data-testid="build-field-effects"
          style={{ display: "flex", flexDirection: "column", gap: 8, borderTop: `1px solid ${PANEL_BORDER}`, paddingTop: 10 }}
        >
          <div style={{ color: TEXT_STRONG, fontSize: FS.sm, fontWeight: 700 }}>{t("build.fieldEffects")}</div>
          {fxRows.map((row) => {
            const reason = fxReasonText(row);
            const name = t(stepNameKey(row.fx));
            const effectAt = t(`tech.${row.fx}.desc` as `tech.velocity.desc`, techDescValue(row.tech, Math.max(row.level, 1)));
            return (
              <div key={row.fx} data-testid={`build-fx-${row.fx}`} data-built={row.built} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: FS.sm }}>
                  <TechIcon kind={isHinderer(row.fx) ? "hinderer" : "helper"} />
                  <span style={{ color: TEXT_STRONG, fontWeight: 600, flex: 1 }}>{name}</span>
                  <span style={{ color: TEXT_MUTED, fontSize: FS.xs }}>{t("build.fieldSlots", row.slots)}</span>
                  {row.built ? (
                    <span style={{ color: FIELD_EFFECT, fontSize: FS.xs, fontWeight: 600 }}>{t("build.fieldBuilt")}</span>
                  ) : (
                    <button
                      data-testid={`build-fx-action-${row.fx}`}
                      disabled={!row.enabled}
                      onClick={() => setConfirmFx(row)}
                      style={panelButtonStyle({ enabled: row.enabled, size: "sm" })}
                    >
                      {t("build.confirm")}
                    </button>
                  )}
                </div>
                <div style={{ color: row.level > 0 ? TEXT_MUTED : TEXT_GHOST, fontSize: FS.xs }}>{effectAt}</div>
                {reason && <PanelNote testId={`build-fx-reason-${row.fx}`}>{reason}</PanelNote>}
              </div>
            );
          })}
        </div>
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
      <ConfirmDialog
        open={confirmFx !== null}
        title={confirmFx ? t("build.confirmTitle", t(stepNameKey(confirmFx.fx)), baseName) : ""}
        detail={confirmFx ? t("build.confirmFieldDetail", confirmFx.slots) : undefined}
        confirmLabel={t("build.confirm")}
        onConfirm={() => {
          if (confirmFx) onBuildFieldEffect(baseId, confirmFx.tech);
          setConfirmFx(null);
        }}
        onCancel={() => setConfirmFx(null)}
      />
    </>,
    document.body,
  );
}
