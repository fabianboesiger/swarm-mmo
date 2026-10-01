// English prose for the pages that are not the wiki: the hub, the leaderboard and the 404.
// The landing page's copy is in landing.ts, next to its facts and questions.
//
// Sentences with a link inside them are one HTML string each, so a translator can move the
// link to wherever their language wants it. See the note in ../../types.ts.
import { DISCORD_URL } from "../../site.js";
import type {
  LeaderboardContent,
  NotFoundContent,
  PatchNotesContent,
  WikiHubContent,
} from "../../types.js";

export const WIKI_HUB: WikiHubContent = {
  title: "Swarm MMO Wiki — How to Play, Planets, Combat & Prestige",
  description:
    "How to play Swarm MMO, with the numbers the game uses: planet production and upgrade costs, combat, suns, black holes, energy and tech, clans, automation and controls.",
  heading: "Swarm MMO Wiki",
  lead: "Guides to the mechanics, controls and endgame of Swarm MMO, a free real-time space strategy MMO.",
  introHtml:
    "<p>Swarm MMO is a persistent, browser-based space strategy game. You own planets that produce probes, launch swarms to capture enemy and neutral worlds, hold suns for energy, and work toward conquering a whole galaxy so you can collapse its black hole for permanent prestige. The universe keeps running while you are offline.</p>",
  guidesHeading: "Guides",
  outroHtml: `Coming from another game? See how it compares under <a href="/space-strategy-games">space strategy games</a>. Questions or want to team up? <a href="${DISCORD_URL}" rel="noopener">Join the Discord</a>.`,
};

export const LEADERBOARD: LeaderboardContent = {
  title: "Leaderboard — Swarm MMO",
  description:
    "Live Swarm MMO leaderboard: the top players and clans ranked by lifetime energy in this free browser-based space strategy MMO.",
  heading: "Swarm MMO Leaderboard",
  lead: "The top commanders and clans in Swarm MMO, ranked by lifetime energy earned.",
  introHtml:
    "Rankings update continuously as players capture suns, win galaxies, and grow their empires. Think you can crack the top 100?",
  playersHeading: "Top Players",
  clansHeading: "Top Clans",
  outroHtml:
    'New here? Read the <a href="/wiki">Swarm MMO Wiki</a> to learn how energy, suns, and black holes work.',
};

export const PATCH_NOTES: PatchNotesContent = {
  title: "Patch Notes — Swarm MMO",
  description:
    "Every player-visible change to Swarm MMO, dated, newest first: new mechanics, balance changes, and fixes.",
  heading: "Patch Notes",
  lead: "What changed in Swarm MMO, newest first.",
};

export const NOT_FOUND: NotFoundContent = {
  title: "Page not found — Swarm MMO",
  description:
    "This page does not exist. Play Swarm MMO, a free browser-based space strategy MMO.",
  heading: "Lost in deep space",
  lead: "That page drifted out of range. Nothing here.",
  back: "Back to the galaxy",
  outroHtml:
    'Or head to the <a href="/wiki">Wiki</a> or the <a href="/leaderboard">Leaderboard</a>.',
};
