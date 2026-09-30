import { useState } from "react";
import { useT } from "./i18n";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import ConfirmDialog from "./ConfirmDialog";
import { reportOutcome } from "./reportOutcome";
import {
  sunEnergyPerTick,
  techStepCost,
  techCumulativeCost,
  MAX_UPGRADE_LEVEL,
  TECH_ASSAULT_PER_LEVEL,
  TECH_CONSTRUCTION_PER_LEVEL,
  TECH_CONVERSION_PER_LEVEL,
  TECH_DEFENCE_PER_LEVEL,
  TECH_NAVIGATION_PER_LEVEL,
  TECH_SALVAGE_PER_LEVEL,
  TECH_TERRAFORMING_PER_LEVEL,
  TECH_TOUGHNESS_PER_LEVEL,
  TECH_VELOCITY_PER_LEVEL,
  UPGRADE_RESET_COST_CREDITS,
} from "./constants";
import {
  PanelBox,
  PanelNote,
  panelButtonStyle,
  TEXT_GHOST,
  TEXT_MUTED,
  TEXT_STRONG,
  TONE_GOLD,
} from "./PanelUI";
import { TECH_BRANCHES, unmetPrerequisite } from "./techTree";
import { useDbChange } from "./useDbChange";
import { hexOf } from "./identityHex";
import { planetAndSunCountOf } from "./dbHelpers";

/** What a multiplying tech reads as at `level`: "1.05". */
const multiplier = (perLevel: number, level: number) =>
  (1 + perLevel * level).toFixed(perLevel < 0.01 ? 3 : 2);

/** What a percentage tech reads as at `level`: "0.5". */
const percentPerLevel = (perLevel: number, level: number) =>
  (perLevel * 100 * level).toFixed(1);

export default function TechPanel({ conn, myIdentity, open, onClose }: { conn: DbConnection; myIdentity: string; open: boolean; onClose: () => void }) {
  const t = useT();
  const [confirmReset, setConfirmReset] = useState(false);

  useDbChange([conn.db.player, conn.db.player_private, conn.db.player_score, conn.db.player_tech]);

  const player = [...conn.db.player.iter()].find(
    (p) => hexOf(p.identity) === myIdentity
  );
  // energy/credits live on the owner-only companion row.
  const priv = [...conn.db.player_private.iter()].find(
    (p) => hexOf(p.identity) === myIdentity
  );
  const energy = priv?.energy ?? 0n;
  const credits = priv?.credits ?? 0n;
  // sunCount lives on player_score now (see write_planet_count in lib.rs); always this
  // device's own row, already held by the always-on phase-2 subscription in db.ts.
  const sunCount = player ? planetAndSunCountOf(conn, myIdentity, player).sunCount : 0;

  return (
    <SidePanel title={t("panel.tech")} open={open} onClose={onClose}>
      {player && (() => {
        // The panel's own levels come from the same mirror every other client reads, so
        // what it shows can never disagree with what a rival's preview assumes. A player
        // who has bought nothing has no row yet; every level reads as 0.
        const tech = [...conn.db.player_tech.iter()].find(
          (r) => hexOf(r.playerId) === myIdentity
        );
        const velLevel = tech?.velocity ?? 0;
        const conLevel = tech?.construction ?? 0;
        const defLevel = tech?.defense ?? 0;
        const toughLevel = tech?.toughness ?? 0;
        const convLevel = tech?.conversion ?? 0;
        const assaultLevel = tech?.assault ?? 0;
        const salvageLevel = tech?.salvage ?? 0;
        const navLevel = tech?.navigation ?? 0;
        const terraLevel = tech?.terraforming ?? 0;
        const upgradeDefs = [
          { type: 0, name: t("tech.velocity"), level: velLevel, desc: t("tech.velocity.desc", multiplier(TECH_VELOCITY_PER_LEVEL, velLevel)), next: `${multiplier(TECH_VELOCITY_PER_LEVEL, velLevel + 1)}x` },
          { type: 1, name: t("tech.construction"), level: conLevel, desc: t("tech.construction.desc", multiplier(TECH_CONSTRUCTION_PER_LEVEL, conLevel)), next: `${multiplier(TECH_CONSTRUCTION_PER_LEVEL, conLevel + 1)}x` },
          { type: 2, name: t("tech.defense"), level: defLevel, desc: t("tech.defense.desc", multiplier(TECH_DEFENCE_PER_LEVEL, defLevel)), next: `${multiplier(TECH_DEFENCE_PER_LEVEL, defLevel + 1)}x` },
          { type: 3, name: t("tech.toughness"), level: toughLevel, desc: t("tech.toughness.desc", percentPerLevel(TECH_TOUGHNESS_PER_LEVEL, toughLevel)), next: `${percentPerLevel(TECH_TOUGHNESS_PER_LEVEL, toughLevel + 1)}%` },
          { type: 4, name: t("tech.conversion"), level: convLevel, desc: t("tech.conversion.desc", percentPerLevel(TECH_CONVERSION_PER_LEVEL, convLevel)), next: `${percentPerLevel(TECH_CONVERSION_PER_LEVEL, convLevel + 1)}%` },
          { type: 5, name: t("tech.assault"), level: assaultLevel, desc: t("tech.assault.desc", multiplier(TECH_ASSAULT_PER_LEVEL, assaultLevel)), next: `${multiplier(TECH_ASSAULT_PER_LEVEL, assaultLevel + 1)}x` },
          { type: 6, name: t("tech.salvage"), level: salvageLevel, desc: t("tech.salvage.desc", percentPerLevel(TECH_SALVAGE_PER_LEVEL, salvageLevel)), next: `${percentPerLevel(TECH_SALVAGE_PER_LEVEL, salvageLevel + 1)}%` },
          { type: 7, name: t("tech.navigation"), level: navLevel, desc: t("tech.navigation.desc", percentPerLevel(TECH_NAVIGATION_PER_LEVEL, navLevel)), next: `${percentPerLevel(TECH_NAVIGATION_PER_LEVEL, navLevel + 1)}%` },
          { type: 8, name: t("tech.terraforming"), level: terraLevel, desc: t("tech.terraforming.desc", percentPerLevel(TECH_TERRAFORMING_PER_LEVEL, terraLevel)), next: `${percentPerLevel(TECH_TERRAFORMING_PER_LEVEL, terraLevel + 1)}%` },
        ];
        // Keyed for the branch sections and for the locked rows, which have to name another
        // upgrade's level rather than their own.
        const byType = new Map(upgradeDefs.map((u) => [u.type, u]));
        // Energy a full re-spec returns. Computed once and used by both the button
        // tooltip and the confirmation dialog, which previously derived it separately.
        const resetRefund = upgradeDefs.reduce(
          (sum, u) => sum + techCumulativeCost(u.level),
          0
        );
        return (
          <div>
            <div style={{ color: TEXT_MUTED, fontSize: "0.75rem", fontWeight: 600, marginBottom: 6 }}>
              {t("tech.energyLine", Number(energy))}
              {sunCount > 0 && (
                <span style={{ color: TEXT_GHOST, fontWeight: 400 }}>
                  {" "}({t("cc.cpu.rate", sunCount * sunEnergyPerTick(player.collapseCount))})
                </span>
              )}
            </div>
            {player.collapseCount > 0 && (
              <div style={{ color: TEXT_GHOST, fontSize: "0.7rem", marginBottom: 6 }}>
                {t("tech.collapseBonus", player.collapseCount, sunEnergyPerTick(player.collapseCount))}
              </div>
            )}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {TECH_BRANCHES.map((branch) => (
                <div key={branch.key} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ color: TEXT_GHOST, fontSize: "0.65rem", fontWeight: 600, letterSpacing: "0.06em", textTransform: "uppercase" }}>
                    {t(`tech.branch.${branch.key}` as Parameters<typeof t>[0])}
                  </div>
              {branch.types.map((type) => {
                const u = byType.get(type)!;
                const cost = techStepCost(u.level);
                const locked = unmetPrerequisite(u.type, u.level, (needed) => byType.get(needed)?.level ?? 0);
                const canAfford = Number(energy) >= cost && !locked;
                const atMax = u.level >= MAX_UPGRADE_LEVEL;
                return (
                  <PanelBox
                    key={u.type}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "6px 8px",
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ color: TEXT_STRONG, fontSize: "0.8rem", fontWeight: 600 }}>
                        {u.name} <span style={{ color: TEXT_MUTED, fontWeight: 400 }}>{t("tech.level", u.level)}</span>
                      </div>
                      <div style={{ color: TEXT_MUTED, fontSize: "0.7rem" }}>
                        {u.desc}
                        {!atMax && !locked && <span style={{ color: TEXT_GHOST }}>{" -> "}{u.next}</span>}
                      </div>
                      {/* How far off the next level is, in the row: the button's tooltip
                          says the same, but a touchscreen never shows a tooltip. */}
                      {!atMax && !locked && !canAfford && (
                        <div style={{ color: TEXT_GHOST, fontSize: "0.65rem" }}>
                          {t("tech.energyProgress", Number(energy), cost)}
                        </div>
                      )}
                    </div>
                    {/* A locked upgrade names what would open it instead of quoting a price
                        it cannot be bought at. The requirement is the only actionable thing
                        about the row, so it takes the place the button would have had. */}
                    {!atMax && locked && (
                      <span style={{ color: TEXT_GHOST, fontSize: "0.65rem", textAlign: "right", maxWidth: "9rem" }}>
                        {t("tech.requires", byType.get(locked.type)?.name ?? "", locked.level)}
                      </span>
                    )}
                    {!atMax && !locked && (
                      <button
                        onClick={() =>
                          void reportOutcome(conn.reducers.upgradePlayerTech({ upgradeType: u.type }), {
                            fail: t("fail.techUpgrade"),
                          })
                        }
                        disabled={!canAfford}
                        style={{
                          ...panelButtonStyle({ enabled: canAfford, filled: canAfford, size: "sm" }),
                          padding: "3px 8px",
                          whiteSpace: "nowrap",
                        }}
                        title={t("tech.energyProgress", Number(energy), cost)}
                      >
                        {t("radial.upgrade")}
                        {/* The cost is what decides the click, so it stays on the button
                            rather than moving to the tooltip. */}
                        <span style={{ display: "block", fontSize: "0.6rem", opacity: 0.8 }}>
                          {t("tech.costEnergy", cost)}
                        </span>
                      </button>
                    )}
                    {atMax && (
                      <span style={{ color: TONE_GOLD, fontSize: "0.65rem" }}>{t("tech.max")}</span>
                    )}
                  </PanelBox>
                );
              })}
                </div>
              ))}
            </div>
            <div style={{ color: TEXT_GHOST, fontSize: "0.65rem", marginTop: 8 }}>{t("tech.energyBlurb")}</div>
            {(() => {
              const anyLevel = upgradeDefs.some((u) => u.level > 0);
              if (!anyLevel) return null;
              const canAfford = Number(credits) >= UPGRADE_RESET_COST_CREDITS;
              // Spending credits needs a verified account (the server's
              // `require_verified_player`), which a guest holding meteorite credits is not.
              const verified = player.verified;
              const canReset = verified && canAfford;
              const reason = !verified
                ? t("skins.verifyToSpend")
                : !canAfford
                  ? t("skins.notEnoughCredits", UPGRADE_RESET_COST_CREDITS, Number(credits))
                  : t("tech.refundsEnergy", resetRefund);
              return (
                <>
                  <button
                    onClick={() => { if (canReset) setConfirmReset(true); }}
                    disabled={!canReset}
                    style={{
                      ...panelButtonStyle({ enabled: canReset, tone: "gold", block: true }),
                      marginTop: 8,
                    }}
                  >
                    {t("tech.resetFor", UPGRADE_RESET_COST_CREDITS)}
                  </button>
                  <PanelNote testId="tech-reset-note">{reason}</PanelNote>
                </>
              );
            })()}
            <ConfirmDialog
              open={confirmReset}
              title={t("tech.resetAll")}
              detail={t("tech.resetConfirmDetail", UPGRADE_RESET_COST_CREDITS, resetRefund)}
              confirmLabel={t("common.confirm")}
              onConfirm={() => {
                void reportOutcome(conn.reducers.resetPlayerTech({}), { fail: t("fail.techReset") });
                setConfirmReset(false);
              }}
              onCancel={() => setConfirmReset(false)}
            />
          </div>
        );
      })()}
    </SidePanel>
  );
}
