import { useEffect, useMemo, useState } from "react";
import { useT, useFmt } from "./i18n";
import { DbConnection } from "./generated";
import SidePanel from "./SidePanel";
import { CYAN } from "./constants";
import {
  PanelEmpty,
  PanelPager,
  PANEL_ROW_ACTIVE,
  TabList,
  TEXT_FAINT,
  TEXT_GHOST,
  TEXT_MUTED,
  TEXT_STRONG,
} from "./PanelUI";
import { useDbChange } from "./useDbChange";
import { setLeaderboardSubscription } from "./db";
import { rankPlayers, rankClans } from "./leaderboard";
import { hexOf } from "./identityHex";

const PAGE_SIZE = 20;

type Tab = "players" | "clans";

export default function LeaderboardPanel({
  conn,
  myIdentity,
  open,
  onClose,
  onFocusIdentity,
}: {
  conn: DbConnection;
  myIdentity: string;
  open: boolean;
  onClose: () => void;
  onFocusIdentity: (identity: string) => void;
}) {
  const t = useT();
  const [page, setPage] = useState(0);
  const [tab, setTab] = useState<Tab>("players");
  const dbVersion = useDbChange([
    conn.db.player,
    conn.db.player_score,
    conn.db.clan2,
    conn.db.clan_member2,
  ]);

  // Lifetime energy is only streamed while this panel is open, because it is rewritten
  // every 60 s for every sun owner in the world. See `setLeaderboardSubscription`.
  useEffect(() => {
    setLeaderboardSubscription(open);
    return () => setLeaderboardSubscription(false);
  }, [open]);

  const { players, clans } = useMemo(() => {
    // Map DB rows into the plain shapes shared with the server-rendered
    // /leaderboard page, then rank via the pure functions in ./leaderboard.
    const scoreByPlayer = new Map<string, number>();
    for (const s of conn.db.player_score.iter()) {
      scoreByPlayer.set(hexOf(s.identity), Number(s.totalEnergy));
    }
    const playerInputs = [...conn.db.player.iter()].map((p) => ({
      identity: hexOf(p.identity),
      username: p.username,
      // Falls back to the retired `player.total_energy` for anyone without a score row
      // yet, mirroring the server's `total_energy_of`. That covers the window between
      // publishing the split and `migration_update` backfilling, and the frames after
      // open before the subscription above has applied.
      totalEnergy: scoreByPlayer.get(hexOf(p.identity)) ?? Number(p.totalEnergy),
      eliminated: p.eliminated,
    }));
    const clanInputs = [...conn.db.clan2.iter()].map((c) => ({
      id: Number(c.clanId),
      name: c.name,
    }));
    const memberInputs = [...conn.db.clan_member2.iter()].map((m) => ({
      clanId: Number(m.clanId),
      playerId: hexOf(m.playerId),
    }));

    return {
      players: rankPlayers(playerInputs, clanInputs, memberInputs),
      clans: rankClans(playerInputs, clanInputs, memberInputs),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conn, dbVersion]);

  const items = tab === "players" ? players : clans;
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const clamped = Math.min(page, totalPages - 1);

  return (
    <SidePanel title={t("panel.leaderboard")} open={open} onClose={onClose}>
      {/* Tab toggle */}
      <TabList
        label={t("panel.leaderboard")}
        value={tab}
        onSelect={(id) => { setTab(id); setPage(0); }}
        style={{ marginBottom: 8 }}
        tabs={[
          { id: "players", label: t("ranks.tabPlayers") },
          { id: "clans", label: t("ranks.tabClans") },
        ]}
      />

      {tab === "players" && <PlayersTable players={players} page={clamped} myIdentity={myIdentity} onFocusIdentity={onFocusIdentity} />}
      {tab === "clans" && <ClansTable clans={clans} page={clamped} />}

      {items.length === 0 && (
        <PanelEmpty>{tab === "players" ? t("ranks.noPlayers") : t("ranks.noClans")}</PanelEmpty>
      )}

      <PanelPager page={clamped} totalPages={totalPages} onPage={setPage} />
    </SidePanel>
  );
}

function PlayersTable({
  players,
  page,
  myIdentity,
  onFocusIdentity,
}: {
  players: { identity: string; username: string; energy: number; clanName: string | null }[];
  page: number;
  myIdentity: string;
  onFocusIdentity: (identity: string) => void;
}) {
  const t = useT();
  const fmt = useFmt();
  const pageSlice = players.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  return (
    // Fixed layout with set widths for the number columns: in auto layout a cell's
    // max-width is advisory, so a long clan tag and username pushed the table wider than a
    // phone and the panel scrolled sideways. Here the name column takes what is left and
    // ellipsizes.
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.82rem", tableLayout: "fixed" }}>
      <thead>
        <tr style={{ color: TEXT_GHOST, fontSize: "0.7rem", textAlign: "right" }}>
          <th scope="col" style={{ textAlign: "right", padding: "2px 4px", fontWeight: 400, width: 32 }}>
            <span aria-hidden="true">#</span>
            <span className="sr-only">{t("a11y.rank")}</span>
          </th>
          <th scope="col" style={{ textAlign: "left", padding: "2px 8px", fontWeight: 400 }}>{t("ranks.player")}</th>
          <th scope="col" style={{ textAlign: "right", padding: "2px 8px", fontWeight: 400, width: 88 }}>{t("ranks.energy")}</th>
        </tr>
      </thead>
      <tbody>
        {pageSlice.map((p, i) => {
          const rank = page * PAGE_SIZE + i + 1;
          const isMe = p.identity === myIdentity;
          return (
            <tr
              key={p.identity}
              className="touch-row"
              // The whole row opens the player for a pointer: on a phone the name cell alone
              // is a narrow target between the rank and the energy. The keyboard and screen
              // reader route is the button in the name cell; the row keeps its table role,
              // so a screen reader still reads each cell with its column header.
              onClick={() => onFocusIdentity(p.identity)}
              style={{
                cursor: "pointer",
                background: isMe ? PANEL_ROW_ACTIVE : "transparent",
                borderRadius: 4,
              }}
            >
              <td style={{ color: TEXT_GHOST, textAlign: "right", padding: "5px 4px" }}>{rank}</td>
              <td
                style={{
                  color: isMe ? CYAN : TEXT_STRONG,
                  fontWeight: isMe ? 600 : 400,
                  padding: "5px 8px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {p.clanName && (
                  <span
                    data-user-content
                    style={{ color: TEXT_FAINT, fontSize: "0.65rem", marginRight: 4 }}
                  >
                    [{p.clanName}]
                  </span>
                )}
                <button
                  className="inline-link"
                  data-user-content
                  onClick={(e) => { e.stopPropagation(); onFocusIdentity(p.identity); }}
                  style={{ font: "inherit", color: "inherit", background: "none", border: "none", padding: 0, cursor: "pointer" }}
                >
                  {p.username}
                </button>
                {isMe && <span className="sr-only"> {t("a11y.you")}</span>}
              </td>
              <td style={{ color: TEXT_MUTED, textAlign: "right", padding: "5px 8px" }}>
                {fmt.n(p.energy)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function ClansTable({
  clans,
  page,
}: {
  clans: { id: number; name: string; members: number; energy: number }[];
  page: number;
}) {
  const t = useT();
  const fmt = useFmt();
  const pageSlice = clans.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  return (
    // Fixed layout with set widths for the number columns: in auto layout a cell's
    // max-width is advisory, so a long clan tag and username pushed the table wider than a
    // phone and the panel scrolled sideways. Here the name column takes what is left and
    // ellipsizes.
    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.82rem", tableLayout: "fixed" }}>
      <thead>
        <tr style={{ color: TEXT_GHOST, fontSize: "0.7rem", textAlign: "right" }}>
          <th scope="col" style={{ textAlign: "right", padding: "2px 4px", fontWeight: 400, width: 32 }}>
            <span aria-hidden="true">#</span>
            <span className="sr-only">{t("a11y.rank")}</span>
          </th>
          <th scope="col" style={{ textAlign: "left", padding: "2px 8px", fontWeight: 400 }}>{t("ranks.clan")}</th>
          <th scope="col" style={{ textAlign: "right", padding: "2px 8px", fontWeight: 400, width: 76 }}>{t("ranks.members")}</th>
          <th scope="col" style={{ textAlign: "right", padding: "2px 8px", fontWeight: 400, width: 88 }}>{t("ranks.energy")}</th>
        </tr>
      </thead>
      <tbody>
        {pageSlice.map((c, i) => {
          const rank = page * PAGE_SIZE + i + 1;
          return (
            <tr key={c.id}>
              <td style={{ color: TEXT_GHOST, textAlign: "right", padding: "5px 4px" }}>{rank}</td>
              <td data-user-content style={{ color: CYAN, padding: "5px 8px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {c.name}
              </td>
              <td style={{ color: TEXT_MUTED, textAlign: "right", padding: "5px 8px" }}>
                {fmt.n(c.members)}
              </td>
              <td style={{ color: TEXT_MUTED, textAlign: "right", padding: "5px 8px" }}>
                {fmt.n(c.energy)}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
