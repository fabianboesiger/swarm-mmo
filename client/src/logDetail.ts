// Rendering an event-log row.
//
// `game_log.detail` used to hold a finished English sentence composed in the Rust module
// and stored in the database, which made the log the one part of the UI that could not be
// translated: the text was already written when the row was created.
//
// It now holds a payload naming a catalogue key and its arguments, and the sentence is
// composed here, in the reader's language, at render time.
//
// The shape reuses `detail` rather than adding a column. Clan rows already carried a
// "{clan}|{sender}" payload that the panel split apart, so the mechanism existed; this
// generalises it. Dropping a column is a data-destroying schema change that the publish
// scripts deliberately cannot do (see the note on PlayerEmail.token in the Rust module),
// so an added `params` column would leave `detail` as permanent dead weight - and it would
// force a regeneration of the bindings and a lockstep deploy of the Node push path, for a
// result this achieves without either.
//
// Pure and React-free: client/server.ts imports it to build push notification bodies.
import { hasKey, type TFunc } from "./i18n/t.js";
import type { Key } from "./i18n/types.js";

/**
 * Marks a structured payload. A row that does not start with it predates this change and
 * holds a rendered English sentence, which is rendered verbatim - it is exactly what the
 * player already saw. No migration: MAX_LOGS_PER_PLAYER pruning retires those rows, and
 * parsing free-form English back into arguments would be strictly worse than waiting.
 */
const MARK = "\u0001";

/**
 * Separates the key from its arguments. A control character, not "|": usernames are
 * validated for length and nothing else, so a player can put a pipe in their name - which
 * already corrupted the clan rows this replaces.
 */
const SEP = "\u001F";

export interface ParsedLog {
  key: string;
  args: string[];
}

/** null for a row written before the log carried structure. */
export function parseLogDetail(detail: string): ParsedLog | null {
  if (!detail.startsWith(MARK)) return null;
  const [key, ...args] = detail.slice(MARK.length).split(SEP);
  return { key, args };
}

/** The body line of a log row, in the language `t` was built for. */
export function renderLogDetail(detail: string, t: TFunc): string {
  const parsed = parseLogDetail(detail);
  if (!parsed) return detail;
  if (!hasKey(parsed.key)) {
    // A key from a module newer than this bundle. Show the arguments, which are usually
    // the name and the number the reader cares about, rather than a bare key.
    return parsed.args.join(" ");
  }
  return (t as (key: Key, ...args: string[]) => string)(parsed.key, ...parsed.args);
}

/**
 * The body line of a whole log row. A row that several repeats were merged into (same
 * player, same body, inside the grouping window) already carries their summed number in
 * its payload; this adds how many events it stands for. Every reader of a row (the Logs
 * panel, the screen-reader announcer, the push body) goes through here.
 */
export function renderLogRow(row: { detail: string; eventCount: number }, t: TFunc): string {
  const sentence = renderLogDetail(row.detail, t);
  return row.eventCount > 1 ? t("log.repeat", sentence, String(row.eventCount)) : sentence;
}

/** The title line of a log row. Shared by the panel and the push notification. */
export function logTitle(logType: string, t: TFunc): string {
  const key = `log.title.${logType}`;
  return hasKey(key) ? t(key) : t("log.title.default");
}
