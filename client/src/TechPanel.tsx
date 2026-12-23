import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import ConfirmDialog from "./ConfirmDialog";
import { reportOutcome } from "./reportOutcome";
import { refinedEnergy, sunEnergyPerTick, techCumulativeCost, techRefund, TECH_REFUND_COST_CREDITS, UPGRADE_RESET_COST_CREDITS } from "./constants";
import { HeaderIconButton, PanelNote, panelButtonStyle } from "./PanelUI";
import { Maximize2, Minimize2 } from "lucide-react";
import { TECH_COUNT, TECH_KEYS } from "./techTree";
import { ROOT_KEY, type NodeKind } from "./techTreeModel";
import type { Key } from "./i18n/types";
import { useDbChange } from "./useDbChange";
import { hexOf, hexOfOrNull } from "./identityHex";
import { planetAndSunCountOf } from "./dbHelpers";
import { baseEnergyFor } from "./baseModules";
import { baseEffectiveModules, baseSuperprobesNow, buildPlayerData, levelLookup, levelsOf } from "./derivedData";
import { serverNow } from "./serverClock";
import TechTreeView from "./TechTreeView";
import TechDetail, { type QueueBlock } from "./TechDetail";
import ResearchQueueList from "./ResearchQueueList";
import { queueProblem } from "./researchQueue";
import { FEATURE_COMMAND_CENTER } from "./balance.generated";
import TechIcon from "./TechIcon";
import { FONT_DISPLAY, FS, PANEL_BORDER, PANEL_INPUT_BORDER, PANEL_BG, TEXT_GHOST, TEXT_MUTED, TEXT_STRONG } from "./theme";

/** The frame turns into a column below this width: tree on top, the rail under it. */
const WIDE_FROM = 720;
/** The rail's width beside the tree. */
const RAIL_W = 300;

/** The legend: each node kind's mark and name. */
const LEGEND: readonly [NodeKind, Key][] = [
  ["probe", "tech.kind.probe"],
  ["base", "tech.kind.base"],
  ["step", "tech.kind.module"],
  ["helper", "tech.kind.helper"],
  ["hinderer", "tech.kind.hinderer"],
];

/** The width of `ref`'s element, followed as it resizes. */
function useWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.getBoundingClientRect().width);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

/** Where the fullscreen choice is kept between visits. Browser storage can be blocked or
 *  absent, so both directions fall back to the default (fullscreen) without failing. */
const FULLSCREEN_KEY = "swarm.techPanel.fullscreen";
function readFullscreen(): boolean {
  try {
    return localStorage.getItem(FULLSCREEN_KEY) !== "0";
  } catch {
    return true;
  }
}
function writeFullscreen(on: boolean): void {
  try {
    localStorage.setItem(FULLSCREEN_KEY, on ? "1" : "0");
  } catch {
    // Not remembered this time; the panel still switches.
  }
}

export default function TechPanel({ conn, myIdentity, open, onClose }: { conn: DbConnection; myIdentity: string; open: boolean; onClose: () => void }) {
  const t = useT();
  const [confirmReset, setConfirmReset] = useState(false);
  // The tech whose single refund is waiting on the confirmation dialog, if any.
  const [refundType, setRefundType] = useState<number | null>(null);
  const [selected, setSelected] = useState(ROOT_KEY);
  // True while a purchase run is in flight, so a second click cannot start another run
  // beside it and spend more levels than the button offered.
  const [buying, setBuying] = useState(false);
  const buyingRef = useRef(false);
  // The tree needs room: the panel opens fullscreen unless the player turned that off.
  const [fullscreen, setFullscreen] = useState(readFullscreen);
  const toggleFullscreen = () => setFullscreen((on) => { writeFullscreen(!on); return !on; });
  const frameRef = useRef<HTMLDivElement>(null);
  const frameWidth = useWidth(frameRef);
  const wide = frameWidth >= WIDE_FROM;

  // Same in-flight guard as `buying`, for the queue: each change sends the whole list, so
  // two at once would let the second overwrite the first.
  const [queueBusy, setQueueBusy] = useState(false);

  useDbChange([conn.db.player, conn.db.player_private, conn.db.player_score, conn.db.player_tech, conn.db.base, conn.db.researchQueue, conn.db.feature_subscription]);

  const player = [...conn.db.player.iter()].find((p) => hexOf(p.identity) === myIdentity);
  // energy/credits live on the owner-only companion row.
  const priv = [...conn.db.player_private.iter()].find((p) => hexOf(p.identity) === myIdentity);
  const energy = Number(priv?.energy ?? 0n);
  const credits = priv?.credits ?? 0n;
  // sunCount lives on player_score now (see write_planet_count in lib.rs); always this
  // device's own row, already held by the always-on phase-2 subscription in db.ts.
  const sunCount = player ? planetAndSunCountOf(conn, myIdentity, player).sunCount : 0;

  // The panel's own levels come from the same mirror every other client reads, so what it
  // shows can never disagree with what a rival's preview assumes. A player who has bought
  // nothing has no row yet; every level reads as 0.
  const players = buildPlayerData(conn, myIdentity);
  const mine = levelsOf(players, myIdentity);
  const levelOf = levelLookup(players, myIdentity);

  // Energy per minute: the suns, and every supplied base of this player's after Refining.
  const now = serverNow();
  let baseIncome = 0;
  for (const b of conn.db.base.iter()) {
    if (hexOfOrNull(b.ownerId) !== myIdentity || baseSuperprobesNow(b, now) === 0) continue;
    baseIncome += refinedEnergy(
      baseEnergyFor({ level: b.level, modules: baseEffectiveModules(players, b) }),
      mine.refining,
    );
  }
  const sunIncome = player ? sunCount * sunEnergyPerTick(player.collapseCount) : 0;
  const income = sunIncome + baseIncome;

  // The research queue runs while the Command Center is rented; the server's
  // `require_feature` is the same test.
  let ccExpiresMs = 0;
  for (const s of conn.db.feature_subscription.iter()) {
    if (hexOf(s.playerId) === myIdentity && s.featureId === FEATURE_COMMAND_CENTER) ccExpiresMs = Number(s.expiresAt.toMillis());
  }
  const ccActive = (player?.verified ?? false) && ccExpiresMs > now;
  let queueItems: number[] = [];
  for (const q of conn.db.researchQueue.iter()) {
    if (hexOf(q.playerId) === myIdentity) queueItems = [...q.items];
  }
  const setQueue = async (items: number[]) => {
    setQueueBusy(true);
    try {
      await reportOutcome(conn.reducers.setResearchQueue({ items: Uint8Array.from(items) }), { fail: t("fail.researchQueue") });
    } finally {
      setQueueBusy(false);
    }
  };
  const queueBlock = (type: number): QueueBlock | null =>
    !ccActive ? "noCc" : queueProblem([...queueItems, type], levelOf);

  // Energy a full re-spec returns. Used by both the note under the button and the dialog.
  const resetRefund = techRefund(levelOf, TECH_COUNT);

  // "+N levels" is N purchases one after the other: the server sells one level at a time,
  // and the next is priced off the level the previous one left.
  const buy = async (upgradeType: number, levels: number) => {
    if (buyingRef.current) return;
    buyingRef.current = true;
    setBuying(true);
    try {
      for (let i = 0; i < levels; i++) {
        const ok = await reportOutcome(conn.reducers.upgradePlayerTech({ upgradeType }), { fail: t("fail.techUpgrade") });
        if (ok === false) return;
      }
    } finally {
      buyingRef.current = false;
      setBuying(false);
    }
  };

  return (
    <SidePanel
      title={t("panel.tech")}
      open={open}
      onClose={onClose}
      width="min(1040px, calc(100vw - 120px))"
      fullscreen={fullscreen}
      testId="tech-panel"
      headActions={
        <HeaderIconButton
          onClick={toggleFullscreen}
          testId="tech-fullscreen"
          pressed={fullscreen}
          label={fullscreen ? t("panel.exitFullscreen") : t("panel.fullscreen")}
          icon={fullscreen ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
        />
      }
    >
      {player && (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 24px", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <b data-testid="tech-energy" style={{ fontFamily: FONT_DISPLAY, fontSize: FS.xl, color: TEXT_STRONG, fontVariantNumeric: "tabular-nums" }}>
                {t("tech.energyLine", energy)}
              </b>
              {income > 0 && (
                <span style={{ color: TEXT_MUTED, fontSize: FS.sm, fontVariantNumeric: "tabular-nums" }}>{t("cc.cpu.rate", income)}</span>
              )}
            </div>
            <div data-testid="tech-legend" style={{ display: "flex", gap: "6px 16px", flexWrap: "wrap", color: TEXT_MUTED, fontSize: FS.xs }}>
              {LEGEND.map(([kind, key]) => (
                <span key={kind} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <TechIcon kind={kind} size={14} />
                  {t(key)}
                </span>
              ))}
            </div>
          </div>
          {player.collapseCount > 0 && (
            <div style={{ color: TEXT_GHOST, fontSize: FS.xs }}>
              {t("tech.collapseBonus", player.collapseCount, sunEnergyPerTick(player.collapseCount))}
            </div>
          )}
          {queueItems.length > 0 && (
            <ResearchQueueList
              items={queueItems}
              levelOf={levelOf}
              energy={energy}
              incomePerMin={income}
              active={ccActive}
              busy={queueBusy}
              onChange={(items) => void setQueue(items)}
            />
          )}
          <div
            ref={frameRef}
            style={{
              display: "grid",
              gridTemplateColumns: wide ? `minmax(0, 1fr) ${RAIL_W}px` : "minmax(0, 1fr)",
              border: `1px solid ${PANEL_BORDER}`,
              borderRadius: 14,
              overflow: "hidden",
            }}
          >
            <TechTreeView
              levelOf={levelOf}
              selected={selected}
              onSelect={setSelected}
              height={wide ? 560 : "max(260px, 40dvh)"}
              narrow={!wide}
            />
            <aside
              data-testid="tech-detail"
              aria-live="polite"
              style={{
                paddingTop: 18,
                paddingLeft: 18,
                paddingRight: 18,
                paddingBottom: wide ? 18 : "calc(18px + env(safe-area-inset-bottom, 0px))",
                minWidth: 0,
                background: PANEL_BG,
                ...(wide
                  ? { borderLeft: `1px solid ${PANEL_BORDER}` }
                  // Under the tree on a narrow screen. Not sticky: in a phone's sheet a
                  // pinned rail would cover the tree it describes.
                  : { borderTop: `1px solid ${PANEL_INPUT_BORDER}` }),
              }}
            >
              <TechDetail
                nodeKey={selected}
                levelOf={levelOf}
                energy={energy}
                incomePerMin={income}
                onBuy={(type, n) => void buy(type, n)}
                buying={buying}
                queue={{ blockedFor: queueBlock, onAdd: (type) => void setQueue([...queueItems, type]), busy: queueBusy }}
                refund={{ credits: Number(credits), verified: !!player?.verified, onRefund: setRefundType }}
              />
            </aside>
          </div>
          <div style={{ color: TEXT_GHOST, fontSize: FS.xs }}>{t("tech.energyBlurb")}</div>
          {(() => {
            const anyLevel = TECH_KEYS.some((_, type) => levelOf(type) > 0);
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
              <div>
                <button
                  onClick={() => { if (canReset) setConfirmReset(true); }}
                  disabled={!canReset}
                  style={panelButtonStyle({ enabled: canReset, tone: "gold", block: true })}
                >
                  {t("tech.resetFor", UPGRADE_RESET_COST_CREDITS)}
                </button>
                <PanelNote testId="tech-reset-note">{reason}</PanelNote>
              </div>
            );
          })()}
          <ConfirmDialog
            open={refundType !== null}
            title={refundType === null ? "" : t("tech.refundTitle", t(`tech.${TECH_KEYS[refundType]}` as Key))}
            detail={refundType === null ? "" : t(
              "tech.refundConfirmDetail",
              TECH_REFUND_COST_CREDITS,
              techCumulativeCost(refundType, levelOf(refundType)),
              t(`tech.${TECH_KEYS[refundType]}` as Key),
            )}
            confirmLabel={t("common.confirm")}
            onConfirm={() => {
              if (refundType !== null) {
                void reportOutcome(conn.reducers.refundPlayerTech({ upgradeType: refundType }), { fail: t("fail.techRefund") });
              }
              setRefundType(null);
            }}
            onCancel={() => setRefundType(null)}
          />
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
        </>
      )}
    </SidePanel>
  );
}
