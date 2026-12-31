// Server-rendered /leaderboard, built from live game data via the SpacetimeDB SQL
// endpoint and cached briefly so crawlers don't hammer the DB. Ranking is delegated
// to the pure functions in ../leaderboard so the page and the in-game panel stay in
// sync. Imported only by the Express server (config is injected, not read from env).
import express from "express";
import { renderLeaderboard } from "./pages/Leaderboard.js";
import type { Locale } from "./i18n/locales.js";
import { decodeRows, identityCell, numberCell } from "../sqlRows.js";
import {
  rankPlayers,
  rankClans,
  type RankPlayerInput,
  type RankClanInput,
  type RankMemberInput,
} from "../leaderboard.js";

const TOP_N = 100;

export interface LeaderboardConfig {
  /** http(s):// base URL of the SpacetimeDB instance (SQL is POSTed here). */
  internalUrl: string;
  /** SpacetimeDB module/database name. */
  moduleName: string;
  /** Service bearer token with read access. */
  serviceToken: string;
  /** Cache TTL in ms (default 5 min). */
  ttlMs?: number;
  /** Per-query deadline in ms (default 5 s). */
  timeoutMs?: number;
}

/** The ranked lists, before they are rendered into any particular language. */
interface LeaderboardData {
  players: RankPlayerInput[];
  clans: RankClanInput[];
  members: RankMemberInput[];
}

/**
 * The four scans, cached once for the whole process.
 *
 * Deliberately module-level rather than per router: `mountSsrRoutes` builds one router per
 * locale, so a cache living inside `createLeaderboardRouter` ran the same four unbounded
 * scans once per locale for byte-identical data. The rendered HTML still differs per locale
 * and stays cached per router; only the query results are shared.
 *
 * `inFlight` is what stops five locales missing at once from firing twenty queries: the
 * first miss owns the fetch and the rest await it.
 */
let dataCache: { data: LeaderboardData; expires: number } | null = null;
let inFlight: Promise<LeaderboardData> | null = null;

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

async function fetchLeaderboardData(config: LeaderboardConfig): Promise<LeaderboardData> {
  const sqlUrl = `${config.internalUrl}/v1/database/${config.moduleName}/sql`;

  async function query(sql: string): Promise<Record<string, unknown>[]> {
    const res = await fetch(sqlUrl, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${config.serviceToken}`,
        "Content-Type": "text/plain",
      },
      body: sql,
      // Bounded so a stalled DB can't pile up sockets behind the cache miss.
      signal: AbortSignal.timeout(config.timeoutMs ?? 5000),
    });
    if (!res.ok) throw new Error(`SQL ${res.status} ${res.statusText}`);
    return decodeRows(await res.json());
  }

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

  return { players, clans, members };
}

function leaderboardData(config: LeaderboardConfig, ttlMs: number): Promise<LeaderboardData> {
  const now = Date.now();
  if (dataCache && dataCache.expires > now) return Promise.resolve(dataCache.data);
  if (inFlight) return inFlight;

  inFlight = fetchLeaderboardData(config)
    .then((data) => {
      dataCache = { data, expires: Date.now() + ttlMs };
      return data;
    })
    .finally(() => {
      // Cleared either way: on failure the next request should retry rather than await a
      // promise that has already rejected.
      inFlight = null;
    });
  return inFlight;
}

export function createLeaderboardRouter(
  locale: Locale,
  config: LeaderboardConfig,
): express.Router {
  const router = express.Router();
  const ttlMs = config.ttlMs ?? 5 * 60 * 1000;
  let cache: { html: string; expires: number } | null = null;

  async function buildHtml(): Promise<string> {
    const { players, clans, members } = await leaderboardData(config, ttlMs);
    const rankedPlayers = rankPlayers(players, clans, members).slice(0, TOP_N);
    const rankedClans = rankClans(players, clans, members).slice(0, TOP_N);
    return renderLeaderboard(locale, rankedPlayers, rankedClans);
  }

  /** Send `html`, telling caches to hold it for as long as this process will. */
  function send(res: express.Response, html: string, maxAgeMs: number): void {
    res.setHeader("Cache-Control", `public, max-age=${Math.round(maxAgeMs / 1000)}`);
    res.type("html").send(html);
  }

  router.get("/leaderboard", async (_req, res) => {
    const now = Date.now();
    if (cache && cache.expires > now) {
      send(res, cache.html, cache.expires - now);
      return;
    }
    try {
      const html = await buildHtml();
      cache = { html, expires: now + ttlMs };
      send(res, html, ttlMs);
    } catch (err) {
      console.error("Leaderboard render failed:", err instanceof Error ? err.message : err);
      // Never 500 for a crawler — serve a valid page with an updating notice, and
      // briefly cache it so a DB blip doesn't turn into a fetch storm. The short TTL goes
      // out on the header too, so a shared cache does not hold the notice for five minutes.
      const html = renderLeaderboard(locale, [], [], true);
      const errorTtlMs = 30 * 1000;
      cache = { html, expires: now + errorTtlMs };
      send(res, html, errorTtlMs);
    }
  });

  return router;
}
