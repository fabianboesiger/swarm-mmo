// Les pages de genre en français : le hub de la catégorie et les comparatifs qui en dépendent.
//
// Elles répondent à une recherche plutôt qu'elles ne documentent une mécanique. Quelqu'un
// arrive depuis une requête comme "jeu comme ogame", ne connaît rien au jeu et décide en une
// dizaine de secondes s'il continue à lire. C'est pourquoi chaque page dit ce qu'est le jeu,
// le compare honnêtement à ce que la personne a cherché, et dit clairement ce qu'il ne fait
// pas. Une page qui se contenterait de vendre serait une porte d'entrée artificielle, et
// mériterait d'être traitée comme telle.
//
// Les corps sont du HTML de confiance écrit à la main (avec <b>/<table> volontaires) et sont
// injectés bruts. Le reste est échappé, il porte donc un "&" tout simple.
//
// Les chiffres viennent uniquement de `b`, pour qu'une constante retouchée déplace toutes les
// langues à la fois.
//
// Sans JSX : les tests Playwright importent ce module.
import { PLAY_PATH } from "../../site.js";
import type { Balance } from "../numbers.js";
import type { GenreHubContent, GenrePage } from "../../types.js";

const SUFFIX = " — Swarm MMO";

export function genreHub(b: Balance): GenreHubContent {
  return {
    segment: "jeux-de-strategie-spatiale",
    title: "MMO spatial et jeux de stratégie en navigateur" + SUFFIX,
    description:
      "Swarm MMO est un MMO spatial gratuit dans le navigateur, sans installation. Comparaison avec les constructeurs d'empire au tour par tour et les jeux de territoire en temps réel comme OGame et Galcon.",
    heading: "MMO spatial et jeux de stratégie en navigateur",
    lead: "Les deux moitiés du genre, les quatre questions qui les séparent, et où se situe Swarm MMO.",
    introHtml: `
<p>La stratégie spatiale en navigateur recouvre deux types de jeux assez différents, et ce que la plupart des gens entendent par "un jeu comme celui auquel je jouais" revient à savoir duquel des deux ils parlent.</p>

<h2>Deux types de jeu</h2>
<p><b>Les constructeurs d'empire au tour par tour.</b> Vous tenez une planète, mettez des bâtiments en file d'attente, attendez qu'une mine se termine, et envoyez des flottes qui arrivent des heures plus tard. OGame est la référence et l'essentiel du genre garde sa forme : plusieurs ressources, un arbre de recherche, une file de construction, une alliance avec qui se coordonner. Une session dure quelques minutes de réglage de files d'attente, et l'attente se produit que vous regardiez ou non.</p>
<p><b>Les jeux de territoire en temps réel.</b> Vous glissez des unités d'une planète à une autre et le combat se résout à l'arrivée, en quelques secondes. Galcon est la référence. La production est automatique, il n'y a pas de file d'attente, et la seule décision est de savoir où envoyer ce que vous avez déjà. Une session dure aussi longtemps que la partie.</p>
<p>Swarm MMO est la seconde forme tournant sur l'horloge de la première. Les sondes sont la seule ressource et glisser-déposer le seul ordre que vous donnez, mais la galaxie est persistante et partagée : chaque essaim traverse une carte que d'autres joueurs se disputent au même moment, ce qui en fait un MMO spatial plutôt qu'une partie autonome.</p>

<h2>Quatre questions à se poser</h2>
<p>Les captures d'écran de ce genre se ressemblent toutes. Voici les différences qui changent vraiment la façon dont on joue.</p>
<p><b>Est-ce que ça tourne en votre absence ?</b> Dans Swarm MMO, une planète de niveau L produit L sondes par minute, connecté ou non, jusqu'au niveau ${b.maxPlanetLevel}, et rien ne se dégrade. Une planète peut accumuler un stock pendant une semaine. C'est vrai aussi pour les planètes de tout le monde, donc revenir avec un empire plus petit qu'à votre départ est un résultat ordinaire, pas un bug.</p>
<p><b>Peut-on acheter de la puissance ?</b> Les crédits achètent des skins, des émotes, des couleurs et le panneau du Centre de commandement, qui coûte à partir de ${b.commandCentreDayCredits} crédits pour un seul jour, ou ${b.commandCentreCredits} crédits pour ${b.commandCentreDays} jours. Ils n'achètent jamais de sondes, de production ni de force de combat. Les météorites rapportent ${b.meteoriteReward} crédits et les trois quêtes de départ ${b.questReward} chacune, donc on atteint cette monnaie sans rien dépenser.</p>
<p><b>Est-ce que ça se termine ?</b> Beaucoup de jeux de stratégie en navigateur tournent par manches et réinitialisent tout le monde à la fin de chacune. Swarm MMO n'a pas de manches. Il a une condition de victoire : tenir tous les soleils d'une galaxie, capturer le trou noir en son centre, y stocker ${b.collapseThreshold} mégasondes, et l'effondrer. L'effondrement détruit cette galaxie, vos propres planètes incluses, et augmente définitivement l'énergie que produit ensuite chaque soleil que vous possédez. Une galaxie peut aussi finir toute seule : un trou noir sans garnison devient instable au jour ${b.instabilityDays} et finit par l'effondrer sans payer personne.</p>
<p><b>Est-ce que ça marche sur téléphone ?</b> Le glisser-déposer, la sélection par cadre et les menus radiaux ont été conçus autant pour un écran tactile que pour une souris, et le site peut être ajouté à l'écran d'accueil comme application web progressive. Il n'existe pas de version mobile séparée qui traînerait derrière la version bureau.</p>

<h2>D'où viennent les chiffres</h2>
<p>Chaque chiffre de cette page sort des constantes du jeu lui-même. Le <a href="/fr/wiki">wiki</a> documente le reste : la production et le coût des améliorations sur <a href="/fr/wiki/planets">Planètes</a>, comment se résout un combat sur <a href="/fr/wiki/attacking">Attaquer</a>, et le chemin complet jusqu'à un effondrement sur <a href="/fr/wiki/black-holes">Trous noirs</a>.</p>`,
    comparisonsHeading: "Si vous jouiez à autre chose",
    questionsHeading: "Questions",
    guidesHeading: "Guides",
    guidesLeadHtml:
      'Le wiki documente chaque mécanique avec les chiffres utilisés par le code. <a href="/fr/wiki">Tous les sujets</a>.',
    faq: [
      {
        question: "Quel est le meilleur jeu de stratégie spatiale en navigateur ?",
        answer:
          'Il n\'y a pas de réponse unique, parce que le genre se scinde entre constructeurs d\'empire lents et jeux de territoire rapides, et ces deux formes conviennent à des joueurs différents. Si vous voulez des files d\'attente, de la recherche et des flottes qui mettent des heures, la famille OGame est ce qu\'il vous faut. Si vous voulez donner un seul type d\'ordre et le voir se résoudre en quelques secondes, Swarm MMO ou Galcon sont plus proches. Le <a href="/fr/jeux-de-strategie-spatiale/comme-ogame">comparatif avec OGame</a> détaille la différence.',
      },
      {
        question: "Les jeux de stratégie en navigateur sont-ils toujours pay-to-win ?",
        answer:
          "Beaucoup le sont, au sens précis où l'argent achète de la production ou de la vitesse de construction. Il vaut la peine de vérifier ce que fait vraiment la monnaie d'un jeu avant d'y investir du temps. Dans Swarm MMO, les crédits achètent des cosmétiques et un panneau d'interface, rien qui n'affecte un combat.",
      },
      {
        question: "Faut-il installer quelque chose pour jouer à Swarm MMO ?",
        answer:
          "Non. Il tourne dans n'importe quel navigateur récent, sur ordinateur ou mobile, et vous démarrez en tant qu'invité sans compte. Lier un e-mail conserve votre progression d'un appareil à l'autre.",
      },
      {
        question: "Combien de temps dure une session ?",
        answer:
          "Aussi longtemps que vous voulez. Envoyer un essaim et le regarder arriver prend moins d'une minute, et l'automatisation peut maintenir un empire entre les sessions. La fin de partie se mesure en jours, pas en minutes.",
      },
    ],
  };
}

export function genrePages(b: Balance): GenrePage[] {
  return [
    {
      page: "like-ogame",
      slug: "comme-ogame",
      nav: "Jeux comme OGame",
      title: "Jeux comme OGame" + SUFFIX,
      description:
        "Ce qui passe d'OGame à Swarm MMO et ce qui ne passe pas : pas de files de construction, une seule ressource, des flottes qui arrivent en secondes, et une galaxie qu'on peut réellement gagner.",
      heading: "Jeux comme OGame",
      lead: "Ce qui passe, ce qui ne passe pas, et où regarder ailleurs.",
      body: `
<p>Ceux qui quittent OGame veulent en général retrouver les quatre mêmes choses ailleurs : un univers qui continue de tourner une fois déconnecté, une alliance avec qui avancer, des attaques qui mettent un temps réel à arriver, et rien à installer. Swarm MMO a les quatre. Sur presque tout le reste, c'est un jeu plus petit et plus fruste, et c'est le résumé honnête.</p>

<h2>Côte à côte</h2>
<table>
<thead><tr><th></th><th>OGame</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Ressources</td><td>Métal, cristal, deutérium, énergie</td><td>Sondes, et énergie des soleils</td></tr>
<tr><td>File de construction</td><td>Centrale dans le jeu</td><td>Aucune. La production est automatique</td></tr>
<tr><td>Production hors ligne</td><td>Oui</td><td>Oui, ${b.maxPlanetLevel} sondes par minute au niveau maximum</td></tr>
<tr><td>Trajet de flotte</td><td>Des minutes à des heures</td><td>Des secondes, plus en traversant une frontière de galaxie</td></tr>
<tr><td>Combat</td><td>Composition des vaisseaux, manches, débris</td><td>Le plus grand essaim gagne, le reste garde la planète</td></tr>
<tr><td>Alliances</td><td>Alliances avec des rangs</td><td>Clans avec des rangs et vision partagée</td></tr>
<tr><td>Fin de partie</td><td>Sans fin</td><td>Effondrer le trou noir d'une galaxie</td></tr>
<tr><td>Session</td><td>Minutes, plusieurs fois par jour</td><td>Minutes, ou automatisée entre les visites</td></tr>
<tr><td>Installation</td><td>Navigateur</td><td>Navigateur</td></tr>
</tbody>
</table>

<h2>Ce qui est vraiment différent</h2>
<p>La profondeur d'OGame tient dans la préparation. Vous décidez quoi construire, dans quel ordre, contre quel voisin, et un raid est le résultat d'un plan tracé des jours plus tôt. Swarm MMO n'a rien de cette mécanique. Chaque planète produit la même chose, chaque ordre est le même ordre, et les décisions portent sur où et quand plutôt que sur quoi.</p>
<p>L'autre différence, c'est l'horloge. Un essaim atterrit en quelques secondes, donc une frontière peut bouger sous vos yeux. L'horloge lente est ailleurs : la technologie s'achète avec l'énergie des soleils que vous tenez, monte jusqu'au niveau ${b.maxTechLevel}, et une montée complète coûte ${b.techRunTotal} d'énergie, un objectif qui se mesure en jours. Traverser une frontière de galaxie coûte une part de l'essaim qui dépend de l'autre côté, jusqu'à l'essaim entier contre une galaxie encore dans ses ${b.gracePeriodDays} premiers jours, donc la carte a une vraie distance même si rien ne voyage pendant des heures.</p>

<h2>Ce que Swarm MMO n'a pas</h2>
<ul>
<li><b>Pas d'espionnage.</b> Vous voyez ce qui se trouve sur une planète si elle est dans votre champ de vision ; il n'y a pas de sondes à envoyer pour un rapport et rien à cacher.</li>
<li><b>Pas de composition de flotte.</b> Il y a une seule unité. Un combat se décide au nombre d'arrivants, pas à ce qu'ils sont.</li>
<li><b>Pas d'arbre de recherche de cette profondeur.</b> Les technologies sont une poignée de voies achetées avec de l'énergie, pas un réseau avec des prérequis.</li>
<li><b>Pas de commerce, de marché ni d'expéditions.</b> On n'achète rien à un autre joueur et il n'y a nulle part où envoyer une flotte sauf contre quelque chose.</li>
<li><b>Pas de lunes ni de champs de débris.</b> Un essaim détruit ne laisse rien derrière lui.</li>
</ul>
<p>Si ce sont ces aspects d'OGame que vous aimiez, les alternatives les plus proches sont Hades' Star et Astro Empires, qui conservent les files d'attente et le détail des flottes. Swarm MMO est le mauvais jeu pour ce manque et il ne sert à rien de prétendre le contraire.</p>

<h2>Ce qui passe vraiment</h2>
<p>L'habitude qui se transpose le mieux est la surveillance des frontières. Des planètes qui changent de couleur près des vôtres signifient que quelqu'un s'étend vers vous, et la réponse est celle de toujours : renforcer celles que vous comptez garder et les améliorer. Une amélioration coûte ${b.upgradeCostPerLevel} &times; niveau&sup2; sondes, soit ${b.upgradeToLevel2} pour le niveau 2, ${b.upgradeToLevel3} pour le niveau 3, ${b.upgradeToLevel4} pour le niveau 4, jusqu'au niveau ${b.maxPlanetLevel}.</p>
<p>Les clans fonctionnent comme une alliance. Les membres partagent la vision, peuvent renforcer les planètes les uns des autres, et une galaxie compte comme conquise quand le clan tient à lui seul tous ses soleils, ce qui rend le trou noir prenable.</p>
<p><a href="${PLAY_PATH}?lang=fr">Jouer</a> ne coûte rien et ne demande pas de compte, donc le moyen le moins cher de savoir si l'échange vous convient prend environ cinq minutes.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Swarm MMO ressemble-t-il à OGame ?",
          answer:
            "En structure, oui : un univers partagé et persistant, une production hors ligne, des clans, et aucun client à installer. Dans le détail, non : il n'y a pas de files de construction, une seule ressource au lieu de quatre, et les attaques arrivent en secondes plutôt qu'en heures.",
        },
        {
          question: "Swarm MMO a-t-il des files de construction et de la recherche comme OGame ?",
          answer: `Aucune file. La production est automatique et le niveau d'une planète fixe son rythme. Il y a des technologies, achetées avec l'énergie des soleils que vous tenez et montant jusqu'au niveau ${b.maxTechLevel}, mais ce sont une poignée de voies plutôt qu'un arbre avec des prérequis.`,
        },
        {
          question: "Peut-on m'attaquer pendant que je suis déconnecté ?",
          answer:
            "Oui. La galaxie tourne en continu et les autres joueurs ne s'arrêtent pas quand vous fermez l'onglet. L'automatisation peut défendre et étendre en votre absence, et le journal vous dit ce qui s'est passé à votre retour.",
        },
        {
          question: "Y a-t-il une fin à un univers de Swarm MMO ?",
          answer: `Oui, et c'est la condition de victoire plutôt qu'une réinitialisation programmée. Tenez tous les soleils d'une galaxie, prenez le trou noir en son centre, stockez ${b.collapseThreshold} mégasondes et effondrez-le. Votre prestige, votre énergie, votre technologie, vos crédits et vos skins survivent à l'effondrement ; la galaxie non.`,
        },
      ],
      wikiLinks: ["clans", "energy-and-tech", "automation", "black-holes"],
    },
    {
      page: "like-galcon",
      slug: "comme-galcon",
      nav: "Jeux comme Galcon",
      title: "Jeux comme Galcon" + SUFFIX,
      description:
        "Swarm MMO reprend le geste de glisser entre planètes de Galcon dans une galaxie partagée et persistante : pas de manches, pas de plafond de capacité, des milliers de joueurs et une condition de victoire.",
      heading: "Jeux comme Galcon",
      lead: "Le même geste, sur une galaxie partagée avec tout le monde plutôt qu'une partie privée.",
      body: `
<p>Galcon est le jeu qui a fixé le geste : glisser d'une planète que vous possédez vers celle que vous voulez, et une part de ce qui s'y trouve s'envole et se bat. Swarm MMO reprend le même geste. Ce qui change, c'est tout ce qui l'entoure, ce qui fait une partie et non une simple mécanique.</p>

<h2>Côte à côte</h2>
<table>
<thead><tr><th></th><th>Galcon</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Ordre principal</td><td>Glisser entre planètes</td><td>Glisser entre planètes</td></tr>
<tr><td>Durée</td><td>Une partie, de quelques minutes</td><td>Sans manches, mais une galaxie finit quand même</td></tr>
<tr><td>Adversaires</td><td>Une poignée, ou une IA</td><td>Toute la galaxie à la fois</td></tr>
<tr><td>Carte</td><td>Générée à chaque partie</td><td>Une galaxie spirale partagée, et d'autres à mesure qu'elles se remplissent</td></tr>
<tr><td>Capacité</td><td>Les planètes plafonnent</td><td>Pas de plafond, et rien ne se dégrade</td></tr>
<tr><td>Progression</td><td>Aucune entre les parties</td><td>Énergie, technologie, prestige sur votre compte</td></tr>
<tr><td>Hors ligne</td><td>La partie se termine</td><td>La production et l'automatisation continuent</td></tr>
<tr><td>Victoire</td><td>Tenir la carte</td><td>Effondrer le trou noir d'une galaxie</td></tr>
</tbody>
</table>

<h2>Ce que change la persistance</h2>
<p>Dans une partie, épargner n'existe pas. Tout ce que vous avez est soit engagé, soit perdu au moment où la partie se termine. Swarm MMO n'a pas de limite de capacité et rien ne se dégrade, donc une planète peut garder un stock indéfiniment et attendre est une vraie stratégie. Une planète de niveau ${b.maxPlanetLevel} ajoute ${b.maxPlanetLevel} sondes par minute à ce stock, chaque minute, que vous soyez là ou non.</p>
<p>Cela change aussi ce que coûte une erreur. Une partie perdue se termine en quelques minutes ; une frontière perdue est quelque chose avec quoi on vit. Cela joue dans les deux sens, parce qu'un voisin qui s'étend trop est une frontière que vous pouvez déplacer pour le reste de la semaine.</p>
<p>Les soleils et les trous noirs n'ont pas d'équivalent dans Galcon. Un soleil rapporte de l'énergie, l'énergie achète de la technologie, et les sondes envoyées vers un soleil se convertissent au taux de ${b.superProbeCost} pour 1 en super-sondes à leur arrivée. Les super-sondes se convertissent à nouveau au taux de ${b.megaProbeCost} pour 1 en mégasondes sur un trou noir, et ${b.collapseThreshold} mégasondes sur un trou noir que vous tenez permettent d'effondrer la galaxie.</p>

<h2>Ce que Swarm MMO n'a pas</h2>
<ul>
<li><b>Pas de parties.</b> Il n'y a rien à quoi s'inscrire ni de salon d'attente. Vous démarrez directement sur la carte en cours.</li>
<li><b>Pas d'adversaires IA.</b> Les planètes neutres ont des garnisons, mais rien ne joue délibérément contre vous à part d'autres joueurs.</li>
<li><b>Pas de campagne solo ni de mode puzzle.</b></li>
<li><b>Pas de durée fixe.</b> Si vous voulez un jeu qui se termine le temps d'un trajet de tram, ce n'est pas la bonne forme.</li>
</ul>
<p>Auralux et Eufloria sont les jeux les plus proches qui conservent la forme courte et autonome. Galcon lui-même reste la version la plus épurée de cette formule.</p>

<h2>Démarrer avec une habitude de Galcon</h2>
<p>La mémoire musculaire se transpose directement, et deux habitudes doivent s'ajuster. Étendez-vous plus qu'une partie ne le récompenserait, parce que chaque planète prise rapporte tant que vous la gardez. Et améliorez, ce qui n'a pas d'équivalent dans Galcon : ${b.upgradeCostPerLevel} &times; niveau&sup2; sondes achètent un niveau, soit ${b.upgradeToLevel2} pour le niveau 2 et ${b.upgradeToLevel3} pour le niveau 3, et un niveau plus élevé est un rythme durablement plus élevé plutôt qu'un gain unique.</p>
<p><a href="${PLAY_PATH}?lang=fr">Jouer</a> dans un navigateur, en tant qu'invité, sans rien installer.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Swarm MMO est-il la même chose que Galcon ?",
          answer:
            "L'ordre principal est le même : glisser de votre planète vers une cible et une part de vos sondes s'envole vers elle. La différence est que la carte est persistante et partagée plutôt qu'une partie, donc la production, les améliorations et le territoire continuent d'une session à l'autre.",
        },
        {
          question: "Y a-t-il des parties courtes dans Swarm MMO ?",
          answer:
            "Non. Il n'y a ni manches ni salon d'attente. Une galaxie finit toujours par se terminer, effondrée par un joueur ou laissée devenir instable, mais une nouvelle apparaît aussitôt et une visite elle-même peut être aussi courte que vous voulez.",
        },
        {
          question: "Les planètes plafonnent-elles comme dans Galcon ?",
          answer:
            "Non. Il n'y a pas de limite de capacité et rien ne se dégrade, donc une planète peut garder un stock arbitrairement grand. Cela fait d'épargner une vraie option plutôt qu'un gaspillage.",
        },
        {
          question: "Puis-je jouer à Swarm MMO contre une IA ?",
          answer:
            "Non. Les planètes neutres ont une garnison et doivent être prises, mais tout adversaire qui agit contre vous est un autre joueur.",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "planets", "suns"],
    },
    {
      page: "idle",
      slug: "idle",
      nav: "Jeu spatial idle",
      title: "Jeux spatiaux idle et incrémentaux" + SUFFIX,
      description:
        "Swarm MMO produit des sondes hors ligne, automatise sa propre expansion, et utilise l'effondrement d'une galaxie comme couche de prestige. C'est aussi un jeu PvP, ce que la plupart des idle ne sont pas.",
      heading: "Jeux spatiaux idle et incrémentaux",
      lead: "Ce qu'il a d'idle, ce qu'il n'a pas, et à quoi ressemble une partie de prestige.",
      body: `
<p>Swarm MMO a les trois éléments dont est bâti un jeu incrémental : un rythme qui croît, une automatisation qui supprime les clics, et une réinitialisation qui se rentabilise elle-même. Il a aussi d'autres joueurs, qui peuvent prendre ce que ce rythme a produit. Si ce dernier point est rédhibitoire, ce n'est pas le jeu qu'il vous faut, et le reste de la page n'y changera rien.</p>

<h2>Le rythme</h2>
<p>Chaque planète que vous possédez produit des sondes chaque minute, selon son niveau : le niveau 1 en fait 1, le niveau ${b.maxPlanetLevel} en fait ${b.maxPlanetLevel}. Un niveau coûte ${b.upgradeCostPerLevel} &times; niveau&sup2; sondes, soit ${b.upgradeToLevel2} pour le niveau 2, ${b.upgradeToLevel3} pour le niveau 3, ${b.upgradeToLevel4} pour le niveau 4. Il n'y a pas de limite de capacité et rien ne se dégrade, donc le stock ne fait que croître sauf si vous le dépensez ou perdez la planète.</p>
<p>La croissance vient de deux sources à la fois : plus de planètes, et des niveaux plus élevés sur celles que vous avez. Les soleils en ajoutent une troisième, en rapportant l'énergie qui achète la technologie jusqu'au niveau ${b.maxTechLevel}, pour un coût de ${b.techRunTotal} d'énergie pour une montée complète.</p>

<h2>L'automatisation</h2>
<p>Cliquer devient facultatif passées les premières minutes. Une planète peut être réglée pour s'améliorer d'elle-même dès qu'elle en a les moyens, et pour envoyer ses sondes à un seuil que vous choisissez entre ${b.thresholdMin} et ${b.thresholdMax}, soit vers le soleil allié le plus proche, soit vers une cible que vous désignez sur la carte. Les soleils font la même chose un cran au-dessus, en nourrissant de super-sondes le trou noir de leur galaxie.</p>
<p>Le Centre de commandement applique l'un de ces réglages à tout un empire en une seule action, par tranches de ${b.commandBatchSize} planètes maximum, ce qui fait la différence entre gérer cinquante planètes et cinq cents. Il coûte ${b.commandCentreCredits} crédits pour ${b.commandCentreDays} jours, ou ${b.commandCentreDayCredits} crédits pour un seul jour.</p>

<h2>La couche de prestige</h2>
<p>Un effondrement est la réinitialisation. Tenez tous les soleils d'une galaxie, capturez le trou noir en son centre, stockez-y ${b.collapseThreshold} mégasondes et effondrez-le. La galaxie est détruite, vos planètes qui s'y trouvent incluses, et chaque soleil que vous possédez ensuite produit définitivement plus d'énergie. Le prestige, l'énergie, les niveaux de technologie, les crédits et les skins vivent sur le compte et survivent à chaque effondrement.</p>
<p>La chaîne de conversion est ce qui fait d'un effondrement un projet plutôt qu'un achat : les sondes deviennent des super-sondes sur un soleil au taux de ${b.superProbeCost} pour 1, les super-sondes deviennent des mégasondes sur un trou noir au taux de ${b.megaProbeCost} pour 1, et tout ce qui n'atteint pas une unité entière arrive comme rien du tout. Traverser une frontière de galaxie coûte une part de l'essaim qui baisse à mesure que la galaxie cible vieillit, et fait monter les deux planchers avec elle : la totalité pendant les ${b.gracePeriodDays} premiers jours d'une galaxie où des joueurs sont apparus, le temps qu'ils ont avant que quiconque de l'extérieur puisse les atteindre, puis ${b.borderTollDecayPctPerDay} pour cent de moins chaque jour jusqu'à ce que la frontière soit libre au jour ${b.borderTollOpenDays}. Il y a toujours une galaxie sans aucune frontière, pour qu'il y ait toujours un endroit à attaquer à pleine puissance.</p>

<h2>Où il cesse d'être un jeu idle</h2>
<ul>
<li><b>Votre rythme est contesté.</b> Des planètes peuvent vous être prises pendant que vous êtes hors ligne. L'automatisation défend et étend, mais ne garantit rien.</li>
<li><b>La réinitialisation demande une galaxie entière.</b> Un effondrement est conditionné à la possession de tous ses soleils, donc le prestige est une conquête et non un seuil qu'on franchit en attendant.</li>
<li><b>Les chiffres restent petits.</b> La production est linéaire selon le niveau et il n'y a pas de croissance exponentielle à observer, donc si l'attrait est de voir un compteur atteindre 1e30, ce n'est pas ça.</li>
</ul>
<p>Ce qu'il partage avec le genre, c'est que le temps passé loin n'est pas perdu, et qu'un empire assez grand pour devenir fastidieux est un empire qu'on peut automatiser. <a href="${PLAY_PATH}?lang=fr">Jouer</a> dans un navigateur, sans installation, sans compte.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Swarm MMO est-il un jeu idle ?",
          answer:
            "En partie. La production et l'automatisation continuent hors ligne et un empire peut tourner presque sans intervention, mais c'est un jeu joueur contre joueur, donc ce que vous laissez tourner peut vous être pris en votre absence.",
        },
        {
          question: "Swarm MMO a-t-il du prestige ?",
          answer: `Oui. Effondrer le trou noir d'une galaxie détruit cette galaxie, vos possessions incluses, et augmente définitivement l'énergie que produit chaque soleil que vous possédez. Il faut tous les soleils de la galaxie et ${b.collapseThreshold} mégasondes sur le trou noir.`,
        },
        {
          question: "Que peut-on automatiser ?",
          answer: `Les améliorations de planètes, et l'envoi de sondes à un seuil entre ${b.thresholdMin} et ${b.thresholdMax} vers le soleil allié le plus proche ou une cible choisie. Les soleils peuvent nourrir leur trou noir de la même façon. Prendre quelque chose qui n'appartient à personne exige une cible choisie à la main, ou le <a href="/fr/wiki/command-center">Centre de commandement</a>, qui peut pointer tout un empire vers ses voisins non revendiqués les plus proches en une seule action. Une requête enregistrée du Centre de commandement peut aussi s'exécuter selon un planning.`,
        },
        {
          question: "Est-ce que je perds ma progression si j'arrête de jouer ?",
          answer:
            "Des planètes peuvent être perdues, mais rien sur le compte ne l'est. Le prestige, l'énergie, les niveaux de technologie, les crédits et les skins persistent, et la production continue en votre absence.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "planets"],
    },
  ];
}
