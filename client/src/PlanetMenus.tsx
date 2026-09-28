import { useMemo, useState } from "react";
import { useT } from "./i18n";
import { X, ChevronsUp, Repeat, Circle, CheckCircle2, Sparkles, Gift } from "lucide-react";
import { DbConnection } from "./generated";
import RadialMenu from "./RadialMenu";
import type { RadialMenuItem } from "./RadialMenu";
import RadialSlider, { valueToT, type RadialCommitKey, type RadialSnap } from "./RadialSlider";
import IconButton from "./IconButton";
import { MAX_LEVEL, baseUpgradeCost, BLACK_HOLE_COLLAPSE_THRESHOLD, BLACK_HOLE_INSTABILITY_MS, megaprobesDueNextDay, msUntilBlackHoleCollapse, nextBlackHoleBite, requiredFriendlySuns, sunControlMet, UNREACHABLE_LOSS_PCT, PINK, CYAN } from "./constants";
import { computeProbes, countGalaxySunControl, formatGraceRemaining } from "./gameLogic";
import { getAllianceHexes } from "./dbHelpers";
import { baseMenuControls, planetMenuControls } from "./targeting";
import { percentForDigitKey } from "./attackShortcuts";
import { EXACT_SNAP, type ExactSendReason } from "./attackControls";
import { canGive } from "./gifting";
import { hexOfOrNull } from "./identityHex";
import { serverNow } from "./serverClock";
import {
  buildBodyData,
  buildPlayerData,
  effectiveStats,
  effectiveUpgradeCost,
  baseSuperprobesNow,
} from "./derivedData";
import { useDbChange } from "./useDbChange";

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
  automationDisabled = false,
  crossGalaxy = "none",
  crossLossPct = 0,
  arrivingAt,
  sentAt,
  exact,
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
}) {
  const t = useT();
  // The Auto toggle flips the dial into threshold-picking mode; releasing then sets
  // automation. Every pairing takes a threshold, so there is no second shape to handle.
  const [thresholdMode, setThresholdMode] = useState(false);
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
          ? [{ t: exactT, id: EXACT_SNAP[exact.reason], label: exactLabel, emphasis: true }]
          : []),
      ];

  // The dial takes the same keys a launch drag does, so a player who opened it rather than
  // holding a modifier is not shut out of the shortcuts. Percent mode only: a digit means a
  // share of the garrison and C means the exact send, and neither says anything about an
  // automation threshold.
  //
  // C carries the exact-send detent's id, so the exact payload is what leaves — the same
  // reason releasing on the mark carries it. The value beside it only places the handle.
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
    return keys;
  }, [thresholdMode, exactInitialPercent, exact]);

  const centerLabel = (v: number, snapId?: string) => {
    if (thresholdMode) {
      return (
        <>
          {v}
          <br />
          <span style={{ fontSize: 11, opacity: 0.8 }}>{thresholdUnit}</span>
        </>
      );
    }
    if (sendDisabled) {
      // No source can field one conversion unit \u2014 nothing to send. Auto stays reachable.
      return (
        <>
          {"\u2014"}
          <br />
          <span style={{ fontSize: 11, opacity: 0.8 }}>{t("radial.needAtLeast", minPayload)}</span>
        </>
      );
    }
    // Sitting on the exact-send detent, the handle's percentage is not what gets sent — the
    // exact count is. Report that count and name the detent, otherwise the readout
    // contradicts the launch. The word is also the only feedback visible under a thumb.
    if (exact && snapId === EXACT_SNAP[exact.reason]) {
      return (
        <>
          {exact.probes.toLocaleString()}
          <br />
          <span style={{ fontSize: 11, fontWeight: 700, color: CYAN }}>{exactLabel}</span>
        </>
      );
    }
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
    return (
      <>
        {v}%
        <br />
        {/* Nothing would land at this percentage, so releasing here is refused (see
            `onCommit`). Say so in the readout rather than letting a release look like a
            launch that quietly did nothing. */}
        <span style={{ fontSize: 11, opacity: 0.8, color: arriving === 0 ? PINK : undefined }}>
          {arriving === 0
            ? t("radial.nothingArrives")
            : sent < count
              ? `${sent.toLocaleString()} \u00b7 ~${arriving}`
              : `~${arriving}`}
          {timeLabel && arriving > 0 ? ` \u00b7 ${timeLabel}` : ""}
        </span>
      </>
    );
  };

  const handleAutoToggle = () => {
    if (isAutomated) {
      // Already automated \u2192 tapping Auto turns it off (the handler clears when
      // every source is already automated; the threshold arg is ignored).
      onAutomate(0);
      return;
    }
    // Not automated \u2192 reveal the threshold dial; releasing it sets automation.
    setThresholdMode((on) => !on);
  };

  const onCommit = (v: number, snapId?: string) => {
    if (thresholdMode) {
      onAutomate(v);
      return;
    }
    if (sendDisabled) return;
    // Released on the exact-send mark: hand the id along so the sender pays the exact count
    // rather than the percentage the handle happens to round to. The no-op guard below
    // does not apply — this payload lands by construction.
    if (exact && snapId === EXACT_SNAP[exact.reason]) {
      onSend(v, snapId);
      return;
    }
    // A percentage that lands nothing is refused rather than sent. The raw probes are
    // still debited server-side for a launch that converts to zero on arrival, so
    // releasing here would cost the player the swarm and change nothing on the map.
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
        <div style={{ color: PINK, fontWeight: 700 }}>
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
    <RadialSlider
      // Key on mode so flipping percent → threshold remounts the dial, re-seeding it
      // from `currentThreshold` instead of carrying over the percent-mode position.
      key={mode}
      topLabel={warning}
      x={x}
      y={y}
      mode={mode}
      initialValue={thresholdMode ? currentThreshold ?? 1000 : exactInitialPercent ?? 50}
      thresholdMin={thresholdMin}
      thresholdMax={thresholdMax}
      centerLabel={centerLabel}
      snaps={snaps}
      commitKeys={commitKeys}
      onCommit={onCommit}
      onCancel={onCancel}
      bottomControls={
        <>
          <IconButton icon={<X size={16} />} label={t("radial.cancel")} size={44} onClick={onCancel} />
          <IconButton
            icon={<Repeat size={16} />}
            label={thresholdMode ? t("radial.set") : t("radial.auto")}
            size={44}
            active={isAutomated || thresholdMode}
            disabled={automationDisabled}
            title={automationDisabled ? t("radial.unreachableDetail") : undefined}
            onClick={handleAutoToggle}
          />
        </>
      }
    />
  );
}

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
  selectedPlanetIds: bigint[];
}) {
  const t = useT();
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
  const probes = computeProbes(planet.probeCount, planet.level, true, elapsedMs, effInterval, effRate);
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
    ...(showUpgrade
      ? [
          {
            icon: <ChevronsUp size={18} />,
            label: isMax ? "MAX" : t("radial.upgrade"),
            // The rim label fits one short word, so the probe cost goes in the caption
            // below the ring, same as the black hole's collapse gates.
            detail: isMax
              ? undefined
              : [t("radial.upgradeCost", Math.floor(probes), cost)],
            action: canUpgrade ? () => onUpgrade([planetId]) : undefined,
            disabled: !canUpgrade,
          },
          {
            icon: <Repeat size={18} />,
            label: t("radial.auto"),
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
    {
      icon: isSelected ? <CheckCircle2 size={18} /> : <Circle size={18} />,
      label: isSelected ? t("radial.selected") : t("radial.select"),
      action: () => onSelect(planetId),
      active: isSelected,
    },
  ];

  return <RadialMenu items={items} x={screenX} y={screenY} onClose={onClose} />;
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

  // Only the owner can act on the black hole.
  if (hexOfOrNull(bh.ownerId) !== myIdentity) return null;

  // Two independent gates, mirroring the server's `collapse_eligibility`. Both must
  // pass. Both are reported as the Collapse button's `detail` rather than as its curved
  // rim label: the rim fits one short word, not "1,000/1,000 megaprobes".
  const megaprobes = bh.probeCount;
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

  const canCollapse = hasProbes && hasSuns;
  const isSelected = selectedBlackHoleIds.includes(galaxyId);

  const items: RadialMenuItem[] = [
    { icon: <X size={18} />, label: t("radial.close"), action: onClose },
    {
      icon: <Sparkles size={18} />,
      label: t("radial.collapse"),
      detail: [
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
    },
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
    {
      icon: isSelected ? <CheckCircle2 size={18} /> : <Circle size={18} />,
      label: isSelected ? t("radial.selected") : t("radial.select"),
      action: () => onSelect(galaxyId),
      active: isSelected,
    },
  ];

  return <RadialMenu items={items} x={screenX} y={screenY} onClose={onClose} centerLabel={t("radial.blackHole")} />;
}

/**
 * The ring for your own base. Close, Upgrade, Give, Select.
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
  onGive,
  onSelect,
  selectedBaseIds,
}: {
  conn: DbConnection;
  baseId: bigint;
  screenX: number;
  screenY: number;
  myIdentity: string;
  onClose: () => void;
  onUpgrade: (baseId: bigint) => void;
  onGive: (baseIds: bigint[]) => void;
  onSelect: (baseId: bigint) => void;
  selectedBaseIds: bigint[];
}) {
  const t = useT();
  const base = conn.db.base.baseId.find(baseId);
  if (!base) return null;
  if (hexOfOrNull(base.ownerId) !== myIdentity) return null;

  const isMax = base.level >= MAX_LEVEL;
  const cost = baseUpgradeCost(base.level);
  // The live count, not the stored one: the server settles bases on the 30 s sweep, so the
  // row trails reality and a player would otherwise be told they cannot afford a level they
  // just paid for.
  const held = baseSuperprobesNow(base, serverNow());
  const { canUpgrade } = baseMenuControls({ level: base.level, superprobes: held, upgradeCost: cost });
  const isSelected = selectedBaseIds.includes(baseId);

  const items: RadialMenuItem[] = [
    { icon: <X size={18} />, label: t("radial.close"), action: onClose },
    {
      icon: <ChevronsUp size={18} />,
      label: isMax ? "MAX" : t("radial.upgrade"),
      detail: isMax
        ? undefined
        : [t("radial.baseUpgradeCost", Math.floor(held), cost)],
      action: canUpgrade ? () => onUpgrade(baseId) : undefined,
      disabled: !canUpgrade,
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
      icon: isSelected ? <CheckCircle2 size={18} /> : <Circle size={18} />,
      label: isSelected ? t("radial.selected") : t("radial.select"),
      action: () => onSelect(baseId),
      active: isSelected,
    },
  ];

  return <RadialMenu items={items} x={screenX} y={screenY} onClose={onClose} />;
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
    {
      icon: isSelected ? <CheckCircle2 size={18} /> : <Circle size={18} />,
      label: isSelected ? t("radial.selected") : t("radial.select"),
      action: () => onSelect(sunId),
      active: isSelected,
    },
  ];

  return <RadialMenu items={items} x={screenX} y={screenY} onClose={onClose} />;
}
