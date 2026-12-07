import { useEffect, useMemo, useState, type RefObject } from "react";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import FocusBodies from "./FocusBodies";
import { setFocusSubscription } from "./db";
import { useDbChange } from "./useDbChange";
import { useViewport } from "./useViewport";
import type { GameCanvasHandle } from "./GameCanvas";
import { formatTravelTime, type FocusCandidate } from "./gameLogic";
import { movementPosition, type Movement, type MovementKind } from "./movements";
import { serverNow } from "./serverClock";
import {
  PanelBox,
  PanelEmpty,
  PanelPager,
  SectionLabel,
  panelButtonStyle,
  TabList,
} from "./PanelUI";
import { strategicColor, type StrategicRelation } from "./constants";
import { useColourVision } from "./colourVision";
import { useT, useFmt } from "./i18n";
import type { Key } from "./i18n";
import { FS, TEXT_COLOR, TEXT_FAINT, TEXT_GHOST } from "./theme";

// Rows page rather than truncate, same page size as the Command Center's match list and
// the leaderboard.
const PAGE_SIZE = 20;
// How often the ETA column re-reads the wall clock, AND how often the body/movement lists
// rebuild (passed to `useDbChange` below). `useDbChange` alone would leave a countdown
// frozen between row changes, which for a movement in flight can be minutes; the lists
// piggyback on the same tick since there is nothing faster than 1s anyone could see anyway.
const CLOCK_INTERVAL_MS = 1_000;

type BodyKind = FocusCandidate["kind"];

const BODY_TABS: { kind: BodyKind; labelKey: Key; testId: string }[] = [
  // Planets, suns, black holes and bases borrow the Command Center's subject labels:
  // each is also a Command Center subject, named the same way there. A comet is not — it
  // has no Command Center presence at all, so it gets its own `focus.tab.comet` instead of
  // a borrowed `cc.subject.*` that would not exist for it.
  { kind: "planet", labelKey: "cc.subject.planet", testId: "focus-body-tab-planet" },
  { kind: "sun", labelKey: "cc.subject.sun", testId: "focus-body-tab-sun" },
  { kind: "blackHole", labelKey: "cc.subject.blackhole", testId: "focus-body-tab-blackhole" },
  { kind: "base", labelKey: "cc.subject.base", testId: "focus-body-tab-base" },
  { kind: "comet", labelKey: "focus.tab.comet", testId: "focus-body-tab-comet" },
];

const MOVEMENT_TABS: { kind: MovementKind; labelKey: Key; testId: string; relation: StrategicRelation }[] = [
  // Your own attacks are yours: drawn in your colour. Red is for what is coming at you, and
  // the playtests read red dots on outgoing attacks as an enemy on the way.
  { kind: "attack", labelKey: "focus.movement.attack", testId: "focus-movement-tab-attack", relation: "self" },
  { kind: "move", labelKey: "focus.movement.move", testId: "focus-movement-tab-move", relation: "self" },
  { kind: "support", labelKey: "focus.movement.support", testId: "focus-movement-tab-support", relation: "ally" },
  { kind: "incomingSupport", labelKey: "focus.movement.incomingSupport", testId: "focus-movement-tab-incoming-support", relation: "ally" },
  { kind: "incomingAttack", labelKey: "focus.movement.incomingAttack", testId: "focus-movement-tab-incoming-attack", relation: "enemy" },
];

const movementColumns = "14px 1fr 4.5rem";

export default function FocusPanel({
  conn,
  myIdentity,
  open,
  onClose,
  canvasRef,
}: {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onClose: () => void;
  canvasRef: RefObject<GameCanvasHandle | null>;
}) {
  const t = useT();
  const fmt = useFmt();
  const colourMode = useColourVision();
  const { phone } = useViewport();

  // Off-screen bodies and swarms are not normally cached (both are streamed per
  // viewport) — this is what backfills the player's whole empire and everything moving
  // to or from it while the panel is open, and drops the rows again once it closes.
  // `conn` is a dependency because a reconnect resets every subscription slot and hands the
  // panel a new connection while it stays open; without it the panel would fall back to
  // listing only what the viewport happens to stream.
  useEffect(() => {
    setFocusSubscription(open);
    return () => setFocusSubscription(false);
  }, [open, conn]);

  // Slower than useDbChange's 200ms default: both lists' membership only changes when
  // ownership or an in-flight swarm changes, and the panel already re-renders once a
  // second for the ETA column below, so a faster data cadence produced rebuilds nobody
  // could see. Worst case, a body or movement just captured/launched takes up to a second
  // to appear instead of 200ms; opening the panel is unaffected, since this effect runs on
  // mount before any bump.
  const dbVersion = useDbChange([
    conn.db.planet,
    conn.db.sun2,
    conn.db.black_hole,
    conn.db.base,
    conn.db.meteorite2,
    conn.db.swarm,
    conn.db.sun_swarm2,
    conn.db.clan_member2,
    conn.db.body_name,
    conn.db.upgrade_automation,
    conn.db.attack_automation,
    conn.db.sun_attack_automation,
  ], CLOCK_INTERVAL_MS);

  // A movement's ETA and current position are read against the server's clock rather than
  // off a db row, so a plain interval ticks `now` forward instead of the panel calling
  // `serverNow()` during render — reading it fresh on every render would not be idempotent.
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    if (!open) return;
    const id = setInterval(() => setNow(serverNow()), CLOCK_INTERVAL_MS);
    return () => clearInterval(id);
  }, [open]);

  const [bodyTab, setBodyTab] = useState<BodyKind>("planet");
  // Bumped by every tab press, the current tab's included, so pressing a tab always
  // starts its list at page 1. The filter survives: it lives outside the list.
  const [bodyListKey, setBodyListKey] = useState(0);
  const [movementTab, setMovementTab] = useState<MovementKind>("attack");
  const [movementPage, setMovementPage] = useState(0);

  // `listOwnedBodies`/`listMovements` read the canvas ref, which — like `Date.now` above —
  // has to happen outside render: an effect that runs after render commits, rather than a
  // `useMemo` computed during it. Both come from the same call: `listMovements` resolves a
  // swarm's target owner through the canvas's cached `getDerived()`, and the second call
  // is a cache hit off the same aggregates the first one just read.
  const [bodies, setBodies] = useState<FocusCandidate[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  // Middle of the view, for the distance column. Read with the lists, after render.
  const [view, setView] = useState({ x: 0, y: 0 });
  useEffect(() => {
    setBodies(open ? canvasRef.current?.listOwnedBodies() ?? [] : []);
    setMovements(open ? canvasRef.current?.listMovements() ?? [] : []);
    const center = canvasRef.current?.getViewCenter();
    if (center) setView((v) => (v.x === center.x && v.y === center.y ? v : center));
  }, [open, dbVersion, canvasRef]);

  const movementsOfKind = useMemo(() => {
    // Soonest arrival first: what lands next is what the player most needs to see.
    return movements.filter((m) => m.kind === movementTab).sort((a, b) => a.arrivalMs - b.arrivalMs);
  }, [movements, movementTab]);

  const movementPages = Math.max(1, Math.ceil(movementsOfKind.length / PAGE_SIZE));
  const shownMovementPage = Math.min(movementPage, movementPages - 1);
  const pageMovements = movementsOfKind.slice(shownMovementPage * PAGE_SIZE, (shownMovementPage + 1) * PAGE_SIZE);

  // The drawer is full-width on a phone, so it covers the very thing a click just
  // centred the camera on; closing it there is what the Focus button was already doing.
  // On desktop the panel stays open, like the Command Center.
  const focusAndMaybeClose = (x: number, y: number) => {
    canvasRef.current?.focusPlanet(x, y);
    if (phone) onClose();
  };

  return (
    <SidePanel title={t("panel.focus")} open={open} onClose={onClose}>
      <button
        data-testid="btn-quick-focus"
        onClick={() => {
          canvasRef.current?.focusPlayer();
          if (phone) onClose();
        }}
        style={panelButtonStyle({ size: "lg", block: true })}
      >
        {t("focus.quickFocus")}
      </button>

      <PanelBox>
        <SectionLabel>{t("focus.section.bodies")}</SectionLabel>
        <TabList
          label={t("focus.section.bodies")}
          value={bodyTab}
          onSelect={(kind) => { setBodyTab(kind); setBodyListKey((n) => n + 1); }}
          style={{ marginBottom: 8 }}
          tabs={BODY_TABS.map((tab) => ({ id: tab.kind, label: t(tab.labelKey), testId: tab.testId }))}
        />
        <FocusBodies
          key={bodyListKey}
          conn={conn}
          myIdentity={myIdentity}
          kind={bodyTab}
          bodies={bodies}
          view={view}
          canvasRef={canvasRef}
          onShowOnMap={focusAndMaybeClose}
          onLeave={onClose}
        />
      </PanelBox>

      <PanelBox>
        <SectionLabel>{t("focus.section.movements")}</SectionLabel>
        <TabList
          label={t("focus.section.movements")}
          value={movementTab}
          onSelect={(kind) => { setMovementTab(kind); setMovementPage(0); }}
          wrap
          style={{ marginBottom: 8 }}
          tabs={MOVEMENT_TABS.map((tab) => ({ id: tab.kind, label: t(tab.labelKey), testId: tab.testId }))}
        />
        {pageMovements.length > 0 ? (
          <>
            <div style={{ display: "grid", gap: 8, gridTemplateColumns: movementColumns, marginBottom: 2 }}>
              <span />
              <span style={{ color: TEXT_GHOST, fontSize: FS.xs, textAlign: "right" }}>{t("cc.col.probes")}</span>
              <span style={{ color: TEXT_GHOST, fontSize: FS.xs, textAlign: "right" }}>{t("focus.col.eta")}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {pageMovements.map((m) => {
                const relation = MOVEMENT_TABS.find((tab) => tab.kind === m.kind)?.relation;
                const color = relation ? strategicColor(relation, colourMode) : TEXT_FAINT;
                const pos = movementPosition(m, now);
                return (
                  <button
                    key={`${m.table}-${m.swarmId}`}
                    data-testid="focus-movement-row"
                    onClick={() => focusAndMaybeClose(pos.x, pos.y)}
                    style={{
                      alignItems: "center",
                      background: "none",
                      border: "none",
                      color: TEXT_COLOR,
                      cursor: "pointer",
                      display: "grid",
                      fontSize: FS.xs,
                      gap: 8,
                      gridTemplateColumns: movementColumns,
                      padding: "2px 0",
                      textAlign: "left",
                    }}
                  >
                    <span aria-hidden="true" style={{ background: color, borderRadius: "50%", height: 8, width: 8 }} />
                    {/* The dot is colour only; the row says what kind of movement it is. */}
                    <span className="sr-only">{t(MOVEMENT_TABS.find((tab) => tab.kind === m.kind)?.labelKey ?? "focus.movement.attack")}</span>
                    <span style={{ textAlign: "right" }}>{fmt.compact(m.probes)}</span>
                    <span style={{ textAlign: "right" }}>{formatTravelTime(Math.max(0, m.arrivalMs - now))}</span>
                  </button>
                );
              })}
            </div>
            <PanelPager page={shownMovementPage} totalPages={movementPages} onPage={setMovementPage} />
          </>
        ) : (
          <PanelEmpty>{t("focus.movements.empty")}</PanelEmpty>
        )}
      </PanelBox>
    </SidePanel>
  );
}
