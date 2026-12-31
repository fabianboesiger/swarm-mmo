import { useEffect, useMemo, useState, type RefObject } from "react";
import { Crosshair, Plus, Trash2, X } from "lucide-react";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import { reportOutcome } from "./reportOutcome";
import { showToast } from "./toast";
import { cssVar } from "./palette";
import { useViewport } from "./useViewport";
import ConfirmDialog from "./ConfirmDialog";
import { useDbChange } from "./useDbChange";
import { bodyNameOf } from "./bodyNames";
import { setCommandCenterSubscription } from "./db";
import {
  COMMAND_CENTER_COST_CREDITS,
  COMMAND_CENTER_PERIOD_DAYS,
  COMMAND_CENTER_DAY_COST_CREDITS,
  COMMAND_CENTER_DAY_PERIOD_DAYS,
  FEATURE_COMMAND_CENTER,
} from "./constants";
import {
  MeterBar,
  PanelBox,
  PanelPager,
  SectionLabel,
  panelButtonStyle,
  panelInputStyle,
  TabList,
  SortHeader,
  PanelNote,
  TONE_DANGER,
  TONE_WARN,
  BodyIdCell,
} from "./PanelUI";
import type { GameCanvasHandle } from "./GameCanvas";
import { collectBodies } from "./commandCenterFacts";
import { napBlocks, bodyOwnerHex } from "./nap";
import { findPlayerByHex, findPlayerPrivateByHex, nearestGalaxyId } from "./dbHelpers";
import { hexOf } from "./identityHex";
import { serverNow } from "./serverClock";
import {
  CPU_HOSTILE_TARGET_COST,
  CPU_MAX,
  MAX_PRESETS,
  MAX_PRESET_NAME,
  SUBJECTS,
  actionCpuCost,
  actionsFor,
  DEFAULT_MATCH_SORT,
  computeCpu,
  partialFit,
  BOOST_CPU_REGEN,
  boostActive,
  boostSpec,
  cpuRegenPerMin,
  cpuWaitMs,
  decode,
  emptyQuery,
  encode,
  factNeeds,
  actionLabelKey,
  actionOperandKey,
  actionUnitKey,
  commandProblemText,
  filterLabel,
  filterOperandKey,
  filterUnitKey,
  filtersFor,
  getAction,
  getFilter,
  PREVIEW_SCAN_LIMIT,
  retargetQuery,
  subjectLabelKey,
  sortMatches,
  tally as runTally,
  targetPlayerFor,
  validate,
  type MatchSort,
  type MatchSortKey,
  type Query,
  type Subject,
  type Tally,
  SCHEDULE_MAX_MINUTES,
  SCHEDULE_MIN_MINUTES,
  SCHEDULE_STATUS_BUSY,
  SCHEDULE_STATUS_INVALID,
  SCHEDULE_STATUS_NO_CPU,
  SCHEDULE_STATUS_PARTIAL,
  SCHEDULE_STATUS_RAN,
  SCHEDULE_STATUS_RENT_LAPSED,
  scheduleIntervalValid,
  WATCH_CPU_COST,
  watchQuietUntil,
  SCHEDULE_STATUS_NO_TARGET,
  TRIGGERS,
  queryNeedsTrigger,
} from "./commandCenter";
import { hasKey, useT, useFmt } from "./i18n";
import type { Key } from "./i18n";
import { ACCENT, FS, INFO, TEXT_COLOR, TEXT_DIM, TEXT_FAINT, TEXT_GHOST } from "./theme";

// The match list pages rather than truncating: before it did, a query over a large empire
// hid every match past the hundredth. 20 to a page, the same as the leaderboard.
const MATCH_PAGE_SIZE = 20;
// How often the panel re-reads the wall clock: often enough that probe counts and
// "days left" stay honest, rarely enough to be free.
const CLOCK_INTERVAL_MS = 30_000;
// The CPU bar needs its own, faster clock. The pool gains a point every 1.2 s and the
// number it is charged against decides whether Apply is on, so the 30 s clock would leave
// the bar looking stuck and Apply greyed out for half a minute after the pool caught up.
// A schedule's "next in m:ss" countdown reads this clock too, for the same reason.
const CPU_CLOCK_INTERVAL_MS = 1_000;
// How often a change to the watched tables rebuilds the matches. While the panel is open the
// client holds the player's whole empire, and every rebuild walks all of it (about 30 ms at
// 80k planets); with automations writing planet rows constantly, useDbChange's 200 ms
// default meant five of those a second. Once a second is what the Focus panel uses too.
const DATA_INTERVAL_MS = 1_000;
// Settle time before a `serverPreview` action asks the server to count. Long enough
// that dragging the percentage input is one call rather than one per keystroke.
const PREVIEW_DEBOUNCE_MS = 300;

/**
 * Per `FilterDef.fromMap` kind: how many leading operands the map fills, what the
 * "take it from the view" button says, and how the filled values read back.
 */
const FROM_MAP = {
  point: { fills: 2, viewLabelKey: "cc.viewCentre", readoutKey: "cc.readout.point" },
  galaxy: { fills: 1, viewLabelKey: "cc.galaxyInView", readoutKey: "cc.readout.galaxy" },
} as const;

/** The counts the footer shows, from either the local evaluator or the server. */
interface PreviewCounts extends Tally {
  /** Server-only: the walk hit its scan limit, so these are a lower bound. */
  truncated?: boolean;
}

/**
 * The query being built, kept outside the component. The panel unmounts when it closes,
 * and on a phone it has to close for the player to pick bodies on the map for "Use map
 * selection" or a "from selection" filter; with the query in component state that flow
 * could not be finished. Module state by design, written only by the panel's own effect.
 */
const ccDraft: { query: Query | null; allowPartial: boolean; presetName: string } = {
  query: null,
  allowPartial: false,
  presetName: "",
};

interface PendingApply {
  /** Names the step being confirmed: the action, the rent plan, the preset. */
  title: string;
  detail: string;
  confirmLabel?: string;
  run: () => void;
}

/** One column header in the match list. Carries the arrow on the column the list is
 *  ordered by, and nothing on the others. */
function MatchHeader(props: {
  column: MatchSortKey;
  label: string;
  sort: MatchSort;
  onSort: (key: MatchSortKey) => void;
  align: "left" | "right";
}) {
  const t = useT();
  return <SortHeader {...props} name={t("cc.sortBy", props.label)} testId={`cc-sort-${props.column}`} />;
}

/** One saved query as the panel lists it, with its schedule as the server last wrote it. */
interface PresetRow {
  id: bigint;
  name: string;
  query: Query;
  schedulable: boolean;
  /** Zero when not scheduled. */
  intervalMinutes: number;
  nextRunMs: number;
  lastRunMs: number;
  lastRunStatus: number;
  lastRunChanged: number;
  /** Runs on what the pool covers instead of refusing, on Apply and on every fire. */
  allowPartial: boolean;
  /** A watch: runs only on its schedule, and reports matches rather than changes. */
  watch: boolean;
  /** Millis of the watch's last alert; zero before the first. */
  watchLastAlertMs: number;
  /** A watch's alert also sends an email. */
  watchEmail: boolean;
  /** The event the preset runs on, or 0 for none. */
  triggerKind: number;
  /** Millis until which the trigger ignores its events; 0 before its first fire. */
  triggerQuietUntilMs: number;
  /** The query uses a filter or action only a trigger can run. */
  needsTrigger: boolean;
}

export default function CommandCenterPanel({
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
  const version = useDbChange([
    conn.db.planet,
    conn.db.sun2,
    conn.db.black_hole,
    conn.db.swarm,
    conn.db.sun_swarm2,
    conn.db.upgrade_automation,
    conn.db.clan_nap,
    conn.db.clan_nap_hold,
    conn.db.clan_member2,
    conn.db.attack_automation,
    conn.db.sun_attack_automation,
    conn.db.feature_subscription,
    conn.db.player_boost,
    conn.db.command_preset,
    conn.db.player,
    conn.db.player_private,
    conn.db.body_name,
  ], DATA_INTERVAL_MS);

  // Started from, and written back to, the draft that outlives the panel (see `ccDraft`),
  // so closing it to pick bodies on the map does not throw the query away.
  const [query, setQuery] = useState<Query>(() => ccDraft.query ?? emptyQuery("planet"));
  // Beside the query rather than inside it, the way the wire carries it: `CommandRequest`
  // is a stored column and cannot gain a field. Saved with a preset and restored on load.
  const [allowPartial, setAllowPartial] = useState(() => ccDraft.allowPartial);
  const [presetName, setPresetName] = useState(() => ccDraft.presetName);
  useEffect(() => {
    ccDraft.query = query;
    ccDraft.allowPartial = allowPartial;
    ccDraft.presetName = presetName;
  }, [query, allowPartial, presetName]);
  const [addingFilter, setAddingFilter] = useState(false);
  const [pending, setPending] = useState<PendingApply | null>(null);
  /** A `run_command` call is in flight. */
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // The panel keeps its own clock. Two things need one and neither can read it
  // during render: probe counts are extrapolated from the last materialized tick,
  // and a lapsed subscription writes nothing to the database, so no table change
  // would ever re-render the panel to re-lock it.
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setNow(serverNow()), CLOCK_INTERVAL_MS);
    return () => clearInterval(t);
  }, [open]);

  // The CPU pool is stored as a value and the tick it was stamped at, so like probes it is
  // extrapolated rather than ticked. It moves every 1.2 s, hence its own clock.
  const [cpuNow, setCpuNow] = useState(() => serverNow());
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setCpuNow(serverNow()), CPU_CLOCK_INTERVAL_MS);
    return () => clearInterval(t);
  }, [open]);

  const player = findPlayerByHex(conn, myIdentity);
  const priv = findPlayerPrivateByHex(conn, myIdentity);
  let subscription;
  for (const s of conn.db.feature_subscription.iter()) {
    if (hexOf(s.playerId) === myIdentity && s.featureId === FEATURE_COMMAND_CENTER) { subscription = s; break; }
  }

  const verified = player?.verified ?? false;
  const credits = Number(priv?.credits ?? 0n);
  const expiresAtMs = subscription ? Number(subscription.expiresAt.toMillis()) : 0;
  const msLeft = Math.max(0, expiresAtMs - now);
  const active = verified && msLeft > 0;
  const daysLeft = msLeft > 0 ? Math.max(1, Math.round(msLeft / 86_400_000)) : 0;

  // The pool a command spends. Read off the owner-only row and extrapolated the same way
  // the server materializes it, so the number beside Apply is the number `run_command`
  // will charge against.
  let boostRow;
  for (const b of conn.db.player_boost.iter()) {
    if (hexOf(b.playerId) === myIdentity && b.kind === BOOST_CPU_REGEN) { boostRow = b; break; }
  }
  // Zero when there has never been a boost; a past value is one that has ended.
  const boostExpiresMs = boostRow ? Number(boostRow.expiresMs) : 0;
  const cpuBoost = boostSpec(BOOST_CPU_REGEN);
  const cpu = computeCpu(priv?.cpu ?? 0, Number(priv?.cpuTickMs ?? 0n), cpuNow, boostExpiresMs);

  // Hold the owner-scoped subscription while the panel is open, rented or not. The panel
  // is explorable without the rent, and a locked player reading "0 matched" for their whole
  // empire would be worse than not showing them the panel at all.
  const needsAllSuns = query.subject === "blackhole";
  // `conn` re-arms it after a reconnect, which resets every slot while the panel stays open.
  useEffect(() => {
    setCommandCenterSubscription(open, needsAllSuns);
    return () => setCommandCenterSubscription(false);
  }, [open, needsAllSuns, conn]);

  const needs = useMemo(() => factNeeds(query), [query]);
  // The galaxy the map-picked target sits in, so each body can price the border toll
  // against its own. Mirrors `PickedTarget.galaxy_id` server-side; null when the action
  // needs no picked target, or the target has since vanished.
  const pickedGalaxyId = useMemo(() => {
    void version;
    if (query.targetId === 0n) return null;
    const body = query.targetIsSun
      ? conn.db.sun2.sun_id.find(query.targetId)
      : conn.db.planet.planetId.find(query.targetId);
    return body?.galaxyId ?? null;
  }, [conn, query.targetId, query.targetIsSun, version]);
  const bodies = useMemo(() => {
    // The SpacetimeDB cache is mutated in place, so no other dependency here would
    // ever tell the memo that the rows moved. `version` is what does: useDbChange
    // bumps it whenever a watched table changes.
    void version;
    return open ? collectBodies(conn, myIdentity, query, needs, now, pickedGalaxyId) : [];
  }, [conn, myIdentity, query, needs, open, now, version, pickedGalaxyId]);

  // Everyone a player-targeting action can aim at. Every live player is already
  // subscribed globally, so this needs no subscription of its own. Yourself excluded:
  // a planet cannot attack itself, and the server skips the source body anyway.
  const targetablePlayers = useMemo(() => {
    void version;
    const out: { hex: string; username: string }[] = [];
    for (const p of conn.db.player.iter()) {
      const hex = hexOf(p.identity);
      if (hex === myIdentity) continue;
      out.push({ hex, username: p.username });
    }
    // Unnamed players sort first, under one shared "Guest" label.
    return out.sort((a, b) => a.username.localeCompare(b.username));
  }, [conn, myIdentity, version]);

  // A relay could once name a comet, which the server then refused on every body in the
  // empire. Comets are their own table now, so a planet-target query cannot name one.
  const error = validate(query);
  const { tally: localTally, matches } = useMemo(
    () => (error ? { tally: { matched: 0, changed: 0, skipped: 0, cpu: 0, firstCost: 0 }, matches: [] } : runTally(query, bodies)),
    [query, bodies, error]
  );

  const t = useT();
  const fmt = useFmt();
  const { phone } = useViewport();
  /** The subject as a countable noun, so "1 planet" and "2 planets" both read right. */
  const subjectNoun = (count: number) =>
    (t as (key: Key, n: number) => string)(`noun.${query.subject}` as Key, count);
  const action = getAction(query.action);

  // ── Server-counted preview ──
  //
  // The local evaluator cannot judge an action that resolves an unclaimed target:
  // the client only subscribes to its own bodies. For those, ask the server what it
  // would do. The local tally stays on screen until the answer lands, and takes over
  // again if the call fails, so the panel is never blank.
  // Also asked when the local estimate would leave nothing to do. This side's floors are
  // priced from a subscription-limited view: a planet beside an ALLIED sun the client has
  // not subscribed to reads as not-near, so its Conversion discount is missed and its
  // floor comes out too high. Without this the panel would dead-button Apply on a batch
  // the server would happily run. Asking in exactly that case makes any client/server
  // floor disagreement cost a round trip rather than the whole command.
  const localTallyIsEmpty = localTally.matched > 0 && localTally.changed === 0;
  const wantsServerCount = !error && ((action?.serverPreview ?? false) || localTallyIsEmpty);
  // The answer is stored with the query it answers rather than being cleared when the
  // query changes, so a stale result is ignored by comparison instead of by a
  // setState during render.
  const queryKey = useMemo(
    () => JSON.stringify(query, (_k, v) => (typeof v === "bigint" ? v.toString() : v)),
    [query]
  );
  const [preview, setPreview] = useState<{ key: string; counts: PreviewCounts | null } | null>(null);

  // ── The match list's order and page ──
  //
  // `tally` hands the matches back in the order the bodies arrived, which is the client
  // cache's iteration order: arbitrary, and it reshuffles as the cache is written. The list
  // picks its own order instead, and pages over it.
  const [sort, setSort] = useState<MatchSort>(DEFAULT_MATCH_SORT);
  // The page is stored with the query it belongs to, the same way `preview` is above: a
  // different query is a different result set, so it opens at the first page rather than
  // wherever the last one was being read. Comparison rather than an effect, so no render
  // is spent resetting it.
  const [matchPage, setMatchPage] = useState({ key: queryKey, page: 0 });
  const openPage = matchPage.key === queryKey ? matchPage.page : 0;
  const goToPage = (page: number) => setMatchPage({ key: queryKey, page });
  // Suns and black holes have no level, so that column is neither shown nor sorted by for
  // them; planets and bases both have one. Derived rather than written back into state, so
  // switching the subject to suns and back returns the list to the order the player chose.
  const showLevelColumn = query.subject === "planet" || query.subject === "base";
  // Fixed widths rather than `auto`: the header and the rows are separate grids, so a
  // content-sized column would be as wide as its own longest cell and the two would not
  // line up. The id column takes the slack.
  const matchColumns = showLevelColumn ? "1fr 3.5rem 5.5rem" : "1fr 5.5rem";
  const effectiveSort = !showLevelColumn && sort.key === "level" ? DEFAULT_MATCH_SORT : sort;
  // Sorted before the page is cut, so page one holds the top of every match rather than the
  // top of an arbitrary slice.
  const sortedMatches = useMemo(() => sortMatches(matches, effectiveSort), [matches, effectiveSort]);
  const matchPages = Math.max(1, Math.ceil(sortedMatches.length / MATCH_PAGE_SIZE));
  // Absorbs a list shrinking underneath the player, as live probe counts move a body out of
  // the filter while a later page is open.
  const shownPage = Math.min(openPage, matchPages - 1);
  const pageMatches = sortedMatches.slice(shownPage * MATCH_PAGE_SIZE, (shownPage + 1) * MATCH_PAGE_SIZE);

  function sortMatchesBy(key: MatchSortKey) {
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
        : // A fresh column opens the way it is most useful to read: biggest garrison and
          // highest level first, but ids counting up.
          { key, dir: key === "id" ? "asc" : "desc" }
    );
    // A reordered list is read from the top.
    goToPage(0);
  }

  useEffect(() => {
    if (!open || !wantsServerCount) return;
    let live = true;
    const timer = setTimeout(() => {
      conn.procedures
        .previewCommand({ req: encode(query), targetPlayerHex: targetPlayerFor(query) })
        .then((p) => {
          if (!live) return;
          setPreview({
            key: queryKey,
            counts: {
              matched: p.matched,
              changed: p.changed,
              skipped: p.skipped,
              truncated: p.truncated,
              cpu: p.cpu,
              firstCost: p.firstCost,
            },
          });
        })
        .catch(() => {
          // A null count falls back to the local estimate rather than blocking Apply
          // on a transport failure. The server re-checks everything on Apply anyway.
          if (live) setPreview({ key: queryKey, counts: null });
        });
    }, PREVIEW_DEBOUNCE_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [conn, query, queryKey, open, wantsServerCount]);

  const answered = preview?.key === queryKey ? preview : null;
  const serverTally = answered?.counts ?? null;
  // Still waiting, whether in the debounce or in flight.
  const counting = wantsServerCount && answered === null;

  // What the footer reads and what Apply is gated on: one value, so the button can
  // never disagree with the number next to it.
  // A picked body or named player a pact covers takes nothing, whatever the local floors say.
  const pactBlocked = (!!action?.target && query.targetId !== 0n
      && napBlocks(conn, myIdentity, bodyOwnerHex(conn, query.targetIsSun ? "sun" : "planet", query.targetId), now))
    || (targetPlayerFor(query) !== "" && napBlocks(conn, myIdentity, targetPlayerFor(query), now));
  const counted = serverTally ?? localTally;
  const tally: PreviewCounts = pactBlocked
    ? { ...counted, changed: 0, skipped: 0, cpu: 0, firstCost: 0, costs: [] }
    : counted;
  const availableFilters = filtersFor(query.subject).filter(
    (f) => !query.filters.some((a) => a.id === f.id)
  );

  function setSubject(subject: Subject) {
    setQuery((q) => retargetQuery(q, subject));
    setNotice(null);
  }

  /**
   * The leading operands of a `fromMap` filter, read off the map. A point takes the
   * position; a galaxy takes the selected body's own galaxy, or the one nearest the
   * middle of the view when there is no selection to ask.
   *
   * Null when the selection was asked for and the map does not hold exactly one body,
   * which is the only failure a player can walk into.
   */
  function mapValues(kind: "point" | "galaxy", from: "selection" | "view"): number[] | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const picked = from === "selection" ? canvas.getPickedBody() : null;
    if (from === "selection" && !picked) return null;
    const at = picked ?? canvas.getViewCenter();
    if (kind === "point") return [at.x, at.y];
    if (picked) {
      const body = picked.isSun
        ? conn.db.sun2.sun_id.find(picked.id)
        : conn.db.planet.planetId.find(picked.id);
      return body ? [Number(body.galaxyId)] : null;
    }
    const galaxyId = nearestGalaxyId(conn, at.x, at.y);
    return galaxyId === null ? null : [Number(galaxyId)];
  }

  function addFilter(id: string) {
    const def = getFilter(id);
    if (!def) return;
    const values = def.operands.map((o) => o.default);
    if (def.fromMap) {
      // Land on somewhere the player is actually looking. The bare defaults are (0, 0)
      // and galaxy 0: the middle of the first galaxy ever created, and an id no galaxy
      // has. A freshly added filter would otherwise match nothing at all.
      const leading = mapValues(def.fromMap, "selection") ?? mapValues(def.fromMap, "view");
      leading?.forEach((v, i) => (values[i] = v));
    }
    setQuery((q) => ({ ...q, filters: [...q.filters, { id, values }] }));
    setAddingFilter(false);
  }

  function placeFilter(id: string, kind: "point" | "galaxy", from: "selection" | "view") {
    const leading = mapValues(kind, from);
    if (!leading) {
      setNotice(t("cc.pickOneBody"));
      return;
    }
    setNotice(null);
    setQuery((q) => ({
      ...q,
      filters: q.filters.map((f) =>
        f.id === id
          ? { ...f, values: f.values.map((v, i) => (i < leading.length ? leading[i] : v)) }
          : f
      ),
    }));
  }

  function removeFilter(id: string) {
    setQuery((q) => ({
      ...q,
      // Dropping a filter that others depend on takes them with it, rather than
      // leaving the query in a state the panel would then refuse to run.
      filters: q.filters.filter((f) => f.id !== id && getFilter(f.id)?.requires !== id),
    }));
  }

  function setFilterValue(id: string, index: number, value: number) {
    setQuery((q) => ({
      ...q,
      filters: q.filters.map((f) =>
        f.id === id ? { ...f, values: f.values.map((v, i) => (i === index ? value : v)) } : f
      ),
    }));
  }

  function pickTargetFromMap() {
    const picked = canvasRef.current?.getPickedBody();
    if (!picked) {
      setNotice(t("cc.pickOneBody"));
      return;
    }
    setNotice(null);
    setQuery((q) => ({ ...q, targetId: picked.id, targetIsSun: picked.isSun }));
  }

  function selectMatchesOnMap() {
    if (query.subject === "blackhole") {
      // Black holes are not part of the map's selection model; focus the first
      // match instead, which is the useful thing to do with one. The list's own order,
      // so this is the row the player can see at the top of it.
      const first = sortedMatches[0];
      if (first) canvasRef.current?.focusPlanet(first.x, first.y);
      if (phone) onClose();
      return;
    }
    canvasRef.current?.selectBodies(query.subject, matches.map((m) => m.id));
    const selected = t("cc.selectedOnMap", String(matches.length), subjectNoun(matches.length));
    // On a phone the panel covers the whole map it just selected on, so it gets out of the
    // way, and the confirmation moves to the toast that stays visible.
    if (phone) {
      showToast(selected);
      onClose();
    } else {
      setNotice(selected);
    }
  }

  // ── Presets ──
  //
  // Rows that this build cannot decode are left out rather than listed: a preset saved by
  // a newer client would otherwise load as a query missing whichever half is unknown here.
  const presets = useMemo(() => {
    void version;
    const out: PresetRow[] = [];
    for (const p of conn.db.command_preset.iter()) {
      if (hexOf(p.ownerId) !== myIdentity) continue;
      const q = decode(p.request, hexOf(p.targetPlayer));
      if (!q) continue;
      out.push({
        id: p.presetId,
        name: p.name,
        query: q,
        // A browser-only action has nothing for the server to run on a timer.
        schedulable: !getAction(q.action)?.clientOnly,
        intervalMinutes: p.intervalMinutes,
        nextRunMs: Number(p.nextRunMs),
        lastRunMs: Number(p.lastRunMs),
        lastRunStatus: p.lastRunStatus,
        lastRunChanged: p.lastRunChanged,
        allowPartial: p.allowPartial,
        watch: !!getAction(q.action)?.scheduleOnly,
        watchLastAlertMs: Number(p.watchLastAlertMs),
        watchEmail: p.watchEmail,
        triggerKind: p.triggerKind,
        triggerQuietUntilMs: Number(p.triggerQuietUntilMs),
        needsTrigger: queryNeedsTrigger(q),
      });
    }
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }, [conn, myIdentity, version]);

  // ── Schedules ──
  //
  // The minutes typed per preset before Schedule is pressed. Keyed by preset id so a
  // half-typed value on one row survives another row updating.
  const [scheduleDraft, setScheduleDraft] = useState<Record<string, string>>({});

  function scheduleDraftFor(preset: PresetRow): number {
    const raw = scheduleDraft[preset.id.toString()];
    return raw === undefined ? SCHEDULE_MIN_MINUTES : Number(raw);
  }

  function setPresetTrigger(preset: PresetRow, kind: number) {
    void reportOutcome(conn.reducers.setPresetTrigger({ presetId: preset.id, kind }), {
      fail: t("cc.preset.triggerFailed", preset.name),
    });
  }

  function schedulePreset(preset: PresetRow, intervalMinutes: number) {
    void reportOutcome(conn.reducers.scheduleCommandPreset({ presetId: preset.id, intervalMinutes }), {
      fail: t("cc.preset.scheduleFailed", preset.name),
    });
  }

  /** When a watch last alerted, and until when it stays silent; null before its first. */
  function watchAlertText(preset: PresetRow): string | null {
    if (!preset.watch || preset.watchLastAlertMs === 0) return null;
    const quietUntil = watchQuietUntil(preset.watchLastAlertMs, cpuNow);
    return quietUntil === null
      ? t("cc.preset.watch.alerted", preset.watchLastAlertMs)
      : t("cc.preset.watch.quiet", preset.watchLastAlertMs, quietUntil - cpuNow);
  }

  /** What the last fire of a schedule did, or null before the first. */
  function scheduleStatusText(preset: PresetRow): string | null {
    switch (preset.lastRunStatus) {
      case SCHEDULE_STATUS_RAN:
        // A watch writes the matches it counted where a command writes what it changed.
        // The check stops counting once the threshold is met, so a met count is a floor.
        if (preset.watch) {
          return preset.lastRunChanged >= preset.query.actionValue
            ? t("cc.preset.status.watchedMet", preset.lastRunChanged, preset.lastRunMs)
            : t("cc.preset.status.watched", preset.lastRunChanged, preset.lastRunMs);
        }
        return t("cc.preset.status.ran", preset.lastRunChanged, preset.lastRunMs);
      case SCHEDULE_STATUS_PARTIAL:
        return t("cc.preset.status.partial", preset.lastRunChanged, preset.lastRunMs);
      case SCHEDULE_STATUS_NO_CPU:
        return t("cc.preset.status.noCpu", preset.lastRunMs);
      case SCHEDULE_STATUS_RENT_LAPSED:
        return t("cc.preset.status.rentLapsed", preset.lastRunMs);
      case SCHEDULE_STATUS_BUSY:
        return t("cc.preset.status.busy", preset.lastRunMs);
      case SCHEDULE_STATUS_INVALID:
        return t("cc.preset.status.invalid", preset.lastRunMs);
      case SCHEDULE_STATUS_NO_TARGET:
        return t("cc.preset.status.noTarget", preset.lastRunMs);
      default:
        return null;
    }
  }

  const trimmedName = presetName.trim();
  const overwrites = presets.some((p) => p.name.toLowerCase() === trimmedName.toLowerCase());
  // The server refuses an eleventh preset; saying so here means the button explains itself
  // instead of the save silently doing nothing.
  const presetsFull = !overwrites && presets.length >= MAX_PRESETS;
  const saveEnabled = active && !error && trimmedName !== "" && !presetsFull;
  // Why Save is off, next to the button rather than only in the preview box at the
  // bottom of the panel: a query error disables Save too, and its message sits far
  // enough down that a dead button looked like a button that did nothing. An empty
  // name needs no line — the cursor is already in the field.
  const saveReason = presetsFull
    ? t("cc.preset.full", MAX_PRESETS)
    : error
      ? commandProblemText(error, t)
      : null;

  function savePreset() {
    if (!saveEnabled) return;
    // The server re-checks the request, so the notice waits for its answer instead of
    // announcing a save that was refused. A rejection here is a bug on this side: the
    // panel is meant to have caught anything the server would turn down.
    void reportOutcome(
      conn.reducers.saveCommandPreset({
        name: trimmedName,
        req: encode(query),
        targetPlayerHex: targetPlayerFor(query),
        allowPartial,
      }),
      {
        fail: t("cc.preset.saveFailed", trimmedName),
        onOk: () => {
          setNotice(t("cc.preset.saved", trimmedName));
          // Cleared only once saved, and only if nothing else was typed meanwhile.
          setPresetName((name) => (name.trim() === trimmedName ? "" : name));
        },
      },
    );
  }

  function loadPreset(preset: PresetRow) {
    // Through `retargetQuery` rather than straight into state, so a filter or action this
    // build no longer offers for that subject is dropped instead of sticking around.
    setQuery(retargetQuery(preset.query, preset.query.subject));
    setAllowPartial(preset.allowPartial);
    setPresetName(preset.name);
    setNotice(null);
  }

  function apply() {
    if (!applyEnabled || action?.scheduleOnly) return;
    if (action?.clientOnly) {
      selectMatchesOnMap();
      return;
    }
    const run = () => {
      // Held until the call settles: the tally that greys Apply out only moves once the
      // server's answer arrives, so without this a double-click ran the command twice.
      // The notice says it is running, then what came of it once the server answers: the
      // tally moving is the only other sign, and it does not move for a refused command.
      setRunning(true);
      const label = action ? t(actionLabelKey(action.id) as Key) : "";
      setNotice(t("cc.running", label, String(runCount), subjectNoun(runCount)));
      void reportOutcome(
        conn.reducers.runCommand({
          req: encode(query),
          targetPlayerHex: targetPlayerFor(query),
          allowPartial,
        }),
        {
          fail: t("cc.runFailed", label),
          onOk: () => setNotice(t("cc.ran", label)),
          onFail: () => setNotice(t("cc.runFailed", label)),
        },
      ).finally(() => setRunning(false));
    };
    if (action?.confirm) {
      setPending({
        title: t(actionLabelKey(action.id) as Key),
        detail: t(
          "cc.confirmDetail",
          t(actionLabelKey(action.id) as Key),
          String(runCount),
          String(tally.matched),
          subjectNoun(tally.matched),
        ),
        run,
      });
      return;
    }
    run();
  }

  // ── Cost ──
  //
  // Priced from the same tally the footer shows, so the number under the bar and the
  // number the button is gated on cannot disagree. `run_command` prices it again from its
  // own count and refuses the whole command if it does not fit, which is what this greys
  // out Apply to spare the player. With partial execution on it refuses only when the pool
  // cannot pay for one change, and runs on the first `fit` bodies.
  const unitCost = action ? actionCpuCost(action.id) : 0;
  const cost = action ? tally.cpu : 0;
  const affordable = cost <= cpu;
  const fit = action ? partialFit(tally, cpu) : 0;
  // Changes aimed at another player's body, priced at the hostile rate. Counted from the
  // total, since the server's answer carries no per-body prices.
  const hostileChanges =
    CPU_HOSTILE_TARGET_COST > unitCost
      ? Math.round((cost - unitCost * tally.changed) / (CPU_HOSTILE_TARGET_COST - unitCost))
      : 0;
  const runsPartially = !affordable && allowPartial && fit > 0;
  const runCount = runsPartially ? fit : tally.changed;
  const waitMs = cpuWaitMs(cpu, cost, cpuNow, boostExpiresMs);
  // Past a full pool, waiting never helps: the command has to be narrowed instead.
  const unaffordableForever = cost > CPU_MAX;

  // While the server is still counting, its answer is what decides, so Apply waits
  // for it rather than acting on a number about to be replaced.
  // A query that waits for a trigger's event has nothing to run on now.
  const needsTrigger = queryNeedsTrigger(query);
  const applyEnabled =
    active && !error && !needsTrigger && tally.changed > 0 && !counting && (affordable || runsPartially) && !running;
  // Why Apply is off, when the reason is not already on screen as a tally or an error.
  const lockReason = active
    ? null
    : !verified
      ? t("cc.verifyToRent")
      : t("cc.rentToApply");

  return (
    <SidePanel title={t("skins.commandCenter")} open={open} onClose={onClose}>
      {!active && (
        <PanelBox style={{ color: TEXT_COLOR, fontSize: FS.xs, lineHeight: 1.5 }}>
          {!verified ? (
            <>{t("cc.verifyToRent")}</>
          ) : (
            <>
              {t(
                "cc.rentBlurb",
                COMMAND_CENTER_COST_CREDITS,
                COMMAND_CENTER_PERIOD_DAYS,
                COMMAND_CENTER_DAY_COST_CREDITS,
                COMMAND_CENTER_DAY_PERIOD_DAYS,
              )}
              <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                <button
                  style={panelButtonStyle({
                    enabled: credits >= COMMAND_CENTER_COST_CREDITS,
                    filled: true,
                  })}
                  disabled={credits < COMMAND_CENTER_COST_CREDITS}
                  onClick={() =>
                    setPending({
                      title: t("cc.rentFor", COMMAND_CENTER_COST_CREDITS, COMMAND_CENTER_PERIOD_DAYS),
                      detail: t(
                        "cc.rentDetail",
                        COMMAND_CENTER_COST_CREDITS,
                        COMMAND_CENTER_PERIOD_DAYS,
                      ),
                      run: () => void reportOutcome(conn.reducers.buyCommandCenter({ plan: 0 }), { fail: t("fail.rent") }),
                    })
                  }
                >
                  {t("cc.rentFor", COMMAND_CENTER_COST_CREDITS, COMMAND_CENTER_PERIOD_DAYS)}
                </button>
                <button
                  style={panelButtonStyle({
                    enabled: credits >= COMMAND_CENTER_DAY_COST_CREDITS,
                    tone: "neutral",
                  })}
                  disabled={credits < COMMAND_CENTER_DAY_COST_CREDITS}
                  onClick={() =>
                    setPending({
                      title: t("cc.rentFor", COMMAND_CENTER_DAY_COST_CREDITS, COMMAND_CENTER_DAY_PERIOD_DAYS),
                      detail: t(
                        "cc.rentDetail",
                        COMMAND_CENTER_DAY_COST_CREDITS,
                        COMMAND_CENTER_DAY_PERIOD_DAYS,
                      ),
                      run: () => void reportOutcome(conn.reducers.buyCommandCenter({ plan: 1 }), { fail: t("fail.rent") }),
                    })
                  }
                >
                  {t("cc.rentFor", COMMAND_CENTER_DAY_COST_CREDITS, COMMAND_CENTER_DAY_PERIOD_DAYS)}
                </button>
              </div>
              {credits < COMMAND_CENTER_DAY_COST_CREDITS && (
                <div style={{ color: TEXT_FAINT, fontSize: FS.xs, marginTop: 6 }}>{t("cc.haveCredits", credits)}</div>
              )}
            </>
          )}
        </PanelBox>
      )}

      {active && (
        <div style={{ color: TEXT_FAINT, fontSize: FS.xs }}>
          <div>{t("cc.daysLeft", daysLeft)}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 6 }}>
            <button
              style={panelButtonStyle({
                enabled: credits >= COMMAND_CENTER_COST_CREDITS,
                tone: "neutral",
                size: "sm",
              })}
              disabled={credits < COMMAND_CENTER_COST_CREDITS}
              onClick={() =>
                setPending({
                  title: t("cc.renewFor", COMMAND_CENTER_COST_CREDITS, COMMAND_CENTER_PERIOD_DAYS),
                  detail: t(
                    "cc.renewDetail",
                    COMMAND_CENTER_COST_CREDITS,
                    COMMAND_CENTER_PERIOD_DAYS,
                    daysLeft,
                  ),
                  run: () => void reportOutcome(conn.reducers.buyCommandCenter({ plan: 0 }), { fail: t("fail.rent") }),
                })
              }
            >{t("cc.renewFor", COMMAND_CENTER_COST_CREDITS, COMMAND_CENTER_PERIOD_DAYS)}</button>
            <button
              style={panelButtonStyle({
                enabled: credits >= COMMAND_CENTER_DAY_COST_CREDITS,
                tone: "neutral",
                size: "sm",
              })}
              disabled={credits < COMMAND_CENTER_DAY_COST_CREDITS}
              onClick={() =>
                setPending({
                  title: t("cc.renewFor", COMMAND_CENTER_DAY_COST_CREDITS, COMMAND_CENTER_DAY_PERIOD_DAYS),
                  detail: t(
                    "cc.renewDetail",
                    COMMAND_CENTER_DAY_COST_CREDITS,
                    COMMAND_CENTER_DAY_PERIOD_DAYS,
                    daysLeft,
                  ),
                  run: () => void reportOutcome(conn.reducers.buyCommandCenter({ plan: 1 }), { fail: t("fail.rent") }),
                })
              }
            >{t("cc.renewFor", COMMAND_CENTER_DAY_COST_CREDITS, COMMAND_CENTER_DAY_PERIOD_DAYS)}</button>
          </div>
        </div>
      )}

      {/* Everything below is shown whether or not the panel is rented: a player who has
          not paid can still switch subjects, build a filter, read real counts and see what
          a command would cost. Only Apply and Select are locked, so what the rent buys is
          discoverable rather than hidden behind a pitch. */}
      {/* ── PRESETS ──
          Above the query it rebuilds, because loading one replaces every box below,
          the subject included. Rented players only: nothing here is explorable without
          the rent, and the save would be refused. */}
      {active && (
        <PanelBox>
          <SectionLabel>{t("cc.preset.section")}</SectionLabel>
          {presets.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 2, marginBottom: 8 }}>
              {presets.map((p) => (
                <div key={p.id.toString()} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <div style={{ alignItems: "center", display: "flex", gap: 6 }}>
                    <button
                      onClick={() => loadPreset(p)}
                      data-user-content
                      style={{
                        background: "none",
                        border: "none",
                        color: TEXT_COLOR,
                        cursor: "pointer",
                        flex: 1,
                        fontSize: FS.xs,
                        overflow: "hidden",
                        padding: "2px 0",
                        textAlign: "left",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {p.name}
                    </button>
                    {p.allowPartial && (
                      <span
                        data-testid="cc-preset-partial"
                        style={{ color: TEXT_GHOST, fontSize: FS.xs }}
                      >
                        {t("cc.preset.partialMarker")}
                      </span>
                    )}
                    <button
                      aria-label={t("cc.preset.delete", p.name)}
                      title={t("cc.preset.delete", p.name)}
                      onClick={() =>
                        setPending({
                          title: t("cc.preset.delete", p.name),
                          detail: t("confirm.presetDeleteDetail"),
                          confirmLabel: t("common.delete"),
                          run: () =>
                            void reportOutcome(conn.reducers.deleteCommandPreset({ presetId: p.id }), {
                              fail: t("fail.presetDelete", p.name),
                            }),
                        })
                      }
                      style={{ background: "none", border: "none", color: TEXT_FAINT, cursor: "pointer", padding: 2 }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  {/* The timer line. `data-interval` and `data-status` carry the state as
                      strings, for the same reason the log switches do: a test reads them
                      back without parsing the sentence. */}
                  {p.schedulable && (
                    <div
                      data-testid="cc-preset-schedule"
                      data-preset={p.name}
                      data-interval={p.intervalMinutes}
                      data-status={p.lastRunStatus}
                      style={{
                        alignItems: "center",
                        color: TEXT_FAINT,
                        display: "flex",
                        flexWrap: "wrap",
                        fontSize: FS.xs,
                        gap: 6,
                        paddingLeft: 8,
                      }}
                    >
                      {!p.watch && (
                        <select
                          data-testid="cc-preset-trigger"
                          aria-label={t("cc.preset.runsFor", p.name)}
                          value={p.triggerKind}
                          onChange={(e) => setPresetTrigger(p, Number(e.target.value))}
                          style={{ ...panelInputStyle, width: "auto" }}
                        >
                          <option value={0}>{t("cc.preset.runs.timer")}</option>
                          {TRIGGERS.map((tr) => (
                            <option key={tr.id} value={tr.kind}>{t(`cc.trigger.${tr.id}` as Key)}</option>
                          ))}
                        </select>
                      )}
                      {p.triggerKind !== 0 ? (
                        p.triggerQuietUntilMs > cpuNow && (
                          <span data-testid="cc-preset-trigger-quiet">
                            {t("cc.preset.trigger.quiet", p.triggerQuietUntilMs - cpuNow)}
                          </span>
                        )
                      ) : p.needsTrigger ? null : p.intervalMinutes > 0 ? (
                        <>
                          <span>{t("cc.preset.every", p.intervalMinutes)}</span>
                          <span style={{ color: TEXT_GHOST }}>
                            {t("cc.preset.nextRun", Math.max(0, p.nextRunMs - cpuNow))}
                          </span>
                          <button
                            aria-label={t("cc.preset.stopFor", p.name)}
                            style={panelButtonStyle({ enabled: true, tone: "neutral", size: "sm" })}
                            onClick={() => schedulePreset(p, 0)}
                          >{t("cc.preset.stop")}</button>
                        </>
                      ) : (
                        <>
                          <input
                            type="number"
                            aria-label={t("cc.preset.scheduleMinutes", p.name)}
                            min={SCHEDULE_MIN_MINUTES}
                            max={SCHEDULE_MAX_MINUTES}
                            value={scheduleDraft[p.id.toString()] ?? String(SCHEDULE_MIN_MINUTES)}
                            onChange={(e) =>
                              setScheduleDraft((d) => ({ ...d, [p.id.toString()]: e.target.value }))
                            }
                            style={{ ...panelInputStyle, width: 60 }}
                          />
                          <span>{t("cc.preset.minutesUnit")}</span>
                          <button
                            aria-label={t("cc.preset.scheduleFor", p.name)}
                            style={panelButtonStyle({
                              enabled: scheduleIntervalValid(scheduleDraftFor(p)),
                              tone: "neutral",
                              size: "sm",
                            })}
                            disabled={!scheduleIntervalValid(scheduleDraftFor(p))}
                            onClick={() => schedulePreset(p, scheduleDraftFor(p))}
                          >{t("cc.preset.schedule")}</button>
                        </>
                      )}
                      {scheduleStatusText(p) && (
                        <span style={{ flexBasis: "100%" }} data-testid="cc-preset-schedule-status">
                          {scheduleStatusText(p)}
                        </span>
                      )}
                      {p.watch && (
                        <label
                          style={{ alignItems: "center", cursor: verified ? "pointer" : "default", display: "flex", gap: 6, flexBasis: "100%" }}
                        >
                          <input
                            type="checkbox"
                            data-testid="cc-preset-watch-email"
                            checked={p.watchEmail}
                            disabled={!verified}
                            onChange={(e) => {
                              const on = e.target.checked;
                              void reportOutcome(
                                conn.reducers.setPresetWatchEmail({ presetId: p.id, on }),
                                { fail: t("cc.preset.watch.emailFailed", p.name) },
                              );
                            }}
                            style={{ accentColor: ACCENT }}
                          />
                          {t("cc.preset.watch.email")}
                        </label>
                      )}
                      {watchAlertText(p) && (
                        <span style={{ flexBasis: "100%" }} data-testid="cc-preset-watch-alert">
                          {watchAlertText(p)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 6 }}>
            <input
              type="text"
              aria-label={t("cc.preset.name")}
              placeholder={t("cc.preset.name")}
              maxLength={MAX_PRESET_NAME}
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              style={{ ...panelInputStyle, flex: 1 }}
            />
            <button
              style={panelButtonStyle({ enabled: saveEnabled, tone: "neutral" })}
              disabled={!saveEnabled}
              onClick={savePreset}
            >{t("cc.preset.save")}</button>
          </div>
          {saveReason && <PanelNote testId="cc-save-reason">{saveReason}</PanelNote>}
        </PanelBox>
      )}

      {/* ── SELECT ── */}
      <PanelBox>
        <SectionLabel>{t("cc.selectOnMap")}</SectionLabel>
        <TabList
          label={t("cc.selectOnMap")}
          value={query.subject}
          onSelect={setSubject}
          tabs={SUBJECTS.map((subj) => ({ id: subj.id, label: t(subjectLabelKey(subj.id) as Key) }))}
        />
      </PanelBox>

      {/* ── FILTER ── */}
      <PanelBox>
        <SectionLabel>{t("cc.section.filter")}</SectionLabel>
        {query.filters.length === 0 && (
          <div style={{ color: TEXT_GHOST, fontSize: FS.xs, marginBottom: 6 }}>
            {t("cc.noFilters", subjectNoun(2))}
          </div>
        )}
        {query.filters.map((f) => {
          const def = getFilter(f.id)!;
          const removeButton = (
            <button
              aria-label={t("cc.removeFilter", filterLabel(def, query.subject, t))}
              title={t("cc.removeFilter", filterLabel(def, query.subject, t))}
              onClick={() => removeFilter(f.id)}
              style={{ background: "none", border: "none", color: TEXT_FAINT, cursor: "pointer", padding: 2 }}
            >
              <X size={13} />
            </button>
          );

          // A `fromMap` filter's leading operands come off the map, so they show as a
          // readout and two buttons instead of number inputs. Nothing in the game
          // shows a player a grid coordinate or a galaxy id to type.
          if (def.fromMap) {
            const kind = def.fromMap;
            const meta = FROM_MAP[kind];
            return (
              <div key={f.id} style={{ marginBottom: 8 }}>
                <div style={{ alignItems: "center", display: "flex", gap: 6 }}>
                  <span style={{ color: TEXT_COLOR, flex: 1, fontSize: FS.xs }}>
                    {filterLabel(def, query.subject, t)}
                  </span>
                  {removeButton}
                </div>
                <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                  <button
                    style={{
                      ...panelButtonStyle({ tone: "neutral" }),
                      alignItems: "center",
                      display: "flex",
                      gap: 4,
                    }}
                    onClick={() => placeFilter(f.id, kind, "selection")}
                  >
                    <Crosshair size={12} />{t("cc.mapSelection")}</button>
                  <button
                    style={panelButtonStyle({ tone: "neutral" })}
                    onClick={() => placeFilter(f.id, kind, "view")}
                  >
                    {t(meta.viewLabelKey)}
                  </button>
                </div>
                <div style={{ color: ACCENT, fontSize: FS.xs, marginTop: 4 }}>
                  {(t as (k: Key, ...a: string[]) => string)(
                    meta.readoutKey,
                    ...f.values.map(String),
                  )}
                </div>
                {def.operands.map((spec, i) =>
                  i < meta.fills ? null : (
                    <div
                      key={i}
                      style={{ alignItems: "center", display: "flex", gap: 6, marginTop: 4 }}
                    >
                      <span style={{ color: TEXT_DIM, flex: 1, fontSize: FS.xs }}>
                        {t(filterOperandKey(f.id, i) as Key)}
                      </span>
                      <input
                        type="number"
                        aria-label={`${f.id} ${t(filterOperandKey(f.id, i) as Key)}`}
                        min={spec.min}
                        max={spec.max}
                        value={f.values[i]}
                        onChange={(e) => setFilterValue(f.id, i, Number(e.target.value))}
                        style={{ ...panelInputStyle, width: 74 }}
                      />
                      {hasKey(filterUnitKey(f.id, i)) && (
                        <span style={{ color: TEXT_FAINT, fontSize: FS.xs }}>
                          {t(filterUnitKey(f.id, i) as Key)}
                        </span>
                      )}
                    </div>
                  )
                )}
              </div>
            );
          }

          return (
            <div
              key={f.id}
              style={{ alignItems: "center", display: "flex", gap: 6, marginBottom: 6 }}
            >
              <span style={{ color: TEXT_COLOR, flex: 1, fontSize: FS.xs }}>
                {filterLabel(def, query.subject, t)}
              </span>
              {def.operands.map((spec, i) => (
                <input
                  key={i}
                  type="number"
                  aria-label={`${f.id} ${t(filterOperandKey(f.id, i) as Key)}`}
                  min={spec.min}
                  max={spec.max}
                  value={f.values[i]}
                  onChange={(e) => setFilterValue(f.id, i, Number(e.target.value))}
                  style={{ ...panelInputStyle, width: 74 }}
                />
              ))}
              {removeButton}
            </div>
          );
        })}

        {addingFilter ? (
          <select
            autoFocus
            aria-label={t("cc.chooseFilter")}
            defaultValue=""
            onChange={(e) => addFilter(e.target.value)}
            onBlur={() => setAddingFilter(false)}
            style={panelInputStyle}
          >
            <option value="" disabled>{t("cc.chooseFilterPlaceholder")}</option>
            {availableFilters.map((f) => (
              <option key={f.id} value={f.id}>
                {filterLabel(f, query.subject, t)}
              </option>
            ))}
          </select>
        ) : (
          <button
            style={{
              ...panelButtonStyle({ enabled: availableFilters.length > 0, tone: "neutral" }),
              alignItems: "center",
              display: "flex",
              gap: 4,
            }}
            disabled={availableFilters.length === 0}
            onClick={() => setAddingFilter(true)}
          >
            <Plus size={12} />{t("cc.addFilter")}</button>
        )}
      </PanelBox>

      {/* ── ACTION ── */}
      <PanelBox>
        <SectionLabel>{t("cc.section.action")}</SectionLabel>
        <select
          aria-label={t("cc.section.action")}
          value={query.action}
          onChange={(e) => {
            const next = getAction(e.target.value);
            setQuery((q) => ({
              ...q,
              action: e.target.value,
              actionValue: next?.operand?.default ?? 0,
            }));
            setNotice(null);
          }}
          style={panelInputStyle}
        >
          {actionsFor(query.subject).map((a) => (
            <option key={a.id} value={a.id}>
              {t(actionLabelKey(a.id) as Key)}
            </option>
          ))}
        </select>

        {action?.operand && (
          <div style={{ alignItems: "center", display: "flex", gap: 6, marginTop: 8 }}>
            <span style={{ color: TEXT_DIM, fontSize: FS.xs, flex: 1 }}>
              {t(actionOperandKey(action.id) as Key)}
            </span>
            <input
              type="number"
              aria-label={t(actionOperandKey(action.id) as Key)}
              min={action.operand.min}
              max={action.operand.max}
              value={query.actionValue}
              onChange={(e) => setQuery((q) => ({ ...q, actionValue: Number(e.target.value) }))}
              style={{ ...panelInputStyle, width: 88 }}
            />
            {hasKey(actionUnitKey(action.id)) && (
              <span style={{ color: TEXT_FAINT, fontSize: FS.xs }}>
                {t(actionUnitKey(action.id) as Key)}</span>
            )}
          </div>
        )}

        {action?.targetPlayer && (
          <div style={{ alignItems: "center", display: "flex", gap: 6, marginTop: 8 }}>
            <span style={{ color: TEXT_DIM, fontSize: FS.xs, flex: 1 }}>
              {t("cc.targetPlayer.label")}
            </span>
            <select
              aria-label={t("cc.targetPlayer.label")}
              value={query.targetPlayerHex}
              onChange={(e) => setQuery((q) => ({ ...q, targetPlayerHex: e.target.value }))}
              style={{ ...panelInputStyle, width: 160 }}
            >
              <option value="">{t("cc.targetPlayer.placeholder")}</option>
              {targetablePlayers.map((p) => (
                <option key={p.hex} value={p.hex}>{p.username || t("player.guest")}</option>
              ))}
            </select>
          </div>
        )}

        {action?.target && (
          <div style={{ alignItems: "center", display: "flex", gap: 6, marginTop: 8 }}>
            <button
              style={{
                ...panelButtonStyle({ tone: "neutral" }),
                alignItems: "center",
                display: "flex",
                gap: 4,
              }}
              onClick={pickTargetFromMap}
            >
              <Crosshair size={12} />{t("cc.useMapSelection")}</button>
            <span style={{ color: query.targetId === 0n ? TEXT_FAINT : ACCENT, fontSize: FS.xs }}>
              {query.targetId === 0n
                ? t("cc.noTarget")
                : t(
                    query.targetIsSun ? "cc.targetSun" : "cc.targetPlanet",
                    Number(query.targetId),
                  )}
              {query.targetId !== 0n && (
                <span data-user-content>
                  {" "}{bodyNameOf(conn, query.targetIsSun ? "sun" : "planet", query.targetId)}
                </span>
              )}
            </span>
          </div>
        )}
      </PanelBox>

      {/* ── PREVIEW ── */}
      <PanelBox>
        {error ? (
          <div style={{ color: cssVar.alert, fontSize: FS.xs }}>
            {commandProblemText(error, t)}
          </div>
        ) : (
          <div style={{ color: TEXT_COLOR, fontSize: FS.xs }}>
            {t("cc.tally", tally.matched, bodies.length, subjectNoun(bodies.length), tally.changed)}
            {tally.skipped > 0 && (
              <>
                {" "}
                ·{" "}
                <span style={{ color: TONE_WARN }}>
                  {t("cc.skippedBelowFloor", tally.skipped)}
                </span>
              </>
            )}
            {counting && (
              <div style={{ color: TEXT_FAINT, marginTop: 4 }}>{t("cc.checkingWithServer")}</div>
            )}
            {/* Matched minus changed minus skipped has no single explanation: a
                body already carrying the automation, one aimed at itself and one
                with no target all land in it. The counts above say how many will
                change; guessing a reason for the rest is how this line used to
                claim an empty galaxy for a batch that was simply already applied. */}
            {serverTally?.truncated && (
              <div style={{ color: TEXT_FAINT, marginTop: 4 }}>
                {t("cc.countedFirst", PREVIEW_SCAN_LIMIT, subjectNoun(PREVIEW_SCAN_LIMIT))}
              </div>
            )}
          </div>
        )}

        {/* ── CPU ── */}
        <div style={{ marginTop: 10 }} data-testid="cc-cpu">
          <MeterBar
            value={cpu}
            max={CPU_MAX}
            pending={affordable ? cost : 0}
            tone={affordable ? INFO : TONE_WARN}
            label={t("cc.cpu.label")}
          />
          <div
            style={{
              color: TEXT_FAINT,
              display: "flex",
              fontSize: FS.xs,
              gap: 6,
              marginTop: 4,
            }}
          >
            <span style={{ color: TEXT_DIM }}>{t("cc.cpu.label")}</span>
            <span data-testid="cc-cpu-pool">{t("cc.cpu.pool", cpu, CPU_MAX)}</span>
            {cpu < CPU_MAX && (
              <span style={{ color: TEXT_GHOST }} data-testid="cc-cpu-rate">
                {t("cc.cpu.rate", cpuRegenPerMin(boostExpiresMs, cpuNow))}
              </span>
            )}
          </div>
          {/* The boost is sold only with the rent: without it the pool has nothing to
              spend on, and the server refuses the purchase the same way. */}
          {active && cpuBoost && (
            <div
              style={{
                alignItems: "center",
                color: TEXT_FAINT,
                display: "flex",
                flexWrap: "wrap",
                fontSize: FS.xs,
                gap: 6,
                marginTop: 4,
              }}
            >
              {boostActive(boostExpiresMs, cpuNow) && (
                <span data-testid="cc-cpu-boost" style={{ color: INFO }}>
                  {t("cc.boost.active", cpuBoost.multiplierPct / 100, boostExpiresMs - cpuNow)}
                </span>
              )}
              <button
                data-testid="cc-buy-boost"
                style={panelButtonStyle({ enabled: credits >= cpuBoost.priceCredits, tone: "neutral" })}
                disabled={credits < cpuBoost.priceCredits}
                onClick={() => {
                  const hours = cpuBoost.periodMs / 3_600_000;
                  const extending = boostActive(boostExpiresMs, serverNow());
                  setPending({
                    title: extending
                      ? t("cc.boost.extend", hours, cpuBoost.priceCredits)
                      : t("cc.boost.buy", cpuBoost.multiplierPct / 100, hours, cpuBoost.priceCredits),
                    detail: extending
                      ? t("cc.boost.extendDetail", hours, cpuBoost.priceCredits)
                      : t("cc.boost.buyDetail", cpuBoost.multiplierPct / 100, hours, cpuBoost.priceCredits),
                    run: () =>
                      void reportOutcome(conn.reducers.buyBoost({ kind: BOOST_CPU_REGEN }), {
                        fail: t("fail.boost"),
                      }),
                  });
                }}
              >
                {boostActive(boostExpiresMs, cpuNow)
                  ? t("cc.boost.extend", cpuBoost.periodMs / 3_600_000, cpuBoost.priceCredits)
                  : t("cc.boost.buy", cpuBoost.multiplierPct / 100, cpuBoost.periodMs / 3_600_000, cpuBoost.priceCredits)}
              </button>
              {credits < cpuBoost.priceCredits && <span>{t("cc.haveCredits", credits)}</span>}
            </div>
          )}
          {/* The price only means something once there is something to price. A
              client-only action never reaches the server and so has no cost line. */}
          {action?.scheduleOnly && (
            <div
              style={{ color: TEXT_FAINT, fontSize: FS.xs, marginTop: 2 }}
              data-testid="cc-watch-cost"
            >
              {t("cc.watch.cost", WATCH_CPU_COST)}
            </div>
          )}
          {unitCost > 0 && tally.changed > 0 && (
            <div
              style={{ color: TEXT_FAINT, fontSize: FS.xs, marginTop: 2 }}
              data-testid="cc-cpu-cost"
            >
              {hostileChanges > 0
                ? t("cc.cpu.costHostile", tally.changed, subjectNoun(tally.changed), hostileChanges, cost)
                : t("cc.cpu.cost", unitCost, tally.changed, subjectNoun(tally.changed), cost)}
            </div>
          )}
          {!affordable && (
            <div
              style={{ color: runsPartially ? TONE_WARN : TONE_DANGER, fontSize: FS.xs, marginTop: 2 }}
              data-testid="cc-cpu-short"
            >
              {runsPartially ? (
                t("cc.cpu.partial", fit, tally.changed, subjectNoun(tally.changed), cost, cpu)
              ) : (
                <>
                  {t("cc.cpu.short", cost, cpu)}{" "}
                  {unaffordableForever
                    ? t("cc.cpu.narrow")
                    : t("cc.cpu.ready", Math.max(1, Math.ceil(waitMs / 60_000)))}
                </>
              )}
            </div>
          )}
          {/* Offered for every server-run action, not only once the pool is short: it is
              saved with a preset, and a scheduled run meets whatever pool is left then. */}
          {unitCost > 0 && (
            <label
              style={{
                alignItems: "center",
                color: TEXT_DIM,
                cursor: "pointer",
                display: "flex",
                fontSize: FS.xs,
                gap: 6,
                marginTop: 6,
              }}
            >
              <input
                type="checkbox"
                checked={allowPartial}
                onChange={(e) => setAllowPartial(e.target.checked)}
                data-testid="cc-allow-partial"
                style={{ accentColor: ACCENT }}
              />
              {t("cc.allowPartial")}
            </label>
          )}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          <button
            style={panelButtonStyle({ enabled: active && matches.length > 0, tone: "neutral" })}
            disabled={!active || matches.length === 0}
            onClick={selectMatchesOnMap}
          >{t("cc.action.select_on_map")}</button>
          {/* A watch is saved and scheduled from the preset list; it has no Apply. */}
          {!action?.scheduleOnly && (
            <button
              style={panelButtonStyle({ enabled: applyEnabled, filled: true })}
              disabled={!applyEnabled}
              onClick={apply}
            >{t("cc.apply")}</button>
          )}
        </div>

        {lockReason && <PanelNote testId="cc-lock-reason">{lockReason}</PanelNote>}
        {needsTrigger && <PanelNote testId="cc-trigger-only">{t("cc.trigger.only")}</PanelNote>}
        {pactBlocked && <PanelNote testId="cc-pact-blocked">{t("nap.sendRefused")}</PanelNote>}

        {notice && <PanelNote>{notice}</PanelNote>}
      </PanelBox>

      {/* ── RESULTS ── */}
      {sortedMatches.length > 0 && (
        <PanelBox>
          <SectionLabel>{t("cc.matchesCount", sortedMatches.length)}</SectionLabel>
          {/* Header and rows share one column template, or the labels would sit over
              nothing. */}
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: matchColumns, marginBottom: 2 }}>
            <MatchHeader
              column="id"
              label={t("cc.col.id")}
              sort={effectiveSort}
              onSort={sortMatchesBy}
              align="left"
            />
            {showLevelColumn && (
              <MatchHeader
                column="level"
                label={t("cc.col.level")}
                sort={effectiveSort}
                onSort={sortMatchesBy}
                align="right"
              />
            )}
            <MatchHeader
              column="probes"
              label={t("cc.col.probes")}
              sort={effectiveSort}
              onSort={sortMatchesBy}
              align="right"
            />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {pageMatches.map((m) => (
              <button
                key={m.id.toString()}
                data-testid="cc-match-row"
                onClick={() => {
                  canvasRef.current?.focusPlanet(m.x, m.y);
                  if (phone) onClose();
                }}
                style={{
                  background: "none",
                  border: "none",
                  color: TEXT_COLOR,
                  cursor: "pointer",
                  display: "grid",
                  fontSize: FS.xs,
                  gap: 8,
                  gridTemplateColumns: matchColumns,
                  padding: "2px 0",
                  textAlign: "left",
                }}
              >
                <BodyIdCell id={m.id} name={bodyNameOf(conn, query.subject, m.id)} />
                {showLevelColumn && <span style={{ textAlign: "right" }}>{t("tech.level", m.level)}</span>}
                <span style={{ textAlign: "right" }}>{fmt.compact(m.probes)}</span>
              </button>
            ))}
          </div>
          <PanelPager page={shownPage} totalPages={matchPages} onPage={goToPage} />
        </PanelBox>
      )}

      {pending && (
        <ConfirmDialog
          open
          title={pending.title}
          detail={pending.detail}
          confirmLabel={pending.confirmLabel ?? t("common.confirm")}
          onConfirm={() => {
            pending.run();
            setPending(null);
          }}
          onCancel={() => setPending(null)}
        />
      )}
    </SidePanel>
  );
}
