#!/usr/bin/env node
/**
 * Write a brotli and a gzip twin beside every compressible file in `dist`.
 *
 * The Express host compresses on the fly (`compression` in server.ts), but at that
 * package's default brotli quality of 4, which measures the same size as gzip on this
 * bundle — 165'186 B against 164'855 B for `assets/index-*.js`. Quality 11 makes it
 * 141'243 B, 15% less, and is far too slow to do per request. Doing it once here gets the
 * smaller body AND takes the compression work off every uncached load; the handler built on
 * `indexPrecompressed` in server.ts hands the twin over and `compression` steps aside when
 * it sees `Content-Encoding` already set.
 *
 * Deliberately not a Vite plugin: this has to cover `public/` copies (scene.js, sw.js,
 * llms-full.txt) as well as Vite's own output, and both land in `dist` only after the
 * build has finished.
 */
import { promises as fs } from "node:fs";
import { join, resolve, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompress, gzip, constants } from "node:zlib";
import { promisify } from "node:util";

const brotli = promisify(brotliCompress);
const gz = promisify(gzip);

const DIST = resolve(dirname(fileURLToPath(import.meta.url)), "..", "dist");

/** Extensions worth compressing. Everything else in `dist` is already compressed bytes
 *  (jpg, png) where a second pass only grows the file. */
const COMPRESSIBLE = new Set([
  ".js", ".mjs", ".css", ".html", ".svg", ".json", ".txt", ".xml", ".map", ".webmanifest",
]);

/** Below this, the headers cost more than the saving. */
const MIN_BYTES = 1024;

async function* walk(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (entry.isFile()) yield path;
  }
}

let files = 0;
let rawTotal = 0;
let brTotal = 0;

for await (const path of walk(DIST)) {
  const ext = extname(path);
  // Never compress a twin from an earlier run.
  if (ext === ".br" || ext === ".gz") continue;
  if (!COMPRESSIBLE.has(ext)) continue;

  const raw = await fs.readFile(path);
  if (raw.length < MIN_BYTES) continue;

  const [br, gzipped] = await Promise.all([
    brotli(raw, {
      params: {
        [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
        [constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
      },
    }),
    gz(raw, { level: constants.Z_BEST_COMPRESSION }),
  ]);

  // A twin that is not actually smaller would be served in place of a better original.
  if (br.length < raw.length) await fs.writeFile(`${path}.br`, br);
  if (gzipped.length < raw.length) await fs.writeFile(`${path}.gz`, gzipped);

  files += 1;
  rawTotal += raw.length;
  brTotal += Math.min(br.length, raw.length);
}

const pct = rawTotal === 0 ? 0 : Math.round((1 - brTotal / rawTotal) * 100);
console.log(
  `precompress: ${files} files, ${rawTotal} B raw -> ${brTotal} B brotli (-${pct}%)`,
);
