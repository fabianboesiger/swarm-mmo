// Every colour, font family and font size in the client comes from theme.ts (or, for the
// colours the Colour vision setting swaps, palette.ts). This test reads every source file and
// fails on a literal anywhere else, so a one-off style cannot creep back in unnoticed.
//
// It also rejects the decoration the redesign rules out: an accent border on only one side
// of a box, and uppercase letter-spaced labels.
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative, resolve } from "path";
import { contrastRatio, FS, PANEL_BG, RAISED_BG, TEXT_COLOR, TEXT_DIM, TEXT_FAINT, TEXT_GHOST, TEXT_MUTED, TEXT_STRONG, ACCENT, ACCENT_INK, MAP_BG } from "./theme";

const SRC = resolve(__dirname);
const CLIENT = resolve(SRC, "..");

/** Files allowed to spell colours and fonts: the two token files. */
const TOKEN_FILES = new Set(["theme.ts", "palette.ts"]);

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name === "generated") continue; // SpacetimeDB bindings, never hand-edited
      out.push(...sourceFiles(path));
    } else if (/\.(ts|tsx)$/.test(name) && !/\.test\.ts$/.test(name) && !TOKEN_FILES.has(name)) {
      out.push(path);
    }
  }
  return out;
}

/**
 * The code with comments removed and string contents kept. A small scanner rather than a
 * regex, so a `//` inside a URL string is not taken for a comment and a `#ff0000` mentioned in
 * a doc comment is not taken for a colour.
 */
export function stripComments(code: string): string {
  let out = "";
  let i = 0;
  let quote: string | null = null;
  while (i < code.length) {
    const c = code[i];
    const next = code[i + 1];
    if (quote) {
      out += c;
      if (c === "\\") { out += next ?? ""; i += 2; continue; }
      if (c === quote) quote = null;
      i++;
      continue;
    }
    if (c === "/" && next === "/") {
      while (i < code.length && code[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && next === "*") {
      const end = code.indexOf("*/", i + 2);
      i = end < 0 ? code.length : end + 2;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    out += c;
    i++;
  }
  return out;
}

const RULES: { name: string; re: RegExp }[] = [
  { name: "hex colour", re: /#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?(?:[0-9a-fA-F]{2})?(?![0-9a-zA-Z_])/g },
  // A fixed rgb/hsl colour. `rgba(${...})` builds one from a variable and is allowed.
  { name: "rgb/hsl colour", re: /\b(?:rgba?|hsla?)\(\s*[0-9.]/g },
  { name: "named colour", re: /(?:color|background|fill|stroke|borderColor|fillStyle|strokeStyle)\s*[:=]\s*["'](?:white|black|red|green|blue|gray|grey|orange|yellow|purple)["']/g },
  { name: "font family", re: /(?:fontFamily|font-family)\s*[:=]\s*["'`][^$"'`]*["'`]|\b(?:sans-serif|serif|monospace|system-ui)\b(?![-\w])/g },
  { name: "font size", re: /fontSize\s*[:=]\s*(?:["'][0-9.]+(?:px|rem|em)["']|\{?[0-9.]+\}?)/g },
  { name: "font shorthand size", re: /\bfont\s*[:=]\s*["'`][^"'`]*\b[0-9.]+(?:px|rem)\b/g },
  { name: "one-sided accent border", re: /\bborder(?:Left|Right|Top|Bottom)\s*:\s*`?["']?[2-9]px/g },
  { name: "uppercase label", re: /textTransform\s*:\s*["']uppercase["']/g },
];

/** Every offending literal in one file's source, as `line: match` strings. */
export function offences(code: string): string[] {
  const stripped = stripComments(code);
  const found: string[] = [];
  for (const { name, re } of RULES) {
    for (const m of stripped.matchAll(re)) {
      const line = stripped.slice(0, m.index).split("\n").length;
      found.push(`${line}: ${name}: ${m[0]}`);
    }
  }
  return found;
}

describe("style literals", () => {
  it("finds the cases it is meant to and nothing in comments", () => {
    expect(offences('const a = { color: "#ff0000" };')).toHaveLength(1);
    expect(offences("const a = { background: 'rgba(0, 0, 0, 0.5)' };")).toHaveLength(1);
    expect(offences("const a = `rgba(${r}, ${g}, ${b}, 1)`;")).toHaveLength(0);
    expect(offences('// was #ff0000\nconst url = "https://x.test/#a";')).toHaveLength(0);
    expect(offences('const a = { fontSize: "0.7rem" };')).toHaveLength(1);
    expect(offences("const a = { fontSize: 11 };")).toHaveLength(1);
    expect(offences("const a = { fontSize: FS.sm };")).toHaveLength(0);
    expect(offences('const a = { fontFamily: "Arial" };')).toHaveLength(1);
    expect(offences("const a = { fontFamily: FONT_FAMILY };")).toHaveLength(0);
    expect(offences('const a = { borderLeft: "3px solid red" };')).toHaveLength(1);
    expect(offences('const a = { textTransform: "uppercase" };')).toHaveLength(1);
  });

  it("appear only in theme.ts and palette.ts", () => {
    const files = [...sourceFiles(SRC), join(CLIENT, "index.html")];
    const report: string[] = [];
    for (const file of files) {
      for (const o of offences(readFileSync(file, "utf8"))) report.push(`${relative(CLIENT, file)}:${o}`);
    }
    expect(report).toEqual([]);
  });
});

describe("map drawing", () => {
  // The map is drawn flat: no blurred shadow, no gradient, no additive glow. The one
  // exception is the paid Glow cosmetic in particleEffects.ts, which players bought as it is.
  const GLOW = /\bshadowBlur\b|\bcreate(?:Radial|Linear|Conic)Gradient\b|["']lighter["']/g;
  const ALLOWED = new Set(["particleEffects.ts"]);

  it("uses no glow, blur or gradient outside the Glow cosmetic", () => {
    const report: string[] = [];
    for (const file of sourceFiles(SRC)) {
      if (ALLOWED.has(file.split("/").pop()!)) continue;
      const code = stripComments(readFileSync(file, "utf8"));
      for (const m of code.matchAll(GLOW)) report.push(`${relative(CLIENT, file)}: ${m[0]}`);
    }
    expect(report).toEqual([]);
  });
});

describe("theme tokens", () => {
  it("reads at 4.5:1 or better for every text step, on panels and raised rows", () => {
    for (const [name, colour] of Object.entries({ TEXT_STRONG, TEXT_COLOR, TEXT_MUTED, TEXT_DIM, TEXT_FAINT, TEXT_GHOST })) {
      expect(contrastRatio(colour, PANEL_BG), `${name} on PANEL_BG`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colour, RAISED_BG), `${name} on RAISED_BG`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps the text ramp in order, brightest to dimmest", () => {
    const order = [TEXT_STRONG, TEXT_COLOR, TEXT_MUTED, TEXT_DIM, TEXT_FAINT, TEXT_GHOST].map((c) => contrastRatio(c, PANEL_BG));
    for (let i = 1; i < order.length; i++) expect(order[i]).toBeLessThan(order[i - 1]);
  });

  it("keeps the accent readable on the map and its ink readable on the accent", () => {
    expect(contrastRatio(ACCENT, MAP_BG)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(ACCENT_INK, ACCENT)).toBeGreaterThanOrEqual(4.5);
  });

  it("never sets text below 12 px", () => {
    for (const px of Object.values(FS)) expect(px).toBeGreaterThanOrEqual(12);
  });
});
