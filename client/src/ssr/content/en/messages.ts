// The English chrome strings: nav labels, button text, table headings. Single words and
// phrases with no internal structure. Whole sentences live in pages.ts, landing.ts and
// wiki.ts as prose; see the note in ../../types.ts for why the two are kept apart.
//
// This object is the schema. `Messages` is its type, so every other locale is checked
// against it and a missing key is a compile error rather than an English word appearing in
// the middle of a translated page.

export const messages = {
  nav: {
    play: "Play",
    wiki: "Wiki",
    leaderboard: "Leaderboard",
    /** aria-label on the language switcher. */
    language: "Language",
  },
  footer: {
    play: "Play Swarm MMO",
    wiki: "Wiki",
    leaderboard: "Leaderboard",
    patchNotes: "Patch Notes",
    discord: "Discord",
  },
  play: {
    /** The big filled button. */
    label: "PLAY",
    /** The outlined inline one. */
    now: "Play now",
  },
  wiki: {
    readNext: "Read next:",
    allTopics: "All topics",
  },
  genre: {
    /** Footer link to the genre hub. */
    hub: "Space strategy games",
    readNext: "Read next:",
    /** Back to the genre hub, in a sibling link list. */
    allPages: "All comparisons",
    /** Above the list of wiki pages a genre article points at. */
    readMore: "More in the wiki:",
    /** Above the list of genre pages at the foot of the landing page. */
    landingLinks: "Space strategy games:",
    /** Alt text and caption of the map picture on the genre pages. */
    mapAlt: "Three players at war on the Swarm MMO map: probe swarms fly between numbered planets and two suns.",
    mapCaption: "Each planet shows its probe count. Lines are swarms in flight.",
  },
  leaderboard: {
    rank: "#",
    player: "Player",
    clan: "Clan",
    members: "Members",
    energy: "Energy",
    noPlayers: "No players yet.",
    noClans: "No clans yet.",
    updating: "Live standings are updating — check back in a moment.",
  },
};
