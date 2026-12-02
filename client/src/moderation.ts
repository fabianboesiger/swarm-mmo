// Client side of the moderation rules in server/spacetimedb/src/moderation.rs.
//
// Pure, so the panel logic is testable without a connection. The server is the authority:
// `needsSecondModerator` only decides which button the panel offers first, and a refusal
// with `needs_second_moderator` (the daily cap, which the client does not count) falls back
// to a proposal.
import {
  MOD_BAN,
  MOD_BAN_MAX_DAYS,
  MOD_DELETE_CHAT,
  MOD_DISMISS_REPORTS,
  MOD_GRANT,
  MOD_LIFT_BAN,
  MOD_MUTE,
  MOD_REMOVE,
  MOD_RESET_AUTOMATIONS,
  MOD_RESET_NAME,
  MOD_REVOKE,
  MOD_SOLO_BAN_MAX_HOURS,
  MOD_UNMUTE,
  MOD_WARN,
  REPORT_AUTOMATIC,
  REPORT_CHAT,
  REPORT_CHEATING,
  REPORT_GRIEFING,
  REPORT_NAME,
  REPORT_OTHER,
} from "./balance.generated";
import type { Key } from "./i18n/types";

const HOUR_MS = 60 * 60 * 1000;

/** The refusal codes `ERR_*` in moderation.rs. */
export const ERR_BANNED = "banned";
export const ERR_MUTED = "muted";
export const ERR_NEEDS_COSIGN = "needs_second_moderator";

export interface SanctionLike {
  banUntilMs: bigint;
  permanent: boolean;
  banReason: string;
  banBinding: boolean;
  muteUntilMs: bigint;
  muteReason: string;
  muteBinding: boolean;
}

export interface SanctionStatus {
  banned: boolean;
  permanent: boolean;
  /** Millis since the epoch; 0 when not banned or permanent. */
  banUntil: number;
  banReason: string;
  banBinding: boolean;
  muted: boolean;
  muteUntil: number;
  muteReason: string;
  muteBinding: boolean;
}

export const NO_SANCTION: SanctionStatus = {
  banned: false,
  permanent: false,
  banUntil: 0,
  banReason: "",
  banBinding: false,
  muted: false,
  muteUntil: 0,
  muteReason: "",
  muteBinding: false,
};

/** What is in effect at `nowMs`. Mirrors `sanction_active`. */
export function sanctionStatus(s: SanctionLike | undefined, nowMs: number): SanctionStatus {
  if (!s) return NO_SANCTION;
  const banUntil = Number(s.banUntilMs);
  const muteUntil = Number(s.muteUntilMs);
  const banned = s.permanent || banUntil > nowMs;
  const muted = muteUntil > nowMs;
  return {
    banned,
    permanent: s.permanent,
    banUntil: banned && !s.permanent ? banUntil : 0,
    banReason: banned ? s.banReason : "",
    banBinding: banned && s.banBinding,
    muted,
    muteUntil: muted ? muteUntil : 0,
    muteReason: muted ? s.muteReason : "",
    muteBinding: muted && s.muteBinding,
  };
}

/** Durations a moderator can pick for a ban or mute, in minutes. */
export const DURATION_CHOICES_MIN: readonly number[] = [
  60,
  6 * 60,
  24 * 60,
  3 * 24 * 60,
  7 * 24 * 60,
  MOD_BAN_MAX_DAYS * 24 * 60,
];

export function takesDuration(kind: number): boolean {
  return kind === MOD_BAN || kind === MOD_MUTE;
}

/**
 * Whether a moderator (not the owner) needs a second moderator for this, before the daily
 * cap is counted. Mirrors the base decision in `mod_authorize`.
 */
export function needsSecondModerator(kind: number, durationMin: number, liftingBinding: boolean): boolean {
  switch (kind) {
    case MOD_BAN:
    case MOD_MUTE:
      return durationMin * 60_000 > MOD_SOLO_BAN_MAX_HOURS * HOUR_MS;
    case MOD_LIFT_BAN:
    case MOD_UNMUTE:
      return liftingBinding;
    case MOD_REMOVE:
      return true;
    default:
      return false;
  }
}

/** The actions the player card offers, in order, given what is in effect on the target. */
export function cardActions(status: SanctionStatus): number[] {
  if (status.permanent) return [MOD_LIFT_BAN];
  const out = [MOD_WARN, MOD_RESET_NAME, MOD_RESET_AUTOMATIONS];
  out.push(status.muted ? MOD_UNMUTE : MOD_MUTE);
  out.push(status.banned ? MOD_LIFT_BAN : MOD_BAN);
  out.push(MOD_REMOVE);
  return out;
}

/** Whether the action is a lift, judged against the sanction it would lift. */
export function liftingBinding(kind: number, status: SanctionStatus): boolean {
  if (kind === MOD_LIFT_BAN) return status.banBinding || status.permanent;
  if (kind === MOD_UNMUTE) return status.muteBinding;
  return false;
}

const KIND_KEYS: Record<number, Key> = {
  [MOD_WARN]: "mod.kind.warn",
  [MOD_DELETE_CHAT]: "mod.kind.deleteChat",
  [MOD_RESET_NAME]: "mod.kind.resetName",
  [MOD_MUTE]: "mod.kind.mute",
  [MOD_UNMUTE]: "mod.kind.unmute",
  [MOD_BAN]: "mod.kind.ban",
  [MOD_LIFT_BAN]: "mod.kind.liftBan",
  [MOD_RESET_AUTOMATIONS]: "mod.kind.resetAutomations",
  [MOD_REMOVE]: "mod.kind.remove",
  [MOD_GRANT]: "mod.kind.grant",
  [MOD_REVOKE]: "mod.kind.revoke",
  [MOD_DISMISS_REPORTS]: "mod.kind.dismissReports",
};

export function modKindKey(kind: number): Key {
  return KIND_KEYS[kind] ?? "mod.kind.unknown";
}

/** Every kind the log can hold, for the label coverage test. */
export const ALL_MOD_KINDS: readonly number[] = Object.keys(KIND_KEYS).map(Number);

export function isNeedsCosign(err: unknown): boolean {
  return String((err as Error)?.message ?? err).includes(ERR_NEEDS_COSIGN);
}

// ── Reports ──────────────────────────────────────────────────────────────────

/** Report categories, in the order the report dialog lists them. */
export const REPORT_CATEGORIES: readonly number[] = [
  REPORT_CHEATING,
  REPORT_CHAT,
  REPORT_NAME,
  REPORT_GRIEFING,
  REPORT_OTHER,
];

const CATEGORY_KEYS: Record<number, Key> = {
  [REPORT_CHEATING]: "report.cat.cheating",
  [REPORT_CHAT]: "report.cat.chat",
  [REPORT_NAME]: "report.cat.name",
  [REPORT_GRIEFING]: "report.cat.griefing",
  [REPORT_OTHER]: "report.cat.other",
  // Filed by the server, never offered in the report dialog.
  [REPORT_AUTOMATIC]: "report.cat.automatic",
};

export function reportCategoryKey(category: number): Key {
  return CATEGORY_KEYS[category] ?? "report.cat.other";
}

export interface ReportLike {
  reportId: bigint;
  targetHex: string;
  category: number;
  text: string;
  evidence: string;
  createdMs: number;
}

export interface ReportGroup {
  targetHex: string;
  reports: ReportLike[];
  /** Distinct categories, most reported first. */
  categories: number[];
  newestMs: number;
}

/**
 * Open reports grouped by the player they are about, for the moderation queue: the most
 * reported player first, then the most recently reported. Reports within a group are
 * newest first.
 */
export function groupReports(rows: readonly ReportLike[]): ReportGroup[] {
  const byTarget = new Map<string, ReportLike[]>();
  for (const r of rows) {
    const list = byTarget.get(r.targetHex);
    if (list) list.push(r);
    else byTarget.set(r.targetHex, [r]);
  }
  const groups: ReportGroup[] = [];
  for (const [targetHex, reports] of byTarget) {
    reports.sort((a, b) => b.createdMs - a.createdMs);
    const counts = new Map<number, number>();
    for (const r of reports) counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
    const categories = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([c]) => c);
    groups.push({ targetHex, reports, categories, newestMs: reports[0].createdMs });
  }
  return groups.sort((a, b) => b.reports.length - a.reports.length || b.newestMs - a.newestMs);
}
