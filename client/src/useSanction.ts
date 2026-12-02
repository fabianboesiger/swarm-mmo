import { useEffect, useState } from "react";
import { DbConnection } from "./generated";
import { useDbChange } from "./useDbChange";
import { hexOf } from "./identityHex";
import { serverNow } from "./serverClock";
import { sanctionStatus, type SanctionStatus } from "./moderation";

/** How often an expiring ban or mute is re-checked against the clock. */
const TICK_MS = 15_000;

/** The ban and mute in effect on `hex` right now, re-read as the row or the clock moves. */
export function useSanction(conn: DbConnection, hex: string): SanctionStatus {
  useDbChange([conn.db.sanction]);
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), TICK_MS);
    return () => window.clearInterval(id);
  }, []);
  const row = [...conn.db.sanction.iter()].find((s) => hexOf(s.identity) === hex);
  return sanctionStatus(row, serverNow());
}

