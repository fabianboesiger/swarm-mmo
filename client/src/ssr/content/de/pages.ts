// Deutsche Prosa für Hub, Rangliste und 404.
//
// Sätze mit einem Link darin stehen je als ein HTML-String, damit der Link dort landen
// kann, wo ihn der deutsche Satzbau braucht. Siehe die Notiz in ../../types.ts.
import { DISCORD_URL } from "../../site.js";
import type { LeaderboardContent, NotFoundContent, PatchNotesContent, WikiHubContent } from "../../types.js";

export const WIKI_HUB: WikiHubContent = {
  title: "Swarm MMO Wiki — Einstieg, Planeten, Kampf & Prestige",
  description:
    "So spielst du Swarm MMO, mit den Zahlen, die das Spiel benutzt: Planetenproduktion und Upgrade-Kosten, Kampf, Sonnen, Schwarze Löcher, Energie und Technologie, Clans, Automatisierung und Steuerung.",
  heading: "Swarm MMO Wiki",
  lead: "Anleitungen zu Mechanik, Steuerung und Endgame von Swarm MMO, einem kostenlosen Echtzeit-Weltraumstrategie-MMO.",
  introHtml:
    "<p>Swarm MMO ist ein dauerhaftes Weltraumstrategiespiel im Browser. Dir gehören Planeten, die Sonden produzieren, du schickst Schwärme los, um feindliche und neutrale Welten einzunehmen, hältst Sonnen für Energie und arbeitest darauf hin, eine ganze Galaxie zu erobern, um ihr Schwarzes Loch für dauerhafte Prestige kollabieren zu lassen. Das Universum läuft weiter, während du offline bist.</p>",
  guidesHeading: "Anleitungen",
  outroHtml: `Kommst du von einem anderen Spiel? Der Vergleich steht unter <a href="/de/weltraum-strategiespiele">Weltraum-Strategiespiele</a>. Fragen, oder Lust auf ein Team? <a href="${DISCORD_URL}" rel="noopener">Komm auf den Discord</a>.`,
};

export const LEADERBOARD: LeaderboardContent = {
  title: "Rangliste — Swarm MMO",
  description:
    "Die aktuelle Swarm-MMO-Rangliste: die besten Spieler und Clans nach gesammelter Energie, in diesem kostenlosen Weltraumstrategie-MMO im Browser.",
  heading: "Swarm MMO Rangliste",
  lead: "Die besten Kommandanten und Clans in Swarm MMO, sortiert nach insgesamt verdienter Energie.",
  introHtml:
    "Die Rangliste ändert sich laufend, während Spieler Sonnen einnehmen, Galaxien gewinnen und ihre Reiche vergrössern. Traust du dir die Top 100 zu?",
  playersHeading: "Beste Spieler",
  clansHeading: "Beste Clans",
  outroHtml:
    'Neu hier? Im <a href="/de/wiki">Swarm MMO Wiki</a> steht, wie Energie, Sonnen und Schwarze Löcher funktionieren.',
};

export const PATCH_NOTES: PatchNotesContent = {
  title: "Patchnotes — Swarm MMO",
  description:
    "Alle spürbaren Änderungen an Swarm MMO, mit Datum, neueste zuerst: neue Mechaniken, Balance-Änderungen und Fehlerkorrekturen.",
  heading: "Patchnotes",
  lead: "Was sich in Swarm MMO geändert hat, neueste zuerst.",
};

export const NOT_FOUND: NotFoundContent = {
  title: "Seite nicht gefunden — Swarm MMO",
  description:
    "Diese Seite gibt es nicht. Spiel Swarm MMO, ein kostenloses Weltraumstrategie-MMO im Browser.",
  heading: "Verschollen im Weltraum",
  lead: "Diese Seite ist ausser Reichweite geraten. Hier ist nichts.",
  back: "Zurück in die Galaxie",
  outroHtml:
    'Oder geh zum <a href="/de/wiki">Wiki</a> oder zur <a href="/de/leaderboard">Rangliste</a>.',
};
