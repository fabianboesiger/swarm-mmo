// What happened while the player was away, from their own log rows. Pure, so the counting
// is tested without a connection; AwayRecap.tsx renders it.

/** Away for less than this and nothing is summarised: a tab switch, not a return. */
export const AWAY_RECAP_MIN_MS = 5 * 60_000;
/** Where the last moment the game was on screen is kept. */
export const LAST_SEEN_KEY = "swarm_last_seen_at";

/** Bodies of every kind taken and lost, by log type. */
const TAKEN = new Set(["conquered", "sun_conquered", "bh_conquered", "received", "meteorite"]);
const LOST = new Set(["lost", "sun_lost", "bh_lost", "gave"]);
const ATTACKED = new Set(["attacked", "sun_attacked", "bh_attacked"]);

export interface AwayLog {
  logType: string;
  /** Unix ms. */
  at: number;
  /** How many events the row stands for (repeats are merged into one row). */
  count: number;
}

export interface AwayRecap {
  awayMs: number;
  taken: number;
  lost: number;
  attacked: number;
  /** Probes made at the current rate over the time away, rounded down. An estimate: the
   *  rate may have changed while away. */
  produced: number;
}

/** The recap for a return at `now` after last being seen at `lastSeen`, or null when the
 *  absence was too short to be worth one. */
export function awayRecap(logs: readonly AwayLog[], lastSeen: number, now: number, perMinute: number): AwayRecap | null {
  const awayMs = now - lastSeen;
  if (!(lastSeen > 0) || awayMs < AWAY_RECAP_MIN_MS) return null;
  let taken = 0;
  let lost = 0;
  let attacked = 0;
  for (const l of logs) {
    if (l.at <= lastSeen) continue;
    if (TAKEN.has(l.logType)) taken += l.count;
    else if (LOST.has(l.logType)) lost += l.count;
    else if (ATTACKED.has(l.logType)) attacked += l.count;
  }
  return { awayMs, taken, lost, attacked, produced: Math.floor((perMinute * awayMs) / 60_000) };
}
