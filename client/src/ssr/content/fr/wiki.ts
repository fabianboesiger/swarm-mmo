// Le wiki en français.
//
// Écrit pour quelqu'un qui a une question pendant qu'il joue, pas pour quelqu'un qui lit le
// code source. Une page dit ce que le joueur fait, ce que ça coûte et ce qui se passe, et
// laisse de côté la façon dont le moteur dessine les choses et quel cas limite le serveur
// vérifie en premier.
//
// Les corps de page sont du HTML de confiance écrit à la main (avec des <b>/<table>
// volontaires) et sont insérés tels quels. Tout le reste d'une page (texte de navigation,
// titre, description, en-tête, chapô) est rendu comme du texte et échappé, donc ces champs
// s'écrivent avec un "&" tout simple, pas "&amp;".
//
// Les chiffres viennent uniquement de `b`, pour qu'une constante d'équilibrage modifiée
// déplace toutes les langues à la fois. numbers.test.ts détecte les nombres groupés tapés
// à la main.
//
// Les liens internes portent le préfixe /fr : les corps de page sont du HTML brut, donc
// personne ne les compose à partir d'une locale. i18n-routes.spec.ts vérifie qu'ils
// résolvent tous.
//
// Sans JSX : les tests Playwright importent ce module.
import { PLAY_PATH } from "../../site.js";
import type { Balance } from "../numbers.js";
import type { WikiPage } from "../../types.js";

const SUFFIX = " — Wiki Swarm MMO";

export function wikiPages(b: Balance): WikiPage[] {
  return [
    {
      page: "getting-started",
      slug: "getting-started",
      nav: "Premiers pas",
      title: "Comment jouer à Swarm MMO : premiers pas" + SUFFIX,
      description:
        "Comment jouer à Swarm MMO : prenez des planètes neutres avec des sondes, améliorez celles que vous gardez et effondrez le trou noir d'une galaxie pour gagner.",
      heading: "Premiers pas",
      lead: "Un aperçu rapide du jeu pour les nouveaux joueurs.",
      body: `
<p>Cliquez sur <a href="${PLAY_PATH}?lang=fr">Jouer</a> et vous apparaissez avec une planète natale entourée de planètes neutres. Chaque planète que vous possédez produit des sondes avec le temps, et les sondes servent à prendre d'autres planètes. La production tourne sur le serveur, donc elle continue, et vos planètes restent attaquables, que votre navigateur soit connecté ou non.</p>
<p>Si vous venez d'OGame, de Galcon ou d'un autre jeu de stratégie spatiale, les <a href="/fr/jeux-de-strategie-spatiale">pages de comparaison</a> disent ce qui reste valable et ce qui ne l'est pas.</p>
<h2>Vos premiers mouvements</h2>
<ol>
<li><b>Prenez les neutres.</b> Faites glisser depuis votre planète natale jusqu'à une planète neutre proche et envoyez des sondes. Chaque planète prise s'ajoute à votre production, donc étendez-vous tôt. Sur un écran tactile, touchez votre planète, choisissez <b>Envoyer</b>, puis touchez la planète neutre.</li>
<li><b>Surveillez vos frontières.</b> D'autres joueurs apparaissent près de vous. Des planètes qui changent de couleur autour de vous signifient que quelqu'un s'étend dans votre direction. La galaxie où vous apparaissez est fermée aux attaques venant d'autres galaxies pendant ses ${b.gracePeriodDays} premiers jours, mais les joueurs qui apparaissent avec vous à l'intérieur ne le sont pas.</li>
<li><b>Améliorez.</b> Une planète de niveau 10 produit dix fois plus qu'une planète de niveau 1. Améliorez les planètes que vous comptez garder.</li>
</ol>
<h2>Quêtes</h2>
<p>Cinq quêtes ponctuelles couvrent ces premiers mouvements. La quête en cours est nommée dans la pastille <b>prochain objectif</b>, à côté de vos ressources en haut à gauche ; S'étendre et Améliorer une planète y affichent une jauge de progression. Touchez la pastille pour ouvrir la liste complète des quêtes. Chaque quête rapporte <b>${b.questReward} crédits</b> une seule fois, et une carte en haut annonce la récompense et la quête suivante. La carte marque la cible de la quête en cours, et sur téléphone une flèche au bord de l'écran la désigne tant qu'elle est hors champ. Terminer une quête ultérieure valide aussi les précédentes. <b>Passer le tutoriel</b>, dans la liste des quêtes, marque toutes les quêtes restantes comme terminées et débloque aussitôt Clan, Technologie, Centre de commandement et Personnaliser, mais les quêtes passées ne rapportent aucun crédit, ni maintenant ni plus tard.</p>
<p>Pendant la première quête, votre planète porte l'étiquette <b>Vous</b> et la cible l'étiquette <b>Cible</b>, et une carte à côté de votre planète guide le premier envoi. Une fois la première quête terminée, une visite en quatre étapes montre la barre de ressources, la pastille du prochain objectif, Empire et Aide. L'Aide peut la rejouer.</p>
<ol>
<li><b>Conquérir une planète.</b> Possédez une deuxième planète en plus de votre planète natale.</li>
<li><b>S'étendre.</b> Possédez ${b.questExpandPlanets} planètes.</li>
<li><b>Rassembler des sondes.</b> Envoyez des sondes d'une de vos planètes vers une autre de vos planètes.</li>
<li><b>Améliorer une planète.</b> Faites passer n'importe quelle planète au niveau 2.</li>
<li><b>Conquérir un soleil.</b> Envoyez des sondes vers un soleil ; chaque groupe de ${b.superProbeCost} devient 1 supersonde à l'arrivée et le reste est perdu. Il vous faut plus de supersondes que le nombre affiché sur le soleil (voir <a href="/fr/wiki/suns">Soleils</a>).</li>
</ol>
<p>Les crédits de quête fonctionnent avec un compte invité. Dépenser des crédits demande un e-mail vérifié (voir <a href="/fr/wiki/cosmetics">Crédits et cosmétiques</a>).</p>
<p>Chaque réseau peut créer au plus <b>${b.guestCreationsPerIpPerDay}</b> nouveaux comptes invités par jour. Avec un e-mail vérifié, cette limite ne s'applique pas.</p>
<h2>Retour après une absence</h2>
<p>Après cinq minutes d'absence ou plus, une carte indique combien de temps vous étiez parti, environ combien de sondes vos planètes ont produites, ce que vous avez pris et perdu, et quel est le prochain objectif.</p>
<h2>Astuces</h2>
<p>Une fois les quêtes terminées, une astuce est tirée au hasard à chaque chargement du jeu et affichée au centre de l'écran ; la première est une astuce pour débutants. <b>Astuce suivante</b> parcourt les autres, <b>Fermer</b> la range jusqu'au prochain chargement, et <b>Ne plus afficher</b> la désactive définitivement. La case à cocher du panneau <b>Compte</b> la réactive.</p>
<h2>Tout perdre</h2>
<p>Perdre toutes vos planètes ne met pas fin à la partie. Dès qu'il ne vous reste plus rien, une fenêtre propose de <b>Recommencer</b> pour un nouveau système natal, et le même bouton du panneau <b>Compte</b> est disponible à tout moment avant cela. Dans les deux cas, vous conservez votre nom, votre couleur, vos crédits, votre technologie et votre prestige.</p>
<h2>Comment gagner</h2>
<p>Chaque galaxie a un <b>trou noir</b> en son centre. Détenez ${b.collapseSunControlPct} % des soleils de la galaxie, seul ou avec des alliés de clan, capturez le trou noir, accumulez-y <b>${b.collapseThreshold} mégasondes</b> et faites-le s'effondrer.</p>
<p>Un effondrement détruit toute la galaxie, y compris ce que vous y possédez, et augmente de façon permanente l'énergie que produit chaque soleil que vous possédez. <a href="/fr/wiki/black-holes">Trous noirs</a> détaille le chemin ; <a href="/fr/wiki/prestige">Prestige</a> détaille la récompense.</p>`,
      related: ["planets", "attacking", "black-holes", "prestige", "cosmetics"],
    },
    {
      page: "planets",
      slug: "planets",
      nav: "Planètes",
      title: "Planètes, production et améliorations" + SUFFIX,
      description:
        "Les planètes dans Swarm MMO : sondes par minute, niveaux de planète, coût des améliorations, et pourquoi il n'y a pas de plafond de capacité.",
      heading: "Planètes",
      body: `
<p>Chaque planète que vous possédez produit une sonde par minute et par niveau : une planète de <b>niveau 1</b> en produit 1, une de <b>niveau 10</b> en produit 10. Il n'y a <b>aucun plafond de capacité</b> et les sondes ne se dégradent jamais, donc une planète peut accumuler un stock aussi longtemps que vous la laissez tranquille.</p>
<p>Le grand nombre sur une planète correspond à ses sondes. Son niveau est l'anneau de ${b.maxPlanetLevel} segments juste à l'extérieur du pourtour, rempli dans le sens horaire depuis le haut ; quand une amélioration est abordable, le segment suivant pulse. Une planète en <b>Auto-amélioration</b> porte un petit badge à chevron sur l'anneau. Une planète à vous sans relais, qui n'est pas en Auto-amélioration ou qui est déjà au niveau maximal, porte un petit badge de pause.</p>
<h2>Améliorer</h2>
<p>Cliquez sur une de vos planètes pour voir ses détails ou l'améliorer. Une amélioration coûte <b>${b.upgradeCostPerLevel} &times; niveau&sup2; sondes</b>, compté depuis le niveau que vous quittez :</p>
<ul>
<li>${b.upgradeToLevel2} sondes pour atteindre le niveau 2</li>
<li>${b.upgradeToLevel3} sondes pour le niveau 3</li>
<li>${b.upgradeToLevel4} sondes pour le niveau 4, et ainsi de suite jusqu'au niveau ${b.maxPlanetLevel}</li>
</ul>
<p>Une amélioration ajoute 1 sonde par minute, donc elle est rentabilisée en autant de minutes qu'elle a coûté de sondes : ${b.upgradeToLevel2} minutes pour le niveau 2, ${b.upgradeToLevel4} pour le niveau 4. Améliorez les planètes que vous comptez garder, et dépensez le reste dans l'expansion.</p>
<p>Activez <b>Auto-amélioration</b> dans le menu de la planète et elle s'améliore d'elle-même dès qu'elle en a les moyens (voir <a href="/fr/wiki/automation">Automatisation</a>). Faire glisser depuis une autre de vos planètes en maintenant <b>C</b> envoie exactement les sondes qu'il lui manque pour son prochain niveau ; avec Auto-amélioration activée, l'amélioration se déclenche dès que l'essaim atterrit.</p>
<p>Sous le prix de l'amélioration, le menu de la planète indique environ combien de minutes il faudra à la planète pour le payer à son rythme actuel.</p>
<p>Une <a href="/fr/wiki/meteorites">météorite</a> fait exception. Elle ne produit rien et ne peut pas être améliorée.</p>`,
      related: ["getting-started", "attacking", "meteorites", "automation", "notifications"],
    },
    {
      page: "meteorites",
      slug: "meteorites",
      nav: "Météorites",
      title: "Météorites et crédits gratuits" + SUFFIX,
      description:
        "Les météorites sont des corps temporaires dans Swarm MMO. Tenez-en une pendant l'heure qu'elle dure et elle rapporte 1 crédit, sans achat.",
      heading: "Météorites",
      lead: "Des corps temporaires qui versent un crédit à qui les détient à la fin.",
      body: `
<p>Une météorite atterrit sur une case vide de chaque galaxie toutes les <b>${b.meteoriteSpawnMinutes} minutes</b> et dure <b>1 heure</b>. Tenez-la quand l'heure s'écoule et vous touchez <b>${b.meteoriteReward} crédit</b>.</p>
<p>Elle est dessinée comme un rocher irrégulier ambré. Son heure apparaît sous forme de douze segments de cinq minutes autour d'elle, qui se vident à mesure que le temps passe, avec le temps restant écrit en dessous.</p>
<h2>En prendre un</h2>
<p>Une météorite commence neutre et se capture comme n'importe quelle autre planète (voir <a href="/fr/wiki/attacking">Attaque et capture</a>). Ce qu'elle coûte dépend de l'endroit où elle est tombée : les météorites de la moitié extérieure d'une galaxie tiennent <b>${b.neutralProbeRimMin} à ${b.neutralProbeRimMax} sondes</b>, et la garnison grimpe vers le centre, jusqu'à <b>${b.neutralProbeCoreMin} à ${b.neutralProbeCoreMax} sondes</b> au cœur. La plupart tombent dans la moitié extérieure.</p>
<p>Elle n'a pas de niveau et ne produit <b>aucune sonde</b> pendant son heure, donc sa garnison ne change que quand des essaims arrivent ou repartent. Vous ne pouvez pas l'améliorer, et vous ne pouvez pas y pointer une <a href="/fr/wiki/automation">automatisation</a>, puisqu'elle aurait disparu avant l'heure. Prenez-la à la main.</p>
<h2>Le versement</h2>
<p>Celui qui possède la météorite quand l'heure se termine touche le crédit, et elle disparaît. Une météorite que personne n'a prise, ou qui est retombée neutre, ne paie rien. Les sondes posées dessus sont perdues avec elle, tout comme les essaims encore en chemin.</p>
<p>Les météorites sont le moyen régulier de gagner des crédits sans les acheter, et elles fonctionnent avec un compte invité. <a href="/fr/wiki/cosmetics">Crédits et cosmétiques</a> liste les autres sources gratuites.</p>`,
      related: ["planets", "attacking", "cosmetics"],
    },
    {
      page: "attacking",
      slug: "attacking",
      nav: "Attaque et capture",
      title: "Attaque, capture et vitesse des essaims" + SUFFIX,
      description:
        "Le combat dans Swarm MMO : lancez des essaims, capturez des planètes ennemies et neutres, et réglez la vitesse d'un essaim par la position de lancement.",
      heading: "Attaque et capture",
      body: `
<p>Faites glisser depuis votre planète jusqu'à une cible, puis relâchez pour ouvrir le cadran d'envoi et choisir combien de sondes envoyer. Le curseur affiche le <b>temps de trajet</b> pendant que vous faites glisser. À l'intérieur de votre propre galaxie, chaque sonde arrive, il n'y a donc <b>aucune perte en transit</b>.</p>
<h2>Capture</h2>
<p>Vos sondes affrontent les défenseurs à l'arrivée. Si vous terminez avec plus de sondes que le défenseur, la planète est à vous. L'égalité revient au défenseur, donc prendre une planète demande la garnison plus une. Les sondes envoyées vers vos propres planètes, ou celles d'un allié, les <b>renforcent</b> à la place.</p>
<p>Ce qu'il faut battre, c'est la garnison <b>à l'arrivée</b>, pas celle affichée sur la planète au moment du lancement. Un défenseur de niveau ${b.maxPlanetLevel} ajoute ${b.maxPlanetOutput} sondes par minute pendant tout le temps où votre essaim est en vol, et <a href="/fr/wiki/energy-and-tech">Défense</a> peut faire compter une garnison jusqu'à &times;${b.techMaxMult.defence}.</p>
<p>Le cadran d'envoi fait ce calcul pour vous. Faites glisser depuis une seule planète jusqu'à la cible et relâchez : le cadran s'ouvre exactement sur le nombre qu'il faut pour <b>la conquérir</b>, croissance, Défense et votre propre Assaut compris, donc prendre une planète se résume à glisser jusqu'à la cible, puis <b>Envoyer</b>. Le centre de l'anneau indique combien de sondes partent. Une barre dit en toutes lettres ce que l'envoi ferait, par exemple « La conquiert, 3 arrivent dans 0:15 » ou « Pas assez, envoyez au moins 12 », au-dessus des boutons <b>Annuler</b>, <b>Répéter</b> et <b>Envoyer</b>. Faire glisser sur l'anneau ne fait que réviser la visée ; relâcher ne lance rien, et rien ne part avant d'appuyer sur Envoyer ou sur Entrée. Maintenez <b>C</b> pendant le glissement pour envoyer la même quantité tout de suite, sans ouvrir le cadran. Sur une planète qui vous appartient, ou à un allié, il n'y a rien à capturer, donc le cadran s'ouvre sur le même genre de marque, et C envoie de la même façon, pour exactement ce qu'il faut à son prochain niveau.</p>
<p>La marque n'est dessinée que pour une seule source. Plusieurs essaims arrivent comme des batailles distinctes, et <a href="/fr/wiki/energy-and-tech">Robustesse</a> rend au défenseur une partie de ses pertes après chacune, donc une attaque groupée n'a pas de chiffre unique à viser.</p>
<p>Un impact envoie un anneau vers l'extérieur depuis le corps, dans la couleur de l'attaquant ; des renforts qui arrivent envoient un anneau vers l'intérieur. Dans les deux cas, le nombre arrivé monte brièvement en flottant. Le contour d'un corps capturé est redessiné dans la couleur du nouveau propriétaire, en balayant depuis le côté par lequel l'essaim est entré.</p>
<p>Quand un essaim ennemi vole vers une planète, un soleil, une base ou un trou noir à vous ou à un membre du clan, ce corps porte un anneau de compte à rebours dans la couleur de l'attaquant, qui se vide jusqu'à l'atterrissage, avec le temps restant à côté. Il s'affiche à tous les niveaux de zoom et reste quand <b>Lignes</b> est sur <b>Masquées</b>.</p>
<h2>La vitesse dépend d'où vous lancez</h2>
<p>La vitesse d'un essaim dépend de <b>l'endroit d'où il est lancé</b>, pas du nombre de sondes qu'il transporte. Les essaims lancés près du bord d'une galaxie vont jusqu'à <b>4&times;</b> la vitesse de base, ceux lancés depuis le cœur seulement <b>&frac14;&times;</b>. Un essaim lent laisse plus de temps de réaction au défenseur.</p>
<p>Les sondes lancées depuis une planète vers la même cible quelques secondes après un essaim précédent, tant que cet essaim est encore en vol, le rejoignent et arrivent avec lui au lieu de former un nouvel essaim.</p>
<h2>Attaquer une autre galaxie</h2>
<p>Une nouvelle galaxie est normalement <b>inaccessible</b> pendant ses ${b.gracePeriodDays} premiers jours, quelle que soit la part qui en est prise pendant ce temps. Tout lancement vers elle depuis l'extérieur est refusé. Son trou noir décompte le temps restant, et la galaxie est entourée d'un anneau sur la carte. Après ça, le même endroit affiche le péage de frontière en vigueur, qui baisse vers 0% à mesure que la galaxie vieillit. Une galaxie cesse d'accueillir de nouveaux joueurs dès que sa frontière s'ouvre.</p>
<p>Il y a toujours un endroit où attaquer. Quand toutes les galaxies qui ont encore de la place sont encore inaccessibles, une galaxie est créée sans frontière du tout : aucune protection, et aucun péage à aucun âge, si bien qu'un essaim venu de n'importe où arrive à pleine puissance. Personne n'y apparaît. Prenez son trou noir et une autre galaxie s'ouvre ailleurs. Celle que vous avez prise garde sa frontière ouverte définitivement.</p>
<p>Après ça, une partie de l'essaim est détruite en franchissant une frontière. Le péage démarre à 100% et baisse de ${b.borderTollDecayPctPerDay}% par jour à mesure que la galaxie vieillit, jusqu'à atteindre 0% au jour ${b.borderTollOpenDays}.</p>
<table>
<thead><tr><th>Âge de la galaxie</th><th>Essaim perdu à la frontière</th></tr></thead>
<tbody>
${b.borderToll.map((row) => `<tr><td>${row.age}j</td><td>${row.loss}%</td></tr>`).join("\n")}
</tbody>
</table>
<p>Le péage s'applique aussi bien aux sondes, supersondes et mégasondes, et aux automatisations à chaque déclenchement. Le cadran d'attaque affiche le chiffre en vigueur avant l'envoi.</p>
<p>Comme la frontière est prélevée avant la conversion à l'arrivée, la plus petite attaque qui livre quelque chose augmente avec le péage. Le premier jour où une frontière s'ouvre, à 90% de pertes, une supersonde coûte <b>${b.superProbeCostFirstDayOpen} sondes</b> et une mégasonde <b>${b.megaProbeCostFirstDayOpen} supersondes</b>. Les envois plus petits sont refusés plutôt qu'acceptés et perdus.</p>
<p>Rien n'est gaspillé au-delà de ce seuil : un envoi est ramené à ce qui se convertit, donc ${b.trimExampleSend} sondes visant un soleil de votre galaxie partent comme ${b.trimExampleDelivered} et la planète garde ${b.trimExampleKept}.</p>`,
      related: ["planets", "meteorites", "suns", "strategy", "notifications"],
    },
    {
      page: "bases",
      slug: "bases",
      nav: "Bases",
      title: "Bases : modules, énergie et défense" + SUFFIX,
      description:
        "Une base de Swarm MMO se crée en glissant d'une planète vers une case vide et a un emplacement de module par niveau. Elle survit à un effondrement.",
      heading: "Bases",
      lead: "Une base est le seul corps que vous construisez plutôt que vous ne trouvez. Elle a un emplacement de module par niveau, à remplir avec une source d'énergie, un rayon pour les effets de champ, des lancements ou une garnison plus solide. Elle n'appartient à aucune galaxie et reste debout quand la galaxie qui l'entoure est détruite.",
      body: `
<h2>Ériger une base</h2>
<p>Faites glisser depuis une de vos planètes jusqu'à une case vide. Cela érige une base de niveau 1 qui est à vous dès le début, sans aucune supersonde en garnison. Ériger une base ne coûte rien et n'envoie rien.</p>
<p>Dans une galaxie encore en période de grâce, vous ne pouvez ériger une base que si vous y possédez une planète.</p>
<p>Une base vide est <b>en sommeil</b> : elle ne consomme rien, ne paie rien et ses effets de champ ne font rien. Elle reste en sommeil tant que vous ne lui envoyez pas de supersondes. Tant qu'elle est vide, n'importe quel envoi ennemi qui l'atteint la prend, donc une base érigée à portée d'un ennemi vaut la peine d'être ravitaillée tout de suite.</p>
<p>Vous ne pouvez avoir qu'une seule base en sommeil à la fois. La place se libère quand vous ravitaillez la base, quand quelqu'un la prend, quand vous l'abandonnez depuis son menu en anneau ou quand elle expire : une base qui reste vide pendant ${b.baseDormantExpiryHours} heures est supprimée.</p>
<p>Tant qu'elle tient, rien d'autre n'est jamais placé sur sa case : ni une planète ni un soleil générés par la galaxie, ni une météorite.</p>
<h2>Entretien</h2>
<p>Une base ravitaillée consomme <b>son niveau en supersondes chaque minute</b>, quoi qu'on y ait construit : ${b.baseMaxUpkeep} par minute au niveau ${b.maxPlanetLevel}. Les technologies des sondes ne s'appliquent pas à une base ; les quatre <a href="/fr/wiki/energy-and-tech">technologies des bases</a>, si.</p>
<h2>Emplacements et modules</h2>
<p>Une base a <b>un emplacement de module par niveau</b>, jusqu'à ${b.maxPlanetLevel}. Elle est érigée sans rien de construit. Les modules se répartissent en quatre lignes de trois étapes, et vous construisez le long de chacune, une étape à la fois. Le nombre d'emplacements d'une étape est un total : passer de la Raffinerie au Générateur demande un emplacement de plus, pas deux. Chaque étape conserve tout ce que faisait la précédente.</p>
<table>
<thead><tr><th>Ligne</th><th>Étape</th><th>Emplacements</th><th>S'ouvre à</th><th>Effet</th></tr></thead>
<tbody>
<tr><td rowspan="3">Énergie</td><td>Raffinerie</td><td>${b.energyStepSlots[0]}</td><td>Conversion ${b.techNeedStart}</td><td>${b.energyStepPerMin[0]} énergie par minute</td></tr>
<tr><td>Générateur</td><td>${b.energyStepSlots[1]}</td><td>Terraformation ${b.techNeedStep}</td><td>${b.energyStepPerMin[1]} énergie par minute</td></tr>
<tr><td>Réacteur</td><td>${b.energyStepSlots[2]}</td><td>Raffinage ${b.techNeedThird}</td><td>${b.energyStepPerMin[2]} énergie par minute</td></tr>
<tr><td rowspan="3">Rayon</td><td>Balise</td><td>${b.radiusStepSlots[0]}</td><td>Assaut ${b.techNeedStart}</td><td>Les effets de champ portent à ${b.radiusStepRadius[0]}</td></tr>
<tr><td>Réseau</td><td>${b.radiusStepSlots[1]}</td><td>Récupération ${b.techNeedStep}</td><td>Portée ${b.radiusStepRadius[1]}</td></tr>
<tr><td>Projecteur</td><td>${b.radiusStepSlots[2]}</td><td>Bombardement ${b.techNeedThird}</td><td>Portée ${b.radiusStepRadius[2]}</td></tr>
<tr><td rowspan="3">Lancement</td><td>Chantier naval</td><td>${b.launchStepSlots[0]}</td><td>Vélocité ${b.techNeedStart}</td><td>Lance des supersondes sur des soleils et des trous noirs</td></tr>
<tr><td>Portail de saut</td><td>${b.launchStepSlots[1]}</td><td>Navigation ${b.techNeedStep}</td><td>Les lancements peuvent sauter via n'importe quel Portail de saut ami</td></tr>
<tr><td>Ancre</td><td>${b.launchStepSlots[2]}</td><td>Express ${b.techNeedThird}</td><td>Un Portail de saut ; les sauts qui sortent ici perdent ${b.anchorLossPct}% au lieu de ${b.warpGateLossPct}%</td></tr>
<tr><td rowspan="3">Défense</td><td>Bastion</td><td>${b.defenceStepSlots[0]}</td><td>Défense ${b.techNeedStart}</td><td>La garnison compte &times;${b.defenceStepMult[0]} contre les attaquants</td></tr>
<tr><td>Citadelle</td><td>${b.defenceStepSlots[1]}</td><td>Robustesse ${b.techNeedStep}</td><td>La garnison compte &times;${b.defenceStepMult[1]} contre les attaquants</td></tr>
<tr><td>Forteresse</td><td>${b.defenceStepSlots[2]}</td><td>Remparts ${b.techNeedThird}</td><td>La garnison compte &times;${b.defenceStepMult[2]} contre les attaquants</td></tr>
</tbody>
</table>
<p>L'énergie est versée chaque minute, et seulement tant que la base est ravitaillée. Un Réacteur tient dans une base de niveau ${b.energyStepSlots[2]}. La ligne Rayon fixe jusqu'où portent les <a href="/fr/wiki/energy-and-tech">effets de champ</a> de la base, jusqu'à ${b.baseRadiusMax} avec un Projecteur. Une base sans rien sur la ligne Rayon ne peut porter aucun effet de champ. Un effet de champ prend ${b.fieldHelperSlots} emplacements s'il vous aide et ${b.fieldHinderSlots} s'il gêne les ennemis, en plus des lignes. La ligne de lancement ne peut être construite que sur une base ravitaillée.</p>
<p>Une étape ne se construit que lorsque votre arbre technologique l'a ouverte, dans la colonne ci-dessus. Construire la première étape d'une ligne, ou passer à la suivante, ne coûte rien, mais c'est définitif : un module ne peut jamais être retiré ni rétrogradé. Un module construit reste en place quand son propriétaire n'a pas atteint le niveau qui l'ouvre, mais il ne fait rien tant qu'il ne l'a pas atteint. Cela vaut pour une base capturée ou donnée, et pour la vôtre après une réinitialisation de la technologie. Une base neutre n'a pas de propriétaire, donc aucun de ses modules ne fonctionne. Pour repartir de zéro, abandonnez la base et érigez-en une nouvelle.</p>
<p><b>Chantier naval.</b> Une base dotée d'un Chantier naval lance des supersondes sur des soleils et des trous noirs comme le fait un soleil : faites glisser depuis la base jusqu'à la cible pour ouvrir le cadran d'envoi, ou sélectionnez la base et cliquez sur la cible. Dans le vide entre les galaxies, ses essaims voyagent à la vitesse du bord et paient le péage de frontière de la galaxie visée. <b>Express</b> les rend plus rapides.</p>
<p><b>Portail de saut.</b> Chaque Portail de saut ravitaillé qui vous appartient, ou qui appartient à un allié de clan, fait partie d'un même réseau. Quand vous lancez depuis votre propre portail, le cadran d'envoi propose un sélecteur <b>Sauter via</b> listant les portails amis ravitaillés. Il part du portail le plus proche de la cible, ou d'aucun si votre propre portail est plus proche. Un saut détruit <b>${b.warpGateLossPct}%</b> de la charge, ou ${b.anchorLossPct}% quand le portail de sortie a une Ancre, puis paie le péage de frontière habituel de la galaxie du portail de départ vers la galaxie du portail de sortie. Le reste quitte aussitôt le portail de sortie et poursuit à la vitesse de ce portail, en payant le péage de frontière de la galaxie du portail de sortie vers la cible ; un lancement qui franchit ainsi deux frontières paie donc deux péages. Un portail de départ dans l'espace profond paie le péage complet de la galaxie de sortie ; un portail de sortie dans l'espace profond ne franchit aucune frontière. On ne peut pas sauter vers une galaxie dont le péage est de 100%, par exemple une galaxie encore en période de grâce, et ses portails ne sont pas proposés. Les sauts entre portails de la même galaxie ne coûtent que la perte. L'essaim reste le vôtre et ne rejoint jamais la garnison du portail de sortie, et utiliser le portail d'un allié ne lui coûte rien. Se poser directement sur un portail ami livre ce qui reste après la perte et le péage dans sa garnison ; c'est ainsi que les supersondes circulent entre vos portails ou vers un allié. Un Portail de saut demande une base d'au moins niveau ${b.launchStepSlots[1]}, une Ancre une base de niveau ${b.launchStepSlots[2]}.</p>
<p>Une base qui se dressait déjà là où une nouvelle galaxie s'est formée ne compte pas comme étant dans cette galaxie. Les lancements depuis cette base vers cette galaxie, par Chantier naval ou par saut de Portail de saut, paient le péage de frontière de la galaxie comme tout lancement venu de l'extérieur, et sont donc refusés tant que la galaxie est en période de grâce. Une base érigée dans une galaxie qui existe déjà compte comme étant dans cette galaxie.</p>
<p>Les bases érigées avant les modules gardent les règles précédentes, avec une énergie fixée par le niveau et un rayon égal au niveau, jusqu'à ce que leur propriétaire construise le premier module. La base passe alors aux règles des modules, tous les emplacements vides, et le panneau de construction le précise.</p>
<h2>Sur la carte</h2>
<p>Chaque ligne de modules est dessinée sur son propre côté de l'hexagone de la base sous forme de blocs simples, un par étape construite : l'énergie aux coins gauche et droit, le rayon au sommet, le lancement en dessous (le Portail de saut y ajoute un anneau) et la défense sur les quatre côtés obliques. Une base sans rien de construit, ou encore soumise aux règles précédentes, est un hexagone nu. Une rangée de dix petits carrés sous le nombre de supersondes indique ses emplacements : les carrés pleins sont des emplacements utilisés, les carrés au contour sont libres et les pâles sont des emplacements au-dessus de son niveau actuel. Une base en sommeil ou neutre garde son contour en pointillés et ses modules atténués.</p>
<p>Sur la carte dézoomée, une base est un hexagone plein, ou creux lorsqu'elle est en sommeil ou neutre.</p>
<h2>Amélioration</h2>
<p>Un niveau coûte <b>100 &times; niveau&sup2; supersondes</b>, prélevées sur la garnison propre de la base : ${b.baseUpgradeFirstStep} pour le premier, ${b.baseUpgradeLastStep} pour le dernier, ${b.baseUpgradeTotal} pour toute la montée, soit environ <b>${b.baseFinishedProbes} sondes</b>. Chaque niveau ajoute un emplacement de module. Construire des modules ne coûte rien.</p>
<h2>S'épuiser</h2>
<p>Quand les supersondes d'une base s'épuisent, elle retombe en sommeil. Elle garde son niveau et tout ce qui y est construit, et le ravitaillement déjà en vol vers elle arrive quand même. Une base vide se prend facilement, alors gardez-la ravitaillée. Une fois vide depuis <b>${b.baseDormantExpiryHours} heures</b>, elle est supprimée et vous recevez une entrée dans le journal ; la ravitailler remet le compteur à zéro.</p>
<p><b>Abandonner</b> dans le menu en anneau de la base demande une confirmation. Une base vide libère aussitôt votre place de base en sommeil et est supprimée, et sa case est de nouveau libre. Une base ravitaillée devient neutre : vous perdez ses supersondes, elle ne paie personne, et elle est supprimée quand elle se vide. Une base vers laquelle volent des essaims reste sur sa case, vide et neutre, jusqu'à leur arrivée ; le premier à atterrir la prend avec ses supersondes, et quand plus rien ne vole vers elle, elle est supprimée.</p>
<p>Si vous recommencez, vos bases sont libérées. Une base que personne ne possède se vide et disparaît une fois vide.</p>
<h2>Nourrir une base</h2>
<p>Envoyez-lui des sondes depuis une planète, comme vous renforceriez n'importe quoi d'autre ; elles se convertissent à ${b.superProbeCost} sondes par supersonde à l'arrivée. Pointez le relais d'une planète vers elle et cette planète la maintient ravitaillée.</p>
<h2>Relais de base</h2>
<p>Toute base ravitaillée peut envoyer des supersondes vers une de vos bases ou vers celle d'un allié de clan, à la main ou par relais. Faites glisser depuis la base jusqu'à la base cible ; le cadran d'envoi s'ouvre, et son bouton <b>Répéter</b> règle un relais qui se déclenche dès que la garnison atteint le seuil que vous choisissez. Aucun Chantier naval n'est nécessaire. L'essaim voyage comme un lancement de Chantier naval, à la vitesse du bord dans le vide et en payant les péages de frontière, et Express s'applique. Un relais est effacé quand la base est capturée ou donnée. Atteindre un soleil ou un trou noir exige toujours un Chantier naval.</p>`,
      related: ["planets", "suns", "attacking", "energy-and-tech", "automation"],
    },
    {
      page: "suns",
      slug: "suns",
      nav: "Soleils",
      title: "Soleils et supersondes" + SUFFIX,
      description:
        "Les soleils sont les objectifs générateurs d'énergie de Swarm MMO. Capturez-les avec des supersondes, défendez-les, et relayez des renforts entre eux.",
      heading: "Soleils",
      lead: "Les soleils produisent l'énergie qui paie la technologie. Ils se dessinent comme un disque plein dans la couleur de leur propriétaire, entouré de rayons ; le cercle teinté au bord en pointillés qui l'entoure est son rayon, que seuls les filtres de lieu du Centre de commandement utilisent.",
      body: `
<h2>Prendre un soleil</h2>
<p>Faites glisser depuis une de vos planètes jusqu'à un soleil et choisissez combien de sondes envoyer. Chaque groupe de <b>${b.superProbeCost} sondes devient 1 supersonde</b> à l'arrivée, et l'envoi est ramené à un nombre entier d'entre elles, donc une attaque demande au moins ${b.superProbeCost} sondes. Les supersondes affrontent la garnison du soleil ; en cas de victoire, le soleil est à vous, avec les revenus d'énergie qui vont avec.</p>
<p>Deux choses font varier ce prix. La technologie <a href="/fr/wiki/energy-and-tech">Conversion</a> rend une supersonde moins chère. Attaquer en franchissant une frontière la rend plus chère, jusqu'à ${b.superProbeCostFirstDayOpen} sondes juste après l'ouverture de la frontière (voir <a href="/fr/wiki/attacking">Attaque et capture</a>).</p>
<h2>Tenir un soleil</h2>
<p>Les soleils ne produisent aucune supersonde d'eux-mêmes, donc la garnison d'un soleil n'est jamais que ce que vous lui avez envoyé. Chaque attaque l'use, et un soleil contesté change de mains après plusieurs attaques. Le prendre exige toujours plus de supersondes qu'il n'en tient, quel que soit votre niveau d'<a href="/fr/wiki/energy-and-tech">Assaut</a> : un soleil combat sans technologie d'aucun côté.</p>
<h2>Essaims de soleil</h2>
<p>Faites glisser d'un de vos soleils vers un autre pour relayer des supersondes entre eux, ce qui permet de ravitailler un front. Ils voyagent comme des essaims ordinaires, à une vitesse fixée par la position du soleil de départ dans sa galaxie, et combattent à l'arrivée. Visant au-delà d'une frontière, ils paient le même péage que tout le reste.</p>`,
      related: ["energy-and-tech", "black-holes", "prestige", "attacking", "notifications"],
    },
    {
      page: "black-holes",
      slug: "black-holes",
      nav: "Trous noirs",
      title: "Trous noirs et prestige" + SUFFIX,
      description:
        "Le trou noir d'une galaxie est la fin de partie de Swarm MMO. Conquérez ses soleils, accumulez des mégasondes, effondrez-le pour un prestige permanent.",
      heading: "Trous noirs et prestige",
      lead: "Un trou noir occupe le centre de chaque galaxie. Le faire s'effondrer est la fin de partie, et cela détruit la galaxie que vous avez conquise pour y parvenir.",
      body: `
<p>Un trou noir se dessine comme un disque noir cerclé de couleur, entouré d'anneaux en pointillés qui tombent vers l'intérieur, et reste visible quel que soit le niveau de zoom. Il commence neutre et abrite une garnison de <b>mégasondes</b>. Si vous le possédez, le nommer (voir <a href="/fr/wiki/cosmetics">Crédits et cosmétiques</a>) nomme aussi sa galaxie ; ce nom apparaît sur le disque de la galaxie à la vue la plus dézoomée.</p>
<p>Tant que rien ne peut être lancé vers sa galaxie depuis l'extérieur, le temps restant s'affiche sous le compte de la garnison, et la galaxie reste entourée d'un anneau même en dézoomant assez loin pour que les corps individuels cessent d'être dessinés. Cela dure ${b.gracePeriodDays} jours pour une galaxie qui commence inaccessible ; après ça, le même endroit affiche à la place le péage de frontière en vigueur, qui baisse jusqu'à 0% à mesure que la galaxie vieillit (voir <a href="/fr/wiki/attacking">Attaque et capture</a>). Une galaxie créée sans frontière n'a ni anneau ni compte à rebours, et son étiquette commence directement sur l'attente de l'instabilité. Le trou noir d'une galaxie protégée a en plus, à distance, un anneau cyan en pointillés.</p>
<p>Une fois le péage à 0%, l'étiquette compte à rebours jusqu'à l'instabilité, puis jusqu'au moment où la garnison s'épuise. Ce dernier compte à rebours est en ambre, et à la vue la plus dézoomée, une galaxie instable est entourée d'un anneau ambre. Quel que soit celui des trois affiché, il s'inscrit aussi au centre du disque de la galaxie à ce niveau de zoom, là où le trou noir lui-même n'est plus dessiné. Un trou noir instable devient ambre, ses anneaux tombent plus vite et son anneau extérieur se brise en morceaux. Quand une galaxie s'effondre, les anneaux se précipitent vers l'intérieur et le trou noir se referme ; un effondrement gagnant envoie un anneau blanc vers l'extérieur.</p>
<h2>Attaquer</h2>
<p>Seuls des soleils et des bases dotées d'un <a href="/fr/wiki/bases">Chantier naval</a> peuvent attaquer un trou noir. Faites glisser depuis un de vos <b>soleils</b> ou chantiers navals et chaque groupe de <b>${b.megaProbeCost} supersondes devient 1 mégasonde</b> à l'arrivée, donc une attaque demande au moins ${b.megaProbeCost} supersondes. Battez la garnison et le trou noir est à vous.</p>
<p>Vous pouvez attaquer le trou noir de n'importe quelle galaxie, y compris depuis une autre, où le péage de frontière relève le minimum jusqu'à <b>${b.megaProbeCostFirstDayOpen} supersondes</b> juste après l'ouverture de la frontière.</p>
<h2>Effondrement</h2>
<p>Un effondrement exige trois conditions à la fois :</p>
<ul>
<li>Vous possédez le trou noir.</li>
<li><b>${b.collapseThreshold} mégasondes</b> sont en garnison sur lui, soit ${b.collapseThresholdSuperProbes} supersondes ou ${b.collapseThresholdProbes} sondes. Les mégasondes ne viennent que de supersondes envoyées depuis un soleil ou un Chantier, converties à raison de ${b.megaProbeCost} pour 1 à l'arrivée. Chaque attaque ennemie use la garnison.</li>
<li>Vous et vos alliés de clan détenez <b>${b.collapseSunControlPct} % des soleils de la galaxie</b>. Les soleils d'autres joueurs et les soleils neutres jouent contre vous.</li>
</ul>
<p>Le menu du trou noir liste ces conditions et indique où vous en êtes pour chacune. Tout joueur qui l'ouvre les voit, pas seulement le propriétaire. Une fois les trois remplies, choisissez <b>Effondrer</b> ; confirmer exige de cocher la case <b>Je comprends que cette action est irréversible</b>.</p>
<h2>Ce que rapporte un effondrement</h2>
<p>Un niveau de <a href="/fr/wiki/prestige">prestige</a>, et rien d'autre : ni énergie ni crédits. Chaque niveau ajoute définitivement 1 énergie par minute à chaque soleil que vous possédez, où que ce soit dans l'univers. Chaque allié de clan qui détient au moins un soleil dans la galaxie gagne aussi un niveau, un seul quel que soit le nombre de soleils détenus. Le prestige survit à un redémarrage ou à une élimination.</p>
<h2>Ce que détruit un effondrement</h2>
<p>La galaxie entière : chaque planète avec son nom et ses automatisations, ses météorites, chaque soleil, et le trou noir lui-même avec sa garnison de ${b.collapseThreshold} mégasondes ou plus. Les automatisations situées ailleurs qui visent un corps de la galaxie sont supprimées aussi. Puisqu'il fallait conquérir la galaxie pour y prétendre, l'essentiel vous appartient, et vos revenus chutent le temps de reconstruire. La technologie, l'énergie, les crédits, les clans et le prestige ne sont pas touchés.</p>
<h2>Instabilité</h2>
<p>${b.instabilityDays} jours après la création d'une galaxie, son trou noir devient <b>instable</b> et commence à consommer sa propre garnison : ${b.consumptionStartPerDay} mégasonde par jour au début, un rythme qui double chaque jour ensuite.</p>
<table>
<thead><tr><th>Jours d'instabilité</th><th>Mégasondes par jour</th><th>Sondes par jour</th><th>Consommé jusqu'ici</th></tr></thead>
<tbody>
${b.blackHoleConsumption.map((row) => `<tr><td>${row.days}</td><td>${row.ratePerDay}</td><td>${row.rateProbes}</td><td>${row.total}</td></tr>`).join("\n")}
</tbody>
</table>
<p>Une mégasonde vaut ${b.probesPerMegaprobe} sondes, deux conversions plus loin, donc la colonne des sondes par jour est celle qui se compare à ce que produisent vos planètes.</p>
<p>Si la garnison tombe à 0, la galaxie s'effondre exactement comme un effondrement déclenché par un joueur, chaque planète et soleil détruits, sauf que personne ne gagne de niveau de prestige.</p>
<p>Le trou noir doit vous appartenir pour que vous puissiez le nourrir : une arrivée hostile retire de la garnison au lieu d'y ajouter. Posséder une galaxie, c'est posséder son trou noir.</p>
<p>Cliquez sur un trou noir qui vous appartient et le menu indique le temps qui reste à sa garnison, les prochaines mégasondes retirées et quand, ainsi que ce que prend le jour à venir, le chiffre qu'un ravitaillement doit atteindre pour maintenir la garnison.</p>
<p>Une galaxie que personne ne garnit disparaît au jour ${b.instabilityDays}. Une galaxie activement tenue dure environ un mois, et en tenir davantage n'apporte presque rien : le rythme double chaque jour, si bien que quadrupler votre production ne recule le jour de la chute que d'environ deux jours. Chaque planète du disque au niveau maximum atteint le jour ${b.fullDiskLifetimeDays}.</p>
<p>Une réserve de ${b.collapseThreshold} mégasondes, celle qu'exige un effondrement récompensé, tient à elle seule environ ${b.collapseThresholdDaysAtOnset} jours, sans rien d'autre pour la nourrir.</p>
<p>De nouvelles galaxies apparaissent à mesure que les existantes se remplissent, et une galaxie qui prend fin, de l'une ou l'autre façon, libère son espace.</p>
<p>Une galaxie créée sans frontière vieillit sur la même horloge que les autres, et devient donc instable elle aussi au jour ${b.instabilityDays}. Quand elle disparaît, une autre galaxie ouverte prend sa place.</p>`,
      related: ["prestige", "suns", "energy-and-tech", "clans", "notifications"],
    },
    {
      page: "prestige",
      slug: "prestige",
      nav: "Prestige",
      title: "Prestige : énergie permanente" + SUFFIX,
      description:
        "Comment fonctionne le prestige dans Swarm MMO : chaque galaxie que votre clan effondre ajoute 1 énergie par minute à chacun de vos soleils, pour toujours.",
      heading: "Prestige",
      lead: "Le prestige est tout ce que rapporte l'effondrement d'une galaxie. Il augmente l'énergie que produit chaque soleil que vous possédez, de façon permanente et partout.",
      body: `
<p>Vous gagnez un niveau de prestige à chaque effondrement d'un <a href="/fr/wiki/black-holes">trou noir</a>, ou quand un allié de clan en fait s'effondrer un dans une galaxie où vous détenez un soleil. Un soleil vous produit alors <b>1 + votre niveau de prestige</b> énergie par minute : 1 avant votre premier effondrement, 2 après, 3 après le deuxième. Il n'y a pas de plafond, et le bonus couvre tous les soleils que vous détenez, pas seulement ceux de la galaxie qui s'est effondrée.</p>
<table>
<thead><tr><th>Prestige</th><th>Énergie par soleil et par minute</th><th>Revenu pour ${b.prestigeSampleSuns} soleils</th></tr></thead>
<tbody>
${b.prestigeIncome.map((row) => `<tr><td>${row.level}</td><td>${row.perSun}</td><td>${row.income} / min</td></tr>`).join("\n")}
</tbody>
</table>
<h2>Gagner un niveau</h2>
<p>Un effondrement exige que vous possédiez le trou noir avec <b>${b.collapseThreshold} mégasondes</b> en garnison, et que ${b.collapseSunControlPct} % des soleils de la galaxie soient détenus par vous ou un allié de clan. <a href="/fr/wiki/black-holes">Trous noirs</a> liste les trois conditions. Vous gagnez le niveau que vous ayez ou non détenu un soleil sur place, puisque le trou noir était à vous.</p>
<h2>Ce que coûte un effondrement</h2>
<p>L'effondrement supprime la galaxie : chaque planète et soleil qu'elle contient, les vôtres compris, avec leurs automatisations, ainsi que le trou noir et sa garnison. Ce que vous possédez dans d'autres galaxies reste intact, et personne n'est retiré du jeu. S'il ne vous reste plus rien du tout, une fenêtre propose de <b>Recommencer</b> pour un système natal tout neuf. Reconstruisez plutôt à partir de ce que vous détenez ailleurs, ou utilisez <b>Recommencer</b> dans le panneau de compte à tout moment.</p>
<p>Une galaxie peut aussi s'effondrer d'elle-même : ${b.instabilityDays} jours après sa création, son trou noir devient instable et commence à consommer sa propre garnison. Si cette garnison s'épuise, la galaxie s'effondre de la même façon, mais personne n'est payé. Tenir une galaxie au-delà du jour ${b.instabilityDays} veut dire nourrir son trou noir (voir <a href="/fr/wiki/black-holes">Trous noirs</a>).</p>
<p>Le prestige, votre solde d'énergie, les niveaux de technologie, les crédits et les skins sont liés à votre compte et survivent à un effondrement dans tous les cas.</p>
<p>Que vous en sortiez gagnant ou non dépend du nombre de vos soleils qui se trouvaient dans cette galaxie. Au prestige 0, le taux passe de 1 à 2, donc perdre jusqu'à <b>la moitié</b> de vos soleils vous laisse quand même avec un revenu supérieur à avant. Au prestige 1, le seuil de rentabilité tombe à un tiers, au prestige 2 à un quart, et il continue de se resserrer. La production de sondes encaisse le coup le plus dur, car seule une nouvelle expansion ramène les planètes.</p>
<h2>Pourquoi les niveaux suivants restent utiles</h2>
<p>Chaque niveau ajoute le même bonus fixe d'1 énergie par soleil, donc le premier effondrement double votre taux et le dixième n'ajoute que 10%. Ce qui garde les niveaux suivants intéressants, c'est l'arbre technologique : monter une seule technologie jusqu'au niveau ${b.maxTechLevel} coûte ${b.techRunTotal} énergie (voir <a href="/fr/wiki/energy-and-tech">Énergie et technologie</a>).</p>
<h2>Le prestige en clan</h2>
<p>Les soleils alliés comptent pour la condition requise, donc un <a href="/fr/wiki/clans">clan</a> peut conquérir une galaxie ensemble, et le niveau se répartit de la même façon : quiconque détient un soleil dans la galaxie au moment de l'effondrement en gagne un, tout comme celui qui possédait le trou noir. Un membre qui ne détenait rien sur place n'en gagne aucun. Répartir les soleils du clan sur toute la galaxie vaut donc mieux que les concentrer.</p>
<h2>Où le voir</h2>
<p>Votre niveau et le taux qu'il vous donne se trouvent dans le panneau <b>Technologie</b>, à côté de votre solde d'énergie. La fiche d'un autre joueur affiche <b>Galaxies effondrées</b> dès qu'il en a une à son actif. La confirmation d'effondrement indique clairement le taux avant et après.</p>`,
      related: ["black-holes", "energy-and-tech", "clans", "suns"],
    },
    {
      page: "energy-and-tech",
      slug: "energy-and-tech",
      nav: "Énergie et technologie",
      title: "Énergie et arbre technologique" + SUFFIX,
      description:
        "L'énergie est la monnaie de recherche de Swarm MMO, produite par les soleils et les bases. Dépensez-la dans un seul arbre : technologies et effets de champ.",
      heading: "Énergie et arbre technologique",
      body: `
<h2>Énergie</h2>
<p>Les soleils sont la principale source d'énergie : chaque soleil que vous possédez ajoute <b>1 énergie par minute</b> à votre solde, affiché dans le panneau <b>Technologie</b>. Faire s'effondrer le <a href="/fr/wiki/black-holes">trou noir</a> d'une galaxie ne rapporte pas d'énergie directement, il augmente ce taux de façon permanente d'une unité par soleil (voir <a href="/fr/wiki/prestige">Prestige</a>). L'énergie n'est jamais partagée au sein d'un clan.</p>
<p>Une <a href="/fr/wiki/bases">base</a> dotée d'un module d'énergie est l'autre source d'énergie : tant qu'elle est ravitaillée, elle paie un taux fixe par minute, et non un taux de prestige. <b>Raffinage</b> augmente ce que paient vos bases.</p>
<h2>L'arbre</h2>
<p>Le panneau <b>Technologie</b> est un seul arbre qui part de Construction. Quatre chaînes en partent, chacune avec deux technologies des sondes suivies d'une technologie des bases. Plus loin dans l'arbre, chaque technologie des bases ouvre huit <b>effets de champ</b> et les dernières étapes des lignes de modules de base. Chaque technologie monte jusqu'au <b>niveau ${b.maxTechLevel}</b>, et vous pouvez toutes les posséder : rien n'en exclut une autre. Faites glisser l'arbre pour le déplacer ; pincer, Ctrl + molette ou les boutons - et + zooment. La molette seule fait défiler la page.</p>
<table>
<thead><tr><th>Première technologie des sondes</th><th>Seconde technologie des sondes</th><th>Technologie des bases</th></tr></thead>
<tbody>
<tr><td>Conversion</td><td>Terraformation</td><td>Raffinage</td></tr>
<tr><td>Assaut</td><td>Récupération</td><td>Bombardement</td></tr>
<tr><td>Défense</td><td>Robustesse</td><td>Remparts</td></tr>
<tr><td>Vélocité</td><td>Navigation</td><td>Express</td></tr>
</tbody>
</table>
<p>Le premier niveau d'une technologie exige un niveau minimal de son parent. La première technologie de chaque chaîne demande <b>Construction ${b.techNeedStart}</b>, chacune des suivantes demande le <b>niveau ${b.techNeedStep}</b> de la précédente, et un effet de champ demande le <b>niveau ${b.techNeedField}</b> de la technologie dont il dépend : la deuxième technologie des sondes de sa chaîne s'il aide, la technologie des bases s'il gêne. Dès que vous possédez un niveau, la technologie reste ouverte quoi que vous dépensiez ensuite.</p>
<h2>Technologies des sondes</h2>
<p>Les technologies des sondes agissent sur toutes vos planètes et tous vos essaims, où qu'ils soient. Le rayon d'un soleil ou d'une base n'y joue aucun rôle, et le soleil ou la base d'un allié ne vous apporte rien. Les valeurs sont modestes : Vélocité, Construction, Défense et Assaut atteignent &times;${b.techMaxMult.velocity} au niveau ${b.maxTechLevel}, les autres ${b.techMaxPct.toughness}%. Les bases et les soleils combattent sans technologie des sondes, des deux côtés.</p>
<ul>
<li><b>Construction (+${b.techConstructionPct}%/niv.) :</b> vos planètes produisent des sondes plus vite.</li>
<li><b>Vélocité (+${b.techVelocityPct}%/niv.) :</b> vos essaims voyagent plus vite, qu'ils soient lancés depuis une planète ou depuis un soleil.</li>
<li><b>Défense (+${b.techDefencePct}%/niv.) :</b> quand votre planète est attaquée, sa garnison compte pour plus. Le <a href="/fr/wiki/attacking">cadran d'envoi</a> de l'attaquant lit votre niveau et marque l'exigence relevée, donc ceci vous achète des sondes, pas la surprise.</li>
<li><b>Assaut (+${b.techAssaultPct}%/niv.) :</b> les sondes comptent pour plus quand votre essaim attaque une planète ou une météorite. Le même <a href="/fr/wiki/attacking">cadran d'envoi</a> lit votre niveau et marque l'exigence abaissée. Assaut et Défense au même niveau s'annulent exactement. La garnison d'un soleil combat sans aucune technologie, ni la vôtre ni la sienne, donc le prendre exige toujours plus que sa garnison complète.</li>
<li><b>Robustesse (${b.techToughnessPct}%/niv.) :</b> quand votre planète résiste à une attaque, cette part des sondes qu'elle aurait perdues survit. Contre une vague d'essaims séparés, l'effet se cumule.</li>
<li><b>Récupération (${b.techSalvagePct}%/niv.) :</b> quand votre essaim prend une planète, cette part des sondes dépensées à percer la garnison rejoint la nouvelle. C'est l'Robustesse de l'attaquant, et elle joue à chaque prise plutôt qu'uniquement quand on vous attaque.</li>
<li><b>Navigation (${b.techNavigationPct}%/niv.) :</b> vos essaims perdent d'autant moins en passant dans une autre galaxie. Une galaxie encore dans sa période de grâce est fermée et non pas chère, et aucun niveau ne l'ouvre.</li>
<li><b>Terraformation (${b.techTerraformingPct}%/niv.) :</b> vos planètes paient d'autant moins leur niveau suivant, si bien qu'au niveau ${b.maxTechLevel} une planète de niveau 1 coûte ${b.upgradeToLevel2AtMaxTerraforming} sondes au lieu de ${b.upgradeToLevel2}. Les automatisations attendent aussi le prix réduit.</li>
<li><b>Conversion (${b.techConversionPct}%/niv.) :</b> convertir des supersondes coûte moins cher, si bien qu'au niveau ${b.maxTechLevel} une supersonde coûte ${b.superProbeCostAtMaxConversion} sondes au lieu de ${b.superProbeCost}. Les automatisations paient le prix plein.</li>
</ul>
<h2>Technologies des bases</h2>
<p>La dernière technologie de chaque chaîne n'agit que sur vos bases, et chacune ajoute ${b.techRefiningPct}% par niveau, &times;${b.techMaxMult.refining} au niveau ${b.maxTechLevel}.</p>
<ul>
<li><b>Raffinage :</b> vos bases paient d'autant plus d'énergie.</li>
<li><b>Bombardement :</b> les essaims lancés depuis vos bases comptent pour plus au combat.</li>
<li><b>Remparts :</b> les garnisons de vos bases comptent pour plus en défense, en plus du multiplicateur de la ligne Défense.</li>
<li><b>Express :</b> les essaims lancés depuis vos bases volent plus vite.</li>
</ul>
<h2>Effets de champ</h2>
<p>Un effet de champ se construit sur une de vos <a href="/fr/wiki/bases">bases</a> et agit dans son rayon. Il demande une base ravitaillée avec une étape de Rayon, assez d'emplacements libres (${b.fieldHelperSlots} pour un effet qui aide, ${b.fieldHinderSlots} pour un qui gêne) et au moins le niveau 1 de cet effet de champ. Il est permanent. Le rayon est ce que porte l'étape de Rayon : ${b.radiusStepRadius[0]}, ${b.radiusStepRadius[1]} ou ${b.radiusStepRadius[2]} unités de grille.</p>
<p>Un effet qui aide agit sur vos propres planètes et essaims. Un effet qui gêne agit sur les joueurs qui ne sont ni vous ni vos alliés de clan ; les corps neutres ne sont jamais touchés. Habitat, Rassemblement, Bunker et Accélérateur aident, et Siphon, Brèche, Bouclier et Interdicteur sont les effets qui gênent et leur correspondent.</p>
<table>
<thead><tr><th>Effet de champ</th><th>Demande</th><th>Dans le rayon</th></tr></thead>
<tbody>
<tr><td>Habitat</td><td>Terraformation ${b.techNeedField}</td><td>Vos planètes produisent plus</td></tr>
<tr><td>Siphon</td><td>Raffinage ${b.techNeedField}</td><td>Les planètes ennemies produisent moins</td></tr>
<tr><td>Rassemblement</td><td>Récupération ${b.techNeedField}</td><td>Les essaims que vous lancez de là attaquent plus fort</td></tr>
<tr><td>Brèche</td><td>Bombardement ${b.techNeedField}</td><td>Les garnisons ennemies défendent moins quand vous ou vos alliés de clan les attaquez</td></tr>
<tr><td>Bunker</td><td>Robustesse ${b.techNeedField}</td><td>Vos planètes défendent mieux</td></tr>
<tr><td>Bouclier</td><td>Remparts ${b.techNeedField}</td><td>Les essaims ennemis qui y atterrissent attaquent moins</td></tr>
<tr><td>Accélérateur</td><td>Navigation ${b.techNeedField}</td><td>Les essaims que vous lancez de là volent plus vite</td></tr>
<tr><td>Interdicteur</td><td>Express ${b.techNeedField}</td><td>Les essaims ennemis visant un corps de là volent plus lentement</td></tr>
</tbody>
</table>
<p>Une base donne +${b.fieldEffectPct}% par niveau de l'effet de champ, donc &times;${b.fieldEffectMax} au niveau ${b.maxTechLevel} ; un effet qui gêne divise par le même chiffre. Le niveau est celui de son propriétaire. Une base en sommeil ou neutre ne fait rien.</p>
<p>Là où les rayons de plusieurs de vos bases se chevauchent, la plus forte compte en entier et chaque base suivante ajoute ${b.fieldStackNextPct}% de la précédente : la deuxième ${b.fieldStackNextPct}% de son bonus, la troisième ${b.fieldStackThirdPct}%, et ainsi de suite. Une pile n'ajoute jamais plus de ${b.fieldStackLimit} fois sa meilleure base. Un effet qui aide et un effet qui gêne de force égale au même endroit s'annulent.</p>
<h2>La limite combinée</h2>
<p>La production, l'attaque, la défense et la vitesse des essaims prennent chacune un multiplicateur issu des technologies des sondes et des effets de champ ensemble. Ce produit est maintenu entre <b>&times;${b.techCapLo} et &times;${b.techCapHi}</b>. Le multiplicateur de garnison de la ligne Défense et les technologies des bases sont hors de cette limite.</p>
<h2>Ce que coûte un niveau</h2>
<p>Un niveau de technologie coûte <b>${b.techCostPerLevel} &times; le carré du niveau acheté</b>, en énergie, multiplié par un facteur qui dépend de la place de la technologie dans l'arbre. À &times;1, cela donne ${b.techCostLevel1} pour atteindre le niveau 1, ${b.techCostLevel2} pour le niveau 2, ${b.techCostLevel3} pour le niveau 3, ${b.techCostLevel5} pour le niveau 5, et ${b.techCostMaxLevel} pour le niveau ${b.maxTechLevel}.</p>
<table>
<thead><tr><th>Technologie</th><th>Facteur</th><th>Niveau 1</th></tr></thead>
<tbody>
<tr><td>Construction</td><td>&times;${b.techTierCost[0].mult}</td><td>${b.techTierCost[0].level1}</td></tr>
<tr><td>Conversion, Assaut, Défense, Vélocité</td><td>&times;${b.techTierCost[1].mult}</td><td>${b.techTierCost[1].level1}</td></tr>
<tr><td>Terraformation, Récupération, Robustesse, Navigation</td><td>&times;${b.techTierCost[2].mult}</td><td>${b.techTierCost[2].level1}</td></tr>
<tr><td>Raffinage, Bombardement, Remparts, Express</td><td>&times;${b.techTierCost[3].mult}</td><td>${b.techTierCost[3].level1}</td></tr>
<tr><td>Habitat, Rassemblement, Bunker, Accélérateur</td><td>&times;${b.techTierCost[4].mult}</td><td>${b.techTierCost[4].level1}</td></tr>
<tr><td>Siphon, Brèche, Bouclier, Interdicteur</td><td>&times;${b.techTierCost[5].mult}</td><td>${b.techTierCost[5].level1}</td></tr>
</tbody>
</table>
<p>Construction jusqu'au niveau ${b.techNeedStart} coûte ${b.techCostConstructionToStart} énergie au total, et en ajoutant Conversion ${b.techNeedStart}, qui ouvre la Raffinerie, on arrive à ${b.techCostRefineryPath}. Monter une technologie de facteur &times;1 jusqu'au niveau ${b.maxTechLevel} coûte ${b.techRunTotal}, et l'arbre entier ${b.techTreeTotal}, donc le fond de l'arbre est un objectif de long terme pour les joueurs qui ont déjà plusieurs effondrements derrière eux. C'est distinct du coût d'amélioration d'une <a href="/fr/wiki/planets">planète</a>, qui se paie en sondes.</p>
<h2>File de recherche</h2>
<p>Quand le <a href="/fr/wiki/command-center">Centre de commandement</a> est loué, le panneau <b>Technologie</b> peut acheter des niveaux à votre place. <b>Ajouter à la file</b>, dans les détails d'une technologie, place son prochain niveau en fin de file. Chaque entrée est un niveau, une même technologie peut être mise en file plusieurs fois, et la file contient jusqu'à <b>${b.researchQueueMax}</b> niveaux. Une technologie encore verrouillée peut être ajoutée si une entrée précédente la débloque.</p>
<p>Les entrées sont achetées strictement dans l'ordre, au prix normal du niveau. La première attend que vous ayez l'énergie nécessaire, et aucune des suivantes ne la double. Les achats ont lieu une fois par minute, quand les soleils versent leur énergie, et aussitôt quand vous modifiez la file alors que la première entrée est abordable. Les entrées peuvent être montées, descendues, retirées, ou toutes vidées d'un coup. Chaque niveau acheté par la file écrit une ligne dans le panneau Journal, sous le type Centre de commandement.</p>
<p>Tant que la location du Centre de commandement est expirée, la file est en pause et garde ses entrées ; elle reprend quand vous louez à nouveau, et la vider ne demande aucune location. Réinitialiser l'arbre technologique ou rembourser une technologie vide la file.</p>
<h2>Les modules de base dans l'arbre</h2>
<p>Les étapes des lignes de modules de base s'ouvrent dans le même arbre, sans frais, à mesure que leurs niveaux de technologie sont atteints : la première étape d'une ligne au niveau ${b.techNeedStart} de la première technologie de sa chaîne, la deuxième au niveau ${b.techNeedStep} de la seconde, la troisième au niveau ${b.techNeedThird} de la technologie des bases. <a href="/fr/wiki/bases">Bases</a> donne la liste complète. Un module ne fonctionne que tant que son propriétaire a atteint le niveau qui l'ouvre.</p>`,
      related: ["suns", "prestige", "black-holes", "cosmetics"],
    },
    {
      page: "clans",
      slug: "clans",
      nav: "Clans",
      title: "Clans et alliances" + SUFFIX,
      description:
        "Formez ou rejoignez un clan dans Swarm MMO. Ses membres sont des alliés dont vous renforcez les planètes, et leurs soleils comptent pour un effondrement.",
      heading: "Clans",
      body: `
<p>Créez un clan depuis le panneau des clans, ou acceptez l'invitation d'un autre joueur. Fonder ou rejoindre un clan exige un e-mail vérifié ; un compte invité ne suffit pas. Les membres d'un clan comptent comme des <b>alliés</b>, donc les essaims envoyés vers leurs planètes les renforcent au lieu de les attaquer. Vous ne pouvez appartenir qu'à un seul clan. Un clan compte jusqu'à <b>${b.clanMaxMembers} membres</b>, fondateur compris, et son nom peut faire jusqu'à ${b.clanNameMax} caractères ; deux clans ne peuvent pas porter le même nom, quelle que soit la casse. Les invitations ne comptent pas dans la limite, mais l'accepter échoue une fois le clan plein. Le fondateur et les chefs qu'il nomme peuvent envoyer et retirer des invitations ; seul le fondateur peut expulser des membres, changer les rôles ou dissoudre le clan, et il ne peut pas partir sans le dissoudre. Quitter un clan, expulser un membre et dissoudre un clan demandent désormais tous une confirmation préalable ; dissoudre exige en plus de cocher la case <b>Je comprends que cette action est irréversible</b>. Le chat de clan se trouve dans le panneau du clan, sous le nom du clan, et n'apparaît que lorsque vous êtes dans un clan.</p>
<p>L'énergie n'est pas mise en commun. Votre solde, vos <a href="/fr/wiki/energy-and-tech">niveaux de technologie</a> et votre prestige restent sur votre propre compte quand vous rejoignez ou quittez un clan, et rejoindre ne vous rapporte aucune énergie. Les niveaux d'un allié ne s'appliquent jamais à vous. Ce qu'un clan change, c'est où vos bases peuvent envoyer : un relais de base peut viser la base d'un allié de clan, et vos effets de champ qui gênent épargnent les planètes et essaims alliés.</p>
<p>Faire s'effondrer le <a href="/fr/wiki/black-holes">trou noir</a> d'une galaxie exige de détenir <b>${b.collapseSunControlPct} % de ses soleils</b>, et les soleils détenus par vos alliés de clan comptent pour ça. Un clan prend une galaxie bien plus vite qu'un joueur solo, et une galaxie disputée est difficile à prendre autrement.</p>
<p>Le niveau de <a href="/fr/wiki/prestige">prestige</a> accordé par un effondrement revient à chaque membre qui détient un soleil dans cette galaxie, ainsi qu'au membre qui possédait le trou noir. Un membre qui n'y détient rien n'en gagne aucun, donc il vaut mieux que chaque membre prenne un soleil à son nom plutôt que d'en laisser un seul les détenir tous.</p>
<p>Un membre du clan peut poser un <b>marqueur</b> sur n'importe quelle planète, soleil, base ou trou noir, à lui ou non : Attaquer, Défendre ou Ravitailler. Il apparaît comme un drapeau coloré portant son libellé sur ce corps, pour tous les membres du clan, à tous les niveaux de zoom, et reste ${b.clanMarkerMinutes} minutes. Un corps porte un marqueur par clan, et un nouveau le remplace. Chaque membre peut en avoir ${b.clanMarkerMax} actifs à la fois ; remplacer le sien ne compte pas. Vous retirez vos propres marqueurs, et le chef du clan peut retirer n'importe lequel. Les autres membres reçoivent une entrée de journal et une notification lorsqu'un marqueur est posé, et le panneau du clan liste les marqueurs actifs. Les joueurs extérieurs au clan ne voient rien.</p>
<p>L'automatisation de relais d'une planète peut viser n'importe quelle base, y compris celle d'un allié de clan.</p>
<p>Les clans peuvent conclure des <b>pactes de non-agression</b>, gérés dans la section <b>Pactes de non-agression</b> du panneau du clan. Le fondateur et les chefs peuvent proposer un pacte à un autre clan en saisissant son nom, accepter une offre faite à son clan, refuser ou retirer une offre, et annuler un pacte. Tant qu'un pacte est en vigueur, les membres des deux clans ne peuvent pas s'envoyer de sondes sur leurs planètes, soleils, bases, météorites ou trous noirs, ni pour attaquer ni pour renforcer. La carte refuse cet envoi avec un avis, et les relais visant un corps du partenaire sont supprimés. Un essaim qui arrive sur un corps tenu par un partenaire de pacte, parce que la cible a changé de mains pendant le vol, est perdu, et les deux joueurs reçoivent une entrée de journal. Un pacte ne peut être ni proposé ni accepté tant que l'un des clans a un essaim en route vers un corps de l'autre. Cela inclut les essaims venant d'anciens membres encore liés par le pacte ou allant vers eux : un nouveau pacte ne détruit donc jamais un essaim déjà en vol. Le centre de commandement ignore aussi ces cibles. Les propositions ne sont journalisées que pour le clan qui les reçoit.</p>
<p>Chacun des deux clans peut annuler un pacte à tout moment, mais il continue de lier les deux clans pendant ${b.clanNapNoticeHours} heures après l'annulation. Pendant ce délai, chaque clan peut proposer de le renouveler et l'autre peut accepter, ce qui le rétablit. Rejoindre un clan vous place immédiatement sous ses pactes. Vous ne pouvez pas le rejoindre tant qu'un essaim vole, dans un sens ou dans l'autre, entre vous et une personne couverte par ces pactes, y compris les pactes en cours d'annulation et les anciens membres encore liés après leur départ. Les autres attaques ne comptent pas, et l'invitation reste valable après un refus. Un joueur qui quitte un clan, en est exclu ou dont le clan est dissous reste lié par ses pactes, dans les deux sens, pendant ${b.clanNapNoticeHours} heures, ou jusqu'à la fin du pacte si elle arrive plus tôt. Rejoindre à nouveau le clan n'efface pas cette obligation. Un pacte ne fait pas des clans des alliés : les effets de champ, le contrôle des soleils lors d'un effondrement et les Portes de distorsion restent inchangés, seuls l'attaque et le renfort sont bloqués. Si un clan est dissous, l'autre clan reçoit aussitôt une entrée dans le journal.</p>`,
      related: ["black-holes", "prestige", "strategy", "energy-and-tech", "notifications"],
    },
    {
      page: "strategy",
      slug: "strategy",
      nav: "Stratégie et cartes",
      title: "Sélection multiple et lecture de la carte" + SUFFIX,
      description:
        "Commandez plusieurs planètes avec la sélection multiple et lisez les couleurs, lignes et compteurs de la carte pour repérer les menaces dans Swarm MMO.",
      heading: "Stratégie et cartes",
      body: `
<h2>Sélection multiple</h2>
<p>Vous pouvez commander plusieurs de vos planètes à la fois. Il y a deux façons de constituer une sélection :</p>
<ul>
<li>Cliquez sur une de vos planètes, soleils, trous noirs ou bases et choisissez <b>Sélectionner</b>, puis répétez sur d'autres.</li>
<li>Activez <b>Sélection</b> dans le coin inférieur droit (ou appuyez sur <b>B</b>) et faites glisser sur vos planètes. Une barre indique « Faites glisser sur vos planètes pour les sélectionner » ; un cadre remplace la sélection, et l'interrupteur <b>Ajouter à la sélection</b> de la barre, ou Maj sur un clavier, l'étend à la place. <b>Terminé</b> ou le bouton Sélection désactive le mode. <b>Ctrl-glisser</b> dessine un cadre sans activer le mode. Un cadre privilégie d'abord vos planètes ; s'il n'en contient aucune, il privilégie vos soleils, ou vos trous noirs s'il n'en contient aucun non plus. Il ne sélectionne jamais de bases.</li>
</ul>
<p>L'affichage en bas de la carte indique combien de corps sont sélectionnés, et <b>Effacer</b> vide la sélection ; double-cliquer sur un espace vide ou appuyer sur <b>Échap</b> fait la même chose. Tant qu'une sélection est active, survoler un corps trace une ligne vers lui depuis chaque source sélectionnée, avec ce qui arriverait et le temps que ça prendrait.</p>
<p>Cliquez sur une planète ou sur un soleil pour l'attaquer depuis <b>toutes</b> les planètes ou soleils sélectionnés à la fois. Le pourcentage choisi est envoyé depuis chacun. Appuyez sur <b>Répéter</b> sur le cadran pour régler à la place l'<b>automatisation d'attaque</b> pour tout le groupe. Avec des bases sélectionnées, cliquez sur un soleil, un trou noir ou un portail ami pour ouvrir le cadran d'envoi pour elles. La sélection reste active après l'envoi, donc vous pouvez choisir la cible suivante et attaquer à nouveau tout de suite. Un envoi de moins de ${b.attackThresholdMin} sondes depuis une planète, de moins de ${b.thresholdMin} supersondes depuis un soleil vers un trou noir ou de moins de ${b.sunSmallSendThreshold} vers un autre soleil est un petit essaim. Chaque petit essaim que vous envoyez, depuis le cadran, depuis plusieurs corps à la fois ou depuis le Centre de commandement, consomme un point d'une réserve de ${b.smallSwarmAllowance}, qui se recharge de ${b.smallSwarmRegenPerSec} par seconde. Une fois épuisée, les petits essaims restants restent où ils sont et le reste de l'envoi part. Les essaims plus grands et le fait de rejoindre un essaim déjà en vol ne l'utilisent jamais. L'épuiser ne met pas à lui seul votre compte en pause, mais envoyer encore et encore pendant que de petits essaims sont retenus, si. Chaque seconde contenant un envoi manuel retenu (le Centre de commandement ne compte pas) consomme un point d'une seconde réserve de ${b.heldSendBurst}, qui se recharge d'un point toutes les ${b.heldSendRegenSec} secondes. Plusieurs envois dans la même seconde comptent une fois : attendre quelques secondes entre des envois retenus ne provoque donc jamais de pause.</p>
<p>Les boutons de l'affichage agissent sur toute la sélection. Pour les planètes : <b>Améliorer</b> augmente le niveau de chacune de celles qui peuvent se le permettre, et <b>Auto-amélioration</b> bascule l'auto-amélioration. <b>SansAuto</b> supprime les automatisations d'attaque des planètes sélectionnées ou les relais des soleils sélectionnés. Un seul type est sélectionné à la fois : sélectionner une planète, un soleil ou un trou noir efface la sélection des deux autres.</p>
<h2>Niveaux de zoom</h2>
<p>Dézoomer réduit le détail en trois étapes. D'abord, chaque corps se réduit à un repère qui garde sa forme : un point pour une planète, un losange pour un soleil, un hexagone pour une base, un petit triangle pour une météorite, un disque noir cerclé de couleur pour un trou noir. Vos planètes inactives sont dessinées creuses. Plus loin, seuls les soleils, trous noirs et météorites sont dessinés, si bien qu'une galaxie se lit comme un amas de points. Encore plus loin, une galaxie devient un simple disque dans la couleur du propriétaire de son trou noir, gris si celui-ci est encore neutre. Une galaxie effondrée laisse une zone de grille vide. Le compte à rebours du trou noir passe au centre du disque. Une flèche pointe d'une galaxie vers une autre, ou d'une galaxie vers une base hors de toute galaxie, tant qu'un essaim est en vol entre elles. Elle est de la couleur de l'expéditeur et en couches comme les lignes d'essaim ci-dessous : les attaques contre vous ou votre clan sont les plus marquées, les combats entre d'autres joueurs discrets. Deux joueurs qui envoient sur le même trajet obtiennent chacun une flèche. Si des essaims volent dans les deux sens, il y a deux flèches côte à côte, une par sens. Elle ne montre ni ce que les essaims transportent ni leur nombre, et elle apparaît et disparaît peu après leur départ ou leur arrivée.</p>
<h2>Tenir une galaxie</h2>
<p>Une galaxie que vous comptez garder a besoin d'une garnison sur son trou noir à partir du jour ${b.instabilityDays}, la même réserve qu'exige un effondrement récompensé (voir <a href="/fr/wiki/black-holes">Trous noirs</a>).</p>
<p>Il y a toujours au moins une galaxie avec de la place que vous pouvez atteindre depuis l'extérieur, donc un joueur établi n'a jamais à attendre qu'une frontière s'ouvre pour avoir une cible (voir <a href="/fr/wiki/attacking">Attaque et capture</a>).</p>
<h2>Carte</h2>
<p>Il n'y a qu'une seule carte. Les corps sont teintés dans la couleur de leur propriétaire. L'option <b>Colorer la carte par relation</b> du panneau <b>Compte</b>, à côté de <b>Vision des couleurs</b>, les recolore selon la relation : bleu pour vous, vert pour votre clan, rouge pour tous les autres. Elle s'applique à tous les niveaux de zoom. <b>Vision des couleurs</b> remplace ces couleurs par une palette pour le daltonisme rouge-vert ou bleu-jaune, ou par un contraste élevé.</p>
<p>Dézoomé, les lignes d'essaim sont tracées sauf si <b>Lignes</b> est sur <b>Masquées</b>, en couches selon l'importance qu'elles ont pour vous : les attaques contre vous ou votre clan sont les plus marquées et se terminent par une pointe de flèche, puis vos propres attaques avec une pointe de flèche, puis votre approvisionnement, puis les automatisations (pâles, avec une flèche de direction au milieu, seulement quand <b>Lignes</b> les affiche) et les combats entre d'autres joueurs en traits très fins.</p>
<p>Deux boutons du coin inférieur droit apparaissent quand ils ont quelque chose à montrer. <b>Attaques</b>, avec un nombre, déplace la caméra vers le prochain corps à vous ou à votre clan qui est attaqué, le plus proche dans le temps d'abord ; le survol indique quand tombe la première attaque. <b>Inactives</b>, avec un nombre, la déplace vers la prochaine de vos planètes sans rien à faire. Chaque clic passe au suivant de la liste, et un bouton disparaît à zéro.</p>
<p>Le bouton <b>Lignes</b> du coin inférieur droit, présent à tous les niveaux de zoom, fait défiler <b>Lignes</b>, <b>Essaims</b> et <b>Masquées</b>. <b>Essaims</b> masque les lignes d'automatisation (attaques permanentes et relais de soleil) mais garde celles des essaims en vol. <b>Masquées</b> supprime toutes les lignes, y compris celles des attaques contre vous ; sinon, un essaim en vol n'apparaît que comme ses points mobiles et son nombre de sondes. Les anneaux de compte à rebours des corps attaqués restent dans tous les modes. Le choix est conservé dans votre navigateur.</p>
<h2>Panneau de focus</h2>
<p>Focus, sous Empire dans la navigation, ouvre un panneau au lieu de déplacer directement la caméra. <b>Focus rapide</b> fait ce que le bouton faisait jusque-là : centrer la caméra sur votre plus grande possession, en donnant le plus de poids à un trou noir, puis à un soleil ou une base (qui contiennent tous deux des supersondes), puis à une planète ou une météorite, et sinon celle qui a le plus de sondes.</p>
<p>Vos propres attaques sortantes sont tracées dans votre couleur, et non en rouge.</p>
<p>En dessous, des onglets listent chaque planète, soleil, trou noir et base que vous possédez, chaque météorite que vous tenez, ainsi que chaque déplacement de sondes auquel vous participez : attaques et renforts que vous avez envoyés, sondes en mouvement entre vos propres planètes, et soutien ou attaques arrivant de quelqu'un d'autre. Cliquer sur un corps centre la caméra dessus ; cliquer sur un déplacement centre la caméra sur les sondes, à leur position actuelle, où qu'elles se trouvent sur le trajet.</p>
<p>Chaque onglet de corps peut être filtré par id ou par nom, par plage de niveau (planètes et bases), par un nombre minimum de sondes, par galaxie dès que vous détenez des corps dans plus d'une, et par automatisation : auto-amélioration ou attaque automatique pour une planète, relais pour un soleil. <b>Effacer les filtres</b> réinitialise tout ça. Les en-têtes de colonne, id, niveau, sondes et distance depuis le centre de la vue, trient la liste, et cliquer à nouveau sur celui qui la trie déjà en inverse l'ordre ; une ligne au-dessus de la liste indique combien de corps correspondent, par exemple « 12 sur 40 planètes ». Le filtre et le tri restent en place la prochaine fois que vous ouvrez le panneau. Chaque ligne a une case <b>Sélectionner</b> qui ajoute ce corps à votre sélection multiple ; sélectionner un type abandonne une sélection d'un autre type. La case de la ligne d'en-tête sélectionne tous les corps qui correspondent aux filtres actuels, sur toutes les pages, et un nouvel appui les désélectionne tous ; si seuls certains sont sélectionnés, elle affiche une marque partielle.</p>
<p>Chaque ligne de planète, de soleil, de trou noir et de base a une étoile à gauche de son id. Un appui épingle le corps, un second retire l'étoile, et <b>Épinglés seulement</b> dans les filtres ne garde que les corps épinglés. Les étoiles sont enregistrées sur votre compte et vous seul les voyez. Les météorites ne peuvent pas être épinglées.</p>`,
      related: ["controls", "automation", "attacking"],
    },
    {
      page: "automation",
      slug: "automation",
      nav: "Automatisation",
      title: "Automatisation : attaques, améliorations" + SUFFIX,
      description:
        "Ce que Swarm MMO automatise : attaques, renforts vers les soleils et les bases et améliorations de planètes. Tout tourne sur le serveur, même jeu fermé.",
      heading: "Automatisation",
      body: `
<p>Les automatisations tournent sur le serveur, donc elles continuent de fonctionner même quand le jeu est fermé.</p>
<p>Une requête <a href="/fr/wiki/command-center">Centre de commandement</a> enregistrée peut aussi s'exécuter seule selon un planning ou sur un événement.</p>
<h2>Automatisation d'attaque</h2>
<p>Une planète continue d'envoyer son stock vers une cible chaque fois qu'il atteint un seuil que vous choisissez, entre <b>${b.thresholdMin} et ${b.thresholdMax} sondes</b>. Le seuil minimum que vous pouvez régler augmente avec le niveau de la planète elle-même, jusqu'à <b>${b.thresholdMinAtMaxLevel}</b> au niveau ${b.maxPlanetLevel}. Réglez-la en maintenant ESPACE pendant le glissement, ou depuis le menu radial : appuyez sur <b>Répéter</b> et le bouton d'envoi du cadran devient <b>Définir</b>. Faites glisser l'anneau pour viser le seuil, puis appuyez sur Définir pour l'appliquer, y compris le seuil sur lequel le cadran s'ouvre par défaut.</p>
<p>Pointée vers un soleil, les sondes se convertissent en supersondes à l'arrivée comme n'importe quel envoi. Pointée au-delà d'une frontière de galaxie, le relais paie le péage à chaque déclenchement, ce qui relève son plancher jusqu'à <b>${b.thresholdMinFirstDayOpen}</b> juste après l'ouverture de la frontière.</p>
<p>Une <a href="/fr/wiki/meteorites">météorite</a> ne peut pas être la cible d'une automatisation, puisqu'elle expire en moins d'une heure.</p>
<p>Une <a href="/fr/wiki/bases">base</a> est une cible de relais valide, y compris celle d'un allié : c'est ainsi que vous la maintenez ravitaillée.</p>
<p>Désactiver une automatisation demande une confirmation, que ce soit depuis le bouton <b>Répéter</b> du cadran sur une cible qui en a déjà une, ou depuis le <b>SansAuto</b> de la barre de sélection.</p>
<h2>Automatisation solaire</h2>
<p>Un soleil transfère sa garnison dès qu'elle atteint un seuil que vous choisissez, vers un autre soleil ou vers un trou noir. Pointé vers un soleil, le cadran va de <b>${b.sunRelayThresholdMin} à ${b.thresholdMax} supersondes</b>. Au bas du cadran, le soleil transfère dès qu'il en a, ce qui permet de garder des renforts en mouvement vers un front ; plus haut, il accumule la garnison et l'envoie d'un seul coup. Pointé vers un trou noir, le cadran part plutôt de ${b.thresholdMin}, car les supersondes se convertissent en mégasondes à l'arrivée.</p>
<p>Maintenir ESPACE en faisant glisser d'un soleil vers un autre soleil règle le seuil le plus bas qu'il puisse prendre. Utilisez le <b>Répéter</b> et le <b>Définir</b> du cadran pour en choisir un plus élevé.</p>
<p>Un relais ne peut pas se déclencher à nouveau moins de <b>${b.automationMinFireIntervalSeconds} secondes</b> après son dernier déclenchement. Effacer un relais puis le redéfinir ne remet pas l'attente à zéro : un relais qui s'est déclenché il y a moins longtemps attend quand même le reste.</p>
<h2>Automatisation de base</h2>
<p>Toute base ravitaillée peut transmettre sa garnison vers une de vos bases ou vers celle d'un allié de clan dès qu'elle atteint un seuil que vous choisissez. Aucun Chantier naval n'est nécessaire. Faites glisser depuis la base jusqu'à la base cible et appuyez sur <b>Répéter</b> sur le cadran d'envoi, puis sur <b>Définir</b>. Express s'applique à ces essaims, et le relais est effacé quand la base est capturée ou donnée. Un relais de base ne peut viser ni un soleil ni un trou noir.</p>
<h2>Automatisation d'amélioration</h2>
<p>Une planète s'améliore d'elle-même dès qu'elle a assez de sondes, donc votre empire continue de grandir en votre absence. Elle ne peut pas être réglée sur une météorite, qui ne peut jamais être améliorée. Une planète en Auto-amélioration peut être complétée jusqu'à son prochain niveau en un seul glissement en maintenant <b>C</b>, et l'amélioration se déclenche à l'arrivée plutôt que d'attendre que la planète produise le reste.</p>
<p>L'envoi de défense (<b>G</b>) n'envoie rien vers une planète en Auto-amélioration ou dont part un relais, car l'un comme l'autre dépense les sondes avant qu'elles puissent défendre. Désactivez-le d'abord.</p>
<p>L'Auto-amélioration se désactive d'elle-même dès qu'une planète atteint le niveau ${b.maxPlanetLevel} : il n'y a plus rien à acheter.</p>
<p>Une automatisation est supprimée quand un corps est conquis. Le nouveau propriétaire règle la sienne.</p>
<p>Un relais visant un corps d'un partenaire de pacte est supprimé la prochaine fois qu'il devrait se déclencher (voir <a href="/fr/wiki/clans">Clans</a>). Aucun relais ne peut viser le corps d'un partenaire de pacte.</p>
<p>Un modérateur peut réinitialiser toutes les automatisations d'un joueur (voir <a href="/fr/wiki/moderation">Modération</a>).</p>
<h2>File de recherche</h2>
<p>Avec le <a href="/fr/wiki/command-center">Centre de commandement</a> loué, les niveaux de technologie peuvent aussi être automatisés : une file de jusqu'à <b>${b.researchQueueMax}</b> niveaux est achetée dans l'ordre sur le serveur, que le jeu soit ouvert ou non. Voir <a href="/fr/wiki/energy-and-tech">Énergie et arbre technologique</a>.</p>
<h2>Les rafales d'actions sont limitées</h2>
<p>Le serveur limite le nombre d'actions qu'un compte peut déclencher en rafale. Jouer normalement n'atteint jamais la limite ; le trafic scripté, si. Une fois déclenchée, les actions sont refusées pendant quelques secondes, avec un compte à rebours en bas de la carte. Épuiser la réserve des envois retenus met toutes les actions en pause selon une échelle propre : ${b.heldSendLockout1Secs} secondes, ${b.heldSendLockout2Minutes} minutes, ${b.heldSendLockout3Hours} heure, puis ${b.heldSendLockout4Hours} heures pour chacune de plus. Si cela arrive ${b.heldSendReportTrips} fois en ${b.heldSendDecayHours} heures, le compte est signalé automatiquement aux modérateurs et doit repasser la vérification du navigateur.</p>
<p>Sélectionner un groupe et agir dessus compte comme une seule action, pas une par corps, donc sélectionner cent planètes en mode Sélection coûte la même chose qu'un simple clic. Les automatisations ne coûtent rien du tout.</p>
<h2>Vérification du navigateur</h2>
<p>Créer un compte et agir dans le jeu demandent tous deux une vérification récente qu'un navigateur en est à l'origine. La vérification s'exécute en arrière-plan et vous ne la verrez normalement jamais.</p>
<p>De temps en temps, elle demande un clic. Un encadré apparaît au centre de l'écran ; confirmez-le et la partie reprend où elle en était.</p>
<p>Les automatisations et la production ne sont jamais vérifiées. Elles tournent sur le serveur, donc une planète continue de s'améliorer elle-même et un relais continue de se déclencher en votre absence, quelle que soit l'ancienneté de votre dernière vérification.</p>
<p>Si un bloqueur de scripts empêche la vérification d'aboutir, vos actions sont refusées. Autorisez challenges.cloudflare.com et rechargez la page.</p>`,
      related: ["planets", "strategy", "controls", "meteorites"],
    },
    {
      page: "controls",
      slug: "controls",
      nav: "Contrôles",
      title: "Contrôles, raccourcis clavier et tactile" + SUFFIX,
      description:
        "Contrôles de Swarm MMO : glissez pour envoyer, 1-9 pour un envoi rapide, C pour envoyer juste assez, G pour défendre, B pour le mode Sélection, gestes tactiles.",
      heading: "Contrôles et raccourcis",
      body: `
<p>Appuyez sur <b>?</b> en dehors d'un champ de texte, pour ouvrir cette même liste dans le jeu, intitulée <b>Clavier et souris</b> ; c'est aussi l'onglet Clavier du panneau <b>Aide</b> du jeu. La carte d'astuces y renvoie aussi.</p>
<h2>Navigation et Aide</h2>
<p>Une barre de ressources en haut à gauche indique vos crédits, les sondes sur toutes vos planètes avec les <b>+N/min</b> qu'elles produisent, et le nombre de vos planètes. La navigation compte cinq entrées : <b>Empire</b> (Focus, plus Centre de commandement et Technologie une fois le tutoriel terminé), <b>Journal</b>, <b>Social</b> (Chat, plus Clan une fois le tutoriel terminé), <b>Rangs</b> et <b>Aide</b>. Compte, et Personnaliser après le tutoriel, se trouvent derrière votre avatar. Un panneau montre les autres membres de son groupe sous forme d'onglets en haut.</p>
<p>Sur un téléphone tenu à la verticale, les ressources et le prochain objectif sont en haut et la navigation est une barre en bas ; les panneaux s'ouvrent en feuille depuis le bas. Tirer la poignée ou l'en-tête vers le haut l'agrandit à toute la hauteur, la tirer vers le bas la ramène à la hauteur normale, et plus bas encore la ferme. Toucher la poignée bascule la pleine hauteur. Sur un téléphone tenu à l'horizontale, la navigation est un rail le long du bord droit. Sur tablette ou ordinateur, tout tient sur une seule ligne en haut, et les panneaux s'ouvrent dans une colonne à droite.</p>
<p><b>Aide</b> ouvre un panneau du jeu avec les onglets Bases, Tactile et Clavier, un bouton <b>Revoir la visite</b> et un lien <b>Guide complet</b> qui ouvre ce wiki.</p>
<h2>Souris et clavier</h2>
<table>
<thead><tr><th>Entrée</th><th>Action</th></tr></thead>
<tbody>
<tr><td>Glisser une planète</td><td>Relâchez sur une cible pour ouvrir le <a href="/fr/wiki/attacking">cadran d'envoi</a> sur elle. Rien n'est envoyé avant Envoyer ou Entrée</td></tr>
<tr><td>Cadran d'envoi</td><td>Faire glisser sur l'anneau ne fait que viser ; le cadran s'ouvre sur l'envoi qui conquiert la cible, et se cale sur 25%, 50%, 75%, 100%, et depuis une seule planète, sur l'envoi qui <a href="/fr/wiki/attacking">la conquiert</a>, ou sur une planète qui vous appartient, sur l'envoi pour son prochain niveau. Relâcher hors de l'anneau remet la visée où elle était</td></tr>
<tr><td>Glisser planète &rarr; soleil</td><td>Attaquer un soleil (${b.superProbeCost} sondes = 1 supersonde)</td></tr>
<tr><td>Glisser planète &rarr; case vide</td><td>Ériger une <a href="/fr/wiki/bases">base</a></td></tr>
<tr><td>Glisser base avec Chantier naval &rarr; soleil ou trou noir</td><td>Ouvre le cadran d'envoi, comme depuis un soleil</td></tr>
<tr><td>Glisser base &rarr; base amie</td><td>Ouvre le cadran d'envoi ; son bouton <b>Répéter</b> règle un relais de base. Aucun Chantier naval nécessaire</td></tr>
<tr><td>Sélectionner une base, cliquer sur un soleil, un trou noir ou une base amie</td><td>Ouvre le cadran d'envoi sans glisser</td></tr>
<tr><td>Glisser dans le panneau Technologie</td><td>Déplace l'<a href="/fr/wiki/energy-and-tech">arbre technologique</a></td></tr>
<tr><td>Ctrl + molette ou les boutons de zoom du panneau Technologie</td><td>Zoome l'arbre technologique ; <b>Ajuster</b> l'affiche en entier</td></tr>
<tr><td>Maintenir 1-9 + glisser</td><td>Envoi rapide de 10% à 90%</td></tr>
<tr><td>Maintenir 0 + glisser</td><td>Envoi rapide de 100%</td></tr>
<tr><td>Maintenir C + glisser</td><td>Envoyer juste assez pour <a href="/fr/wiki/attacking">prendre la cible</a>, ou sur une planète qui vous appartient, juste assez pour son prochain niveau, sans ouvrir le cadran</td></tr>
<tr><td>Maintenir G + glisser</td><td>Sur une planète qui vous appartient et qui est attaquée : envoyer juste ce qu'il faut pour la tenir contre tous les essaims hostiles en route, sans ouvrir le cadran</td></tr>
<tr><td>Maintenir ESPACE + glisser</td><td>Régler l'automatisation d'attaque</td></tr>
<tr><td>Sur le cadran : 1-9, 0</td><td>Envoyer 10% à 90%, ou tout</td></tr>
<tr><td>Sur le cadran : C</td><td>Envoyer juste assez pour <a href="/fr/wiki/attacking">prendre la cible</a>, ou sur une planète qui vous appartient, juste assez pour son prochain niveau</td></tr>
<tr><td>Sur le cadran : G</td><td>Envoyer juste ce qu'il faut pour tenir votre planète contre les essaims en route</td></tr>
<tr><td>Sur le cadran : Entrée</td><td>Envoyer la quantité réglée sur le cadran</td></tr>
<tr><td>Sur le cadran : bouton Envoyer</td><td>Lance la quantité visée</td></tr>
<tr><td>Sur le cadran : bouton Répéter</td><td>Bascule le cadran vers le réglage de l'automatisation d'attaque ; son bouton d'envoi devient <b>Définir</b></td></tr>
<tr><td>Sur le cadran : bouton Annuler</td><td>Ferme le cadran sans rien envoyer</td></tr>
<tr><td>Sur le cadran : bouton Définir</td><td>Applique le seuil visé comme automatisation, y compris le seuil sur lequel le cadran s'est ouvert</td></tr>
<tr><td>Sur le cadran : flèches</td><td>Déplace la visée de 1% (un pas plus grand pendant le réglage d'un seuil d'automatisation)</td></tr>
<tr><td>Sur le cadran : Page préc. / Page suiv.</td><td>Déplace la visée de 10%</td></tr>
<tr><td>Sur le cadran : Origine / Fin</td><td>Déplace la visée à 0% ou 100%</td></tr>
<tr><td>Cadran d'envoi : Sauter via</td><td>En lançant depuis votre propre <a href="/fr/wiki/bases">Portail de saut</a>, choisit par quel portail ami ravitaillé l'essaim saute ; il part du portail le plus proche de la cible</td></tr>
<tr><td>Cliquer sur sa propre planète</td><td>Menu de planète (améliorer / auto-amélioration / émote / nommer / sélectionner), ou la cible d'un envoi groupé si une sélection est active</td></tr>
<tr><td>Cliquer sur sa propre base</td><td>Menu de base (construire / améliorer / émote / nommer / sélectionner / abandonner)</td></tr>
<tr><td>Cliquer sur un corps qui n'est pas à vous, en tant que membre du clan</td><td>Petit anneau avec <b>Marquer</b> et <b>Propriétaire</b>. Propriétaire ouvre la carte du joueur propriétaire</td></tr>
<tr><td>Marquer (dans l'anneau d'un corps)</td><td>Ouvre le sélecteur de marqueur : <b>Attaque</b>, <b>Défense</b> ou <b>Ravitaillement</b>, et <b>Effacer</b> là où un marqueur à vous est posé (le chef du clan peut retirer n'importe lequel du clan)</td></tr>
<tr><td>Sélectionner dans le menu</td><td>Ajouter la planète, le soleil ou le trou noir à la sélection</td></tr>
<tr><td>Bouton Lignes</td><td>Fait défiler Lignes (toutes), Essaims (lignes d'automatisation masquées) et Masquées (aucune ligne)</td></tr>
<tr><td>Bouton Sélection, ou B</td><td>Mode Sélection : glisser sur vos planètes pour les sélectionner. Les deux l'activent et le désactivent ; l'interrupteur <b>Ajouter à la sélection</b> de la barre garde la sélection en cours</td></tr>
<tr><td>Maj + glisser un cadre</td><td>Ajouter le cadre à la sélection au lieu de la remplacer</td></tr>
<tr><td>Ctrl / Cmd + glisser</td><td>Sélectionner sans activer le mode</td></tr>
<tr><td>Glisser un soleil</td><td>Lancer un essaim solaire</td></tr>
<tr><td>Glisser soleil &rarr; trou noir</td><td>Attaquer un trou noir (${b.megaProbeCost} supersondes = 1 mégasonde)</td></tr>
<tr><td>Cliquer sur son propre soleil</td><td>Menu de soleil (émote / nommer / sélectionner), ou la cible d'un envoi groupé si une sélection est active</td></tr>
<tr><td>Cliquer sur son propre trou noir</td><td>Menu de trou noir (sélectionner, émote, nommer, ou effondrer à ${b.collapseThreshold} mégasondes avec ${b.collapseSunControlPct} % des soleils de la galaxie tenus par vous ou un allié)</td></tr>
<tr><td>Cliquer sur le trou noir d'un autre joueur</td><td>Affiche ses conditions d'effondrement ; seul le propriétaire peut le faire s'effondrer</td></tr>
<tr><td>Cliquer sur sa propre météorite</td><td>Cadran d'émotes</td></tr>
<tr><td>Échap</td><td>Ferme ce qui est ouvert (dialogue, panneau ou menu) ; puis efface la sélection ; puis désactive le mode Sélection ; puis désactive le mode curseur de carte</td></tr>
<tr><td>Double-clic sur un espace vide</td><td>Efface la sélection</td></tr>
<tr><td>WASD, ou les flèches en dehors du mode curseur de carte</td><td>Déplacer la caméra</td></tr>
<tr><td>Molette / + / -</td><td>Zoomer / dézoomer</td></tr>
<tr><td>Glisser un espace vide</td><td>Déplacer la caméra</td></tr>
<tr><td>Bord de l'écran</td><td>Déplacer la caméra en glissant un essaim</td></tr>
<tr><td>Bouton Focus</td><td>Ouvre le <a href="/fr/wiki/strategy">panneau de focus</a> : saut rapide vers votre plus grande possession, ou parcourez et sautez vers n'importe laquelle de vos planètes, soleils, trous noirs, bases, météorites et déplacements de sondes en cours</td></tr>
<tr><td>F (en dehors d'un champ de texte)</td><td>Ouvre ou ferme le <a href="/fr/wiki/strategy">panneau de focus</a></td></tr>
<tr><td>Bouton Enregistrer, ou V (en dehors d'un champ de texte)</td><td>Ouvre le panneau d'enregistrement</td></tr>
</tbody>
</table>

<p>Les grands nombres sur la carte et dans les listes du <a href="/fr/wiki/strategy">panneau de focus</a> et du <a href="/fr/wiki/command-center">centre de commandement</a> sont abrégés, par exemple 12,4 k ou 3,1 M. Les nombres plus petits s'affichent en entier, de même que dans les menus qu'ouvre un clic sur un corps, cadran d'envoi compris.</p>
<h2>Tactile</h2>
<p>Toutes les actions sont accessibles au doigt. Les touches modificatrices ne le sont pas, donc
le cadran d'envoi reprend ce qu'elles font : faites glisser depuis votre planète jusqu'à la cible
et relâchez, et le cadran s'ouvre sur la cible, déjà réglé sur le nombre qui la conquiert, avec les boutons <b>Annuler</b>, <b>Répéter</b> et <b>Envoyer</b>. Faire glisser sur l'anneau ne fait que
viser ; appuyez sur <b>Envoyer</b> pour le lancer. Sur téléphone, la barre qui indique le résultat est fixée en bas de l'écran. Un glissement qui part d'une planète qui n'est pas la vôtre, avant votre premier envoi, affiche « Un envoi part d'une de vos planètes, celle marquée Vous ».</p>
<table>
<thead><tr><th>Geste</th><th>Action</th></tr></thead>
<tbody>
<tr><td>Toucher un corps</td><td>Le vôtre : son menu. Celui de quelqu'un d'autre : la fiche de son propriétaire, ou, pour un membre du clan, un anneau avec <b>Marquer</b> et <b>Propriétaire</b></td></tr>
<tr><td>Toucher un de vos corps, avec une sélection du même genre active</td><td>L'ajoute à la sélection, ou l'en retire s'il y est déjà (ce que fait Ctrl-clic à la souris)</td></tr>
<tr><td>Toucher autre chose, avec une sélection active</td><td>Envoie la sélection à cet endroit</td></tr>
<tr><td>Toucher votre propre planète ou soleil, trop dézoomé pour lancer depuis lui</td><td>Zoome dessus pour permettre le lancement (un clic de souris fait la même chose)</td></tr>
<tr><td>Maintenir un doigt sur un corps, environ une demi-seconde</td><td>Ouvre son menu si c'est le vôtre, ou la fiche de son propriétaire sinon, même avec une sélection active. Le menu de votre propre planète ou soleil a alors un bouton <b>Renforcer</b> qui lui envoie la sélection</td></tr>
<tr><td>Glisser depuis votre propre planète, soleil ou base</td><td>Lance un essaim ; relâchez sur la cible pour ouvrir le cadran d'envoi, ou relâchez un glissement de planète sur une case vide pour <a href="/fr/wiki/bases">ériger une base</a>. Ne fonctionne qu'assez zoomé ; dézoomé, le même glissement déplace la carte à la place, avec un avis pour zoomer</td></tr>
<tr><td>Toucher votre propre planète, choisir <b>Envoyer</b>, puis toucher une cible</td><td>Envoie depuis cette planète sans glisser. La cible peut être une planète ennemie ou neutre, un soleil ou une autre de vos planètes, et la toucher ouvre le cadran d'envoi. Toucher de nouveau la planète d'origine, ou toucher deux fois l'espace vide, annule</td></tr>
<tr><td>Relâcher un glissement juste à côté d'un corps</td><td>Compte comme relâché dessus. Un glissement relâché nettement sur l'espace vide propose toujours d'<a href="/fr/wiki/bases">ériger une base</a>. Le glissement doit toujours partir de votre planète</td></tr>
<tr><td>Annuler un glissement</td><td>Relâchez-le sur le corps d'où il est parti ; sur le cadran, faites-le glisser hors de l'anneau, ou appuyez sur <b>Annuler</b></td></tr>
<tr><td>Glisser un espace vide</td><td>Déplacer la caméra</td></tr>
<tr><td>Double appui sur un espace vide</td><td>Efface la sélection et annule un <b>Envoyer</b> en attente</td></tr>
<tr><td>Pincer</td><td>Zoomer, ancré entre les doigts. Le doigt laissé sur l'écran ensuite continue de déplacer la caméra. Les corps sont plus faciles à toucher plus vous êtes dézoomé. Dans le panneau Technologie, glisser déplace l'<a href="/fr/wiki/energy-and-tech">arbre technologique</a> et pincer le zoome</td></tr>
<tr><td>Glisser depuis votre propre base sur une base amie</td><td>Ouvre le cadran d'envoi ; <b>Répéter</b> règle un relais de base</td></tr>
<tr><td>Marque <b>la conquiert</b> / <b>la fait monter</b> du cadran</td><td>Vise l'envoi sur exactement ce qu'il faut pour prendre la cible, ou sur une planète qui vous appartient, exactement ce qu'il faut pour son prochain niveau (ce que fait maintenir C) ; appuyez sur <b>Envoyer</b> pour le lancer</td></tr>
<tr><td>Bouton <b>Répéter</b> du cadran</td><td>Bascule le cadran vers le réglage de l'automatisation d'attaque ; son bouton d'envoi devient <b>Définir</b> (ce que fait maintenir ESPACE). Un Répéter grisé, sur le cadran ou dans le <b>SansAuto</b> de la barre de sélection, en explique la raison une fois touché</td></tr>
<tr><td>Bouton Sélection</td><td>Toucher pour activer ou désactiver le mode Sélection. L'interrupteur <b>Ajouter à la sélection</b> de sa barre est le rôle de Maj sur un clavier</td></tr>
</tbody>
</table>
<p>Pendant que vous faites glisser un lancement, l'affichage se dessine au-dessus de votre doigt
plutôt qu'en dessous, et la carte défile si le glissement approche du bord de l'écran, sauf
au-dessus des boutons de carte. Sur Android, une courte vibration marque
le début d'un glissement, l'arrivée d'une cible valide sous votre doigt, le verrouillage du
cadran sur une marque, et un envoi.</p>

<h2>Enregistrer des clips</h2>
<p>Le bouton <b>Enregistrer</b> parmi les boutons d'outils de la carte, ou <b>V</b> en dehors d'un champ de texte, ouvre le panneau d'enregistrement. Vous y choisissez le cadre (portrait 9:16, paysage 16:9 ou carré), la durée (15, 30 ou 60 secondes), un mode de caméra et si les <b>Sous-titres</b> sont activés. <b>Enregistrer</b> lance le clip et ferme le panneau. Pendant l'enregistrement, tout ce qui est hors du cadre est assombri, et une pastille en haut indique le temps écoulé avec un bouton <b>Arrêter</b>. Le clip s'arrête de lui-même à la durée choisie et le panneau se rouvre dessus.</p>
<p>Le clip contient la carte, avec ses propres marquages comme les trajets et les anneaux de sélection. L'interface du jeu, pastille comprise, n'y figure pas. Le nom du site, swarm-mmo.com, se trouve dans un coin. Avec les sous-titres, une ligne nomme ce que montre la caméra : le nombre de sondes d'un essaim qu'elle suit, ou « Trou noir », « Météorite » ou « Base neutre ».</p>
<p>Modes de caméra :</p>
<ul>
<li><b>Manuel</b> : vous déplacez la caméra.</li>
<li><b>Réalisateur</b> : la caméra choisit seule les moments. Elle va vers les attaques sur le point d'atterrir, les plus grosses d'abord et les vôtres et celles de votre clan avant celles des autres, vers les trous noirs qui peuvent être pris ou sont instables, vers les météorites et vers les bases neutres. Elle ne connaît que ce que le jeu a déjà chargé : ce qui est près de la vue, les trous noirs, météorites et bases de toute la carte, et les essaims envoyés par vous ou dirigés contre vous. <b>Mon camp</b> ou <b>Tout le monde</b>, et les types de moments, se règlent.</li>
<li><b>Sélection</b> : reste sur la planète ou le soleil sélectionné.</li>
<li><b>Prochain lancement</b> : attend votre prochain essaim et le suit du lancement à l'atterrissage.</li>
<li><b>Atterrissage imminent</b> : liste les attaques en vol avec leur nombre de sondes et les secondes avant l'atterrissage ; toucher l'une la suit.</li>
<li><b>Mouvement de caméra</b> : définissez une vue de départ et une vue d'arrivée, choisissez 5, 10 ou 20 secondes et lancez la lecture ; la caméra passe en douceur de l'une à l'autre.</li>
</ul>
<p>Tout déplacement, zoom ou toucher sur la carte vous rend la caméra, quel que soit le mode. Pendant l'enregistrement, la caméra glisse vers l'endroit où vous la déplacez au lieu de sauter, et les coupes du réalisateur aussi.</p>
<p><b>Garder la dernière minute</b> est un interrupteur qui enregistre en arrière-plan. Le bouton <b>Clip</b> de la pastille sauvegarde alors les 30 à 60 dernières secondes de ce qui a été montré.</p>
<p>Le clip terminé se lit dans le panneau avec <b>Partager</b>, <b>Télécharger</b> et <b>Supprimer</b>. Partager ouvre la feuille de partage de l'appareil avec le clip et votre lien d'invitation, le même que dans le panneau des skins. Là où le navigateur ne peut pas partager de fichiers, Partager télécharge le clip et copie dans le presse-papiers le texte avec le lien d'invitation. Les clips sont en MP4 si le navigateur le gère, en WebM sinon. Ils sont créés sur votre appareil et rien n'est envoyé. Certains navigateurs ne savent pas enregistrer un canvas ; le panneau indique alors que le navigateur ne peut pas enregistrer la carte.</p>

<h2>Panneaux</h2>
<p>Les panneaux s'ouvrent dans une colonne à droite, ou en feuille depuis le bas sur un téléphone tenu à la verticale, et ouvrir un autre panneau bascule directement dessus. <b>Échap</b> ferme ce qui est au premier plan : d'abord un dialogue, puis un panneau latéral, puis un menu radial ouvert ; si rien n'est ouvert, elle vide la sélection, et l'appuyer à nouveau après ça désactive le mode Sélection.</p>
<p>L'entrée <b>Construire</b> du menu de votre propre base ouvre le panneau de construction. Il indique combien d'emplacements sont utilisés sur le total de la base, l'entretien et l'énergie versée, puis une ligne par ligne de modules avec ses étapes, ce que fait l'étape actuelle et un bouton : <b>Construire</b>, <b>Améliorer en</b> l'étape suivante ou <b>Complet</b> quand la ligne est terminée. Un bouton grisé dit pourquoi : la base a besoin de plus d'emplacements et de quel niveau, ou elle doit d'abord être ravitaillée. La construction demande une confirmation, car elle ne peut pas être annulée.</p>
<h2>Chat et refus</h2>
<p>Cliquer sur le nom d'un expéditeur dans le chat ouvre sa fiche de joueur. Une fiche ouverte depuis le classement, le panneau des clans ou le chat revient à ce panneau quand vous la fermez. Les injures discriminatoires et les insultes graves dans le chat global et celui du clan sont remplacées par des astérisques ; les gros mots ordinaires ne le sont pas. Vous pouvez envoyer jusqu'à ${b.chatBurstMax} messages d'affilée, puis un toutes les ${b.chatRegenSeconds} secondes ; le chat global et celui du clan partagent la même limite. Répéter votre message précédent dans un délai de ${b.chatDuplicateSeconds} secondes est refusé.</p>
<p>Dans le chat global et dans le chat de clan, un interrupteur <b>Traduire les messages</b>, désactivé par défaut, prend la forme d'une icône de traduction au début de la zone de saisie, à gauche de l'endroit où vous écrivez. Activé, il fait traduire par votre navigateur, sur votre appareil, les messages des autres joueurs dans la langue de l'interface ; rien n'est envoyé au serveur du jeu. Chaque message traduit indique sa langue d'origine, et <b>Voir l’original</b> rétablit ce message. Vos propres messages et ceux dont le navigateur ne reconnaît pas la langue avec certitude restent tels quels. L'interrupteur n'apparaît que dans les navigateurs dotés d'une traduction intégrée, actuellement Chrome et Edge sur ordinateur. La première fois qu'une langue apparaît, un bouton <b>Télécharger</b> s'affiche au-dessus des messages, avec le nom des langues. Un clic les télécharge, et ces messages sont traduits une fois le téléchargement terminé.</p>
<p>Quand le serveur refuse quelque chose que vous avez tenté, par exemple une invitation de clan vers quelqu'un déjà invité, un achat ou un message, un avis apparaît en bas de l'écran. Un message de chat refusé est remis dans le champ de saisie.</p>
<h2>Installer comme une application</h2>
<p>L'icône de téléchargement de la navigation installe SWARM sur un appareil qui le permet, et
l'ouvre en plein écran sans barre d'adresse du navigateur. Sur téléphone, une fenêtre contextuelle
propose la même chose à chaque chargement ; <b>Fermer</b> l'écarte pour ce chargement et <b>Ne
plus afficher</b> la désactive définitivement. Pendant le tutoriel, la fenêtre attend que le tutoriel soit terminé. Sur iOS, où il n'existe pas d'installation en un
geste, l'icône et la fenêtre contextuelle expliquent plutôt comment l'ajouter à l'écran d'accueil
depuis le menu Partager.</p>

<h2>Vision des couleurs</h2>
<p>Le panneau <b>Compte</b> a un réglage <b>Vision des couleurs</b>, avec une palette pour le daltonisme rouge-vert ou bleu-jaune et un mode contraste élevé. Il couvre les couleurs de relation de la carte, les couleurs des joueurs, la couleur d'avertissement des météorites, des bases abandonnées et des minuteries de météorites, le gris des corps neutres, et les couleurs bonne et mauvaise dans les panneaux et les journaux ; dans les modes daltonisme, les journaux sont désormais colorés uniquement selon mauvais, bon ou entrant, pas selon le type de corps.</p>
<h2>Accessibilité</h2>
<p>Le jeu se joue entièrement au clavier et fonctionne avec un lecteur d'écran ; <a href="/fr/wiki/accessibility">Accessibilité</a> décrit un premier tour. Le <a href="/fr/wiki/strategy">panneau de focus</a> (<b>Focus</b>, sous Empire dans la navigation) est une porte d'entrée. Appuyez sur <b>F</b> en dehors d'un champ de texte pour l'ouvrir ou le fermer. La touche Tab atteint d'abord un lien <b>Aller au panneau Focus</b>, pour ne pas avoir à parcourir toute la carte au clavier avant d'y arriver.</p>
<p>Chacun de vos corps dans la liste du panneau a trois boutons : <b>Actions</b> ouvre son menu, le même anneau qu'un tapotement ouvre sur la carte (améliorer, auto-amélioration, donner, nommer, sélectionner, et ainsi de suite) ; <b>Cibles</b> liste les corps qu'il peut viser, les plus proches d'abord, chacun avec son propriétaire, son niveau, sa garnison, sa distance, et le nombre de sondes qui le prend ou le fait monter de niveau ; et <b>Sélectionner</b> l'ajoute à la sélection. Chaque cible a son propre bouton <b>Envoyer…</b>, qui ouvre le <a href="/fr/wiki/attacking">cadran d'envoi</a> dessus ; avec une sélection active, <b>Envoyer…</b> y envoie toute la sélection à la place. La liste de cibles ne couvre que ce qui s'est chargé sur la carte près de la source, donc l'ouvrir déplace la caméra à cet endroit et la liste se remplit à mesure que la zone se charge.</p>
<p>Le cadran d'envoi et les menus radiaux fonctionnent tous deux au clavier. Sur le cadran, les flèches déplacent la visée de 1% (un pas plus grand pendant le réglage d'un seuil d'automatisation), Page préc. et Page suiv. la déplacent de 10%, Origine et Fin sautent aux extrémités, Tab atteint <b>Annuler</b>, <b>Répéter</b> et <b>Envoyer</b>, et Entrée envoie ce qui est réglé ; les chiffres et C envoient toujours tout de suite. Un lecteur d'écran le lit comme un curseur, avec le pourcentage, le nombre de sondes envoyées et celui qui arrive, et le temps de trajet. Sur un menu radial, les flèches se déplacent entre les boutons, Entrée active celui qui a le focus, et Échap le ferme ; le coût ou la condition d'un bouton est lu en même temps que lui.</p>
<p>Les dialogues et les panneaux sont annoncés à l'ouverture, et le focus clavier revient à sa place une fois qu'ils se ferment. Les refus, une connexion perdue et la limite de rafale des actions sont lus, ainsi que les nouveaux messages du chat et les nouvelles entrées du panneau <a href="/fr/wiki/notifications">Journal</a> : attaques, conquêtes, pertes, essaims entrants et événements de clan. Le panneau <b>Compte</b> a un interrupteur, <b>Lire les événements du jeu pour les lecteurs d'écran</b>, activé par défaut.</p>
<h2>Clavier et lecteur d'écran</h2>
<p>Le mode curseur de carte pilote la carte elle-même au clavier, chaque corps étant lu à voix haute dès que le curseur l'atteint. Activez-le ou désactivez-le avec <b>M</b> en dehors d'un champ de texte, avec le bouton <b>Curseur</b> dans les commandes de la carte en bas à droite, ou en appuyant sur Tab jusqu'à la carte ; le navigateur retient s'il est actif. Dans ce mode, les flèches passent de corps en corps au lieu de déplacer la caméra ; WASD continue de la déplacer. Chaque pas est lu à voix haute, avec la direction, la distance et le corps, et aussi affiché dans une légende en bas de la carte. Le curseur lui-même est un anneau blanc pulsant autour du corps. Cliquer sur un corps pendant que le mode est actif y place le curseur.</p>
<table>
<thead><tr><th>Touche</th><th>Action</th></tr></thead>
<tbody>
<tr><td>M (en dehors d'un champ de texte), le bouton Curseur, ou Tab jusqu'à la carte</td><td>Active ou désactive le mode curseur de carte</td></tr>
<tr><td>Flèches</td><td>Passe au corps le plus proche dans cette direction et le lit à voix haute, avec sa direction et sa distance ; avec une sélection active, lit aussi le temps que prendrait un envoi depuis elle, ou que la cible est hors de portée. Si rien n'est chargé dans cette direction, le dit et déplace la vue de ce côté pour que l'appui suivant trouve ce qui s'y charge</td></tr>
<tr><td>Maj + flèches</td><td>Passe uniquement aux corps ayant la même relation de propriété que le corps actuel : le vôtre, allié, ennemi ou neutre</td></tr>
<tr><td>Page préc. / Page suiv.</td><td>Passe en revue vos propres corps</td></tr>
<tr><td>Origine</td><td>Saute à votre corps le plus fort</td></tr>
<tr><td>R</td><td>Lit ce qui se trouve dans un rayon de 60 unités de grille, par direction et par propriétaire, avec le plus proche dans chaque direction</td></tr>
<tr><td>L</td><td>Lit où se trouve le curseur : sa galaxie et sa position dedans, ou en plein espace le bord de galaxie le plus proche, et votre corps le plus proche</td></tr>
<tr><td>I</td><td>Lit les essaims hostiles entrants, sur le corps du curseur s'il est à vous, sinon sur l'un de vos corps, le plus proche d'abord</td></tr>
<tr><td>Espace</td><td>Ajoute le corps sous le curseur à la sélection, ou l'en retire</td></tr>
<tr><td>Entrée</td><td>Avec une sélection active, l'envoie vers le corps ici et ouvre le cadran d'envoi ; sans sélection, ouvre le menu du corps (le vôtre) ou la fiche de son propriétaire</td></tr>
</tbody>
</table>`,
      related: ["strategy", "automation", "getting-started", "notifications"],
    },
    {
      page: "accessibility",
      slug: "accessibility",
      nav: "Accessibilité",
      title: "Jouer avec un lecteur d'écran" + SUFFIX,
      description:
        "Jouer à Swarm MMO au clavier avec un lecteur d'écran : le curseur de carte, l'envoi de sondes, les améliorations, et les attaques annoncées à l'oreille.",
      heading: "Accessibilité",
      lead: "Comment jouer au clavier avec un lecteur d'écran.",
      body: `
<h2>Le jeu en bref</h2>
<p>La carte est une galaxie de corps : planètes, soleils, bases, météorites, et un trou noir au centre de chaque galaxie. Vous commencez avec une planète natale. Chaque planète que vous possédez produit des sondes avec le temps. Envoyer des sondes sur un autre corps l'attaque, et si assez d'entre elles arrivent, vous le prenez. D'autres joueurs font la même chose autour de vous. L'objectif à long terme est de prendre tous les soleils d'une galaxie, puis son trou noir (voir <a href="/fr/wiki/getting-started">Premiers pas</a>).</p>
<h2>Activer le curseur de carte</h2>
<p>Appuyez sur <b>M</b> n'importe où en dehors d'un champ de texte. Vous entendez "Curseur de carte activé", suivi du corps le plus proche du milieu de la vue. Appuyez de nouveau sur <b>M</b> pour le désactiver. Le jeu retient ce réglage pour la fois suivante.</p>
<p>Tant que le curseur est actif, les flèches passent de corps en corps au lieu de faire défiler la carte.</p>
<h2>Votre premier tour</h2>
<ol>
<li>Appuyez sur <b>Origine</b>. Le curseur saute à votre planète la plus forte ; au début, c'est votre planète natale.</li>
<li>Appuyez sur <b>R</b> pour entendre ce qui vous entoure, classé par direction : combien de corps sont à vous, alliés, ennemis ou neutres, et à quelle distance se trouve le plus proche.</li>
<li>Appuyez sur <b>Espace</b> pour sélectionner votre planète natale. Vous entendez "1 sélectionné".</li>
<li>Avec les flèches, allez jusqu'à une <b>planète neutre</b>. Comme votre planète est sélectionnée, chaque lecture se termine maintenant par le temps que prendrait un envoi, ou indique que la cible est hors de portée.</li>
<li>Appuyez sur <b>Entrée</b> sur la cible. Le <a href="/fr/wiki/attacking">cadran d'envoi</a> s'ouvre. Les flèches modifient la quantité de 1%, et Page préc. et Page suiv. de 10%. Entrée envoie cette quantité. Raccourcis : <b>0</b> envoie tout, et <b>C</b> envoie juste ce qu'il faut pour prendre la cible.</li>
<li>Appuyez sur <b>Échap</b> pour effacer la sélection quand vous avez fini.</li>
</ol>
<h2>S'orienter</h2>
<table>
<thead><tr><th>Touche</th><th>Action</th></tr></thead>
<tbody>
<tr><td>Flèches</td><td>Vont au corps le plus proche dans cette direction. Chaque pas indique la direction, la distance en cases de la grille et le corps : propriétaire, type, nom, niveau et garnison. Par exemple : "le nord-est, 14 cases : planète (adverse) Vega, niveau 12", suivi de sa garnison et de son propriétaire</td></tr>
<tr><td>Maj + flèches</td><td>Vont uniquement aux corps ayant la même relation de propriété que le corps actuel. Par exemple, d'une planète ennemie au corps ennemi suivant</td></tr>
<tr><td>Page préc. / Page suiv.</td><td>Passent en revue vos propres corps un par un</td></tr>
<tr><td>Origine</td><td>Retourne à votre corps le plus fort</td></tr>
<tr><td>L</td><td>Où vous êtes : dans quelle galaxie, à quelle distance de son centre et dans quelle direction, à quelle distance du bord, et où se trouve votre corps le plus proche</td></tr>
</tbody>
</table>
<p>Si une direction n'a rien à proximité, vous entendez "Rien de chargé vers ..." et la vue se déplace de ce côté. Appuyez de nouveau sur la même flèche un instant plus tard pour trouver ce qui est apparu.</p>
<h2>Améliorer et autres actions</h2>
<p>Effacez d'abord toute sélection. Allez ensuite sur l'un de vos corps et appuyez sur <b>Entrée</b> pour ouvrir son menu. Les flèches se déplacent entre ses boutons, comme Améliorer (son coût est lu avec lui), Auto-amélioration, Donner et Nommer. <b>Entrée</b> active le bouton, et <b>Échap</b> ferme le menu. Voir <a href="/fr/wiki/planets">Planètes</a> pour ce que fait une amélioration.</p>
<h2>Rester informé</h2>
<ul>
<li><b>I</b> liste les essaims hostiles en route vers vous, le plus proche dans le temps d'abord, avec la direction d'où ils viennent et le temps restant avant leur arrivée.</li>
<li>Les attaques, conquêtes, pertes et essaims entrants sont lus au moment où ils se produisent. Vous pouvez le désactiver dans le panneau <b>Compte</b>.</li>
<li>Si le corps sous le curseur change de propriétaire, vous entendez "A changé de mains".</li>
</ul>
<h2>Autres portes d'entrée</h2>
<ul>
<li><b>F</b> ouvre le panneau de focus, qui liste vos corps et ce que chacun peut attaquer. C'est utile quand vous voulez des listes plutôt que de parcourir la carte.</li>
<li><b>?</b> ouvre la liste de toutes les touches. <a href="/fr/wiki/controls">Contrôles</a> contient les tableaux complets.</li>
<li><b>Échap</b> revient en arrière d'un pas à la fois : il ferme un menu ouvert, puis efface la sélection, puis désactive le curseur de carte.</li>
</ul>`,
      related: ["controls", "getting-started", "attacking", "notifications"],
    },
    {
      page: "notifications",
      slug: "notifications",
      nav: "Journal et notifications",
      title: "Journal et notifications" + SUFFIX,
      description:
        "Le panneau Journal de Swarm MMO enregistre ce qui est arrivé à vos planètes, soleils et trous noirs. Groupez les abonnements et activez les notifications push.",
      heading: "Journal et notifications",
      lead: "Le panneau Journal enregistre ce qui est arrivé aux corps que vous possédez, et ce qui vous est signalé.",
      body: `
<p>L'entrée <b>Journal</b> de la navigation ouvre le panneau du même nom. Il liste les événements survenus sur les corps que vous possédez, du plus récent au plus ancien, et porte un point tant qu'il contient du non-lu. Vos <b>${b.logsKept}</b> dernières entrées sont conservées. Chaque entrée associée à un lieu l'affiche sous la forme « en x, y » avec un bouton <b>Voir</b> qui déplace la carte jusque-là, sur tous les appareils. Une entrée Clan ou Centre de commandement n'a aucun lieu à montrer.</p>
<h2>Abonnements</h2>
<p>La section <b>Abonnements</b> en haut du panneau choisit quels événements sont enregistrés, en cinq groupes :</p>
<ul>
<li><b>Planètes :</b> attaquée, conquise, perdue, renforcée, et un lancement entrant visant l'une des vôtres.</li>
<li><b>Soleils :</b> les cinq mêmes pour les <a href="/fr/wiki/suns">soleils</a>.</li>
<li><b>Trous noirs :</b> encore les cinq mêmes, plus <b>Trou noir instable</b> quand le vôtre commence à consommer sa propre garnison, en indiquant combien d'heures elle tiendra encore, et <b>Galaxie effondrée</b> si cette garnison s'épuise ; séparés parce qu'en perdre un vous fait perdre la galaxie.</li>
<li><b>Clan :</b> invitations, adhésion, expulsion, et un corps donné ou reçu d'un membre du clan, et les événements de <b>Pacte de non-agression</b> : proposé, accepté, annulé, offre abandonnée, terminé et essaim perdu à cause d'un pacte (voir <a href="/fr/wiki/clans">Clans</a>).</li>
<li><b>Autres :</b> une <a href="/fr/wiki/meteorites">météorite</a> qui rapporte, une invitation qui rapporte, une ligne par exécution du <a href="/fr/wiki/command-center">Centre de commandement</a> et une par alerte de surveillance.</li>
</ul>
<p>Chaque groupe a un interrupteur qui coupe ou rétablit tout son contenu d'un coup. Ouvrez un groupe pour régler ses entrées une par une.</p>
<p>Couper un type empêche l'événement d'être enregistré du tout, donc rien n'arrive dans le panneau et rien n'est envoyé. Les entrées déjà enregistrées reviennent quand vous réactivez le type ; ce qui s'est passé pendant qu'il était coupé a disparu.</p>
<p>Lorsque le même joueur attaque, soutient ou lance de nouveau vers vos planètes, soleils, bases ou trous noirs, que son entrée précédente de ce type n'a pas encore été lue, pour n'importe quel corps de cette sorte (n'importe laquelle de vos planètes, n'importe lequel de vos soleils, etc.) et que son dernier événement date de moins de ${b.logGroupMinutes} minutes, le nouvel événement s'ajoute à cette entrée au lieu d'en créer une. L'entrée affiche le total de sondes, de supersondes ou de mégasondes et le nombre de fois, et remonte en haut du panneau, en désignant le dernier corps touché. Ouvrir le panneau Journal marque tout comme lu, donc l'événement suivant commence une nouvelle entrée. Les conquêtes, les pertes et les entrées Clan, Base et Centre de commandement ne sont jamais fusionnées.</p>
<h2>Notifications push</h2>
<p>Sous les abonnements se trouve un interrupteur <b>Notifications push</b>, sur les navigateurs qui les prennent en charge. Activé, le premier événement d'un groupe arrive comme notification sur cet appareil, et chaque répétition fusionnée met à jour cette notification discrètement, sans son ni vibration, au lieu d'en envoyer une autre. C'est réglé par appareil, donc l'activer sur votre téléphone laisse votre ordinateur inchangé, et un type coupé n'envoie rien. Jusqu'à <b>${b.pushDevices}</b> appareils peuvent être enregistrés à la fois ; au-delà, celui que vous avez activé il y a le plus longtemps cesse de recevoir des notifications.</p>
<p>Une surveillance du <a href="/fr/wiki/command-center">Centre de commandement</a> peut aussi envoyer un e-mail lorsqu'elle alerte, si vous cochez <b>M'avertir aussi par e-mail</b> sur son preset.</p>`,
      related: ["controls", "attacking", "black-holes", "clans"],
    },
    {
      page: "rules",
      slug: "rules",
      nav: "Règles",
      title: "Règles" + SUFFIX,
      description:
        "Les règles de Swarm MMO : pas de triche ni de bots, de chat abusif, de nom offensant ni de harcèlement. Sanctions de l'avertissement au retrait du jeu.",
      heading: "Règles",
      body: `
<ul>
<li><b>Pas de triche ni de bots :</b> pas de bots, de scripts, de macros, d'extensions de navigateur ni de clients modifiés qui jouent à votre place, et pas d'exploitation de bugs. Les automatisations du jeu et le <a href="/fr/wiki/command-center">Centre de commandement</a> sont autorisés.</li>
<li><b>Pas de chat abusif :</b> pas de harcèlement, d'insultes, de menaces ni de propos haineux, ni dans le chat global ni dans celui du clan.</li>
<li><b>Pas de nom offensant :</b> cela vaut pour votre nom d'utilisateur, le nom de votre clan et les noms que vous donnez aux corps sur la carte.</li>
<li><b>Pas de harcèlement (griefing) :</b> gâcher volontairement le jeu des autres joueurs d'une façon qui ne fait pas partie du jeu normal. Attaquer un joueur, lui prendre ses soleils et anéantir son empire font partie du jeu normal.</li>
</ul>
<p>Pour signaler un joueur qui en enfreint une, cliquez sur <b>Signaler</b> sur sa fiche de joueur ou sur l'un de ses messages dans le chat global, et choisissez la règle comme motif.</p>
<h2>Sanctions</h2>
<p>Les modérateurs choisissent la sanction selon ce qui s'est passé et selon que cela s'est déjà produit. Chaque sanction est inscrite avec son motif dans le journal de modération public ; la page <a href="/fr/wiki/moderation">Modération</a> donne les détails.</p>
<ul>
<li><b>Avertissement :</b> un message que vous voyez à la prochaine ouverture du jeu.</li>
<li><b>Mutisme :</b> vous ne pouvez plus écrire dans le chat global ni dans celui du clan, pour une durée fixée allant jusqu'à <b>${b.modBanDays} jours</b>.</li>
<li><b>Réinitialiser le nom :</b> votre nom d'utilisateur devient un nom généré <b>Guest-...</b> et les noms que vous avez donnés aux corps sont effacés.</li>
<li><b>Bannissement :</b> une suspension d'une durée fixée allant jusqu'à <b>${b.modBanDays} jours</b>. Vous ne pouvez ni attaquer, ni améliorer, ni chatter, ni renommer, ni recommencer. Vous gardez votre empire et vos automatisations continuent de tourner.</li>
<li><b>Retrait du jeu :</b> chaque planète, soleil, base et trou noir que vous détenez devient neutre, vous quittez votre clan et le compte est banni pour de bon. L'adresse e-mail et l'appareil ne peuvent pas servir à créer un nouveau compte.</li>
</ul>`,
      related: ["moderation", "automation", "command-center", "clans"],
    },
    {
      page: "moderation",
      slug: "moderation",
      nav: "Modération",
      title: "Modération" + SUFFIX,
      description:
        "Les modérateurs de Swarm MMO avertissent, rendent muets, bannissent et retirent des joueurs. Ce que fait chaque action, les limites par jour, le journal.",
      heading: "Modération",
      body: `
<p>Les modérateurs sont des joueurs nommés par le propriétaire du jeu. Ils affichent un badge <b>Mod</b> à côté de leur nom dans le chat et sur leur fiche de joueur. Un modérateur ne peut agir ni sur lui-même, ni sur un autre modérateur, ni sur le propriétaire, et chaque action exige un motif écrit.</p>
<h2>Où les modérateurs agissent</h2>
<p>Cliquez sur un joueur sur la carte, dans le classement ou sur un nom du chat pour ouvrir sa fiche de joueur ; les actions du modérateur s'y trouvent. Le panneau <b>Modération</b>, ouvert depuis le panneau <b>Compte</b>, liste les propositions ouvertes qui attendent un second modérateur et le journal de modération.</p>
<h2>Actions</h2>
<ul>
<li><b>Avertir :</b> le joueur voit un message à la prochaine ouverture du jeu et le ferme.</li>
<li><b>Supprimer un message du chat :</b> retire un message du chat global.</li>
<li><b>Réinitialiser le nom :</b> le nom d'utilisateur devient un nom généré <b>Guest-...</b> et tous les noms que le joueur a donnés à des corps sont effacés.</li>
<li><b>Rendre muet :</b> le joueur ne peut plus écrire dans le chat global ni dans celui du clan.</li>
<li><b>Bannir :</b> le joueur ne peut ni attaquer, ni améliorer, ni chatter, ni renommer, ni recommencer. Ses automatisations et ses préréglages programmés du Centre de commandement continuent de tourner, et il peut toujours désactiver des automatisations.</li>
<li><b>Réinitialiser les automatisations :</b> supprime toutes les automatisations de relais et d'amélioration et déprogramme tous les préréglages programmés du Centre de commandement. Les préréglages enregistrés sont conservés.</li>
<li><b>Retirer :</b> chaque planète, soleil, base et trou noir du joueur devient neutre et garde ses sondes. Ses essaims et ses automatisations sont supprimés, il quitte son clan (un clan qu'il dirigeait est dissous) et il est banni définitivement. L'adresse e-mail et l'appareil invité ne peuvent pas servir à créer un nouveau compte.</li>
</ul>
<h2>Signaler un joueur</h2>
<p>Cliquez sur <b>Signaler</b> sur la fiche d'un autre joueur, ou sur l'un de ses messages dans le chat global, pour le signaler aux modérateurs. Choisissez un motif (triche ou bots, chat injurieux, nom offensant, harcèlement ou autre) et ajoutez une note si vous le souhaitez. Un signalement fait depuis un message du chat l'emporte avec lui, de sorte que les modérateurs peuvent le lire même quand le chat a défilé.</p>
<p>Seuls les modérateurs voient les signalements ; vous voyez les vôtres sous la forme <b>Vous avez signalé ce joueur</b> sur la fiche. Un seul signalement peut rester ouvert par joueur, et vous pouvez en déposer au plus <b>${b.modReportsPerDay}</b> en 24 heures, à compter du premier. Les joueurs bannis ne peuvent pas signaler.</p>
<p>Les signalements sont listés dans la file <b>Signalements</b>, en haut du panneau <b>Modération</b>, regroupés par joueur et les plus signalés en premier. Un signalement se ferme quand un modérateur agit contre ce joueur, quand un modérateur le rejette (le rejet est inscrit au journal de modération) ou au bout de <b>${b.modReportExpiryDays} jours</b>.</p>
<h2>Un modérateur ou deux</h2>
<p>Un seul modérateur peut avertir, supprimer un message, réinitialiser un nom, réinitialiser les automatisations, et rendre muet ou bannir pour au plus <b>${b.modSoloBanHours} heures</b>. Il peut aussi lever un bannissement ou un mutisme qu'un seul modérateur a prononcé.</p>
<p>Un second modérateur doit approuver un bannissement ou un mutisme de plus de ${b.modSoloBanHours} heures (au maximum <b>${b.modBanDays} jours</b>), un retrait, et la levée d'un bannissement ou d'un mutisme qui avait nécessité deux modérateurs. L'action s'exécute dès que le second modérateur approuve. Une proposition que personne n'approuve est abandonnée au bout de <b>${b.modProposalExpiryHours} heures</b>.</p>
<h2>Limites quotidiennes</h2>
<p>Sur n'importe quelle période de 24 heures, un modérateur peut agir seul au plus <b>${b.modSoloSanctionsPerDay}</b> fois pour les avertissements, les messages supprimés, les réinitialisations de nom, les mutismes et les bannissements, et <b>${b.modSoloResetsPerDay}</b> fois pour les réinitialisations d'automatisations. Au-delà, chaque action supplémentaire exige un second modérateur.</p>
<h2>Journal public</h2>
<p>Chaque action est inscrite dans le journal de modération, que tous les joueurs peuvent lire. Les bannissements sont publics eux aussi : la fiche d'un joueur banni l'indique. Si le propriétaire retire son rôle à un modérateur, les bannissements et mutismes que ce modérateur a prononcés seul sont levés.</p>
<h2>Si vous êtes banni</h2>
<p>Un joueur banni voit un écran qui indique le motif et la date de fin du bannissement, ou qu'il est définitif.</p>`,
      related: ["rules", "controls", "automation", "clans", "notifications"],
    },
    {
      page: "cosmetics",
      slug: "cosmetics",
      nav: "Crédits et cosmétiques",
      title: "Crédits et cosmétiques" + SUFFIX,
      description:
        "Les crédits sont la monnaie premium optionnelle de Swarm MMO pour les skins, les émotes et les recolorations. Achetez-les ou gagnez-les en jeu.",
      heading: "Crédits et cosmétiques",
      body: `
<p>Les crédits achètent des cosmétiques et des outils pour gérer un empire que vous possédez déjà. Ils ne donnent jamais de sondes, de production ni de puissance de combat.</p>
<h2>Ce qu'ils achètent</h2>
<ul>
<li><b>Skins :</b> des apparences animées pour vos planètes, soleils et essaims, visibles de tous. Prévisualisez-les en direct avant d'acheter.</li>
<li><b>Effets de particules :</b> un modificateur appliqué sur n'importe quel skin, qui change l'apparence de ses particules individuelles : lueur ou traînée.</li>
<li><b>Émotes :</b> crâne, cerveau et bombe, en plus des six gratuites décrites plus bas.</li>
<li><b>Couleur :</b> recolorez votre empire (${b.setColourCredits} crédits par changement). Le curseur affiche les couleurs telles qu'elles apparaîtront dans votre mode de <b>Vision des couleurs</b> actuel. Avec un mode de <b>Vision des couleurs</b> autre que Par défaut, votre couleur s'affiche plus claire, plus ou moins selon sa teinte, uniquement sur votre propre écran.</li>
<li><b>Réinitialiser les améliorations :</b> depuis le panneau Technologie, remboursez toute l'énergie dépensée en technologie et repassez au niveau 0 (${b.upgradeResetCredits} crédits).</li>
<li><b>Rembourser une technologie :</b> depuis le panneau Technologie, repassez une technologie au niveau 0 et récupérez son énergie (${b.techRefundCredits} crédits). Une technologie dont une autre dépend ne peut être remboursée qu'après celles qui en dépendent.</li>
<li><b><a href="/fr/wiki/command-center">Centre de commandement :</a></b> sélectionnez planètes, soleils, trous noirs et bases selon une condition et appliquez une action à tous, exécutez une requête enregistrée selon un minuteur ou sur un événement, ou surveillez une condition pour recevoir une ligne dans le journal quand elle est remplie (${b.commandCentreCredits} crédits pour ${b.commandCentreDays} jours, ou ${b.commandCentreDayCredits} pour un seul jour).</li>
<li><b>Boost de régénération du CPU :</b> régénération du CPU du Centre de commandement x${b.cpuBoostMultiplier} pendant ${b.cpuBoostHours} heures (${b.cpuBoostCredits} crédits), tant que le Centre de commandement est loué.</li>
</ul>
<h2>D'où ils viennent</h2>
<p>Vous pouvez les acheter dans le panneau Personnaliser (l'icône de palette), ou les gagner de trois façons :</p>
<ul>
<li>Tenir une <a href="/fr/wiki/meteorites">météorite</a> pendant son heure : ${b.meteoriteReward} crédit.</li>
<li>Terminer chacune des cinq <a href="/fr/wiki/getting-started">quêtes</a> : ${b.questReward} crédits chacune, une seule fois.</li>
<li>Parrainer un joueur qui atteint ${b.referralQualifyEnergy} énergie totale : ${b.referralReward} crédits.</li>
</ul>
<p>Les gagner fonctionne avec un compte invité, et les crédits gagnés en tant qu'invité vous suivent dans le compte auquel vous vous connectez ensuite. Les dépenser demande un e-mail vérifié : sur un compte invité, acheter, recolorer et réinitialiser les améliorations restent désactivés, et le bouton en indique la raison.</p>
<p>Les packs de crédits affichent leur prix dans la devise de la langue et de la région de votre navigateur, et en dollars américains si aucune ne correspond. La page de paiement facture dans la devise locale du lieu d'où vous payez, le montant peut donc différer de celui du panneau. Quand Stripe doit convertir, il ajoute des frais de conversion de 2 à 4% ; payer dans la devise d'origine les évite. Le paiement accepte aussi Alipay et facture en yuans chinois quand vous payez depuis la Chine. Le pack qui donne le plus de crédits pour l'argent porte l'étiquette <b>Meilleure offre</b>. De temps en temps, une vente avec bonus a lieu : chaque pack donne des crédits supplémentaires au prix normal, et le panneau affiche le bonus de chaque pack avec le temps restant. Les ventes démarrent à des moments irréguliers et à des dates fixes, comme Noël à partir du 24 décembre. Pendant l'une d'elles, une fenêtre avec les mêmes offres s'ouvre au début d'une session.</p>
<h2>Liens de parrainage</h2>
<p>Le panneau Personnaliser contient aussi votre lien de parrainage, <code>swarm-mmo.com/?ref=CODE</code>. Quand quelqu'un crée un nouveau compte à travers ce lien et atteint <b>${b.referralQualifyEnergy} énergie totale</b>, vous recevez <b>${b.referralReward} crédits</b>. Il n'y a aucune limite au nombre de parrainages rémunérés. Les parrainages rapportent le double, <b>${b.referralCampaignReward} crédits</b>, pendant les événements de parrainage : trois jours à partir de la Saint-Valentin (${b.inviteValentinesDay} février) et de la Journée internationale de l'amitié (${b.inviteFriendshipDay} juillet), ainsi qu'à des moments aléatoires, environ une fois par mois. Le nouveau compte doit être créé pendant un événement ; il rapporte le montant doublé même s'il atteint le seuil ensuite. Tant qu'un événement est en cours, la ligne d'invitation du panneau Personnaliser affiche le montant doublé et le temps restant.</p>
<p>L'énergie vient des soleils possédés, à raison de 1 par soleil et par minute, donc ce seuil représente environ ${b.referralQualifyHours} heures à en tenir un. La récompense arrive longtemps après l'inscription du joueur, et seulement s'il reste actif. Le même panneau montre combien de personnes vous avez invitées et combien ont rapporté.</p>
<h2>Émotes</h2>
<p>Une émote est un petit symbole que vous épinglez sur l'un de vos propres corps : une planète, un soleil, une base, une météorite ou un trou noir. Tout le monde sur la carte la voit juste au-dessus du corps pendant <b>${b.emoteLifetimeMinutes} minutes</b>, puis elle s'estompe et disparaît.</p>
<p>Ouvrez le cadran de votre propre planète, soleil, base ou trou noir et choisissez <b>Émote</b> pour en choisir une. Cliquer sur votre propre météorite ouvre directement le cadran d'émotes. Le cadran propose six émotes gratuites (bouclier, épées croisées, visage fâché, visage riant, point d'interrogation, point d'exclamation), plus celles que vous avez achetées. Un corps ne porte qu'une émote à la fois ; en choisir une autre la remplace et relance le minuteur, et <b>Effacer</b> la retire avant l'heure. Vous pouvez avoir jusqu'à <b>${b.emoteMaxActive}</b> émotes affichées sur la carte à la fois, et une émote disparaît si le corps qui la porte change de propriétaire ou quitte la carte.</p>
<p>Trois autres, crâne, cerveau et bombe, sont vendues contre des crédits sous <b>Émotes</b> dans le panneau Personnaliser, et rejoignent le cadran une fois achetées.</p>
<h2>Noms</h2>
<p>Ouvrez le cadran de votre propre planète, soleil, base ou trou noir et choisissez <b>Nommer</b> pour lui donner un nom, jusqu'à <b>${b.maxBodyNameLength} caractères</b>. Laissez le champ vide pour retirer le nom. Un nom est unique dans le monde entier, sans distinction de majuscules, donc « Vega » et « VEGA » ne peuvent jamais coexister. Nommer un corps demande un e-mail vérifié, comme votre nom d'utilisateur ; un compte invité n'a pas d'entrée Nommer.</p>
<p>Un nom reste attaché au corps quand il change de mains par capture ou par un don à un allié de clan ; seul le propriétaire actuel peut le modifier à nouveau. Il s'affiche sous le corps sur la carte, en info-bulle quand le pointeur est dessus, au centre de son cadran, ainsi que dans les listes du panneau de focus et du Centre de commandement. Le nom d'un trou noir nomme aussi sa galaxie ; ce nom apparaît sur le disque de la galaxie à la vue la plus dézoomée (voir <a href="/fr/wiki/black-holes">Trous noirs</a>). Le nom disparaît avec le corps : une galaxie effondrée perd tous les noms qu'elle contenait, et une base perd son nom quand elle disparaît. Les météorites ne peuvent pas être nommées.</p>`,
      related: ["meteorites", "energy-and-tech", "getting-started", "command-center"],
    },
    {
      page: "command-center",
      slug: "command-center",
      nav: "Centre de commandement",
      title: "Centre de commandement" + SUFFIX,
      description:
        "Le Centre de commandement est un panneau loué de Swarm MMO qui sélectionne planètes, soleils, trous noirs et bases selon une condition et applique une action.",
      heading: "Centre de commandement",
      lead:
        "Un constructeur de requêtes pour un empire trop grand pour être géré clic par clic. Choisissez un sujet, empilez des filtres, choisissez une action, appliquez-la à chaque correspondance.",
      body: `
<p>Le Centre de commandement coûte <b>${b.commandCentreCredits} crédits pour ${b.commandCentreDays} jours</b>, ou <b>${b.commandCentreDayCredits} crédits pour un seul jour</b>, et demande un compte vérifié. Ouvrez-le depuis Empire dans la navigation. Le renouveler à l'avance ajoute les jours du plan choisi aux jours restants.</p>
<p>Le panneau s'ouvre sans payer. Sujets, filtres, actions et comptes de correspondance fonctionnent tous, donc vous pouvez construire une requête et lire ce qu'elle ferait avant tout paiement. Appliquer est la partie que débloque l'abonnement. L'automatisation mise en place avec lui continue de tourner après l'expiration de l'abonnement.</p>
<p>Fermer le panneau conserve la requête en cours de construction, donc elle est toujours là à la réouverture, par exemple après l'avoir fermé pour choisir un corps sur la carte pour <b>Utiliser la sélection de la carte</b>.</p>

<h2>Sélectionner</h2>
<p>Un sujet à la fois : <b>planètes</b>, <b>soleils</b>, <b>trous noirs</b> ou <b>bases</b>. Planètes et soleils couvrent ceux que vous possédez. Trous noirs et bases couvrent tous ceux du monde, y compris les neutres et les hostiles, si bien que le panneau sert aussi à localiser la base vide d'un ennemi ou un trou noir pas encore effondré.</p>

<h2>Filtrer</h2>
<p>Les filtres se combinent avec ET. Chacun d'eux :</p>
<ul>
<li><b>Tous les sujets :</b> sondes au-dessus ou en dessous d'un nombre ; dans un rayon donné autour d'un point.</li>
<li><b>Tous les sujets sauf les bases :</b> dans une galaxie donnée. Une base n'appartient à aucune galaxie, donc ce filtre ne s'applique pas à elle.</li>
<li><b>Planètes et bases :</b> niveau au-dessus, en dessous ou exactement égal à un nombre ; au niveau maximal (${b.maxPlanetLevel}) ; en dessous du niveau maximal ; peut se permettre son amélioration (${b.upgradeCostPerLevel} &times; niveau&sup2; sondes pour une planète, supersondes pour une base, au même taux).</li>
<li><b>Planètes seulement :</b> a ou n'a pas l'auto-amélioration ; a ou n'a pas d'automatisation de sondes ; inactive, c'est-à-dire ni l'une ni l'autre ; à l'intérieur ou à l'extérieur du rayon d'un soleil ou d'une base allié (${b.sunRadius} unités de grille pour un soleil, jusqu'à ${b.baseRadiusMax} pour une base).</li>
<li><b>Planètes et soleils :</b> sous attaque ; l'automatisation vise le même palier ou le palier supérieur ; son seuil est au-dessus ou en dessous d'un nombre ; près de l'événement, à moins d'une distance, sur un préréglage qui s'exécute sur un événement.</li>
<li><b>Soleils :</b> a ou n'a pas d'automatisation de supersondes ; plus de N de vos planètes dans le rayon du soleil.</li>
<li><b>Trous noirs et bases :</b> les vôtres, non conquis, ou détenus par quelqu'un d'autre.</li>
<li><b>Trous noirs seulement :</b> prêts à s'effondrer ; votre contrôle des soleils au-dessus ou égal à un pourcentage.</li>
</ul>
<p>Les filtres de galaxie et de rayon nomment un lieu plutôt qu'un nombre, donc des boutons les remplissent. <b>Sélection sur la carte</b> lit la planète ou le soleil sélectionné sur la carte ; <b>Centre de la vue</b> et <b>Galaxie en vue</b> lisent la position de la caméra. Le rayon s'exprime en unités de grille, celle-là même dans laquelle se mesure le rayon de ${b.sunRadius} d'un soleil.</p>

<h2>Action</h2>
<p>Une action par exécution.</p>
<ul>
<li><b>Planètes :</b> activer ou désactiver l'auto-amélioration ; monter d'un niveau ; monter aussi loin que possible ; retirer l'automatisation de sondes ; automatiser vers le soleil allié le plus proche avec un seuil de ${b.thresholdMin} à ${b.thresholdMax} (le seuil minimum augmente avec le niveau de la planète) ; automatiser vers une cible choisie sur la carte ; envoyer un pourcentage des sondes vers le soleil allié le plus proche, une cible choisie, la planète non conquise la plus proche, le soleil non conquis le plus proche, ou la planète la plus proche d'un joueur de votre choix ; envoyer un pourcentage de sondes vers le corps de l'événement, sur un préréglage qui s'exécute sur un événement.</li>
<li><b>Soleils :</b> automatiser vers le trou noir de la galaxie avec un seuil de ${b.thresholdMin} à ${b.thresholdMax} ; automatiser vers un soleil choisi ; retirer l'automatisation de supersondes ; envoyer un pourcentage de la garnison vers le trou noir de la galaxie, un soleil choisi, ou le soleil non conquis le plus proche.</li>
<li><b>Bases :</b> monter d'un niveau, ou aussi loin que le permet la garnison. Les modules se construisent dans le panneau de construction de la base elle-même, et une base ne porte aucune automatisation propre, donc monter de niveau est tout ce qu'il y a à faire ici.</li>
<li><b>Tous les sujets :</b> sélectionner les correspondances sur la carte, ce qui les transmet à la barre de sélection habituelle ; ou <b>M'avertir</b>, qui transforme le préréglage en surveillance.</li>
</ul>
<p>Les trous noirs n'ont pas d'action groupée au-delà de la sélection et de la surveillance. Faire s'effondrer une galaxie reste un clic unique et délibéré.</p>
<p>Les actions par corps résolvent une cible distincte pour chacun : chaque planète trouve son propre soleil allié le plus proche ou son propre voisin non conquis, et chaque soleil alimente le trou noir de sa propre galaxie. Les trois actions vers une cible non conquise sont celles qui étendent l'empire, et elles coûtent le plus en CPU. Envoyer vers le corps non conquis le plus proche laisse de côté celui que des essaims déjà en vol, de qui que ce soit, suffisent à prendre : les sondes s'accumulent sur un voisin lourd jusqu'à ce qu'il tombe, puis passent au suivant.</p>
<p>Attaquer un joueur nommé fonctionne de la même façon, contre les planètes que ce joueur possède : choisissez-le dans la liste à côté du pourcentage, et chaque planète vise la sienne la plus proche dans sa propre galaxie. Une planète dont la galaxie ne contient aucune planète de ce joueur ne fait rien. Vous ne pouvez pas vous choisir vous-même.</p>

<h2>CPU</h2>
<p>Appliquer une commande dépense du CPU. La réserve contient <b>${b.cpuMax}</b> et se régénère à <b>${b.cpuRegenPerMin} par minute</b>, donc une réserve vide redevient pleine en ${b.cpuFullMinutes} minutes. La barre au-dessus d'Appliquer montre ce qu'il reste et ce que coûterait la commande en cours.</p>
<p>Un boost de régénération est disponible tant que le Centre de commandement est loué. Il coûte ${b.cpuBoostCredits} crédits et, pendant les ${b.cpuBoostHours} heures qui suivent, la réserve se régénère ${b.cpuBoostMultiplier} fois plus vite, à ${b.cpuBoostRegenPerMin} par minute, donc une réserve vide redevient pleine en ${b.cpuBoostFullMinutes} minutes au lieu de ${b.cpuFullMinutes}. La taille de la réserve ne change pas, et l'acheter à nouveau pendant qu'il tourne ajoute ${b.cpuBoostHours} heures de plus au lieu de s'additionner.</p>
<p>Le prix est calculé par corps que l'action modifie réellement :</p>
<ul>
<li><b>${b.cpuCostOwn} CPU :</b> tout ce qui reste dans votre empire : régler ou retirer des automatisations, améliorer des planètes et des bases, et envoyer vers vos propres soleils, trous noirs ou une cible que vous avez choisie.</li>
<li><b>${b.cpuCostNeutralPlanet} CPU :</b> envoyer vers la planète non conquise la plus proche. Une réserve pleine en couvre ${b.cpuNeutralPlanetsPerPool}.</li>
<li><b>${b.cpuCostNeutralSun} CPU :</b> envoyer vers le soleil non conquis le plus proche.</li>
<li><b>${b.cpuCostHostile} CPU :</b> tout changement visant un corps appartenant à un autre joueur, quelle que soit l'action : une planète ou un soleil ennemi choisi, la planète la plus proche d'un joueur choisi, ou un trou noir tenu par quelqu'un d'autre. Les alliés du clan ne comptent pas. Une réserve pleine en paie ${b.cpuHostilePerPool}.</li>
</ul>
<p>Chaque corps est facturé selon sa propre cible : une commande sur des soleils de plusieurs galaxies ne paie le prix le plus élevé que là où le trou noir appartient à quelqu'un d'autre.</p>
<p>Les corps que l'action laisse inchangés ne coûtent rien, donc relancer « activer l'auto-amélioration » sur un empire une deuxième fois est gratuit. Appliquer exécute la commande en entier ou pas du tout, et une commande plus grande qu'une réserve pleine doit être restreinte par un filtre, sauf si <b>Autoriser l'exécution partielle</b> est coché : elle s'exécute alors sur autant de corps que la réserve paie, puis s'arrête là, et n'est refusée que si la réserve ne peut payer aucun changement. Une exécution planifiée puise dans la même réserve et suit la même règle.</p>

<p>Chaque vérification d'une surveillance coûte <b>${b.watchCpuCost} CPU</b> forfaitaires, quel que soit le nombre de corps correspondants. Une vérification que la réserve ne peut pas payer est ignorée et ne change rien.</p>

<h2>Décomptes avant d'appliquer</h2>
<p>Le pied de page indique <b>correspondances</b>, <b>changeront</b> et <b>ignorées</b>.</p>
<ul>
<li><b>Correspondances</b> est le nombre de corps qui passent les filtres.</li>
<li><b>Changeront</b> exclut ceux sur lesquels l'action n'aurait aucun effet, comme activer l'auto-amélioration sur une planète qui l'a déjà, ou un voisin non conquis déjà couvert par des essaims en vol.</li>
<li><b>Ignorées</b> compte les envois trop petits pour livrer quoi que ce soit. Les sondes se convertissent ${b.superProbeCost}:1 en supersondes à un soleil et les supersondes ${b.megaProbeCost}:1 en mégasondes à un trou noir, et une cible dans une autre galaxie relève ces planchers selon son péage de frontière. Les envois retenus par la réserve de petits essaims sont comptés ici aussi.</li>
</ul>
<p>Appliquer est désactivé quand rien ne changerait.</p>
<p>Sous les décomptes se trouve la liste des correspondances, une ligne par corps : son id, son nombre de sondes, et son niveau pour une planète. Cliquer sur une ligne centre la caméra sur ce corps. Cliquer sur l'en-tête d'une colonne trie la liste selon cette colonne, et cliquer à nouveau sur le même en-tête inverse l'ordre ; elle s'ouvre triée par sondes, la plus élevée en premier. La liste est paginée, donc même une requête avec plus de correspondances qu'une page ne peut en afficher les liste toutes.</p>

<h2>Préréglages</h2>
<p>Une requête déjà construite peut être enregistrée sous un nom et rechargée plus tard, jusqu'à ${b.commandPresets} d'entre elles. Un préréglage garde le sujet, les filtres, l'action et sa valeur, ainsi que la cible choisie sur la carte ou le joueur choisi dans la liste. Enregistrer sous un nom déjà utilisé l'écrase.</p>
<p>Seule une requête que le panneau vous laisserait appliquer peut être enregistrée, donc une action qui a besoin d'une cible en a besoin d'une choisie d'abord. Si la cible a disparu au moment de recharger le préréglage, tout le reste revient et Appliquer vous en demande une nouvelle.</p>

<h2>Planifications</h2>
<p>Chaque préréglage a un champ de minutes et un bouton Planifier, de <b>${b.commandScheduleMinMinutes} minutes</b> à <b>${b.commandScheduleMaxHours} heures</b>. Planifier arme seulement la minuterie, donc la première exécution a lieu un intervalle plus tard ; Appliquer exécute toujours le préréglage tout de suite. Un préréglage planifié affiche la fréquence d'exécution, l'heure de la prochaine, le résultat de la dernière, et un bouton Arrêter.</p>
<p>Une exécution planifiée, c'est Appliquer sans le clic : même exigence d'abonnement, même prix en CPU par corps modifié, et par défaut elle exécute la commande en entier ou pas du tout. Un préréglage enregistré avec <b>Autoriser l'exécution partielle</b> coché s'exécute sur autant de corps que la réserve couvre au lieu d'être ignoré. Sa prochaine exécution planifiée reprend au corps suivant le dernier atteint, et recommence depuis le début une fois qu'une exécution parcourt toute la liste ; Appliquer, lui, commence toujours par le premier corps. L'exécution est ignorée, pas raccourcie, quand l'exécution précédente sur votre empire tourne encore, quand l'abonnement du Centre de commandement a expiré, ou, sans exécution partielle, quand la réserve ne couvre pas la commande entière ; le préréglage l'indique, et une planification expirée reprend d'elle-même dès que l'abonnement est renouvelé. Cela diffère des automatisations de planètes et de soleils mises en place via le panneau, qui continuent de tourner même après expiration.</p>
<p>Si la requête enregistrée ne peut plus s'exécuter, par exemple parce que le joueur qu'elle vise a disparu, la planification s'arrête et le préréglage l'indique. L'action qui sélectionne les correspondances sur la carte ne peut pas être planifiée, puisqu'elle se produit dans votre navigateur plutôt que sur le serveur. Supprimer un préréglage demande une confirmation, puis met fin à sa planification. L'écraser en enregistrant sous le même nom conserve la planification, sauf si la nouvelle requête ne peut pas être planifiée ; dans ce cas, la planification s'arrête. Chaque exécution écrit la même ligne dans votre journal qu'Appliquer.</p>

<h2>Déclencheurs</h2>
<p>Un préréglage peut s'exécuter sur un événement plutôt que sur une minuterie. Chaque préréglage de la liste a un sélecteur de moment d'exécution : <b>Selon un minuteur</b> ou l'un de <b>Attaque en approche d'une planète</b>, <b>Planète attaquée</b>, <b>Planète perdue</b>, <b>Attaque en approche d'un soleil</b> et <b>Soleil attaqué</b>. Une attaque en approche est un lancement hostile contre l'un de vos corps, repéré au lancement, donc avant son arrivée. Un préréglage s'exécute sur un déclencheur ou sur une minuterie, jamais les deux : choisir un événement arrête sa minuterie, et le planifier arrête son déclencheur. Les surveillances n'ont pas de déclencheur.</p>
<p>Le premier événement arme le déclencheur et le préréglage s'exécute <b>${b.triggerDelaySeconds} secondes</b> plus tard, si bien qu'une rafale d'arrivées donne une seule exécution. Une fois déclenché, le déclencheur ignore les événements pendant <b>${b.triggerCooldownMinutes} minutes</b>, quel que soit le résultat de l'exécution. La ligne du préréglage indique combien de temps il les ignore encore.</p>
<p>Une exécution déclenchée est Appliquer sans le clic : même abonnement requis, même prix en CPU par corps modifié, exécution partielle selon l'enregistrement et même ligne dans le journal. Couper cette ligne dans le journal n'arrête pas le déclencheur.</p>
<p>Deux éléments d'une requête n'existent que pour les déclencheurs. Le filtre des planètes et des soleils <b>près de l'événement, à moins de</b> une distance garde les corps proches du lieu de l'événement et ne se combine pas avec <b>dans un rayon autour d'un point</b>. L'action de planète <b>Envoyer au corps de l'événement</b> envoie un pourcentage de sondes vers le corps où l'événement s'est produit, au prix de ${b.cpuCostHostile} CPU s'il appartient à un autre joueur. Si ce corps n'existe plus au moment du déclenchement, l'exécution est ignorée et le préréglage l'indique. Une requête qui utilise l'un des deux ne peut ni être appliquée ni être planifiée.</p>
<p>Par exemple, <b>Attaque en approche d'une planète</b> avec <b>près de l'événement, à moins de</b> 30 et <b>Envoyer au corps de l'événement</b> à 40 % envoie des renforts depuis les planètes proches avant l'arrivée de l'attaque.</p>

<h2>Surveillances</h2>
<p>L'action <b>M'avertir</b> existe pour tous les sujets. Elle prend un nombre, <b>correspondances minimum</b>, de 1 à ${b.watchThresholdMax}. Une surveillance n'a pas de bouton Appliquer : enregistrez-la comme préréglage et planifiez-la comme les autres, de <b>${b.commandScheduleMinMinutes} minutes</b> à <b>${b.commandScheduleMaxHours} heures</b>.</p>
<p>Quand le nombre de correspondances atteint ce nombre, la surveillance écrit une ligne dans le journal, intitulée « Surveillance », qui nomme le préréglage et le décompte. Son bouton <b>Voir</b> déplace la carte sur la première correspondance. Comme toute autre ligne, elle peut être coupée dans Abonnements (groupe Autres) et parvient aux notifications push si elles sont activées.</p>
<p>Une surveillance n'alerte que lorsque la condition passe de non remplie à remplie, puis se tait pendant <b>${b.watchDedupHours} heures</b>. Une hausse pendant ce temps est ignorée, pas reportée : pour la prochaine alerte, le décompte doit repasser sous le nombre puis l'atteindre de nouveau une fois les ${b.watchDedupHours} heures écoulées.</p>
<p>Un preset de surveillance a une case <b>M'avertir aussi par e-mail</b>, disponible dès que votre compte a une adresse e-mail vérifiée. Cochée, l'alerte qui écrit la ligne de journal envoie aussi un e-mail, selon la même règle : une alerte donne une ligne de journal et au plus un e-mail. Vous recevez au plus <b>${b.watchEmailsPerDay}</b> e-mails de surveillance par jour UTC, toutes surveillances confondues ; au-delà, la ligne de journal est toujours écrite et seul l'e-mail est omis. Un e-mail qui n'a pas pu être envoyé dans l'heure suivant l'alerte est abandonné. Chaque e-mail contient un lien qui coupe l'e-mail pour cette seule surveillance, qui continue d'écrire dans le Journal. Le réglage des e-mails de nouvelle galaxie n'affecte pas les e-mails de surveillance, et le lien n'affecte pas ceux de nouvelle galaxie.</p>
<p>Comme les planifications, les surveillances ne vérifient rien tant que l'abonnement a expiré et reprennent au renouvellement. Le préréglage affiche le résultat de la dernière vérification et, après une alerte, quand elle a eu lieu et combien de temps la surveillance reste muette.</p>

<h2>File de recherche</h2>
<p>Le Centre de commandement gère aussi une file de recherche pour le panneau <b>Technologie</b> : jusqu'à <b>${b.researchQueueMax}</b> niveaux de technologie, achetés dans l'ordre avec de l'énergie une fois par minute. Elle est en pause tant que l'abonnement est expiré et garde ses entrées. Les détails se trouvent dans <a href="/fr/wiki/energy-and-tech">Énergie et arbre technologique</a>.</p>

<h2>Grands empires</h2>
<p>Une commande s'exécute par tranches d'au plus ${b.commandBatchSize} changements et continue jusqu'à atteindre la fin de vos corps, en revérifiant les filtres contre les comptes de sondes en temps réel au fil de l'exécution. Une ligne arrive dans votre journal quand l'exécution se termine. Appuyer sur Appliquer compte comme une seule action face à la limite de rafale décrite sur la page <a href="/fr/wiki/automation">automatisation</a>, quel que soit le nombre de corps que la commande finit par toucher.</p>`,
      related: ["automation", "planets", "suns", "cosmetics"],
    },
  ];
}
