import { useEffect, useMemo, useState, type RefObject } from "react";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import { setFocusSubscription } from "./db";
import { useDbChange } from "./useDbChange";
import { bodyNameOf } from "./bodyNames";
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
  panelTabStyle,
  TEXT_FAINT,
  TEXT_GHOST,
  BodyIdCell,
} from "./PanelUI";
import { strategicColor, TEXT_COLOR, type StrategicRelation } from "./constants";
import { useColourVision } from "./colourVision";
import { useT, useFmt } from "./i18n";
import type { Key } from "./i18n";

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
  { kind: "attack", labelKey: "focus.movement.attack", testId: "focus-movement-tab-attack", relation: "enemy" },
  { kind: "move", labelKey: "focus.movement.move", testId: "focus-movement-tab-move", relation: "self" },
  { kind: "support", labelKey: "focus.movement.support", testId: "focus-movement-tab-support", relation: "ally" },
  { kind: "incomingSupport", labelKey: "focus.movement.incomingSupport", testId: "focus-movement-tab-incoming-support", relation: "ally" },
  { kind: "incomingAttack", labelKey: "focus.movement.incomingAttack", testId: "focus-movement-tab-incoming-attack", relation: "enemy" },
];

// Planets and bases both have a real level; suns, black holes and comets do not.
const bodyColumns = (kind: BodyKind) =>
  kind === "planet" || kind === "base" ? "1fr 3.5rem 5.5rem" : "1fr 5.5rem";
const movementColumns = "14px 1fr 4.5rem";

export default function FocusPanel({
  conn,
  open,
  onClose,
  canvasRef,
}: {
  conn: DbConnection;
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
  useEffect(() => {
    setFocusSubscription(open);
    return () => setFocusSubscription(false);
  }, [open]);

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
  const [bodyPage, setBodyPage] = useState(0);
  const [movementTab, setMovementTab] = useState<MovementKind>("attack");
  const [movementPage, setMovementPage] = useState(0);

  // `listOwnedBodies`/`listMovements` read the canvas ref, which — like `Date.now` above —
  // has to happen outside render: an effect that runs after render commits, rather than a
  // `useMemo` computed during it. Both come from the same call: `listMovements` resolves a
  // swarm's target owner through the canvas's cached `getDerived()`, and the second call
  // is a cache hit off the same aggregates the first one just read.
  const [bodies, setBodies] = useState<FocusCandidate[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  useEffect(() => {
    setBodies(open ? canvasRef.current?.listOwnedBodies() ?? [] : []);
    setMovements(open ? canvasRef.current?.listMovements() ?? [] : []);
  }, [open, dbVersion, canvasRef]);

  const bodiesOfKind = useMemo(() => {
    // Highest garrison first, same ranking quick focus uses; ties break on ascending id
    // so the order does not wander as the row cache's own iteration order shifts.
    return bodies
      .filter((b) => b.kind === bodyTab)
      .sort((a, b) => b.probes - a.probes || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  }, [bodies, bodyTab]);

  const bodyPages = Math.max(1, Math.ceil(bodiesOfKind.length / PAGE_SIZE));
  const shownBodyPage = Math.min(bodyPage, bodyPages - 1);
  const pageBodies = bodiesOfKind.slice(shownBodyPage * PAGE_SIZE, (shownBodyPage + 1) * PAGE_SIZE);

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
        <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
          {BODY_TABS.map((tab) => (
            <button
              key={tab.kind}
              data-testid={tab.testId}
              style={panelTabStyle(bodyTab === tab.kind)}
              onClick={() => { setBodyTab(tab.kind); setBodyPage(0); }}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </div>
        {pageBodies.length > 0 ? (
          <>
            <div style={{ display: "grid", gap: 8, gridTemplateColumns: bodyColumns(bodyTab), marginBottom: 2 }}>
              <span style={{ color: TEXT_GHOST, fontSize: "0.7rem" }}>{t("cc.col.id")}</span>
              {(bodyTab === "planet" || bodyTab === "base") && (
                <span style={{ color: TEXT_GHOST, fontSize: "0.7rem", textAlign: "right" }}>{t("cc.col.level")}</span>
              )}
              <span style={{ color: TEXT_GHOST, fontSize: "0.7rem", textAlign: "right" }}>{t("cc.col.probes")}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              {pageBodies.map((b) => (
                <button
                  key={b.id.toString()}
                  data-testid="focus-body-row"
                  onClick={() => focusAndMaybeClose(b.positionX, b.positionY)}
                  style={{
                    background: "none",
                    border: "none",
                    color: TEXT_COLOR,
                    cursor: "pointer",
                    display: "grid",
                    fontSize: "0.7rem",
                    gap: 8,
                    gridTemplateColumns: bodyColumns(bodyTab),
                    padding: "2px 0",
                    textAlign: "left",
                  }}
                >
                  <BodyIdCell
                    id={b.id}
                    name={bodyNameOf(conn, bodyTab === "blackHole" ? "blackhole" : bodyTab, b.id)}
                  />
                  {(bodyTab === "planet" || bodyTab === "base") && <span style={{ textAlign: "right" }}>{t("tech.level", b.level)}</span>}
                  <span style={{ textAlign: "right" }}>{fmt.n(b.probes)}</span>
                </button>
              ))}
            </div>
            <PanelPager page={shownBodyPage} totalPages={bodyPages} onPage={setBodyPage} />
          </>
        ) : (
          <PanelEmpty>{t("focus.bodies.empty")}</PanelEmpty>
        )}
      </PanelBox>

      <PanelBox>
        <SectionLabel>{t("focus.section.movements")}</SectionLabel>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
          {MOVEMENT_TABS.map((tab) => (
            <button
              key={tab.kind}
              data-testid={tab.testId}
              style={{ ...panelTabStyle(movementTab === tab.kind), flex: "1 0 auto" }}
              onClick={() => { setMovementTab(tab.kind); setMovementPage(0); }}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </div>
        {pageMovements.length > 0 ? (
          <>
            <div style={{ display: "grid", gap: 8, gridTemplateColumns: movementColumns, marginBottom: 2 }}>
              <span />
              <span style={{ color: TEXT_GHOST, fontSize: "0.7rem", textAlign: "right" }}>{t("cc.col.probes")}</span>
              <span style={{ color: TEXT_GHOST, fontSize: "0.7rem", textAlign: "right" }}>{t("focus.col.eta")}</span>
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
                      fontSize: "0.7rem",
                      gap: 8,
                      gridTemplateColumns: movementColumns,
                      padding: "2px 0",
                      textAlign: "left",
                    }}
                  >
                    <span style={{ background: color, borderRadius: "50%", height: 8, width: 8 }} />
                    <span style={{ textAlign: "right" }}>{fmt.n(m.probes)}</span>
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
