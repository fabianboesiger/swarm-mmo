import { useEffect, useMemo, useState } from "react";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import { MapPin } from "lucide-react";
import { isTouchDevice } from "./useViewport";
import { reportOutcome } from "./reportOutcome";
import { LOG_TYPE_ATTACKED, LOG_TYPE_CONQUERED, LOG_TYPE_LOST, LOG_TYPE_CLAN_INVITE, LOG_TYPE_CLAN_JOINED, LOG_TYPE_CLAN_KICKED, LOG_TYPE_CLAN_NAP, LOG_TYPE_SUPPORTED, LOG_TYPE_SUN_ATTACKED, LOG_TYPE_SUN_CONQUERED, LOG_TYPE_SUN_LOST, LOG_TYPE_SUN_SUPPORTED, LOG_TYPE_INCOMING, LOG_TYPE_SUN_INCOMING, LOG_TYPE_BH_ATTACKED, LOG_TYPE_BH_CONQUERED, LOG_TYPE_BH_LOST, LOG_TYPE_BH_SUPPORTED, LOG_TYPE_BH_INCOMING, LOG_TYPE_METEORITE, LOG_TYPE_REFERRAL, LOG_TYPE_COMMAND, LOG_TYPE_WATCH, LOG_TYPE_GAVE, LOG_TYPE_RECEIVED } from "./constants";
import { cssVar } from "./palette";
import {
  PanelBox,
  PanelEmpty,
  PanelNote,
  panelButtonStyle,
  pressable,
  TONE_DANGER,
  TONE_SUCCESS,
} from "./PanelUI";
import { isPushSupported, isPushEnabled, subscribeToPush, unsubscribeFromPush } from "./pushNotifications";
import { useDbChange } from "./useDbChange";
import { hexOf } from "./identityHex";
import { logTitle, renderLogRow } from "./logDetail";
import { LOG_GROUPS, groupId, type LogGroup } from "./logTypes";
import { useFmt, useT } from "./i18n";
import type { Fmt, TFunc } from "./i18n";
import { ACCENT, FS, PANEL_BG, PANEL_BORDER, PANEL_INPUT_BORDER, ROW_ACTIVE, TEXT_COLOR, TEXT_FAINT, TEXT_GHOST, TEXT_MUTED, TEXT_STRONG } from "./theme";

export default function LogsPanel({
  conn,
  myIdentity,
  open,
  onClose,
  onFocusPlanet,
}: {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onClose: () => void;
  onFocusPlanet: (x: number, y: number) => void;
}) {
  const dbVersion = useDbChange([conn.db.game_log2, conn.db.log_preference]);
  const t = useT();
  const f = useFmt();

  // Mark logs as seen when opening
  useEffect(() => {
    if (open) {
      conn.reducers.markLogsSeen({});
    }
  }, [open, conn]);

  // Log types the player has unsubscribed from. Unsubscribed types are not
  // generated server-side, but already-stored entries are hidden here too so the
  // panel reflects the setting immediately.
  const disabled = useMemo(() => {
    let pref;
    for (const p of conn.db.log_preference.iter()) {
      if (hexOf(p.identity) === myIdentity) { pref = p; break; }
    }
    return new Set((pref?.disabledTypes ?? "").split(",").filter((t) => t.length > 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn, myIdentity, dbVersion]);

  const setDisabled = (next: Set<string>) => {
    void reportOutcome(conn.reducers.setLogPreferences({ disabledTypes: [...next].join(",") }), {
      fail: t("fail.setting"),
    });
  };

  // Spreading, filtering twice and sorting the whole game_log table ran on every
  // render, including renders driven by the push-toggle state below. Keyed on the
  // debounced db version so it only re-runs when the log rows actually changed.
  const logs = useMemo(() => {
    const rows = [];
    for (const l of conn.db.game_log2.iter()) {
      if (hexOf(l.playerId) === myIdentity && !disabled.has(l.logType)) rows.push(l);
    }
    // Newest event first. By timestamp rather than id: a row that a repeat was merged into
    // keeps its id but moves its timestamp to the repeat, and belongs at the top again.
    return rows.sort((a, b) =>
      Number(b.timestamp.toMillis() - a.timestamp.toMillis()) || Number(b.logId - a.logId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn, myIdentity, disabled, dbVersion]);

  return (
    <SidePanel title={t("panel.logs")} open={open} onClose={onClose}>
      <SubscriptionsSection disabled={disabled} onChange={setDisabled} />
      {isPushSupported() && <PushToggle />}
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {logs.map((log) => {
          // Clan logs are about people, and a Command Center summary covers the whole
          // empire and is written at (0, 0) — panning to either throws the camera
          // somewhere the player did not ask to go. Those cards are not clickable at all,
          // rather than clickable and doing nothing.
          // A pact row about the clans carries (0, 0); a swarm lost to one carries its target.
          const nowhere = NON_SPATIAL_LOG_TYPES.has(log.logType)
            || (log.logType === LOG_TYPE_CLAN_NAP && log.planetX === 0 && log.planetY === 0);
          const handleClick = nowhere
            ? undefined
            : () => onFocusPlanet(log.planetX, log.planetY);
          return (
            <LogCard
              key={Number(log.logId)}
              logType={log.logType}
              detail={renderLogRow(log, t)}
              where={handleClick ? t("logs.where", log.planetX, log.planetY) : undefined}
              timestamp={log.timestamp}
              onClick={handleClick}
              t={t}
              f={f}
            />
          );
        })}
        {logs.length === 0 && <PanelEmpty>{t("logs.empty")}</PanelEmpty>}
      </div>
    </SidePanel>
  );
}

/** The panel's on/off switch. Local to this file: nothing else in the client has one. */
function Switch({ on, width, style }: { on: boolean; width: 30 | 34; style?: React.CSSProperties }) {
  const height = width === 34 ? 18 : 16;
  const knob = height - 4;
  return (
    <div
      style={{
        width,
        height,
        borderRadius: height / 2,
        background: on ? ACCENT : PANEL_INPUT_BORDER,
        position: "relative",
        transition: "background 0.2s",
        flexShrink: 0,
        ...style,
      }}
    >
      <div
        style={{
          width: knob,
          height: knob,
          borderRadius: "50%",
          background: TEXT_STRONG,
          position: "absolute",
          top: 2,
          left: on ? width - knob - 2 : 2,
          transition: "left 0.2s",
        }}
      />
    </div>
  );
}

function PushToggle() {
  const t = useT();
  const [enabled, setEnabled] = useState(isPushEnabled());
  const [loading, setLoading] = useState(false);
  // Why the switch did not turn on. A refused permission leaves it off with no other sign.
  const [problem, setProblem] = useState<string | null>(null);

  const handleToggle = async () => {
    setLoading(true);
    setProblem(null);
    if (!enabled) {
      const ok = await subscribeToPush();
      setEnabled(ok);
      if (!ok) {
        const denied = typeof Notification !== "undefined" && Notification.permission === "denied";
        setProblem(t(denied ? "logs.pushDenied" : "logs.pushFailed"));
      }
    } else {
      await unsubscribeFromPush();
      setEnabled(false);
    }
    setLoading(false);
  };

  return (
    <div style={{ padding: "8px 0" }}>
      <div
        {...pressable(() => { if (!loading) void handleToggle(); }, { checked: enabled })}
        style={{ display: "flex", alignItems: "center", gap: 10, fontSize: FS.xs, color: TEXT_MUTED, cursor: loading ? "wait" : "pointer" }}
      >
        <Switch on={enabled} width={34} style={{ opacity: loading ? 0.5 : 1 }} />
        {t("logs.push")}
      </div>
      {problem && <PanelNote testId="push-problem">{problem}</PanelNote>}
    </div>
  );
}

/** The disclosure triangle both the section header and the group headers turn. */
function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={TEXT_MUTED} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ transform: open ? "rotate(90deg)" : "none", transition: "transform 0.15s", flexShrink: 0 }}>
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );
}

function SubscriptionsSection({ disabled, onChange }: { disabled: Set<string>; onChange: (next: Set<string>) => void }) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);

  return (
    <div style={{ borderBottom: `1px solid ${PANEL_BORDER}`, marginBottom: 8 }}>
      <div
        data-testid="logs-subscriptions"
        className="touch-row"
        {...pressable(() => setExpanded((e) => !e), { expanded })}
        style={{ display: "flex", alignItems: "center", gap: 8, fontSize: FS.xs, color: TEXT_MUTED, cursor: "pointer", padding: "8px 0" }}
      >
        <Chevron open={expanded} />
        {t("logs.subscriptions")}
      </div>
      {expanded && (
        <div style={{ display: "flex", flexDirection: "column", gap: 2, paddingBottom: 8 }}>
          {LOG_GROUPS.map((group) => (
            <SubscriptionGroup key={group.titleKey} group={group} disabled={disabled} onChange={onChange} />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * One family of log types, collapsed by default.
 *
 * The header switch reads on when any member is on, so it can only ever mean "there is
 * something here to silence" or "there is nothing here at all". Pressing it therefore
 * silences the whole group, and pressing it again restores every member rather than the
 * subset that happened to be on before - the group switch has nowhere to remember that,
 * and the count next to it is what tells the player a group is partly muted.
 */
function SubscriptionGroup({ group, disabled, onChange }: { group: LogGroup; disabled: Set<string>; onChange: (next: Set<string>) => void }) {
  const t = useT();
  const f = useFmt();
  const [expanded, setExpanded] = useState(false);

  const enabledCount = group.types.filter((type) => !disabled.has(type)).length;
  const anyEnabled = enabledCount > 0;

  const toggleGroup = () => {
    const next = new Set(disabled);
    for (const type of group.types) {
      if (anyEnabled) next.add(type);
      else next.delete(type);
    }
    onChange(next);
  };

  const toggleType = (type: string) => {
    const next = new Set(disabled);
    if (next.has(type)) next.delete(type);
    else next.add(type);
    onChange(next);
  };

  return (
    <div>
      <div
        data-testid={`log-group-${groupId(group)}`}
        // The switch shows its state as a background colour and a knob offset, which a
        // test can only read back by asserting on styling. This is the same state as a
        // string, for log-subscriptions.spec.ts.
        data-on={anyEnabled}
        className="touch-row"
        {...pressable(() => setExpanded((e) => !e), { expanded })}
        style={{ display: "flex", alignItems: "center", gap: 8, fontSize: FS.xs, color: anyEnabled ? TEXT_COLOR : TEXT_FAINT, cursor: "pointer", padding: "5px 0" }}
      >
        <Chevron open={expanded} />
        <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t(group.titleKey)}</span>
        {/* Digits, so no catalogue entry: the header switch reads on when any member is
            on, which cannot distinguish a fully subscribed group from a mostly muted one.
            This is what says which. */}
        <span style={{ color: TEXT_GHOST, fontSize: FS.xs, flexShrink: 0 }}>
          {`${f.n(enabledCount)}/${f.n(group.types.length)}`}
        </span>
        {/* The switch sits inside the header's click target, so it has to keep its own
            press from also collapsing the group it belongs to. */}
        <span
          data-testid={`log-group-switch-${groupId(group)}`}
          aria-label={t(group.titleKey)}
          className="touch-hit"
          {...pressable(toggleGroup, { checked: anyEnabled })}
          style={{ display: "flex", alignItems: "center", flexShrink: 0 }}
        >
          <Switch on={anyEnabled} width={30} />
        </span>
      </div>
      {expanded && group.types.map((type) => {
        const enabled = !disabled.has(type);
        const color = logColorMap[type] || TEXT_MUTED;
        return (
          <div
            key={type}
            data-testid={`log-sub-${type}`}
            data-on={enabled}
            className="touch-row"
            {...pressable(() => toggleType(type), { checked: enabled })}
            style={{ display: "flex", alignItems: "center", gap: 10, fontSize: FS.xs, color: enabled ? TEXT_COLOR : TEXT_FAINT, cursor: "pointer", padding: "4px 0 4px 20px" }}
          >
            <span style={{ flexShrink: 0, display: "flex", alignItems: "center", opacity: enabled ? 1 : 0.4 }}><LogIcon type={type} color={color} /></span>
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{logTitle(type, t)}</span>
            <Switch on={enabled} width={30} />
          </div>
        );
      })}
    </div>
  );
}

function LogIcon({ type, color }: { type: string; color: string }) {
  const props = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (type) {
    case LOG_TYPE_ATTACKED:
      return <svg {...props}><path d="M14.5 17.5L3 6V3h3l11.5 11.5" /><path d="M13 7l4-4 4 4-4 4" /><path d="M7 13l-4 4 4 4 4-4" /></svg>;
    case LOG_TYPE_CONQUERED:
      return <svg {...props}><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><line x1="4" y1="22" x2="4" y2="15" /></svg>;
    case LOG_TYPE_LOST:
      return <svg {...props}><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>;
    case LOG_TYPE_CLAN_INVITE:
      return <svg {...props}><path d="M17 21v-2a4 4 0 0 0-3-3.87" /><path d="M7 21v-2a4 4 0 0 1 3-3.87" /><circle cx="12" cy="7" r="4" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case LOG_TYPE_CLAN_JOINED:
      return <svg {...props}><polyline points="20 6 9 17 4 12" /></svg>;
    case LOG_TYPE_CLAN_KICKED:
      return <svg {...props}><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>;
    case LOG_TYPE_GAVE:
    case LOG_TYPE_RECEIVED:
      // A gift box. One icon for both directions: the colour and the title say which way
      // the body went, and two mirrored boxes would read as the same picture anyway.
      return <svg {...props}><rect x="3" y="8" width="18" height="13" rx="1" /><path d="M3 12h18" /><path d="M12 8v13" /><path d="M12 8S9.5 3 7.5 3a2.5 2.5 0 0 0 0 5z" /><path d="M12 8s2.5-5 4.5-5a2.5 2.5 0 0 1 0 5z" /></svg>;
    case LOG_TYPE_SUPPORTED:
      return <svg {...props}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>;
    case LOG_TYPE_SUN_ATTACKED:
      return <svg {...props}><path d="M14.5 17.5L3 6V3h3l11.5 11.5" /><path d="M13 7l4-4 4 4-4 4" /><path d="M7 13l-4 4 4 4 4-4" /></svg>;
    case LOG_TYPE_SUN_CONQUERED:
      return <svg {...props}><circle cx="12" cy="12" r="8" /><path d="M12 2v3" /><path d="M12 19v3" /><path d="M2 12h3" /><path d="M19 12h3" /></svg>;
    case LOG_TYPE_SUN_LOST:
      return <svg {...props}><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></svg>;
    case LOG_TYPE_SUN_SUPPORTED:
      return <svg {...props}><path d="M12 3l1.5 4.5H18l-3.5 2.5L16 15l-4-2.5L8 15l1.5-5L6 7.5h4.5L12 3z" /></svg>;
    case LOG_TYPE_INCOMING:
      return <svg {...props}><path d="M12 2v10" /><path d="M8 8l4 4 4-4" /><path d="M4 18h16" /><path d="M4 22h16" /></svg>;
    case LOG_TYPE_SUN_INCOMING:
      return <svg {...props}><path d="M12 2v10" /><path d="M8 8l4 4 4-4" /><circle cx="12" cy="19" r="3" /></svg>;
    case LOG_TYPE_BH_ATTACKED:
    case LOG_TYPE_BH_LOST:
      return <svg {...props}><circle cx="12" cy="12" r="4" /><path d="M12 2a10 10 0 0 1 0 20" /><line x1="2" y1="2" x2="7" y2="7" /></svg>;
    case LOG_TYPE_BH_CONQUERED:
    case LOG_TYPE_BH_SUPPORTED:
      return <svg {...props}><circle cx="12" cy="12" r="4" /><ellipse cx="12" cy="12" rx="10" ry="4" /></svg>;
    case LOG_TYPE_BH_INCOMING:
      return <svg {...props}><path d="M12 2v9" /><path d="M8 7l4 4 4-4" /><circle cx="12" cy="18" r="3" /><ellipse cx="12" cy="18" rx="8" ry="3" /></svg>;
    case LOG_TYPE_METEORITE:
      return <svg {...props}><circle cx="15" cy="9" r="5" /><path d="M9 15l-6 6" /><path d="M6 14l-3 3" /><path d="M10 18l-3 3" /></svg>;
    case LOG_TYPE_REFERRAL:
      return <svg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" y1="8" x2="19" y2="14" /><line x1="22" y1="11" x2="16" y2="11" /></svg>;
    case LOG_TYPE_COMMAND:
      // Sliders, matching the top-bar icon that opens the Command Center.
      return <svg {...props}><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></svg>;
    case LOG_TYPE_WATCH:
      // A bell: a watch only ever tells you something.
      return <svg {...props}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg>;
    default:
      return <svg {...props}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /></svg>;
  }
}

const logColorMap: Record<string, string> = {
  [LOG_TYPE_ATTACKED]: TONE_DANGER,
  [LOG_TYPE_CONQUERED]: TONE_SUCCESS,
  [LOG_TYPE_LOST]: TONE_DANGER,
  [LOG_TYPE_CLAN_INVITE]: ACCENT,
  [LOG_TYPE_CLAN_JOINED]: TONE_SUCCESS,
  [LOG_TYPE_CLAN_KICKED]: TONE_DANGER,
  [LOG_TYPE_CLAN_NAP]: ACCENT,
  [LOG_TYPE_SUPPORTED]: TONE_SUCCESS,
  // Per body type in Default: suns a warm orange and yellow, black holes one step further
  // up the same ramp, the objective they sit above and the loss the player most needs to
  // notice. The colour vision modes fold these into bad / good / incoming (palette.ts).
  [LOG_TYPE_SUN_ATTACKED]: cssVar.logSunBad,
  [LOG_TYPE_SUN_CONQUERED]: cssVar.logSunGood,
  [LOG_TYPE_SUN_LOST]: cssVar.logSunBad,
  [LOG_TYPE_SUN_SUPPORTED]: cssVar.logSunGood,
  [LOG_TYPE_INCOMING]: cssVar.logIncoming,
  [LOG_TYPE_SUN_INCOMING]: cssVar.logIncoming,
  [LOG_TYPE_BH_ATTACKED]: cssVar.logBhBad,
  [LOG_TYPE_BH_CONQUERED]: cssVar.logBhGood,
  [LOG_TYPE_BH_LOST]: cssVar.logBhBad,
  [LOG_TYPE_BH_SUPPORTED]: cssVar.logBhGood,
  [LOG_TYPE_BH_INCOMING]: cssVar.logBhIncoming,
  [LOG_TYPE_METEORITE]: cssVar.meteorite,
  [LOG_TYPE_REFERRAL]: TONE_SUCCESS,
  [LOG_TYPE_COMMAND]: ACCENT,
  [LOG_TYPE_WATCH]: ACCENT,
  // Same pair as clan_joined / clan_kicked: gaining reads green, parting with something
  // reads as the neutral clan colour rather than danger — it was deliberate.
  [LOG_TYPE_GAVE]: ACCENT,
  [LOG_TYPE_RECEIVED]: TONE_SUCCESS,
};


/// Log types the panel must not navigate from. Clan logs are about people; a Command
/// Center summary covers the whole empire and carries (0, 0) as its position.
const NON_SPATIAL_LOG_TYPES = new Set<string>([
  LOG_TYPE_CLAN_INVITE,
  LOG_TYPE_CLAN_JOINED,
  LOG_TYPE_CLAN_KICKED,
  LOG_TYPE_COMMAND,
]);


function LogCard({ logType, detail, where, timestamp, onClick, t, f }: { logType: string; detail: string; where?: string; timestamp: { toMillis(): bigint }; onClick?: () => void; t: TFunc; f: Fmt }) {
  const color = logColorMap[logType] || TEXT_MUTED;
  const timeAgo = f.ago(Number(timestamp.toMillis()));
  // On a touchscreen the card is not one big button: tapping it to read the detail used to
  // jump the camera and, on a phone, close the panel with the text still unread. There the
  // detail wraps to three lines and the jump has its own button. A mouse keeps the
  // whole-card click, with the full text in the tooltip.
  const touch = isTouchDevice();
  const cardClick = onClick && !touch ? onClick : undefined;

  return (
    <PanelBox
      {...(cardClick
        ? {
            ...pressable(cardClick),
            onMouseOver: (e: React.MouseEvent<HTMLDivElement>) => (e.currentTarget.style.background = ROW_ACTIVE),
            onMouseOut: (e: React.MouseEvent<HTMLDivElement>) => (e.currentTarget.style.background = PANEL_BG),
          }
        : {})}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "8px 10px",
        cursor: cardClick ? "pointer" : "default",
        transition: "background 0.15s",
      }}
    >
      <span style={{ flexShrink: 0, display: "flex", alignItems: "center" }}><LogIcon type={logType} color={color} /></span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ color, fontSize: FS.sm, fontWeight: 600 }}>
          {logTitle(logType, t)}
        </div>
        <div
          title={detail}
          style={{
            color: TEXT_MUTED,
            fontSize: FS.sm,
            overflow: "hidden",
            ...(touch
              ? { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 3, overflowWrap: "anywhere" }
              : { textOverflow: "ellipsis", whiteSpace: "nowrap" }),
          }}
        >
          {detail}
        </div>
        {where && <div data-testid="log-where" style={{ color: TEXT_GHOST, fontSize: FS.xs }}>{where}</div>}
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4, flexShrink: 0 }}>
        <span style={{ color: TEXT_GHOST, fontSize: FS.xs, whiteSpace: "nowrap" }}>
          {timeAgo}
        </span>
        {onClick && (
          <button
            onClick={(e) => { e.stopPropagation(); onClick(); }}
            data-testid="log-show-on-map"
            title={t("logs.showOnMap")}
            aria-label={t("logs.showOnMap")}
            style={{ ...panelButtonStyle({ tone: "neutral", size: "sm" }), display: "inline-flex", alignItems: "center", gap: 4 }}
          >
            <MapPin size={14} aria-hidden="true" />
            {t("logs.show")}
          </button>
        )}
      </div>
    </PanelBox>
  );
}

