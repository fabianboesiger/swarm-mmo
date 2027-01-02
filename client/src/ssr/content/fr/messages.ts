// Les chaînes d'interface en français : navigation, boutons, en-têtes de tableau.
//
// Typée comme `Messages`, de sorte que le compilateur identifie toute clé manquante ou inventée.
// Les phrases complètes se trouvent dans pages.ts, landing.ts, wiki.ts et genre.ts en prose.
import type { Messages } from "../../i18n/messages.js";

export const messages: Messages = {
  nav: { play: "Jouer", wiki: "Wiki", leaderboard: "Classement", language: "Langue" },
  footer: {
    play: "Jouer à Swarm MMO",
    wiki: "Wiki",
    leaderboard: "Classement",
    patchNotes: "Notes de mise à jour",
    discord: "Discord",
  },
  play: { label: "JOUER", now: "Jouer maintenant" },
  wiki: { readNext: "Lire ensuite :", allTopics: "Tous les sujets" },
  genre: {
    hub: "Jeux de stratégie spatiale",
    readNext: "Lire ensuite :",
    allPages: "Toutes les comparaisons",
    readMore: "En savoir plus dans le wiki :",
    /** Above the list of genre pages at the foot of the landing page. */
    landingLinks: "Jeux de stratégie spatiale :",
    /** Alt text and caption of the map picture on the genre pages. */
    mapAlt: "Trois joueurs en guerre sur la carte de Swarm MMO : des essaims de sondes volent entre des planètes numérotées et deux soleils.",
    mapCaption: "Chaque planète affiche son nombre de sondes. Les lignes sont des essaims en vol.",
  },
  leaderboard: {
    rank: "#",
    player: "Joueur",
    clan: "Clan",
    members: "Membres",
    energy: "Énergie",
    noPlayers: "Aucun joueur pour l'instant.",
    noClans: "Aucun clan pour l'instant.",
    updating: "Le classement est en cours de mise à jour ; revenez dans un instant.",
  },
};
