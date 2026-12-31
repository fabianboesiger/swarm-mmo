// Server-rendered /leaderboard, built from live game data via the SpacetimeDB SQL
// endpoint and cached briefly so crawlers don't hammer the DB. Ranking is delegated
// to the pure functions in ../leaderboard so the page and the in-game panel stay in
// sync. Imported only by the Express server, which injects its own SQL client.
import express from "express";
import { sendHtml } from "./http.js";
import { renderLeaderboard } from "./pages/Leaderboard.js";
import type { Locale } from "./i18n/locales.js";
import { decodeRows, identityCell, numberCell } from "../sqlRows.js";
import {
  rankPlayers,
  rankClans,
  type RankedClan,
  type RankedPlayer,
  type RankPlayerInput,
  type RankClanInput,
  type RankMemberInput,
} from "../leaderboard.js";

const TOP_N = 100;
const TTL_MS = 5 * 60 * 1000;
/** How long a failed read is answered with the updating notice before the next attempt. */
const ERROR_TTL_MS = 30 * 1000;

/** Runs one query on SpacetimeDB's `/sql` endpoint and returns the parsed body. */
export type SqlQuery = (sql: string) => Promise<unknown>;

/** The ranked lists, before they are rendered into any particular language. */
interface LeaderboardData {
  players: RankedPlayer[];
  clans: RankedClan[];
}

/** `data` is null after a failed read. */
interface CachedData {
  data: LeaderboardData | null;
  expires: number;
}

/**
 * The four scans, cached once for the whole process.
 *
 * Deliberately module-level rather than per router: `mountSsrRoutes` builds one router per
 * locale, so a cache living inside `createLeaderboardRouter` ran the same four unbounded
 * scans once per locale for byte-identical data. Only the rendered HTML is per locale.
 *
 * `inFlight` is what stops seven locales missing at once from firing 28 queries: the
 * first miss owns the fetch and the rest await it.
 */
let dataCache: CachedData | null = null;
let inFlight: Promise<CachedData> | null = null;

/**
 * Drop the shared cache. Called from `connectServiceAccount`'s `onConnect` in `server.ts`
 * whenever the service socket (re)connects, since a fresh connection means the rows behind
 * it may no longer match what is cached — most visibly right after the e2e harness resets
 * the database in place on a still-running SpacetimeDB process.
 */
export function resetLeaderboardCache(): void {
  dataCache = null;
  inFlight = null;
}

async function fetchLeaderboardData(sql: SqlQuery): Promise<LeaderboardData> {
  const query = async (text: string) => decodeRows(await sql(text));

  const [playerRows, scoreRows, clanRows, memberRows] = await Promise.all([
    // `eliminated` is not selected: the WHERE already guarantees it is false for every row
    // returned, so reading it back would be a column of one repeated value.
    query("SELECT identity, username, total_energy FROM player WHERE eliminated = false"),
    query("SELECT identity, total_energy FROM player_score"),
    query("SELECT clan_id, name FROM clan2"),
    query("SELECT clan_id, player_id FROM clan_member2"),
  ]);

  // Lifetime energy lives on `player_score`; `player.total_energy` is the retired
  // column it was split out of, and is the fallback for anyone the backfill has not
  // reached. Same rule as the module's `total_energy_of` and the in-game panel.
  const scoreByPlayer = new Map<string, number>();
  for (const r of scoreRows) {
    const identity = identityCell(r.identity);
    if (identity) scoreByPlayer.set(identity, numberCell(r.total_energy));
  }

  const players: RankPlayerInput[] = playerRows
    .map((r) => {
      const identity = identityCell(r.identity);
      return identity
        ? {
            identity,
            username: typeof r.username === "string" ? r.username : "",
            totalEnergy: scoreByPlayer.get(identity) ?? numberCell(r.total_energy),
            eliminated: false,
          }
        : null;
    })
    .filter((p): p is RankPlayerInput => p !== null);

  const clans: RankClanInput[] = clanRows.map((r) => ({
    id: numberCell(r.clan_id),
    name: typeof r.name === "string" ? r.name : "",
  }));

  const members: RankMemberInput[] = memberRows
    .map((r) => {
      const playerId = identityCell(r.player_id);
      return playerId ? { clanId: numberCell(r.clan_id), playerId } : null;
    })
    .filter((m): m is RankMemberInput => m !== null);

  return {
    players: rankPlayers(players, clans, members).slice(0, TOP_N),
    clans: rankClans(players, clans, members).slice(0, TOP_N),
  };
}

/** The cached standings, read again once they expire. Never rejects; see `CachedData`. */
function leaderboardData(sql: SqlQuery): Promise<CachedData> {
  if (dataCache && dataCache.expires > Date.now()) return Promise.resolve(dataCache);
  if (inFlight) return inFlight;

  const read: Promise<CachedData> = fetchLeaderboardData(sql)
    .then((data) => ({ data, expires: Date.now() + TTL_MS }))
    .catch((err: unknown) => {
      console.error("Leaderboard read failed:", err instanceof Error ? err.message : err);
      // Remembered briefly, so a DB blip doesn't turn into a fetch storm.
      return { data: null, expires: Date.now() + ERROR_TTL_MS };
    })
    .then((result) => {
      // Unless the cache was reset meanwhile: these rows are then from the old database.
      if (inFlight === read) {
        dataCache = result;
        inFlight = null;
      }
      return result;
    });
  inFlight = read;
  return read;
}

export function createLeaderboardRouter(locale: Locale, sql: SqlQuery): express.Router {
  const router = express.Router();
  // Keyed on the cached read it was rendered from, so it can never outlive it.
  let page: { from: CachedData; html: string } | null = null;

  router.get("/leaderboard", async (_req, res) => {
    const cached = await leaderboardData(sql);
    if (page?.from !== cached) {
      // Never 500 for a crawler: without data, a valid page with an updating notice.
      const { data } = cached;
      page = { from: cached, html: renderLeaderboard(locale, data?.players ?? [], data?.clans ?? [], data === null) };
    }
    // Caches hold it for as long as this process will.
    const maxAge = Math.max(0, Math.round((cached.expires - Date.now()) / 1000));
    sendHtml(res, page.html, `public, max-age=${maxAge}`);
  });

  return router;
}
