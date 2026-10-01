// Le texte de la page d'accueil en français : l'argument, la bande de faits, les
// légendes des scènes et les questions qu'un joueur se pose avant de lancer la partie.
//
// Les réponses de la FAQ contiennent des balises <a> et sont insérées brutes ; tous les
// autres champs sont rendus en texte et échappés, donc ici on écrit un simple "&".
//
// Sans JSX : les tests Playwright importent LANDING_CONTENT.
import { DISCORD_URL, PLAY_PATH } from "../../site.js";
import type { LandingContent, QuestionAnswer } from "../../types.js";

const TITLE = "Swarm MMO — MMO spatial gratuit dans le navigateur";
const DESCRIPTION =
  "Swarm MMO est un MMO spatial gratuit dans le navigateur. Possédez des planètes, envoyez des sondes et effondrez le trou noir d'une galaxie.";

const FACTS = [
  { label: "Prix", value: "Gratuit" },
  { label: "Installation", value: "Aucune, se joue dans le navigateur" },
  { label: "Compte", value: "Facultatif" },
  { label: "Monde", value: "Persistant" },
];

const TILES = [
  {
    preset: "expand",
    label: "Une planète natale prenant les planètes neutres qui l'entourent",
    title: "Prenez les neutres",
    description: "Prenez des planètes neutres ou ennemies pour agrandir votre territoire",
  },
  {
    preset: "sun",
    label: "Deux joueurs envoyant des sondes vers un soleil disputé",
    title: "Tenez un soleil",
    description: "Prenez des soleils pour récolter de l'énergie et améliorer votre technologie",
  },
  {
    preset: "blackhole",
    label: "Des soleils relayant des super-sondes vers un trou noir jusqu'à son effondrement",
    title: "Faites s'effondrer la galaxie",
    description: "Faites s'effondrer un trou noir et détruisez des galaxies entières",
  },
];

/**
 * Questions qu'un joueur se pose avant de cliquer pour la première fois, pas des
 * questions de mécanique. Ce même tableau alimente la FAQ de la page et le résultat
 * enrichi FAQPage.
 */
const FAQ: QuestionAnswer[] = [
  {
    question: "Swarm MMO est-il gratuit ?",
    answer:
      'Oui, et il n\'y a rien à installer. Les crédits sont une monnaie facultative pour les skins, les émotes, les couleurs et le Centre de commandement ; ils ne donnent jamais de sondes, de production ni de force de combat, et les météorites et les quêtes en offrent gratuitement. Voir <a href="/fr/wiki/cosmetics">Crédits et skins</a>.',
  },
  {
    question: "Ai-je besoin d'un compte ?",
    answer:
      "Non. Vous appuyez sur jouer et vous démarrez en tant qu'invité. Lier un e-mail conserve votre progression sur plusieurs appareils et est requis avant de pouvoir dépenser des crédits ; les crédits gagnés en tant qu'invité vous suivent dans le compte sur lequel vous vous connectez.",
  },
  {
    question: "Que se passe-t-il pendant que je suis hors ligne ?",
    answer:
      'Les planètes continuent de produire, les automatisations continuent de se déclencher, et les autres joueurs continuent d\'attaquer. Revenir avec un empire plus petit que celui laissé est un résultat normal. Voir <a href="/fr/wiki/automation">Automatisation</a>.',
  },
  {
    question: "Combien de temps dure une galaxie ?",
    answer:
      'Il n\'y a pas de manches ; de nouvelles galaxies apparaissent à mesure que les existantes se remplissent. Une galaxie ne dure pas éternellement toute seule : laissez son trou noir sans garnison et il finit par devenir instable et vider la galaxie, sans payer personne. Le délai exact est sur <a href="/fr/wiki/black-holes">Trous noirs</a>. Le prestige, l\'énergie, les niveaux de technologie, les crédits et les skins sont liés à votre compte et survivent à chaque effondrement.',
  },
  {
    question: "Est-ce que ça fonctionne sur téléphone ?",
    answer:
      "Oui. Le jeu tourne dans tout navigateur mobile récent, et le glisser-déposer, la sélection par cadre et les menus radiaux fonctionnent tous à l'écran tactile. L'ajouter à l'écran d'accueil l'installe comme application web progressive.",
  },
  {
    question: "Où puis-je apprendre le reste ?",
    answer: `Le <a href="/fr/wiki">wiki</a> couvre chaque mécanique avec les chiffres réels, et le <a href="${DISCORD_URL}" rel="noopener">Discord</a> est l'endroit où les clans recrutent.`,
  },
];

export const LANDING_CONTENT: LandingContent = {
  title: TITLE,
  description: DESCRIPTION,
  heroLeadHtml:
    "<b>Jeu de stratégie spatiale gratuit dans le navigateur.</b> Possédez des planètes, lancez des essaims de sondes et affrontez d'autres joueurs pour une galaxie qui continue de tourner pendant que vous êtes hors ligne.",
  playNoteHtml: `Sans téléchargement, sans inscription. Vous démarrez en tant qu'invité. <a href="${PLAY_PATH}?login=1&lang=fr">Se connecter à la place</a>`,
  aboutHeading: "À propos du jeu",
  aboutHtml: `
<p>Swarm MMO est un <a href="/fr/jeux-de-strategie-spatiale/mmo-spatial">MMO spatial</a> dans le navigateur avec une seule ressource et un seul geste. Les planètes que vous possédez produisent des sondes, et vous glissez des sondes vers ce que vous voulez prendre. Il n'y a ni file de construction ni limite de capacité : une planète peut conserver un stock indéfiniment, et rien ne se dégrade.</p>
<p>Vous démarrez sur une planète natale entourée de planètes neutres, dans une galaxie qui contient aussi des soleils et un trou noir en son centre. Les soleils rapportent de l'énergie, l'énergie paie la technologie, et le trou noir est la seule condition de victoire. Le faire s'effondrer détruit toute la galaxie, vos propres possessions incluses, et rapporte en échange un bonus permanent.</p>`,
  questionsHeading: "Questions",
  guidesHeading: "Guides",
  guidesLeadHtml:
    'Le wiki documente chaque mécanique avec les chiffres utilisés par le code. Si vous venez d\'un autre jeu, les <a href="/fr/jeux-de-strategie-spatiale">pages du genre</a> les comparent côte à côte.',
  closerHeading: "Quelqu'un est en train de prendre des planètes en ce moment",
  closerHtml:
    'Gratuit, dans le navigateur, sans inscription. Ou voyez qui est en tête sur le <a href="/fr/leaderboard">classement</a>.',
  facts: FACTS,
  tiles: TILES,
  faq: FAQ,
};
