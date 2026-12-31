// Die deutschen Chrome-Strings: Navigation, Knopftexte, Tabellenköpfe. Einzelne Wörter
// ohne innere Struktur. Ganze Sätze stehen als Prosa in pages.ts, landing.ts und wiki.ts.
//
// Getippt als `Messages`, also meldet der Compiler jeden fehlenden und jeden erfundenen
// Schlüssel. Schweizer Rechtschreibung: "ss" statt "ß".
import type { Messages } from "../../i18n/messages.js";

export const messages: Messages = {
  nav: {
    play: "Spielen",
    wiki: "Wiki",
    leaderboard: "Rangliste",
    language: "Sprache",
  },
  footer: {
    play: "Swarm MMO spielen",
    wiki: "Wiki",
    leaderboard: "Rangliste",
    patchNotes: "Patchnotes",
    discord: "Discord",
  },
  play: {
    label: "SPIELEN",
    now: "Jetzt spielen",
  },
  wiki: {
    readNext: "Weiterlesen:",
    allTopics: "Alle Themen",
  },
  genre: {
    hub: "Weltraum-Strategiespiele",
    readNext: "Weiterlesen:",
    allPages: "Alle Vergleiche",
    readMore: "Mehr im Wiki:",
    /** Above the list of genre pages at the foot of the landing page. */
    landingLinks: "Weltraum-Strategiespiele:",
    /** Alt text and caption of the map picture on the genre pages. */
    mapAlt: "Drei Spieler im Krieg auf der Karte von Swarm MMO: Sondenschwärme fliegen zwischen nummerierten Planeten und zwei Sonnen.",
    mapCaption: "Jeder Planet zeigt die Zahl seiner Sonden. Linien sind fliegende Schwärme.",
  },
  leaderboard: {
    rank: "#",
    player: "Spieler",
    clan: "Clan",
    members: "Mitglieder",
    energy: "Energie",
    noPlayers: "Noch keine Spieler.",
    noClans: "Noch keine Clans.",
    updating: "Die Rangliste wird gerade aktualisiert, schau gleich noch einmal vorbei.",
  },
};
