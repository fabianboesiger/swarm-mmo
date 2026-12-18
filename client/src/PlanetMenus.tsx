import { useEffect, useMemo, useState } from "react";
import { trackOnce, wasTracked } from "./track";
import { probesOf } from "./units";
import { useT, useFmt } from "./i18n";
import { X, ChevronsUp, Repeat, Circle, CheckCircle2, Sparkles, Gift, Send, Target, Smile, Eraser, Pencil, Trash2, Hammer, Flag } from "lucide-react";
import { DbConnection } from "./generated";
import type { EmoteTarget } from "./generated/types";
import { EMOTES, usableEmotes } from "./emotes";
import RadialMenu from "./RadialMenu";
import type { RadialMenuItem } from "./RadialMenu";
import RadialSlider, { valueToT, type RadialCommitKey, type RadialSnap } from "./RadialSlider";
import ConfirmDialog from "./ConfirmDialog";
import { clearToast, showToast } from "./toast";
import { isTouchDevice } from "./useViewport";
import { MAX_LEVEL, baseUpgradeCost, BLACK_HOLE_COLLAPSE_THRESHOLD, BLACK_HOLE_INSTABILITY_MS, megaprobesDueNextDay, msUntilBlackHoleCollapse, nextBlackHoleBite, requiredFriendlySuns, sunControlMet, UNREACHABLE_LOSS_PCT, QUEST_CONQUER_PLANET, QUEST_EXPAND, QUEST_GATHER, QUEST_UPGRADE_PLANET } from "./constants";
import { cssVar } from "./palette";
import { computeProbes, countGalaxySunControl, formatGraceRemaining } from "./gameLogic";
import { getAllianceHexes, isVerifiedHex } from "./dbHelpers";
import { bodyNameOf } from "./bodyNames";
import { baseMenuControls, canBuildAny, planetMenuControls } from "./targeting";
import { percentForDigitKey } from "./attackShortcuts";
import { EXACT_SNAP, type ExactSendReason } from "./attackControls";
import { canGive } from "./gifting";
import { hexOf, hexOfOrNull } from "./identityHex";
import { serverNow } from "./serverClock";
import {
  buildBodyData,
  buildPlayerData,
  effectiveStats,
  effectiveUpgradeCost,
  baseSuperprobesNow,
  ownerOpenFit,
  levelLookup,
} from "./derivedData";
import { useDbChange } from "./useDbChange";
import { useQuestProgress } from "./useQuestProgress";
import { minutesToAfford } from "./empireSummary";
import { ACCENT, ACCENT_SOFT, FONT_DISPLAY, FS, TEXT_MUTED } from "./theme";
import { panelButtonStyle } from "./PanelUI";

/**
 * The friendly-sun aggregates `effectiveStats` reads, built from the current cache.
 *
 * The menus previously walked `sun`, `clan_member` and `player_upgrade` themselves to
 * answer the same question the canvas already answers every frame, and that fourth copy
 * is where the Construction coefficient had drifted. Building the aggregates here costs a
 * pass over the cached bodies, which a radial menu opening once per click can afford;
 * GameCanvas keeps its dirty-flagged cache for the render loop.
 */
function derivedFor(conn: DbConnection) {
  // The identity argument only populates `myGroup`, which is for the canvas's sun-control
  // indicator; nothing the menus read touches it.
  const players = buildPlayerData(conn, "");
  return { ...players, ...buildBodyData(conn, players) };
}

export function AttackRadialMenu({
  max,
  timeLabel,
  x,
  y,
  onSend,
  onCancel,
  onAutomate,
  isAutomated,
  currentThreshold,
  thresholdMin = 10,
  thresholdMax = 1000,
  thresholdUnit = "probes",
  minPayload = 1,
  sendDisabled = false,
  repeatOnly = false,
  automationDisabled = false,
  crossGalaxy = "none",
  crossLossPct = 0,
  arrivingAt,
  sentAt,
  exact,
  defend,
  defendNote,
}: {
  max: number;
  timeLabel?: string;
  x: number;
  y: number;
  onSend: (percent: number, snapId?: string) => void;
  onCancel: () => void;
  onAutomate: (threshold: number) => void;
  isAutomated: boolean;
  /** Initial threshold for the slider when re-editing an existing automation. */
  currentThreshold?: number;
  /** Lower/upper bound of the threshold dial. */
  thresholdMin?: number;
  thresholdMax?: number;
  /** Unit shown under the threshold value (e.g. "probes", "super-probes"). */
  thresholdUnit?: string;
  /** Conversion floor: below this a per-source payload arrives as zero. For tiered
   *  targets (1000) the `~count` preview shows the arriving post-conversion units. */
  minPayload?: number;
  /** When true, no source can field one conversion unit — the percentage send is
   *  disabled (the Auto/threshold control stays reachable). */
  sendDisabled?: boolean;
  /** A pairing that can only be automated (a base relay): the dial opens on the threshold. */
  repeatOnly?: boolean;
  /** When true, the target cannot be automated at all and the Auto control is greyed
   *  out. The percentage send stays available. */
  automationDisabled?: boolean;
  /** Whether the target lies in another galaxy than "all" / "some" / "none" of the
   *  selected sources. Anything but "none" raises the intergalactic loss warning. */
  crossGalaxy?: "none" | "some" | "all";
  /** The target galaxy's border toll, as a percentage of the swarm destroyed at launch.
   *  0 when nothing crosses, UNREACHABLE_LOSS_PCT when the galaxy takes no launch at all.
   *  Every source aims at one target, so a crossing source pays this and a source already
   *  inside the target's galaxy pays nothing — one number covers both cases. */
  crossLossPct?: number;
  /** Exact arriving unit count for a send percentage, summed over eligible sources and
   *  already accounting for the cross-galaxy loss and the `minPayload` conversion. Falls
   *  back to the aggregate estimate when omitted. */
  arrivingAt?: (percent: number) => number;
  /** What a send percentage actually debits, summed over eligible sources: the raw
   *  percentage trimmed to what converts. Below the raw figure whenever the conversion or
   *  the border would have destroyed part of the payload, which is the one number the dial
   *  cannot show as a percentage. Falls back to the raw percentage when omitted. */
  sentAt?: (percent: number) => number;
  /** The exact send, when there is one: the payload that takes the target, or the one that
   *  buys a friendly planet its next level. `probes` is what the single source pays and
   *  `arriving` what lands; the dial commits `probes` verbatim rather than the percentage
   *  under the handle, because the percent scale is integer and the exact send almost never
   *  falls on one. Absent for a target that is neither takeable nor levellable, for a
   *  selection with more than one source, and when the source cannot afford it. */
  exact?: { probes: number; arriving: number; reason: ExactSendReason };
  /** The send that holds a planet of yours against every hostile swarm in flight at it,
   *  for the G key. No detent of its own: G sends it at once, as C does the exact send. */
  defend?: { probes: number; arriving: number };
  /** Why there is no defend send, said when G is pressed anyway: the planet holds, the help
   *  would land too late, its automation would spend it, or the source cannot afford it. */
  defendNote?: string;
}) {
  const t = useT();
  const fmt = useFmt();
  // The Auto toggle flips the dial into threshold-picking mode; releasing then sets
  // automation. Every pairing takes a threshold, so there is no second shape to handle.
  const [thresholdMode, setThresholdMode] = useState(repeatOnly);
  const mode = thresholdMode ? "threshold" : "percent";

  // Detents. Percent mode only: the threshold dial is logarithmic and a lock-on there
  // would mean something else entirely.
  //
  // The exact-send detent sits at the exact fraction of the stockpile it costs, not at a
  // rounded percentage, and carries its reason's id so `onCommit` can send that exact count.
  // The quarters are deduped against it — two ticks at the same angle read as one thick
  // tick rather than as an emphasised one.
  //
  // There is deliberately no second detent for the largest loss-free send. Every
  // percentage is trimmed to what converts before it leaves, 100% included, so a mark
  // there would commit the launch the 100% detent already makes. What the player cannot
  // read off a percentage is the count, and that is what `sentAt` puts in the readout.
  const exactT = exact && max > 0 ? Math.min(1, exact.probes / max) : undefined;
  // The word drawn on the detent and repeated in the readout, so both name the same outcome.
  const exactLabel = exact?.reason === "levelUp" ? t("radial.levelsUp") : t("radial.takesIt");
  // Open the dial pre-aimed at the exact send, so a player who just wants that outcome can
  // accept the default instead of hunting for the detent. Falls back to the old 50% starting
  // point when there is no exact send (no `exact`, threshold mode).
  const exactInitialPercent = exactT != null ? Math.max(1, Math.round(exactT * 100)) : undefined;
  const snaps: RadialSnap[] | undefined = thresholdMode
    ? undefined
    : [
        ...[25, 50, 75, 100]
          .map((v) => valueToT(v, "percent", thresholdMin, thresholdMax))
          .filter((tv) => exactT == null || Math.abs(tv - exactT) > 0.02)
          .map((tv) => ({ t: tv })),
        ...(exactT != null && exact != null
          ? [{ t: exactT, id: EXACT_SNAP[exact.reason], emphasis: true }]
          : []),
      ];

  // The dial takes the same keys a launch drag does, so a player who opened it rather than
  // holding a modifier is not shut out of the shortcuts. Percent mode only: a digit means a
  // share of the garrison and C means the exact send, and neither says anything about an
  // automation threshold.
  //
  // C carries the exact-send detent's id, so the exact payload is what leaves — the same
  // reason releasing on the mark carries it. The value beside it only places the handle.
  // Before a player's first send: did the dial open, and was it closed without sending?
  // The dial is the step a phone player has to find the Send button on. See track.ts.
  useEffect(() => {
    if (!wasTracked("first_send")) trackOnce("send_dial_opened");
    // The action bar opens where the bottom toast sits; the hint that led here ("Tap the
    // planet to send probes to") has done its job.
    clearToast();
  }, []);
  const cancelDial = () => {
    if (!wasTracked("first_send")) trackOnce("send_dial_cancelled");
    onCancel();
  };

  const commitKeys: Readonly<Record<string, RadialCommitKey>> | undefined = useMemo(() => {
    if (thresholdMode) return undefined;
    const keys: Record<string, RadialCommitKey> = {};
    for (let d = 0; d <= 9; d++) {
      const key = String(d);
      const value = percentForDigitKey(key);
      if (value !== undefined) keys[key] = { value };
    }
    if (exactInitialPercent != null && exact != null) {
      const takeIt: RadialCommitKey = { value: exactInitialPercent, snapId: EXACT_SNAP[exact.reason] };
      keys.c = takeIt;
      keys.C = takeIt;
    }
    if (defend != null && max > 0) {
      const holdIt: RadialCommitKey = {
        value: Math.max(1, Math.round(Math.min(1, defend.probes / max) * 100)),
        snapId: EXACT_SNAP.defend,
      };
      keys.g = holdIt;
      keys.G = holdIt;
    }
    return keys;
  }, [thresholdMode, exactInitialPercent, exact, defend, max]);

  // G with nothing to send says why rather than doing nothing, as the drag readout does.
  // Only while there is no defend send: with one, G is a commit key above.
  useEffect(() => {
    if (thresholdMode || defend != null || defendNote == null) return;
    const onKey = (e: KeyboardEvent) => {
      // The dial's own key rules: not a held repeat, not a chord, not typing in a field.
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "g" || e.key === "G") showToast(defendNote, "error");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [thresholdMode, defend, defendNote]);

  // The mark a detent id stands for, whichever of the two it is.
  const markFor = (snapId?: string) =>
    defend && snapId === EXACT_SNAP.defend ? defend
      : exact && snapId === EXACT_SNAP[exact.reason] ? exact
      : undefined;

  // What the dial's position means, worked out once and drawn two ways: as the two-line
  // readout in the middle of the ring, and as the slider's spoken value for a screen reader.
  type Readout =
    | { kind: "threshold"; v: number }
    | { kind: "disabled" }
    | { kind: "exact"; probes: number }
    | { kind: "percent"; v: number; count: number; sent: number; arriving: number };
  const readout = (v: number, snapId?: string): Readout => {
    if (thresholdMode) return { kind: "threshold", v };
    // No source can field one conversion unit, so there is nothing to send. Auto stays
    // reachable.
    if (sendDisabled) return { kind: "disabled" };
    // Sitting on the exact-send detent, the handle's percentage is not what gets sent — the
    // exact count is. Report that count and name the detent, otherwise the readout
    // contradicts the launch. The word is also the only feedback visible under a thumb.
    const mark = markFor(snapId);
    if (mark) return { kind: "exact", probes: mark.probes };
    // For tiered targets the payload converts `minPayload`:1 on arrival, and an
    // intergalactic launch loses the target galaxy's toll at the border — so preview what
    // actually lands, not the raw probes paid. `arrivingAt` does the exact per-source math
    // (the only way to be right for a selection that mixes galaxies); the aggregate
    // fallback covers callers that don't supply it.
    const count = v >= 100 ? max : Math.floor((max * v) / 100);
    const arriving = arrivingAt ? arrivingAt(v) : Math.floor(count / minPayload);
    // What the sources are actually debited. It only earns a place in the readout when the
    // trim bites: anywhere else it is the percentage restated, and this is drawn inside the
    // ring where there is room for one line. `sent < count` is exactly the case where the
    // percentage under the handle is not what gets paid.
    const sent = sentAt ? sentAt(v) : count;
    return { kind: "percent", v, count, sent, arriving };
  };

  // The middle of the ring: the number that leaves, large, with the share of the stock it is
  // under it. What it does to the target is said in words in the action bar (`summary`).
  const big = { fontFamily: FONT_DISPLAY, fontSize: FS.xl, fontWeight: 600, lineHeight: 1.1 } as const;
  const small = { fontSize: FS.xs, color: TEXT_MUTED, fontWeight: 500 } as const;
  const centerLabel = (v: number, snapId?: string) => {
    const r = readout(v, snapId);
    if (r.kind === "threshold") {
      return (
        <>
          <span style={big}>{fmt.n(r.v)}</span>
          <br />
          <span style={small}>{thresholdUnit}</span>
        </>
      );
    }
    if (r.kind === "disabled") {
      return (
        <>
          <span style={big}>{"\u2014"}</span>
          <br />
          <span style={small}>{t("radial.needAtLeast", minPayload)}</span>
        </>
      );
    }
    if (r.kind === "exact") {
      return (
        <>
          <span style={big}>{fmt.n(r.probes)}</span>
          <br />
          <span style={small}>{t("dial.ofStock", fmt.n(max))}</span>
        </>
      );
    }
    return (
      <>
        <span style={big}>{fmt.n(r.sent)}</span>
        <br />
        <span style={small}>{r.v}% {"\u00b7"} {t("dial.ofStock", fmt.n(max))}</span>
      </>
    );
  };

  // One line over the buttons: what the handle's position does to the target, in words,
  // and when it gets there. A tied garrison is not a capture, so "not enough" names the
  // number that is.
  const summary = (v: number, snapId?: string) => {
    const r = readout(v, snapId);
    if (r.kind === "threshold") return <span>{t("dial.summaryRepeat", fmt.n(r.v), thresholdUnit)}</span>;
    if (r.kind === "disabled") return <span style={{ color: cssVar.alert }}>{t("radial.needAtLeast", minPayload)}</span>;
    const arriving = r.kind === "exact" ? markFor(snapId)!.arriving : r.arriving;
    if (arriving === 0) return <span style={{ color: cssVar.alert }}>{t("dial.nothingArrives")}</span>;
    const when = timeLabel ? t("dial.arrives", fmt.n(arriving), timeLabel) : t("dial.arrivesNow", fmt.n(arriving));
    // The level-up or capture word below would misname a defend send.
    if (!exact || (defend && snapId === EXACT_SNAP.defend)) return <span>{when}</span>;
    const enough = r.kind === "exact" || arriving >= exact.arriving;
    const word = exact.reason === "levelUp" ? t("dial.levelsUp") : t("dial.takesIt");
    return (
      <>
        <span data-testid="dial-outcome" data-enough={enough} style={{ color: enough ? cssVar.success : cssVar.alert, fontWeight: 700 }}>
          {enough ? word : t("dial.notEnough")}
        </span>
        <span>{enough ? when : t("dial.needs", fmt.n(exact.probes))}</span>
      </>
    );
  };

  // The same readout as a sentence: the "~" and "·" of the drawn one read badly aloud.
  const valueText = (v: number, snapId?: string): string => {
    const r = readout(v, snapId);
    if (r.kind === "threshold") return t("a11y.dialThreshold", r.v, thresholdUnit);
    if (r.kind === "disabled") return t("radial.needAtLeast", minPayload);
    if (r.kind === "exact") return t("a11y.dialExact", exactLabel, r.probes);
    if (r.arriving === 0) return t("a11y.dialNothing", r.v);
    return t("a11y.dialPercent", r.v, r.sent, r.arriving, timeLabel ?? "");
  };

  // Clearing an automation takes every source's standing order at once, and Auto sits a
  // thumb's width from Send, so it asks first.
  const [confirmClear, setConfirmClear] = useState(false);
  const handleAutoToggle = () => {
    if (isAutomated) {
      setConfirmClear(true);
      return;
    }
    // Not automated: switch the dial between the send percentage and the automation
    // threshold. Send (labelled Set in threshold mode) is what commits either.
    setThresholdMode((on) => !on);
  };

  const onCommit = (v: number, snapId?: string) => {
    if (thresholdMode) {
      onAutomate(v);
      return;
    }
    if (sendDisabled) return;
    // Sent from the exact-send mark: hand the id along so the sender pays the exact count
    // rather than the percentage the handle happens to round to. The no-op guard below
    // does not apply — this payload lands by construction.
    if (markFor(snapId)) {
      onSend(v, snapId);
      return;
    }
    // A percentage that lands nothing is refused rather than sent. The raw probes are
    // still debited server-side for a launch that converts to zero on arrival, so
    // sending here would cost the player the swarm and change nothing on the map.
    if (arrivingAt && arrivingAt(v) === 0) return;
    onSend(v);
  };

  // Crossing a galaxy boundary destroys most of the swarm at launch. Warn before the player
  // commits — this is the single most expensive mistake available in the attack menu.
  // Shown in threshold mode too: an automated relay pays the toll on every firing.
  // Two lines rather than one: the single line ran off the side of a phone, and the
  // caption's height is fixed at two lines either way.
  const warning =
    crossGalaxy === "none" ? null : (
      <>
        <div style={{ color: cssVar.alert, fontWeight: 700 }}>
          {crossLossPct >= UNREACHABLE_LOSS_PCT
            ? t("radial.unreachable")
            : crossGalaxy === "all"
              ? t("radial.intergalactic")
              : t("radial.someIntergalactic")}
        </div>
        <div>
          {crossLossPct >= UNREACHABLE_LOSS_PCT
            ? t("radial.unreachableDetail")
            : t("radial.lostInTransit", crossLossPct)}
        </div>
      </>
    );

  return (
    <>
    <RadialSlider
      // Key on mode so flipping percent → threshold remounts the dial, re-seeding it
      // from `currentThreshold` instead of carrying over the percent-mode position.
      key={mode}
      topLabel={warning}
      x={x}
      y={y}
      mode={mode}
      initialValue={thresholdMode ? currentThreshold ?? 1000 : exactInitialPercent ?? 50}
      initialSnapId={!thresholdMode && exact ? EXACT_SNAP[exact.reason] : undefined}
      thresholdMin={thresholdMin}
      thresholdMax={thresholdMax}
      centerLabel={centerLabel}
      valueText={valueText}
      sliderLabel={thresholdMode ? t("a11y.dialThresholdLabel") : t("a11y.dialSendLabel")}
      snaps={snaps}
      commitKeys={commitKeys}
      onCommit={onCommit}
      onCancel={cancelDial}
      summary={summary}
      bottomControls={(commit) => (
        <>
          <button
            onClick={cancelDial}
            style={{ ...panelButtonStyle({ tone: "neutral", size: "lg" }), flex: "1 1 auto" }}
          >
            {t("radial.cancel")}
          </button>
          <button
            data-testid="dial-repeat"
            aria-pressed={isAutomated || thresholdMode}
            // On touch the button still takes the tap and says why it is off, since the
            // tooltip that says so on a desktop never shows under a finger.
            disabled={automationDisabled && !isTouchDevice()}
            title={automationDisabled ? t("radial.unreachableDetail") : t("dial.repeatTitle")}
            onClick={automationDisabled ? () => showToast(t("radial.autoUnreachable")) : handleAutoToggle}
            style={{
              ...panelButtonStyle({ tone: isAutomated || thresholdMode ? "cyan" : "neutral", size: "lg", enabled: !automationDisabled }),
              ...(isAutomated || thresholdMode ? { background: ACCENT_SOFT, borderColor: ACCENT } : {}),
              flex: "1 1 auto",
            }}
          >
            {t("dial.repeat")}
          </button>
          {/* The one control that launches (or, in threshold mode, sets the automation).
              Dragging the ring only aims, so nothing leaves until this is pressed. */}
          <button
            data-testid="dial-send"
            disabled={!thresholdMode && sendDisabled}
            onClick={commit}
            style={{
              ...panelButtonStyle({ filled: true, size: "lg", enabled: thresholdMode || !sendDisabled }),
              flex: "1.4 1 auto",
            }}
          >
            {thresholdMode ? t("radial.set") : t("radial.send")}
          </button>
        </>
      )}
    />
    <ConfirmDialog
      open={confirmClear}
      title={t("radial.clearAutoTitle")}
      detail={t("radial.clearAutoDetail")}
      confirmLabel={t("rim.noAuto")}
      onConfirm={() => {
        setConfirmClear(false);
        onAutomate(0);
      }}
      onCancel={() => setConfirmClear(false)}
    />
    </>
  );
}

/**
 * The ring entry that opens the rename dialog, as a list so a ring can spread it. Absent
 * for a guest rather than disabled: the server names bodies for verified accounts only,
 * the same rule as usernames.
 */
function renameItems(
  conn: DbConnection,
  myIdentity: string,
  t: ReturnType<typeof useT>,
  onRename: () => void,
): RadialMenuItem[] {
  if (!isVerifiedHex(conn, myIdentity)) return [];
  return [{ icon: <Pencil size={18} />, label: t("rim.rename"), action: onRename, testId: "radial-rename" }];
}

/** The ring entry that swaps a body's ring for the clan marker picker. Clan members only. */
function markItems(t: ReturnType<typeof useT>, onMark?: () => void): RadialMenuItem[] {
  return onMark ? [{ icon: <Flag size={18} />, label: t("radial.mark"), action: onMark, testId: "radial-mark" }] : [];
}

/** The ring entry that swaps a body's ring for the emote ring. Every own-body ring has it. */
function emoteItem(t: ReturnType<typeof useT>, onEmote: () => void): RadialMenuItem {
  return { icon: <Smile size={18} />, label: t("rim.emote"), action: onEmote, testId: "radial-emote" };
}

/** Quests completed by sending probes, during which the ring's Send entry is highlighted. */
const SEND_QUESTS: ReadonlySet<number> = new Set([QUEST_CONQUER_PLANET, QUEST_EXPAND, QUEST_GATHER]);

export function PlanetRadialMenu({
  conn,
  planetId,
  screenX,
  screenY,
  myIdentity,
  onUpgrade,
  onClose,
  onAutoUpgrade,
  onGive,
  onSelect,
  onSend,
  onReinforce,
  onEmote,
  onMark,
  onRename,
  selectedPlanetIds,
}: {
  conn: DbConnection;
  planetId: bigint;
  screenX: number;
  screenY: number;
  myIdentity: string;
  onUpgrade: (planetIds: bigint[]) => void;
  onClose: () => void;
  onAutoUpgrade: (planetIds: bigint[]) => void;
  onGive: (planetIds: bigint[]) => void;
  onSelect: (planetId: bigint) => void;
  /** Start a tap-to-send from this planet: the next tap on a target opens the send dial.
   *  Given on touch only, where a tap is what a player tries first and dragging is not
   *  obvious; with a mouse the drag is the send. */
  onSend?: () => void;
  /** Send the live selection here. Given only while there is a selection this body is not
   *  all of: on touch a tap on your own body edits the selection, so this ring (reached by
   *  long-press) is where the group reinforce lives. */
  onReinforce?: () => void;
  onEmote: () => void;
  /** Opens the clan marker picker; absent when the caller is in no clan. */
  onMark?: () => void;
  onRename: () => void;
  selectedPlanetIds: bigint[];
}) {
  const t = useT();
  const { current: currentQuest } = useQuestProgress(conn, myIdentity);
  const planet = conn.db.planet.planetId.find(planetId);
  if (!planet) return null;

  const isMine = hexOfOrNull(planet.ownerId) === myIdentity;
  if (!isMine) return null;

  // Upgrade / Auto act on the clicked planet only. (Group actions go through the
  // attack/send menu now; this management menu is per-planet.)
  const now = serverNow();
  const isMax = planet.level >= MAX_LEVEL;
  // One build for both: `derivedFor` walks the body tables, and the price and the
  // production rate ask it the same question about the same planet.
  const derived = derivedFor(conn);
  const cost = effectiveUpgradeCost(derived, planet);
  const elapsedMs = Math.max(0, now - Number(planet.lastUpdateTick.toMillis()));
  const [effInterval, effRate] = effectiveStats(derived, planet);
  const probes = computeProbes(probesOf(planet), planet.level, true, elapsedMs, effInterval, effRate);
  const { showUpgrade, canUpgrade } = planetMenuControls({
    level: planet.level,
    probes,
    upgradeCost: cost,
  });

  const isAutoUpgrade = !!conn.db.upgrade_automation.planetId.find(planetId);
  const isSelected = selectedPlanetIds.includes(planetId);
  // Absent from the ring rather than disabled when there is nobody to give to. The ring
  // holds a handful of items, and a permanently dead entry for every clanless player
  // costs more than it explains. `getAllianceHexes` always contains self.
  const showGive = canGive({
    isMine,
    hasClanmates: getAllianceHexes(conn, myIdentity).size > 1,
  });

  const items: RadialMenuItem[] = [
    { icon: <X size={18} />, label: t("radial.close"), action: onClose },
    ...(onSend && !isSelected
      ? [{
          icon: <Send size={18} />,
          label: t("radial.send"),
          action: onSend,
          testId: "radial-send",
          // The quests that are all about sending: the entry the quest card points at.
          highlight: currentQuest !== undefined && SEND_QUESTS.has(currentQuest.kind),
        }]
      : []),
    ...(showUpgrade
      ? [
          {
            icon: <ChevronsUp size={18} />,
            label: isMax ? t("tech.max") : t("radial.upgrade"),
            // The rim label fits one short word, so the probe cost goes in the detail
            // chip beside the button, same as the black hole's collapse gates.
            // With the wait in minutes when it cannot pay yet: "19 / 100 probes" alone read as
            // a capacity in the playtests, not a price being saved towards.
            detail: isMax
              ? undefined
              : [
                  t("radial.upgradeCost", Math.floor(probes), cost),
                  ...(canUpgrade ? [] : [upgradeWait(t, minutesToAfford(probes, cost, (effRate * 60_000) / effInterval))]),
                ],
            action: canUpgrade ? () => onUpgrade([planetId]) : undefined,
            disabled: !canUpgrade,
            testId: "radial-upgrade",
            highlight: canUpgrade && currentQuest?.kind === QUEST_UPGRADE_PLANET,
          },
          {
            icon: <Repeat size={18} />,
            label: t("radial.autoUpgrade"),
            // A maxed planet can never hold an automation row (the server drops it as
            // stale), so Auto has nothing to toggle here, same as Upgrade above it.
            action: isMax ? undefined : () => onAutoUpgrade([planetId]),
            active: isAutoUpgrade,
            disabled: isMax,
          },
        ]
      : []),
    ...(showGive
      ? [
          {
            icon: <Gift size={18} />,
            label: t("rim.give"),
            action: () => onGive([planetId]),
            testId: "radial-give",
          },
        ]
      : []),
    ...(onReinforce
      ? [{ icon: <Target size={18} />, label: t("radial.reinforce"), action: onReinforce, testId: "radial-reinforce" }]
      : []),
    ...renameItems(conn, myIdentity, t, onRename),
    emoteItem(t, onEmote),
    ...markItems(t, onMark),
    {
      icon: isSelected ? <CheckCircle2 size={18} /> : <Circle size={18} />,
      label: isSelected ? t("radial.selected") : t("radial.select"),
      action: () => onSelect(planetId),
      active: isSelected,
    },
  ];

  return <RadialMenu items={items} x={screenX} y={screenY} onClose={onClose} centerLabel={bodyNameOf(conn, "planet", planetId)} label={t("a11y.bodyMenu", t("noun.planet", 1))} />;
}

export function BlackHoleRadialMenu({
  conn,
  galaxyId,
  screenX,
  screenY,
  myIdentity,
  onClose,
  onCollapse,
  onGive,
  onSelect,
  onEmote,
  onMark,
  onRename,
  selectedBlackHoleIds,
}: {
  conn: DbConnection;
  galaxyId: bigint;
  screenX: number;
  screenY: number;
  myIdentity: string;
  onClose: () => void;
  onCollapse: (galaxyId: bigint) => void;
  onGive: (galaxyIds: bigint[]) => void;
  onSelect: (galaxyId: bigint) => void;
  onEmote: () => void;
  /** Opens the clan marker picker; absent when the caller is in no clan. */
  onMark?: () => void;
  onRename: () => void;
  selectedBlackHoleIds: bigint[];
}) {
  const t = useT();
  // Suns and clan rosters both feed the collapse gate below, so re-render as they
  // stream in — the galaxy-wide sun subscription lands a moment after the menu opens.
  useDbChange([conn.db.black_hole, conn.db.sun2, conn.db.clan_member2, conn.db.galaxy]);
  // One reading of the wall clock, taken when the menu opens, for the instability deadline
  // below. Not a running clock: a radial menu is open for seconds and the deadline it
  // reports is coarse ("3d 4h"), so ticking would buy a digit nobody is watching. Up here
  // with the other hooks because the early returns below are what a conditional hook is.
  const [openedAt] = useState(() => Date.now());

  const bh = conn.db.black_hole.galaxyId.find(galaxyId);
  if (!bh) return null;

  // Only the owner can act on the black hole. Anyone else gets Close and a greyed Collapse
  // whose detail lines spell out the requirement, so the 1,000-megaprobe gate is visible
  // before a player sinks a galaxy's worth of probes into taking it.
  const isMine = hexOfOrNull(bh.ownerId) === myIdentity;

  // Two independent gates, mirroring the server's `collapse_eligibility`. Both must
  // pass. Both are reported as the Collapse button's `detail` rather than as its curved
  // rim label: the rim fits one short word, not "1,000/1,000 megaprobes".
  const megaprobes = probesOf(bh);
  const hasProbes = megaprobes >= BLACK_HOLE_COLLAPSE_THRESHOLD;

  // How long this black hole has been eating its own garrison, negative before it starts.
  // Read off the galaxy rather than stored on the black hole: the clock is the galaxy's age.
  const galaxy = conn.db.galaxy.galaxyId.find(galaxyId);
  const unstableFor = galaxy
    ? openedAt - Number(galaxy.createdAt.toMillis()) - BLACK_HOLE_INSTABILITY_MS
    : -1;

  // The lines the Collapse button grows once the black hole is eating its own garrison: the
  // deadline, the next debit, and what a day of debits costs, which is the feed rate that
  // holds the galaxy. Built here rather than inline, so nothing on this curve is evaluated
  // for a galaxy that has not turned unstable yet and has a negative `unstableFor`.
  const unstableDetail: string[] = [];
  if (unstableFor >= 0) {
    const consumed = Number(bh.consumedMegaprobes);
    const bite = nextBlackHoleBite(consumed, unstableFor);
    unstableDetail.push(
      t("radial.unstableIn", formatGraceRemaining(
        msUntilBlackHoleCollapse(consumed, megaprobes, unstableFor),
      )),
      t("radial.unstableBite", bite.megaprobes, formatGraceRemaining(bite.msUntil)),
      t("radial.unstableHold", megaprobesDueNextDay(consumed, unstableFor)),
    );
  }

  const suns = [...conn.db.sun2.iter()].map((s) => ({
    galaxyId: s.galaxyId,
    ownerHex: hexOfOrNull(s.ownerId),
  }));
  const { friendly, total } = countGalaxySunControl(
    suns,
    galaxyId,
    getAllianceHexes(conn, myIdentity),
  );
  const requiredSuns = requiredFriendlySuns(total);
  // `sunControlMet` refuses `total === 0` — the galaxy-wide sun subscription is opened as
  // this menu mounts, so the first render sees only whatever the viewport had cached, and
  // `requiredFriendlySuns(0)` is 0. Without that the button lit up on an empty count and the
  // server rejected the click. The Command Center's copy of this gate goes through the same
  // function.
  const hasSuns = sunControlMet(friendly, total);

  const canCollapse = isMine && hasProbes && hasSuns;
  const isSelected = selectedBlackHoleIds.includes(galaxyId);

  const items: RadialMenuItem[] = [
    { icon: <X size={18} />, label: t("radial.close"), action: onClose },
    {
      icon: <Sparkles size={18} />,
      label: t("radial.collapse"),
      detail: [
        ...(isMine ? [] : [t("radial.collapseNeedsOwner")]),
        t("radial.collapseCost", megaprobes, BLACK_HOLE_COLLAPSE_THRESHOLD),
        // "0 / 0 suns" next to a disabled button reads like a bug, so say what is actually
        // happening while the galaxy's suns are still arriving.
        total === 0
          ? t("radial.countingSuns")
          : t("radial.sunControl", friendly, requiredSuns),
        // Once the black hole is eating its own garrison, its deadline and its toll belong
        // next to the count they are eating. Both gates can be met and still be missed.
        ...unstableDetail,
      ],
      action: canCollapse ? () => onCollapse(galaxyId) : undefined,
      disabled: !canCollapse,
      testId: "radial-collapse",
    },
  ];
  if (isMine) items.push(
    // Ownership is a given here, so only the clanmate half of the gate applies.
    ...(canGive({ isMine: true, hasClanmates: getAllianceHexes(conn, myIdentity).size > 1 })
      ? [
          {
            icon: <Gift size={18} />,
            label: t("rim.give"),
            action: () => onGive([galaxyId]),
            testId: "radial-give",
          },
        ]
      : []),
    ...renameItems(conn, myIdentity, t, onRename),
    emoteItem(t, onEmote),
    ...markItems(t, onMark),
    {
      icon: isSelected ? <CheckCircle2 size={18} /> : <Circle size={18} />,
      label: isSelected ? t("radial.selected") : t("radial.select"),
      action: () => onSelect(galaxyId),
      active: isSelected,
    },
  );

  return <RadialMenu items={items} x={screenX} y={screenY} onClose={onClose} centerLabel={bodyNameOf(conn, "blackhole", galaxyId) ?? t("radial.blackHole")} />;
}

/**
 * The ring for your own base. Close, Upgrade, Build, Give, Abandon, Select.
 *
 * No Auto entry at all, unlike a planet's ring: a base carries no automation of its own, so
 * there is nothing to grey out and the ring simply closes up around what is left. Feeding
 * one is a relay pointed AT it, set from the source planet.
 *
 * Every number here is in SUPER-PROBES. The caption says so, because the same figure on a
 * planet would mean a hundredth as much.
 */
export function BaseRadialMenu({
  conn,
  baseId,
  screenX,
  screenY,
  myIdentity,
  onClose,
  onUpgrade,
  onBuild,
  onGive,
  onAbandon,
  onSelect,
  onEmote,
  onMark,
  onRename,
  selectedBaseIds,
}: {
  conn: DbConnection;
  baseId: bigint;
  screenX: number;
  screenY: number;
  myIdentity: string;
  onClose: () => void;
  onUpgrade: (baseId: bigint) => void;
  /** Opens the Build panel. Live while at least one module step fits. */
  onBuild: (baseId: bigint) => void;
  onGive: (baseIds: bigint[]) => void;
  onAbandon: (baseId: bigint, empty: boolean) => void;
  onSelect: (baseId: bigint) => void;
  onEmote: () => void;
  /** Opens the clan marker picker; absent when the caller is in no clan. */
  onMark?: () => void;
  onRename: () => void;
  selectedBaseIds: bigint[];
}) {
  const t = useT();
  const base = conn.db.base.baseId.find(baseId);
  if (!base) return null;
  if (hexOfOrNull(base.ownerId) !== myIdentity) return null;

  const isMax = base.level >= MAX_LEVEL;
  const cost = baseUpgradeCost(base.level);
  // The live count, not the stored one: the row is an anchor the server moves only on an
  // event (see `baseSuperprobesNow`), so it can be far above what the base still holds.
  const held = baseSuperprobesNow(base, serverNow());
  const { canUpgrade } = baseMenuControls({ level: base.level, superprobes: held, upgradeCost: cost });
  const isSelected = selectedBaseIds.includes(baseId);
  const players = buildPlayerData(conn, myIdentity);
  const canBuild = canBuildAny({
    level: base.level,
    modules: base.modules,
    extraModules: base.extraModules,
    supplied: held > 0,
    open: ownerOpenFit(players, myIdentity),
  }, levelLookup(players, myIdentity));

  const items: RadialMenuItem[] = [
    { icon: <X size={18} />, label: t("radial.close"), action: onClose },
    {
      icon: <ChevronsUp size={18} />,
      label: isMax ? t("tech.max") : t("radial.upgrade"),
      detail: isMax
        ? undefined
        : [t("radial.baseUpgradeCost", Math.floor(held), cost)],
      action: canUpgrade ? () => onUpgrade(baseId) : undefined,
      disabled: !canUpgrade,
      testId: "radial-upgrade",
    },
    {
      icon: <Hammer size={18} />,
      label: t("radial.build"),
      action: canBuild ? () => onBuild(baseId) : undefined,
      disabled: !canBuild,
      testId: "radial-build",
    },
    ...(canGive({ isMine: true, hasClanmates: getAllianceHexes(conn, myIdentity).size > 1 })
      ? [
          {
            icon: <Gift size={18} />,
            label: t("rim.give"),
            action: () => onGive([baseId]),
            testId: "radial-give",
          },
        ]
      : []),
    {
      icon: <Trash2 size={18} />,
      label: t("radial.abandon"),
      action: () => onAbandon(baseId, held <= 0),
      testId: "radial-abandon",
    },
    ...renameItems(conn, myIdentity, t, onRename),
    emoteItem(t, onEmote),
    ...markItems(t, onMark),
    {
      icon: isSelected ? <CheckCircle2 size={18} /> : <Circle size={18} />,
      label: isSelected ? t("radial.selected") : t("radial.select"),
      action: () => onSelect(baseId),
      active: isSelected,
      testId: "radial-select",
    },
  ];

  return <RadialMenu items={items} x={screenX} y={screenY} onClose={onClose} centerLabel={bodyNameOf(conn, "base", baseId)} label={t("a11y.bodyMenu", t("noun.base", 1))} />;
}

export function SunRadialMenu({
  conn,
  sunId,
  screenX,
  screenY,
  myIdentity,
  onClose,
  onGive,
  onSelect,
  onReinforce,
  onEmote,
  onMark,
  onRename,
  selectedSunIds,
}: {
  conn: DbConnection;
  sunId: bigint;
  screenX: number;
  screenY: number;
  myIdentity: string;
  onClose: () => void;
  onGive: (sunIds: bigint[]) => void;
  onSelect: (sunId: bigint) => void;
  /** See `PlanetRadialMenu`. */
  onReinforce?: () => void;
  onEmote: () => void;
  /** Opens the clan marker picker; absent when the caller is in no clan. */
  onMark?: () => void;
  onRename: () => void;
  selectedSunIds: bigint[];
}) {
  const t = useT();
  const sun = conn.db.sun2.sun_id.find(sunId);
  if (!sun) return null;

  const isMine = hexOfOrNull(sun.ownerId) === myIdentity;
  if (!isMine) return null;

  const isSelected = selectedSunIds.includes(sunId);

  const items: RadialMenuItem[] = [
    { icon: <X size={18} />, label: t("radial.close"), action: onClose },
    ...(canGive({ isMine, hasClanmates: getAllianceHexes(conn, myIdentity).size > 1 })
      ? [
          {
            icon: <Gift size={18} />,
            label: t("rim.give"),
            action: () => onGive([sunId]),
            testId: "radial-give",
          },
        ]
      : []),
    ...(onReinforce
      ? [{ icon: <Target size={18} />, label: t("radial.reinforce"), action: onReinforce, testId: "radial-reinforce" }]
      : []),
    ...renameItems(conn, myIdentity, t, onRename),
    emoteItem(t, onEmote),
    ...markItems(t, onMark),
    {
      icon: isSelected ? <CheckCircle2 size={18} /> : <Circle size={18} />,
      label: isSelected ? t("radial.selected") : t("radial.select"),
      action: () => onSelect(sunId),
      active: isSelected,
    },
  ];

  return <RadialMenu items={items} x={screenX} y={screenY} onClose={onClose} centerLabel={bodyNameOf(conn, "sun", sunId)} label={t("a11y.bodyMenu", t("noun.sun", 1))} />;
}

/**
 * The emote ring: one button per emote this player may place, plus Clear while the body
 * carries one. Reached from the Emote entry of any own-body ring, and directly by clicking
 * your own comet, which has no other ring. Paid emotes appear once bought in the Customize
 * panel.
 */
/** Distance between neighbouring button centres on the emote ring: a 52 px button plus room
 *  for its curved label. */
const EMOTE_RING_SPACING_PX = 58;

export function EmoteRadialMenu({
  conn,
  target,
  screenX,
  screenY,
  myIdentity,
  onPick,
  onClear,
  onClose,
}: {
  conn: DbConnection;
  target: EmoteTarget;
  screenX: number;
  screenY: number;
  myIdentity: string;
  onPick: (emote: number) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const t = useT();
  useDbChange([conn.db.emote, conn.db.player_unlock]);

  const current = [...conn.db.emote.iter()].find(
    (e) => e.target.tag === target.tag && e.target.value === target.value,
  );
  const usable = usableEmotes(
    [...conn.db.player_unlock.iter()].map((u) => ({
      playerHex: hexOf(u.playerId),
      itemKind: u.itemKind,
      itemId: u.itemId,
    })),
    myIdentity,
  );

  const items: RadialMenuItem[] = [
    { icon: <X size={18} />, label: t("radial.close"), action: onClose },
    ...EMOTES.filter((e) => usable.has(e.id)).map((e) => ({
      icon: <e.icon size={18} />,
      label: t(e.labelKey),
      action: () => onPick(e.id),
      active: current?.emote === e.id,
      testId: `emote-${e.slug}`,
    })),
    ...(current
      ? [{ icon: <Eraser size={18} />, label: t("rim.clear"), action: onClear, testId: "emote-clear" }]
      : []),
  ];

  // More buttons than the default ring holds without their rim labels touching, and a
  // count that grows with every emote bought, so the radius follows the count.
  const radius = Math.max(88, (items.length * EMOTE_RING_SPACING_PX) / (2 * Math.PI));
  return <RadialMenu items={items} x={screenX} y={screenY} radius={radius} onClose={onClose} centerLabel={t("rim.emote")} />;
}

/** The upgrade's wait, for the line under its price. */
function upgradeWait(t: ReturnType<typeof useT>, minutes: number | null): string {
  return minutes === null ? t("radial.upgradeNever") : t("radial.upgradeEta", minutes);
}
