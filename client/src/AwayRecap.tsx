import { useEffect, useState } from "react";
import type { DbConnection } from "./generated";
import { useFmt, useT } from "./i18n";
import { hexOf } from "./identityHex";
import { safeLocal } from "./storage";
import { summariseEmpire } from "./empireLive";
import { awayRecap, LAST_SEEN_KEY, type AwayRecap as Recap } from "./awaySummary";
import { useQuestProgress } from "./useQuestProgress";
import { belowTopBar } from "./constants";
import { panelButtonStyle, cardSurfaceStyle, CloseButton } from "./PanelUI";
import { cssVar } from "./palette";
import { FONT_DISPLAY, FS, TEXT_STRONG, Z_NOTICE } from "./theme";

/** How often the "last seen" mark is written while the game is on screen. */
const HEARTBEAT_MS = 30_000;
/** How long after a return the log rows are given to arrive before the recap is built. */
const SETTLE_MS = 2_500;

/**
 * The card a returning player sees after five minutes or more away: how long they were
 * gone, roughly how many probes their planets made, what they took and lost, and the next
 * goal while the tutorial is on. Built from their own log rows; dismissed with a tap.
 */
export default function AwayRecap({ conn, myIdentity, onShowGoal }: { conn: DbConnection; myIdentity: string; onShowGoal: () => void }) {
  const t = useT();
  const fmt = useFmt();
  const { current } = useQuestProgress(conn, myIdentity);
  const [recap, setRecap] = useState<Recap | null>(null);

  useEffect(() => {
    const mark = () => safeLocal.setItem(LAST_SEEN_KEY, String(Date.now()));
    let settle: number | undefined;
    const check = () => {
      const lastSeen = Number(safeLocal.getItem(LAST_SEEN_KEY) ?? 0);
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        const logs = [...conn.db.game_log2.iter()]
          .filter((l) => hexOf(l.playerId) === myIdentity)
          .map((l) => ({ logType: l.logType, at: Number(l.timestamp.toMillis()), count: Math.max(1, l.eventCount) }));
        const next = awayRecap(logs, lastSeen, Date.now(), summariseEmpire(conn, myIdentity).perMinute);
        // A short trip to another tab has no recap of its own and leaves an unread one up.
        setRecap((shown) => next ?? shown);
        mark();
      }, SETTLE_MS);
    };
    check();
    const beat = window.setInterval(() => { if (document.visibilityState === "visible") mark(); }, HEARTBEAT_MS);
    const onVisibility = () => (document.visibilityState === "hidden" ? mark() : check());
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", mark);
    return () => {
      window.clearTimeout(settle);
      window.clearInterval(beat);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", mark);
    };
  }, [conn, myIdentity]);

  if (!recap) return null;
  const minutes = Math.round(recap.awayMs / 60_000);
  const lines = [
    t("away.produced", fmt.n(recap.produced)),
    ...(recap.taken > 0 ? [t("away.taken", recap.taken)] : []),
    ...(recap.lost > 0 ? [t("away.lost", recap.lost)] : []),
    ...(recap.attacked > 0 && recap.lost === 0 ? [t("away.attacked", recap.attacked)] : []),
    ...(recap.taken === 0 && recap.lost === 0 && recap.attacked === 0 ? [t("away.quiet")] : []),
  ];
  return (
    <section
      data-testid="away-recap"
      aria-labelledby="away-recap-title"
      style={{
        position: "absolute",
        top: belowTopBar(8),
        left: "50%",
        transform: "translateX(-50%)",
        width: "min(92vw, 380px)",
        zIndex: Z_NOTICE,
        display: "flex",
        flexDirection: "column",
        gap: 10,
        padding: "12px 12px 12px 16px",
        ...cardSurfaceStyle,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <h2 id="away-recap-title" style={{ margin: 0, flex: 1, fontFamily: FONT_DISPLAY, fontSize: FS.lg, fontWeight: 600, color: TEXT_STRONG }}>
          {t("away.title", minutes)}
        </h2>
        <CloseButton onClick={() => setRecap(null)} />
      </div>
      <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4, fontSize: FS.md, lineHeight: 1.4 }}>
        {lines.map((line) => <li key={line} style={line === lines[0] ? { color: cssVar.success } : undefined}>{line}</li>)}
      </ul>
      {current && (
        <button
          data-testid="away-next-goal"
          onClick={() => { setRecap(null); onShowGoal(); }}
          style={{ ...panelButtonStyle({ filled: true, size: "lg" }), alignSelf: "stretch" }}
        >
          {t("away.nextGoal", t(`quest.${current.key}.goal` as Parameters<typeof t>[0]))}
        </button>
      )}
    </section>
  );
}
