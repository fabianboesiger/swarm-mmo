import { useEffect, useMemo, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { CheckSquare, Crosshair, MinusSquare, MoreHorizontal, Square, Star } from "lucide-react";
import type { DbConnection } from "./generated";
import type { GameCanvasHandle } from "./GameCanvas";
import { bodyNameOf, namedBody } from "./bodyNames";
import { galaxyLocator, type FocusCandidate } from "./gameLogic";
import { hexOf } from "./identityHex";
import { bodyKindOf, canStar as kindCanStar, filterActive, filterBodies, hasLevel, NO_FILTER, offeredFilter, starredOfKind, type AutoFilter, type FocusFilter } from "./focusFilters";
import { reportOutcome } from "./reportOutcome";
import { useDbChange } from "./useDbChange";
import { sortMatches, type RowSort } from "./commandCenter";
import FocusTargets from "./FocusTargets";
import {
  BodyIdCell,
  PanelEmpty,
  PanelPager,
  SortHeader,
  panelButtonStyle,
  panelInputStyle,
} from "./PanelUI";
import { useT, useFmt } from "./i18n";
import { isTouchDevice } from "./useViewport";
import { FS, PANEL_INPUT_BORDER, TEXT_COLOR, TEXT_FAINT } from "./theme";

type FocusKind = FocusCandidate["kind"];
type FocusSortKey = "id" | "level" | "probes" | "distance";
type Row = FocusCandidate & { distance: number };

const PAGE_SIZE = 20;

/**
 * What the player was looking for, kept outside the component: the panel unmounts when it
 * closes, and it closes every time a body's actions or the send dial open from it. Module
 * state by design, written only by `FocusBodies`.
 */
const draft: { filter: FocusFilter; sort: RowSort<FocusSortKey> } = {
  filter: NO_FILTER,
  sort: { key: "probes", dir: "desc" },
};

/** The actions column's width: room for its three buttons, fixed so the header row (one
 *  button) and the body rows (three) line their columns up. They are separate grids, and an
 *  `auto` column sized each to its own content, which put the numbers under the wrong
 *  headings. */
const actionsWidth = () => (isTouchDevice() ? 3 * 44 + 2 * 4 : 3 * 30 + 2 * 4);
/** The number columns, narrower on a touchscreen, where the actions column takes three
 *  44 px buttons out of a phone's width and the id needs what is left. */
const columns = (kind: FocusKind) => {
  const [level, probes, dist] = isTouchDevice() ? ["2.25rem", "4rem", "2.25rem"] : ["3rem", "4.5rem", "3rem"];
  return hasLevel(kind)
    ? `minmax(0, 1fr) ${level} ${probes} ${dist} ${actionsWidth()}px`
    : `minmax(0, 1fr) ${probes} ${dist} ${actionsWidth()}px`;
};
/** The gap between columns, tighter on a touchscreen for the same reason. */
const columnGap = () => (isTouchDevice() ? 4 : 8);

/**
 * The Focus panel's list of one kind of body: filters, sortable columns, and per body the
 * three things a tap on the map does, by keyboard. Show on map moves the camera; Actions
 * opens the body's ring; Targets lists what it can send at, each with a Send button; the
 * Select toggle builds a selection for the toolbar and group sends.
 */
export default function FocusBodies({
  conn,
  myIdentity,
  kind,
  bodies,
  view,
  canvasRef,
  onShowOnMap,
  onLeave,
}: {
  conn: DbConnection;
  myIdentity: string;
  kind: FocusKind;
  /** Every owned body, of every kind. */
  bodies: readonly FocusCandidate[];
  /** Middle of the view in grid units, for the distance column. */
  view: { x: number; y: number };
  canvasRef: RefObject<GameCanvasHandle | null>;
  onShowOnMap: (x: number, y: number) => void;
  /** Close the panel, for an action that opens something over the map it sits on. */
  onLeave: () => void;
}) {
  const t = useT();
  const fmt = useFmt();
  const [chosen, setFilterState] = useState(draft.filter);
  // Open from the start when something is filtered, and from then on the player's to fold:
  // tied to the filter itself, it shut mid-edit whenever the last field was emptied.
  const [filtersOpen, setFiltersOpen] = useState(() => filterActive(draft.filter));
  const [sort, setSortState] = useState(draft.sort);
  const [page, setPage] = useState(0);
  const [targetsFor, setTargetsFor] = useState<bigint | null>(null);
  // Bumped after a Select toggle, which changes nothing the panel's data hooks watch.
  const [selectionVersion, setSelectionVersion] = useState(0);

  const setFilter = (next: FocusFilter) => { draft.filter = next; setFilterState(next); setPage(0); };
  const setSort = (key: FocusSortKey) => {
    const next: RowSort<FocusSortKey> =
      sort.key === key ? { key, dir: sort.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "id" || key === "distance" ? "asc" : "desc" };
    draft.sort = next;
    setSortState(next);
  };

  const ofKind = useMemo(() => bodies.filter((b) => b.kind === kind), [bodies, kind]);
  // Stars are watched here, at the default cadence, so a star shows as soon as the server
  // takes it rather than on the panel's slower one-second refresh.
  const starVersion = useDbChange([conn.db.body_star]);

  // What the filter reads beyond a row. The automation tables are small and already
  // cached, so they are read here rather than threaded through the canvas.
  const facts = useMemo(() => {
    const upgradeAuto = new Set<bigint>();
    for (const a of conn.db.upgrade_automation.iter()) upgradeAuto.add(a.planetId);
    const attackAuto = new Set<bigint>();
    if (kind === "planet") {
      for (const a of conn.db.attack_automation.iter()) if (hexOf(a.ownerId) === myIdentity) attackAuto.add(a.sourcePlanetId);
    } else if (kind === "sun") {
      for (const a of conn.db.sun_attack_automation.iter()) if (hexOf(a.ownerId) === myIdentity) attackAuto.add(a.sourceSunId);
    }
    const starred = starredOfKind(
      [...conn.db.body_star.iter()].filter((s) => hexOf(s.ownerId) === myIdentity).map((s) => s.target),
      bodyKindOf(kind),
    );
    const locate = galaxyLocator(conn.db.galaxy.iter());
    const galaxyOf = (b: FocusCandidate) => locate(b.positionX, b.positionY);
    return {
      upgradeAuto,
      attackAuto,
      starred,
      nameOf: (b: FocusCandidate) => bodyNameOf(conn, bodyKindOf(b.kind), b.id),
      galaxyOf,
      galaxyIds: [...new Set(ofKind.map(galaxyOf))].sort((a, b) => (a < b ? -1 : 1)),
    };
    // Re-read with the bodies, which change whenever any of the tables the panel watches do.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn, myIdentity, kind, ofKind, starVersion]);

  const filter = useMemo(() => offeredFilter(chosen, kind, facts.galaxyIds), [chosen, kind, facts]);
  const rows: Row[] = useMemo(() => {
    const kept = filterBodies(ofKind, filter, facts);
    return sortMatches(
      kept.map((b) => ({ ...b, distance: Math.hypot(b.positionX - view.x, b.positionY - view.y) })),
      sort,
    );
  }, [ofKind, filter, facts, view.x, view.y, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const shown = Math.min(page, pages - 1);
  const pageRows = useMemo(() => rows.slice(shown * PAGE_SIZE, (shown + 1) * PAGE_SIZE), [rows, shown]);

  const canOpenMenu = kind !== "comet";
  const canSend = kind === "planet" || kind === "sun";
  const canSelect = kind === "planet" || kind === "sun" || kind === "base";
  const canStar = kindCanStar(kind);
  const toggleStar = (id: bigint) => {
    const target = namedBody(bodyKindOf(kind), id);
    if (!target) return;
    void reportOutcome(conn.reducers.setBodyStarred({ target, starred: !facts.starred.has(id) }), {
      fail: t("fail.star"),
    });
  };

  // Which rows on this page are selected, and how many of all the filtered rows are. The
  // selection lives in the canvas's refs, which are read after render rather than during it.
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<bigint>>(new Set());
  const [selectedCount, setSelectedCount] = useState(0);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canSelect) return;
    const k = bodyKindOf(kind) as "planet" | "sun" | "base";
    setSelectedIds(new Set(pageRows.filter((b) => canvas.isSelected(k, b.id)).map((b) => b.id)));
    setSelectedCount(rows.reduce((n, b) => (canvas.isSelected(k, b.id) ? n + 1 : n), 0));
  }, [canvasRef, canSelect, kind, rows, pageRows, selectionVersion]);
  const allSelected = rows.length > 0 && selectedCount === rows.length;
  const someSelected = selectedCount > 0 && !allSelected;
  const SelectAllIcon = allSelected ? CheckSquare : someSelected ? MinusSquare : Square;

  const autoOptions: { value: AutoFilter; label: string }[] =
    kind === "planet"
      ? [
          { value: "any", label: t("focus.auto.any") },
          { value: "upgradeOn", label: t("focus.auto.upgradeOn") },
          { value: "upgradeOff", label: t("focus.auto.upgradeOff") },
          { value: "attackOn", label: t("focus.auto.attackOn") },
          { value: "attackOff", label: t("focus.auto.attackOff") },
        ]
      : kind === "sun"
        ? [
            { value: "any", label: t("focus.auto.any") },
            { value: "attackOn", label: t("focus.auto.relayOn") },
            { value: "attackOff", label: t("focus.auto.relayOff") },
          ]
        : [];

  const num = (v: string): number | null => (v.trim() === "" || Number.isNaN(Number(v)) ? null : Number(v));
  const label = (text: string, control: ReactNode) => (
    <label style={{ display: "flex", flexDirection: "column", gap: 2, color: TEXT_FAINT, fontSize: FS.xs, minWidth: 0 }}>
      {text}
      {control}
    </label>
  );
  const inputStyle = { ...panelInputStyle, width: "100%" };

  const kindNoun = (n: number) =>
    t(kind === "planet" ? "noun.planet" : kind === "sun" ? "noun.sun" : kind === "blackHole" ? "noun.blackhole" : kind === "base" ? "noun.base" : "noun.comet", n);

  const describe = (b: Row): string => {
    const name = facts.nameOf(b);
    const parts = [name ? `${kindNoun(1)} #${b.id} ${name}` : `${kindNoun(1)} #${b.id}`];
    if (hasLevel(kind)) parts.push(t("tech.level", b.level));
    parts.push(t("focus.target.garrison", b.probes));
    if (facts.starred.has(b.id)) parts.push(t("focus.starred"));
    if (facts.upgradeAuto.has(b.id)) parts.push(t("focus.auto.upgradeOn"));
    if (facts.attackAuto.has(b.id)) parts.push(t(kind === "sun" ? "focus.auto.relayOn" : "focus.auto.attackOn"));
    return parts.join(", ");
  };

  return (
    <>
      <details data-testid="focus-filters" open={filtersOpen} onToggle={(e) => setFiltersOpen(e.currentTarget.open)} style={{ marginBottom: 8 }}>
        <summary style={{ color: TEXT_COLOR, fontSize: FS.xs, cursor: "pointer" }}>
          {filterActive(filter) ? t("focus.filters.active") : t("focus.filters")}
        </summary>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 6 }}>
          {label(t("focus.filter.search"), (
            <input
              data-testid="focus-filter-search"
              value={filter.search}
              onChange={(e) => setFilter({ ...chosen, search: e.target.value })}
              style={inputStyle}
            />
          ))}
          {label(t("focus.filter.minProbes"), (
            <input
              data-testid="focus-filter-min-probes"
              type="number"
              inputMode="numeric"
              min={0}
              value={filter.minProbes ?? ""}
              onChange={(e) => setFilter({ ...chosen, minProbes: num(e.target.value) })}
              style={inputStyle}
            />
          ))}
          {hasLevel(kind) && label(t("focus.filter.minLevel"), (
            <input
              data-testid="focus-filter-min-level"
              type="number"
              inputMode="numeric"
              min={1}
              value={filter.minLevel ?? ""}
              onChange={(e) => setFilter({ ...chosen, minLevel: num(e.target.value) })}
              style={inputStyle}
            />
          ))}
          {hasLevel(kind) && label(t("focus.filter.maxLevel"), (
            <input
              data-testid="focus-filter-max-level"
              type="number"
              inputMode="numeric"
              min={1}
              value={filter.maxLevel ?? ""}
              onChange={(e) => setFilter({ ...chosen, maxLevel: num(e.target.value) })}
              style={inputStyle}
            />
          ))}
          {facts.galaxyIds.length > 1 && label(t("focus.filter.galaxy"), (
            <select
              value={filter.galaxy?.toString() ?? ""}
              onChange={(e) => setFilter({ ...chosen, galaxy: e.target.value === "" ? null : BigInt(e.target.value) })}
              style={inputStyle}
            >
              <option value="">{t("focus.filter.galaxyAny")}</option>
              {facts.galaxyIds.map((g) => (
                <option key={g.toString()} value={g.toString()}>{t("focus.filter.galaxyN", g.toString())}</option>
              ))}
            </select>
          ))}
          {canStar && (
            <label style={{ display: "flex", alignItems: "center", gap: 6, color: TEXT_COLOR, fontSize: FS.xs, gridColumn: "1 / -1" }}>
              <input
                type="checkbox"
                data-testid="focus-filter-starred"
                checked={filter.starred}
                onChange={(e) => setFilter({ ...chosen, starred: e.target.checked })}
              />
              {t("focus.filter.starred")}
            </label>
          )}
          {autoOptions.length > 0 && label(t("focus.filter.auto"), (
            <select
              value={filter.auto}
              onChange={(e) => setFilter({ ...chosen, auto: e.target.value as AutoFilter })}
              style={inputStyle}
            >
              {autoOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          ))}
        </div>
        {filterActive(filter) && (
          <button onClick={() => setFilter(NO_FILTER)} style={{ ...panelButtonStyle({ size: "sm" }), marginTop: 6 }}>
            {t("focus.filter.clear")}
          </button>
        )}
      </details>

      {/* The result count, read out as the filters change. */}
      <div role="status" data-testid="focus-count" style={{ color: TEXT_FAINT, fontSize: FS.xs, marginBottom: 4 }}>
        {t("focus.count", fmt.n(rows.length), fmt.n(ofKind.length), kindNoun(ofKind.length))}
      </div>

      {pageRows.length > 0 ? (
        <>
          <div style={{ display: "grid", gap: columnGap(), gridTemplateColumns: columns(kind), marginBottom: 2 }}>
            <SortHeader column="id" label={t("cc.col.id")} name={t("cc.sortBy", t("cc.col.id"))} sort={sort} onSort={setSort} align="left" testId="focus-sort-id" />
            {hasLevel(kind) && (
              <SortHeader column="level" label={t("cc.col.level")} name={t("cc.sortBy", t("cc.col.level"))} sort={sort} onSort={setSort} align="right" testId="focus-sort-level" />
            )}
            <SortHeader column="probes" label={t("cc.col.probes")} name={t("cc.sortBy", t("cc.col.probes"))} sort={sort} onSort={setSort} align="right" testId="focus-sort-probes" />
            <SortHeader column="distance" label={t("focus.col.distance")} name={t("cc.sortBy", t("focus.col.distance"))} sort={sort} onSort={setSort} align="right" testId="focus-sort-distance" />
            {canSelect ? (
              <span style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  data-testid="focus-select-all"
                  aria-label={t(allSelected ? "focus.deselectAll" : "focus.selectAll", fmt.n(rows.length), kindNoun(rows.length))}
                  aria-pressed={allSelected ? true : someSelected ? "mixed" : false}
                  title={t(allSelected ? "focus.deselectAll" : "focus.selectAll", fmt.n(rows.length), kindNoun(rows.length))}
                  onClick={() => {
                    canvasRef.current?.setSelected(bodyKindOf(kind) as "planet" | "sun" | "base", rows.map((b) => b.id), !allSelected);
                    setSelectionVersion((n) => n + 1);
                  }}
                  style={iconButtonStyle}
                >
                  <SelectAllIcon size={14} aria-hidden="true" />
                </button>
              </span>
            ) : <span />}
          </div>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 2 }}>
            {pageRows.map((b) => {
              const text = describe(b);
              const bodyKind = bodyKindOf(kind);
              const selected = selectedIds.has(b.id);
              const expanded = targetsFor === b.id;
              const starred = facts.starred.has(b.id);
              return (
                <li key={b.id.toString()}>
                  <div style={{ display: "grid", gap: columnGap(), gridTemplateColumns: columns(kind), alignItems: "center", color: TEXT_COLOR }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 4, minWidth: 0 }}>
                      {canStar && (
                        <button
                          data-testid="focus-body-star"
                          aria-label={t(starred ? "focus.unstarBody" : "focus.starBody", text)}
                          aria-pressed={starred}
                          title={t(starred ? "focus.unstar" : "focus.star")}
                          onClick={() => toggleStar(b.id)}
                          style={{ ...iconButtonStyle, border: "none", flexShrink: 0 }}
                        >
                          <Star size={14} aria-hidden="true" fill={starred ? "currentColor" : "none"} />
                        </button>
                      )}
                      <button
                        data-testid="focus-body-row"
                        aria-label={t("focus.showOnMap", text)}
                        onClick={() => onShowOnMap(b.positionX, b.positionY)}
                        style={{ background: "none", border: "none", color: TEXT_COLOR, cursor: "pointer", fontSize: FS.xs, padding: "2px 0", textAlign: "left", minWidth: 0 }}
                      >
                        <BodyIdCell id={b.id} name={facts.nameOf(b)} />
                      </button>
                    </span>
                    {hasLevel(kind) && <span aria-hidden="true" style={{ fontSize: FS.xs, textAlign: "right" }}>{t("tech.level", b.level)}</span>}
                    <span aria-hidden="true" style={{ fontSize: FS.xs, textAlign: "right" }}>{fmt.compact(b.probes)}</span>
                    <span aria-hidden="true" style={{ fontSize: FS.xs, textAlign: "right", color: TEXT_FAINT }}>{fmt.n(Math.round(b.distance))}</span>
                    <span style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                      {canOpenMenu && (
                        <button
                          data-testid="focus-body-actions"
                          aria-label={t("focus.actionsFor", text)}
                          title={t("focus.actions")}
                          onClick={() => {
                            if (canvasRef.current?.openBodyMenu(bodyKind, b.id)) onLeave();
                          }}
                          style={iconButtonStyle}
                        >
                          <MoreHorizontal size={14} aria-hidden="true" />
                        </button>
                      )}
                      {canSend && (
                        <button
                          data-testid="focus-body-targets"
                          aria-label={t("focus.targetsFor", text)}
                          aria-expanded={expanded}
                          title={t("focus.targets")}
                          onClick={() => setTargetsFor(expanded ? null : b.id)}
                          style={iconButtonStyle}
                        >
                          <Crosshair size={14} aria-hidden="true" />
                        </button>
                      )}
                      {canSelect && (
                        <button
                          data-testid="focus-body-select"
                          aria-label={t("focus.selectBody", text)}
                          aria-pressed={selected}
                          title={t(selected ? "radial.selected" : "radial.select")}
                          onClick={() => {
                            canvasRef.current?.toggleSelected(bodyKind as "planet" | "sun" | "base", b.id);
                            setSelectionVersion((n) => n + 1);
                          }}
                          style={iconButtonStyle}
                        >
                          {selected ? <CheckSquare size={14} aria-hidden="true" /> : <Square size={14} aria-hidden="true" />}
                        </button>
                      )}
                    </span>
                  </div>
                  {expanded && canSend && (
                    <FocusTargets
                      conn={conn}
                      myIdentity={myIdentity}
                      source={{ kind: kind as "planet" | "sun", id: b.id, x: b.positionX, y: b.positionY }}
                      canvasRef={canvasRef}
                      onSend={onLeave}
                    />
                  )}
                </li>
              );
            })}
          </ul>
          <PanelPager page={shown} totalPages={pages} onPage={setPage} />
        </>
      ) : (
        <PanelEmpty>{filterActive(filter) ? t("focus.bodies.noMatch") : t("focus.bodies.empty")}</PanelEmpty>
      )}
    </>
  );
}

const iconButtonStyle: CSSProperties = {
  background: "none",
  border: `1px solid ${PANEL_INPUT_BORDER}`,
  borderRadius: 4,
  color: TEXT_COLOR,
  cursor: "pointer",
  lineHeight: 0,
  padding: 4,
};
