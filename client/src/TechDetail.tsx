import { useT } from "./i18n";
import type { Key } from "./i18n/types";
import {
  ANCHOR_JUMP_LOSS_PCT,
  DEFENCE_STEP_PCT,
  ENERGY_STEP_PER_MIN,
  MAX_UPGRADE_LEVEL,
  RADIUS_STEP_RADIUS,
  RESEARCH_QUEUE_MAX,
} from "./balance.generated";
import { TECH_REFUND_COST_CREDITS, techCumulativeCost, techStepCost } from "./constants";
import { PanelNote, panelButtonStyle } from "./PanelUI";
import type { QueueProblem } from "./researchQueue";
import { formatGraceRemaining } from "./gameLogic";
import TechIcon from "./TechIcon";
import { TECH_KEYS, refundBlocker } from "./techTree";
import {
  bulkLevels,
  costBetween,
  fieldFacts,
  formatMult,
  lockOf,
  minutesUntil,
  nodeNameKey,
  opensLater,
  stepSlots,
  techDescValue,
  techValue,
  treeNode,
  type NodeKind,
  type TreeNode,
} from "./techTreeModel";
import {
  ACCENT,
  ACCENT_INK,
  BASE_TECH,
  BASE_TECH_INK,
  FIELD_EFFECT,
  FIELD_EFFECT_INK,
  FONT_DISPLAY,
  FS,
  INSET_BG,
  PANEL_BORDER,
  PANEL_INPUT_BORDER,
  TEXT_COLOR,
  TEXT_DISABLED,
  TEXT_GHOST,
  TEXT_MUTED,
  TEXT_STRONG,
} from "./theme";

/** The buy button's fill and ink, by kind: cyan for a probe tech, green for a base tech,
 *  violet for a field effect. */
const BUY_TONE: Record<Exclude<NodeKind, "step">, [string, string]> = {
  probe: [ACCENT, ACCENT_INK],
  base: [BASE_TECH, BASE_TECH_INK],
  helper: [FIELD_EFFECT, FIELD_EFFECT_INK],
  hinderer: [FIELD_EFFECT, FIELD_EFFECT_INK],
};

/** Why the queue button is off: the queue's own refusal, or no Command Center. */
export type QueueBlock = QueueProblem | "noCc";

function queueNote(t: ReturnType<typeof useT>, blocked: QueueBlock): string {
  switch (blocked) {
    case "noCc": return t("tech.queue.needsCc");
    case "full": return t("tech.queue.full", RESEARCH_QUEUE_MAX);
    case "max": return t("tech.queue.max");
    case "locked": return t("tech.queue.locked");
    case "unknown": throw new Error("the panel only queues techs it knows");
  }
}

const techName = (t: ReturnType<typeof useT>, type: number) => t(`tech.${TECH_KEYS[type]}` as Key);

/** The line under a node's name that says what it is. */
function kindLine(t: ReturnType<typeof useT>, n: TreeNode): string {
  switch (n.kind) {
    case "probe": return t("tech.kind.probe");
    case "base": return t("tech.kind.base");
    case "helper": return t("tech.kind.helper");
    case "hinderer": return t("tech.kind.hinderer");
    case "step": return t("tech.kind.step", t(`build.line.${n.line}` as Key), n.step);
  }
}

/** What a line step does on a base, in the Build panel's words. */
function stepEffect(t: ReturnType<typeof useT>, n: TreeNode): string {
  switch (n.line) {
    case "energy": return t("build.effect.energy", ENERGY_STEP_PER_MIN[n.step - 1]);
    case "radius": return t("build.effect.radius", RADIUS_STEP_RADIUS[n.step - 1]);
    case "launch":
      return n.step >= 3
        ? t("build.effect.anchor", ANCHOR_JUMP_LOSS_PCT)
        : t(n.step === 2 ? "build.effect.warpGate" : "build.effect.shipyard");
    case "defence": return t("build.effect.defence", DEFENCE_STEP_PCT[n.step - 1] / 100);
    default: throw new Error(`${n.key} is not a line step`);
  }
}

function Rows({ rows }: { rows: [string, string, string?][] }) {
  return (
    <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 14px", fontSize: FS.sm, margin: 0 }}>
      {rows.map(([k, v, colour]) => (
        <div key={k} style={{ display: "contents" }}>
          <dt style={{ color: TEXT_GHOST }}>{k}</dt>
          <dd style={{ margin: 0, color: colour ?? TEXT_COLOR, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const note = (colour: string): React.CSSProperties => ({ fontSize: FS.xs, color: colour, margin: 0 });

/**
 * The detail rail beside the tree: what the selected node is, what it does now and next,
 * and the buy buttons. A line step has no level or price; it says what it does on a base
 * and which level opens it.
 */
export default function TechDetail({
  nodeKey,
  levelOf,
  energy,
  incomePerMin,
  onBuy,
  buying,
  queue,
  refund,
}: {
  nodeKey: string;
  levelOf: (type: number) => number;
  energy: number;
  incomePerMin: number;
  /** Buy `levels` levels of `type`, one purchase after another. */
  onBuy: (type: number, levels: number) => void;
  /** A purchase run is in flight: both buy buttons wait for it. */
  buying: boolean;
  /** The research queue's button: why one more level of a tech cannot be queued (null
   *  when it can), and what queues it. */
  queue: { blockedFor: (type: number) => QueueBlock | null; onAdd: (type: number) => void; busy: boolean };
  /** What a single-tech refund needs to know, and the call that opens its confirmation. */
  refund: { credits: number; verified: boolean; onRefund: (type: number) => void };
}) {
  const t = useT();
  const n = treeNode(nodeKey);
  const lock = lockOf(n, levelOf);
  const head = (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span data-testid="tech-detail-kind" style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: FS.xs, color: TEXT_MUTED }}>
        <TechIcon kind={n.kind} />
        {kindLine(t, n)}
      </span>
      <h3 data-testid="tech-detail-name" style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: FS.lg, fontWeight: 600, color: TEXT_STRONG }}>
        {t(nodeNameKey(n))}
      </h3>
    </div>
  );

  if (n.kind === "step") {
    const parent = treeNode(n.parent!);
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {head}
        <Rows rows={[
          [t("tech.row.onBase"), stepEffect(t, n)],
          [t("tech.row.slots"), String(stepSlots(n))],
          [t("tech.row.opensAt"), `${techName(t, parent.tech)} ${n.need}`],
          [t("tech.row.parentNow", techName(t, parent.tech)), String(levelOf(parent.tech))],
        ]} />
        {lock && <p data-testid="tech-detail-lock" style={note(TEXT_MUTED)}>{t("tech.energyAway", lock.energy)}</p>}
      </div>
    );
  }

  const level = levelOf(n.tech);
  const atMax = level >= MAX_UPGRADE_LEVEL;
  const field = fieldFacts(n.tech, levelOf);
  const unbought = field !== null && level === 0;
  const desc = t(`tech.${TECH_KEYS[n.tech]}.desc` as `tech.velocity.desc`, techDescValue(n.tech, unbought ? 1 : level));
  const sentence = unbought ? t("tech.fromLevelOne", desc) : desc;
  const [fill, ink] = BUY_TONE[n.kind];
  const rows: [string, string, string?][] = [
    [t("tech.row.level"), t("tech.levelOf", level, MAX_UPGRADE_LEVEL)],
    [t("tech.row.now"), unbought ? t("tech.notUnlocked") : techValue(n.tech, level)],
  ];
  if (!atMax) {
    rows.push([t("tech.row.next"), techValue(n.tech, level + 1), fill]);
    rows.push([t("tech.row.atMax", MAX_UPGRADE_LEVEL), techValue(n.tech, MAX_UPGRADE_LEVEL)]);
  }
  if (field) {
    rows.push([t("tech.row.fieldSlots"), String(field.slots)]);
    rows.push([t("tech.row.stack2"), formatMult(field.two)]);
    rows.push([t("tech.row.stack3"), formatMult(field.three)]);
    if (field.pair) {
      rows.push([
        t("tech.row.stackWith", techName(t, field.pair.tech), field.pair.level),
        field.pair.capped ? t("tech.capped", formatMult(field.pair.value)) : formatMult(field.pair.value),
      ]);
    }
  }
  const step1 = techStepCost(n.tech, level);
  const bulk = bulkLevels(level);
  const bulkCost = costBetween(n.tech, level, level + bulk);
  const eta = minutesUntil(step1 - energy, incomePerMin);
  const later = opensLater(n, levelOf);
  const button = (enabled: boolean, primary: boolean): React.CSSProperties => ({
    flex: 1,
    borderRadius: 9,
    padding: "8px 10px",
    border: `1px solid ${enabled ? (primary ? fill : PANEL_INPUT_BORDER) : PANEL_BORDER}`,
    background: enabled && primary ? fill : "transparent",
    color: enabled ? (primary ? ink : TEXT_COLOR) : TEXT_DISABLED,
    fontWeight: enabled && primary ? 600 : 400,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 1,
    cursor: enabled ? "pointer" : "not-allowed",
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {head}
      <p data-testid="tech-detail-effect" style={{ margin: 0, fontSize: FS.sm, color: TEXT_COLOR }}>{sentence}</p>
      <Rows rows={rows} />
      {lock ? (
        <p data-testid="tech-detail-lock" style={note(TEXT_MUTED)}>
          {t("tech.needsAway", techName(t, lock.tech), lock.level, lock.energy)}
        </p>
      ) : !atMax ? (
        <>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              data-testid="tech-buy"
              disabled={buying || energy < step1}
              onClick={() => onBuy(n.tech, 1)}
              style={button(energy >= step1, true)}
            >
              {unbought ? t("tech.unlock") : t("radial.upgrade")}
              <small style={{ fontSize: FS.xs, opacity: 0.8, fontVariantNumeric: "tabular-nums" }}>{t("tech.costEnergy", step1)}</small>
            </button>
            <button
              type="button"
              data-testid="tech-buy-bulk"
              disabled={buying || energy < bulkCost || bulk < 2}
              onClick={() => onBuy(n.tech, bulk)}
              style={button(energy >= bulkCost && bulk >= 2, false)}
            >
              {t("tech.plusLevels", bulk)}
              <small style={{ fontSize: FS.xs, opacity: 0.8, fontVariantNumeric: "tabular-nums" }}>{t("tech.costEnergy", bulkCost)}</small>
            </button>
          </div>
          {energy < step1 && eta !== null && (
            <p data-testid="tech-detail-eta" style={note(TEXT_GHOST)}>{t("tech.affordableIn", formatGraceRemaining(eta * 60_000))}</p>
          )}
        </>
      ) : null}
      {!atMax && (() => {
        const blocked = queue.blockedFor(n.tech);
        return (
        <div>
          <button
            type="button"
            data-testid="tech-queue-add"
            disabled={queue.busy || blocked !== null}
            onClick={() => queue.onAdd(n.tech)}
            style={panelButtonStyle({ enabled: !queue.busy && blocked === null, block: true, size: "sm" })}
          >
            {t("tech.queue.add")}
          </button>
          {blocked && <PanelNote testId="tech-queue-note">{queueNote(t, blocked)}</PanelNote>}
        </div>
        );
      })()}
      {level > 0 && (() => {
        const blocker = refundBlocker(n.tech, levelOf);
        const canAfford = refund.credits >= TECH_REFUND_COST_CREDITS;
        const enabled = refund.verified && canAfford && blocker === null;
        // Same order the server checks in, so the note names what it would refuse on.
        const reason = !refund.verified
          ? t("skins.verifyToSpend")
          : blocker !== null
            ? t("tech.refundBlocked", techName(t, blocker))
            : !canAfford
              ? t("skins.notEnoughCredits", TECH_REFUND_COST_CREDITS, refund.credits)
              : t("tech.refundsEnergy", techCumulativeCost(n.tech, level));
        return (
          <div>
            <button
              type="button"
              data-testid="tech-refund"
              disabled={!enabled}
              onClick={() => { if (enabled) refund.onRefund(n.tech); }}
              style={panelButtonStyle({ tone: "gold", enabled, block: true, size: "sm" })}
            >
              {t("tech.refundFor", TECH_REFUND_COST_CREDITS)}
            </button>
            <PanelNote testId="tech-refund-note">{reason}</PanelNote>
          </div>
        );
      })()}
      {later.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: FS.sm }}>
          <h4 style={{ margin: 0, fontSize: FS.sm, color: TEXT_MUTED, fontWeight: 500 }}>{t("tech.opensLater")}</h4>
          {later.map((c) => {
            const child = treeNode(c.key);
            return (
              <div
                key={c.key}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "7px 10px", borderRadius: 8, border: `1px solid ${PANEL_BORDER}`, background: INSET_BG }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 7, color: TEXT_COLOR }}>
                  <TechIcon kind={child.kind} />
                  {t(nodeNameKey(child))}
                </span>
                <span style={{ color: TEXT_MUTED, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{t("tech.opensAt", c.need)}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
