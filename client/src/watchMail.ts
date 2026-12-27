// Watch emails: the queue the module writes (`watch_email_outbox`), drained by the web
// server. server.ts owns the timer and the real dependencies; everything that decides
// what happens to a row lives here so it can be tested with fakes.
//
// A row is owed, not an event: unlike a push notification it is still worth sending after
// a restart, so the queue is polled rather than subscribed, and a row leaves the table only
// once Resend has it (`ack_watch_email`) or it has gone stale.

import { createHmac, timingSafeEqual } from "crypto";
import {
  SUBJECT_BASE,
  SUBJECT_BLACK_HOLE,
  SUBJECT_PLANET,
  SUBJECT_SUN,
} from "./balance.generated.js";
import type { EmailRecipient, OutgoingMail } from "./mail.js";

/** How often server.ts polls the queue. */
export const WATCH_MAIL_POLL_MS = 15_000;
/** A row older than this is dropped unsent: a day-old alert describes a map that has moved on. */
export const WATCH_MAIL_MAX_AGE_MS = 60 * 60 * 1000;

export interface OutboxRow {
  id: bigint;
  playerHex: string;
  presetId: bigint;
  presetName: string;
  /** The catalogue's word for the subject, as the log line takes it. */
  subject: string;
  count: number;
  createdAtMs: number;
}

/** Mirrors the module's `command_subject_key`. */
export function subjectKey(wire: number): string {
  switch (wire) {
    case SUBJECT_SUN: return "sun";
    case SUBJECT_BLACK_HOLE: return "blackhole";
    case SUBJECT_BASE: return "base";
    case SUBJECT_PLANET:
    default: return "planet";
  }
}

// ── Signed links ──────────────────────────────────────────────────────────────
//
// `payload` travels in the clear (base64url) beside an HMAC of it. The new-galaxy
// unsubscribe link signs an email address; a watch link signs `watch:<preset>:<owner>`.
// An address can never parse as a watch payload, so one link cannot be replayed as the
// other.

export function signToken(secret: string, payload: string): string {
  const mac = createHmac("sha256", secret).update(payload).digest("hex");
  return `${Buffer.from(payload).toString("base64url")}.${mac}`;
}

/** The payload, or null when the token is malformed or its signature does not match. */
export function verifyToken(secret: string, token: string): string | null {
  const dot = token.lastIndexOf(".");
  if (dot < 0) return null;
  const signature = token.slice(dot + 1);
  if (!/^[0-9a-f]+$/i.test(signature)) return null;
  let payload: string;
  try {
    payload = Buffer.from(token.slice(0, dot), "base64url").toString("utf-8");
  } catch {
    return null;
  }
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  if (signature.length !== expected.length) return null;
  return timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex")) ? payload : null;
}

export function watchEmailPayload(presetId: bigint, ownerHex: string): string {
  return `watch:${presetId}:${ownerHex.toLowerCase()}`;
}

export function parseWatchEmailPayload(payload: string): { presetId: bigint; ownerHex: string } | null {
  const m = /^watch:(\d+):([0-9a-f]{64})$/.exec(payload);
  return m ? { presetId: BigInt(m[1]), ownerHex: m[2] } : null;
}

// ── Reading the queue ─────────────────────────────────────────────────────────

/** Column name to index, from a `/sql` result's schema (both name encodings). */
export function columnIndex(elements: Array<{ name: string | { some: string } }> | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  for (let i = 0; i < (elements?.length ?? 0); i++) {
    const n = elements![i].name;
    out[typeof n === "object" && n !== null && "some" in n ? n.some : String(n)] = i;
  }
  return out;
}

function hexOf(value: unknown): string | null {
  const raw = Array.isArray(value) && value.length === 1 ? value[0] : value;
  return typeof raw === "string" ? raw.replace(/^0x/i, "").toLowerCase() : null;
}

function microsToMs(value: unknown): number | null {
  const raw = Array.isArray(value) && value.length === 1 ? value[0] : value;
  if (typeof raw === "number") return Math.round(raw / 1000);
  if (typeof raw === "string" && /^-?\d+$/.test(raw)) return Number(BigInt(raw) / 1000n);
  return null;
}

/** Rows of `SELECT * FROM watch_email_outbox`. A row that does not parse is left out. */
export function parseOutboxRows(data: unknown): OutboxRow[] {
  const result = Array.isArray(data) ? (data[0] as { schema?: { elements?: [] }; rows?: unknown[] } | undefined) : undefined;
  if (!result || !Array.isArray(result.rows)) return [];
  const c = columnIndex(result.schema?.elements);
  const out: OutboxRow[] = [];
  for (const row of result.rows) {
    if (!Array.isArray(row)) continue;
    const playerHex = hexOf(row[c.player_id]);
    const createdAtMs = microsToMs(row[c.created_at]);
    if (playerHex === null || createdAtMs === null) continue;
    out.push({
      id: BigInt(row[c.id] as number | string),
      playerHex,
      presetId: BigInt(row[c.preset_id] as number | string),
      presetName: String(row[c.preset_name]),
      subject: subjectKey(Number(row[c.subject])),
      count: Number(row[c.count]),
      createdAtMs,
    });
  }
  return out;
}

// ── Draining it ───────────────────────────────────────────────────────────────

export interface WatchMailDeps {
  list(): Promise<OutboxRow[]>;
  /** The owner's verified address and language, or null when there is none any more. */
  recipient(playerHex: string): Promise<EmailRecipient | null>;
  /** Null when no mailer is configured: rows are then acknowledged unsent. */
  send: ((mail: OutgoingMail) => Promise<void>) | null;
  render(row: OutboxRow, to: EmailRecipient): OutgoingMail;
  ack(id: bigint): Promise<void>;
  now(): number;
  log(message: string): void;
}

/** What one pass did with each row, for tests and the server log. */
export type DrainOutcome = "sent" | "stale" | "no-recipient" | "no-mailer" | "retry" | "unacked";

/**
 * Drains the queue. A row being handled is not picked up by an overlapping pass, which is
 * what keeps a slow send from going out twice. A failed send stays queued for the next
 * pass, until it goes stale. A mail that went out but whose acknowledgement failed is
 * remembered, so later passes only acknowledge it again and never send it twice.
 */
export class WatchMailQueue {
  private readonly inFlight = new Set<bigint>();
  /** Sent, but still in the table because `ack` failed. */
  private readonly sentUnacked = new Set<bigint>();
  private readonly deps: WatchMailDeps;

  constructor(deps: WatchMailDeps) {
    this.deps = deps;
  }

  async drain(): Promise<Map<bigint, DrainOutcome>> {
    const outcomes = new Map<bigint, DrainOutcome>();
    const rows = await this.deps.list();
    // An ack that timed out may still have landed; its row is gone and needs no memory.
    const queued = new Set(rows.map((row) => row.id));
    for (const id of this.sentUnacked) {
      if (!queued.has(id)) this.sentUnacked.delete(id);
    }
    for (const row of rows) {
      if (this.inFlight.has(row.id)) continue;
      this.inFlight.add(row.id);
      try {
        outcomes.set(row.id, await this.handle(row));
      } finally {
        this.inFlight.delete(row.id);
      }
    }
    return outcomes;
  }

  private async handle(row: OutboxRow): Promise<DrainOutcome> {
    const { deps } = this;
    if (this.sentUnacked.has(row.id)) return this.ack(row, "sent");
    if (deps.now() - row.createdAtMs > WATCH_MAIL_MAX_AGE_MS) {
      return this.ack(row, "stale");
    }
    const to = await deps.recipient(row.playerHex);
    if (!to) {
      return this.ack(row, "no-recipient");
    }
    if (!deps.send) {
      return this.ack(row, "no-mailer");
    }
    try {
      await deps.send(deps.render(row, to));
    } catch (err) {
      deps.log(`[email] watch ${row.presetId}: send failed, will retry: ${err instanceof Error ? err.message : String(err)}`);
      return "retry";
    }
    this.sentUnacked.add(row.id);
    return this.ack(row, "sent");
  }

  /** Take a finished row off the queue. A failure is reported rather than thrown, so it does not hold up the rows behind it. */
  private async ack(row: OutboxRow, outcome: DrainOutcome): Promise<DrainOutcome> {
    try {
      await this.deps.ack(row.id);
    } catch (err) {
      this.deps.log(`[email] watch ${row.presetId}: acknowledging failed, will retry: ${err instanceof Error ? err.message : String(err)}`);
      return "unacked";
    }
    this.sentUnacked.delete(row.id);
    return outcome;
  }
}
