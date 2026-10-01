// Prose en français pour les pages qui ne sont pas le wiki : le hub, le classement et la 404.
// Le texte de la page d'accueil se trouve dans landing.ts, avec ses données et ses questions.
//
// Les phrases qui contiennent un lien sont chacune une seule chaîne HTML, pour qu'un
// traducteur puisse déplacer le lien où le français le demande. Voir la note dans
// ../../types.ts.
import { DISCORD_URL } from "../../site.js";
import type { LeaderboardContent, NotFoundContent, PatchNotesContent, WikiHubContent } from "../../types.js";

export const WIKI_HUB: WikiHubContent = {
  title: "Wiki Swarm MMO — Comment jouer, planètes, combat et prestige",
  description:
    "Comment jouer à Swarm MMO, avec les chiffres qu'utilise le jeu : production et coûts d'amélioration des planètes, combat, soleils, trous noirs, énergie et technologie, clans, automatisation et contrôles.",
  heading: "Wiki Swarm MMO",
  lead: "Guides sur les mécaniques, les contrôles et la fin de partie de Swarm MMO, un MMO de stratégie spatiale en temps réel et gratuit.",
  introHtml:
    "<p>Swarm MMO est un jeu de stratégie spatiale persistant qui se joue dans le navigateur. Vous possédez des planètes qui produisent des sondes, lancez des essaims pour capturer des mondes ennemis ou neutres, tenez des soleils pour obtenir de l'énergie, et travaillez à conquérir une galaxie entière afin d'en effondrer le trou noir pour un prestige permanent. L'univers continue de tourner pendant que vous êtes hors ligne.</p>",
  guidesHeading: "Guides",
  outroHtml: `Vous venez d'un autre jeu ? Voyez la comparaison dans <a href="/fr/jeux-de-strategie-spatiale">jeux de stratégie spatiale</a>. Des questions ou envie de faire équipe ? <a href="${DISCORD_URL}" rel="noopener">Rejoignez le Discord</a>.`,
};

export const LEADERBOARD: LeaderboardContent = {
  title: "Classement — Swarm MMO",
  description:
    "Classement en direct de Swarm MMO : les meilleurs joueurs et clans classés par énergie cumulée dans ce MMO de stratégie spatiale gratuit sur navigateur.",
  heading: "Classement Swarm MMO",
  lead: "Les meilleurs commandants et clans de Swarm MMO, classés par énergie cumulée.",
  introHtml:
    "Le classement évolue en continu à mesure que les joueurs capturent des soleils, gagnent des galaxies et développent leurs empires. Pensez-vous pouvoir entrer dans le top 100 ?",
  playersHeading: "Meilleurs joueurs",
  clansHeading: "Meilleurs clans",
  outroHtml:
    'Nouveau ici ? Le <a href="/fr/wiki">wiki de Swarm MMO</a> explique comment fonctionnent l\'énergie, les soleils et les trous noirs.',
};

export const PATCH_NOTES: PatchNotesContent = {
  title: "Notes de mise à jour — Swarm MMO",
  description:
    "Tous les changements de Swarm MMO qu'un joueur remarquerait, datés, les plus récents en premier : nouvelles mécaniques, changements d'équilibrage et corrections.",
  heading: "Notes de mise à jour",
  lead: "Ce qui a changé dans Swarm MMO, le plus récent en premier.",
};

export const NOT_FOUND: NotFoundContent = {
  title: "Page introuvable — Swarm MMO",
  description:
    "Cette page n'existe pas. Jouez à Swarm MMO, un MMO de stratégie spatiale gratuit sur navigateur.",
  heading: "Perdu dans l'espace profond",
  lead: "Cette page a dérivé hors de portée. Il n'y a rien ici.",
  back: "Retour à la galaxie",
  outroHtml:
    'Ou allez sur le <a href="/fr/wiki">wiki</a> ou le <a href="/fr/leaderboard">classement</a>.',
};
