// Renders src/balance.generated.ts from ../shared/balance.json, the one place a balance
// scalar is authored. `npm run generate:balance` writes the file; `--check` compares instead
// and exits non-zero when it is stale, which is what src/balance.generated.test.ts asserts
// and what `npm run build` runs first.
//
// The Rust mirror (server/spacetimedb/src/balance.rs) is rendered from the same JSON by
// `balance_rs_is_current` in server/spacetimedb/src/balance_codegen.rs. Neither generated
// file is ever hand-edited.
//
// Kept as a plain .mjs script beside the other generators. It is not part of any tsconfig
// project, so the vitest that calls `renderBalanceTs` imports it at runtime.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const JSON_PATH = new URL("../../shared/balance.json", import.meta.url);
const OUT_PATH = new URL("../src/balance.generated.ts", import.meta.url);

/** The TypeScript type a Rust type tag maps to. */
function tsType(type) {
  if (type === "str" || type === "bytes") return "string";
  if (type === "named") return "number";
  if (type.startsWith("map<")) return "Readonly<Record<number, number>>";
  if (type.endsWith("[]")) return type === "str[]" ? "readonly string[]" : "readonly number[]";
  return "number";
}

/** A JSON leaf as a TypeScript expression. */
function tsValue(name, entry) {
  const { type, value } = entry;
  if (type === "named") return entry.ts ?? String(value);
  if (type === "str" || type === "bytes") return JSON.stringify(value);
  if (type.endsWith("[]")) {
    const items = value.map((v) => (typeof v === "string" ? JSON.stringify(v) : String(v)));
    return `[${items.join(", ")}]`;
  }
  if (type.startsWith("map<")) {
    const rows = Object.entries(value).map(([k, v]) => `  ${k}: ${v},`);
    return `{\n${rows.join("\n")}\n}`;
  }
  if (typeof value !== "number") throw new Error(`${name}: expected a number, got ${typeof value}`);
  return String(value);
}

/** A `note` or `doc` string as a line-wrapped block comment, or "" when absent. */
function docComment(text, indent = "") {
  if (!text) return "";
  const words = text.split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of words) {
    if (line && `${line} ${word}`.length > 92 - indent.length) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  if (lines.length === 1) return `${indent}/** ${lines[0]} */\n`;
  return `${indent}/**\n${lines.map((l) => `${indent} * ${l}`).join("\n")}\n${indent} */\n`;
}

/** Whether an entry is emitted on this side at all. */
function onTsSide(entry) {
  return (entry.sides ?? ["rust", "ts"]).includes("ts");
}

/** `F_` + `probes_gt` → `F_PROBES_GT`. */
function memberName(prefix, key) {
  return `${prefix}${key.toUpperCase()}`;
}

export function renderBalanceTs(spec) {
  const out = [];
  out.push("// @generated from shared/balance.json — do not edit by hand.");
  out.push("//");
  out.push("// Run `npm run generate:balance` after editing that file. balance.generated.test.ts");
  out.push("// fails while this file is stale, and the same JSON generates the Rust mirror in");
  out.push("// server/spacetimedb/src/balance.rs, so the two cannot drift.");
  out.push("//");
  out.push("// Values are re-exported from constants.ts / commandCenter.ts where the client already");
  out.push("// had a name for them; import from there rather than from here.");

  for (const [group, body] of Object.entries(spec.groups)) {
    out.push("");
    out.push(`// ── ${group} ─────────────────────────────────────────────────────────────────────`);
    if (body.doc) {
      out.push("");
      out.push(docComment(body.doc).trimEnd());
    }
    for (const [name, entry] of Object.entries(body.values)) {
      if (!onTsSide(entry)) continue;
      out.push("");
      const tsName = entry.type === "named" ? name : (entry.ts ?? name);
      const note = docComment(entry.note);
      if (note) out.push(note.trimEnd());
      if (entry.type === "json") {
        // Structured config (a list of sales, an object of parameters). Emitted verbatim and
        // deeply readonly; the module that reads it parses it once into its own types.
        if (!entry.sides || entry.sides.includes("rust")) {
          throw new Error(`${name}: a json entry is TypeScript-only and must say "sides": ["ts"]`);
        }
        out.push(`export const ${tsName} = ${JSON.stringify(entry.value, null, 2)} as const;`);
        continue;
      }
      if (entry.type === "promo_fixed" || entry.type === "promo_irregular") {
        // A promotion schedule. Emitted verbatim like a json entry; promoSchedule.ts parses
        // it, and the Rust side gets typed constants from the same value.
        out.push(`export const ${tsName} = ${JSON.stringify(entry.value, null, 2)} as const;`);
        continue;
      }
      out.push(`export const ${tsName}: ${tsType(entry.type)} = ${tsValue(name, entry)};`);
      if (entry.default !== undefined) {
        out.push(`export const ${tsName}_DEFAULT: number = ${entry.default};`);
      }
    }
  }

  for (const [group, body] of Object.entries(spec.enums)) {
    out.push("");
    out.push(`// ── ${group} ─────────────────────────────────────────────────────────────────────`);
    if (body.doc) {
      out.push("");
      out.push(docComment(body.doc).trimEnd());
    }
    out.push("");
    const type = tsType(body.type);
    for (const [key, member] of Object.entries(body.members)) {
      const value = body.type === "str" ? JSON.stringify(member.value) : String(member.value);
      out.push(`export const ${memberName(body.prefix, key)}: ${type} = ${value};`);
    }
    const priced = Object.entries(body.members).filter(([, m]) => m.cpu !== undefined);
    if (priced.length > 0) {
      out.push("");
      out.push(
        docComment(
          "CPU one body costs, keyed by the action id the registry uses. Absent means the " +
            "action never reaches the server.",
        ).trimEnd(),
      );
      out.push("export const ACTION_CPU_COST: Readonly<Record<string, number>> = {");
      for (const [key, member] of priced) out.push(`  ${key}: ${member.cpu},`);
      out.push("};");
    }
    const boosts = Object.entries(body.members).filter(([, m]) => m.price_credits !== undefined);
    if (boosts.length > 0) {
      out.push("");
      out.push(
        docComment(
          "Every boost kind for sale, mirroring `BOOSTS` in balance.rs. `multiplierPct` is " +
            "in percent of the unboosted rate.",
        ).trimEnd(),
      );
      out.push(
        "export const BOOSTS: ReadonlyArray<{ kind: number; priceCredits: number; hours: number; multiplierPct: number }> = [",
      );
      for (const [, m] of boosts) {
        out.push(
          `  { kind: ${m.value}, priceCredits: ${m.price_credits}, hours: ${m.hours}, multiplierPct: ${m.multiplier_pct} },`,
        );
      }
      out.push("];");
    }
  }

  out.push("");
  return out.join("\n");
}

/** The authored spec, or null when shared/ is not in this build context. */
export function readSpec() {
  if (!existsSync(fileURLToPath(JSON_PATH))) return null;
  return JSON.parse(readFileSync(JSON_PATH, "utf-8"));
}

function main() {
  const check = process.argv.includes("--check");
  const spec = readSpec();
  if (!spec) {
    // The Docker build copies only client/, so shared/ is absent there. Nothing to check
    // and nothing to write: the generated file is checked in.
    console.warn("shared/balance.json not present; leaving src/balance.generated.ts alone.");
    return;
  }
  const rendered = renderBalanceTs(spec);
  if (check) {
    const onDisk = existsSync(fileURLToPath(OUT_PATH)) ? readFileSync(OUT_PATH, "utf-8") : "";
    if (onDisk !== rendered) {
      console.error("src/balance.generated.ts is stale — run `npm run generate:balance`.");
      process.exit(1);
    }
    return;
  }
  writeFileSync(OUT_PATH, rendered);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
