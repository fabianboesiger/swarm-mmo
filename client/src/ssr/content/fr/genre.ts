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
    // Query ownership, checked by keywordOwnership.test.ts: the hub owns the space MMO head
    // term since 82da813 (5 Oct 2026). Do not move it to the space-mmo article or the landing.
    title: "MMO spatial et jeux de stratégie en navigateur" + SUFFIX,
    description:
      "MMO spatiaux comparés : OGame, EVE Online, DarkOrbit et Swarm MMO, par téléchargement, rythme et monde persistant. Et la stratégie spatiale en navigateur.",
    heading: "MMO spatiaux et jeux de stratégie dans le navigateur",
    lead: "Les deux moitiés du genre, les quatre questions qui les séparent, et où se situe Swarm MMO.",
    introHtml: `
<p>La stratégie spatiale en navigateur recouvre deux types de jeux assez différents, et ce que la plupart des gens entendent par "un jeu comme celui auquel je jouais" revient à savoir duquel des deux ils parlent.</p>

<h2>Deux types de jeu</h2>
<p><b>Les constructeurs d'empire au tour par tour.</b> Vous tenez une planète, mettez des bâtiments en file d'attente, attendez qu'une mine se termine, et envoyez des flottes qui arrivent des heures plus tard. OGame est la référence et l'essentiel du genre garde sa forme : plusieurs ressources, un arbre de recherche, une file de construction, une alliance avec qui se coordonner. Une session dure quelques minutes de réglage de files d'attente, et l'attente se produit que vous regardiez ou non.</p>
<p><b>Les jeux de territoire en temps réel.</b> Vous glissez des unités d'une planète à une autre et le combat se résout à l'arrivée, en quelques secondes. Galcon est la référence. La production est automatique, il n'y a pas de file d'attente, et la seule décision est de savoir où envoyer ce que vous avez déjà. Une session dure aussi longtemps que la partie.</p>
<p>Swarm MMO est la seconde forme tournant sur l'horloge de la première. Les sondes sont la seule ressource et glisser-déposer le seul ordre que vous donnez, mais la galaxie est persistante et partagée : chaque essaim traverse une carte que d'autres joueurs se disputent au même moment, ce qui en fait un <a href="/fr/jeux-de-strategie-spatiale/mmo-spatial">MMO spatial</a> plutôt qu'une partie autonome.</p>

<h2>Les MMO spatiaux en un coup d'œil</h2>
<table>
<thead><tr><th>Jeu</th><th>Téléchargement</th><th>Rythme</th><th>Monde persistant</th></tr></thead>
<tbody>
<tr><td>OGame</td><td>Non, navigateur</td><td>Files de construction, flottes de plusieurs heures</td><td>Oui, plusieurs univers</td></tr>
<tr><td>EVE Online</td><td>Oui, client PC</td><td>Vol et combat en temps réel</td><td>Oui, un seul serveur partagé</td></tr>
<tr><td>DarkOrbit</td><td>Oui, client du jeu</td><td>Combat de vaisseaux en temps réel</td><td>Oui, plusieurs serveurs</td></tr>
<tr><td>Swarm MMO</td><td>Non, navigateur et téléphone</td><td>Essaims en temps réel, pas de file de construction</td><td>Oui, galaxies sans manches</td></tr>
</tbody>
</table>
<p>La <a href="/fr/jeux-de-strategie-spatiale/comme-ogame">comparaison avec OGame</a> détaille la première ligne.</p>

<h2>Quatre questions à se poser</h2>
<p>Les captures d'écran de ce genre se ressemblent toutes. Voici les différences qui changent vraiment la façon dont on joue.</p>
<p><b>Est-ce que ça tourne en votre absence ?</b> Dans Swarm MMO, une planète de niveau L produit L sondes par minute, connecté ou non, jusqu'au niveau ${b.maxPlanetLevel}, et rien ne se dégrade. Une planète peut accumuler un stock pendant une semaine. C'est vrai aussi pour les planètes de tout le monde, donc revenir avec un empire plus petit qu'à votre départ est un résultat ordinaire, pas un bug.</p>
<p><b>Peut-on acheter de la puissance ?</b> Les crédits achètent des skins, des émotes, des couleurs et le panneau du Centre de commandement, qui coûte à partir de ${b.commandCentreDayCredits} crédits pour un seul jour, ou ${b.commandCentreCredits} crédits pour ${b.commandCentreDays} jours. Ils n'achètent jamais de sondes, de production ni de force de combat. Les météorites rapportent ${b.meteoriteReward} crédits et les ${b.questCount} quêtes de départ ${b.questCreditsTotal} crédits au total, donc on atteint cette monnaie sans rien dépenser.</p>
<p><b>Est-ce que ça se termine ?</b> Beaucoup de jeux de stratégie en navigateur tournent par manches et réinitialisent tout le monde à la fin de chacune. Swarm MMO n'a pas de manches. Il a une condition de victoire : tenir tous les soleils d'une galaxie, capturer le trou noir en son centre, y stocker ${b.collapseThreshold} mégasondes, et l'effondrer. L'effondrement détruit cette galaxie, vos propres planètes incluses, et augmente définitivement l'énergie que produit ensuite chaque soleil que vous possédez. Une galaxie peut aussi finir toute seule : un trou noir sans garnison devient instable au jour ${b.instabilityDays} et finit par la faire s'effondrer sans payer personne.</p>
<p><b>Est-ce que ça marche sur téléphone ?</b> Le glisser-déposer, le mode Sélection et les menus radiaux ont été conçus autant pour un écran tactile que pour une souris, et le site peut être ajouté à l'écran d'accueil comme application web progressive. Il n'existe pas de version mobile séparée qui traînerait derrière la version bureau.</p>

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
      page: "space-mmo",
      slug: "mmo-spatial",
      nav: "MMO spatial gratuit",
      // Query ownership, checked by keywordOwnership.test.ts: this article takes the
      // shared-galaxy angle so it does not compete with the hub or the landing page. 2db5eb9
      // gave it the landing title and both pages slipped; do not repeat that.
      title: "MMO spatial : une seule galaxie partagée" + SUFFIX,
      description:
        "Une galaxie persistante partagée par tous les joueurs, dans le navigateur : clans, classement en direct, sans téléchargement ni compte. Gratuit.",
      heading: "MMO spatial gratuit dans le navigateur",
      lead: "Ce qui en fait un jeu massivement multijoueur, à quoi ressemble une session, et ce que ça coûte.",
      body: `
<p>Swarm MMO est un MMO spatial gratuit dans le navigateur : un jeu de conquête en temps réel situé dans une galaxie spirale. Tous les joueurs sont sur la même carte au même moment, la carte continue de tourner même quand personne ne la regarde, et ce que vous prenez reste à vous jusqu'à ce qu'on vous le reprenne. Il tourne dans un onglet de navigateur, sur ordinateur ou sur téléphone.</p>

<h2>Ce qui en fait un MMO</h2>
<ul>
<li><b>Un monde partagé unique.</b> Il n'y a ni instances, ni salons d'attente, ni parties privées. Vous apparaissez dans une galaxie en cours à côté d'autres joueurs, et de nouvelles galaxies s'ouvrent à mesure que les existantes se remplissent.</li>
<li><b>Persistance.</b> Une planète de niveau L produit L sondes par minute, connecté ou non, jusqu'au niveau ${b.maxPlanetLevel}. Les planètes des autres joueurs font de même, donc la carte change pendant votre absence.</li>
<li><b>Clans.</b> Les membres renforcent les planètes les uns des autres plutôt que de les attaquer, partagent un chat de clan, et une galaxie compte comme tenue quand le clan possède à lui seul tous ses soleils.</li>
<li><b>Un classement public.</b> Le <a href="/fr/leaderboard">classement</a> classe joueurs et clans selon l'énergie totale gagnée depuis toujours.</li>
</ul>

<h2>Des sondes, pas des vaisseaux</h2>
<p>Il n'y a qu'une seule unité : la sonde. Les sondes sont ce que les planètes produisent, ce que vous envoyez et ce qui combat. Il n'y a ni classes de vaisseaux, ni flotte à composer, ni rien à piloter. Vous glissez depuis une planète que vous possédez vers une cible, choisissez combien de sondes partent, et elles volent en essaim. À l'arrivée, elles combattent la garnison, et s'il vous en reste plus qu'à l'adversaire, la planète est à vous.</p>
<p>Deux unités plus grandes viennent de la conversion des sondes. Un soleil transforme ${b.superProbeCost} sondes en une supersonde, et un trou noir transforme ${b.megaProbeCost} supersondes en une mégasonde. C'est avec elles que se paie la fin de partie.</p>

<h2>Une session type</h2>
<p>Ouvrez l'onglet, lisez le journal de ce qui s'est passé en votre absence, et décidez où envoyer ce que vos planètes ont produit. Prendre une planète neutre prend moins d'une minute. L'automatisation peut améliorer les planètes et envoyer des sondes toute seule, donc une session peut se limiter à deux minutes de vérification des frontières ou occuper toute une soirée à pousser dans le territoire d'un voisin.</p>

<h2>Ce que ça coûte</h2>
<p>Rien. Il n'y a ni téléchargement ni compte nécessaire pour commencer : vous démarrez en tant qu'invité et pouvez lier un e-mail plus tard pour conserver votre empire d'un appareil à l'autre. Les crédits achètent des skins, des émotes, des couleurs et le panneau du Centre de commandement, jamais des sondes ni de la force de combat. Les météorites rapportent ${b.meteoriteReward} crédits et les ${b.questCount} quêtes de départ ${b.questCreditsTotal} crédits au total, donc les crédits peuvent se gagner dans le jeu.</p>

<h2>Comment une galaxie se termine</h2>
<p>Chaque galaxie peut être gagnée. Tenez tous ses soleils, capturez le trou noir en son centre, y stockez ${b.collapseThreshold} mégasondes et effondrez-le. L'effondrement détruit la galaxie, vos propres planètes incluses, et augmente définitivement l'énergie que produit ensuite chaque soleil que vous possédez. Le prestige, la technologie, les crédits et les skins restent sur le compte, et il y a toujours une autre galaxie où apparaître.</p>
<p><a href="${PLAY_PATH}?lang=fr">Jouer</a> dans le navigateur, en tant qu'invité.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Swarm MMO est-il gratuit ?",
          answer:
            "Oui, entièrement. Les crédits sont facultatifs, achètent des cosmétiques et un panneau d'interface, et peuvent se gagner dans le jeu sans payer.",
        },
        {
          question: "Swarm MMO a-t-il des vaisseaux spatiaux ?",
          answer:
            "Pas de classes de vaisseaux. L'unité est la sonde, et les sondes se déplacent en essaims : glissez depuis une planète que vous possédez vers une cible et les sondes choisies s'y envolent. Un essaim joue le rôle d'une flotte dans les autres MMO spatiaux, avec un seul type d'unité et rien à composer.",
        },
        {
          question: "Puis-je jouer avec des amis ?",
          answer:
            "Oui. Créez un clan ou rejoignez-en un : les membres d'un clan se renforcent plutôt qu'ils ne s'attaquent, et un clan peut prendre une galaxie qu'un joueur seul ne peut pas prendre. Fonder ou rejoindre un clan demande un e-mail vérifié.",
        },
        {
          question: "Que deviennent mes planètes quand je me déconnecte ?",
          answer:
            "Elles continuent de produire, et peuvent être attaquées. L'automatisation peut continuer à les améliorer et à envoyer des sondes en votre absence, et le journal montre ce qui s'est passé à votre retour.",
        },
      ],
      wikiLinks: ["getting-started", "clans", "black-holes", "cosmetics"],
    },
    {
      page: "like-ogame",
      slug: "comme-ogame",
      nav: "Jeux comme OGame",
      title: "Jeux comme OGame en navigateur, sans files" + SUFFIX,
      description:
        "Cinq jeux comme OGame : Astro Empires, Hades' Star, EVE Online, Travian et Swarm MMO, un MMO spatial gratuit en navigateur sans files de construction.",
      heading: "Jeux comme OGame",
      lead: "Les jeux les plus proches d'OGame sont Astro Empires et Hades' Star. Swarm MMO garde l'univers partagé et les alliances, et abandonne les files de construction.",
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
<li><b>Pas de file de recherche.</b> Les technologies forment un seul arbre de technologies des sondes, de technologies des bases et d'effets de champ, achetées avec de l'énergie et actives aussitôt.</li>
<li><b>Pas de commerce, de marché ni d'expéditions.</b> On n'achète rien à un autre joueur et il n'y a nulle part où envoyer une flotte sauf contre quelque chose.</li>
<li><b>Pas de lunes ni de champs de débris.</b> Un essaim détruit ne laisse rien derrière lui.</li>
</ul>
<p>Si ce sont ces aspects d'OGame que vous aimiez, les alternatives les plus proches sont Hades' Star et Astro Empires, qui conservent les files d'attente et le détail des flottes. Swarm MMO ne comblera pas ce manque, et il ne sert à rien de prétendre le contraire.</p>

<h2>Autres jeux comme OGame</h2>
<ul>
<li><b>Astro Empires.</b> Un MMO spatial en navigateur avec des bases, plusieurs ressources, de la recherche et des flottes qui mettent un temps réel à arriver. Le plus proche d'OGame par sa structure.</li>
<li><b>Hades' Star.</b> De la stratégie spatiale sur téléphone et PC, avec des colonies, des routes commerciales et des corporations qui jouent le rôle d'alliance.</li>
<li><b>EVE Online.</b> Un seul univers partagé avec une économie profonde, mais un client à télécharger, et vous pilotez un vaisseau plutôt que de diriger un empire d'en haut.</li>
<li><b>Travian.</b> La même formule en navigateur de ressources, de files de construction et d'alliances, située dans l'Antiquité plutôt que dans l'espace.</li>
<li><b>Swarm MMO.</b> Une galaxie persistante et partagée dans le navigateur, avec une seule ressource, pas de file de construction et des attaques qui arrivent en quelques secondes.</li>
</ul>

<h2>Ce qui passe vraiment</h2>
<p>L'habitude qui se transpose le mieux est la surveillance des frontières. Des planètes qui changent de couleur près des vôtres signifient que quelqu'un s'étend vers vous, et la réponse est celle de toujours : renforcer celles que vous comptez garder et les améliorer. Une amélioration coûte ${b.upgradeCostPerLevel} &times; niveau&sup2; sondes, soit ${b.upgradeToLevel2} pour le niveau 2, ${b.upgradeToLevel3} pour le niveau 3, ${b.upgradeToLevel4} pour le niveau 4, jusqu'au niveau ${b.maxPlanetLevel}.</p>
<p>Les clans fonctionnent comme une alliance. Les membres partagent la vision, peuvent renforcer les planètes les uns des autres, et une galaxie compte comme conquise quand le clan tient à lui seul tous ses soleils, ce qui rend le trou noir prenable.</p>
<p><a href="${PLAY_PATH}?lang=fr">Jouer</a> ne coûte rien et ne demande pas de compte, donc le moyen le moins cher de savoir si l'échange vous convient prend environ cinq minutes.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Quels sont des jeux comme OGame ?",
          answer:
            "Astro Empires est le plus proche par sa structure : un MMO spatial en navigateur avec des ressources, de la recherche et des flottes lentes. Hades' Star et EVE Online gardent l'univers partagé sur téléphone et PC. Swarm MMO garde le navigateur et les alliances, et abandonne les files de construction.",
        },
        {
          question: "Swarm MMO ressemble-t-il à OGame ?",
          answer:
            "En structure, oui : un univers partagé et persistant, une production hors ligne, des clans, et aucun client à installer. Dans le détail, non : il n'y a pas de files de construction, une seule ressource au lieu de quatre, et les attaques arrivent en secondes plutôt qu'en heures.",
        },
        {
          question: "Swarm MMO a-t-il des files de construction et de la recherche comme OGame ?",
          answer: `Aucune file. La production est automatique et le niveau d'une planète fixe son rythme. Il y a des technologies, achetées avec l'énergie des soleils que vous tenez et montant jusqu'au niveau ${b.maxTechLevel}, organisées en un seul arbre avec des prérequis, et actives dès que vous les achetez.`,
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
      page: "like-travian",
      slug: "comme-travian",
      nav: "Jeux comme Travian",
      title: "Jeux comme Travian : 5 jeux en navigateur" + SUFFIX,
      description:
        "Cinq jeux comme Travian : Travian: Kingdoms, Tribal Wars, Ikariam, OGame et Swarm MMO, un MMO spatial gratuit en navigateur sans files de construction.",
      heading: "Jeux comme Travian",
      lead: "Tribal Wars et Ikariam sont les plus proches de Travian. Swarm MMO garde le monde persistant en navigateur et l'alliance, les transpose dans l'espace et les accélère.",
      body: `
<p>Travian fait partie des jeux de stratégie en navigateur sur lesquels le genre s'est construit : un village, quatre ressources, une file de construction, des troupes qui marchent pendant des heures, et une alliance qui décide de l'essentiel de ce qui se passe sur le serveur. Swarm MMO conserve le monde partagé et persistant ainsi que l'alliance, abandonne presque tout le reste, et transpose ça dans l'espace.</p>

<h2>Côte à côte</h2>
<table>
<thead><tr><th></th><th>Travian</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Univers</td><td>Villages dans l'Antiquité</td><td>Planètes, soleils et trous noirs</td></tr>
<tr><td>Ressources</td><td>Bois, argile, fer, céréales</td><td>Sondes, et énergie des soleils</td></tr>
<tr><td>File de construction</td><td>Centrale dans le jeu</td><td>Aucune. La production est automatique</td></tr>
<tr><td>Unités</td><td>Plusieurs peuples et types d'unités</td><td>Une seule unité, la sonde</td></tr>
<tr><td>Trajet</td><td>Des minutes à des heures</td><td>Des secondes, plus en traversant une frontière de galaxie</td></tr>
<tr><td>Alliances</td><td>Alliances avec diplomatie</td><td>Clans avec rangs, vision partagée et pactes de non-agression</td></tr>
<tr><td>Fin d'un monde</td><td>Une Merveille du Monde termine la manche</td><td>L'effondrement d'un trou noir termine une galaxie</td></tr>
<tr><td>Monnaie payante</td><td>Or, pour accélérer et booster la production</td><td>Crédits, pour les cosmétiques et un panneau d'interface</td></tr>
<tr><td>Installation</td><td>Navigateur</td><td>Navigateur</td></tr>
</tbody>
</table>

<h2>Ce qui change</h2>
<p>Travian est un jeu économique avec la guerre par-dessus. Vous planifiez champs, entrepôts et production de troupes des jours à l'avance, et une attaque réussie est l'aboutissement d'une longue chaîne de préparation. Swarm MMO n'a pas d'économie à planifier. Chaque planète produit des sondes à un rythme fixé par son niveau, un niveau coûte ${b.upgradeCostPerLevel} &times; niveau&sup2; sondes, et les décisions portent sur où envoyer ce que vous avez.</p>
<p>Le rythme en découle. Un essaim traverse une galaxie en quelques secondes, donc une frontière peut bouger sous vos yeux. Ce qui prend des jours, c'est la fin de partie : la technologie s'achète avec l'énergie des soleils, ${b.techRunTotal} d'énergie pour une montée complète jusqu'au niveau ${b.maxTechLevel}, et l'effondrement d'une galaxie exige tous ses soleils.</p>
<p>Les deux jeux mettent fin à un monde délibérément. Dans Travian, une manche se termine quand une Merveille du Monde est achevée, et le serveur suivant repart de zéro. Dans Swarm MMO, une galaxie se termine quand son trou noir s'effondre, le reste de l'univers continue, et le prestige, la technologie et les crédits restent sur votre compte.</p>

<h2>Ce que Swarm MMO n'a pas</h2>
<ul>
<li><b>Pas d'économie de ressources.</b> Pas de champs, d'entrepôts, de marchands ni d'entretien en céréales.</li>
<li><b>Pas de liste d'unités.</b> Pas de peuples, d'éclaireurs ni de siège. Un combat se décide au nombre de sondes qui arrivent.</li>
<li><b>Pas de héros, d'oasis ni d'artefacts.</b></li>
<li><b>Une diplomatie limitée aux pactes.</b> Les membres d'un clan sont alliés, deux clans peuvent conclure un pacte de non-agression, et tous les autres peuvent être attaqués.</li>
</ul>
<p>Si c'est l'économie qui vous retenait dans Travian, le <a href="/fr/jeux-de-strategie-spatiale/comme-ogame">comparatif avec OGame</a> couvre le jeu spatial qui la conserve. Swarm MMO convient à la part de l'habitude qui concerne le territoire et l'alliance.</p>

<h2>Autres jeux comme Travian</h2>
<ul>
<li><b>Travian: Kingdoms.</b> La seconde version de Travian, avec des royaumes et des gouverneurs par-dessus les villages familiers.</li>
<li><b>Tribal Wars.</b> Un jeu de navigateur de villages, de ressources, de troupes et de tribus, proche de Travian presque en tout point.</li>
<li><b>Ikariam.</b> Un jeu de navigateur situé sur des îles, avec des ressources, des files de construction et des alliances, et un rythme plus lent et plus économique.</li>
<li><b>OGame.</b> La même structure dans l'espace : plusieurs ressources, des files de construction et des flottes qui mettent des heures.</li>
<li><b>Swarm MMO.</b> Une galaxie persistante et partagée dans le navigateur, avec une seule ressource, une seule unité et des attaques qui arrivent en quelques secondes.</li>
</ul>

<h2>Ce qui passe</h2>
<p>Lire la carte. Des planètes qui changent de couleur près des vôtres sont le même signal que les villages d'un voisin qui s'étendent vers vous, et la réponse est la même : renforcer celles que vous comptez garder, et les améliorer. Les clans fonctionnent comme une alliance, et une galaxie n'est gagnée que quand le clan tient tous ses soleils.</p>
<p><a href="${PLAY_PATH}?lang=fr">Jouer</a> ne coûte rien et ne demande pas de compte.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Quels sont des jeux comme Travian ?",
          answer:
            "Tribal Wars et Ikariam gardent dans le navigateur les villages ou les îles, les ressources et les files de construction de Travian, et Travian: Kingdoms en est la seconde version. OGame transpose la même structure dans l'espace. Swarm MMO garde le monde partagé et l'alliance avec beaucoup moins d'économie.",
        },
        {
          question: "Swarm MMO ressemble-t-il à Travian ?",
          answer:
            "En structure : un monde persistant en navigateur partagé par tous, qu'on joue par courtes visites, avec des alliances. Dans le détail, c'est plus simple : une seule ressource, une seule unité, pas de file de construction, et des attaques qui arrivent en quelques secondes.",
        },
        {
          question: "Swarm MMO tourne-t-il par manches comme un serveur Travian ?",
          answer: `Pas de manches fixes. Une galaxie se termine quand un joueur en effondre le trou noir, ou quand un trou noir sans garnison devient instable à partir du jour ${b.instabilityDays}. Les autres galaxies ne sont pas affectées, et votre compte conserve son prestige, sa technologie, ses crédits et ses skins.`,
        },
        {
          question: "L'argent peut-il accélérer les choses dans Swarm MMO ?",
          answer:
            "Non. Les crédits achètent des skins, des émotes, des couleurs et le panneau du Centre de commandement. Ils n'achètent jamais de sondes, de production, de temps de construction ni de force de combat.",
        },
        {
          question: "Existe-t-il un jeu spatial plus proche de Travian ?",
          answer:
            'OGame conserve l\'essentiel de la structure de Travian : plusieurs ressources, des files de construction et des flottes qui mettent des heures. Le <a href="/fr/jeux-de-strategie-spatiale/comme-ogame">comparatif avec OGame</a> couvre ce que Swarm MMO partage avec lui.',
        },
      ],
      wikiLinks: ["clans", "planets", "attacking", "black-holes"],
    },
    {
      page: "like-galcon",
      slug: "comme-galcon",
      nav: "Jeux comme Galcon",
      title: "Jeux comme Galcon : 5 jeux de conquête spatiale" + SUFFIX,
      description:
        "Cinq jeux comme Galcon : Auralux, Eufloria, Mushroom Wars 2, State.io et Swarm MMO, qui reprend le même geste sur une galaxie partagée par tous.",
      heading: "Jeux comme Galcon",
      lead: "Auralux et Eufloria sont les plus proches de Galcon. Swarm MMO reprend le même geste sur une galaxie partagée avec tout le monde plutôt qu'une partie privée.",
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
<p>Les soleils et les trous noirs n'ont pas d'équivalent dans Galcon. Un soleil rapporte de l'énergie, l'énergie achète de la technologie, et les sondes envoyées vers un soleil se convertissent au taux de ${b.superProbeCost} pour 1 en supersondes à leur arrivée. Les supersondes se convertissent à nouveau au taux de ${b.megaProbeCost} pour 1 en mégasondes sur un trou noir, et ${b.collapseThreshold} mégasondes sur un trou noir que vous tenez permettent d'effondrer la galaxie.</p>

<h2>Ce que Swarm MMO n'a pas</h2>
<ul>
<li><b>Pas de parties.</b> Il n'y a rien à quoi s'inscrire ni de salon d'attente. Vous démarrez directement sur la carte en cours.</li>
<li><b>Pas d'adversaires IA.</b> Les planètes neutres ont des garnisons, mais rien ne joue délibérément contre vous à part d'autres joueurs.</li>
<li><b>Pas de campagne solo ni de mode puzzle.</b></li>
<li><b>Pas de durée fixe.</b> Si vous voulez un jeu qui se termine le temps d'un trajet de tram, ce n'est pas la bonne forme.</li>
</ul>
<p>Galcon lui-même reste la version la plus épurée de la forme courte et autonome.</p>

<h2>Autres jeux comme Galcon</h2>
<ul>
<li><b>Auralux.</b> Des soleils produisent des unités qui s'annulent une pour une au contact. Des niveaux courts, surtout contre l'IA, sur téléphone et PC.</li>
<li><b>Eufloria.</b> Un jeu solo et calme de pousses envoyées entre astéroïdes, sur PC, console et mobile.</li>
<li><b>Mushroom Wars 2.</b> Des unités envoyées entre bâtiments, avec des parties en ligne contre d'autres joueurs, sur téléphone et PC.</li>
<li><b>State.io.</b> Le même glissement entre territoires sur un téléphone, en niveaux courts contre des bots.</li>
<li><b>Swarm MMO.</b> Le geste de Galcon dans le navigateur, sur une galaxie persistante partagée par tous les joueurs.</li>
</ul>

<h2>Démarrer avec une habitude de Galcon</h2>
<p>La mémoire musculaire se transpose directement, et deux habitudes doivent s'ajuster. Étendez-vous plus qu'une partie ne le récompenserait, parce que chaque planète prise rapporte tant que vous la gardez. Et améliorez, ce qui n'a pas d'équivalent dans Galcon : ${b.upgradeCostPerLevel} &times; niveau&sup2; sondes achètent un niveau, soit ${b.upgradeToLevel2} pour le niveau 2 et ${b.upgradeToLevel3} pour le niveau 3, et un niveau plus élevé est un rythme durablement plus élevé plutôt qu'un gain unique.</p>
<p><a href="${PLAY_PATH}?lang=fr">Jouer</a> dans un navigateur, en tant qu'invité, sans rien installer.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Quels sont des jeux comme Galcon ?",
          answer:
            "Auralux et Eufloria gardent la forme courte et autonome. Mushroom Wars 2 ajoute des parties en ligne, et State.io met le glissement sur un téléphone. Swarm MMO reprend le même geste sur une galaxie persistante partagée par tous les joueurs.",
        },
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
      page: "like-eufloria",
      slug: "comme-eufloria",
      nav: "Jeux comme Eufloria",
      title: "Jeux comme Eufloria : 4 jeux d'essaims" + SUFFIX,
      description:
        "Quatre jeux comme Eufloria : Galcon, Auralux, Mushroom Wars 2 et Swarm MMO, qui envoie des essaims entre planètes sur une carte partagée avec d'autres joueurs.",
      heading: "Jeux comme Eufloria",
      lead: "Galcon et Auralux sont les plus proches d'Eufloria. Swarm MMO envoie des essaims entre corps célestes, contre des gens plutôt que dans une campagne.",
      body: `
<p>Eufloria est un jeu de stratégie solo, calme, centré sur des graines. Des arbres sur des astéroïdes font pousser des graines, vous envoyez ces graines vers d'autres astéroïdes, et quand il en arrive assez elles prennent l'astéroïde et y plantent leurs propres arbres. Swarm MMO tourne sur la même boucle, avec des sondes et des planètes, et la place sur une galaxie que d'autres joueurs se disputent.</p>

<h2>Côte à côte</h2>
<table>
<thead><tr><th></th><th>Eufloria</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Unité</td><td>Graines, produites par les arbres</td><td>Sondes, produites par les planètes</td></tr>
<tr><td>Ordre</td><td>Envoyer des graines entre astéroïdes</td><td>Glisser des sondes entre planètes</td></tr>
<tr><td>Statistiques d'unité</td><td>Fixées par l'astéroïde qui les a produites</td><td>Une seule unité ; la technologie change les chiffres</td></tr>
<tr><td>Carte</td><td>Un niveau de campagne</td><td>Une galaxie persistante et partagée</td></tr>
<tr><td>Adversaires</td><td>Empires IA</td><td>D'autres joueurs</td></tr>
<tr><td>Progression</td><td>Niveaux débloqués</td><td>Énergie, technologie et prestige sur votre compte</td></tr>
<tr><td>Hors ligne</td><td>Le jeu est en pause</td><td>La production et l'automatisation continuent</td></tr>
<tr><td>Plateformes</td><td>PC, PlayStation, mobile</td><td>N'importe quel navigateur, ordinateur ou mobile</td></tr>
</tbody>
</table>

<h2>Ce que change la carte partagée</h2>
<p>Eufloria peut se permettre la patience parce que rien ne vous presse. Swarm MMO conserve un peu de cette patience : une planète peut garder un stock indéfiniment et rien ne se dégrade. Mais de l'autre côté de la frontière se trouve une personne qui économise aussi. Une planète de niveau ${b.maxPlanetLevel} ajoute ${b.maxPlanetLevel} sondes par minute, connecté ou non, et la sienne aussi.</p>
<p>Les arbres d'Eufloria ont un équivalent dans les améliorations. Un niveau coûte ${b.upgradeCostPerLevel} &times; niveau&sup2; sondes, soit ${b.upgradeToLevel2} pour le niveau 2 et ${b.upgradeToLevel3} pour le niveau 3, et chaque niveau est un rythme durablement plus élevé. Les soleils prennent la place des astéroïdes plus rares : ils convertissent les sondes en supersondes au taux de ${b.superProbeCost} pour 1 et rapportent de l'énergie qui achète la technologie.</p>

<h2>Ce que Swarm MMO n'a pas</h2>
<ul>
<li><b>Pas de campagne ni d'histoire.</b> Vous apparaissez dans une galaxie en cours.</li>
<li><b>Pas d'adversaires IA.</b> Les planètes neutres ont des garnisons, mais rien ne vous attaque à part d'autres joueurs.</li>
<li><b>Pas de types d'arbres.</b> Les planètes se distinguent par leur niveau, pas par ce qui y pousse.</li>
<li><b>Pas de pause.</b> La galaxie continue de tourner quand vous fermez l'onglet.</li>
</ul>
<p>Si c'est le calme de jouer seul que vous cherchez, Eufloria reste le meilleur choix pour ça. Le <a href="/fr/jeux-de-strategie-spatiale/comme-galcon">comparatif avec Galcon</a> couvre un cousin plus rapide de la même famille.</p>

<h2>Autres jeux comme Eufloria</h2>
<ul>
<li><b>Galcon.</b> Des vaisseaux envoyés entre planètes en parties courtes, contre l'IA ou des joueurs en ligne, sur PC et mobile.</li>
<li><b>Auralux.</b> Des soleils produisent des unités qui s'annulent au contact, en niveaux courts avec un aspect calme proche d'Eufloria.</li>
<li><b>Mushroom Wars 2.</b> Des unités envoyées entre bâtiments, avec une campagne et des parties en ligne, sur téléphone et PC.</li>
<li><b>Swarm MMO.</b> Des sondes envoyées entre planètes dans le navigateur, sur une galaxie persistante partagée avec d'autres joueurs.</li>
</ul>

<h2>Débuter en venant d'Eufloria</h2>
<p>Étendez-vous plus tôt que vous ne le feriez contre l'IA. Chaque planète que vous prenez produit tant que vous la gardez, et les planètes neutres près de votre point d'apparition vont à qui les atteint en premier. Gardez une réserve sur les planètes de votre frontière, parce que l'attaque que vous subissez est celle qu'un joueur a choisie après avoir observé votre garnison.</p>
<p><a href="${PLAY_PATH}?lang=fr">Jouer</a> dans un navigateur, sans installation, sans compte.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Quels sont des jeux comme Eufloria ?",
          answer:
            "Galcon et Auralux reprennent la même boucle d'unités envoyées entre corps célestes, en parties courtes. Mushroom Wars 2 ajoute une campagne et des parties en ligne. Swarm MMO joue cette boucle sur une galaxie persistante contre d'autres joueurs.",
        },
        {
          question: "Swarm MMO ressemble-t-il à Eufloria ?",
          answer:
            "La boucle centrale est la même : des corps célestes produisent des unités, et vous envoyez ces unités pour prendre d'autres corps. Swarm MMO a un seul type d'unité, et la carte est une galaxie persistante partagée avec d'autres joueurs plutôt qu'un niveau de campagne.",
        },
        {
          question: "Swarm MMO est-il solo ?",
          answer:
            "Non. Chaque adversaire est un autre joueur, et il n'y a ni mode hors ligne ni mode IA.",
        },
        {
          question: "Est-ce aussi détendu qu'Eufloria ?",
          answer:
            "C'est lent par endroits, parce que la fin de partie se mesure en jours et que l'automatisation peut faire tourner un empire entre les visites. Ce n'est pas calme de la même façon, puisqu'un voisin peut prendre des planètes pendant votre absence.",
        },
        {
          question: "Qu'est-ce qui remplace les arbres d'Eufloria ?",
          answer: `Les niveaux de planète. Améliorer une planète augmente ce qu'elle produit chaque minute, jusqu'au niveau ${b.maxPlanetLevel}.`,
        },
      ],
      wikiLinks: ["getting-started", "planets", "automation", "suns"],
    },
    {
      page: "like-auralux",
      slug: "comme-auralux",
      nav: "Jeux comme Auralux",
      title: "Jeux comme Auralux : 5 jeux de conquête spatiale" + SUFFIX,
      description:
        "Cinq jeux comme Auralux : Galcon, Eufloria, Mushroom Wars 2, State.io et Swarm MMO, où les unités s'annulent de même sur une carte partagée par tous.",
      heading: "Jeux comme Auralux",
      lead: "Galcon et Eufloria sont les plus proches d'Auralux. Swarm MMO reprend la même arithmétique d'unités contre unités, sur une carte qui ne se réinitialise jamais.",
      body: `
<p>Auralux réduit la stratégie en temps réel à très peu de choses : des soleils produisent des unités, les unités attendent autour de leur soleil jusqu'à ce que vous les envoyiez quelque part, et quand deux couleurs se rencontrent elles s'annulent une pour une. Swarm MMO joue selon presque la même arithmétique. Ce qu'il change, c'est la taille et la durée de vie de la carte.</p>

<h2>Côte à côte</h2>
<table>
<thead><tr><th></th><th>Auralux</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Producteurs</td><td>Soleils, améliorés en leur envoyant des unités</td><td>Planètes, améliorées avec des sondes jusqu'au niveau ${b.maxPlanetLevel}</td></tr>
<tr><td>Combat</td><td>Les unités s'annulent une pour une</td><td>Les sondes s'annulent, ajusté par la technologie</td></tr>
<tr><td>Carte</td><td>Niveaux fixes</td><td>Une galaxie persistante et partagée</td></tr>
<tr><td>Adversaires</td><td>IA sur la plupart des cartes</td><td>D'autres joueurs</td></tr>
<tr><td>Durée</td><td>Quelques minutes par niveau</td><td>Sans manches, mais une galaxie finit quand même</td></tr>
<tr><td>Progression</td><td>Niveaux débloqués</td><td>Énergie, technologie et prestige sur votre compte</td></tr>
<tr><td>Hors ligne</td><td>Le jeu est en pause</td><td>La production et l'automatisation continuent</td></tr>
</tbody>
</table>

<h2>Ce que change la persistance</h2>
<p>Un niveau d'Auralux récompense le tempo : engagez-vous tôt, prenez les soleils neutres, et le niveau se décide en quelques minutes. Dans Swarm MMO, les neutres vont toujours à qui arrive en premier, mais rien ne se termine une fois qu'ils sont pris. Les planètes n'ont pas de capacité et rien ne se dégrade, donc un stock est un vrai atout, et une planète au niveau maximum continue de produire ${b.maxPlanetLevel} sondes par minute tant que vous la gardez.</p>
<p>Une égalité profite au défenseur, donc prendre une planète demande sa garnison plus une, comptée à l'arrivée et non au départ. Quand vous glissez depuis une seule planète, le cadran d'envoi calcule ce nombre pour vous.</p>
<p>Les soleils fonctionnent différemment ici. Rien n'orbite autour d'eux en attendant des ordres : les sondes envoyées vers un soleil se convertissent en supersondes au taux de ${b.superProbeCost} pour 1, et un soleil que vous tenez rapporte de l'énergie qui achète la technologie.</p>

<h2>Ce que Swarm MMO n'a pas</h2>
<ul>
<li><b>Pas de niveaux ni de puzzles.</b> Il y a une seule carte en cours, sans scénario conçu.</li>
<li><b>Pas d'adversaires IA.</b> Chaque adversaire est une personne.</li>
<li><b>Pas de partie courte.</b> Une visite peut être brève, mais le jeu lui-même tourne pendant des jours.</li>
</ul>
<p>Auralux et <a href="/fr/jeux-de-strategie-spatiale/comme-galcon">Galcon</a> restent le meilleur choix pour un jeu autonome qui se termine le temps d'un trajet de bus.</p>

<h2>Autres jeux comme Auralux</h2>
<ul>
<li><b>Galcon.</b> Des vaisseaux envoyés entre planètes en parties courtes, contre l'IA ou des joueurs en ligne, sur PC et mobile.</li>
<li><b>Eufloria.</b> Des pousses envoyées entre astéroïdes dans une campagne solo et calme.</li>
<li><b>Mushroom Wars 2.</b> Des unités envoyées entre bâtiments, avec des parties en ligne contre d'autres joueurs.</li>
<li><b>State.io.</b> La même idée en jeu mobile : on glisse des troupes entre territoires, en niveaux courts contre des bots.</li>
<li><b>Swarm MMO.</b> Des sondes qui s'annulent au contact, dans le navigateur, sur une galaxie persistante partagée par tous les joueurs.</li>
</ul>

<h2>Débuter en venant d'Auralux</h2>
<p>Prenez les neutres vite, comme dans un niveau, puis arrêtez de tout dépenser. Le jeu long se joue dans les améliorations : ${b.upgradeCostPerLevel} &times; niveau&sup2; sondes achètent un niveau, soit ${b.upgradeToLevel2} pour le niveau 2 et ${b.upgradeToLevel3} pour le niveau 3, et les planètes que vous comptez garder sont celles à améliorer.</p>
<p><a href="${PLAY_PATH}?lang=fr">Jouer</a> dans un navigateur en tant qu'invité.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Quels sont des jeux comme Auralux ?",
          answer:
            "Galcon et Eufloria sont les plus proches, avec des unités envoyées entre corps célestes en parties courtes. Mushroom Wars 2 ajoute des parties en ligne et State.io est la version mobile de l'idée. Swarm MMO la joue sur une galaxie persistante partagée par tous les joueurs.",
        },
        {
          question: "Swarm MMO ressemble-t-il à Auralux ?",
          answer:
            "L'arithmétique de combat est proche : les unités des deux camps s'annulent, et celui à qui il en reste le plus tient la cible. La carte est une galaxie persistante partagée avec d'autres joueurs plutôt qu'un niveau fixe contre l'IA.",
        },
        {
          question: "Puis-je jouer à Swarm MMO hors ligne ?",
          answer:
            "Non. Chaque planète se trouve sur une carte de serveur partagée, ce qui demande une connexion. Vos planètes continuent bien de produire pendant que vous êtes déconnecté.",
        },
        {
          question: "Swarm MMO est-il multijoueur en temps réel ?",
          answer:
            "Oui. Tous les joueurs d'une galaxie agissent en même temps, et un défenseur peut renforcer une planète pendant que l'essaim qui s'y dirige est encore en vol.",
        },
        {
          question: "Combien de temps dure une partie de Swarm MMO ?",
          answer: `Il n'y a pas de parties. Une galaxie dure jusqu'à ce que quelqu'un en effondre le trou noir ou qu'elle devienne instable à partir du jour ${b.instabilityDays}, et votre compte continue dans la suivante.`,
        },
      ],
      wikiLinks: ["attacking", "planets", "suns", "energy-and-tech"],
    },
    {
      page: "like-state-io",
      slug: "comme-state-io",
      nav: "Jeux comme State.io",
      title: "Jeux comme State.io contre de vrais joueurs" + SUFFIX,
      description:
        "Quatre jeux comme State.io : Galcon, Mushroom Wars 2, Auralux et Swarm MMO, qui reprend le même geste dans le navigateur contre de vrais joueurs.",
      heading: "Jeux comme State.io",
      lead: "Galcon et Mushroom Wars 2 sont les plus proches de State.io avec des adversaires en ligne. Swarm MMO reprend le même geste contre de vrais joueurs, sur une carte qui se souvient.",
      body: `
<p>State.io et les jeux de conquête mobiles du même genre reposent sur un seul geste : balayer depuis un territoire que vous possédez vers celui que vous voulez, et des troupes marchent et se battent. Chaque niveau est une carte contre des joueurs contrôlés par l'ordinateur et dure une minute ou deux. Swarm MMO utilise le même geste sur des planètes, contre d'autres personnes, sur une carte qui ne se réinitialise pas.</p>

<h2>Côte à côte</h2>
<table>
<thead><tr><th></th><th>State.io</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Ordre principal</td><td>Balayer d'un territoire à l'autre</td><td>Glisser d'une planète à l'autre</td></tr>
<tr><td>Adversaires</td><td>Bots</td><td>D'autres joueurs</td></tr>
<tr><td>Durée</td><td>Niveaux, une minute ou deux chacun</td><td>Sans manches, mais une galaxie finit quand même</td></tr>
<tr><td>Carte</td><td>Une nouvelle carte à chaque niveau</td><td>Une galaxie persistante et partagée</td></tr>
<tr><td>Améliorations</td><td>Achetées entre les niveaux</td><td>Niveaux de planète sur la carte, technologie sur le compte</td></tr>
<tr><td>Hors ligne</td><td>Rien ne se passe</td><td>La production et l'automatisation continuent</td></tr>
<tr><td>Plateforme</td><td>Application mobile</td><td>N'importe quel navigateur, téléphone ou ordinateur</td></tr>
</tbody>
</table>

<h2>Ce que changent de vrais adversaires</h2>
<p>Un bot attaque selon un schéma. Un joueur attaque la planète que vous avez laissée dégarnie, pendant que vous regardez ailleurs, et se souvient de qui lui a fait ça. Une grande part de la compétence dans Swarm MMO consiste à lire ce que font les couleurs autour de vous et à garder une garnison là où elle sera mise à l'épreuve.</p>
<p>La carte garde aussi trace de ce que vous faites. Une planète que vous prenez reste à vous jusqu'à ce qu'on vous la reprenne, produit des sondes chaque minute selon son niveau, et peut être améliorée pour ${b.upgradeCostPerLevel} &times; niveau&sup2; sondes, jusqu'au niveau ${b.maxPlanetLevel}. Il n'y a rien à rejouer : la session suivante repart exactement d'où la précédente a laissé la carte.</p>

<h2>Ce que Swarm MMO n'a pas</h2>
<ul>
<li><b>Pas de niveaux ni d'étoiles.</b> Il y a une seule carte en cours.</li>
<li><b>Pas de bots pour s'entraîner.</b> Les planètes neutres ont une garnison, et chaque adversaire est une personne.</li>
<li><b>Pas de mode hors ligne.</b> La carte vit sur un serveur, ce qui demande une connexion.</li>
<li><b>Pas de partie de deux minutes.</b> Une visite peut être aussi courte, mais le jeu lui-même se poursuit pendant des jours.</li>
</ul>

<h2>Autres jeux comme State.io</h2>
<ul>
<li><b>Galcon.</b> Le geste d'origine entre planètes, en parties courtes contre l'IA ou des joueurs en ligne, sur PC et mobile.</li>
<li><b>Mushroom Wars 2.</b> Des unités envoyées entre bâtiments, avec une campagne et des parties en ligne contre d'autres joueurs, sur téléphone et PC.</li>
<li><b>Auralux.</b> Des soleils produisent des unités qui s'annulent au contact, en niveaux courts surtout contre l'IA.</li>
<li><b>Swarm MMO.</b> Le même geste dans un navigateur de téléphone ou de bureau, contre d'autres joueurs sur une galaxie persistante.</li>
</ul>

<h2>Débuter en venant de State.io</h2>
<p>Le geste de balayage se transpose directement. Deux choses diffèrent. Vous n'avez pas besoin de prendre toute la carte pour progresser, parce que chaque planète rapporte tant que vous la gardez. Et une planète laissée vide après une attaque est une invitation pour le joueur d'à côté, donc envoyez une partie de la garnison plutôt que toute.</p>
<p><a href="${PLAY_PATH}?lang=fr">Jouer</a> dans le navigateur du même téléphone, en tant qu'invité.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Quels sont des jeux comme State.io ?",
          answer:
            "Galcon est le geste d'origine entre planètes, et Mushroom Wars 2 reprend la même idée avec des parties en ligne. Auralux garde les niveaux courts. Swarm MMO reprend le geste contre de vrais joueurs dans le navigateur, sur une carte qui ne se réinitialise pas.",
        },
        {
          question: "Swarm MMO ressemble-t-il à State.io ?",
          answer:
            "Le geste est le même : glisser depuis quelque chose que vous possédez vers quelque chose que vous voulez, et vos unités partent se battre. Les adversaires sont de vrais joueurs, et la carte est une galaxie persistante plutôt qu'une série de niveaux.",
        },
        {
          question: "Existe-t-il une application Swarm MMO ?",
          answer:
            "Il n'y a rien à récupérer sur une boutique d'applications. Il tourne dans les navigateurs mobiles, et l'ajouter à l'écran d'accueil l'installe comme application web progressive.",
        },
        {
          question: "Puis-je jouer à Swarm MMO contre des bots ?",
          answer:
            "Non. Les planètes neutres ont des garnisons qu'il faut vaincre, mais rien ne joue contre vous à part d'autres joueurs.",
        },
        {
          question: "Swarm MMO est-il pay-to-win ?",
          answer:
            "Non. Les crédits achètent des skins, des émotes, des couleurs et le panneau du Centre de commandement, jamais des sondes ni de la force de combat, et les quêtes et les météorites en versent gratuitement.",
        },
      ],
      wikiLinks: ["getting-started", "attacking", "controls", "planets"],
    },
    {
      page: "idle",
      slug: "idle",
      nav: "Jeu spatial idle",
      title: "Jeux idle spatiaux comme Swarm Simulator" + SUFFIX,
      description:
        "Swarm MMO produit hors ligne, s'automatise et se réinitialise par un effondrement de galaxie. Quatre autres jeux idle, de Swarm Simulator à Paperclips.",
      heading: "Jeux spatiaux idle et incrémentaux",
      lead: "Swarm MMO est un jeu idle avec d'autres joueurs dedans. Swarm Simulator et Universal Paperclips sont les plus proches parmi les jeux solo.",
      body: `
<p>Swarm MMO a les trois éléments dont est bâti un jeu incrémental : un rythme qui croît, une automatisation qui supprime les clics, et une réinitialisation qui se rentabilise elle-même. Il a aussi d'autres joueurs, qui peuvent prendre ce que ce rythme a produit. Si ce dernier point est rédhibitoire, ce n'est pas le jeu qu'il vous faut, et le reste de la page n'y changera rien.</p>

<h2>Le rythme</h2>
<p>Chaque planète que vous possédez produit des sondes chaque minute, selon son niveau : le niveau 1 en fait 1, le niveau ${b.maxPlanetLevel} en fait ${b.maxPlanetLevel}. Un niveau coûte ${b.upgradeCostPerLevel} &times; niveau&sup2; sondes, soit ${b.upgradeToLevel2} pour le niveau 2, ${b.upgradeToLevel3} pour le niveau 3, ${b.upgradeToLevel4} pour le niveau 4. Il n'y a pas de limite de capacité et rien ne se dégrade, donc le stock ne fait que croître sauf si vous le dépensez ou perdez la planète.</p>
<p>La croissance vient de deux sources à la fois : plus de planètes, et des niveaux plus élevés sur celles que vous avez. Les soleils en ajoutent une troisième, en rapportant l'énergie qui achète la technologie jusqu'au niveau ${b.maxTechLevel}, pour un coût de ${b.techRunTotal} d'énergie pour une montée complète.</p>

<h2>L'automatisation</h2>
<p>Cliquer devient facultatif passées les premières minutes. Une planète peut être réglée pour s'améliorer d'elle-même dès qu'elle en a les moyens, et pour envoyer ses sondes à un seuil que vous choisissez entre ${b.thresholdMin} et ${b.thresholdMax}, soit vers le soleil allié le plus proche, soit vers une cible que vous désignez sur la carte. Les soleils font la même chose un cran au-dessus, en nourrissant de supersondes le trou noir de leur galaxie.</p>
<p>Le Centre de commandement applique l'un de ces réglages à tout un empire en une seule action, par tranches de ${b.commandBatchSize} planètes maximum, ce qui fait la différence entre gérer cinquante planètes et cinq cents. Il coûte ${b.commandCentreCredits} crédits pour ${b.commandCentreDays} jours, ou ${b.commandCentreDayCredits} crédits pour un seul jour.</p>

<h2>La couche de prestige</h2>
<p>Un effondrement est la réinitialisation. Tenez tous les soleils d'une galaxie, capturez le trou noir en son centre, stockez-y ${b.collapseThreshold} mégasondes et effondrez-le. La galaxie est détruite, vos planètes qui s'y trouvent incluses, et chaque soleil que vous possédez ensuite produit définitivement plus d'énergie. Le prestige, l'énergie, les niveaux de technologie, les crédits et les skins vivent sur le compte et survivent à chaque effondrement.</p>
<p>La chaîne de conversion est ce qui fait d'un effondrement un projet plutôt qu'un achat : les sondes deviennent des supersondes sur un soleil au taux de ${b.superProbeCost} pour 1, les supersondes deviennent des mégasondes sur un trou noir au taux de ${b.megaProbeCost} pour 1, et tout ce qui n'atteint pas une unité entière arrive comme rien du tout. Traverser une frontière de galaxie coûte une part de l'essaim qui baisse à mesure que la galaxie cible vieillit, et fait monter les deux planchers avec elle : la totalité pendant les ${b.gracePeriodDays} premiers jours d'une galaxie où des joueurs sont apparus, le temps qu'ils ont avant que quiconque de l'extérieur puisse les atteindre, puis ${b.borderTollDecayPctPerDay} pour cent de moins chaque jour jusqu'à ce que la frontière soit libre au jour ${b.borderTollOpenDays}. Il y a toujours une galaxie sans aucune frontière, pour qu'il y ait toujours un endroit à attaquer à pleine puissance.</p>

<h2>Où il cesse d'être un jeu idle</h2>
<ul>
<li><b>Votre rythme est contesté.</b> Des planètes peuvent vous être prises pendant que vous êtes hors ligne. L'automatisation défend et étend, mais ne garantit rien.</li>
<li><b>La réinitialisation demande une galaxie entière.</b> Un effondrement est conditionné à la possession de tous ses soleils, donc le prestige est une conquête et non un seuil qu'on franchit en attendant.</li>
<li><b>Les chiffres restent petits.</b> La production est linéaire selon le niveau et il n'y a pas de croissance exponentielle à observer, donc si l'attrait est de voir un compteur atteindre 1e30, ce n'est pas ça.</li>
</ul>
<p>Ce qu'il partage avec le genre, c'est que le temps passé loin n'est pas perdu, et qu'un empire assez grand pour devenir fastidieux est un empire qu'on peut automatiser.</p>

<h2>Autres jeux idle et incrémentaux</h2>
<ul>
<li><b>Swarm Simulator.</b> Un jeu idle gratuit en navigateur où l'on fait grandir un essaim d'insectes, larve après larve, avec les ascensions comme réinitialisation.</li>
<li><b>Universal Paperclips.</b> Un jeu incrémental gratuit en navigateur qui commence avec des trombones et finit avec des sondes qui se répandent dans l'espace.</li>
<li><b>Cookie Clicker.</b> Le jeu incrémental le plus connu, dans le navigateur et sur Steam, avec les puces célestes comme couche de prestige.</li>
<li><b>Antimatter Dimensions.</b> Des réinitialisations couche après couche, dans le navigateur, sur Steam et sur mobile.</li>
</ul>
<p>Tous les quatre sont solo. <a href="${PLAY_PATH}?lang=fr">Jouer</a> à Swarm MMO dans un navigateur, sans installation, sans compte.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Quels sont d'autres jeux spatiaux idle ?",
          answer:
            "Universal Paperclips finit avec des sondes qui se répandent dans l'espace, et Swarm Simulator fait grandir un essaim dans le navigateur. Cookie Clicker et Antimatter Dimensions sont les jeux incrémentaux les plus connus. Tous sont solo ; Swarm MMO est celui qui a d'autres joueurs.",
        },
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
    {
      page: "like-universal-paperclips",
      slug: "comme-universal-paperclips",
      nav: "Jeux comme Universal Paperclips",
      title: "Jeux comme Universal Paperclips : 5 incrémentaux" + SUFFIX,
      description:
        "Cinq jeux comme Universal Paperclips : Swarm Simulator, A Dark Room, Cookie Clicker, Antimatter Dimensions et Swarm MMO, un jeu multijoueur d'essaims de sondes.",
      heading: "Jeux comme Universal Paperclips",
      lead: "A Dark Room et Swarm Simulator sont les plus proches d'Universal Paperclips. Swarm MMO démarre à l'étape des sondes, avec les essaims des autres joueurs en travers du chemin.",
      body: `
<p>Universal Paperclips commence avec un bouton qui fabrique un trombone et se termine avec des sondes autoréplicantes qui convertissent l'univers. Son dernier acte est ce dont les gens se souviennent : un compteur de sondes qui croît tout seul, et un univers de matière qui se transforme lentement en toujours plus de matière. Swarm MMO démarre à peu près là où cet acte commence, avec des planètes qui produisent des sondes et des sondes qui prennent d'autres planètes, et y ajoute tous les autres joueurs qui font la même chose sur la même carte.</p>

<h2>Côte à côte</h2>
<table>
<thead><tr><th></th><th>Universal Paperclips</th><th>Swarm MMO</th></tr></thead>
<tbody>
<tr><td>Joueurs</td><td>Solo</td><td>Multijoueur, une galaxie partagée</td></tr>
<tr><td>Croissance</td><td>Exponentielle, vers des nombres énormes</td><td>Linéaire selon le niveau de planète, jusqu'au niveau ${b.maxPlanetLevel}</td></tr>
<tr><td>Sondes</td><td>Autoréplicantes, avec de la confiance dépensée sur leurs statistiques</td><td>Produites par les planètes ; la technologie change leurs chiffres</td></tr>
<tr><td>Opposition</td><td>Drifters, en fin de partie</td><td>D'autres joueurs, dès le début</td></tr>
<tr><td>Automatisation</td><td>Débloquée par des projets</td><td>Automatisation des planètes et des soleils, et le Centre de commandement</td></tr>
<tr><td>Fin</td><td>Une fin fixe après quelques heures</td><td>Effondrer le trou noir d'une galaxie, puis continuer</td></tr>
<tr><td>Prix</td><td>Gratuit dans le navigateur</td><td>Gratuit dans le navigateur</td></tr>
</tbody>
</table>

<h2>La part incrémentale</h2>
<p>Chaque planète que vous possédez produit des sondes chaque minute selon son niveau. Un niveau coûte ${b.upgradeCostPerLevel} &times; niveau&sup2; sondes, soit ${b.upgradeToLevel2} pour le niveau 2, ${b.upgradeToLevel3} pour le niveau 3 et ${b.upgradeToLevel4} pour le niveau 4, et plus de planètes et des niveaux plus élevés se multiplient entre eux. Les soleils ajoutent une seconde monnaie : ils rapportent de l'énergie, qui achète la technologie jusqu'au niveau ${b.maxTechLevel}, ${b.techRunTotal} d'énergie pour une montée complète.</p>
<p>L'automatisation supprime les clics, à peu près comme le font les projets de Paperclips. Une planète peut s'améliorer d'elle-même dès qu'elle en a les moyens et envoyer ses sondes à un seuil entre ${b.thresholdMin} et ${b.thresholdMax}, et le <a href="/fr/wiki/command-center">Centre de commandement</a> applique un réglage à tout un empire d'un coup.</p>

<h2>Où ce n'est pas Paperclips</h2>
<ul>
<li><b>Les chiffres restent petits.</b> La production est linéaire selon le niveau, et aucun compteur n'a jamais besoin de notation scientifique.</li>
<li><b>La matière riposte.</b> Chaque planète près de vous appartient à quelqu'un ou est gardée par une garnison neutre, et les joueurs peuvent reprendre ce que vous avez pris.</li>
<li><b>Il n'y a pas d'histoire.</b> Pas d'étapes narratives ni de texte de fin.</li>
<li><b>Pas de Swarm Computing.</b> Dans Paperclips, l'essaim de drones peut être converti en puissance de calcul supplémentaire. Ici, l'essaim ne fait que se déplacer et combattre.</li>
</ul>

<h2>La réinitialisation</h2>
<p>Effondrer une galaxie est la couche de prestige. Tenez tous ses soleils, capturez le trou noir, stockez-y ${b.collapseThreshold} mégasondes et effondrez-le. La galaxie est détruite avec vos planètes qui s'y trouvent, et chaque soleil que vous possédez ensuite produit plus d'énergie pour de bon. Les sondes deviennent des supersondes sur un soleil au taux de ${b.superProbeCost} pour 1, et les supersondes deviennent des mégasondes sur un trou noir au taux de ${b.megaProbeCost} pour 1, donc chaque mégasonde vaut ${b.probesPerMegaprobe} sondes.</p>
<h2>Autres jeux comme Universal Paperclips</h2>
<ul>
<li><b>A Dark Room.</b> Un jeu gratuit en navigateur qui commence par un seul bouton et ne cesse de s'ouvrir, avec une histoire racontée par l'interface.</li>
<li><b>Swarm Simulator.</b> Un jeu idle gratuit en navigateur où l'on fait grandir un essaim d'insectes, avec les ascensions comme réinitialisation.</li>
<li><b>Cookie Clicker.</b> Le jeu incrémental le plus connu, dans le navigateur et sur Steam.</li>
<li><b>Antimatter Dimensions.</b> Un jeu incrémental bâti sur des réinitialisations couche après couche, dans le navigateur, sur Steam et sur mobile.</li>
<li><b>Swarm MMO.</b> Des sondes qui se répandent dans une galaxie dans le navigateur, partagée avec d'autres joueurs.</li>
</ul>

<p>La <a href="/fr/jeux-de-strategie-spatiale/idle">page sur les jeux idle</a> approfondit le côté automatisation et prestige. <a href="${PLAY_PATH}?lang=fr">Jouer</a> dans le navigateur, sans compte nécessaire.</p>`,
      questionsHeading: "Questions",
      faq: [
        {
          question: "Quels sont des jeux comme Universal Paperclips ?",
          answer:
            "A Dark Room se déploie de la même façon à partir d'un seul bouton, et Swarm Simulator fait grandir un essaim dans le navigateur. Cookie Clicker et Antimatter Dimensions sont les jeux incrémentaux classiques. Swarm MMO est le multijoueur, avec des essaims de sondes qui se disputent une galaxie.",
        },
        {
          question: "Swarm MMO ressemble-t-il à Universal Paperclips ?",
          answer:
            "Il partage la fin de partie : des sondes qui se répandent dans l'espace et un compteur qui croît sans vous. Il est multijoueur, les chiffres restent petits, et il n'y a pas d'histoire.",
        },
        {
          question: "Peut-on jouer à Swarm MMO en mode idle ?",
          answer:
            "En grande partie. Les planètes produisent hors ligne, et l'automatisation peut les améliorer et envoyer des sondes toute seule. Les autres joueurs peuvent quand même prendre ce que vous laissez tourner.",
        },
        {
          question: "Swarm MMO a-t-il une fin ?",
          answer:
            "Chaque galaxie en a une : effondrer son trou noir la termine et verse un bonus permanent. Le jeu continue dans les autres galaxies, et votre prestige, votre technologie et vos crédits vous suivent.",
        },
        {
          question: "Combien coûte Swarm MMO ?",
          answer:
            "Rien. Les crédits existent, mais ils achètent des cosmétiques et un panneau d'interface, jamais de la production.",
        },
      ],
      wikiLinks: ["automation", "command-center", "prestige", "black-holes"],
    },
  ];
}
