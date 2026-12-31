// The player's own referral code and its counts. `referral_code2` and `referral2` are
// private tables (a code and its counts must be readable only by their owner, and `public`
// in SpacetimeDB is table-wide, so any client could otherwise read everyone's), so instead
// of a live subscription they come from `/api/invite-code`, fetched on demand: when the
// skins panel opens, and when a clip is shared.
import type { DbConnection } from "./generated";
import type { ReferralRow } from "./referral";
import { safeLocal, TOKEN_KEY } from "./storage";

export interface InviteData {
  code: string | null;
  rows: ReferralRow[];
}

/** Issue a code if the player has none yet, then read it back. Null when the request fails. */
export async function fetchInviteCode(conn: DbConnection): Promise<InviteData | null> {
  // Idempotent, and resolves once committed (like the other reducer calls this codebase
  // awaits), so the fetch below always sees a code if one is possible.
  await conn.reducers.ensureReferralCode({});
  const token = safeLocal.getItem(TOKEN_KEY);
  const res = await fetch("/api/invite-code", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token }),
  });
  if (!res.ok) return null;
  const data = await res.json();
  return { code: data.code ?? null, rows: data.rows ?? [] };
}
