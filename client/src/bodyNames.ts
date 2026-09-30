// Body names: what an owner calls one of their planets, suns, bases or black holes.
//
// The server keys a `body_name` row on `NamedBody::key` (body_name.rs); `bodyKey` below is
// its mirror, so a lookup is one primary-key find rather than a scan of the table. A black
// hole's name is also its galaxy's name.
import type { DbConnection } from "./generated";
import type { NamedBody } from "./generated/types";
import type { BodyKind } from "./targeting";
import { MAX_BODY_NAME_LENGTH } from "./balance.generated";

const BODY_KEY_ID_BITS = 56n;

/** The `NamedBody` for one of the map's bodies, or null for a comet, which cannot be named. */
export function namedBody(kind: BodyKind, id: bigint): NamedBody | null {
  switch (kind) {
    case "planet": return { tag: "Planet", value: id };
    case "sun": return { tag: "Sun", value: id };
    case "base": return { tag: "Base", value: id };
    case "blackhole": return { tag: "BlackHole", value: id };
    case "comet": return null;
  }
}

/** The map's name for the body a `NamedBody` names. */
export function bodyOfNamed(target: NamedBody): { kind: BodyKind; id: bigint } {
  switch (target.tag) {
    case "Planet": return { kind: "planet", id: target.value };
    case "Sun": return { kind: "sun", id: target.value };
    case "Base": return { kind: "base", id: target.value };
    case "BlackHole": return { kind: "blackhole", id: target.value };
  }
}

/** Mirror of `NamedBody::key`: the kind in the top byte, the id below it. */
export function bodyKey(target: NamedBody): bigint {
  const kind = { Planet: 0n, Sun: 1n, Base: 2n, BlackHole: 3n }[target.tag];
  if (target.value >= 1n << BODY_KEY_ID_BITS) {
    throw new Error(`body id ${target.value} does not fit a body key`);
  }
  return (kind << BODY_KEY_ID_BITS) | target.value;
}

/** The name of `(kind, id)`, or undefined when it has none. */
export function bodyNameOf(conn: DbConnection, kind: BodyKind, id: bigint): string | undefined {
  const target = namedBody(kind, id);
  if (!target) return undefined;
  return conn.db.body_name.bodyKey.find(bodyKey(target))?.name;
}

/** Control characters, which the server strips the same way (`sanitize_display_name`). */
const CONTROL = /\p{Cc}/gu;

export type BodyNameCheck =
  | { ok: true; name: string | null }
  | { ok: false; reason: "length" };

/**
 * The client half of `validate_body_name`, for instant feedback in the rename form.
 * `name: null` means the input is blank, which clears the name. Length is counted in
 * characters, not UTF-16 units, as the server counts it.
 */
export function validateBodyName(raw: string): BodyNameCheck {
  const name = raw.replace(CONTROL, "").trim();
  if (name === "") return { ok: true, name: null };
  if ([...name].length > MAX_BODY_NAME_LENGTH) return { ok: false, reason: "length" };
  return { ok: true, name };
}

/** Which message to show for an error string `rename_body` returned. */
export function renameErrorKind(message: string): "taken" | "length" | "verify" | "failed" {
  if (message.includes("already taken")) return "taken";
  if (message.includes("at most")) return "length";
  if (message.includes("Verify your email")) return "verify";
  return "failed";
}
