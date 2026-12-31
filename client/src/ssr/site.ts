// Site-wide constants for the server-rendered pages. Kept separate from the document
// shell so the shared components can reach them without importing the layout that renders
// them, which would be a cycle. Imported only by the Express server.
//
// No escaping helper lives here any more: the pages are Preact components and escape
// their text by construction. The few places that inject trusted markup go through
// components/Raw.tsx, which is greppable in a way a bypassed escapeHtml() was not.

/** Canonical origin. Every canonical signal points at www; server.ts 301s the apex here. */
export const CANONICAL_ORIGIN = "https://www.swarm-mmo.com";

/**
 * The hosts a crawler is allowed to index: only the canonical one. The apex never serves a
 * page (see apexRedirect). Derived from CANONICAL_ORIGIN so the two cannot disagree.
 *
 * Every other host runs the same image from the same commit -- the staging deploy on
 * railway.app, a Railway preview URL, localhost -- and an indexed copy of one of them is a
 * second site competing with the real pages for their own queries. server.ts turns a
 * non-match into `X-Robots-Tag: noindex, nofollow` and a robots.txt that disallows
 * everything.
 */
const CANONICAL_HOST = new URL(CANONICAL_ORIGIN).host;
const APEX_HOST = CANONICAL_HOST.replace(/^www\./, "");
export const INDEXABLE_HOSTS: ReadonlySet<string> = new Set([CANONICAL_HOST]);

/** A Host header without its port, lower-cased: the client chooses both. */
function bareHost(host: string): string {
  return host.toLowerCase().replace(/:\d+$/, "");
}

/**
 * Where a request to the apex domain goes: the same path and query on the canonical
 * origin. Null for every other host. Applies to every path, not just "/", so a link to
 * swarm-mmo.com/wiki lands on the wiki rather than on whatever the apex used to serve.
 */
export function apexRedirect(host: string | undefined, url: string): string | null {
  if (!host || bareHost(host) !== APEX_HOST) return null;
  return CANONICAL_ORIGIN + (url.startsWith("/") ? url : "/");
}

/**
 * Whether responses for this Host header may be indexed.
 *
 * Reads the Host header rather than an environment variable: staging and production differ
 * only in their env, and the one thing an env flag cannot cover is a host nobody
 * configured, which is exactly what a preview deploy is. A missing Host is not indexable.
 */
export function isIndexableHost(host: string | undefined): boolean {
  if (!host) return false;
  return INDEXABLE_HOSTS.has(bareHost(host));
}

// Where the game itself lives. Defined with the other shared constants because the
// SPA needs it too (it reads the path to decide whether to enter the game directly).
export { PLAY_PATH } from "../constants.js";

export const DISCORD_URL = "https://discord.gg/82mEuFVGdN";

/**
 * Share card. The ?v= suffix is a cache-buster: link-preview platforms cache by
 * image URL, so new art at the same path would keep showing the old card. Bump it
 * whenever public/og-image.jpg is regenerated, and keep it in sync with the
 * og:image tags in index.html.
 */
export const OG_IMAGE = `${CANONICAL_ORIGIN}/og-image.jpg?v=4`;
/**
 * The map as the game draws it, for pages that show a picture of it. The landing scenes are
 * canvases, which an image search cannot index, so this file is the site's only game picture
 * in the markup. `npm run generate:og` writes it, at these dimensions.
 */
export const MAP_SHOT = { path: "/screenshot-wide.jpg", width: 1280, height: 720 } as const;

export const OG_IMAGE_ALT =
  "Swarm MMO battle: probe swarms from three players converging on a defended sun.";
