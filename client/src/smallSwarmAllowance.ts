import { RATE_BUCKET_SMALL_SWARM, SMALL_SWARM_ALLOWANCE, SMALL_SWARM_REGEN_MS } from "./balance.generated";

/**
 * The small-swarm allowance: how many NEW small swarms the account's manual sends (single,
 * multi-body or Command Center) may still create. Mirror of `allowance_left` in the server's
 * rate_bucket.rs, read from the account's own `player_rate_meter` row for
 * `RATE_BUCKET_SMALL_SWARM`. No row means the player has never spent from it: full.
 *
 * The server is the authority and simply holds back the small entries past what is left;
 * this exists so the client can say so instead of those planets silently staying put.
 */
export function smallSwarmsLeft(
  row: { tokens: number; tickMs: bigint | number } | undefined,
  nowMs: number,
): number {
  if (!row) return SMALL_SWARM_ALLOWANCE;
  if (row.tokens >= SMALL_SWARM_ALLOWANCE) return SMALL_SWARM_ALLOWANCE;
  const elapsed = Math.max(0, nowMs - Number(row.tickMs));
  return Math.min(SMALL_SWARM_ALLOWANCE, row.tokens + Math.floor(elapsed / SMALL_SWARM_REGEN_MS));
}

export { RATE_BUCKET_SMALL_SWARM };
