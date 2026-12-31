// Captures the rendered HTML of every server-rendered page to a directory, so a
// refactor of the SSR layer can be checked by diffing before against after.
//
// The leaderboard is skipped: it queries SpacetimeDB over the network and its body
// changes with the live standings, so it is not byte-comparable across runs.
//
// Usage:  npx tsx --tsconfig src/ssr/tsconfig.json scripts/snapshot-ssr.mjs <out-dir>
import express from "express";
import { mkdirSync, writeFileSync } from "fs";
import { join, resolve } from "path";

import { mountSsrRoutes } from "../src/ssr/mount.ts";
import { render404 } from "../src/ssr/pages/NotFound.tsx";
import { pathFor, sitemapPages } from "../src/ssr/routes.ts";

const outDir = resolve(process.argv[2] ?? "ssr-snapshot");

const app = express();
mountSsrRoutes(app, () => Promise.reject(new Error("a snapshot has no database")));
app.use((_req, res) => {
  res.status(404).type("html").send(render404());
});

const server = app.listen(0);
await new Promise((r) => server.once("listening", r));
const { port } = server.address();

// Every page of the sitemap, plus a referral variant (the one query the landing page varies
// on) and an unknown path for the 404.
const paths = [
  ...sitemapPages().filter(({ id }) => id.kind !== "leaderboard").map(({ locale, id }) => pathFor(locale, id)),
  "/?ref=K7QMX2",
  "/no-such-page",
];

mkdirSync(outDir, { recursive: true });
for (const p of paths) {
  const res = await fetch(`http://127.0.0.1:${port}${p}`);
  if (res.status >= 500) throw new Error(`${p} answered ${res.status}`);
  const html = await res.text();
  const name = p === "/" ? "root" : p.replace(/^\//, "").replace(/[/?=]/g, "_");
  writeFileSync(join(outDir, `${name}.html`), html);
}
server.close();
console.log(`wrote ${paths.length} pages to ${outDir}`);
